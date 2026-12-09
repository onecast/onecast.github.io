-- One Cast server, part 3: the referee. Every move the website can make is one of these functions.
-- They run as the database owner (security definer) and check everything themselves.

-- ============ helpers ============
create or replace function public.oc_fail(msg text) returns void language plpgsql as $$
begin raise exception using message = msg, errcode = 'P0001'; end $$;

create or replace function public.oc_bad_name(n text) returns boolean language plpgsql immutable as $$
declare bad text[] := array['fuck','shit','bitch','cunt','nigg','fag','dick','pussy','cock','asshole','slut','whore','porn','sex','rape','nazi','hitler','penis','vagina','boob','tits','retard','kkk'];
        w text; l text := lower(coalesce(n,''));
begin
  if l !~ '^[a-z0-9_]{2,16}$' then return true; end if;
  foreach w in array bad loop if position(w in l) > 0 then return true; end if; end loop;
  return false;
end $$;

create or replace function public.oc_auth(p_pid uuid, p_secret text) returns public.players language plpgsql as $$
declare p public.players;
begin
  if p_pid is null or p_secret is null or length(p_secret) < 20 then perform oc_fail('bad secret'); end if;
  select * into p from players where pid = p_pid for update;
  if p.pid is null then perform oc_fail('no player'); end if;
  if p.secret <> p_secret then perform oc_fail('not your game'); end if;
  if p.banned then perform oc_fail('banned'); end if;
  -- stranded? (rode a friend's boat somewhere, then the trip ended) -> back to home waters
  if not exists (select 1 from spots s where s.id = p.spot and s.region = any(p.regions))
     and not exists (select 1 from crews c where c.guest = p.pid and c.status = 'aboard' and c.spot = p.spot) then
    p.spot := 'basslake';
  end if;
  update players set last_seen = now(), spot = p.spot where pid = p_pid;
  insert into activity (day, pid) values ((now() at time zone 'America/New_York')::date, p_pid) on conflict do nothing;
  return p;
end $$;

create or replace function public.oc_period(ts timestamptz, tz text) returns text language plpgsql stable as $$
declare h numeric;
begin
  h := extract(hour from (ts at time zone tz)) + extract(minute from (ts at time zone tz)) / 60.0;
  return case when h >= 5 and h < 8 then 'dawn' when h >= 8 and h < 17 then 'day' when h >= 17 and h < 20 then 'dusk' else 'night' end;
end $$;

create or replace function public.oc_line_test(lvl int) returns int language sql immutable as $$
  select (array[15,30,60,150,400,1000])[greatest(1, least(6, lvl + 1))];
$$;
-- Fish finders find fish sooner: the bite comes after this share of the wait (the fish is still rolled for the full wait).
create or replace function public.oc_finder_speed(lvl int) returns numeric language sql immutable as $$
  select (array[1.0, 0.85, 0.75, 0.70])[greatest(1, least(4, coalesce(lvl, 0) + 1))];
$$;
-- The Legend finder makes legends 25% more likely to bite.
create or replace function public.oc_finder_luck(lvl int) returns numeric language sql immutable as $$
  select case when coalesce(lvl, 0) >= 3 then 1.25 else 1.0 end;
$$;
create or replace function public.oc_rod_bonus(lvl int) returns numeric language sql immutable as $$
  select (array[0,0.05,0.09,0.13,0.18,0.24,0.30])[greatest(1, least(7, coalesce(lvl, 0) + 1))];
$$;
create or replace function public.oc_reel_snap(lvl int) returns numeric language sql immutable as $$
  select (array[0.6,0.5,0.4,0.3,0.22,0.15,0.08])[greatest(1, least(7, lvl + 1))];
$$;
create or replace function public.oc_season_key(ts timestamptz) returns text language sql stable as $$
  select 's' || to_char(ts at time zone 'UTC', 'YYYY-MM');
$$;
create or replace function public.oc_week_key(ts timestamptz) returns text language sql stable as $$
  select 'w' || to_char(date_trunc('week', ts at time zone 'UTC'), 'YYYY-MM-DD');
$$;

create or replace function public.oc_news(p_kind text, p_pid uuid, p_text text, p_data jsonb) returns void language plpgsql as $$
declare p public.players;
begin
  if p_pid is not null then select * into p from players where pid = p_pid; end if;
  insert into news (kind, pid, name, tag, text, data) values (p_kind, p_pid, p.name, p.tag, p_text, coalesce(p_data, '{}'::jsonb));
end $$;

-- Is an event (like Halloween) on right now?
create or replace function public.oc_event_on(p_event text) returns boolean language sql stable as $$
  select p_event is null or coalesce((select now() >= (v -> p_event ->> 'start')::timestamptz and now() < (v -> p_event ->> 'end')::timestamptz from config where k = 'events'), false);
$$;

-- How soon the first bite comes, in minutes.
drop function if exists public.oc_bite_minutes(text, text, boolean);
create or replace function public.oc_bite_minutes(p_spot text, p_bait text, p_mult numeric, p_small boolean) returns numeric language plpgsql as $$
declare b public.baits; first_wait int; r numeric;
begin
  select * into b from baits where id = p_bait;
  select min(s.min_wait) into first_wait from spot_species ss join species s on s.id = ss.species join species_baits sb on sb.species = s.id and sb.bait = p_bait
    where ss.spot = p_spot and ss.w > 0 and sb.w > 0 and (not p_small or s.small) and (s.event is null or oc_event_on(s.event));
  if first_wait is null then return null; end if;
  r := random();
  return greatest(b.min_bite, first_wait) - ln(1 - r) * b.bite_mean * p_mult;
end $$;

-- Which fish bit, and how big. The same formula the game shows in its journal.
drop function if exists public.oc_roll(text, text, numeric, text);
drop function if exists public.oc_roll(text, text, numeric, text, boolean);
-- p_rod: the rod's size bonus (0.05 = 5% bigger): it raises the size cap and makes big fish more common.
create or replace function public.oc_roll(p_spot text, p_bait text, p_minutes numeric, p_period text, p_small boolean, p_rod numeric default 0,
  out species text, out lb numeric, out inches numeric, out variant text, out bonus boolean) language plpgsql as $$
declare b public.baits; total numeric := 0; pick numeric; rec record; chosen record; a numeric; cap numeric; u numeric; v numeric; f numeric; vr numeric; prime boolean;
begin
  select * into b from baits where id = p_bait;
  for rec in
    select s.*, ss.w * sb.w * coalesce((s.act ->> p_period)::numeric, 1) *
      (case when p_minutes < s.min_wait then 0 when s.max_wait > 0 and p_minutes > s.max_wait then exp(-(p_minutes - s.max_wait) / s.max_wait) else 1 end) as w
    from spot_species ss join species s on s.id = ss.species join species_baits sb on sb.species = s.id and sb.bait = p_bait
    where ss.spot = p_spot and ss.w > 0 and sb.w > 0 and (not p_small or s.small) and (s.event is null or oc_event_on(s.event))
    order by s.id
  loop total := total + rec.w; end loop;
  if total <= 0 then species := null; return; end if;
  pick := random() * total;
  for rec in
    select s.*, ss.w * sb.w * coalesce((s.act ->> p_period)::numeric, 1) *
      (case when p_minutes < s.min_wait then 0 when s.max_wait > 0 and p_minutes > s.max_wait then exp(-(p_minutes - s.max_wait) / s.max_wait) else 1 end) as w
    from spot_species ss join species s on s.id = ss.species join species_baits sb on sb.species = s.id and sb.bait = p_bait
    where ss.spot = p_spot and ss.w > 0 and sb.w > 0 and (not p_small or s.small) and (s.event is null or oc_event_on(s.event))
    order by s.id
  loop
    if rec.w <= 0 then continue; end if;
    chosen := rec; pick := pick - rec.w; if pick <= 0 then exit; end if;
  end loop;
  a := 1 - exp(-p_minutes / b.tau);
  cap := least(1, (0.12 + 0.88 * a) * b.cap_max * (1 + coalesce(p_rod, 0)));
  prime := p_period in ('dawn','dusk');
  u := random(); bonus := random() < (0.03 + 0.12 * a) * (case when prime then 2 else 1 end); v := random();
  f := case when bonus then cap * (0.75 + 0.25 * v) else cap * power(u, 1.25 * (1 - coalesce(p_rod, 0))) end;
  species := chosen.id;
  lb := round((chosen.min_lb + (chosen.max_lb - chosen.min_lb) * f) * 16) / 16;
  inches := round(chosen.k * cbrt(lb) * 4) / 4;
  vr := random();
  variant := case when vr < 0.002 then 'golden' when vr < 0.0053 then 'albino' else null end;
end $$;

create or replace function public.oc_fish_value(p_species text, p_lb numeric, p_variant text) returns bigint language sql stable as $$
  select case when s.protected then 0 else greatest(1, round(p_lb * s.rate * (case p_variant when 'golden' then 10 when 'albino' then 5 else 1 end)))::bigint end
  from species s where s.id = p_species;
$$;

create or replace function public.oc_fmt_wait(m int) returns text language sql immutable as $$
  select case when m < 60 then m || ' minutes' when m % 60 = 0 then (m / 60) || (case when m = 60 then ' hour' else ' hours' end) else (m / 60) || (case when m / 60 = 1 then ' hour ' else ' hours ' end) || (m % 60) || ' minutes' end;
$$;

-- ============ legends ============
create or replace function public.oc_legend_odds(l public.legends) returns numeric language plpgsql stable as $$
declare base numeric; d numeric;
begin
  base := case l.tier when 'findable' then 2000 when 'rare' then 20000 when 'epic' then 50000 else 100000 end;
  -- Only Findable and Rare legends get easier over time. Epic and Mythic legends never do.
  if l.tier in ('mythic', 'epic') then return base; end if;
  d := extract(epoch from (now() - l.created_at)) / 86400.0;
  return greatest(50, base / power(2, floor(d / 14)));
end $$;

create or replace function public.oc_make_legend(p_spot text, p_season text) returns int language plpgsql as $$
declare pr public.legend_presets; sp public.spots; rg public.regions; s public.species; cand record; tier text; lb numeric; bait text; period text; mw int; ml int; nm text; clue text; colors jsonb; nid int;
        adjs text[] := array['Iron','Ghost','Shadow','Thunder','Pale','Black','Golden','Silver','Scarred','Old','Mad','Lost','Storm','Midnight','Moss','Copper','Bone','Hollow','Crooked','Grim'];
        pals jsonb[] := array[
          '{"b":"#4A5056","d":"#2C3036","bel":"#C8CCD0","fin":"#3A3E44","spot":"#8A9098"}'::jsonb,
          '{"b":"#DDE6EC","d":"#AFC0CC","bel":"#F8FBFC","fin":"#C8D8E4","spot":"#FFFFFF"}'::jsonb,
          '{"b":"#2A2A30","d":"#141418","bel":"#6A6A78","fin":"#1E1E24","spot":"#4A4A58"}'::jsonb,
          '{"b":"#E8B830","d":"#B88A18","bel":"#FFE9A0","fin":"#D89A20","spot":"#FFF2C0"}'::jsonb,
          '{"b":"#B0B8C0","d":"#7A848C","bel":"#F0F4F8","fin":"#98A0A8","spot":"#E0E6EC"}'::jsonb,
          '{"b":"#8A2A2A","d":"#521616","bel":"#E8B0A0","fin":"#6A1E1E","spot":"#3A0C0C"}'::jsonb,
          '{"b":"#2E6A4A","d":"#1A3E2A","bel":"#C8E8D0","fin":"#245A3C","spot":"#0E2418"}'::jsonb,
          '{"b":"#5A3A7A","d":"#34204A","bel":"#D8C8E8","fin":"#4A2E66","spot":"#1E1030"}'::jsonb,
          '{"b":"#A06A30","d":"#6A4418","bel":"#F0D8B0","fin":"#8A5A28","spot":"#3A2410"}'::jsonb,
          '{"b":"#1E2E5A","d":"#101A36","bel":"#B8C8E8","fin":"#182448","spot":"#4A5A8A"}'::jsonb];
        pnames text[] := array['Iron','Pale','Black','Golden','Silver','Crimson','Emerald','Violet','Bronze','Midnight'];
        pi int; hours numeric; bname text; sname text; spname text;
begin
  select * into sp from spots where id = p_spot;
  select * into rg from regions where id = sp.region;
  select * into pr from legend_presets where spot = p_spot and not used;
  if pr.spot is not null then
    insert into legends (season, spot, name, species, tier, lb, bait, period, min_wait, min_line, clue, colors)
      values (p_season, p_spot, pr.name, pr.species, pr.tier, pr.lb, pr.bait, pr.period, pr.min_wait, pr.min_line, pr.clue, pr.colors) returning id into nid;
    update legend_presets set used = true where spot = p_spot;
    return nid;
  end if;
  -- invent one: one of the two biggest fish at the spot
  select s2.* into s from spot_species ss join species s2 on s2.id = ss.species where ss.spot = p_spot and ss.w > 0 order by s2.max_lb desc, random() limit 1 offset (case when random() < 0.65 then 0 else 1 end);
  if s.id is null then select s2.* into s from spot_species ss join species s2 on s2.id = ss.species where ss.spot = p_spot and ss.w > 0 order by s2.max_lb desc limit 1; end if;
  tier := case when rg.tier >= 12 then 'mythic' when rg.tier >= 4 and not exists (select 1 from legend_presets where spot = p_spot) and random() < 0.8 then 'rare' when rg.tier >= 4 then 'rare' else 'findable' end;
  lb := round(s.max_lb * (1.15 + random() * 0.5));
  select sb.bait into bait from species_baits sb join baits b on b.id = sb.bait join method_baits mb on mb.bait = sb.bait and mb.method = sp.method
    where sb.species = s.id and sb.w > 0 order by b.tau desc limit 1;
  select k into period from (select key as k, (value)::numeric as v from jsonb_each_text(s.act)) t order by v desc, random() limit 1;
  mw := greatest(45, least(900, round((s.min_wait * 1.5 + 60) / 15) * 15));
  select min(t) into ml from unnest(array[15,30,60,150,400,1000]) t where t >= lb * 0.6; ml := coalesce(ml, 1000);
  pi := 1 + floor(random() * 10)::int;
  spname := lower(s.name);
  nm := case floor(random() * 3)::int
    when 0 then 'The ' || adjs[1 + floor(random() * array_length(adjs, 1))::int] || ' ' || initcap(split_part(spname, ' ', array_length(string_to_array(spname, ' '), 1)))
    when 1 then 'Old ' || adjs[1 + floor(random() * array_length(adjs, 1))::int]
    else pnames[pi] || ' ' || initcap(split_part(spname, ' ', array_length(string_to_array(spname, ' '), 1))) end;
  while exists (select 1 from legends where name = nm) loop nm := nm || ' II'; end loop;
  colors := pals[pi];
  select name into bname from baits where id = bait;
  clue := 'A ' || spname || ' far bigger than any ever weighed, said to haunt ' || sp.name || '. The old stories agree on three things: it only moves at ' || period ||
          ', it only takes ' || lower(bname) || ', and nobody has ever hooked it in under ' || oc_fmt_wait(mw) || '. Light line will not hold it.';
  insert into legends (season, spot, name, species, tier, lb, bait, period, min_wait, min_line, clue, colors)
    values (p_season, p_spot, nm, s.id, tier, lb, bait, period, mw, ml, clue, colors) returning id into nid;
  return nid;
end $$;

-- Starts the season if it hasn't started, hands out last season's prizes, and makes sure every spot has a legend to chase.
create or replace function public.oc_ensure_season() returns text language plpgsql as $$
declare k text := oc_season_key(now()); prev text; rec record; rank int := 0; prize int; sp record; names text := '';
begin
  if not exists (select 1 from seasons where key = k) then
    insert into seasons (key) values (k) on conflict do nothing;
    -- prizes for the season that just ended
    prev := oc_season_key(now() - interval '1 month');
    if exists (select 1 from seasons where key = prev and not prizes_paid) then
      for rec in
        select distinct on (f.pid) f.pid, p.name, p.tag, f.species, f.lb from fish f join players p on p.pid = f.pid
        where f.legend_id is null and not f.released and not p.hidden and not p.no_board
          and f.caught_at >= date_trunc('month', (now() - interval '1 month') at time zone 'UTC') at time zone 'UTC'
          and f.caught_at <  date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'
        order by f.pid, f.lb desc
      loop
        rank := rank + 1; if rank > 10 then exit; end if;
        prize := case rank when 1 then 25000 when 2 then 15000 when 3 then 8000 else 2000 end;
        update players set coins = coins + prize, champ = champ + (case when rank <= 3 then 1 else 0 end),
          items = (case when rank <= 3 and not ('hat_champ' = any(items)) then array_append(items, 'hat_champ') else items end) where pid = rec.pid;
        insert into hall_of_fame (season, rank, pid, name, tag, species, lb, prize) values (prev, rank, rec.pid, rec.name, rec.tag, rec.species, rec.lb, prize) on conflict do nothing;
        if rank <= 3 then names := names || (case when rank > 1 then ', ' else '' end) || rec.name || '#' || rec.tag; end if;
      end loop;
      update seasons set prizes_paid = true where key = prev;
      if rank > 0 then perform oc_news('season', null, 'Season over! Champions: ' || names, jsonb_build_object('season', prev)); end if;
    end if;
    -- a new season: every spot whose legend was caught gets a fresh one. Uncaught legends stay out there.
    for sp in select id from spots where not exists (select 1 from legends l where l.spot = spots.id and l.active and l.owner_pid is null) loop
      perform oc_make_legend(sp.id, k);
    end loop;
  end if;
  -- first run: every spot gets a legend
  for sp in select id from spots where not exists (select 1 from legends l where l.spot = spots.id and l.active) loop
    perform oc_make_legend(sp.id, k);
  end loop;
  return k;
end $$;

-- Which copy of the game is asking? The first iPhone app (1.1) says nothing about itself; newer copies say "onecast/1.2", "onecast/1.3"...
-- in x-client-info. null = cannot tell (treated as up to date).
create or replace function public.oc_client_ver() returns numeric language plpgsql stable as $$
declare h json; ci text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then return null; end;
  if h is null then return null; end if;
  ci := coalesce(h ->> 'x-client-info', '');
  if ci ~ '^onecast/[0-9]+[.][0-9]+' then return substring(ci from '^onecast/([0-9]+[.][0-9]+)')::numeric; end if;
  if coalesce(h ->> 'origin', '') like 'capacitor:%' then return 1.1; end if;
  return null;
end $$;
-- Is the iPhone app asking (rather than a web page)?
create or replace function public.oc_is_app() returns boolean language plpgsql stable as $$
declare h json;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then return false; end;
  return coalesce(h ->> 'origin', '') like 'capacitor:%';
end $$;
-- A fish this copy of the game has never heard of is shown to it as an older fish it does know (species.app_fallback), so it cannot crash.
create or replace function public.oc_app_sp(p_species text) returns text language plpgsql stable as $$
declare s record;
begin
  select app_min, app_fallback into s from species where id = p_species;
  if s.app_min is null then return p_species; end if;
  if oc_client_ver() < s.app_min::numeric then return coalesce(s.app_fallback, p_species); end if;
  return p_species;
end $$;

-- ============ json views ============
create or replace function public.oc_fish_json(f public.fish) returns jsonb language sql stable as $$
  select jsonb_build_object('id', f.id, 'sp', oc_app_sp(f.species), 'lb', f.lb, 'inches', f.inches, 'variant', f.variant, 'bait', f.bait, 'spot', f.spot, 'period', f.period,
    'at', f.caught_at, 'legend', f.legend_id, 'released', f.released, 'locked', f.locked_until, 'value', oc_fish_value(f.species, f.lb, f.variant),
    'mine', f.caught_by = f.pid, 'legendName', (select name from legends where id = f.legend_id), 'colors', (select colors from legends where id = f.legend_id));
$$;

create or replace function public.oc_legend_json(l public.legends) returns jsonb language sql stable as $$
  select jsonb_build_object('id', l.id, 'spot', l.spot, 'name', l.name, 'sp', l.species, 'tier', l.tier, 'lb', l.lb, 'clue', l.clue, 'colors', l.colors,
    'season', l.season, 'since', l.created_at, 'odds', round(oc_legend_odds(l)), 'owner', l.owner_pid,
    'ownerName', (select p.name || '#' || p.tag from players p where p.pid = l.owner_pid and not p.hidden), 'caughtAt', l.caught_at, 'history', l.history, 'active', l.active);
$$;

create or replace function public.oc_line_json(ln public.lines, finder int) returns jsonb language sql stable as $$
  select jsonb_build_object('idx', ln.idx, 'spot', ln.spot, 'bait', ln.bait, 'castAt', ln.cast_at, 'biteAt', ln.bite_at, 'snagAt', ln.snag_at,
    'peekSp', case when finder >= 1 then oc_app_sp(ln.species) end, 'peekLb', case when finder >= 2 then ln.lb end,
    'legendNear', case when finder >= 3 then exists (select 1 from legends l where l.spot = ln.spot and l.active and l.owner_pid is null and l.bait = ln.bait
        and l.period = oc_period(ln.bite_at, (select tz from spots where id = ln.spot)) and coalesce(ln.wait_mins, extract(epoch from (ln.bite_at - ln.cast_at)) / 60) >= l.min_wait and ln.legend_roll < 1.0 / oc_legend_odds(l)) else false end);
$$;

-- The iPhone app 1.1 carries its own copy of the game data and crashes on spots, lures or boats it has never heard of.
-- Its requests come from capacitor://localhost; newer copies of the game say who they are in x-client-info.
create or replace function public.oc_old_app() returns boolean language plpgsql stable as $$
declare h json;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then return false; end;
  if h is null then return false; end if;
  return coalesce(h ->> 'origin', '') like 'capacitor:%' and coalesce(h ->> 'x-client-info', '') not like 'onecast/%';
end $$;
-- what the old app is told: a new spot shows as an older spot nearby, a new boat as the mega yacht
create or replace function public.oc_app_spot(p_spot text) returns text language sql stable as $$
  select case when oc_old_app() then coalesce((select app_fallback from spots where id = p_spot and app_min is not null), p_spot) else p_spot end $$;
create or replace function public.oc_app_boat(p_boat text) returns text language sql stable as $$
  select case when oc_old_app() and exists (select 1 from gear where id = p_boat and app_min is not null) then 'yacht' else p_boat end $$;
create or replace function public.oc_app_state(st jsonb) returns jsonb language plpgsql stable as $$
declare g jsonb; v numeric := oc_client_ver(); o jsonb; k text;
begin
  if v is null then return st; end if;
  -- clothes, paints and fish newer than this copy of the game: it is not told it owns them, it wears what it wore before, and they are not in its journal
  if exists (select 1 from items where app_min is not null and app_min::numeric > v) then
    o := st -> 'outfit';
    for k in select e.key from jsonb_each_text(coalesce(o, '{}'::jsonb)) e join items x on x.id = e.value where x.app_min is not null and x.app_min::numeric > v loop
      o := case when k = 'paint' then o - 'paint' else o || jsonb_build_object(k, case k when 'hat' then 'hat_red' when 'coat' then 'coat_orange' when 'pants' then 'pants_navy' when 'boots' then 'boots_black' else 'skin_1' end) end;
    end loop;
    st := st || jsonb_build_object('outfit', o, 'items', (select coalesce(jsonb_agg(i), '[]'::jsonb) from jsonb_array_elements_text(st -> 'items') i where not exists (select 1 from items x where x.id = i and x.app_min is not null and x.app_min::numeric > v)));
  end if;
  if exists (select 1 from species where app_min is not null and app_min::numeric > v) then
    st := st || jsonb_build_object('journal', (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(coalesce(st -> 'journal', '{}'::jsonb)) e where not exists (select 1 from species s where s.id = e.key and s.app_min is not null and s.app_min::numeric > v)));
  end if;
  if not oc_old_app() then return st; end if;
  g := st -> 'gear';
  if g is not null then
    g := g || jsonb_build_object('boat', oc_app_boat(g ->> 'boat'));
    if g ? 'boats' then g := jsonb_set(g, '{boats}', (select coalesce(jsonb_agg(distinct oc_app_boat(b)), '[]'::jsonb) from jsonb_array_elements_text(g -> 'boats') b)); end if;
  end if;
  return st || jsonb_build_object('spot', oc_app_spot(st ->> 'spot'), 'gear', g,
    'baits', (select coalesce(jsonb_agg(b), '[]'::jsonb) from jsonb_array_elements_text(st -> 'baits') b where not exists (select 1 from baits x where x.id = b and x.app_min is not null)),
    'lines', (select coalesce(jsonb_agg(l), '[]'::jsonb) from jsonb_array_elements(st -> 'lines') l where not exists (select 1 from baits x where x.id = l ->> 'bait' and x.app_min is not null)));
end $$;

create or replace function public.oc_state(p public.players) returns jsonb language plpgsql stable as $$
declare st jsonb; fr jsonb; tr jsonb; lg jsonb; season text := oc_season_key(now());
begin
  select coalesce(jsonb_agg(jsonb_build_object('pid', o.pid, 'name', o.name, 'tag', o.tag, 'status', f.status, 'mine', f.requested_by = p.pid, 'online', o.last_seen > now() - interval '10 minutes') order by o.name), '[]'::jsonb) into fr
    from friends f join players o on o.pid = (case when f.a = p.pid then f.b else f.a end) where (f.a = p.pid or f.b = p.pid) and not o.banned;
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'other', o.name || '#' || o.tag, 'otherPid', o.pid, 'updated', t.updated_at) order by t.updated_at desc), '[]'::jsonb) into tr
    from trades t join players o on o.pid = (case when t.a = p.pid then t.b else t.a end) where (t.a = p.pid or t.b = p.pid) and t.status = 'open';
  select coalesce(jsonb_agg(oc_legend_json(l)), '[]'::jsonb) into lg from legends l where l.spot = p.spot and l.active and l.owner_pid is null;
  st := jsonb_build_object(
    'pid', p.pid, 'name', p.name, 'tag', p.tag, 'coins', p.coins, 'spot', p.spot, 'regions', to_jsonb(p.regions), 'baits', to_jsonb(p.baits), 'gear', p.gear,
    'items', to_jsonb(p.items), 'outfit', p.outfit, 'prefs', p.prefs, 'stats', p.stats, 'journal', p.journal, 'daily', p.daily, 'hasPw', p.pw_hash is not null, 'founder', p.founder, 'champ', p.champ,
    'created', p.created_at, 'renamedAt', p.renamed_at,
    'lines', (select coalesce(jsonb_agg(oc_line_json(l, (p.gear ->> 'finder')::int) order by l.idx), '[]'::jsonb) from lines l where l.pid = p.pid),
    'fish', (select coalesce(jsonb_agg(oc_fish_json(f) order by f.caught_at desc), '[]'::jsonb) from fish f where f.pid = p.pid),
    'friends', fr, 'trades', tr, 'legendsHere', lg, 'blocked', oc_block_list(p.pid),
    'season', jsonb_build_object('key', season, 'endsAt', (date_trunc('month', now() at time zone 'UTC') + interval '1 month') at time zone 'UTC'),
    'newsId', (select max(id) from news),
    'crew', oc_crew_json(p.pid), 'club', oc_club_mini(p.pid), 'town', p.town, 'townDay', oc_town_day(), 'fest', oc_fest_now(),
    'now', now());
  return oc_app_state(st);
end $$;

-- ============ account ============
create or replace function public.login(p_pid uuid, p_secret text, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t text; tries int := 0;
begin
  perform oc_ensure_season();
  if p_pid is null or p_secret is null or length(p_secret) < 20 or length(p_secret) > 80 then perform oc_fail('bad secret'); end if;
  select * into p from players where pid = p_pid;
  if p.pid is null then
    if oc_bad_name(p_name) then perform oc_fail('bad name'); end if;
    -- anti-spam: at most 60 new players an hour from one network (a whole class can still join together)
    if oc_client_ip() is not null then
      if (select count(*) from signups where ip = oc_client_ip() and at > now() - interval '1 hour') >= 60 then
        perform oc_fail('too many new players from your network right now. Try again in an hour'); end if;
      insert into signups (ip) values (oc_client_ip());
      delete from signups where at < now() - interval '2 days';
    end if;
    loop
      t := lpad((floor(random() * 10000))::int::text, 4, '0'); tries := tries + 1;
      exit when not exists (select 1 from players where lower(name) = lower(p_name) and tag = t) or tries > 50;
    end loop;
    insert into players (pid, secret, name, tag, coins, signup_ip) values (p_pid, p_secret, p_name, t, 50, oc_client_ip()) returning * into p; -- $50 welcome bonus
  end if;
  p := oc_auth(p_pid, p_secret);
  return oc_state(p);
end $$;

create or replace function public.get_state(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  perform oc_ensure_season();
  p := oc_auth(p_pid, p_secret);
  return oc_state(p);
end $$;

create or replace function public.set_prefs(p_pid uuid, p_secret text, p_prefs jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; out_prefs jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  if p_prefs is null or jsonb_typeof(p_prefs) <> 'object' or length(p_prefs::text) > 20000 then perform oc_fail('bad prefs'); end if;
  update players set prefs = prefs || p_prefs where pid = p_pid returning prefs into out_prefs;
  return out_prefs;
end $$;

create or replace function public.set_outfit(p_pid uuid, p_secret text, p_outfit jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; k text; v text; it public.items; out_fit jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  for k, v in select * from jsonb_each_text(p_outfit) loop
    select * into it from items where id = v;
    if it.id is null or it.slot <> k or not (v = any(p.items)) then perform oc_fail('you do not own that'); end if;
  end loop;
  update players set outfit = outfit || p_outfit where pid = p_pid returning outfit into out_fit;
  return out_fit;
end $$;

create or replace function public.set_name(p_pid uuid, p_secret text, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t text; tries int := 0;
begin
  p := oc_auth(p_pid, p_secret);
  if oc_bad_name(p_name) then perform oc_fail('bad name'); end if;
  if p.renamed_at is not null and p.renamed_at > now() - interval '7 days' then perform oc_fail('you can change your name once a week'); end if;
  t := p.tag;
  while exists (select 1 from players where lower(name) = lower(p_name) and tag = t and pid <> p_pid) and tries < 50 loop
    t := lpad((floor(random() * 10000))::int::text, 4, '0'); tries := tries + 1;
  end loop;
  update players set name = p_name, tag = t, renamed_at = now() where pid = p_pid;
  return jsonb_build_object('name', p_name, 'tag', t);
end $$;

create or replace function public.claim_founder(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  update players set founder = true, items = (case when 'hat_founder' = any(items) then items else array_append(items, 'hat_founder') end) where pid = p_pid;
  return jsonb_build_object('ok', true);
end $$;

-- ============ fishing ============
-- What a player can do at their spot: which boat they're on (their own, or their host's if they're a crew guest),
-- whether only small fish will bite, and how much sooner bites come.
create or replace function public.oc_access(p public.players, sp public.spots, out boat text, out boat_lvl int, out rig boolean, out small boolean, out mult numeric, out host uuid, out crewed boolean) language plpgsql as $$
declare h public.players; g jsonb; pk jsonb;
begin
  select c.host into host from crews c where c.guest = p.pid and c.status = 'aboard' and c.spot = p.spot;
  if host is not null then select * into h from players where pid = host; g := h.gear; else g := p.gear; end if;
  boat := coalesce(g ->> 'boat', 'paddle');
  select lvl, perk into boat_lvl, pk from gear where id = boat; boat_lvl := coalesce(boat_lvl, 0);
  rig := coalesce(g -> 'methods' ? 'deeprig', false) or boat in ('devboat', 'superyacht');
  small := (sp.method = 'troll' and boat_lvl < 5) or (sp.method = 'deep' and not rig);
  mult := (case when coalesce((p.gear ->> 'comfort')::boolean, false) then 0.75 else 1 end)
        * coalesce((pk ->> 'all')::numeric, (pk ->> sp.water)::numeric, (case when sp.region in ('arctic','southern') then (pk ->> 'polar')::numeric end), 1);
  mult := mult * (1 - oc_lodge(p.pid) / 100.0); -- the club Lodge: bites 1% sooner per level
  mult := mult * (1 - oc_town_buff(p.town, 'bite') / 100.0); -- a meal from Rosa's kitchen
  crewed := host is not null or exists (select 1 from crews c where c.host = p.pid and c.status = 'aboard' and c.spot = p.spot);
  if crewed then mult := mult * 0.9; end if;
end $$;

create or replace function public.oc_is_lure(p_bait text) returns boolean language sql stable as $$ select coalesce((select play is not null from public.baits where id = p_bait), false) $$;
-- how a lure is fished: crank, jig, jerk, fly, top, walk or buzz (null for soak baits)
create or replace function public.oc_play(p_bait text) returns text language sql stable as $$ select play from public.baits where id = p_bait $$;

-- Hard lures in the tackle box: gear.lures.<bait> = {n: spare lures, left: casts left on the one tied on}.
create or replace function public.oc_lure_count(g jsonb, p_bait text) returns int language sql immutable as $$
  select coalesce((g -> 'lures' -> p_bait ->> 'n')::int, 0) + (case when coalesce((g -> 'lures' -> p_bait ->> 'left')::int, 0) > 0 then 1 else 0 end);
$$;
-- Adds (or with a negative number, takes) lures; keeps the bait list in step so "owned" means "has one left".
create or replace function public.oc_lure_add(p_pid uuid, p_bait text, p_n int) returns void language plpgsql as $$
declare g jsonb; lu jsonb; n int; lft int;
begin
  select gear into g from players where pid = p_pid for update;
  lu := coalesce(g -> 'lures' -> p_bait, '{"n":0,"left":0}'::jsonb);
  n := greatest(0, coalesce((lu ->> 'n')::int, 0) + p_n); lft := coalesce((lu ->> 'left')::int, 0);
  if p_n < 0 and n = 0 and coalesce((lu ->> 'n')::int, 0) + p_n < 0 then lft := 0; end if;
  g := jsonb_set(g || jsonb_build_object('lures', coalesce(g -> 'lures', '{}'::jsonb)), array['lures', p_bait], jsonb_build_object('n', n, 'left', lft));
  update players set gear = g, baits = case when n + lft > 0 then (case when p_bait = any(baits) then baits else array_append(baits, p_bait) end) else array_remove(baits, p_bait) end where pid = p_pid;
end $$;
-- A snag: the lure tied on is gone.
create or replace function public.oc_lure_snapped(p_pid uuid, p_bait text) returns void language plpgsql as $$
declare g jsonb; n int;
begin
  select gear into g from players where pid = p_pid for update;
  n := coalesce((g -> 'lures' -> p_bait ->> 'n')::int, 0);
  g := jsonb_set(g || jsonb_build_object('lures', coalesce(g -> 'lures', '{}'::jsonb)), array['lures', p_bait], jsonb_build_object('n', n, 'left', 0));
  update players set gear = g, baits = case when n > 0 then baits else array_remove(baits, p_bait) end,
    stats = jsonb_set(stats, '{snagged}', to_jsonb(coalesce((stats ->> 'snagged')::int, 0) + 1)) where pid = p_pid;
end $$;

-- "Still fishing?": the server hides a fish in one of 16 squares; the player taps it. Wrong taps lock lures for a while.
create or replace function public.presence_get(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; pr jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  pr := p.presence;
  if p.lure_casts < p.lure_check_at then return jsonb_build_object('needed', false, 'now', now()); end if;
  if pr ->> 'cell' is null then
    pr := pr || jsonb_build_object('cell', floor(random() * 16)::int, 'issued', now());
    update players set presence = pr where pid = p_pid;
  end if;
  return jsonb_build_object('needed', true, 'cell', (pr ->> 'cell')::int, 'lockedUntil', pr -> 'lockUntil', 'now', now());
end $$;

create or replace function public.presence_answer(p_pid uuid, p_secret text, p_cell int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; pr jsonb; wrong int;
begin
  p := oc_auth(p_pid, p_secret);
  pr := p.presence;
  if p.lure_casts < p.lure_check_at then return jsonb_build_object('result', 'ok', 'now', now()); end if;
  if (pr ->> 'lockUntil') is not null and now() < (pr ->> 'lockUntil')::timestamptz then
    return jsonb_build_object('result', 'locked', 'lockedUntil', pr -> 'lockUntil', 'now', now()); end if;
  if pr ->> 'cell' is null then perform oc_fail('no check right now'); end if;
  if p_cell = (pr ->> 'cell')::int and now() > (pr ->> 'issued')::timestamptz + interval '400 milliseconds' then
    update players set lure_casts = 0, lure_check_at = 40 + floor(random() * 31)::int, presence = '{}'::jsonb,
      stats = jsonb_set(stats, '{checks}', to_jsonb(coalesce((stats ->> 'checks')::int, 0) + 1)) where pid = p_pid;
    return jsonb_build_object('result', 'ok', 'now', now());
  end if;
  -- wrong: lock lures for 5 minutes (30 after three misses in a row), and hide the fish somewhere new
  wrong := coalesce((pr ->> 'wrong')::int, 0) + 1;
  pr := jsonb_build_object('cell', floor(random() * 16)::int, 'issued', now(), 'wrong', wrong,
    'lockUntil', now() + (case when wrong >= 3 then interval '30 minutes' else interval '5 minutes' end));
  update players set presence = pr, stats = jsonb_set(stats, '{checkMisses}', to_jsonb(coalesce((stats ->> 'checkMisses')::int, 0) + 1)) where pid = p_pid;
  return jsonb_build_object('result', 'wrong', 'lockedUntil', pr -> 'lockUntil', 'now', now());
end $$;

-- ============ anti-cheat ============
-- Record something suspicious (at most once per kind per player per day).
create or replace function public.oc_flag(p_pid uuid, p_kind text, p_detail jsonb) returns void language plpgsql as $$
begin
  if exists (select 1 from players where pid = p_pid and no_board) then return; end if;
  if not exists (select 1 from cheat_flags where pid = p_pid and kind = p_kind and at > now() - interval '1 day') then
    insert into cheat_flags (pid, kind, detail) values (p_pid, p_kind, coalesce(p_detail, '{}'::jsonb));
  end if;
end $$;
-- The network a request came from (Supabase passes it on), for limiting new accounts.
create or replace function public.oc_client_ip() returns text language plpgsql stable as $$
declare h json; v text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then return null; end;
  if h is null then return null; end if;
  v := coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), h ->> 'x-real-ip');
  return nullif(trim(v), '');
end $$;
-- How fast a player reacted to a lure strike (ms after the bite). Scripts react faster than any person can see the strike.
create or replace function public.oc_reaction(p_pid uuid, p_ms numeric) returns void language plpgsql as $$
declare st jsonb; rx jsonb; n int; fast int;
begin
  select stats into st from players where pid = p_pid;
  rx := coalesce(st -> 'rx', '[]'::jsonb) || to_jsonb(round(p_ms));
  if jsonb_array_length(rx) > 30 then rx := rx - 0; end if;
  update players set stats = jsonb_set(stats, '{rx}', rx) where pid = p_pid;
  n := jsonb_array_length(rx);
  select count(*) into fast from jsonb_array_elements_text(rx) e where e::numeric < 120;
  if n >= 20 and fast >= n * 0.6 then perform oc_flag(p_pid, 'bot_reactions', jsonb_build_object('fastStrikes', fast, 'of', n)); end if;
end $$;
-- Catches this hour; more than any person can manage pauses lure fishing for the rest of the hour.
create or replace function public.oc_rate_note(p_pid uuid) returns int language plpgsql as $$
declare st jsonb; hr text := to_char(now() at time zone 'UTC', 'YYYYMMDDHH24'); n int;
begin
  select stats into st from players where pid = p_pid;
  n := case when st ->> 'hr' = hr then coalesce((st ->> 'hc')::int, 0) + 1 else 1 end;
  update players set stats = stats || jsonb_build_object('hr', hr, 'hc', n) where pid = p_pid;
  if n = 200 then perform oc_flag(p_pid, 'too_many_catches', jsonb_build_object('catchesThisHour', n)); end if;
  return n;
end $$;

-- Buy hard lures, one or more at a time.
create or replace function public.buy_lures(p_pid uuid, p_secret text, p_bait text, p_qty int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; b public.baits; price bigint;
begin
  p := oc_auth(p_pid, p_secret);
  select * into b from baits where id = p_bait; if b.id is null or b.uses <= 0 then perform oc_fail('no such lure'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 50 then perform oc_fail('buy 1 to 50 at a time'); end if;
  if oc_lure_count(p.gear, p_bait) + p_qty > 200 then perform oc_fail('your tackle box is full (200 of each lure)'); end if;
  price := b.price * p_qty;
  if p.coins < price then perform oc_fail('not enough coins'); end if;
  update players set coins = coins - price where pid = p_pid;
  perform oc_lure_add(p_pid, p_bait, p_qty);
  select * into p from players where pid = p_pid;
  return jsonb_build_object('coins', p.coins, 'baits', to_jsonb(p.baits), 'gear', p.gear, 'items', to_jsonb(p.items), 'regions', to_jsonb(p.regions), 'now', now());
end $$;

-- The lure is hung up. Pull: a 35% chance to work it free (the lure is saved). Otherwise, or if you cut it, it is gone.
create or replace function public.lure_snag(p_pid uuid, p_secret text, p_idx int, p_pull boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; ln public.lines; freed boolean;
begin
  p := oc_auth(p_pid, p_secret);
  select * into ln from lines where pid = p_pid and idx = p_idx for update;
  if ln.pid is null then perform oc_fail('no line there'); end if;
  if ln.snag_at is null or now() < ln.snag_at - interval '2 seconds' then perform oc_fail('that lure is not snagged'); end if;
  delete from lines where pid = p_pid and idx = p_idx;
  freed := coalesce(p_pull, false) and random() < 0.35;
  if not freed then perform oc_lure_snapped(p_pid, ln.bait); end if;
  select * into p from players where pid = p_pid;
  return jsonb_build_object('result', case when freed then 'freed' else 'lost' end, 'bait', ln.bait, 'baits', to_jsonb(p.baits), 'gear', p.gear, 'now', now());
end $$;

-- Land a legend: it becomes this player's, goes in their bucket, and the world hears about it.
create or replace function public.oc_legend_land(p public.players, p_legend int, p_bait text, p_spot text, p_per text) returns jsonb language plpgsql as $$
declare l public.legends; f public.fish; sp public.spots;
begin
  select * into l from legends where id = p_legend for update;
  select * into sp from spots where id = p_spot;
  insert into fish (pid, species, lb, inches, variant, bait, spot, period, caught_by, legend_id)
    values (p.pid, l.species, l.lb, round((select k from species where id = l.species) * cbrt(l.lb) * 4) / 4, null, p_bait, p_spot, p_per, p.pid, l.id) returning * into f;
  update legends set owner_pid = p.pid, caught_at = now(), fish_id = f.id, history = history || jsonb_build_object('pid', p.pid, 'name', p.name || '#' || p.tag, 'how', 'caught', 'at', now()) where id = l.id;
  update players set stats = stats || jsonb_build_object('legends', coalesce((stats ->> 'legends')::int, 0) + 1, 'catches', coalesce((stats ->> 'catches')::int, 0) + 1),
    journal = jsonb_set(journal, array['legend:' || l.id], jsonb_build_object('n', 1, 'best', l.lb, 'first', now(), 'name', l.name)) where pid = p.pid;
  perform oc_news('legend', p.pid, p.name || '#' || p.tag || ' just caught ' || upper(l.name) || ' at ' || sp.name || '!', jsonb_build_object('legend', l.id, 'sp', l.species, 'lb', l.lb, 'colors', l.colors, 'name', l.name, 'spot', p_spot));
  return jsonb_build_object('result', 'legend', 'fish', oc_fish_json(f), 'legend', oc_legend_json((select x from legends x where x.id = l.id)), 'now', now());
end $$;

-- A legend is on the line: tap the one square (of 16) it is in, within 45 seconds. A wrong tap, or none, and it throws the hook
-- and stays in the water for anyone to catch. An auto-clicker cannot pass this. Two misses in a day flag the player for the admin page.
create or replace function public.legend_answer(p_pid uuid, p_secret text, p_cell int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; lc jsonb; ok boolean; l public.legends; today text := to_char(now() at time zone 'America/New_York', 'YYYY-MM-DD'); misses int;
begin
  p := oc_auth(p_pid, p_secret);
  lc := p.lcheck;
  if lc ->> 'legend' is null then perform oc_fail('there is no legend on your line'); end if;
  update players set lcheck = '{}'::jsonb where pid = p_pid;
  ok := p_cell = (lc ->> 'cell')::int and now() <= (lc ->> 'issued')::timestamptz + interval '45 seconds'
        and now() >= (lc ->> 'issued')::timestamptz + interval '400 milliseconds';
  if not ok then
    misses := case when p.stats -> 'lcMiss' ->> 'd' = today then coalesce((p.stats -> 'lcMiss' ->> 'n')::int, 0) + 1 else 1 end;
    update players set stats = jsonb_set(stats, '{lcMiss}', jsonb_build_object('d', today, 'n', misses)) where pid = p_pid;
    if misses >= 2 then perform oc_flag(p_pid, 'legend_check_failed', jsonb_build_object('missesToday', misses)); end if;
    select * into l from legends where id = (lc ->> 'legend')::int;
    return jsonb_build_object('result', 'escaped', 'slow', now() > (lc ->> 'issued')::timestamptz + interval '45 seconds',
      'legend', jsonb_build_object('name', l.name, 'sp', l.species, 'colors', l.colors, 'lb', l.lb), 'now', now());
  end if;
  select * into l from legends where id = (lc ->> 'legend')::int and active and owner_pid is null for update;
  if l.id is null then return jsonb_build_object('result', 'taken', 'now', now()); end if;
  update players set stats = jsonb_set(stats, '{lcPass}', to_jsonb(coalesce((stats ->> 'lcPass')::int, 0) + 1)) where pid = p_pid;
  return oc_legend_land(p, l.id, lc ->> 'bait', lc ->> 'spot', lc ->> 'per');
end $$;

-- Crankbait hook-set: starts the fight. Returns how hard the fish fights (0-1): bigger and more valuable fish are harder.
create or replace function public.lure_strike(p_pid uuid, p_secret text, p_idx int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; ln public.lines; s public.species; frac numeric; val numeric; d numeric;
begin
  p := oc_auth(p_pid, p_secret);
  select * into ln from lines where pid = p_pid and idx = p_idx for update;
  if ln.pid is null then perform oc_fail('no line there'); end if;
  if coalesce(oc_play(ln.bait), '') not in ('crank', 'jerk', 'top', 'walk', 'buzz') then perform oc_fail('that lure does not fight'); end if;
  if ln.snag_at is not null and now() >= ln.snag_at then perform oc_fail('your lure is snagged'); end if;
  if now() < ln.bite_at then perform oc_fail('nothing has hit it yet'); end if;
  if ln.fight_until is null and now() > ln.bite_at + interval '4 seconds' then
    delete from lines where pid = p_pid and idx = p_idx; return jsonb_build_object('result', 'missed', 'now', now()); end if;
  select * into s from species where id = ln.species;
  frac := case when s.max_lb > s.min_lb then greatest(0, least(1, (ln.lb - s.min_lb) / (s.max_lb - s.min_lb))) else 0.5 end;
  val := greatest(1, ln.lb * s.rate);
  d := greatest(0.1, least(1, 0.15 + 0.55 * power(frac, 0.7) + 0.30 * least(1, log(val) / 4)));
  if ln.variant is not null and ln.variant <> '' then d := least(1, d + 0.1); end if;
  d := greatest(0.1, d - 0.025 * coalesce((p.gear ->> 'reel')::int, 0)); -- a better reel makes the fight easier
  if ln.fight_until is null then perform oc_reaction(p_pid, extract(epoch from (now() - ln.bite_at)) * 1000); end if;
  -- the catch meter can't fill faster than this, even when played perfectly
  update lines set fight_until = coalesce(fight_until, now() + interval '90 seconds'),
    fight_min_at = coalesce(fight_min_at, now() + (0.55 / (0.22 - 0.08 * d)) * interval '1 second') where pid = p_pid and idx = p_idx;
  return jsonb_build_object('result', 'fight', 'difficulty', round(d, 2), 'now', now());
end $$;

-- A lure fish that got away (turned away, slow hook-set, or lost in the fight): the line comes back empty.
create or replace function public.lure_lose(p_pid uuid, p_secret text, p_idx int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; ln public.lines;
begin
  p := oc_auth(p_pid, p_secret);
  delete from lines where pid = p_pid and idx = p_idx and oc_is_lure(bait) returning * into ln;
  if ln.snag_at is not null and now() >= ln.snag_at then perform oc_lure_snapped(p_pid, ln.bait); end if;
  select * into p from players where pid = p_pid;
  return jsonb_build_object('result', 'lost', 'baits', to_jsonb(p.baits), 'gear', p.gear, 'now', now());
end $$;

create or replace function public.cast_line(p_pid uuid, p_secret text, p_idx int, p_bait text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; sp public.spots; mins numeric; r record; per text; ln public.lines; ac record; bite timestamptz; bt public.baits; lu jsonb; ln_n int; ln_left int; snag timestamptz; bperk jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  select * into sp from spots where id = p.spot;
  select * into bt from baits where id = p_bait;
  if p_idx < 0 or p_idx >= (p.gear ->> 'lines')::int then perform oc_fail('you do not have that line'); end if;
  if exists (select 1 from lines where pid = p_pid and idx = p_idx) then perform oc_fail('that line is already in the water'); end if;
  -- hand-worked lures: every 40-70 casts the player has to show they are really there
  if oc_is_lure(p_bait) and p.lure_casts >= p.lure_check_at then perform oc_fail('still_fishing'); end if;
  if oc_is_lure(p_bait) and p.stats ->> 'hr' = to_char(now() at time zone 'UTC', 'YYYYMMDDHH24') and coalesce((p.stats ->> 'hc')::int, 0) >= 240 then
    perform oc_fail('you have been fishing lures nonstop. Give your arms a rest until the top of the hour (soak baits still work)'); end if;
  if coalesce(bt.uses, 0) > 0 then
    if oc_lure_count(p.gear, p_bait) <= 0 then perform oc_fail(case when p.gear -> 'lures' ? p_bait then 'you are out of ' || lower(bt.name) || '. Buy more at the bait shop' else 'you do not own that bait' end); end if;
  elsif not (p_bait = any(p.baits)) then perform oc_fail('you do not own that bait'); end if;
  if not exists (select 1 from method_baits where method = sp.method and bait = p_bait) then perform oc_fail('that bait does not work here'); end if;
  select * into ac from oc_access(p, sp);
  if not (sp.region = any(p.regions)) and ac.host is null then perform oc_fail('you need your own ticket to fish here'); end if;
  if sp.need > 0 and sp.method = 'boat' and ac.boat_lvl < sp.need then perform oc_fail(case when sp.need = 1 then 'take out a kayak or bigger boat to fish here' else 'take out a skiff or bigger boat to fish this salt water' end); end if;
  if p_bait = 'deepbait' and not ac.rig then perform oc_fail('you need the deep-drop rig to use that'); end if;
  if p_bait = 'lure' and ac.boat_lvl < 5 then perform oc_fail('trolling lures need a sportfisher or bigger boat'); end if;
  mins := oc_bite_minutes(p.spot, p_bait, ac.mult, ac.small);
  if mins is null then perform oc_fail('nothing here bites on that'); end if;
  -- Lures and jigs are fished actively: the strike comes within seconds while the player works the lure.
  -- The fish is rolled as if the lure had fished for `mins` (same size rules), so cast_at is set that far back.
  bite := case when oc_is_lure(p_bait) then now() + ((case bt.play when 'crank' then 6 + random() * 16 when 'fly' then 9 + random() * 16 when 'jerk' then 6 + random() * 14 when 'top' then 7 + random() * 14 when 'walk' then 6 + random() * 14 when 'buzz' then 6 + random() * 14 else 8 + random() * 20 end) * interval '1 second')
               else now() + (mins * oc_finder_speed((p.gear ->> 'finder')::int) * interval '1 minute') end;
  per := oc_period(bite, sp.tz);
  -- a boat can make fish bigger (perk size) and legends likelier (perk luck): the Dilbar superyacht does both
  select perk into bperk from gear where id = ac.boat;
  select * into r from oc_roll(p.spot, p_bait, mins, per, ac.small, oc_rod_bonus((p.gear ->> 'rod')::int) + coalesce((bperk ->> 'size')::numeric, 0) + oc_town_buff(p.town, 'size') / 100.0);
  -- hard lures: this cast uses up one cast of the lure tied on (tie on a new one when it is worn out), and it might snag
  if coalesce(bt.uses, 0) > 0 then
    lu := coalesce(p.gear -> 'lures' -> p_bait, '{"n":0,"left":0}'::jsonb); ln_n := coalesce((lu ->> 'n')::int, 0); ln_left := coalesce((lu ->> 'left')::int, 0);
    if ln_left <= 0 then ln_n := ln_n - 1; ln_left := bt.uses; end if;
    ln_left := ln_left - 1;
    update players set gear = jsonb_set(gear || jsonb_build_object('lures', coalesce(gear -> 'lures', '{}'::jsonb)), array['lures', p_bait], jsonb_build_object('n', ln_n, 'left', ln_left)),
      baits = case when ln_n + ln_left > 0 then baits else array_remove(baits, p_bait) end where pid = p_pid;
    if random() < bt.snag and bite > now() + interval '6 seconds' then
      snag := now() + (3 + random() * (extract(epoch from (bite - now())) - 4)) * interval '1 second';
    end if;
  end if;
  if oc_is_lure(p_bait) then update players set lure_casts = lure_casts + 1 where pid = p_pid; end if;
  insert into lines (pid, idx, spot, bait, cast_at, bite_at, species, lb, inches, variant, snap, legend_roll, snag_at, wait_mins)
    values (p_pid, p_idx, p.spot, p_bait, case when oc_is_lure(p_bait) then bite - (mins * interval '1 minute') else now() end, bite, r.species, r.lb, r.inches, r.variant, random() < oc_reel_snap((p.gear ->> 'reel')::int), random() / (oc_finder_luck((p.gear ->> 'finder')::int) * coalesce((bperk ->> 'luck')::numeric, 1) * (1 + oc_town_buff(p.town, 'luck') / 100.0)), snag, mins)
    returning * into ln;
  select * into p from players where pid = p_pid;
  return jsonb_build_object('line', oc_line_json(ln, (p.gear ->> 'finder')::int), 'small', ac.small, 'baits', to_jsonb(p.baits), 'gear', p.gear, 'now', now());
end $$;

create or replace function public.reel_line(p_pid uuid, p_secret text, p_idx int) returns jsonb language plpgsql security definer set search_path = public as $$
declare soak boolean := false; ac record; pick_id text; cur public.species; p public.players; ln public.lines; sp public.spots; l public.legends; per text; mins numeric; test int; f public.fish; j jsonb; val bigint; nsp boolean; nbest boolean; worldrec boolean := false; prevbest numeric; cnt int; st jsonb; dl jsonb; reward bigint := 0; res jsonb; lc jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  select * into ln from lines where pid = p_pid and idx = p_idx for update;
  if ln.pid is null then perform oc_fail('no line there'); end if;
  delete from lines where pid = p_pid and idx = p_idx;
  if ln.snag_at is not null and now() >= ln.snag_at then
    perform oc_lure_snapped(p_pid, ln.bait); return jsonb_build_object('result', 'snagged', 'bait', ln.bait, 'now', now()); end if;
  if now() < ln.bite_at then return jsonb_build_object('result', 'early', 'now', now()); end if;
  -- a lure strike has to be answered within a few seconds, or the fish spits the hook
  if oc_is_lure(ln.bait) and now() > ln.bite_at + interval '4 seconds' and not (ln.fight_until is not null and now() <= ln.fight_until) then return jsonb_build_object('result', 'missed', 'now', now()); end if;
  -- anti-cheat: a fight "won" faster than the meter can fill means the fight was skipped
  if ln.fight_min_at is not null and now() < ln.fight_min_at - interval '300 milliseconds' then
    perform oc_flag(p_pid, 'skipped_fight', jsonb_build_object('early_ms', round(extract(epoch from (ln.fight_min_at - now())) * 1000)));
    return jsonb_build_object('result', 'missed', 'now', now()); end if;
  if oc_play(ln.bait) in ('jig', 'fly') and now() >= ln.bite_at then perform oc_reaction(p_pid, extract(epoch from (now() - ln.bite_at)) * 1000); end if;
  select * into sp from spots where id = ln.spot;
  per := oc_period(ln.bite_at, sp.tz);
  mins := coalesce(ln.wait_mins, extract(epoch from (ln.bite_at - ln.cast_at)) / 60);
  test := oc_line_test((p.gear ->> 'line')::int);
  -- a legend?
  select * into l from legends where spot = ln.spot and active and owner_pid is null and bait = ln.bait and period = per and mins >= min_wait and ln.legend_roll < 1.0 / oc_legend_odds(legends) order by id limit 1 for update;
  if l.id is not null then
    if test < l.min_line then
      update players set stats = jsonb_set(stats, '{snaps}', to_jsonb(coalesce((stats ->> 'snaps')::int, 0) + 1)) where pid = p_pid;
      return jsonb_build_object('result', 'legendsnap', 'legend', jsonb_build_object('name', l.name, 'sp', l.species, 'colors', l.colors, 'lb', l.lb), 'now', now());
    end if;
    -- Auto-clickers: before a legend lands, the player has to show they are really there (legend_answer).
    -- Older copies of the game cannot show the check (they say onecast/1.3 or less). The iPhone app (1.1, 1.2) lands it as before unless the player
    -- was flagged as a bot in the last week. A web page left open since before this update is simply out of date: it loses it, and a reload fixes that.
    if oc_client_ver() is not null and oc_client_ver() < 1.4 then
      if not oc_is_app() or exists (select 1 from cheat_flags c where c.pid = p_pid and not c.cleared and c.at > now() - interval '7 days'
                  and c.kind in ('bot_reactions', 'too_many_catches', 'skipped_fight', 'legend_check_failed')) then
        return jsonb_build_object('result', 'legendsnap', 'legend', jsonb_build_object('name', l.name, 'sp', l.species, 'colors', l.colors, 'lb', l.lb), 'now', now());
      end if;
      return oc_legend_land(p, l.id, ln.bait, ln.spot, per);
    end if;
    lc := jsonb_build_object('legend', l.id, 'cell', floor(random() * 16)::int, 'issued', now(), 'bait', ln.bait, 'spot', ln.spot, 'per', per);
    update players set lcheck = lc where pid = p_pid;
    return jsonb_build_object('result', 'legendcheck', 'cell', (lc ->> 'cell')::int, 'secs', 45,
      'legend', jsonb_build_object('name', l.name, 'sp', l.species, 'colors', l.colors, 'lb', l.lb), 'now', now());
  end if;
  if ln.species is null then return jsonb_build_object('result', 'nothing', 'now', now()); end if;
  -- The 12-hour soak: a bait line left out for 12 hours or more always brings in a fish of at least 20 lb,
  -- if anything at this spot that takes this bait can grow that big (hand-worked lures and small-fish-only water don't count).
  if not oc_is_lure(ln.bait) and now() - ln.cast_at >= interval '12 hours' and ln.lb < 20 then
    select * into ac from oc_access(p, sp);
    if not ac.small then
      select * into cur from species where id = ln.species;
      if cur.max_lb >= 20 then pick_id := null;
      else
        select s.id into pick_id from spot_species ss join species s on s.id = ss.species join species_baits sb on sb.species = s.id and sb.bait = ln.bait
          where ss.spot = ln.spot and ss.w > 0 and sb.w > 0 and s.max_lb >= 20 and (s.event is null or oc_event_on(s.event))
          order by -log(random()) / (ss.w * sb.w) limit 1;
      end if;
      if cur.max_lb >= 20 or pick_id is not null then
        if pick_id is not null then ln.species := pick_id; select * into cur from species where id = pick_id; end if;
        ln.lb := round((20 + (least(cur.max_lb, 20 + (cur.max_lb - 20) * 0.35) - 20) * power(random(), 1.5)) * 16) / 16;
        ln.inches := round(cur.k * cbrt(ln.lb) * 4) / 4;
        soak := true;
      end if;
    end if;
  end if;
  if ln.lb > test and ln.snap then
    update players set stats = jsonb_set(stats, '{snaps}', to_jsonb(coalesce((stats ->> 'snaps')::int, 0) + 1)) where pid = p_pid;
    return jsonb_build_object('result', 'snap', 'sp', oc_app_sp(ln.species), 'lb', ln.lb, 'test', test, 'now', now());
  end if;
  insert into fish (pid, species, lb, inches, variant, bait, spot, period, caught_by)
    values (p_pid, ln.species, ln.lb, ln.inches, ln.variant, ln.bait, ln.spot, per, p_pid) returning * into f;
  -- journal and stats
  j := p.journal -> ln.species;
  nsp := j is null;
  prevbest := coalesce((j ->> 'best')::numeric, 0);
  nbest := ln.lb > prevbest;
  j := jsonb_build_object('n', coalesce((j ->> 'n')::int, 0) + 1, 'best', greatest(prevbest, ln.lb), 'first', coalesce(j -> 'first', to_jsonb(now())),
         'golden', coalesce((j ->> 'golden')::boolean, false) or ln.variant = 'golden', 'albino', coalesce((j ->> 'albino')::boolean, false) or ln.variant = 'albino');
  st := p.stats;
  st := st || jsonb_build_object('catches', coalesce((st ->> 'catches')::int, 0) + 1, 'bestlb', greatest(coalesce((st ->> 'bestlb')::numeric, 0), ln.lb),
        'golden', coalesce((st ->> 'golden')::int, 0) + (case when ln.variant = 'golden' then 1 else 0 end),
        'albino', coalesce((st ->> 'albino')::int, 0) + (case when ln.variant = 'albino' then 1 else 0 end),
        'bonus', coalesce((st ->> 'bonus')::int, 0),
        'dawn', coalesce((st ->> 'dawn')::int, 0) + (case when per = 'dawn' then 1 else 0 end),
        'dusk', coalesce((st ->> 'dusk')::int, 0) + (case when per = 'dusk' then 1 else 0 end),
        'night', coalesce((st ->> 'night')::int, 0) + (case when per = 'night' then 1 else 0 end),
        'longest', greatest(coalesce((st ->> 'longest')::numeric, 0), round(mins)));
  if not (st -> 'spots' ? ln.spot) then st := jsonb_set(st, '{spots}', coalesce(st -> 'spots', '[]'::jsonb) || to_jsonb(ln.spot)); end if;
  if not (st -> 'regions' ? sp.region) then st := jsonb_set(st, '{regions}', coalesce(st -> 'regions', '[]'::jsonb) || to_jsonb(sp.region)); end if;
  -- daily challenge
  dl := oc_daily(p, now());
  if (dl ->> 'done')::boolean is not true then
    dl := jsonb_set(dl, '{progress}', to_jsonb(coalesce((dl ->> 'progress')::int, 0) + (case dl ->> 'type'
      when 'count' then 1
      when 'weight' then (case when ln.lb >= (dl ->> 'lb')::numeric then 1 else 0 end)
      when 'prime' then (case when per in ('dawn','dusk') then 1 else 0 end)
      when 'species' then (case when (dl -> 'seen') ? ln.species then 0 else 1 end)
      else 0 end)));
    if dl ->> 'type' = 'species' and not ((dl -> 'seen') ? ln.species) then dl := jsonb_set(dl, '{seen}', coalesce(dl -> 'seen', '[]'::jsonb) || to_jsonb(ln.species)); end if;
    if (dl ->> 'progress')::int >= (dl ->> 'goal')::int then
      reward := (dl ->> 'reward')::bigint; dl := dl || jsonb_build_object('done', true, 'doneAt', now());
      st := st || jsonb_build_object('dailies', coalesce((st ->> 'dailies')::int, 0) + 1);
    end if;
  end if;
  update players set journal = jsonb_set(journal, array[ln.species], j), stats = st, daily = dl, coins = coins + reward where pid = p_pid;
  -- world record news: the biggest of its kind ever kept, once a few have been caught
  select count(*), max(lb) into cnt, prevbest from fish x where x.species = ln.species and x.id <> f.id and x.legend_id is null and not exists (select 1 from players q where q.pid = x.pid and q.no_board);
  if cnt >= 5 and ln.lb > prevbest and not p.no_board then worldrec := true;
    perform oc_news('record', p_pid, p.name || '#' || p.tag || ' set a world record: a ' || (select name from species where id = ln.species) || ' of ' || oc_fmt_lb(ln.lb) || '!', jsonb_build_object('sp', ln.species, 'lb', ln.lb, 'fish', f.id)); end if;
  if ln.variant is not null then
    perform oc_news(ln.variant, p_pid, p.name || '#' || p.tag || ' caught a ' || ln.variant || ' ' || (select name from species where id = ln.species) || '!', jsonb_build_object('sp', ln.species, 'lb', ln.lb, 'variant', ln.variant, 'fish', f.id)); end if;
  res := jsonb_build_object('result', 'catch', 'fish', oc_fish_json(f), 'newSpecies', nsp, 'newBest', nbest, 'worldRecord', worldrec, 'minutes', round(mins), 'daily', dl, 'reward', reward, 'now', now());
  res := res || jsonb_build_object('derby', oc_derby_enter(p_pid, f));
  perform oc_club_score(p, ln.lb);
  perform oc_rate_note(p_pid);
  if soak then res := res || jsonb_build_object('soakBonus', true); end if;
  return res;
end $$;

-- ============ the weekend derby ============
-- The derby for the weekend at or after ts (Saturday 00:00 to Monday 00:00, US Eastern). Made on first use.
create or replace function public.oc_derby_at(ts timestamptz) returns public.derbies language plpgsql as $$
declare cfg jsonb; tz text; loc timestamp; sat date; dkey text; d public.derbies; rot jsonb; n int;
begin
  select c.v into cfg from config c where c.k = 'derby';
  tz := coalesce(cfg ->> 'tz', 'America/New_York');
  loc := ts at time zone tz;
  sat := loc::date + (6 - extract(isodow from loc)::int);
  dkey := 'd' || to_char(sat, 'YYYY-MM-DD');
  select * into d from derbies where key = dkey;
  if d.key is null then
    rot := coalesce(cfg -> 'rotation', '["largemouth"]'::jsonb); n := jsonb_array_length(rot);
    insert into derbies (key, species, starts_at, ends_at)
      values (dkey, coalesce(cfg -> 'special' -> dkey ->> 'sp', rot ->> (((((sat - date '2026-01-03') / 7) % n) + n) % n)), (sat::timestamp) at time zone tz, ((sat + 2)::timestamp) at time zone tz)
      on conflict (key) do nothing;
    select * into d from derbies where key = dkey;
  end if;
  return d;
end $$;

-- Pays out every derby that has ended: prizes for the top 10 (and the cap for 1st), a little something for everyone who entered.
create or replace function public.oc_derby_award() returns void language plpgsql as $$
declare d public.derbies; cfg jsonb; rec record; rk int; res jsonb; prize bigint; sp text; hat text;
begin
  select c.v into cfg from config c where c.k = 'derby';
  hat := coalesce(cfg ->> 'hat', 'hat_derby');
  for d in select * from derbies where not awarded and ends_at <= now() order by ends_at for update skip locked loop
    res := '[]'::jsonb; rk := 0;
    select name into sp from species where id = d.species;
    for rec in select e.*, p.name, p.tag from derby_entries e join players p on p.pid = e.pid
               where e.derby = d.key and not p.banned and not p.hidden and not p.no_board order by e.lb desc, e.caught_at loop
      rk := rk + 1;
      prize := coalesce((cfg -> 'prizes' ->> (rk - 1))::bigint, 0) + coalesce((cfg ->> 'entry')::bigint, 0);
      update players set coins = coins + prize,
        items = (case when rk = 1 and not (hat = any(items)) then array_append(items, hat) else items end),
        stats = stats || jsonb_build_object('derbies', coalesce((stats ->> 'derbies')::int, 0) + 1, 'derbyWins', coalesce((stats ->> 'derbyWins')::int, 0) + (case when rk = 1 then 1 else 0 end))
        where pid = rec.pid;
      if rk <= 10 then res := res || jsonb_build_object('rank', rk, 'pid', rec.pid, 'name', rec.name, 'tag', rec.tag, 'lb', rec.lb, 'variant', rec.variant, 'prize', prize); end if;
    end loop;
    update derbies set awarded = true, results = res where key = d.key;
    if rk > 0 then
      perform oc_news('derby', (res -> 0 ->> 'pid')::uuid, (res -> 0 ->> 'name') || '#' || (res -> 0 ->> 'tag') || ' won the ' || sp || ' Derby with a ' || oc_fmt_lb((res -> 0 ->> 'lb')::numeric) || ' fish! ' || rk || ' angler' || (case when rk = 1 then '' else 's' end) || ' entered.',
        jsonb_build_object('sp', d.species, 'lb', (res -> 0 ->> 'lb')::numeric, 'derby', d.key));
    end if;
  end loop;
end $$;

-- Called for every kept catch: during a derby, a fish of the featured kind is entered (only your biggest counts).
create or replace function public.oc_derby_enter(p_pid uuid, f public.fish) returns jsonb language plpgsql as $$
declare d public.derbies; prev numeric; rk int; n int; best numeric;
begin
  d := oc_derby_at(now());
  if now() < d.starts_at or now() >= d.ends_at or f.species <> d.species or f.legend_id is not null then return null; end if;
  select lb into prev from derby_entries where derby = d.key and pid = p_pid;
  if prev is null or f.lb > prev then
    insert into derby_entries (derby, pid, lb, inches, variant, spot, caught_at) values (d.key, p_pid, f.lb, f.inches, f.variant, f.spot, now())
      on conflict (derby, pid) do update set lb = excluded.lb, inches = excluded.inches, variant = excluded.variant, spot = excluded.spot, caught_at = excluded.caught_at;
  end if;
  best := greatest(coalesce(prev, 0), f.lb);
  select count(*) + 1 into rk from derby_entries e join players p on p.pid = e.pid where e.derby = d.key and not p.hidden and not p.banned and not p.no_board and (e.lb > best or (e.lb = best and e.pid <> p_pid and e.caught_at < (select caught_at from derby_entries where derby = d.key and pid = p_pid)));
  select count(*) into n from derby_entries where derby = d.key;
  return jsonb_build_object('key', d.key, 'sp', oc_app_sp(d.species), 'lb', f.lb, 'best', best, 'improved', prev is null or f.lb > prev, 'first', prev is null, 'rank', rk, 'entrants', n);
end $$;

-- The derby page: this weekend's (or the next) derby, the live top 10, your place, and last weekend's winners.
create or replace function public.get_derby(p_pid uuid default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare d public.derbies; cfg jsonb; board jsonb; me jsonb; last public.derbies; n int; myrank int;
begin
  perform oc_derby_award();
  select c.v into cfg from config c where c.k = 'derby';
  d := oc_derby_at(now());
  if now() >= d.ends_at then d := oc_derby_at(now() + interval '2 days'); end if; -- Monday: show next weekend
  select coalesce(jsonb_agg(x order by x.rank), '[]'::jsonb) into board from (
    select row_number() over (order by e.lb desc, e.caught_at) as rank, e.pid, p.name, p.tag, e.lb, e.inches, e.variant, e.spot, e.caught_at as at
    from derby_entries e join players p on p.pid = e.pid where e.derby = d.key and not p.hidden and not p.banned and not p.no_board order by e.lb desc, e.caught_at limit 10) x;
  select count(*) into n from derby_entries e join players p on p.pid = e.pid where e.derby = d.key and not p.hidden and not p.banned and not p.no_board;
  if p_pid is not null then
    select jsonb_build_object('lb', e.lb, 'inches', e.inches, 'rank', (select count(*) + 1 from derby_entries o join players q on q.pid = o.pid where o.derby = d.key and not q.hidden and not q.banned and not q.no_board and (o.lb > e.lb or (o.lb = e.lb and o.caught_at < e.caught_at))))
      into me from derby_entries e where e.derby = d.key and e.pid = p_pid;
  end if;
  select * into last from derbies where awarded and key < d.key order by key desc limit 1;
  return jsonb_build_object('key', d.key, 'sp', oc_app_sp(d.species), 'startsAt', d.starts_at, 'endsAt', d.ends_at, 'live', now() >= d.starts_at and now() < d.ends_at,
    'board', board, 'entrants', n, 'me', me, 'prizes', cfg -> 'prizes', 'entry', cfg -> 'entry',
    'last', case when last.key is null then null else jsonb_build_object('key', last.key, 'sp', oc_app_sp(last.species), 'results', last.results) end, 'now', now());
end $$;

create or replace function public.oc_fmt_lb(lb numeric) returns text language plpgsql immutable as $$
declare oz int; p int; o int;
begin
  if lb >= 100 then return to_char(round(lb), 'FM999,999,999') || ' lb'; end if;
  oz := round(lb * 16); p := oz / 16; o := oz % 16;
  if p = 0 then return o || ' oz'; elsif o = 0 then return p || ' lb'; else return p || ' lb ' || o || ' oz'; end if;
end $$;

-- Today's challenge for a player, made fresh each day (UTC) from the date and their progress.
create or replace function public.oc_daily(p public.players, ts timestamptz) returns jsonb language plpgsql stable as $$
declare day text := to_char(ts at time zone 'UTC', 'YYYY-MM-DD'); d jsonb := p.daily; h int; typ text; goal int; lbn numeric; reward bigint; avg numeric;
begin
  if d ->> 'day' = day then return d; end if;
  h := abs(hashtext(day || p.pid::text));
  avg := case when coalesce((p.stats ->> 'catches')::int, 0) > 0 then coalesce((p.stats ->> 'earned')::numeric, 0) / greatest(1, (p.stats ->> 'sold')::numeric) else 5 end;
  reward := greatest(150, round(avg * 6));
  case h % 4
    when 0 then typ := 'count'; goal := 4;
    when 1 then typ := 'weight'; goal := 1; lbn := greatest(1, round(coalesce((p.stats ->> 'bestlb')::numeric, 1) * 0.5));
    when 2 then typ := 'prime'; goal := 2;
    else typ := 'species'; goal := 3;
  end case;
  return jsonb_build_object('day', day, 'type', typ, 'goal', goal, 'lb', lbn, 'progress', 0, 'reward', reward, 'done', false, 'seen', '[]'::jsonb);
end $$;

create or replace function public.sell_fish(p_pid uuid, p_secret text, p_ids bigint[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; total bigint := 0; n int := 0; f public.fish; v bigint; newcoins bigint; bonus bigint := 0; meal bigint := 0;
begin
  p := oc_auth(p_pid, p_secret);
  if p_ids is null or array_length(p_ids, 1) is null or array_length(p_ids, 1) > 500 then perform oc_fail('nothing to sell'); end if;
  for f in select * from fish where id = any(p_ids) and pid = p_pid for update loop
    if f.legend_id is not null then perform oc_fail('legends cannot be sold'); end if;
    if f.released then continue; end if;
    -- a fish you offered in an open trade stays put until the trade ends (selling it used to jam the trade)
    if exists (select 1 from trades t where t.status = 'open' and f.id = any(t.a_fish || t.b_fish)) then continue; end if;
    v := oc_fish_value(f.species, f.lb, f.variant);
    if v <= 0 then perform oc_fail('that fish is catch and release'); end if;
    total := total + v; n := n + 1;
    delete from fish where id = f.id;
  end loop;
  -- the club Lodge: fish sell for 1% more per level
  bonus := floor(total * oc_lodge(p_pid) / 100.0);
  meal := floor(total * oc_town_buff(p.town, 'sell') / 100.0);   -- a meal from Rosa's kitchen can add a little more
  total := total + bonus + meal;
  update players set coins = coins + total, stats = stats || jsonb_build_object('sold', coalesce((stats ->> 'sold')::int, 0) + n, 'earned', coalesce((stats ->> 'earned')::bigint, 0) + total) where pid = p_pid returning coins into newcoins;
  return jsonb_build_object('coins', newcoins, 'sold', n, 'total', total, 'clubBonus', bonus, 'mealBonus', meal, 'now', now());
end $$;

create or replace function public.buy(p_pid uuid, p_secret text, p_kind text, p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; price bigint; g public.gear; it public.items; rg public.regions; b public.baits; gr jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  gr := p.gear;
  if p_kind = 'bait' then
    select * into b from baits where id = p_id; if b.id is null then perform oc_fail('no such bait'); end if;
    if b.uses > 0 then return buy_lures(p_pid, p_secret, p_id, 1); end if;
    if p_id = any(p.baits) then perform oc_fail('you already own that'); end if;
    price := b.price;
    if p.coins < price then perform oc_fail('not enough coins'); end if;
    update players set coins = coins - price, baits = array_append(baits, p_id) where pid = p_pid;
  elsif p_kind = 'gear' then
    select * into g from gear where id = p_id; if g.id is null then perform oc_fail('no such gear'); end if;
    if g.id = 'devboat' then perform oc_fail('that boat is not for sale'); end if;
    price := g.price;
    if g.kind in ('rod','reel') then
      -- rods and reels: buy whichever you like; you fish with the best one you own
      if coalesce((gr ->> g.kind)::int, 0) >= g.lvl then perform oc_fail('you already have this or a better one'); end if;
      gr := jsonb_set(gr, array[g.kind], to_jsonb(g.lvl));
    elsif g.kind in ('line','lines','finder') then
      if (gr ->> g.kind)::int >= g.lvl then perform oc_fail('you already own that'); end if;
      if (gr ->> g.kind)::int <> g.lvl - 1 then perform oc_fail('buy the cheaper one first'); end if;
      gr := jsonb_set(gr, array[g.kind], to_jsonb(g.lvl));
    elsif g.kind = 'comfort' then
      if (gr ->> 'comfort')::boolean then perform oc_fail('you already own that'); end if;
      gr := jsonb_set(gr, '{comfort}', 'true'::jsonb);
    elsif g.kind = 'boat' then
      if gr -> 'boats' ? g.id then perform oc_fail('you already own that boat'); end if;
      gr := jsonb_set(jsonb_set(gr, '{boats}', coalesce(gr -> 'boats', '["paddle"]'::jsonb) || to_jsonb(g.id)), '{boat}', to_jsonb(g.id));
    elsif g.kind = 'book' then
      if coalesce(gr -> 'books', '[]'::jsonb) ? g.id then perform oc_fail('you already own that'); end if;
      gr := jsonb_set(gr, '{books}', coalesce(gr -> 'books', '[]'::jsonb) || to_jsonb(g.id));
    elsif g.kind = 'method' then
      if gr -> 'methods' ? g.id then perform oc_fail('you already own that'); end if;
      gr := jsonb_set(gr, '{methods}', (gr -> 'methods') || to_jsonb(g.id));
    end if;
    if p.coins < price then perform oc_fail('not enough coins'); end if;
    update players set coins = coins - price, gear = gr where pid = p_pid;
  elsif p_kind = 'item' then
    select * into it from items where id = p_id; if it.id is null or it.prize then perform oc_fail('no such item'); end if;
    if it.event is not null and not oc_event_on(it.event) then perform oc_fail('that is only sold during the event'); end if;
    if p_id = any(p.items) then perform oc_fail('you already own that'); end if;
    price := it.price;
    if p.coins < price then perform oc_fail('not enough coins'); end if;
    update players set coins = coins - price, items = array_append(items, p_id) where pid = p_pid;
  elsif p_kind = 'region' then
    select * into rg from regions where id = p_id; if rg.id is null then perform oc_fail('no such region'); end if;
    if p_id = any(p.regions) then perform oc_fail('you already have that ticket'); end if;
    price := rg.ticket;
    if p.coins < price then perform oc_fail('not enough coins'); end if;
    update players set coins = coins - price, regions = array_append(regions, p_id) where pid = p_pid;
  else perform oc_fail('what?');
  end if;
  select * into p from players where pid = p_pid;
  return jsonb_build_object('coins', p.coins, 'baits', to_jsonb(p.baits), 'gear', p.gear, 'items', to_jsonb(p.items), 'regions', to_jsonb(p.regions), 'now', now());
end $$;

create or replace function public.travel(p_pid uuid, p_secret text, p_spot text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; sp public.spots;
begin
  p := oc_auth(p_pid, p_secret);
  select * into sp from spots where id = p_spot; if sp.id is null then perform oc_fail('no such spot'); end if;
  if not (sp.region = any(p.regions)) then perform oc_fail('you need a ticket to that region first'); end if;
  if exists (select 1 from lines where pid = p_pid) then perform oc_fail('reel in all your lines before you travel'); end if;
  if exists (select 1 from crews c where c.host = p_pid and c.status = 'aboard' and exists (select 1 from lines l where l.pid = c.guest)) then perform oc_fail('your crew still has lines in the water'); end if;
  delete from crews where guest = p_pid;
  update players set spot = p_spot where pid = p_pid;
  -- the crew sails with the host
  update players set spot = p_spot where pid in (select guest from crews where host = p_pid and status = 'aboard');
  update crews set spot = p_spot where host = p_pid and status = 'aboard';
  select * into p from players where pid = p_pid;
  return jsonb_build_object('spot', p_spot, 'legendsHere', (select coalesce(jsonb_agg(oc_legend_json(l)), '[]'::jsonb) from legends l where l.spot = p_spot and l.active and l.owner_pid is null), 'now', now());
end $$;

create or replace function public.release_legend(p_pid uuid, p_secret text, p_fish bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; f public.fish; l public.legends;
begin
  p := oc_auth(p_pid, p_secret);
  select * into f from fish where id = p_fish and pid = p_pid for update;
  if f.id is null or f.legend_id is null or f.released then perform oc_fail('that is not a legend you own'); end if;
  select * into l from legends where id = f.legend_id for update;
  update fish set released = true, locked_until = null where id = f.id;
  update legends set owner_pid = null, caught_at = null, fish_id = null, created_at = now(), history = history || jsonb_build_object('pid', p_pid, 'name', p.name || '#' || p.tag, 'how', 'released', 'at', now()) where id = l.id;
  perform oc_news('release', p_pid, p.name || '#' || p.tag || ' released ' || upper(l.name) || ' back into ' || (select name from spots where id = l.spot) || '. It is out there again!', jsonb_build_object('legend', l.id, 'sp', l.species, 'colors', l.colors, 'name', l.name, 'spot', l.spot));
  return jsonb_build_object('ok', true, 'now', now());
end $$;

create or replace function public.set_boat(p_pid uuid, p_secret text, p_boat text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; g jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  if not (coalesce(p.gear -> 'boats', '["paddle"]'::jsonb) ? p_boat) then perform oc_fail('you do not own that boat'); end if;
  if exists (select 1 from lines where pid = p_pid) then perform oc_fail('reel in your lines before you switch boats'); end if;
  update players set gear = jsonb_set(gear, '{boat}', to_jsonb(p_boat)) where pid = p_pid returning gear into g;
  return jsonb_build_object('gear', g, 'now', now());
end $$;

-- ============ crews: fishing together ============
create or replace function public.oc_crew_json(me uuid) returns jsonb language plpgsql stable as $$
declare v_host uuid; c public.crews;
begin
  select * into c from crews where guest = me and status = 'aboard';
  v_host := coalesce(c.host, me);
  return jsonb_build_object(
    'host', v_host, 'hostName', (select name || '#' || tag from players where pid = v_host), 'boat', (select oc_app_boat(gear ->> 'boat') from players where pid = v_host),
    'spot', (select oc_app_spot(spot) from players where pid = v_host), 'guest', c.guest is not null, 'cap', oc_crew_cap(v_host),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'outfit', p.outfit, 'host', p.pid = v_host, 'online', p.last_seen > now() - interval '5 minutes',
        'lines', (select coalesce(jsonb_agg(jsonb_build_object('idx', l.idx, 'bait', l.bait, 'castAt', l.cast_at, 'biteAt', l.bite_at) order by l.idx), '[]'::jsonb) from lines l where l.pid = p.pid
                  and not (oc_old_app() and exists (select 1 from baits x where x.id = l.bait and x.app_min is not null))),
        'recent', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'sp', oc_app_sp(f.species), 'lb', f.lb, 'variant', f.variant, 'legend', f.legend_id, 'at', f.caught_at) order by f.caught_at desc), '[]'::jsonb)
                   from (select * from fish where pid = p.pid and caught_at > now() - interval '15 minutes' order by caught_at desc limit 5) f)) order by (p.pid = v_host) desc, p.name), '[]'::jsonb)
      from players p where p.pid = v_host or p.pid in (select cc.guest from crews cc where cc.host = v_host and cc.status = 'aboard')),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('host', c2.host, 'name', h.name || '#' || h.tag, 'spot', oc_app_spot(h.spot), 'boat', oc_app_boat(h.gear ->> 'boat'))), '[]'::jsonb)
      from crews c2 join players h on h.pid = c2.host where c2.guest = me and c2.status = 'invited' and c2.created_at > now() - interval '1 hour'),
    'now', now());
end $$;

create or replace function public.oc_crew_cap(p_host uuid) returns int language sql stable as $$
  select case (select gear ->> 'boat' from players where pid = p_host) when 'devboat' then 12 when 'superyacht' then 12 else 3 end $$;

-- a guest hopping off goes back to where they were, unless they have their own ticket for where the boat is
create or replace function public.oc_crew_home(p_guest uuid) returns void language plpgsql as $$
begin
  update players pl set spot = c.from_spot from crews c, spots s
   where c.guest = pl.pid and pl.pid = p_guest and c.status = 'aboard' and c.from_spot is not null
     and s.id = pl.spot and not (s.region = any(pl.regions));
end $$;

create or replace function public.crew_invite(p_pid uuid, p_secret text, p_friend uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; x uuid; y uuid; cur public.crews;
begin
  p := oc_auth(p_pid, p_secret);
  x := least(p_pid, p_friend); y := greatest(p_pid, p_friend);
  if not exists (select 1 from friends where a = x and b = y and status = 'accepted') or oc_blocked(p_pid, p_friend) then perform oc_fail('you can only invite friends'); end if;
  if exists (select 1 from crews where guest = p_pid and status = 'aboard') then perform oc_fail('you are on someone else''s boat right now'); end if;
  if (select count(*) from crews where host = p_pid and status = 'aboard') >= oc_crew_cap(p_pid) then perform oc_fail('your boat is full (' || oc_crew_cap(p_pid) || ' guests)'); end if;
  select * into cur from crews where guest = p_friend;
  if cur.guest is not null and cur.status = 'aboard' then perform oc_fail('they are already on a boat'); end if;
  insert into crews (guest, host, status, spot, created_at) values (p_friend, p_pid, 'invited', p.spot, now())
    on conflict (guest) do update set host = excluded.host, status = 'invited', spot = excluded.spot, created_at = now();
  return oc_crew_json(p_pid);
end $$;

create or replace function public.crew_respond(p_pid uuid, p_secret text, p_host uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; h public.players;
begin
  p := oc_auth(p_pid, p_secret);
  if not exists (select 1 from crews where guest = p_pid and host = p_host and status = 'invited') then perform oc_fail('that invite is gone'); end if;
  if not p_accept then delete from crews where guest = p_pid; return oc_crew_json(p_pid); end if;
  if exists (select 1 from lines where pid = p_pid) then perform oc_fail('reel in your lines before you hop aboard'); end if;
  if exists (select 1 from crews where host = p_pid and status = 'aboard') then perform oc_fail('you have your own crew right now'); end if;
  if (select count(*) from crews where host = p_host and status = 'aboard') >= oc_crew_cap(p_host) then perform oc_fail('that boat is full'); end if;
  select * into h from players where pid = p_host;
  update crews set status = 'aboard', spot = h.spot, from_spot = p.spot, created_at = now() where guest = p_pid;
  update players set spot = h.spot where pid = p_pid;
  return oc_crew_json(p_pid);
end $$;

create or replace function public.crew_leave(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  perform oc_crew_home(p_pid);
  perform oc_crew_home(c.guest) from crews c where c.host = p_pid;
  delete from crews where guest = p_pid or host = p_pid;
  return oc_crew_json(p_pid);
end $$;

create or replace function public.get_crew(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  return oc_crew_json(p_pid);
end $$;

-- ============ fish index rewards ============
create or replace function public.oc_index_species(p_kind text) returns setof text language sql stable as $$
  select id from species where p_kind = 'all' and event is null
  union
  select distinct ss.species from spot_species ss join spots s on s.id = ss.spot join species x on x.id = ss.species
   where p_kind <> 'all' and ss.w > 0 and x.event is null and (case when p_kind = 'fresh' then s.water = 'fresh' else s.water <> 'fresh' end) $$;

create or replace function public.claim_index(p_pid uuid, p_secret text, p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; prize bigint; item text; missing int; label text;
begin
  p := oc_auth(p_pid, p_secret);
  if p_kind = 'fresh' then prize := 50000; item := 'hat_river'; label := 'every freshwater fish';
  elsif p_kind = 'salt' then prize := 100000; item := 'hat_tide'; label := 'every saltwater fish';
  elsif p_kind = 'all' then prize := 1000000; item := 'hat_master'; label := 'EVERY FISH IN THE GAME';
  else perform oc_fail('no such reward'); end if;
  if coalesce((p.stats -> 'index' ->> p_kind)::boolean, false) then perform oc_fail('you already claimed that reward'); end if;
  select count(*) into missing from oc_index_species(p_kind) x where not (p.journal ? x);
  if missing > 0 then perform oc_fail('you still need ' || missing || ' more fish'); end if;
  update players set coins = coins + prize,
    items = case when item = any(items) then items else array_append(items, item) end,
    stats = jsonb_set(stats, '{index}', coalesce(stats -> 'index', '{}'::jsonb) || jsonb_build_object(p_kind, true))
    where pid = p_pid returning * into p;
  perform oc_news('index', p_pid, p.name || '#' || p.tag || ' caught ' || label || '!', jsonb_build_object('kind', p_kind));
  return jsonb_build_object('ok', true, 'coins', p.coins, 'items', to_jsonb(p.items), 'stats', p.stats, 'reward', prize, 'item', item, 'now', now());
end $$;

-- ============ guidebooks: the legends chapter (the secret bait, time, soak and line) ============
create or replace function public.get_guide(p_pid uuid, p_secret text, p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; my_line int;
begin
  p := oc_auth(p_pid, p_secret);
  if p_kind not in ('fresh', 'salt') then perform oc_fail('no such guidebook'); end if;
  if not coalesce(p.gear -> 'books', '[]'::jsonb) ? ('book_' || p_kind) then perform oc_fail('buy the guidebook first'); end if;
  my_line := oc_line_test((p.gear ->> 'line')::int);
  -- hints, not answers: the exact bait, time, soak and line never leave the server
  return jsonb_build_object('legends', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'spot', l.spot, 'name', l.name, 'sp', l.species, 'tier', l.tier, 'lb', l.lb, 'clue', l.clue, 'colors', l.colors,
      'baitHint', case l.bait when 'worm' then 'something that wriggles' when 'minnow' then 'a small live fish' when 'sucker' then 'a big live fish' when 'cut' then 'something that smells strong'
                    when 'shrimp' then 'something with legs from the shallows' when 'squid' then 'something with tentacles' when 'mullet' then 'a live fish from the salt' when 'lure' then 'something shiny pulled behind a boat'
                    when 'deepbait' then 'the heaviest rig there is' when 'crank' then 'something that wobbles' when 'jig' then 'something that hops' when 'fly' then 'something that floats' else case oc_play(l.bait) when 'top' then 'something on the surface' when 'walk' then 'something on the surface' when 'buzz' then 'something on the surface' else 'something special' end end,
      'timeHint', case l.period when 'dawn' then 'when the light is low' when 'dusk' then 'when the light is low' when 'day' then 'while the sun is up' else 'in the dark' end,
      'soakHint', case when oc_is_lure(l.bait) then 'no wait at all, if you work it right' when l.min_wait < 60 then 'a short wait' when l.min_wait <= 240 then 'a long wait' else 'a very long wait' end,
      'lineHint', case when l.min_line <= 30 then 'a decent line' when l.min_line <= 60 then 'a strong line' when l.min_line <= 150 then 'a very strong line' else 'the strongest line you can get' end,
      'lineOk', my_line >= l.min_line, 'owner', l.owner_pid,
      'ownerName', (select o.name || '#' || o.tag from players o where o.pid = l.owner_pid and not o.hidden)) order by s.region, l.name), '[]'::jsonb)
    from legends l join spots s on s.id = l.spot where l.active and (case when p_kind = 'fresh' then s.water = 'fresh' else s.water <> 'fresh' end)), 'now', now());
end $$;

-- ============ blocking ============
create or replace function public.oc_blocked(a uuid, b uuid) returns boolean language sql stable as $$
  select exists (select 1 from blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a)) $$;

create or replace function public.block_player(p_pid uuid, p_secret text, p_target uuid, p_block boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; x uuid; y uuid;
begin
  p := oc_auth(p_pid, p_secret);
  if p_target is null or p_target = p_pid then perform oc_fail('you cannot block yourself'); end if;
  if not exists (select 1 from players where pid = p_target) then perform oc_fail('no such player'); end if;
  if p_block then
    insert into blocks (blocker, blocked) values (p_pid, p_target) on conflict do nothing;
    x := least(p_pid, p_target); y := greatest(p_pid, p_target);
    delete from friends where a = x and b = y;                                       -- no longer friends
    update trades set status = 'cancelled' where a = x and b = y and status = 'open'; -- open trades end
    perform oc_crew_home(c.guest) from crews c where (c.guest = p_pid and c.host = p_target) or (c.guest = p_target and c.host = p_pid);
    delete from crews where (guest = p_pid and host = p_target) or (guest = p_target and host = p_pid); -- off each other's boats
    delete from reactions r using fish f where r.fish_id = f.id and f.pid = p_pid and r.pid = p_target; -- their stickers on your fish go away
  else
    delete from blocks where blocker = p_pid and blocked = p_target;
  end if;
  return jsonb_build_object('ok', true, 'blocked', oc_block_list(p_pid), 'now', now());
end $$;

create or replace function public.oc_block_list(me uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('pid', o.pid, 'name', o.name, 'tag', o.tag) order by o.name), '[]'::jsonb)
  from blocks b join players o on o.pid = b.blocked where b.blocker = me $$;

-- ============ friends ============
create or replace function public.friend_request(p_pid uuid, p_secret text, p_name text, p_tag text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; o public.players; x uuid; y uuid; fr public.friends;
begin
  p := oc_auth(p_pid, p_secret);
  select * into o from players where lower(name) = lower(p_name) and tag = p_tag and not banned;
  if o.pid is null then perform oc_fail('no player with that name and tag'); end if;
  if o.pid = p_pid then perform oc_fail('that is you'); end if;
  if oc_blocked(p_pid, o.pid) then perform oc_fail('you cannot add that player'); end if;
  if (select count(*) from friends where a = p_pid or b = p_pid) >= 50 then perform oc_fail('friend list is full'); end if;
  x := least(p_pid, o.pid); y := greatest(p_pid, o.pid);
  select * into fr from friends where a = x and b = y;
  if fr.a is not null then
    if fr.status = 'accepted' then perform oc_fail('already friends'); end if;
    if fr.requested_by = p_pid then perform oc_fail('request already sent'); end if;
    update friends set status = 'accepted' where a = x and b = y;
    return jsonb_build_object('status', 'accepted', 'name', o.name, 'tag', o.tag);
  end if;
  insert into friends (a, b, status, requested_by) values (x, y, 'pending', p_pid);
  return jsonb_build_object('status', 'pending', 'name', o.name, 'tag', o.tag);
end $$;

create or replace function public.friend_respond(p_pid uuid, p_secret text, p_other uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; x uuid; y uuid;
begin
  p := oc_auth(p_pid, p_secret);
  x := least(p_pid, p_other); y := greatest(p_pid, p_other);
  if p_accept then
    update friends set status = 'accepted' where a = x and b = y and status = 'pending' and requested_by <> p_pid;
    if not found then perform oc_fail('no request from them'); end if;
  else
    delete from friends where a = x and b = y;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ============ trading ============
create or replace function public.oc_trade_json(t public.trades, me uuid) returns jsonb language plpgsql stable as $$
declare mine boolean := t.a = me; o public.players;
begin
  select * into o from players where pid = (case when mine then t.b else t.a end);
  return jsonb_build_object('id', t.id, 'status', t.status, 'updated', t.updated_at, 'other', o.name || '#' || o.tag, 'otherPid', o.pid,
    'myFish', (select coalesce(jsonb_agg(oc_fish_json(f)), '[]'::jsonb) from fish f where f.id = any(case when mine then t.a_fish else t.b_fish end)),
    'theirFish', (select coalesce(jsonb_agg(oc_fish_json(f)), '[]'::jsonb) from fish f where f.id = any(case when mine then t.b_fish else t.a_fish end)),
    'myCoins', case when mine then t.a_coins else t.b_coins end, 'theirCoins', case when mine then t.b_coins else t.a_coins end,
    'myReady', case when mine then t.a_ready else t.b_ready end, 'theirReady', case when mine then t.b_ready else t.a_ready end,
    'myConfirm', case when mine then t.a_confirm else t.b_confirm end, 'theirConfirm', case when mine then t.b_confirm else t.a_confirm end);
end $$;

create or replace function public.trade_open(p_pid uuid, p_secret text, p_other uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t public.trades; x uuid; y uuid;
begin
  p := oc_auth(p_pid, p_secret);
  x := least(p_pid, p_other); y := greatest(p_pid, p_other);
  if not exists (select 1 from friends where a = x and b = y and status = 'accepted') then perform oc_fail('you can only trade with friends'); end if;
  if oc_blocked(p_pid, p_other) then perform oc_fail('you can only trade with friends'); end if;
  select * into t from trades where a = x and b = y and status = 'open';
  if t.id is null then insert into trades (a, b) values (x, y) returning * into t; end if;
  return oc_trade_json(t, p_pid);
end $$;

create or replace function public.get_trade(p_pid uuid, p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t public.trades;
begin
  p := oc_auth(p_pid, p_secret);
  select * into t from trades where id = p_id and (a = p_pid or b = p_pid);
  if t.id is null then perform oc_fail('no such trade'); end if;
  return oc_trade_json(t, p_pid);
end $$;

create or replace function public.trade_set(p_pid uuid, p_secret text, p_id bigint, p_fish bigint[], p_coins bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t public.trades; fid bigint;
begin
  p := oc_auth(p_pid, p_secret);
  select * into t from trades where id = p_id and (a = p_pid or b = p_pid) and status = 'open' for update;
  if t.id is null then perform oc_fail('no such trade'); end if;
  if p_coins < 0 or p_coins > p.coins then perform oc_fail('not enough coins'); end if;
  if array_length(p_fish, 1) > 20 then perform oc_fail('too many fish'); end if;
  foreach fid in array coalesce(p_fish, '{}'::bigint[]) loop
    if not exists (select 1 from fish where id = fid and pid = p_pid and not released and (locked_until is null or locked_until < now())) then perform oc_fail('you cannot trade that fish yet'); end if;
  end loop;
  if t.a = p_pid then update trades set a_fish = coalesce(p_fish, '{}'), a_coins = p_coins, a_ready = false, b_ready = false, a_confirm = false, b_confirm = false, updated_at = now() where id = p_id returning * into t;
  else update trades set b_fish = coalesce(p_fish, '{}'), b_coins = p_coins, a_ready = false, b_ready = false, a_confirm = false, b_confirm = false, updated_at = now() where id = p_id returning * into t; end if;
  return oc_trade_json(t, p_pid);
end $$;

create or replace function public.trade_ready(p_pid uuid, p_secret text, p_id bigint, p_ready boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t public.trades;
begin
  p := oc_auth(p_pid, p_secret);
  select * into t from trades where id = p_id and (a = p_pid or b = p_pid) and status = 'open' for update;
  if t.id is null then perform oc_fail('no such trade'); end if;
  if t.a = p_pid then update trades set a_ready = p_ready, a_confirm = false, b_confirm = false, updated_at = now() where id = p_id returning * into t;
  else update trades set b_ready = p_ready, a_confirm = false, b_confirm = false, updated_at = now() where id = p_id returning * into t; end if;
  return oc_trade_json(t, p_pid);
end $$;

create or replace function public.trade_confirm(p_pid uuid, p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; t public.trades; pa public.players; pb public.players; fid bigint; f public.fish; l public.legends; ag jsonb; bg jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  select * into t from trades where id = p_id and (a = p_pid or b = p_pid) and status = 'open' for update;
  if t.id is null then perform oc_fail('no such trade'); end if;
  if not (t.a_ready and t.b_ready) then perform oc_fail('both players must be ready first'); end if;
  if t.a = p_pid then update trades set a_confirm = true, updated_at = now() where id = p_id returning * into t;
  else update trades set b_confirm = true, updated_at = now() where id = p_id returning * into t; end if;
  if not (t.a_confirm and t.b_confirm) then return oc_trade_json(t, p_pid); end if;
  -- both confirmed: check everything once more and swap in one step
  select * into pa from players where pid = t.a for update; select * into pb from players where pid = t.b for update;
  if pa.coins < t.a_coins or pb.coins < t.b_coins then
    update trades set status = 'failed', updated_at = now() where id = p_id returning * into t;
    return oc_trade_json(t, p_pid) || jsonb_build_object('reason', 'someone no longer has the coins they offered'); end if;
  if exists (select 1 from unnest(t.a_fish) u(x) where not exists (select 1 from fish where id = u.x and pid = t.a and not released and (locked_until is null or locked_until < now())))
     or exists (select 1 from unnest(t.b_fish) u(x) where not exists (select 1 from fish where id = u.x and pid = t.b and not released and (locked_until is null or locked_until < now()))) then
    update trades set status = 'failed', updated_at = now() where id = p_id returning * into t;
    return oc_trade_json(t, p_pid) || jsonb_build_object('reason', 'a fish in the trade is no longer available'); end if;
  select coalesce(jsonb_agg(oc_fish_json(x)), '[]'::jsonb) into ag from fish x where x.id = any(t.a_fish);
  select coalesce(jsonb_agg(oc_fish_json(x)), '[]'::jsonb) into bg from fish x where x.id = any(t.b_fish);
  -- anti-cheat: a brand-new account handing over a lot of value is how alt accounts feed a main one
  perform oc_flag(x.giver, 'alt_feeding', jsonb_build_object('to', x.taker, 'value', x.val))
    from (select t.a as giver, t.b as taker, coalesce((select sum(oc_fish_value(species, lb, variant)) from fish where id = any(t.a_fish)), 0) + coalesce(t.a_coins, 0) as val
          union all select t.b, t.a, coalesce((select sum(oc_fish_value(species, lb, variant)) from fish where id = any(t.b_fish)), 0) + coalesce(t.b_coins, 0)) x
    join players g on g.pid = x.giver
    where x.val >= 5000 and (g.created_at > now() - interval '3 days' or coalesce((g.stats ->> 'catches')::int, 0) < 30);
  update fish set pid = t.b, locked_until = now() + interval '24 hours' where id = any(t.a_fish);
  update fish set pid = t.a, locked_until = now() + interval '24 hours' where id = any(t.b_fish);
  update players set coins = coins - t.a_coins + t.b_coins, stats = stats || jsonb_build_object('traded', coalesce((stats ->> 'traded')::int, 0) + 1) where pid = t.a;
  update players set coins = coins - t.b_coins + t.a_coins, stats = stats || jsonb_build_object('traded', coalesce((stats ->> 'traded')::int, 0) + 1) where pid = t.b;
  for f in select * from fish where id = any(t.a_fish || t.b_fish) and legend_id is not null loop
    select * into l from legends where id = f.legend_id;
    update legends set owner_pid = f.pid, history = history || jsonb_build_object('pid', f.pid, 'name', (select name || '#' || tag from players where pid = f.pid), 'how', 'traded', 'at', now()) where id = f.legend_id;
    perform oc_news('trade', f.pid, (select name || '#' || tag from players where pid = f.pid) || ' now owns ' || upper(l.name) || ' after a trade with ' || (select name || '#' || tag from players where pid = (case when f.pid = t.a then t.b else t.a end)) || '.', jsonb_build_object('legend', l.id, 'sp', l.species, 'colors', l.colors, 'name', l.name));
  end loop;
  insert into trade_log (trade_id, a, b, a_name, b_name, a_gave, b_gave) values (t.id, t.a, t.b, pa.name || '#' || pa.tag, pb.name || '#' || pb.tag, jsonb_build_object('fish', ag, 'coins', t.a_coins), jsonb_build_object('fish', bg, 'coins', t.b_coins));
  update trades set status = 'done', updated_at = now() where id = p_id returning * into t;
  return oc_trade_json(t, p_pid);
end $$;

create or replace function public.trade_cancel(p_pid uuid, p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  update trades set status = 'cancelled', updated_at = now() where id = p_id and (a = p_pid or b = p_pid) and status = 'open';
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.get_trade_history(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'me', case when a = p_pid then a_name else b_name end, 'other', case when a = p_pid then b_name else a_name end,
    'gave', case when a = p_pid then a_gave else b_gave end, 'got', case when a = p_pid then b_gave else a_gave end) order by at desc), '[]'::jsonb)
    from (select * from trade_log where a = p_pid or b = p_pid order by at desc limit 50) x);
end $$;

-- ============ social ============
create or replace function public.react(p_pid uuid, p_secret text, p_fish bigint, p_sticker text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; f public.fish;
begin
  p := oc_auth(p_pid, p_secret);
  if p_sticker not in ('noway','lucky','huge','gg','jealous','wow','legend','fire') then perform oc_fail('bad sticker'); end if;
  select * into f from fish where id = p_fish;
  if f.id is null then perform oc_fail('no such fish'); end if;
  if oc_blocked(p_pid, f.pid) then perform oc_fail('you cannot react to that fish'); end if;
  insert into reactions (fish_id, pid, sticker) values (p_fish, p_pid, p_sticker) on conflict (fish_id, pid) do update set sticker = excluded.sticker, at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.report_player(p_pid uuid, p_secret text, p_target uuid, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  if p_reason not in ('name','realname','cheat','scam','other') then perform oc_fail('bad reason'); end if;
  if (select count(*) from reports where reporter = p_pid and at > now() - interval '1 day') >= 10 then perform oc_fail('too many reports today'); end if;
  insert into reports (reporter, target, reason) values (p_pid, p_target, p_reason);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.suggest_lake(p_pid uuid, p_secret text, p_lake text, p_place text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  if length(coalesce(p_lake, '')) < 3 or length(p_lake) > 60 or length(coalesce(p_place, '')) > 60 then perform oc_fail('tell us the lake and where it is'); end if;
  if (select count(*) from suggestions where pid = p_pid and at > now() - interval '1 day') >= 3 then perform oc_fail('three suggestions a day is plenty'); end if;
  insert into suggestions (pid, lake, place) values (p_pid, p_lake, p_place);
  return jsonb_build_object('ok', true);
end $$;

-- ============ public reads ============
create or replace function public.get_board(p_period text, p_species text, p_region text) returns jsonb language plpgsql security definer set search_path = public stable as $$
declare since timestamptz;
begin
  since := case p_period when 'season' then date_trunc('month', now() at time zone 'UTC') at time zone 'UTC' when 'week' then date_trunc('week', now() at time zone 'UTC') at time zone 'UTC' else '2000-01-01'::timestamptz end;
  return (select coalesce(jsonb_agg(r order by (r ->> 'lb')::numeric desc), '[]'::jsonb) from (
    select jsonb_build_object('pid', x.pid, 'name', x.name, 'tag', x.tag, 'sp', oc_app_sp(x.species), 'lb', x.lb, 'inches', x.inches, 'variant', x.variant, 'bait', x.bait, 'spot', x.spot, 'period', x.period, 'at', x.caught_at, 'fish', x.id, 'founder', x.founder, 'champ', x.champ,
      'reactions', (select coalesce(jsonb_object_agg(sticker, n), '{}'::jsonb) from (select sticker, count(*) n from reactions where fish_id = x.id group by sticker) q)) as r
    from (
      select distinct on (f.pid, (case when p_species is null then f.species else '' end)) f.*, p.name, p.tag, p.founder, p.champ
      from fish f join players p on p.pid = f.pid
      where not p.hidden and not p.banned and not p.no_board and f.legend_id is null and not f.released and f.caught_at >= since
        and (p_species is null or f.species = p_species)
        and (p_region is null or f.spot in (select id from spots where region = p_region))
      order by f.pid, (case when p_species is null then f.species else '' end), f.lb desc, f.id
    ) x order by x.lb desc limit 50) y);
end $$;

create or replace function public.get_news(p_after bigint) returns jsonb language sql security definer set search_path = public stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'at', n.at, 'kind', n.kind, 'pid', n.pid, 'name', n.name, 'tag', n.tag, 'text', n.text, 'data', n.data) order by n.id desc), '[]'::jsonb)
  from (select * from news where id > coalesce(p_after, 0) order by id desc limit 60) n;
$$;

create or replace function public.get_legends() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_ensure_season();
  return jsonb_build_object('legends', (select coalesce(jsonb_agg(oc_legend_json(l) order by l.id), '[]'::jsonb) from legends l where l.active),
    'season', oc_season_key(now()), 'now', now());
end $$;

create or replace function public.get_profile(p_pid uuid) returns jsonb language plpgsql security definer set search_path = public stable as $$
declare p public.players;
begin
  select * into p from players where pid = p_pid;
  if p.pid is null or p.hidden or p.banned then return null; end if;
  return jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'founder', p.founder, 'champ', p.champ, 'since', p.created_at, 'online', p.last_seen > now() - interval '10 minutes',
    'stats', jsonb_build_object('catches', p.stats -> 'catches', 'legends', p.stats -> 'legends', 'bestlb', p.stats -> 'bestlb', 'golden', p.stats -> 'golden', 'albino', p.stats -> 'albino', 'species', (select count(*) from jsonb_object_keys(p.journal) k where k not like 'legend:%'), 'regions', jsonb_array_length(coalesce(p.stats -> 'regions', '[]'::jsonb))),
    'outfit', p.outfit, 'spot', oc_app_spot(p.spot),
    'best', (select coalesce(jsonb_agg(oc_fish_json(f) order by f.lb desc), '[]'::jsonb) from (select distinct on (species) * from fish where pid = p_pid and legend_id is null and not released order by species, lb desc) f),
    'legends', (select coalesce(jsonb_agg(oc_legend_json(l)), '[]'::jsonb) from legends l where l.owner_pid = p_pid),
    'pastLegends', (select coalesce(jsonb_agg(jsonb_build_object('name', l.name, 'sp', l.species, 'colors', l.colors, 'lb', l.lb)), '[]'::jsonb) from legends l where l.owner_pid is distinct from p_pid and l.history @> jsonb_build_array(jsonb_build_object('pid', p_pid))),
    'badges', coalesce(p.prefs -> 'ach', '[]'::jsonb), 'club', oc_club_mini(p.pid) - 'role');
end $$;

create or replace function public.get_season() returns jsonb language plpgsql security definer set search_path = public as $$
declare k text;
begin
  k := oc_ensure_season();
  return jsonb_build_object('key', k, 'endsAt', (date_trunc('month', now() at time zone 'UTC') + interval '1 month') at time zone 'UTC', 'prizes', '[25000,15000,8000]'::jsonb, 'top10', 2000,
    'hall', (select coalesce(jsonb_agg(jsonb_build_object('season', h.season, 'rank', h.rank, 'name', h.name, 'tag', h.tag, 'sp', oc_app_sp(h.species), 'lb', h.lb, 'prize', h.prize) order by h.season desc, h.rank), '[]'::jsonb) from hall_of_fame h),
    'players', (select count(*) from players where not banned), 'now', now());
end $$;

create or replace function public.get_world() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_ensure_season();
  return jsonb_build_object(
    'spots', (select coalesce(jsonb_object_agg(s.id, jsonb_build_object('legend', (select oc_legend_json(l) from legends l where l.spot = s.id and l.active order by (l.owner_pid is null) desc, l.id desc limit 1),
       'anglers', (select count(distinct pid) from players where spot = s.id and last_seen > now() - interval '30 minutes'))), '{}'::jsonb) from spots s),
    'online', (select count(*) from players where last_seen > now() - interval '10 minutes'), 'now', now());
end $$;

-- ============ admin ============
create or replace function public.oc_admin(p_key text) returns void language plpgsql as $$
begin if p_key is null or not exists (select 1 from admin where k = p_key) then perform oc_fail('not the admin key'); end if; end $$;

-- Player numbers: who plays each day, new players, and who comes back. "Real" players have caught at least 5 fish (most alt accounts never do).
-- Cheat Watch: open flags, newest first, with what the player has (coins, catches) so the admin can decide.
create or replace function public.admin_cheats(p_key text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_admin(p_key);
  return coalesce((select jsonb_agg(x order by x.at desc) from (
    select c.id, c.kind, c.detail, c.at, p.pid, p.name, p.tag, p.coins, p.banned, p.created_at as joined, coalesce((p.stats ->> 'catches')::int, 0) as catches,
      (select count(*) from cheat_flags c2 where c2.pid = p.pid and not c2.cleared) as open_flags,
      (select count(*) from players q where q.signup_ip is not null and q.signup_ip = p.signup_ip) as same_network,
      (select coalesce(jsonb_agg(l.name), '[]'::jsonb) from legends l where l.owner_pid = p.pid) as legends
    from cheat_flags c join players p on p.pid = c.pid where not c.cleared order by c.at desc limit 100) x), '[]'::jsonb);
end $$;
create or replace function public.admin_clear_flag(p_key text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_admin(p_key);
  update cheat_flags set cleared = true where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_stats(p_key text) returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'America/New_York')::date;
begin
  perform oc_admin(p_key);
  return jsonb_build_object(
    'today', today,
    'total', (select count(*) from players where not banned),
    'real', (select count(*) from players where not banned and coalesce((stats ->> 'catches')::int, 0) >= 5),
    'dau', (select count(*) from activity where day = today),
    'yesterday', (select count(*) from activity where day = today - 1),
    'wau', (select count(distinct pid) from activity where day > today - 7),
    'mau', (select count(distinct pid) from activity where day > today - 30),
    'newWeek', (select count(*) from players where (created_at at time zone 'America/New_York')::date > today - 7),
    -- of the players who joined 7 to 30 days ago, how many played again in the last 7 days
    'back7', (select jsonb_build_object('of', count(*), 'back', count(*) filter (where exists (select 1 from activity a where a.pid = p.pid and a.day > today - 7)))
              from players p where (p.created_at at time zone 'America/New_York')::date between today - 30 and today - 7 and not p.banned),
    -- of the players who joined 1 to 30 days ago, how many came back on a later day at all
    'returned', (select jsonb_build_object('of', count(*), 'back', count(*) filter (where exists (select 1 from activity a where a.pid = p.pid and a.day > (p.created_at at time zone 'America/New_York')::date)))
              from players p where (p.created_at at time zone 'America/New_York')::date between today - 30 and today - 1 and not p.banned),
    'days', (select jsonb_agg(jsonb_build_object('day', d, 'active', (select count(*) from activity a where a.day = d),
               'new', (select count(*) from players p where (p.created_at at time zone 'America/New_York')::date = d)) order by d)
             from generate_series(today - 13, today, interval '1 day') g(dd), lateral (select g.dd::date as d) x),
    'top', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select p.name, p.tag, count(*) as days from activity a join players p on p.pid = a.pid where a.day > today - 30 and not p.hidden group by p.pid, p.name, p.tag order by count(*) desc, max(a.day) desc limit 10) x),
    'now', now());
end $$;

create or replace function public.admin_overview(p_key text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_admin(p_key);
  return jsonb_build_object(
    'players', (select count(*) from players), 'online', (select count(*) from players where last_seen > now() - interval '10 minutes'),
    'fish', (select count(*) from fish), 'legendsCaught', (select count(*) from legends where owner_pid is not null),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'at', r.at, 'reason', r.reason, 'note', r.note, 'reporter', (select name || '#' || tag from players where pid = r.reporter), 'target', (select name || '#' || tag from players where pid = r.target), 'targetPid', r.target) order by r.at desc), '[]'::jsonb) from reports r where not r.handled),
    'suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'at', s.at, 'lake', s.lake, 'place', s.place, 'by', (select name || '#' || tag from players where pid = s.pid)) order by s.at desc), '[]'::jsonb) from suggestions s where s.status = 'pending'),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'coins', p.coins, 'catches', p.stats -> 'catches', 'hidden', p.hidden, 'chatMuted', p.chat_muted, 'noBoard', p.no_board, 'banned', p.banned, 'seen', p.last_seen, 'baits', to_jsonb(p.baits)) order by p.last_seen desc), '[]'::jsonb) from (select * from players order by last_seen desc limit 100) p));
end $$;

create or replace function public.admin_find(p_key text, p_q text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_admin(p_key);
  return (select coalesce(jsonb_agg(jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'coins', p.coins, 'catches', p.stats -> 'catches', 'hidden', p.hidden, 'chatMuted', p.chat_muted, 'noBoard', p.no_board, 'banned', p.banned, 'seen', p.last_seen, 'baits', to_jsonb(p.baits),
      'legends', (select coalesce(jsonb_agg(l.name order by l.caught_at), '[]'::jsonb) from legends l where l.owner_pid = p.pid),
      'flags', (select count(*) from cheat_flags c where c.pid = p.pid and not c.cleared))), '[]'::jsonb)
    from players p where lower(p.name) like '%' || lower(p_q) || '%' or p.tag = p_q or p.pid::text = p_q limit 50);
end $$;

create or replace function public.admin_player(p_key text, p_pid uuid, p_action text, p_value text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_admin(p_key);
  if p_action = 'newcode' then
    -- account recovery: a fresh save code; the old one (and any device using it) stops working
    update players set secret = encode(extensions.gen_random_bytes(20), 'hex') where pid = p_pid;
    return (select jsonb_build_object('ok', true, 'code', 'OC1.' || pid || '.' || secret) from players where pid = p_pid);
  end if;
  case p_action
    when 'clearpw' then update players set pw_hash = null, pw_fails = 0, pw_locked_until = null where pid = p_pid;
    when 'rename' then if oc_bad_name(p_value) then perform oc_fail('bad name'); end if; update players set name = p_value where pid = p_pid;
    when 'hide' then update players set hidden = (p_value = 'true') where pid = p_pid;
    when 'noboard' then update players set no_board = (p_value = 'true') where pid = p_pid;
    when 'ban' then update players set banned = (p_value = 'true') where pid = p_pid;
      if p_value = 'true' then perform oc_club_remove(p_pid); delete from club_chat where pid = p_pid; end if;
    when 'takelegends' then
      -- a cheater's legends go back into the water for someone else to catch (and out of their bucket)
      delete from fish where pid = p_pid and legend_id is not null;
      update legends set owner_pid = null, caught_at = null, fish_id = null, created_at = now(),
        history = (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(history) e where e ->> 'pid' is distinct from p_pid::text) where owner_pid = p_pid;   -- and their name comes off its history
      update players set stats = stats || '{"legends":0}'::jsonb, journal = (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(journal) e(k, v) where k not like 'legend:%') where pid = p_pid;
    when 'chatmute' then update players set chat_muted = (p_value = 'true') where pid = p_pid;
      if p_value = 'true' then delete from club_chat where pid = p_pid; end if;
    when 'coins' then update players set coins = greatest(0, coins + p_value::bigint) where pid = p_pid;
    when 'takecoins' then
      if p_value::bigint < 0 then perform oc_fail('enter how much to take (a positive number)'); end if;
      update players set coins = greatest(0, coins - p_value::bigint) where pid = p_pid;
    when 'setcoins' then
      if p_value::bigint < 0 then perform oc_fail('coins cannot be negative'); end if;
      update players set coins = p_value::bigint where pid = p_pid;
    when 'givebait' then
      if not exists (select 1 from baits where id = p_value) then perform oc_fail('no such bait'); end if;
      if (select uses from baits where id = p_value) > 0 then perform oc_lure_add(p_pid, p_value, 5); end if;
      update players set baits = array_append(baits, p_value) where pid = p_pid and not (p_value = any(baits));
    when 'takebait' then
      if not exists (select 1 from baits where id = p_value) then perform oc_fail('no such bait'); end if;
      if p_value = 'worm' then perform oc_fail('worms are free for everyone and cannot be taken'); end if;
      update players set baits = array_remove(baits, p_value), gear = case when gear -> 'lures' ? p_value then jsonb_set(gear, array['lures', p_value], '{"n":0,"left":0}'::jsonb) else gear end where pid = p_pid;
    when 'giveitem' then
      if not exists (select 1 from items where id = p_value) then perform oc_fail('no such item'); end if;
      update players set items = array_append(items, p_value) where pid = p_pid and not (p_value = any(items));
    when 'giveboat' then
      if not exists (select 1 from gear where id = p_value and kind = 'boat') then perform oc_fail('no such boat'); end if;
      update players set gear = jsonb_set(jsonb_set(gear, '{boats}', (select to_jsonb(array(select distinct x from jsonb_array_elements_text(coalesce(gear -> 'boats', '["paddle"]'::jsonb) || to_jsonb(p_value)) x)))), '{boat}', to_jsonb(p_value)) where pid = p_pid;
    else perform oc_fail('unknown action');
  end case;
  update reports set handled = true where target = p_pid;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_report(p_key text, p_id bigint, p_handled boolean) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform oc_admin(p_key); update reports set handled = p_handled where id = p_id; return jsonb_build_object('ok', true); end $$;

create or replace function public.admin_suggestion(p_key text, p_id bigint, p_status text) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform oc_admin(p_key); update suggestions set status = p_status where id = p_id; return jsonb_build_object('ok', true); end $$;

create or replace function public.admin_news(p_key text, p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform oc_admin(p_key); perform oc_news('notice', null, p_text, '{}'::jsonb); return jsonb_build_object('ok', true); end $$;

-- ============ passwords and account recovery ============
create or replace function public.set_password(p_pid uuid, p_secret text, p_password text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  if p_password is null or length(p_password) < 6 or length(p_password) > 64 then perform oc_fail('password must be 6 to 64 characters'); end if;
  update players set pw_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 8)), pw_fails = 0, pw_locked_until = null where pid = p.pid;
  return jsonb_build_object('ok', true);
end $$;

-- Returns {pid, secret} on success. Failures are returned (not raised) so the wrong-try counter is saved.
create or replace function public.login_password(p_name text, p_tag text, p_password text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  select * into p from players where lower(name) = lower(trim(coalesce(p_name, ''))) and tag = trim(coalesce(p_tag, '')) for update;
  if p.pid is null or p.pw_hash is null then return jsonb_build_object('error', 'wrong name, tag or password'); end if;
  if p.pw_locked_until is not null and p.pw_locked_until > now() then return jsonb_build_object('error', 'too many wrong tries. wait 10 minutes and try again'); end if;
  if extensions.crypt(coalesce(p_password, ''), p.pw_hash) <> p.pw_hash then
    update players set pw_fails = case when pw_fails + 1 >= 5 then 0 else pw_fails + 1 end,
                       pw_locked_until = case when pw_fails + 1 >= 5 then now() + interval '10 minutes' else pw_locked_until end
     where pid = p.pid;
    return jsonb_build_object('error', 'wrong name, tag or password');
  end if;
  if p.banned then return jsonb_build_object('error', 'banned'); end if;
  update players set pw_fails = 0, pw_locked_until = null where pid = p.pid;
  return jsonb_build_object('pid', p.pid, 'secret', p.secret);
end $$;

-- Delete my account (required by the App Store). Removes the player and everything that is theirs.
-- Legends they owned go back into the water; past legend history keeps the catch but drops the name.
create or replace function public.delete_account(p_pid uuid, p_secret text, p_confirm text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  if coalesce(p_confirm, '') <> 'DELETE' then perform oc_fail('type DELETE to confirm'); end if;
  update legends set owner_pid = null, caught_at = null, fish_id = null where owner_pid = p.pid;
  update legends set history = (select coalesce(jsonb_agg(case when e ->> 'pid' = p.pid::text then (e - 'pid') || '{"name":"(deleted angler)"}'::jsonb else e end), '[]'::jsonb) from jsonb_array_elements(history) e)
   where history @> jsonb_build_array(jsonb_build_object('pid', p.pid::text));
  delete from hall_of_fame where pid = p.pid;
  delete from news where pid = p.pid;
  delete from reports where reporter = p.pid or target = p.pid;
  delete from suggestions where pid = p.pid;
  delete from trade_log where a = p.pid or b = p.pid;
  perform oc_club_remove(p.pid);
  delete from players where pid = p.pid;
  return jsonb_build_object('ok', true);
end $$;

-- ============ clubs and the Lodge ============
-- Is this text OK to show other players? Used for club names, mottos and chat. Blocks swearing and slurs (also spelled
-- with numbers or spaced out), links, emails, phone numbers and asking for social media, so nobody shares contact details.
create or replace function public.oc_bad_text(t text) returns boolean language plpgsql immutable as $$
declare raw text := lower(coalesce(t, '')); norm text; w text; toks text[]; joined text[] := '{}'; run text := ''; x text;
  anywhere text[] := array['fuck','fuk','fck','phuck','shit','sh1t','bitch','biatch','cunt','nigg','nigga','faggot','asshole','slut','whore','porn','nazi','hitler','penis','vagina','boob','retard','pedo','molest','nude','horny','jizz','dildo','blowjob','handjob','wank','bastard','douche','tranny','beaner','wetback','killyourself','killurself','killyoself','suicide','pussy','cocksuck','dickhead','motherf','jackass','dumbass','snapchat','instagram','discord','tiktok','whatsapp','telegram','facetime','phonenumber','myaddress','whereulive','wheredoyoulive','whereyoulive','howoldareyou','howoldru','howoldareu','sendpic'];
  whole text[] := array['ass','asses','sex','sexy','sexual','rape','raped','rapist','fag','fags','dick','dicks','cock','cocks','tit','tits','titties','kkk','hoe','hoes','cum','anal','twat','prick','spic','chink','kike','dyke','coon','gook','kys','stfu','snap','insta','kik','hell0kitty','porno','thot','simp4','nudes','damnit0'];
begin
  if raw ~ '(https?:|www\.|\.com|\.net|\.org|\.gg|\.io|\.tv|\.me\M|\.ly\M|\.co\M)' then return true; end if;   -- links
  if raw ~ '[a-z0-9._-]+@[a-z0-9-]+\.[a-z]' then return true; end if;                                          -- emails
  if regexp_replace(raw, '[^0-9]', '', 'g') ~ '[0-9]{7,}' then return true; end if;                             -- phone numbers
  -- letters swapped for numbers and signs (sh1t, @ss) are swapped back, but real numbers ("455 lb", "$25,000") are left alone
  norm := '';
  foreach w in array regexp_split_to_array(raw, '\s+') loop
    w := regexp_replace(w, '^[^a-z0-9@$]+|[^a-z0-9]+$', '', 'g');
    if w ~ '[a-z]' and w !~ '^[$]?[0-9][0-9,.]*(lb|lbs|oz|k|m|x|st|nd|rd|th|am|pm|ft|in|s)?$' then norm := norm || ' ' || translate(w, '013457@$!|+', 'oieastasiit'); end if;
  end loop;
  norm := regexp_replace(norm, '[^a-z ]', ' ', 'g');
  toks := regexp_split_to_array(btrim(regexp_replace(norm, ' +', ' ', 'g')), ' ');
  -- letters typed one at a time ("f u c k") are put back together
  foreach w in array toks loop
    if length(w) = 1 then run := run || w;
    else if run <> '' then joined := joined || run; run := ''; end if; joined := joined || w; end if;
  end loop;
  if run <> '' then joined := joined || run; end if;
  foreach w in array joined loop
    w := regexp_replace(w, '(.)\1{2,}', '\1', 'g');                                                             -- fuuuuck -> fuck
    if w = any(whole) then return true; end if;
    foreach x in array anywhere loop if position(x in w) > 0 then return true; end if; end loop;
  end loop;
  -- two-word phrases with the space taken out
  norm := replace(array_to_string(joined, ' '), ' ', '');
  foreach x in array array['killyourself','killurself','phonenumber','myaddress','wheredoyoulive','whereulive','howoldareyou','howoldru','sendpic','sendnudes','addmeon','textme','callme','dmme','motherf'] loop
    if position(x in norm) > 0 then return true; end if;
  end loop;
  return false;
end $$;

-- The club week: Monday 00:00 to Sunday 23:59, US Eastern (it ends when the weekend derby does).
create or replace function public.oc_club_week(ts timestamptz) returns text language sql stable as $$
  select 'w' || to_char(date_trunc('week', ts at time zone 'America/New_York'), 'YYYY-MM-DD');
$$;
create or replace function public.oc_club_cfg() returns jsonb language sql stable as $$
  select coalesce((select v from config where k = 'clubs'), '{"max":20,"create":5000,"lodge":[75000,400000,1500000,7500000,40000000],"prizes":[25000,12000,6000],"minPts":100,"fishCap":500}'::jsonb) $$;
-- Lodge level of the club a player is in (0 with no club). Each level: fish sell for 1% more and bites come 1% sooner.
create or replace function public.oc_lodge(p_pid uuid) returns int language sql stable as $$
  select coalesce((select c.lodge from club_members m join clubs c on c.id = m.club where m.pid = p_pid), 0) $$;
create or replace function public.oc_club_say(p_club bigint, p_text text) returns void language plpgsql as $$
begin
  insert into club_chat (club, pid, name, kind, text) values (p_club, null, null, 'note', p_text);
  delete from club_chat where club = p_club and id < (select min(id) from (select id from club_chat where club = p_club order by id desc limit 200) x);
end $$;
create or replace function public.oc_club_mini(p_pid uuid) returns jsonb language sql stable as $$
  select (select jsonb_build_object('id', c.id, 'name', c.name, 'lodge', c.lodge, 'role', m.role) from club_members m join clubs c on c.id = m.club where m.pid = p_pid) $$;

-- Every kept catch scores its weight in pounds for your club this week (capped per fish so one monster can't decide it).
create or replace function public.oc_club_score(p public.players, p_lb numeric) returns void language plpgsql as $$
declare cid bigint;
begin
  if p.no_board or p.hidden or p.banned then return; end if;
  select club into cid from club_members where pid = p.pid;
  if cid is null then return; end if;
  insert into club_scores (week, club, pid, pts) values (oc_club_week(now()), cid, p.pid, least(p_lb, (oc_club_cfg() ->> 'fishCap')::numeric))
    on conflict (week, club, pid) do update set pts = club_scores.pts + excluded.pts;
end $$;

-- Pays out every finished week: the top 3 clubs win coins for each member who scored enough that week and is still in the club.
create or replace function public.oc_club_award() returns void language plpgsql as $$
declare wk text; cur text := oc_club_week(now()); cfg jsonb := oc_club_cfg(); rec record; rk int; res jsonb; prize bigint; n int;
begin
  for wk in select distinct s.week from club_scores s where s.week < cur and not exists (select 1 from club_weeks w where w.week = s.week) order by 1 loop
    begin insert into club_weeks (week) values (wk); exception when unique_violation then continue; end;
    res := '[]'::jsonb; rk := 0;
    for rec in select c.id, c.name, sum(s.pts) pts from club_scores s join clubs c on c.id = s.club where s.week = wk group by c.id, c.name order by sum(s.pts) desc, c.id limit 10 loop
      rk := rk + 1; prize := coalesce((cfg -> 'prizes' ->> (rk - 1))::bigint, 0); n := 0;
      if prize > 0 then
        update players pl set coins = coins + prize from club_scores s join club_members m on m.pid = s.pid and m.club = s.club
          where s.week = wk and s.club = rec.id and s.pts >= (cfg ->> 'minPts')::numeric and pl.pid = s.pid and not pl.banned;
        get diagnostics n = row_count;
        perform oc_club_say(rec.id, 'Your club finished #' || rk || ' last week! ' || n || ' member' || (case when n = 1 then '' else 's' end) || ' won $' || to_char(prize, 'FM999,999,999') || ' each.');
      end if;
      if rk = 1 then update clubs set wins = wins + 1 where id = rec.id; end if;
      res := res || jsonb_build_object('rank', rk, 'id', rec.id, 'name', rec.name, 'pts', round(rec.pts), 'prize', prize, 'paid', n);
    end loop;
    update club_weeks set results = res where week = wk;
    if rk > 0 then perform oc_news('club', null, (res -> 0 ->> 'name') || ' won the weekly club race with ' || to_char((res -> 0 ->> 'pts')::numeric, 'FM999,999,999') || ' lb of fish!', jsonb_build_object('club', res -> 0 -> 'id')); end if;
  end loop;
end $$;

-- Taking someone out of their club (they left, were kicked, banned or deleted). The leader's job passes on; an empty club closes.
create or replace function public.oc_club_remove(p_pid uuid) returns void language plpgsql as $$
declare m public.club_members; heir uuid;
begin
  select * into m from club_members where pid = p_pid;
  if m.pid is null then return; end if;
  delete from club_members where pid = p_pid;
  if not exists (select 1 from club_members where club = m.club) then delete from clubs where id = m.club; return; end if;
  if m.role = 'leader' then
    select pid into heir from club_members where club = m.club order by (role = 'officer') desc, joined_at limit 1;
    update club_members set role = 'leader' where pid = heir;
    perform oc_club_say(m.club, (select name from players where pid = heir) || ' is the new club leader.');
  end if;
end $$;

create or replace function public.oc_club_json(p_club bigint, p_me uuid) returns jsonb language plpgsql stable as $$
declare c public.clubs; cfg jsonb := oc_club_cfg(); wk text := oc_club_week(now()); myrole text; last public.club_weeks;
begin
  select * into c from clubs where id = p_club;
  if c.id is null then return null; end if;
  select role into myrole from club_members where pid = p_me and club = p_club;
  select * into last from club_weeks order by week desc limit 1;
  return jsonb_build_object('id', c.id, 'name', c.name, 'motto', c.motto, 'open', c.open, 'lodge', c.lodge, 'bank', c.bank, 'donated', c.donated, 'wins', c.wins, 'since', c.created_at,
    'next', cfg -> 'lodge' -> c.lodge, 'role', myrole, 'max', cfg -> 'max',
    'members', (select coalesce(jsonb_agg(jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'role', m.role, 'joined', m.joined_at, 'donated', m.donated,
        'pts', coalesce((select round(s.pts) from club_scores s where s.week = wk and s.club = c.id and s.pid = m.pid), 0), 'online', p.last_seen > now() - interval '10 minutes')
        order by (m.role = 'leader') desc, (m.role = 'officer') desc, p.name), '[]'::jsonb) from club_members m join players p on p.pid = m.pid where m.club = c.id),
    'requests', case when myrole in ('leader', 'officer') then (select coalesce(jsonb_agg(jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'catches', p.stats -> 'catches', 'at', r.at) order by r.at), '[]'::jsonb)
        from club_requests r join players p on p.pid = r.pid where r.club = c.id and not p.banned) else '[]'::jsonb end,
    'pts', (select coalesce(round(sum(pts)), 0) from club_scores where week = wk and club = c.id),
    'rank', (select count(*) + 1 from (select club, sum(pts) t from club_scores where week = wk group by club) x where x.t > (select coalesce(sum(pts), 0) from club_scores where week = wk and club = c.id)),
    'chat', case when myrole is null then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'pid', x.pid, 'name', x.name, 'kind', x.kind, 'text', x.text, 'at', x.at) order by x.id), '[]'::jsonb)
        from (select * from club_chat h where h.club = c.id and (h.pid is null or not oc_blocked(p_me, h.pid)) order by h.id desc limit 80) x) end);
end $$;

-- The clubs page. In a club: your club, the weekly race and last week's winners. Not in one: clubs you can join.
create or replace function public.get_club(p_pid uuid, p_secret text, p_q text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cid bigint; wk text := oc_club_week(now()); cfg jsonb := oc_club_cfg(); last public.club_weeks; q text := lower(btrim(coalesce(p_q, '')));
begin
  p := oc_auth(p_pid, p_secret);
  perform oc_club_award();
  select club into cid from club_members where pid = p_pid;
  select * into last from club_weeks order by week desc limit 1;
  return jsonb_build_object('club', oc_club_json(cid, p_pid), 'week', wk, 'cfg', cfg, 'muted', p.chat_muted,
    'endsAt', (date_trunc('week', now() at time zone 'America/New_York') + interval '7 days') at time zone 'America/New_York',
    'board', (select coalesce(jsonb_agg(x order by x.rank), '[]'::jsonb) from (
        select row_number() over (order by sum(s.pts) desc, c.id) as rank, c.id, c.name, c.lodge, round(sum(s.pts)) pts, (select count(*) from club_members m where m.club = c.id) members
        from club_scores s join clubs c on c.id = s.club where s.week = wk group by c.id, c.name, c.lodge order by sum(s.pts) desc, c.id limit 10) x),
    'last', case when last.week is null then null else jsonb_build_object('week', last.week, 'results', last.results) end,
    'requested', (select coalesce(jsonb_agg(r.club), '[]'::jsonb) from club_requests r where r.pid = p_pid),
    'list', case when cid is not null and q = '' then '[]'::jsonb else (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select c.id, c.name, c.motto, c.open, c.lodge, c.wins, (select count(*) from club_members m where m.club = c.id) members,
               coalesce((select round(sum(pts)) from club_scores s where s.week = wk and s.club = c.id), 0) pts
        from clubs c where q = '' or c.name_key like '%' || replace(q, ' ', '') || '%'
        order by (select count(*) from club_members m where m.club = c.id) >= (cfg ->> 'max')::int, coalesce((select sum(pts) from club_scores s where s.week = wk and s.club = c.id), 0) desc, c.lodge desc, c.id limit 40) x) end,
    'now', now());
end $$;

create or replace function public.club_create(p_pid uuid, p_secret text, p_name text, p_open boolean default true) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; nm text := btrim(regexp_replace(coalesce(p_name, ''), ' +', ' ', 'g')); cost bigint := (oc_club_cfg() ->> 'create')::bigint; cid bigint;
begin
  p := oc_auth(p_pid, p_secret);
  if exists (select 1 from club_members where pid = p_pid) then perform oc_fail('leave your club first'); end if;
  if nm !~ '^[A-Za-z0-9][A-Za-z0-9 ]{1,18}[A-Za-z0-9]$' then perform oc_fail('club names are 3 to 20 letters, numbers and spaces'); end if;
  if oc_bad_text(nm) then perform oc_fail('pick a different club name'); end if;
  if exists (select 1 from clubs where name_key = lower(replace(nm, ' ', ''))) then perform oc_fail('that club name is taken'); end if;
  if p.coins < cost then perform oc_fail('starting a club costs $' || to_char(cost, 'FM999,999,999')); end if;
  update players set coins = coins - cost where pid = p_pid;
  insert into clubs (name, name_key, open) values (nm, lower(replace(nm, ' ', '')), coalesce(p_open, true)) returning id into cid;
  insert into club_members (pid, club, role) values (p_pid, cid, 'leader');
  delete from club_requests where pid = p_pid;
  perform oc_club_say(cid, p.name || ' started the club. Welcome to ' || nm || '!');
  return jsonb_build_object('ok', true, 'coins', p.coins - cost, 'club', oc_club_json(cid, p_pid));
end $$;

create or replace function public.club_join(p_pid uuid, p_secret text, p_club bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; c public.clubs; n int; mx int := (oc_club_cfg() ->> 'max')::int;
begin
  p := oc_auth(p_pid, p_secret);
  if exists (select 1 from club_members where pid = p_pid) then perform oc_fail('leave your club first'); end if;
  select * into c from clubs where id = p_club for update;
  if c.id is null then perform oc_fail('no such club'); end if;
  select count(*) into n from club_members where club = c.id;
  if n >= mx then perform oc_fail('that club is full'); end if;
  if not c.open then
    if (select count(*) from club_requests where club = c.id) >= 30 then perform oc_fail('that club has too many requests waiting'); end if;
    if (select count(*) from club_requests where pid = p_pid) >= 5 then perform oc_fail('you already asked 5 clubs'); end if;
    insert into club_requests (club, pid) values (c.id, p_pid) on conflict do nothing;
    return jsonb_build_object('ok', true, 'requested', true);
  end if;
  insert into club_members (pid, club) values (p_pid, c.id);
  delete from club_requests where pid = p_pid;
  perform oc_club_say(c.id, p.name || ' joined the club.');
  return jsonb_build_object('ok', true, 'club', oc_club_json(c.id, p_pid));
end $$;

-- A leader or officer answers someone who asked to join.
create or replace function public.club_respond(p_pid uuid, p_secret text, p_target uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; m public.club_members; mx int := (oc_club_cfg() ->> 'max')::int;
begin
  p := oc_auth(p_pid, p_secret);
  select * into m from club_members where pid = p_pid;
  if m.pid is null or m.role not in ('leader', 'officer') then perform oc_fail('only the leader and officers can do that'); end if;
  perform 1 from clubs where id = m.club for update;
  if not exists (select 1 from club_requests where club = m.club and pid = p_target) then perform oc_fail('that request is gone'); end if;
  if p_accept then
    if exists (select 1 from club_members where pid = p_target) then delete from club_requests where pid = p_target; perform oc_fail('they joined another club'); end if;
    if (select count(*) from club_members where club = m.club) >= mx then perform oc_fail('the club is full'); end if;
    insert into club_members (pid, club) values (p_target, m.club);
    delete from club_requests where pid = p_target;
    perform oc_club_say(m.club, (select name from players where pid = p_target) || ' joined the club.');
  else
    delete from club_requests where club = m.club and pid = p_target;
  end if;
  return jsonb_build_object('ok', true, 'club', oc_club_json(m.club, p_pid));
end $$;

create or replace function public.club_leave(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cid bigint;
begin
  p := oc_auth(p_pid, p_secret);
  select club into cid from club_members where pid = p_pid;
  if cid is null then perform oc_fail('you are not in a club'); end if;
  perform 1 from clubs where id = cid for update;
  perform oc_club_remove(p_pid);
  if exists (select 1 from clubs where id = cid) then perform oc_club_say(cid, p.name || ' left the club.'); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.club_kick(p_pid uuid, p_secret text, p_target uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; m public.club_members; t public.club_members;
begin
  p := oc_auth(p_pid, p_secret);
  select * into m from club_members where pid = p_pid;
  select * into t from club_members where pid = p_target;
  if m.pid is null or t.pid is null or t.club <> m.club or p_target = p_pid then perform oc_fail('they are not in your club'); end if;
  if not (m.role = 'leader' or (m.role = 'officer' and t.role = 'member')) then perform oc_fail('you cannot remove them'); end if;
  perform oc_club_remove(p_target);
  perform oc_club_say(m.club, (select name from players where pid = p_target) || ' was removed from the club.');
  return jsonb_build_object('ok', true, 'club', oc_club_json(m.club, p_pid));
end $$;

-- The leader makes someone an officer, a member again, or the new leader.
create or replace function public.club_role(p_pid uuid, p_secret text, p_target uuid, p_role text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; m public.club_members; t public.club_members;
begin
  p := oc_auth(p_pid, p_secret);
  select * into m from club_members where pid = p_pid;
  select * into t from club_members where pid = p_target;
  if m.pid is null or m.role <> 'leader' then perform oc_fail('only the leader can do that'); end if;
  if t.pid is null or t.club <> m.club or p_target = p_pid then perform oc_fail('they are not in your club'); end if;
  if p_role not in ('leader', 'officer', 'member') then perform oc_fail('bad role'); end if;
  update club_members set role = p_role where pid = p_target;
  if p_role = 'leader' then update club_members set role = 'officer' where pid = p_pid;
    perform oc_club_say(m.club, (select name from players where pid = p_target) || ' is the new club leader.'); end if;
  return jsonb_build_object('ok', true, 'club', oc_club_json(m.club, p_pid));
end $$;

create or replace function public.club_set(p_pid uuid, p_secret text, p_open boolean, p_motto text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; m public.club_members; mo text := btrim(coalesce(p_motto, ''));
begin
  p := oc_auth(p_pid, p_secret);
  select * into m from club_members where pid = p_pid;
  if m.pid is null or m.role <> 'leader' then perform oc_fail('only the leader can do that'); end if;
  if length(mo) > 60 then perform oc_fail('keep the motto under 60 letters'); end if;
  if mo <> '' and (p.chat_muted or oc_bad_text(mo)) then perform oc_fail('pick a different motto'); end if;
  update clubs set open = coalesce(p_open, open), motto = mo where id = m.club;
  return jsonb_build_object('ok', true, 'club', oc_club_json(m.club, p_pid));
end $$;

-- Chip in coins to build the Lodge. Coins put in can never be taken back out.
create or replace function public.club_donate(p_pid uuid, p_secret text, p_amount bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; c public.clubs; cfg jsonb := oc_club_cfg(); cost bigint; amt bigint := p_amount; up boolean := false;
begin
  p := oc_auth(p_pid, p_secret);
  select c2.* into c from club_members m join clubs c2 on c2.id = m.club where m.pid = p_pid for update of c2;
  if c.id is null then perform oc_fail('you are not in a club'); end if;
  cost := (cfg -> 'lodge' ->> c.lodge)::bigint;
  if cost is null then perform oc_fail('the Lodge is fully built'); end if;
  if amt is null or amt < 100 then perform oc_fail('chip in at least $100'); end if;
  amt := least(amt, cost - c.bank);
  if p.coins < amt then perform oc_fail('not enough coins'); end if;
  update players set coins = coins - amt where pid = p_pid;
  update club_members set donated = donated + amt where pid = p_pid;
  c.bank := c.bank + amt;
  if c.bank >= cost then c.bank := 0; c.lodge := c.lodge + 1; up := true; end if;
  update clubs set bank = c.bank, lodge = c.lodge, donated = donated + amt where id = c.id;
  perform oc_club_say(c.id, p.name || ' chipped in $' || to_char(amt, 'FM999,999,999,999') || ' for the Lodge.');
  if up then
    perform oc_club_say(c.id, 'The Lodge is now level ' || c.lodge || '! Everyone in the club sells fish for ' || c.lodge || '% more and gets bites ' || c.lodge || '% sooner.');
    perform oc_news('club', null, c.name || ' built their Lodge up to level ' || c.lodge || '!', jsonb_build_object('club', c.id));
  end if;
  return jsonb_build_object('ok', true, 'coins', p.coins - amt, 'gave', amt, 'levelUp', up, 'club', oc_club_json(c.id, p_pid));
end $$;

-- Club chat. Typed messages go through the filter; you can send one every 2 seconds and 12 a minute.
create or replace function public.club_chat_send(p_pid uuid, p_secret text, p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cid bigint; tx text := btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
begin
  p := oc_auth(p_pid, p_secret);
  select club into cid from club_members where pid = p_pid;
  if cid is null then perform oc_fail('you are not in a club'); end if;
  if p.chat_muted then perform oc_fail('you are muted in chat'); end if;
  if length(tx) < 1 or length(tx) > 140 then perform oc_fail('messages are 1 to 140 letters'); end if;
  if exists (select 1 from club_chat where pid = p_pid and at > now() - interval '2 seconds') or (select count(*) from club_chat where pid = p_pid and at > now() - interval '1 minute') >= 12 then perform oc_fail('slow down a little'); end if;
  if oc_bad_text(tx) then perform oc_fail('that message is not allowed. No swearing, links, or sharing phone numbers or social media.'); end if;
  insert into club_chat (club, pid, name, text) values (cid, p_pid, p.name, tx);
  delete from club_chat where club = cid and id < (select min(id) from (select id from club_chat where club = cid order by id desc limit 200) x);
  return jsonb_build_object('ok', true, 'club', oc_club_json(cid, p_pid));
end $$;

-- Take a message down: your own, or anyone's if you are the leader or an officer.
create or replace function public.club_chat_delete(p_pid uuid, p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; m public.club_members; h public.club_chat;
begin
  p := oc_auth(p_pid, p_secret);
  select * into m from club_members where pid = p_pid;
  select * into h from club_chat where id = p_id;
  if m.pid is null or h.id is null or h.club <> m.club or h.kind <> 'say' then perform oc_fail('that message is gone'); end if;
  if h.pid is distinct from p_pid and m.role not in ('leader', 'officer') then perform oc_fail('only the leader and officers can do that'); end if;
  delete from club_chat where id = p_id;
  return jsonb_build_object('ok', true, 'club', oc_club_json(m.club, p_pid));
end $$;

-- Report a chat message. The words are saved with the report so the admin can see exactly what was said.
create or replace function public.club_chat_report(p_pid uuid, p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; m public.club_members; h public.club_chat;
begin
  p := oc_auth(p_pid, p_secret);
  select * into m from club_members where pid = p_pid;
  select * into h from club_chat where id = p_id;
  if m.pid is null or h.id is null or h.club <> m.club or h.pid is null or h.pid = p_pid then perform oc_fail('that message is gone'); end if;
  if (select count(*) from reports where reporter = p_pid and at > now() - interval '1 day') >= 10 then perform oc_fail('too many reports today'); end if;
  insert into reports (reporter, target, reason, note) values (p_pid, h.pid, 'chat', h.text);
  -- three different members reporting the same message takes it down right away
  if (select count(distinct reporter) from reports where reason = 'chat' and target = h.pid and note = h.text and at > now() - interval '1 day') >= 3 then delete from club_chat where id = p_id; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Admin: every club, or one club's chat; close a club or rename it.
create or replace function public.admin_clubs(p_key text, p_club bigint default null, p_action text default null, p_value text default null) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oc_admin(p_key);
  if p_club is not null and p_action = 'delete' then delete from clubs where id = p_club; return jsonb_build_object('ok', true); end if;
  if p_club is not null and p_action = 'rename' then
    update clubs set name = btrim(p_value), name_key = lower(replace(btrim(p_value), ' ', '')) where id = p_club; return jsonb_build_object('ok', true); end if;
  if p_club is not null and p_action = 'delmsg' then delete from club_chat where id = p_value::bigint and club = p_club; end if;
  if p_club is not null then
    return jsonb_build_object('club', (select to_jsonb(c) from clubs c where c.id = p_club),
      'members', (select coalesce(jsonb_agg(jsonb_build_object('pid', p.pid, 'name', p.name || '#' || p.tag, 'role', m.role, 'muted', p.chat_muted) order by m.joined_at), '[]'::jsonb) from club_members m join players p on p.pid = m.pid where m.club = p_club),
      'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'pid', h.pid, 'name', h.name, 'kind', h.kind, 'text', h.text, 'at', h.at) order by h.id desc), '[]'::jsonb) from club_chat h where h.club = p_club));
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'motto', c.motto, 'lodge', c.lodge, 'open', c.open, 'members', (select count(*) from club_members m where m.club = c.id),
      'msgs', (select count(*) from club_chat h where h.club = c.id and h.kind = 'say'), 'lastMsg', (select max(at) from club_chat h where h.club = c.id and h.kind = 'say')) order by c.id desc), '[]'::jsonb) from clubs c);
end $$;

-- ============ Harlow, the town ============
-- players.town: {"h": {"gus": {"p": points, "t": last day talked, "g": last day gifted, "e": [hearts of scenes seen], "k": {species: taste}}}, ...}
create or replace function public.oc_town_cfg() returns jsonb language sql stable as $$ select coalesce((select v from config where k = 'town'), '{}'::jsonb) $$;
create or replace function public.oc_town_day() returns text language sql stable as $$
  select to_char(now() at time zone coalesce(oc_town_cfg() ->> 'tz', 'America/New_York'), 'YYYY-MM-DD') $$;
create or replace function public.oc_town_set(p_pid uuid, p_key text, p_sub text, p_val jsonb) returns jsonb language plpgsql as $$
declare t jsonb;
begin
  update players set town = jsonb_set(town, array[p_key], coalesce(town -> p_key, '{}'::jsonb) || jsonb_build_object(p_sub, p_val)) where pid = p_pid returning town into t;
  return t;
end $$;

-- The points a friendship needs for this many hearts (each heart takes longer than the last).
create or replace function public.oc_town_need(p_hearts int) returns int language sql stable as $$
  select case when p_hearts <= 0 then 0 else coalesce((oc_town_cfg() -> 'hearts' ->> (p_hearts - 1))::int, 2147483647) end $$;
-- Add friendship points to one person's record. A friendship can only grow by dayCap in one day (Harlow time), whatever you do,
-- so the story cannot be rushed. Losing points (a fish they hate) is never capped.
create or replace function public.oc_town_gain(h jsonb, p_gain int) returns jsonb language plpgsql stable as $$
declare cfg jsonb := oc_town_cfg(); today text := oc_town_day(); used int; g int; cap int := coalesce((cfg ->> 'dayCap')::int, 1000000); top int := (cfg -> 'hearts' ->> -1)::int; pts int := coalesce((h ->> 'p')::int, 0);
begin
  used := case when h ->> 'd' = today then coalesce((h ->> 'n')::int, 0) else 0 end;
  g := case when p_gain > 0 then greatest(0, least(p_gain, cap - used)) else p_gain end;
  return h || jsonb_build_object('p', greatest(0, least(top, pts + g)), 'd', today, 'n', used + greatest(g, 0));
end $$;

-- Some people live out of town (far = the project that opens the way to them): you cannot talk to them before then.
create or replace function public.oc_town_reach(p public.players, p_npc text) returns void language plpgsql stable as $$
declare far text := oc_town_cfg() -> 'people' -> p_npc ->> 'far';
begin
  if far is not null and not (coalesce(p.town -> 'done', '[]'::jsonb) ? far) then perform oc_fail('you have not found the way there yet'); end if;
end $$;

-- Say hello. The first talk each day (Harlow time) earns a little friendship.
create or replace function public.town_talk(p_pid uuid, p_secret text, p_npc text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); h jsonb; today text := oc_town_day(); gain int := 0; top int; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  if not (coalesce(cfg -> 'people', '{}'::jsonb) ? p_npc) then perform oc_fail('nobody by that name lives here'); end if;
  perform oc_town_reach(p, p_npc);
  h := coalesce(p.town -> 'h' -> p_npc, '{}'::jsonb); top := coalesce((h ->> 'p')::int, 0);
  if h ->> 't' is distinct from today then
    h := oc_town_gain(h, (cfg ->> 'talk')::int) || jsonb_build_object('t', today);
    gain := (h ->> 'p')::int - top;
  end if;
  t := oc_town_set(p_pid, 'h', p_npc, h);
  return jsonb_build_object('gain', gain, 'town', t, 'day', today);
end $$;

-- Give someone a fish from your bucket. One gift per person per day. What it earns depends on their taste.
create or replace function public.town_gift(p_pid uuid, p_secret text, p_npc text, p_fish bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); ppl jsonb; h jsonb; f public.fish; today text := oc_town_day(); taste text; gain int; big boolean := false; top int; t jsonb; mx numeric;
begin
  p := oc_auth(p_pid, p_secret);
  ppl := cfg -> 'people' -> p_npc;
  if ppl is null then perform oc_fail('nobody by that name lives here'); end if;
  perform oc_town_reach(p, p_npc);
  h := coalesce(p.town -> 'h' -> p_npc, '{}'::jsonb);
  if h ->> 'g' = today then perform oc_fail('you already gave them a gift today'); end if;
  select * into f from fish where id = p_fish and pid = p_pid and not released for update;
  if f.id is null then perform oc_fail('that fish is not in your bucket'); end if;
  if f.legend_id is not null then perform oc_fail('a legend is too special to give away'); end if;
  taste := case when ppl -> 'love' ? f.species then 'love' when ppl -> 'like' ? f.species then 'like' when ppl -> 'hate' ? f.species then 'hate' when ppl -> 'dislike' ? f.species then 'dislike' else 'ok' end;
  gain := (cfg -> 'gift' ->> taste)::int;
  select max_lb into mx from species where id = f.species;
  if gain > 0 and mx is not null and f.lb >= mx * (cfg ->> 'bigAt')::numeric then gain := round(gain * (cfg ->> 'big')::numeric); big := true; end if;
  top := coalesce((h ->> 'p')::int, 0);
  h := oc_town_gain(h, gain) || jsonb_build_object('g', today, 'k', coalesce(h -> 'k', '{}'::jsonb) || jsonb_build_object(f.species, taste));
  delete from fish where id = f.id;
  t := oc_town_set(p_pid, 'h', p_npc, h);
  return jsonb_build_object('taste', taste, 'gain', (h ->> 'p')::int - top, 'capped', gain > 0 and (h ->> 'p')::int - top < gain, 'big', big, 'sp', f.species, 'town', t);
end $$;

-- A friendship scene has played: mark it seen and hand over its reward. Each scene pays once.
create or replace function public.town_event(p_pid uuid, p_secret text, p_npc text, p_hearts int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); ev jsonb; h jsonb; t jsonb; v_coins bigint; v_item text; v_furn text;
begin
  p := oc_auth(p_pid, p_secret);
  ev := cfg -> 'people' -> p_npc -> 'events' -> (p_hearts::text);
  if ev is null then perform oc_fail('no such scene'); end if;
  h := coalesce(p.town -> 'h' -> p_npc, '{}'::jsonb);
  if coalesce((h ->> 'p')::int, 0) < oc_town_need(p_hearts) then perform oc_fail('you are not close enough friends yet'); end if;
  if coalesce(h -> 'e', '[]'::jsonb) @> to_jsonb(p_hearts) then perform oc_fail('you have already seen that'); end if;
  v_coins := coalesce((ev ->> 'coins')::bigint, 0); v_item := ev ->> 'item';
  if v_item is not null and not exists (select 1 from items i where i.id = v_item) then v_item := null; end if;
  update players pl set coins = pl.coins + v_coins, items = case when v_item is not null and not (v_item = any(pl.items)) then array_append(pl.items, v_item) else pl.items end where pl.pid = p_pid;
  t := oc_town_set(p_pid, 'h', p_npc, h || jsonb_build_object('e', coalesce(h -> 'e', '[]'::jsonb) || to_jsonb(p_hearts)));
  v_furn := ev ->> 'furn';
  if v_furn is not null and (cfg -> 'cabin' -> 'furni') ? v_furn then t := oc_town_set(p_pid, 'furn', v_furn, to_jsonb(oc_cabin_owned(t, v_furn) + 1)); else v_furn := null; end if;
  return jsonb_build_object('coins', p.coins + v_coins, 'gotCoins', v_coins, 'item', v_item, 'furn', v_furn, 'items', (select to_jsonb(pl.items) from players pl where pl.pid = p_pid), 'town', t);
end $$;

-- ---- rebuilding the town ----
-- players.town: "b": {project: {species: given, "$": coins given}}, "done": [projects finished]
create or replace function public.oc_town_grant(p_pid uuid, p_reward jsonb) returns void language plpgsql as $$
declare v_item text := p_reward ->> 'item'; v_furn text := p_reward ->> 'furn'; k text; mx int := coalesce((oc_town_cfg() -> 'forage' ->> 'max')::int, 30);
begin
  if v_furn is not null and (oc_town_cfg() -> 'cabin' -> 'furni') ? v_furn then
    update players pl set town = jsonb_set(pl.town, '{furn}', coalesce(pl.town -> 'furn', '{}'::jsonb) || jsonb_build_object(v_furn, oc_cabin_owned(pl.town, v_furn) + 1)) where pl.pid = p_pid;
  end if;
  if p_reward ? 'bag' then for k in select jsonb_object_keys(p_reward -> 'bag') loop
    update players pl set town = jsonb_set(pl.town, '{bag}', coalesce(pl.town -> 'bag', '{}'::jsonb) || jsonb_build_object(k, least(mx, coalesce((pl.town -> 'bag' ->> k)::int, 0) + (p_reward -> 'bag' ->> k)::int))) where pl.pid = p_pid;
  end loop; end if;
  if v_item is not null and not exists (select 1 from items i where i.id = v_item) then v_item := null; end if;
  update players pl set coins = pl.coins + coalesce((p_reward ->> 'coins')::bigint, 0),
    items = case when v_item is not null and not (v_item = any(pl.items)) then array_append(pl.items, v_item) else pl.items end where pl.pid = p_pid;
  -- several things to wear at once ("items": [...])
  if jsonb_typeof(p_reward -> 'items') = 'array' then
    update players pl set items = pl.items || array(select x from jsonb_array_elements_text(p_reward -> 'items') x where exists (select 1 from items i where i.id = x) and not (x = any(pl.items))) where pl.pid = p_pid;
  end if;
end $$;

-- Put fish and coins into a project. Fish that the project does not need (or has enough of) are left in your bucket.
create or replace function public.town_give(p_pid uuid, p_secret text, p_project text, p_fish bigint[], p_coins bigint default 0) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); pr jsonb; b jsonb; f public.fish; want int; have int; used int := 0; amt bigint; need_coins bigint; done boolean := true; sp text; t jsonb; dep text; v_ready timestamptz;
begin
  p := oc_auth(p_pid, p_secret);
  pr := cfg -> 'projects' -> p_project;
  if pr is null then perform oc_fail('no such project'); end if;
  if coalesce(p.town -> 'done', '[]'::jsonb) ? p_project then perform oc_fail('that is already finished'); end if;
  if coalesce(p.town -> 'wip', '{}'::jsonb) ? p_project then perform oc_fail('that is already being built'); end if;
  for dep in select jsonb_array_elements_text(coalesce(pr -> 'needs', '[]'::jsonb)) loop
    if not (coalesce(p.town -> 'done', '[]'::jsonb) ? dep) then perform oc_fail('something else has to be finished first'); end if;
  end loop;
  for dep in select jsonb_object_keys(coalesce(pr -> 'hearts', '{}'::jsonb)) loop
    if coalesce((p.town -> 'h' -> dep ->> 'p')::int, 0) < oc_town_need((pr -> 'hearts' ->> dep)::int) then perform oc_fail('you are not close enough friends yet'); end if;
  end loop;
  b := coalesce(p.town -> 'b' -> p_project, '{}'::jsonb);
  for f in select * from fish where id = any(coalesce(p_fish, '{}'::bigint[])) and pid = p_pid and not released and legend_id is null and variant is null order by lb for update loop
    want := coalesce((pr -> 'fish' ->> f.species)::int, 0); have := coalesce((b ->> f.species)::int, 0);
    if have < want then b := b || jsonb_build_object(f.species, have + 1); delete from fish where id = f.id; used := used + 1; end if;
  end loop;
  need_coins := coalesce((pr ->> 'coins')::bigint, 0) - coalesce((b ->> '$')::bigint, 0);
  amt := greatest(0, least(coalesce(p_coins, 0), need_coins, p.coins));
  if amt > 0 then update players set coins = coins - amt where pid = p_pid; b := b || jsonb_build_object('$', coalesce((b ->> '$')::bigint, 0) + amt); end if;
  if coalesce((b ->> '$')::bigint, 0) < coalesce((pr ->> 'coins')::bigint, 0) then done := false; end if;
  for sp in select jsonb_object_keys(pr -> 'fish') loop if coalesce((b ->> sp)::int, 0) < (pr -> 'fish' ->> sp)::int then done := false; end if; end loop;
  t := oc_town_set(p_pid, 'b', p_project, b);
  if done and coalesce((pr ->> 'days')::numeric, 0) > 0 then            -- everything is handed over: the work starts, and takes real days
    v_ready := now() + ((pr ->> 'days')::numeric * interval '1 day'); done := false;
    update players set town = jsonb_set(town, '{wip}', coalesce(town -> 'wip', '{}'::jsonb) || jsonb_build_object(p_project, v_ready)) where pid = p_pid returning town into t;
  elsif done then
    update players set town = jsonb_set(town, '{done}', coalesce(town -> 'done', '[]'::jsonb) || to_jsonb(p_project)) where pid = p_pid returning town into t;
    perform oc_town_grant(p_pid, coalesce(pr -> 'reward', '{}'::jsonb));
  end if;
  return jsonb_build_object('used', used, 'paid', amt, 'done', done, 'ready', v_ready, 'now', now(), 'reward', case when done then pr -> 'reward' else null end, 'town', t,
    'coins', (select coins from players where pid = p_pid), 'items', (select to_jsonb(pl.items) from players pl where pl.pid = p_pid));
end $$;

-- The work on a project is finished (its days are up): go and see it. This is when it opens and its thank-you is paid.
create or replace function public.town_finish(p_pid uuid, p_secret text, p_project text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; pr jsonb; v_ready timestamptz;
begin
  p := oc_auth(p_pid, p_secret);
  pr := oc_town_cfg() -> 'projects' -> p_project;
  v_ready := (p.town -> 'wip' ->> p_project)::timestamptz;
  if pr is null or v_ready is null then perform oc_fail('nothing is being built there'); end if;
  if v_ready > now() then perform oc_fail('the work is not finished yet'); end if;
  update players set town = jsonb_set(town #- array['wip', p_project], '{done}', coalesce(town -> 'done', '[]'::jsonb) || to_jsonb(p_project)) where pid = p_pid;
  perform oc_town_grant(p_pid, coalesce(pr -> 'reward', '{}'::jsonb));
  select * into p from players where pid = p_pid;
  return jsonb_build_object('done', true, 'reward', pr -> 'reward', 'town', p.town, 'coins', p.coins, 'items', to_jsonb(p.items));
end $$;

-- ---- the museum ----
-- players.town.mus: [species given]. Which species count for a region: every fish that lives at a spot there (not event fish, not protected ones).
create or replace function public.oc_museum_left(p_town jsonb, p_region text) returns int language sql stable as $$
  select count(distinct s.id)::int from species s join spot_species ss on ss.species = s.id join spots sp on sp.id = ss.spot
  where (p_region is null or sp.region = p_region) and s.event is null and not coalesce(s.protected, false) and not (coalesce(p_town -> 'mus', '[]'::jsonb) ? s.id) $$;
create or replace function public.town_donate(p_pid uuid, p_secret text, p_fish bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); f public.fish; t jsonb; pay bigint; bonus bigint := 0; got jsonb := '[]'::jsonb; rg text; v_all boolean := false; prize bigint;
begin
  p := oc_auth(p_pid, p_secret);
  if not (coalesce(p.town -> 'done', '[]'::jsonb) ? 'museum') then perform oc_fail('the museum is not open yet'); end if;
  select * into f from fish where id = p_fish and pid = p_pid and not released for update;
  if f.id is null then perform oc_fail('that fish is not in your bucket'); end if;
  if f.legend_id is not null then perform oc_fail('a legend belongs in the lake, not in a case'); end if;
  if coalesce(p.town -> 'mus', '[]'::jsonb) ? f.species then perform oc_fail('the museum already has one of those'); end if;
  if exists (select 1 from species s where s.id = f.species and (s.event is not null or coalesce(s.protected, false))) then perform oc_fail('the museum cannot take that one'); end if;
  pay := oc_fish_value(f.species, f.lb, f.variant) * (cfg -> 'museum' ->> 'perFish')::int;
  delete from fish where id = f.id;
  update players set town = jsonb_set(town, '{mus}', coalesce(town -> 'mus', '[]'::jsonb) || to_jsonb(f.species)) where pid = p_pid returning town into t;
  -- any part of the world just finished?
  for rg in select distinct sp.region from spot_species ss join spots sp on sp.id = ss.spot where ss.species = f.species loop
    if oc_museum_left(t, rg) = 0 and not (coalesce(t -> 'musDone', '[]'::jsonb) ? rg) then
      prize := coalesce((cfg -> 'museum' -> 'regions' ->> rg)::bigint, 0); bonus := bonus + prize; got := got || jsonb_build_object('region', rg, 'coins', prize);
      update players set town = jsonb_set(town, '{musDone}', coalesce(town -> 'musDone', '[]'::jsonb) || to_jsonb(rg)) where pid = p_pid returning town into t;
    end if;
  end loop;
  if oc_museum_left(t, null) = 0 and not (coalesce(t -> 'musDone', '[]'::jsonb) ? 'all') then
    v_all := true; bonus := bonus + (cfg -> 'museum' ->> 'all')::bigint;
    update players set town = jsonb_set(town, '{musDone}', coalesce(town -> 'musDone', '[]'::jsonb) || '"all"'::jsonb) where pid = p_pid returning town into t;
    perform oc_town_grant(p_pid, jsonb_build_object('item', cfg -> 'museum' ->> 'allItem'));
  end if;
  update players set coins = coins + pay + bonus where pid = p_pid;
  return jsonb_build_object('sp', f.species, 'pay', pay, 'regions', got, 'all', v_all, 'town', t, 'coins', p.coins + pay + bonus, 'items', (select to_jsonb(pl.items) from players pl where pl.pid = p_pid));
end $$;

-- ---- the job board ----
-- Three small jobs a day, different for every player: someone in town wants a few of a fish you can catch.
create or replace function public.oc_town_jobs(p public.players) returns jsonb language plpgsql stable as $$
declare cfg jsonb := oc_town_cfg(); today text := oc_town_day(); ppl text[]; i int; h bigint; npc text; sp record; n int; pay bigint; out jsonb := '[]'::jsonb; cand text[]; used text[] := '{}';
begin
  select array_agg(k order by k) into ppl from jsonb_object_keys(cfg -> 'people') k where (cfg -> 'people' -> k ->> 'far') is null;
  for i in 0 .. (cfg -> 'jobs' ->> 'n')::int - 1 loop
    h := abs(hashtext(p.pid::text || today || i::text));
    npc := ppl[1 + (h % array_length(ppl, 1))];
    -- fish this person likes that swim somewhere the player can go; otherwise anything from there
    select array_agg(distinct s.id order by s.id) into cand from species s join spot_species ss on ss.species = s.id join spots st on st.id = ss.spot
      where st.region = any(p.regions) and s.event is null and not coalesce(s.protected, false) and not (s.id = any(used))
        and ((cfg -> 'people' -> npc -> 'love') ? s.id or (cfg -> 'people' -> npc -> 'like') ? s.id);
    if cand is null then
      select array_agg(distinct s.id order by s.id) into cand from species s join spot_species ss on ss.species = s.id join spots st on st.id = ss.spot
        where st.region = any(p.regions) and s.event is null and not coalesce(s.protected, false) and not (s.id = any(used));
    end if;
    select * into sp from species where id = cand[1 + ((h / 7) % array_length(cand, 1))];
    used := used || sp.id;
    n := case when sp.max_lb <= 3 then 3 when sp.max_lb <= 15 then 2 else 1 end;
    pay := greatest((cfg -> 'jobs' ->> 'min')::bigint, round(oc_fish_value(sp.id, sp.min_lb + (sp.max_lb - sp.min_lb) * 0.3, null) * n * (cfg -> 'jobs' ->> 'mult')::numeric)::bigint);
    out := out || jsonb_build_object('i', i, 'npc', npc, 'sp', sp.id, 'n', n, 'pay', pay,
      'done', (p.town -> 'j' ->> 'day') = today and coalesce(p.town -> 'j' -> 'done', '[]'::jsonb) @> to_jsonb(i));
  end loop;
  return out;
end $$;
create or replace function public.town_jobs(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  return jsonb_build_object('day', oc_town_day(), 'jobs', oc_town_jobs(p));
end $$;
create or replace function public.town_job_do(p_pid uuid, p_secret text, p_i int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); today text := oc_town_day(); job jsonb; ids bigint[]; j jsonb; h jsonb; t jsonb; top int;
begin
  p := oc_auth(p_pid, p_secret);
  select x into job from jsonb_array_elements(oc_town_jobs(p)) x where (x ->> 'i')::int = p_i;
  if job is null then perform oc_fail('no such job'); end if;
  if (job ->> 'done')::boolean then perform oc_fail('you already did that one today'); end if;
  select array_agg(id) into ids from (select id from fish where pid = p_pid and species = job ->> 'sp' and not released and legend_id is null and variant is null order by lb limit (job ->> 'n')::int for update) q;
  if coalesce(array_length(ids, 1), 0) < (job ->> 'n')::int then perform oc_fail('you do not have enough of that fish in your bucket'); end if;
  delete from fish where id = any(ids);
  j := case when (p.town -> 'j' ->> 'day') = today then p.town -> 'j' else jsonb_build_object('day', today, 'done', '[]'::jsonb) end;
  j := jsonb_set(j, '{done}', (j -> 'done') || to_jsonb(p_i));
  h := coalesce(p.town -> 'h' -> (job ->> 'npc'), '{}'::jsonb); top := coalesce((h ->> 'p')::int, 0);
  h := oc_town_gain(h, (cfg -> 'jobs' ->> 'friend')::int); top := (h ->> 'p')::int - top;
  update players set coins = coins + (job ->> 'pay')::bigint, town = jsonb_set(jsonb_set(town, '{j}', j), '{h}', coalesce(town -> 'h', '{}'::jsonb) || jsonb_build_object(job ->> 'npc', h)) where pid = p_pid returning town into t;
  p.town := t;
  return jsonb_build_object('pay', (job ->> 'pay')::bigint, 'coins', p.coins + (job ->> 'pay')::bigint, 'friend', top, 'npc', job ->> 'npc', 'town', t, 'jobs', oc_town_jobs(p));
end $$;

-- ---- your cabin ----
-- players.town: "furn": {id: how many you own}, "cabin": {"lvl": 1..3, "items": [{id, x, y, m?}]}, "mounts": [{sp, lb, v}]
create or replace function public.oc_cabin_size(p_lvl int) returns int[] language sql immutable as $$ select case p_lvl when 2 then array[18, 11] when 3 then array[22, 13] else array[14, 9] end $$;
create or replace function public.oc_cabin_owned(p_town jsonb, p_id text) returns int language sql stable as $$
  select coalesce((p_town -> 'furn' ->> p_id)::int, (oc_town_cfg() -> 'cabin' -> 'start' ->> p_id)::int, 0) $$;
create or replace function public.oc_cabin_items(p_town jsonb) returns jsonb language sql stable as $$
  select coalesce(p_town -> 'cabin' -> 'items', '[{"id":"rug_blue","x":5,"y":5},{"id":"table","x":9,"y":6},{"id":"chair","x":8,"y":6},{"id":"plant","x":1,"y":7}]'::jsonb) $$;

create or replace function public.town_buy(p_pid uuid, p_secret text, p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'cabin'; it jsonb; n int; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  it := cfg -> 'furni' -> p_id;
  if it is null or coalesce((it ->> 'fest')::boolean, false) or coalesce((it ->> 'gift')::boolean, false) then perform oc_fail('Hank does not make that'); end if;
  if not (coalesce(p.town -> 'done', '[]'::jsonb) ? 'shop') then perform oc_fail('the workshop is not open yet'); end if;
  n := oc_cabin_owned(p.town, p_id);
  if n >= (cfg ->> 'maxEach')::int then perform oc_fail('you have plenty of those'); end if;
  if p.coins < (it ->> 'price')::bigint then perform oc_fail('not enough coins'); end if;
  update players set coins = coins - (it ->> 'price')::bigint where pid = p_pid;
  t := oc_town_set(p_pid, 'furn', p_id, to_jsonb(n + 1));
  return jsonb_build_object('coins', p.coins - (it ->> 'price')::bigint, 'town', t);
end $$;

create or replace function public.town_cabin_up(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'cabin'; lvl int; cost bigint; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  if not (coalesce(p.town -> 'done', '[]'::jsonb) ? 'shop') then perform oc_fail('the workshop is not open yet'); end if;
  lvl := coalesce((p.town -> 'cabin' ->> 'lvl')::int, 1);
  cost := (cfg -> 'up' ->> (lvl - 1))::bigint;
  if cost is null then perform oc_fail('your cabin is as big as it gets'); end if;
  if p.coins < cost then perform oc_fail('not enough coins'); end if;
  update players set coins = coins - cost, town = jsonb_set(town, '{cabin}', jsonb_build_object('lvl', lvl + 1, 'items', oc_cabin_items(town))) where pid = p_pid returning town into t;
  return jsonb_build_object('coins', p.coins - cost, 'lvl', lvl + 1, 'town', t);
end $$;

-- Mount a fish from your bucket for the cabin wall. It leaves your bucket for good.
create or replace function public.town_mount(p_pid uuid, p_secret text, p_fish bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'cabin'; f public.fish; fee bigint; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  fee := (cfg ->> 'mountFee')::bigint;
  if jsonb_array_length(coalesce(p.town -> 'mounts', '[]'::jsonb)) >= (cfg ->> 'mounts')::int then perform oc_fail('your wall is full of trophies. Take one down first'); end if;
  select * into f from fish where id = p_fish and pid = p_pid and not released for update;
  if f.id is null then perform oc_fail('that fish is not in your bucket'); end if;
  if f.legend_id is not null then perform oc_fail('a legend cannot be mounted'); end if;
  if p.coins < fee then perform oc_fail('mounting a fish costs $' || fee); end if;
  delete from fish where id = f.id;
  update players set coins = coins - fee, town = jsonb_set(town, '{mounts}', coalesce(town -> 'mounts', '[]'::jsonb) || jsonb_build_object('sp', f.species, 'lb', f.lb, 'v', f.variant)) where pid = p_pid returning town into t;
  return jsonb_build_object('coins', p.coins - fee, 'town', t);
end $$;
create or replace function public.town_unmount(p_pid uuid, p_secret text, p_i int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; ms jsonb; t jsonb; v_items jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  ms := coalesce(p.town -> 'mounts', '[]'::jsonb);
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(ms) then perform oc_fail('no such trophy'); end if;
  -- take it off the wall too, and renumber the ones after it
  select coalesce(jsonb_agg(case when (x ->> 'm')::int > p_i then x || jsonb_build_object('m', (x ->> 'm')::int - 1) else x end), '[]'::jsonb) into v_items
    from jsonb_array_elements(oc_cabin_items(p.town)) x where (x ->> 'm') is null or (x ->> 'm')::int <> p_i;
  update players set town = jsonb_set(jsonb_set(town, '{mounts}', ms - p_i), '{cabin}', jsonb_build_object('lvl', coalesce((town -> 'cabin' ->> 'lvl')::int, 1), 'items', v_items)) where pid = p_pid returning town into t;
  return jsonb_build_object('town', t);
end $$;

-- Save how the cabin is laid out. Everything is checked: you own it, it fits, nothing overlaps.
create or replace function public.town_cabin_set(p_pid uuid, p_secret text, p_items jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'cabin'; lvl int; sz int[]; it jsonb; d jsonb; id text; x int; y int; w int; h int; i int; j int; k text; solid text[] := '{}'; rugs text[] := '{}'; walls int[] := '{}'; cnt jsonb := '{}'::jsonb; seen int[] := '{}'; m int; t jsonb; n int := 0;
  blocked text[] := array['1,3','2,3','3,3','4,3','6,3','7,3','9,3','10,3','11,3','12,3','1,4','2,4'];
begin
  p := oc_auth(p_pid, p_secret);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 80 then perform oc_fail('bad layout'); end if;
  lvl := coalesce((p.town -> 'cabin' ->> 'lvl')::int, 1); sz := oc_cabin_size(lvl);
  blocked := blocked || ((sz[1] / 2 - 1) || ',' || (sz[2] - 2));       -- keep the doorway clear
  for it in select * from jsonb_array_elements(p_items) loop
    id := it ->> 'id'; x := (it ->> 'x')::int; y := (it ->> 'y')::int; n := n + 1;
    if id = 'mount' then
      m := (it ->> 'm')::int;
      if m is null or m < 0 or m >= jsonb_array_length(coalesce(p.town -> 'mounts', '[]'::jsonb)) or m = any(seen) then perform oc_fail('that trophy is not yours to hang'); end if;
      seen := seen || m; d := '{"w":1,"h":1,"wall":true}'::jsonb;
    else
      d := cfg -> 'furni' -> id;
      if d is null then perform oc_fail('unknown furniture'); end if;
      cnt := cnt || jsonb_build_object(id, coalesce((cnt ->> id)::int, 0) + 1);
      if (cnt ->> id)::int > oc_cabin_owned(p.town, id) then perform oc_fail('you do not own that many'); end if;
    end if;
    w := (d ->> 'w')::int; h := (d ->> 'h')::int;
    if coalesce((d ->> 'wall')::boolean, false) then
      if y <> 2 or x < 1 or x > sz[1] - 2 or x in (3, 4, 6, 7, 9, 10, 11, 12) or x = any(walls) then perform oc_fail('that does not fit on the wall there'); end if;
      walls := walls || x;
    else
      if x < 1 or y < 3 or x + w - 1 > sz[1] - 2 or y + h - 1 > sz[2] - 2 then perform oc_fail('that does not fit there'); end if;
      for i in x .. x + w - 1 loop for j in y .. y + h - 1 loop k := i || ',' || j;
        if coalesce((d ->> 'flat')::boolean, false) then
          if k = any(rugs) or (k = any(blocked) and k <> ((sz[1] / 2 - 1) || ',' || (sz[2] - 2))) then perform oc_fail('something is already there'); end if; rugs := rugs || k;
        else
          if k = any(solid) or k = any(blocked) then perform oc_fail('something is already there'); end if; solid := solid || k;
        end if;
      end loop; end loop;
    end if;
  end loop;
  update players set town = jsonb_set(town, '{cabin}', jsonb_build_object('lvl', lvl, 'items', p_items)) where pid = p_pid returning town into t;
  return jsonb_build_object('town', t);
end $$;

-- Look inside someone's cabin.
create or replace function public.town_visit(p_target uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  select * into p from players where pid = p_target;
  if p.pid is null or p.banned or p.hidden then perform oc_fail('nobody is home'); end if;
  return jsonb_build_object('pid', p.pid, 'name', p.name, 'tag', p.tag, 'outfit', p.outfit, 'lvl', coalesce((p.town -> 'cabin' ->> 'lvl')::int, 1), 'items', oc_cabin_items(p.town), 'mounts', coalesce(p.town -> 'mounts', '[]'::jsonb));
end $$;

-- ---- seeing each other in town ----
-- Say where you are standing; get back the other players on the same map in the last few seconds. Your own cabin is private.
create or replace function public.town_ping(p_pid uuid, p_secret text, p_map text, p_x int, p_y int, p_dir int, p_emote text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; v_emote text := case when p_emote in ('wave', 'smile', 'fish', 'heart', 'thumb', 'laugh') then p_emote else null end;
begin
  p := oc_auth(p_pid, p_secret);
  if p_map not in ('harlow', 'cabin', 'baitshop', 'townhall', 'diner', 'museum', 'workshop', 'dam', 'woods') then perform oc_fail('bad place'); end if;
  insert into town_pos (pid, map, x, y, dir, emote, emote_at, at) values (p_pid, p_map, greatest(0, least(4000, p_x)), greatest(0, least(4000, p_y)), greatest(0, least(3, p_dir)), v_emote, case when v_emote is null then null else now() end, now())
    on conflict (pid) do update set map = excluded.map, x = excluded.x, y = excluded.y, dir = excluded.dir, at = now(),
      emote = coalesce(excluded.emote, case when town_pos.emote_at > now() - interval '5 seconds' then town_pos.emote end), emote_at = coalesce(excluded.emote_at, town_pos.emote_at);
  if random() < 0.01 then delete from town_pos where at < now() - interval '1 day'; end if;
  if p.hidden or p_map = 'cabin' then return jsonb_build_object('others', '[]'::jsonb, 'n', 0); end if;
  return jsonb_build_object(
    'n', (select count(*) from town_pos t where t.at > now() - interval '15 seconds' and t.pid <> p_pid),
    'others', (select coalesce(jsonb_agg(to_jsonb(z)), '[]'::jsonb) from (
      select t.pid, q.name, q.tag, t.x, t.y, t.dir, q.outfit, case when t.emote_at > now() - interval '5 seconds' then t.emote end as emote,
             exists (select 1 from friends f where f.status = 'accepted' and ((f.a = p_pid and f.b = t.pid) or (f.b = p_pid and f.a = t.pid))) as friend
      from town_pos t join players q on q.pid = t.pid
      where t.map = p_map and t.pid <> p_pid and t.at > now() - interval '12 seconds' and not q.hidden and not q.banned and not oc_blocked(p_pid, t.pid)
      order by (t.x - p_x) * (t.x - p_x) + (t.y - p_y) * (t.y - p_y) limit 24) z));
end $$;

-- ---- festivals ----
-- The clock for the town. Tests can pin it with a config row (k = 'town_now'); nothing else can.
create or replace function public.oc_town_now() returns timestamp language sql stable as $$
  select coalesce((select (v #>> '{}')::timestamp from config where k = 'town_now'), now() at time zone coalesce(oc_town_cfg() ->> 'tz', 'America/New_York')) $$;
-- Which festival is on right now, if any: its season, with the year it started in (so every year is a fresh one).
create or replace function public.oc_fest_now() returns text language plpgsql stable as $$
declare cfg jsonb := oc_town_cfg() -> 'fests'; k text; f jsonb; d date := oc_town_now()::date; y int := extract(year from oc_town_now())::int; a date; b date;
begin
  if cfg is null then return null; end if;
  for k in select jsonb_object_keys(cfg) loop
    f := cfg -> k;
    a := make_date(y, (f -> 'from' ->> 0)::int, (f -> 'from' ->> 1)::int); b := make_date(y, (f -> 'to' ->> 0)::int, (f -> 'to' ->> 1)::int);
    if b < a then                                                       -- runs over New Year
      if d >= a then return k || '-' || y; elsif d <= b then return k || '-' || (y - 1); end if;
    elsif d between a and b then return k || '-' || y; end if;
  end loop;
  return null;
end $$;
create or replace function public.oc_fest_state(p public.players) returns jsonb language plpgsql stable as $$
declare key text := oc_fest_now(); f jsonb;
begin
  if key is null then return jsonb_build_object('on', false); end if;
  f := case when p.town -> 'fest' ->> 'id' = key then p.town -> 'fest' else jsonb_build_object('id', key, 'tix', 0, 'done', '[]'::jsonb, 'bought', '[]'::jsonb) end;
  return jsonb_build_object('on', true, 'key', key, 'season', split_part(key, '-', 1), 'open', coalesce(p.town -> 'done', '[]'::jsonb) ? 'fest', 'fest', f);
end $$;
create or replace function public.town_fest(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  return oc_fest_state(p);
end $$;
-- Hand over the fish for one festival task and get its tickets.
create or replace function public.town_fest_task(p_pid uuid, p_secret text, p_i int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; s jsonb; f jsonb; task jsonb; ids bigint[]; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  s := oc_fest_state(p);
  if not (s ->> 'on')::boolean then perform oc_fail('there is no festival on right now'); end if;
  if not (s ->> 'open')::boolean then perform oc_fail('bring back Harlow Days first'); end if;
  f := s -> 'fest'; task := oc_town_cfg() -> 'fests' -> (s ->> 'season') -> 'tasks' -> p_i;
  if task is null then perform oc_fail('no such task'); end if;
  if f -> 'done' @> to_jsonb(p_i) then perform oc_fail('you already did that one'); end if;
  select array_agg(id) into ids from (select id from fish where pid = p_pid and species = task ->> 'sp' and not released and legend_id is null and variant is null order by lb limit (task ->> 'n')::int for update) q;
  if coalesce(array_length(ids, 1), 0) < (task ->> 'n')::int then perform oc_fail('you do not have enough of that fish in your bucket'); end if;
  delete from fish where id = any(ids);
  f := f || jsonb_build_object('tix', (f ->> 'tix')::int + (task ->> 'tix')::int, 'done', (f -> 'done') || to_jsonb(p_i));
  update players set town = jsonb_set(town, '{fest}', f) where pid = p_pid returning town into t;
  return jsonb_build_object('tix', (task ->> 'tix')::int, 'fest', f, 'town', t);
end $$;
-- Spend festival tickets on a prize.
create or replace function public.town_fest_buy(p_pid uuid, p_secret text, p_i int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; s jsonb; f jsonb; it jsonb; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  s := oc_fest_state(p);
  if not (s ->> 'on')::boolean then perform oc_fail('there is no festival on right now'); end if;
  if not (s ->> 'open')::boolean then perform oc_fail('bring back Harlow Days first'); end if;
  f := s -> 'fest'; it := oc_town_cfg() -> 'fests' -> (s ->> 'season') -> 'shop' -> p_i;
  if it is null then perform oc_fail('no such prize'); end if;
  if (it ->> 'item') is not null and (f -> 'bought' @> to_jsonb(p_i) or (it ->> 'item') = any(p.items)) then perform oc_fail('you already have that'); end if;
  if (f ->> 'tix')::int < (it ->> 'tix')::int then perform oc_fail('not enough tickets'); end if;
  f := f || jsonb_build_object('tix', (f ->> 'tix')::int - (it ->> 'tix')::int, 'bought', (f -> 'bought') || to_jsonb(p_i));
  update players set town = jsonb_set(town, '{fest}', f) where pid = p_pid returning town into t;
  if (it ->> 'item') is not null then perform oc_town_grant(p_pid, jsonb_build_object('item', it ->> 'item'));
  else t := oc_town_set(p_pid, 'furn', it ->> 'furn', to_jsonb(oc_cabin_owned(t, it ->> 'furn') + 1)); end if;
  return jsonb_build_object('fest', f, 'town', t, 'items', (select to_jsonb(pl.items) from players pl where pl.pid = p_pid));
end $$;

-- ---- meals, the bell and other help with your fishing ----
-- players.town: "meal": {"id", "until"}, "bless": {"d": day rung, "until"}. How much help of one kind (in %) the player has right now.
create or replace function public.oc_town_buff(p_town jsonb, p_kind text) returns numeric language sql stable as $$
  select coalesce((select (oc_town_cfg() -> 'meals' -> (p_town -> 'meal' ->> 'id') -> 'buff' ->> p_kind)::numeric where (p_town -> 'meal' ->> 'until')::timestamptz > now()), 0)
       + coalesce((select (oc_town_cfg() -> 'bell' -> 'buff' ->> p_kind)::numeric where (p_town -> 'bless' ->> 'until')::timestamptz > now()), 0) $$;

-- Pick something that grows wild. Each spot once a day. players.town: "bag": {thing: how many}, "fg": {"d": day, "got": [spots]}
create or replace function public.town_forage(p_pid uuid, p_secret text, p_spot text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'forage'; sp jsonb; today text := oc_town_day(); fg jsonb; v_item text; have int; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  sp := cfg -> 'spots' -> p_spot;
  if sp is null then perform oc_fail('nothing grows there'); end if;
  if not (coalesce(p.town -> 'done', '[]'::jsonb) ? (sp ->> 1)) then perform oc_fail('you have not found the way there yet'); end if;
  fg := case when p.town -> 'fg' ->> 'd' = today then p.town -> 'fg' else jsonb_build_object('d', today, 'got', '[]'::jsonb) end;
  if fg -> 'got' ? p_spot then perform oc_fail('you already picked that today'); end if;
  v_item := sp ->> 0; have := coalesce((p.town -> 'bag' ->> v_item)::int, 0);
  if have >= (cfg ->> 'max')::int then perform oc_fail('you cannot carry any more of those'); end if;
  fg := jsonb_set(fg, '{got}', (fg -> 'got') || to_jsonb(p_spot));
  update players set town = jsonb_set(jsonb_set(town, '{fg}', fg), '{bag}', coalesce(town -> 'bag', '{}'::jsonb) || jsonb_build_object(v_item, have + 1)) where pid = p_pid returning town into t;
  return jsonb_build_object('item', v_item, 'n', have + 1, 'town', t);
end $$;

-- Cook a meal: it uses up the fish (smallest first) and the wild things it needs, and helps your fishing for a while.
create or replace function public.town_cook(p_pid uuid, p_secret text, p_meal text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); m jsonb; k text; ids bigint[]; allids bigint[] := '{}'; bag jsonb; t jsonb; v_until timestamptz;
begin
  p := oc_auth(p_pid, p_secret);
  m := cfg -> 'meals' -> p_meal;
  if m is null then perform oc_fail('nobody knows that recipe'); end if;
  if (p.town -> 'h' -> 'rosa' ->> 't') is null then perform oc_fail('you have not met the cook yet'); end if;
  if coalesce((p.town -> 'h' -> 'rosa' ->> 'p')::int, 0) < oc_town_need((m ->> 'hearts')::int) then perform oc_fail('Rosa has not taught you that one yet'); end if;
  bag := coalesce(p.town -> 'bag', '{}'::jsonb);
  for k in select jsonb_object_keys(coalesce(m -> 'bag', '{}'::jsonb)) loop
    if coalesce((bag ->> k)::int, 0) < (m -> 'bag' ->> k)::int then perform oc_fail('you are missing something for that'); end if;
    bag := bag || jsonb_build_object(k, (bag ->> k)::int - (m -> 'bag' ->> k)::int);
  end loop;
  for k in select jsonb_object_keys(coalesce(m -> 'fish', '{}'::jsonb)) loop
    select array_agg(id) into ids from (select id from fish where pid = p_pid and species = k and not released and legend_id is null and variant is null order by lb limit (m -> 'fish' ->> k)::int for update) q;
    if coalesce(array_length(ids, 1), 0) < (m -> 'fish' ->> k)::int then perform oc_fail('you do not have enough fish for that'); end if;
    allids := allids || ids;
  end loop;
  delete from fish where id = any(allids);
  v_until := now() + ((m ->> 'mins')::int * interval '1 minute');
  update players set town = jsonb_set(jsonb_set(town, '{bag}', bag), '{meal}', jsonb_build_object('id', p_meal, 'until', v_until)) where pid = p_pid returning town into t;
  return jsonb_build_object('meal', p_meal, 'until', v_until, 'used', to_jsonb(allids), 'town', t, 'now', now());
end $$;

-- ---- the mailbox ----
-- players.town.mail: [letters opened]. Has the condition of a letter come true?
create or replace function public.oc_mail_ready(p public.players, p_when jsonb) returns boolean language plpgsql stable as $$
declare cfg jsonb := oc_town_cfg(); k text;
begin
  if p_when ? 'done' and not (coalesce(p.town -> 'done', '[]'::jsonb) ? (p_when ->> 'done')) then return false; end if;
  if p_when ? 'hearts' then for k in select jsonb_object_keys(p_when -> 'hearts') loop
    if coalesce((p.town -> 'h' -> k ->> 'p')::int, 0) < oc_town_need((p_when -> 'hearts' ->> k)::int) then return false; end if;
  end loop; end if;
  if p_when ? 'met' and (select count(*) from jsonb_each(coalesce(p.town -> 'h', '{}'::jsonb)) e where e.value ? 't') < (p_when ->> 'met')::int then return false; end if;
  if p_when ? 'mus' and jsonb_array_length(coalesce(p.town -> 'mus', '[]'::jsonb)) < (p_when ->> 'mus')::int then return false; end if;
  if p_when ? 'cabin' and coalesce((p.town -> 'cabin' ->> 'lvl')::int, 1) < (p_when ->> 'cabin')::int then return false; end if;
  if p_when ? 'fin' and (p.town ->> 'fin') is null then return false; end if;
  return true;
end $$;
create or replace function public.town_mail_open(p_pid uuid, p_secret text, p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; letter jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  letter := oc_town_cfg() -> 'mail' -> p_id;
  if letter is null then perform oc_fail('no such letter'); end if;
  if coalesce(p.town -> 'mail', '[]'::jsonb) ? p_id then perform oc_fail('you have already opened that'); end if;
  if not oc_mail_ready(p, coalesce(letter -> 'when', '{}'::jsonb)) then perform oc_fail('that letter has not come yet'); end if;
  update players set town = jsonb_set(town, '{mail}', coalesce(town -> 'mail', '[]'::jsonb) || to_jsonb(p_id)) where pid = p_pid;
  perform oc_town_grant(p_pid, coalesce(letter -> 'gift', '{}'::jsonb));
  select * into p from players where pid = p_pid;
  return jsonb_build_object('gift', coalesce(letter -> 'gift', '{}'::jsonb), 'town', p.town, 'coins', p.coins, 'items', to_jsonb(p.items));
end $$;

-- Small things the game remembers you have seen (the welcome to Harlow, your first walk in the woods).
create or replace function public.town_seen(p_pid uuid, p_secret text, p_key text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players;
begin
  p := oc_auth(p_pid, p_secret);
  if p_key not in ('intro', 'woods', 'dam', 'truth') then perform oc_fail('no such thing'); end if;
  return jsonb_build_object('town', oc_town_set(p_pid, 'seen', p_key, 'true'::jsonb));
end $$;

-- ---- the end of the story ----
-- Is everything ready for the night on the lake? The boat has to be built and every one of your friends has to have said they are coming.
create or replace function public.oc_town_ready(p public.players) returns void language plpgsql stable as $$
declare f jsonb := oc_town_cfg() -> 'finale'; k text;
begin
  if f is null then perform oc_fail('that part of the story is not written yet'); end if;
  if (p.town ->> 'fin') is not null then perform oc_fail('you have already done that'); end if;
  if not (coalesce(p.town -> 'done', '[]'::jsonb) ? (f ->> 'needs')) then perform oc_fail('the boat is not built yet'); end if;
  for k in select jsonb_array_elements_text(f -> 'everyone') loop
    if not (coalesce(p.town -> 'h' -> k -> 'e', '[]'::jsonb) @> to_jsonb((f ->> 'hearts')::int)) then perform oc_fail('not everyone is ready yet'); end if;
  end loop;
end $$;
-- Send word to the dam. Stilling the lake takes days (finale.days); the boat can go out when they are up.
create or replace function public.town_night(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; f jsonb := oc_town_cfg() -> 'finale'; v_ready timestamptz; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  perform oc_town_ready(p);
  if (p.town ->> 'night') is not null then perform oc_fail('word has already been sent'); end if;
  v_ready := now() + (coalesce((f ->> 'days')::numeric, 0) * interval '1 day');
  update players set town = town || jsonb_build_object('night', v_ready) where pid = p_pid returning town into t;
  return jsonb_build_object('ready', v_ready, 'now', now(), 'town', t);
end $$;
-- The night on the lake itself.
create or replace function public.town_finale(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg(); f jsonb; k text;
begin
  p := oc_auth(p_pid, p_secret);
  f := cfg -> 'finale';
  perform oc_town_ready(p);
  if coalesce((f ->> 'days')::numeric, 0) > 0 then
    if (p.town ->> 'night') is null then perform oc_fail('send word to the dam first'); end if;
    if (p.town ->> 'night')::timestamptz > now() then perform oc_fail('the lake is not still yet'); end if;
  end if;
  update players set town = town || jsonb_build_object('fin', oc_town_day()) where pid = p_pid;
  perform oc_town_grant(p_pid, coalesce(f -> 'reward', '{}'::jsonb));
  select * into p from players where pid = p_pid;
  return jsonb_build_object('reward', f -> 'reward', 'town', p.town, 'coins', p.coins, 'items', to_jsonb(p.items));
end $$;
-- Pick up today's page of your grandfather's diary. One page a day (Harlow time), in order. players.town.diary: {"n": pages found, "d": day of the last one}
create or replace function public.town_page(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'diary'; today text := oc_town_day(); n int; total int; fin boolean := false;
begin
  p := oc_auth(p_pid, p_secret);
  if cfg is null then perform oc_fail('there is nothing to find'); end if;
  n := coalesce((p.town -> 'diary' ->> 'n')::int, 0); total := (cfg ->> 'pages')::int;
  if n >= total then perform oc_fail('you have found every page'); end if;
  if p.town -> 'diary' ->> 'd' = today then perform oc_fail('you have already found today''s page'); end if;
  n := n + 1; fin := n >= total;
  update players set town = jsonb_set(town, '{diary}', jsonb_build_object('n', n, 'd', today)) where pid = p_pid;
  if fin then perform oc_town_grant(p_pid, coalesce(cfg -> 'reward', '{}'::jsonb)); end if;
  select * into p from players where pid = p_pid;
  return jsonb_build_object('n', n, 'done', fin, 'reward', case when fin then cfg -> 'reward' else null end, 'town', p.town, 'coins', p.coins);
end $$;

-- Ring the bell on the beach: once a day, after the story is finished.
create or replace function public.town_bell(p_pid uuid, p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; cfg jsonb := oc_town_cfg() -> 'bell'; today text := oc_town_day(); v_until timestamptz; t jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  if (p.town ->> 'fin') is null or cfg is null then perform oc_fail('there is no bell to ring yet'); end if;
  if p.town -> 'bless' ->> 'd' = today then perform oc_fail('you already rang the bell today'); end if;
  v_until := now() + ((cfg ->> 'mins')::int * interval '1 minute');
  update players set town = jsonb_set(town, '{bless}', jsonb_build_object('d', today, 'until', v_until)) where pid = p_pid returning town into t;
  return jsonb_build_object('until', v_until, 'town', t, 'now', now());
end $$;

-- ============ Christmas ============
-- A present a day until Christmas Day (config events -> christmas -> gifts, counted from giftsFrom in Eastern time).
-- A day you missed can still be opened later, for as long as the event is on. players.stats.xmas: [days opened]
create or replace function public.xmas_open(p_pid uuid, p_secret text, p_day int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.players; ev jsonb; gift jsonb; opened jsonb;
begin
  p := oc_auth(p_pid, p_secret);
  select v -> 'christmas' into ev from config where k = 'events';
  if ev is null or not oc_event_on('christmas') then perform oc_fail('the presents are only there at Christmas'); end if;
  if p_day is null or p_day < 1 or (ev -> 'gifts' -> (p_day - 1)) is null then perform oc_fail('no such present'); end if;
  gift := ev -> 'gifts' -> (p_day - 1);
  if oc_town_now()::date < (ev ->> 'giftsFrom')::date + (p_day - 1) then perform oc_fail('that one is for a later day'); end if;
  opened := coalesce(p.stats -> 'xmas', '[]'::jsonb);
  if opened @> to_jsonb(p_day) then perform oc_fail('you have already opened that one'); end if;
  update players set stats = stats || jsonb_build_object('xmas', opened || to_jsonb(p_day)) where pid = p_pid;
  perform oc_town_grant(p_pid, gift);
  select * into p from players where pid = p_pid;
  return jsonb_build_object('day', p_day, 'gift', gift, 'coins', p.coins, 'items', to_jsonb(p.items), 'stats', p.stats, 'town', p.town);
end $$;

-- ============ permissions ============
do $$ declare r record; begin
  for r in select p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname like 'oc\_%' or p.proname in ('login','get_state','set_prefs','set_outfit','set_name','claim_founder','cast_line','reel_line','lure_strike','lure_lose','sell_fish','buy','travel','release_legend','friend_request','friend_respond','trade_open','get_trade','trade_set','trade_ready','trade_confirm','trade_cancel','get_trade_history','react','report_player','block_player','claim_index','get_guide','suggest_lake','get_board','get_news','get_legends','get_profile','get_season','get_world','set_boat','crew_invite','crew_respond','crew_leave','get_crew','set_password','login_password','delete_account','admin_overview','admin_find','admin_player','admin_report','admin_suggestion','admin_news')) loop
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', r.proname, r.args);
    if r.proname not like 'oc\_%' then execute format('grant execute on function public.%I(%s) to anon, authenticated', r.proname, r.args); end if;
  end loop;
end $$;

select oc_ensure_season();

-- Special derby weekends: if a coming weekend's derby was already set up with the usual fish, switch it (only before it starts).
update derbies d set species = c.v -> 'special' -> d.key ->> 'sp' from config c
  where c.k = 'derby' and (c.v -> 'special') ? d.key and d.starts_at > now() and d.species is distinct from (c.v -> 'special' -> d.key ->> 'sp');

-- Christmas 2026: the presents were made bigger on December 2. Anyone who had already opened one gets the difference (once).
do $$
declare ev jsonb; r record; d int; g jsonb; old bigint;
begin
  select v -> 'christmas' into ev from config where k = 'events';
  if ev is null or ev -> 'oldGift' is null or exists (select 1 from config where k = 'xmas_topup2026') then return; end if;
  for r in select pid, stats -> 'xmas' as days from players where jsonb_typeof(stats -> 'xmas') = 'array' loop
    for d in select x::int from jsonb_array_elements_text(r.days) x loop
      g := ev -> 'gifts' -> (d - 1); if g is null then continue; end if;
      old := (ev -> 'oldGift' ->> 'base')::bigint + (ev -> 'oldGift' ->> 'perDay')::bigint * d;
      perform oc_town_grant(r.pid, (g - 'coins' - 'furn') || jsonb_build_object('coins', greatest(0, coalesce((g ->> 'coins')::bigint, 0) - old)));
    end loop;
  end loop;
  insert into config (k, v) values ('xmas_topup2026', 'true'::jsonb);
end $$;

-- Christmas 2026: one World News post when the event goes live (only once, and only while it is on).
do $$ begin
  if oc_event_on('christmas') and not exists (select 1 from config where k = 'news_christmas2026') then
    perform oc_news('notice', null, 'Merry Christmas! There are lights on every shore, three Christmas fish in Home waters (peppermint perch, snowflake trout and the red-nosed gar), Santa hats and candy-cane boat paint in the shops, and a present to open every day until Christmas Day. Look for CHRISTMAS EVENT in the menu (on the website now, and in the iPhone app after its next update).', '{}'::jsonb);
    insert into config (k, v) values ('news_christmas2026', 'true'::jsonb);
  end if;
end $$;

-- December 2026: one World News post the first time this version of the server is installed.
do $$ begin
  if not exists (select 1 from config where k = 'news_harlow2026') then
    perform oc_news('notice', null, 'The town of Harlow is open! Press TOWN to walk around: meet the people who live there, fix the place up, decorate your own cabin, cook, and find out what your grandfather left in the lake. Clubs are open too: start one from the menu, or at the Club Lodge in town. On the website now, and in the iPhone app with its next update.', '{}'::jsonb);
    insert into config (k, v) values ('news_harlow2026', 'true'::jsonb);
  end if;
end $$;

-- Halloween 2026: one World News post when the event goes live (only once, and only while it is on).
do $$ begin
  if oc_event_on('halloween') and not exists (select 1 from config where k = 'news_halloween2026') then
    perform oc_news('notice', null, 'Happy Halloween! Spooky fish are biting in Home waters until Sunday night: ghost carp, jack-o''-lantern bass and the phantom drum. Costumes and boat paint are in the shops, and this weekend is the Ghost Carp Derby!', '{}'::jsonb);
    insert into config (k, v) values ('news_halloween2026', 'true'::jsonb);
  end if;
end $$;
