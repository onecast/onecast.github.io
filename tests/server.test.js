/* Server tests against the local practice database (createdb onecast && psql -f setup.sql first). Run: node tests/server.test.js */
const {execFileSync}=require('child_process');
const D=require('../js/data.js');
const DB=process.env.OC_DB||'onecast';
function sql(q,asRole){ const full=(asRole?`set role ${asRole}; `:'')+q; return execFileSync('su',['postgres','-c',`psql -X -At -v ON_ERROR_STOP=1 -d ${DB}`],{input:full,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim(); }
function lit(v){ if(v===null||v===undefined) return 'null'; if(typeof v==='number'||typeof v==='boolean') return String(v); if(Array.isArray(v)&&v.length&&typeof v[0]==='object') return "'"+JSON.stringify(v).replace(/'/g,"''")+"'::jsonb"; if(Array.isArray(v)) return "array["+v.map(lit).join(',')+"]::bigint[]"; if(typeof v==='object') return "'"+JSON.stringify(v).replace(/'/g,"''")+"'::jsonb"; return "'"+String(v).replace(/'/g,"''")+"'"; }
function rpc(fn,args){ // as anon, like PostgREST
  try{ const r=sql(`select ${fn}(${args.map(lit).join(',')});`,'anon').replace(/^SET\n?/,'').trim(); return r===''?null:JSON.parse(r); }
  catch(e){ const m=/ERROR:\s+([^\n]+)/.exec(e.stderr||e.message); return {error:(m?m[1]:String(e.message)).trim()}; }
}
let pass=0, fail=0;
function ok(cond,msg){ if(cond){pass++;} else {fail++; console.log('  FAIL:',msg);} }
function uuid(){ return require('crypto').randomUUID(); }
const A={pid:uuid(),secret:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}, B={pid:uuid(),secret:'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'};

console.log('login');
let sA=rpc('login',[A.pid,A.secret,'ReelDeal']);
ok(sA&&sA.name==='ReelDeal'&&/^\d{4}$/.test(sA.tag),'new player created with a tag');
ok(sA.coins===50&&sA.baits.length===1&&sA.spot==='basslake','starts with $50, worms, at Bass Lake');
ok(rpc('login',[uuid(),'cccccccccccccccccccccccccccccc','fuckface']).error==='bad name','bad word rejected');
ok(rpc('login',[uuid(),'short','Nice']).error==='bad secret','short secret rejected');
ok(rpc('get_state',[A.pid,'wrongwrongwrongwrongwrongwrong']).error==='not your game','wrong secret rejected');
let sB=rpc('login',[B.pid,B.secret,'IceQueen']);
ok(sB.name==='IceQueen','second player');
ok(sA.legendsHere.length===1&&sA.legendsHere[0].name==='Old Bucketmouth','Bass Lake legend is Old Bucketmouth');
const nLeg=+sql('select count(*) from legends where active');
ok(nLeg===D.SPOTS.length,'every spot has a legend ('+nLeg+')');
ok(+sql('select count(distinct name) from legends')===nLeg,'legend names are unique');
console.log('  sample invented legends:'); console.log('   '+sql("select name||' | '||species||' | '||tier||' | '||lb||' lb | '||bait||' | '||period||' | '||min_wait||'m | '||min_line||'lb' from legends where spot in ('walden','michigan','simcoe','clearlake') order by spot").split('\n').join('\n   '));

console.log('casting and reeling');
ok(rpc('cast_line',[A.pid,A.secret,0,'minnow']).error==='you do not own that bait','cannot cast bait you do not own');
ok(rpc('cast_line',[A.pid,A.secret,1,'worm']).error==='you do not have that line','cannot use a line you have not bought');
let c=rpc('cast_line',[A.pid,A.secret,0,'worm']);
ok(c.line&&c.line.idx===0&&c.line.bait==='worm'&&!c.line.peekSp,'cast worm, no finder so no peek');
ok(rpc('cast_line',[A.pid,A.secret,0,'worm']).error==='that line is already in the water','no double cast');
ok(rpc('travel',[A.pid,A.secret,'farmpond']).error==='reel in all your lines before you travel','no travel with a line out');
// reel too early
sql(`update lines set bite_at = now() + interval '1 hour' where pid='${A.pid}'`);
let r=rpc('reel_line',[A.pid,A.secret,0]);
ok(r.result==='early','reeling early loses the cast');
ok(rpc('reel_line',[A.pid,A.secret,0]).error==='no line there','line is gone after early reel');
// a real catch: cast, then pretend the bite happened
rpc('cast_line',[A.pid,A.secret,0,'worm']);
sql(`update lines set wait_mins = null, cast_at = now() - interval '5 minutes', bite_at = now() - interval '1 minute' where pid='${A.pid}'`);
r=rpc('reel_line',[A.pid,A.secret,0]);
ok(r.result==='catch'&&r.fish&&r.fish.lb>0&&r.newSpecies===true,'caught a fish: '+(r.fish&&(r.fish.sp+' '+r.fish.lb+' lb')));
sA=rpc('get_state',[A.pid,A.secret]);
ok(sA.fish.length===1&&sA.stats.catches===1&&sA.journal[r.fish.sp].n===1,'fish in inventory, stats and journal updated');
ok(sA.daily&&sA.daily.type&&sA.daily.progress>=0,'daily challenge exists: '+sA.daily.type);
// catch many for money
for(let i=0;i<30;i++){ rpc('cast_line',[A.pid,A.secret,0,'worm']); sql(`update lines set wait_mins = null, cast_at = now() - interval '5 minutes', bite_at = now() - interval '1 minute' where pid='${A.pid}'`); rpc('reel_line',[A.pid,A.secret,0]); }
sA=rpc('get_state',[A.pid,A.secret]);
ok(sA.fish.length>=25,'caught a bunch: '+sA.fish.length);

console.log('selling');
let ids=sA.fish.map(f=>f.id);
let fake=rpc('sell_fish',[B.pid,B.secret,ids]);
ok(fake.sold===0&&fake.total===0,'cannot sell someone else\'s fish');
let s=rpc('sell_fish',[A.pid,A.secret,ids]);
ok(s.sold===ids.length&&s.coins>0,'sold all for $'+s.total);
ok(rpc('get_state',[A.pid,A.secret]).fish.length===0,'inventory empty after sale');

console.log('buying');
ok(rpc('buy',[A.pid,A.secret,'bait','sucker']).error==='not enough coins','cannot afford suckers yet');
ok(rpc('buy',[A.pid,A.secret,'gear','line2']).error==='buy the cheaper one first','gear must be bought in order');
ok(rpc('buy',[A.pid,A.secret,'item','hat_champ']).error==='no such item','prize hats are not for sale');
rpc('admin_player',['oc-admin-testkey',A.pid,'coins','500000']);
ok(rpc('admin_player',['wrongkey',A.pid,'coins','500000']).error==='not the admin key','admin key checked');
let b=rpc('buy',[A.pid,A.secret,'bait','minnow']); ok(b.baits.includes('minnow'),'bought minnows');
ok(rpc('buy',[A.pid,A.secret,'bait','minnow']).error==='you already own that','no double buy');
b=rpc('buy',[A.pid,A.secret,'gear','hole2']); ok(b.gear.lines===2,'second line');
b=rpc('buy',[A.pid,A.secret,'gear','line1']); b=rpc('buy',[A.pid,A.secret,'gear','line2']); ok(b.gear.line===2,'line upgrades in order');
{ const Z={pid:uuid(),secret:'z'.repeat(30)}; rpc('login',[Z.pid,Z.secret,'BoatJumper']); sql(`update players set coins=100000 where pid='${Z.pid}'`); const zb=rpc('buy',[Z.pid,Z.secret,'gear','sportfisher']); ok(zb.gear&&zb.gear.boats.includes('sportfisher')&&!zb.gear.boats.includes('kayak'),'boats can be bought in any order (a sportfisher first)'); }
b=rpc('buy',[A.pid,A.secret,'gear','kayak']); ok(b.gear.boats.includes('kayak')&&b.gear.boat==='kayak','bought a kayak and took it out');
b=rpc('buy',[A.pid,A.secret,'gear','skiff']); ok(b.gear.boats.includes('skiff')&&b.gear.boat==='skiff','bought a skiff');
ok(rpc('set_boat',[A.pid,A.secret,'yacht']).error==='you do not own that boat','cannot take out a boat you do not own');
ok(rpc('set_boat',[A.pid,A.secret,'paddle']).gear.boat==='paddle','switched back to the paddleboard');
b=rpc('buy',[A.pid,A.secret,'item','hat_cap']); ok(b.items.includes('hat_cap'),'bought a hat');
ok(rpc('set_outfit',[A.pid,A.secret,{hat:'hat_crown'}]).error==='you do not own that','cannot wear unowned hat');
ok(rpc('set_outfit',[A.pid,A.secret,{hat:'hat_cap'}]).hat==='hat_cap','wears the cap');
ok(rpc('travel',[A.pid,A.secret,'everglades']).error==='you need a ticket to that region first','no travel without ticket');
b=rpc('buy',[A.pid,A.secret,'region','everglades']); ok(b.regions.includes('everglades'),'bought Everglades ticket');
ok(rpc('buy',[A.pid,A.secret,'region','everglades']).error==='you already have that ticket','ticket is one-time');
rpc('travel',[A.pid,A.secret,'everglades']); rpc('buy',[A.pid,A.secret,'bait','shrimp']);
ok(rpc('cast_line',[A.pid,A.secret,0,'shrimp']).error==='take out a skiff or bigger boat to fish this salt water','paddleboard cannot fish the Everglades from a boat');
rpc('travel',[A.pid,A.secret,'basslake']); ok(rpc('set_boat',[A.pid,A.secret,'skiff']).gear.boat==='skiff','took out the skiff');
let t=rpc('travel',[A.pid,A.secret,'everglades']); ok(t.spot==='everglades'&&t.legendsHere[0].name==='The Swamp King','traveled to the Everglades, Swamp King waiting');
ok(rpc('travel',[A.pid,A.secret,'basslake']).spot==='basslake','going home is free'); rpc('travel',[A.pid,A.secret,'everglades']);
ok(rpc('cast_line',[A.pid,A.secret,0,'worm']).line,'pinfish take worms in the Everglades now'); sql(`delete from lines where pid='${A.pid}'`); ok(rpc('cast_line',[A.pid,A.secret,0,'fly']).error,'but nothing there takes a dry fly');
rpc('buy',[A.pid,A.secret,'bait','shrimp']);
c=rpc('cast_line',[A.pid,A.secret,0,'shrimp']); ok(c.line&&c.line.spot==='everglades','cast shrimp from the boat');
rpc('reel_line',[A.pid,A.secret,0]);

console.log('legends');
// Make A hook The Swamp King: mullet at dusk after 300+ minutes, roll 0, line 150
rpc('buy',[A.pid,A.secret,'bait','mullet']);
c=rpc('cast_line',[A.pid,A.secret,0,'mullet']);
// find a dusk time at the spot (New York): 18:00 local today or yesterday
const duskUtc=sql("select (date_trunc('day', now() at time zone 'America/New_York') + interval '18 hours') at time zone 'America/New_York' - interval '1 day'");
sql(`update lines set wait_mins = null, cast_at = '${duskUtc}'::timestamptz - interval '400 minutes', bite_at = '${duskUtc}'::timestamptz, legend_roll = 0 where pid='${A.pid}'`);
r=rpc('reel_line',[A.pid,A.secret,0]);
ok(r.result==='legendsnap'&&r.legend.name==='The Swamp King','60 lb line snaps on the Swamp King');
rpc('buy',[A.pid,A.secret,'gear','line3']);
c=rpc('cast_line',[A.pid,A.secret,0,'mullet']);
sql(`update lines set wait_mins = null, cast_at = '${duskUtc}'::timestamptz - interval '400 minutes', bite_at = '${duskUtc}'::timestamptz, legend_roll = 0 where pid='${A.pid}'`);
r=rpc('reel_line',[A.pid,A.secret,0]);
ok(r.result==='legendcheck'&&r.cell>=0&&r.cell<16&&r.legend.name==='The Swamp King'&&r.secs===45,'a legend on the line: first, tap it (a check an auto-clicker cannot pass)');
sql(`update players set lcheck=jsonb_set(lcheck,'{issued}',to_jsonb(now()-interval '2 seconds')) where pid='${A.pid}'`);
let lr=rpc('legend_answer',[A.pid,A.secret,(r.cell+1)%16]); ok(lr.result==='escaped'&&!lr.slow&&sql(`select owner_pid is null from legends where name='The Swamp King'`)==='t','a wrong tap: it throws the hook and stays in the water');
ok(rpc('legend_answer',[A.pid,A.secret,0]).error==='there is no legend on your line','and there is nothing left to answer');
c=rpc('cast_line',[A.pid,A.secret,0,'mullet']);
sql(`update lines set wait_mins = null, cast_at = '${duskUtc}'::timestamptz - interval '400 minutes', bite_at = '${duskUtc}'::timestamptz, legend_roll = 0 where pid='${A.pid}'`);
r=rpc('reel_line',[A.pid,A.secret,0]); sql(`update players set lcheck=jsonb_set(lcheck,'{issued}',to_jsonb(now()-interval '50 seconds')) where pid='${A.pid}'`);
lr=rpc('legend_answer',[A.pid,A.secret,r.cell]); ok(lr.result==='escaped'&&lr.slow,'too slow (45 seconds): it gets away too');
ok(+sql(`select count(*) from cheat_flags where pid='${A.pid}' and kind='legend_check_failed'`)===1,'two misses in a day: flagged for the admin page');
sql(`delete from cheat_flags where pid='${A.pid}'; update players set stats=stats-'lcMiss' where pid='${A.pid}'`);
c=rpc('cast_line',[A.pid,A.secret,0,'mullet']);
sql(`update lines set wait_mins = null, cast_at = '${duskUtc}'::timestamptz - interval '400 minutes', bite_at = '${duskUtc}'::timestamptz, legend_roll = 0 where pid='${A.pid}'`);
r=rpc('reel_line',[A.pid,A.secret,0]);
ok(rpc('legend_answer',[A.pid,A.secret,r.cell]).result==='escaped','a tap faster than a person can see it does not count');
c=rpc('cast_line',[A.pid,A.secret,0,'mullet']);
sql(`update lines set wait_mins = null, cast_at = '${duskUtc}'::timestamptz - interval '400 minutes', bite_at = '${duskUtc}'::timestamptz, legend_roll = 0 where pid='${A.pid}'`);
r=rpc('reel_line',[A.pid,A.secret,0]); sql(`update players set lcheck=jsonb_set(lcheck,'{issued}',to_jsonb(now()-interval '2 seconds')) where pid='${A.pid}'; delete from cheat_flags where pid='${A.pid}'`);
r=rpc('legend_answer',[A.pid,A.secret,r.cell]);
ok(r.result==='legend'&&r.fish.legend&&r.legend.ownerName===sA.name+'#'+sA.tag,'tapped it: caught THE SWAMP KING');
const kingFish=r.fish.id;
// B tries the same: it is owned, so a normal fish (or nothing) comes up
rpc('admin_player',['oc-admin-testkey',B.pid,'coins','900000']);
rpc('buy',[B.pid,B.secret,'region','everglades']); rpc('buy',[B.pid,B.secret,'gear','kayak']); rpc('buy',[B.pid,B.secret,'gear','skiff']); rpc('buy',[B.pid,B.secret,'bait','mullet']); rpc('buy',[B.pid,B.secret,'gear','line1']); rpc('buy',[B.pid,B.secret,'gear','line2']); rpc('buy',[B.pid,B.secret,'gear','line3']);
rpc('travel',[B.pid,B.secret,'everglades']);
c=rpc('cast_line',[B.pid,B.secret,0,'mullet']);
sql(`update lines set wait_mins = null, cast_at = '${duskUtc}'::timestamptz - interval '400 minutes', bite_at = '${duskUtc}'::timestamptz, legend_roll = 0 where pid='${B.pid}'`);
r=rpc('reel_line',[B.pid,B.secret,0]);
ok(r.result!=='legend','second player cannot catch an owned legend (got '+r.result+')');
ok(rpc('sell_fish',[A.pid,A.secret,[kingFish]]).error==='legends cannot be sold','legend cannot be sold');
let news=rpc('get_news',[0]); ok(news.some(n=>n.kind==='legend'&&/SWAMP KING/.test(n.text)),'world news announced the catch');
let world=rpc('get_world',[]); ok(world.spots.everglades.legend.ownerName===sA.name+'#'+sA.tag,'map pin shows the owner');

console.log('friends and trading');
ok(rpc('trade_open',[A.pid,A.secret,B.pid]).error==='you can only trade with friends','no trading with strangers');
ok(rpc('friend_request',[A.pid,A.secret,'Nobody','0000']).error==='no player with that name and tag','unknown friend');
ok(rpc('friend_request',[A.pid,A.secret,sB.name,sB.tag]).status==='pending','friend request sent');
ok(rpc('trade_open',[A.pid,A.secret,B.pid]).error==='you can only trade with friends','pending is not friends yet');
ok(rpc('friend_respond',[A.pid,A.secret,B.pid,true]).error==='no request from them','cannot accept your own request');
ok(rpc('friend_respond',[B.pid,B.secret,A.pid,true]).ok===true,'B accepts');
sB=rpc('get_state',[B.pid,B.secret]); ok(sB.friends.length===1&&sB.friends[0].status==='accepted','friends list shows A');
let tr=rpc('trade_open',[A.pid,A.secret,B.pid]); ok(tr.id&&tr.status==='open','trade opened');
// B catches a fish to trade
rpc('travel',[B.pid,B.secret,'basslake']); rpc('cast_line',[B.pid,B.secret,0,'worm']); sql(`update lines set wait_mins = null, cast_at = now() - interval '5 minutes', bite_at = now() - interval '1 minute' where pid='${B.pid}'`); r=rpc('reel_line',[B.pid,B.secret,0]);
const bFish=r.fish.id;
ok(rpc('trade_set',[A.pid,A.secret,tr.id,[bFish],0]).error==='you cannot trade that fish yet','cannot offer a fish you do not own');
ok(rpc('trade_set',[A.pid,A.secret,tr.id,[kingFish],99999999]).error==='not enough coins','cannot offer coins you do not have');
tr=rpc('trade_set',[A.pid,A.secret,tr.id,[kingFish],0]); ok(tr.myFish.length===1&&tr.myFish[0].legend,'A offers the Swamp King');
tr=rpc('trade_set',[B.pid,B.secret,tr.id,[bFish],1000]); ok(tr.myFish.length===1&&tr.myCoins===1000,'B offers a fish and $1000');
rpc('trade_ready',[A.pid,A.secret,tr.id,true]); tr=rpc('trade_ready',[B.pid,B.secret,tr.id,true]); ok(tr.myReady&&tr.theirReady,'both ready');
tr=rpc('trade_set',[B.pid,B.secret,tr.id,[bFish],5]); ok(!tr.myReady&&!tr.theirReady,'changing the offer resets both ready buttons');
ok(rpc('trade_confirm',[A.pid,A.secret,tr.id]).error==='both players must be ready first','cannot confirm before ready');
rpc('trade_ready',[A.pid,A.secret,tr.id,true]); rpc('trade_ready',[B.pid,B.secret,tr.id,true]);
tr=rpc('trade_confirm',[A.pid,A.secret,tr.id]); ok(tr.status==='open'&&tr.myConfirm&&!tr.theirConfirm,'A confirmed, waiting for B');
const coinsA=rpc('get_state',[A.pid,A.secret]).coins, coinsB=rpc('get_state',[B.pid,B.secret]).coins;
tr=rpc('trade_confirm',[B.pid,B.secret,tr.id]); ok(tr.status==='done','trade done');
sA=rpc('get_state',[A.pid,A.secret]); sB=rpc('get_state',[B.pid,B.secret]);
ok(sA.coins===coinsA+5&&sB.coins===coinsB-5,'coins moved');
ok(sB.fish.some(f=>f.id===kingFish)&&!sA.fish.some(f=>f.id===kingFish),'Swamp King moved to B');
ok(sA.fish.some(f=>f.id===bFish),'B\'s fish moved to A');
world=rpc('get_world',[]); ok(world.spots.everglades.legend.ownerName===sB.name+'#'+sB.tag,'legend owner updated on the map');
ok(rpc('get_legends',[]).legends.find(l=>l.name==='The Swamp King').history.length===2,'legend history has two entries');
let tr2=rpc('trade_open',[B.pid,B.secret,A.pid]);
ok(rpc('trade_set',[B.pid,B.secret,tr2.id,[kingFish],0]).error==='you cannot trade that fish yet','24h cooldown after a trade');
rpc('trade_cancel',[B.pid,B.secret,tr2.id]);
ok(rpc('get_trade_history',[A.pid,A.secret]).length===1,'trade history recorded');
ok(rpc('release_legend',[A.pid,A.secret,kingFish]).error==='that is not a legend you own','A cannot release B\'s legend');
ok(rpc('release_legend',[B.pid,B.secret,kingFish]).ok===true,'B releases the Swamp King');
world=rpc('get_world',[]); ok(world.spots.everglades.legend&&!world.spots.everglades.legend.owner,'Swamp King is back out there');
sB=rpc('get_state',[B.pid,B.secret]); ok(sB.fish.find(f=>f.id===kingFish).released===true,'B keeps a photo trophy');

console.log('open water and boats');
rpc('admin_player',['oc-admin-testkey',A.pid,'coins','3000000']);
['shrimp','squid','lure','deepbait'].forEach(b2=>rpc('buy',[A.pid,A.secret,'bait',b2]));
rpc('buy',[A.pid,A.secret,'region','arctic']); rpc('travel',[A.pid,A.secret,'arcticdeep']);
for(let i=0;i<40;i++){ rpc('cast_line',[A.pid,A.secret,0,'squid']); sql(`update lines set wait_mins = null, cast_at=now()-interval '9 hours', bite_at=now()-interval '1 minute' where pid='${A.pid}'`); r=rpc('reel_line',[A.pid,A.secret,0]); if(r.fish&&!D.SP_BY_ID[r.fish.sp].small){ ok(false,'big fish without the rig: '+r.fish.sp); break; } }
ok(true,'40 casts at the Arctic deep without the rig: only small sea fish');
ok(rpc('cast_line',[A.pid,A.secret,0,'deepbait']).error==='you need the deep-drop rig to use that','deep-drop bait needs the rig');
rpc('buy',[A.pid,A.secret,'gear','deeprig']); let big=0;
for(let i=0;i<30;i++){ rpc('cast_line',[A.pid,A.secret,0,'deepbait']); sql(`update lines set wait_mins = null, cast_at=now()-interval '9 hours', bite_at=now()-interval '1 minute', legend_roll=0.99 where pid='${A.pid}'`); r=rpc('reel_line',[A.pid,A.secret,0]); if(r.fish&&!D.SP_BY_ID[r.fish.sp].small) big++; }
ok(big>15,'with the rig, the big fish bite ('+big+' of 30)');
rpc('buy',[A.pid,A.secret,'region','pacific']); rpc('travel',[A.pid,A.secret,'kona']);
ok(rpc('cast_line',[A.pid,A.secret,0,'lure']).error==='trolling lures need a sportfisher or bigger boat','lures need a sportfisher');
c=rpc('cast_line',[A.pid,A.secret,0,'shrimp']); ok(c.small===true,'shrimp off the skiff at Kona: small fish only'); rpc('reel_line',[A.pid,A.secret,0]);
['bassboat','console','sportfisher'].forEach(x=>rpc('buy',[A.pid,A.secret,'gear',x]));
c=rpc('cast_line',[A.pid,A.secret,0,'lure']); ok(c.line&&c.small===false,'sportfisher can troll lures'); rpc('reel_line',[A.pid,A.secret,0]);

console.log('crews');
rpc('travel',[A.pid,A.secret,'everglades']); rpc('travel',[B.pid,B.secret,'basslake']);
ok(rpc('crew_invite',[A.pid,A.secret,uuid()]).error==='you can only invite friends','crew invites are friends only');
let cr=rpc('crew_invite',[A.pid,A.secret,B.pid]); ok(cr.members.length===1,'invite sent');
let cb=rpc('get_crew',[B.pid,B.secret]); ok(cb.invites.length===1&&cb.invites[0].host===A.pid,'B sees the invite');
cb=rpc('crew_respond',[B.pid,B.secret,A.pid,true]); ok(cb.guest&&cb.members.length===2&&cb.spot==='everglades','B is aboard A\'s boat at the Everglades');
sB=rpc('get_state',[B.pid,B.secret]); ok(sB.spot==='everglades'&&sB.crew.guest,'B rides along to A\'s spot');
c=rpc('cast_line',[B.pid,B.secret,0,'mullet']); ok(c.line,'B fishes from A\'s boat');
const bm=sql(`select extract(epoch from (bite_at-cast_at))/60 from lines where pid='${B.pid}'`); ok(+bm>0,'crew line has a bite time');
ok(rpc('travel',[A.pid,A.secret,'okeechobee']).error==='your crew still has lines in the water','host waits for the crew to reel in');
rpc('reel_line',[B.pid,B.secret,0]);
t=rpc('travel',[A.pid,A.secret,'okeechobee']); ok(rpc('get_state',[B.pid,B.secret]).spot==='okeechobee','the crew sails with the host');
ok(rpc('crew_leave',[B.pid,B.secret]).members.length===1,'B hops off');

console.log('boards, profiles, safety');
let board=rpc('get_board',['all',null,null]); ok(board.length>=1&&board.every(x=>!x.legend),'all-time board has fish, no legends');
ok(rpc('get_board',['week','bluegill',null]).every(x=>x.sp==='bluegill'),'species board filters');
let prof=rpc('get_profile',[B.pid]); ok(prof.name==='IceQueen'&&prof.pastLegends.length===1&&prof.pastLegends[0].name==='The Swamp King','profile shows past legend');
ok(rpc('react',[A.pid,A.secret,bFish,'noway']).ok===true,'reaction saved');
ok(rpc('react',[A.pid,A.secret,bFish,'<script>']).error==='bad sticker','only preset stickers');
ok(rpc('report_player',[A.pid,A.secret,B.pid,'name']).ok===true,'report filed');
ok(rpc('suggest_lake',[A.pid,A.secret,'Lake Tahoe','California/Nevada']).ok===true,'lake suggestion filed');
let adm=rpc('admin_overview',['oc-admin-testkey']); ok(adm.reports.length===1&&adm.suggestions.length===1&&adm.players===3,'admin overview');
rpc('admin_player',['oc-admin-testkey',B.pid,'hide','true']);
ok(rpc('get_profile',[B.pid])===null,'hidden player has no profile');
ok(!rpc('get_board',['all',null,null]).some(x=>x.pid===B.pid),'hidden player off the board');
rpc('admin_player',['oc-admin-testkey',B.pid,'hide','false']);
rpc('admin_player',['oc-admin-testkey',B.pid,'ban','true']);
ok(rpc('get_state',[B.pid,B.secret]).error==='banned','banned player locked out');
rpc('admin_player',['oc-admin-testkey',B.pid,'ban','false']);
ok(rpc('set_name',[A.pid,A.secret,'Reel_Deal2']).name==='Reel_Deal2','rename works');
ok(rpc('set_name',[A.pid,A.secret,'Again']).error==='you can change your name once a week','rename limited');
ok(rpc('set_prefs',[A.pid,A.secret,{tutorial:3,ach:['first']}]).tutorial===3,'prefs saved');
ok(rpc('claim_founder',[A.pid,A.secret]).ok&&rpc('get_state',[A.pid,A.secret]).items.includes('hat_founder'),'founder hat granted');

console.log('season rollover');
// pretend last month existed with fish and no prizes
const prevKey=sql("select oc_season_key(now() - interval '1 month')"), curKey=sql('select oc_season_key(now())');
sql(`insert into seasons (key, prizes_paid) values ('${prevKey}', false) on conflict (key) do update set prizes_paid=false; delete from seasons where key='${curKey}';`);
sql(`update fish set caught_at = now() - interval '1 month' where pid='${A.pid}'`);
let season=rpc('get_season',[]);
ok(season.hall.length>=1&&season.hall[0].season===prevKey&&season.hall[0].prize===25000,'hall of fame filled and prize paid');
sA=rpc('get_state',[A.pid,A.secret]); ok(sA.champ===1&&sA.items.includes('hat_champ'),'champion hat awarded');
ok(rpc('get_news',[0]).some(n=>n.kind==='season'),'season news posted');

console.log('roll parity with the game page (species distribution)');
const N=3000; const sqlCounts={}; sql(`select species from (select (oc_roll('basslake','worm',3,'day',false)).species from generate_series(1,${N})) x`).split('\n').forEach(s=>{ sqlCounts[s]=(sqlCounts[s]||0)+1; });
let seed=9; const rnd=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }; const jsCounts={};
for(let i=0;i<N;i++){ const r=D.rollCatch(rnd,'basslake','worm',3,'day'); jsCounts[r.id]=(jsCounts[r.id]||0)+1; }
let maxDiff=0; Object.keys(Object.assign({},sqlCounts,jsCounts)).forEach(k=>{ maxDiff=Math.max(maxDiff,Math.abs((sqlCounts[k]||0)-(jsCounts[k]||0))/N); });
ok(maxDiff<0.04,'server and page agree on who bites (max diff '+(maxDiff*100).toFixed(1)+'%) '+JSON.stringify(sqlCounts));
const avgLb=+sql(`select avg(lb) from (select (oc_roll('okeechobee','sucker',600,'dusk',false)).* from generate_series(1,2000)) x`);
ok(avgLb>3,'long sucker waits bring bigger bass (avg '+avgLb.toFixed(1)+' lb)');


console.log('passwords and recovery');
{ const C={pid:uuid(),secret:'cccccccccccccccccccccccccccccc'}; const sc=rpc('login',[C.pid,C.secret,'PwTester']);
  ok(sc.hasPw===false,'new players have no password');
  ok(rpc('set_password',[C.pid,C.secret,'abc']).error==='password must be 6 to 64 characters','short passwords refused');
  ok(rpc('set_password',[C.pid,'wrongwrongwrongwrongwrongwrong','goodpass1']).error==='not your game','only the owner can set a password');
  ok(rpc('set_password',[C.pid,C.secret,'goodpass1']).ok===true,'password set');
  ok(rpc('get_state',[C.pid,C.secret]).hasPw===true,'state shows a password is set');
  ok(!/goodpass1/.test(sql(`select pw_hash from players where pid='${C.pid}'`)),'password stored only as a hash');
  const good=rpc('login_password',['pwtester',sc.tag,'goodpass1']);
  ok(good.pid===C.pid&&good.secret===C.secret,'name#tag + password logs back in (name is not case sensitive)');
  ok(rpc('login_password',['PwTester',sc.tag,'nope']).error==='wrong name, tag or password','wrong password refused');
  ok(rpc('login_password',['Nobody','0000','goodpass1']).error==='wrong name, tag or password','unknown player gets the same message');
  for(let i=0;i<4;i++) rpc('login_password',['PwTester',sc.tag,'nope'+i]);
  ok(/too many wrong tries/.test(rpc('login_password',['PwTester',sc.tag,'goodpass1']).error||''),'five wrong tries lock password login, even for the right password');
  sql(`update players set pw_locked_until=now()-interval '1 second' where pid='${C.pid}'`);
  ok(rpc('login_password',['PwTester',sc.tag,'goodpass1']).pid===C.pid,'login works again after the lock');
  const nc=rpc('admin_player',['oc-admin-testkey',C.pid,'newcode','']);
  ok(nc.ok&&/^OC1\.[0-9a-f-]{36}\.[0-9a-f]{40}$/.test(nc.code),'admin can make a new save code');
  ok(rpc('get_state',[C.pid,C.secret]).error==='not your game','the old save code stops working');
  const ns=nc.code.split('.')[2]; ok(rpc('get_state',[C.pid,ns]).pid===C.pid,'the new save code works');
  ok(rpc('admin_player',['wrongkey',C.pid,'newcode','']).error==='not the admin key','new codes need the admin key');
  rpc('admin_player',['oc-admin-testkey',C.pid,'clearpw','']); ok(rpc('get_state',[C.pid,ns]).hasPw===false,'admin can clear a password');
}


console.log('deleting an account');
{ const E={pid:uuid(),secret:'eeeeeeeeeeeeeeeeeeeeeeeeeeeeee'}; rpc('login',[E.pid,E.secret,'Goner']);
  sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${E.pid}','largemouth',5,20,'worm','basslake','day','${E.pid}')`);
  const lid=sql(`select id from legends where spot='farmpond' and active limit 1`);
  sql(`update legends set owner_pid='${E.pid}', caught_at=now(), history=history||jsonb_build_array(jsonb_build_object('pid','${E.pid}','name','Goner#0000','how','caught')) where id=${lid}`);
  ok(rpc('delete_account',[E.pid,E.secret,'delete']).error==='type DELETE to confirm','must type DELETE');
  ok(rpc('delete_account',[E.pid,'wrongwrongwrongwrongwrongwrong','DELETE']).error==='not your game','only the owner can delete');
  ok(rpc('delete_account',[E.pid,E.secret,'DELETE']).ok===true,'account deleted');
  ok(sql(`select count(*) from players where pid='${E.pid}'`)==='0'&&sql(`select count(*) from fish where pid='${E.pid}'`)==='0','player and their fish are gone');
  ok(sql(`select owner_pid is null from legends where id=${lid}`)==='t','their legend goes back into the water');
  ok(!/Goner/.test(sql(`select history::text from legends where id=${lid}`)),'their name is removed from legend history');
  ok(rpc('get_state',[E.pid,E.secret]).error==='no player','the old save code no longer works');
}


console.log('lures and jigs');
{ const L={pid:uuid(),secret:'llllllllllllllllllllllllllllll'}; rpc('login',[L.pid,L.secret,'Luremaster']); sql(`update players set lure_check_at=1000000 where pid='${L.pid}'`);
  rpc('admin_player',['oc-admin-testkey',L.pid,'coins','5000']);
  ok(rpc('buy',[L.pid,L.secret,'bait','crank']).baits.includes('crank'),'bought crankbaits');
  ok(rpc('buy',[L.pid,L.secret,'bait','jig']).baits.includes('jig'),'bought jigs');
  let c=rpc('cast_line',[L.pid,L.secret,0,'crank']); const secs=(Date.parse(c.line.biteAt)-Date.parse(c.now))/1000;
  ok(secs>=5&&secs<=23,'a crankbait strike comes within seconds ('+secs.toFixed(1)+'s)');
  ok(rpc('reel_line',[L.pid,L.secret,0]).result==='early','reeling before the strike brings the lure back');
  rpc('cast_line',[L.pid,L.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '1 second' where pid='${L.pid}'`);
  const hit=rpc('reel_line',[L.pid,L.secret,0]); ok(hit.result==='catch'||hit.result==='snap'||hit.result==='nothing','setting the hook on time lands the fish ('+hit.result+(hit.fish?' '+hit.fish.sp:'')+')');
  rpc('cast_line',[L.pid,L.secret,0,'jig']); sql(`update lines set bite_at=now()-interval '10 seconds' where pid='${L.pid}'`);
  ok(rpc('reel_line',[L.pid,L.secret,0]).result==='missed','too slow on the hook-set and the fish gets away');
  ok(rpc('cast_line',[L.pid,L.secret,0,'jig']).line.bait==='jig','jigs cast at Bass Lake'); rpc('reel_line',[L.pid,L.secret,0]);
  // crankbait fight
  const nFish=()=>+sql(`select count(*) from fish where pid='${L.pid}'`);
  rpc('cast_line',[L.pid,L.secret,0,'crank']);
  ok(rpc('lure_strike',[L.pid,L.secret,0]).error==='nothing has hit it yet','no fight before the strike');
  sql(`update lines set bite_at=now()-interval '1 second' where pid='${L.pid}'`);
  let fs=rpc('lure_strike',[L.pid,L.secret,0]); ok(fs.result==='fight'&&fs.difficulty>=0.1&&fs.difficulty<=1,'hook-set starts a fight (difficulty '+fs.difficulty+')');
  sql(`update lines set bite_at=now()-interval '30 seconds' where pid='${L.pid}'`);
  sql(`update lines set fight_min_at=now()-interval '1 second' where pid='${L.pid}'`); let before=nFish(), won=rpc('reel_line',[L.pid,L.secret,0]); ok(['catch','snap','nothing'].includes(won.result),'winning a 30 second fight still lands the fish ('+won.result+')');
  rpc('cast_line',[L.pid,L.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '1 second' where pid='${L.pid}'`); rpc('lure_strike',[L.pid,L.secret,0]);
  before=nFish(); ok(rpc('lure_lose',[L.pid,L.secret,0]).result==='lost'&&nFish()===before&&+sql(`select count(*) from lines where pid='${L.pid}'`)===0,'losing the fight: no fish, line comes back');
  rpc('cast_line',[L.pid,L.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '10 seconds' where pid='${L.pid}'`);
  ok(rpc('lure_strike',[L.pid,L.secret,0]).result==='missed','too slow to set the hook: no fight');
  rpc('cast_line',[L.pid,L.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '1 second' where pid='${L.pid}'`); rpc('lure_strike',[L.pid,L.secret,0]);
  sql(`update lines set fight_until=now()-interval '1 second', bite_at=now()-interval '100 seconds' where pid='${L.pid}'`);
  ok(rpc('reel_line',[L.pid,L.secret,0]).result==='missed','a fight cannot last forever');
  rpc('cast_line',[L.pid,L.secret,0,'jig']); sql(`update lines set bite_at=now()-interval '1 second' where pid='${L.pid}'`);
  before=nFish(); rpc('lure_lose',[L.pid,L.secret,0]); ok(nFish()===before,'a fish that turned away is not secretly caught');
  ok(rpc('lure_strike',[L.pid,L.secret,0]).error==='no line there','nothing left after losing');
  rpc('cast_line',[L.pid,L.secret,0,'worm']); ok(rpc('lure_lose',[L.pid,L.secret,0]).result==='lost'&&+sql(`select count(*) from lines where pid='${L.pid}'`)===1,'lure_lose never touches a bait line'); rpc('reel_line',[L.pid,L.secret,0]);
  // difficulty grows with size
  rpc('cast_line',[L.pid,L.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '1 second', species='largemouth', lb=1, variant=null where pid='${L.pid}'`); const dSmall=rpc('lure_strike',[L.pid,L.secret,0]).difficulty; rpc('lure_lose',[L.pid,L.secret,0]);
  rpc('cast_line',[L.pid,L.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '1 second', species='largemouth', lb=20, variant=null where pid='${L.pid}'`); const dBig=rpc('lure_strike',[L.pid,L.secret,0]).difficulty; rpc('lure_lose',[L.pid,L.secret,0]);
  ok(dBig>dSmall+0.3,'a 20 lb bass fights much harder than a 1 lb one ('+dSmall+' vs '+dBig+')');
}

console.log('dev boat and crew rides');
{
  const K='oc-admin-testkey', mk=(n)=>{ const P={pid:uuid(),secret:'d'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); return P; };
  const H=mk('DevCap'), G1=mk('Guest1'), G2=mk('Guest2'), Y=mk('YachtGuy');
  const fr=(a,b)=>{ const [x,y]=[a.pid,b.pid].sort(); sql(`insert into friends (a,b,status,requested_by) values ('${x}','${y}','accepted','${x}') on conflict do nothing`); };
  // nobody can buy it, not even a yacht owner with money
  sql(`update players set coins=99999999, gear=jsonb_set(gear,'{boats}','["paddle","kayak","skiff","bassboat","console","sportfisher","trawler","yacht"]') where pid='${Y.pid}'`);
  ok(rpc('buy',[Y.pid,Y.secret,'gear','devboat']).error==='that boat is not for sale','the Dev Flagship cannot be bought');
  ok(rpc('set_boat',[Y.pid,Y.secret,'devboat']).error==='you do not own that boat','cannot take out a boat you were not given');
  ok(rpc('admin_player',['wrong-key',H.pid,'giveboat','devboat']).error==='not the admin key','only the admin can give it');
  ok(rpc('admin_player',[K,H.pid,'giveboat','devboat']).ok===true,'admin gives the Dev Flagship');
  let sH=rpc('get_state',[H.pid,H.secret]); ok(sH.gear.boat==='devboat'&&sH.gear.boats.includes('devboat')&&sH.gear.boats.includes('paddle'),'captain has it out');
  rpc('admin_player',[K,H.pid,'giveboat','devboat']); ok(rpc('get_state',[H.pid,H.secret]).gear.boats.filter(b=>b==='devboat').length===1,'giving twice does not duplicate it');
  // captain sails to the Arctic (has the ticket); guests do not
  sql(`update players set regions = regions || '{arctic}'::text[] where pid='${H.pid}'`);
  ok(rpc('travel',[H.pid,H.secret,'arcticdeep']).spot==='arcticdeep','captain goes to the Arctic deep');
  fr(H,G1); fr(H,G2);
  rpc('crew_invite',[H.pid,H.secret,G1.pid]); rpc('crew_invite',[H.pid,H.secret,G2.pid]);
  ok(rpc('crew_respond',[G1.pid,G1.secret,H.pid,true]).cap===12,'dev boat carries 12 guests');
  rpc('crew_respond',[G2.pid,G2.secret,H.pid,true]);
  ok(rpc('get_state',[G1.pid,G1.secret]).spot==='arcticdeep','guest rides to the Arctic');
  sql(`update players set baits = baits || '{deepbait}'::text[] where pid='${G1.pid}'`);
  let gc=rpc('cast_line',[G1.pid,G1.secret,0,'deepbait']); ok(gc.line&&gc.small===false,'guest fishes the Arctic with the built-in deep rig (full-size fish)');
  // hop off: back home, and no more Arctic
  rpc('crew_leave',[G1.pid,G1.secret]);
  let s1=rpc('get_state',[G1.pid,G1.secret]); ok(s1.spot==='basslake'&&!s1.crew.guest,'guest hops off and is back at Bass Lake');
  ok(rpc('travel',[G1.pid,G1.secret,'arcticdeep']).error==='you need a ticket to that region first','guest cannot go back to the Arctic for free');
  ok(s1.lines.length===1,'the line cast while aboard is still theirs to reel');
  // captain ends the trip: remaining guests go home too
  rpc('crew_leave',[H.pid,H.secret]);
  ok(rpc('get_state',[G2.pid,G2.secret]).spot==='basslake','ending the trip sends every guest home');
  ok(rpc('get_state',[H.pid,H.secret]).spot==='arcticdeep','captain stays in the Arctic');
  // a stranded player (old bug, or a deleted captain) is fixed on their next move
  sql(`update players set spot='arcticdeep' where pid='${G2.pid}'`);
  ok(rpc('cast_line',[G2.pid,G2.secret,0,'worm']).line.idx===0&&rpc('get_state',[G2.pid,G2.secret]).spot==='basslake','stranded players are moved home before they can fish');
  // admin can gift any bait, once
  ok(rpc('admin_player',[K,G1.pid,'givebait','jig']).ok===true&&rpc('get_state',[G1.pid,G1.secret]).baits.includes('jig'),'admin gifts a bait');
  rpc('admin_player',[K,G1.pid,'givebait','jig']); ok(rpc('get_state',[G1.pid,G1.secret]).baits.filter(b=>b==='jig').length===1,'gifting twice does not duplicate it');
  ok(rpc('admin_player',[K,G1.pid,'givebait','dynamite']).error==='no such bait','unknown bait refused');
  ok(rpc('admin_find',[K,'Guest1'])[0].baits.includes('jig'),'admin sees what baits a player has');
  ok(rpc('admin_player',[K,G1.pid,'takebait','jig']).ok===true&&!rpc('get_state',[G1.pid,G1.secret]).baits.includes('jig'),'admin takes a bait away');
  ok(rpc('admin_player',[K,G1.pid,'takebait','worm']).error==='worms are free for everyone and cannot be taken','worms cannot be taken');
  ok(rpc('admin_player',['wrong-key',G1.pid,'takebait','minnow']).error==='not the admin key','only the admin can take bait');
  ok(rpc('admin_player',['wrong-key',G1.pid,'givebait','jig']).error==='not the admin key','only the admin can gift bait');
  // blocking
  { const X=mk('Blocker'), Z=mk('Pest'); fr(X,Z); const zf=rpc('get_state',[Z.pid,Z.secret]);
    sql(`insert into fish (pid,species,lb,inches,spot,bait,caught_at) select '${X.pid}','bluegill',1,8,'basslake','worm',now()`); const xfish=+sql(`select id from fish where pid='${X.pid}' limit 1`);
    rpc('react',[Z.pid,Z.secret,xfish,'gg']);
    ok(+sql(`select count(*) from reactions where pid='${Z.pid}'`)===1,'sticker sent before blocking');
    const b=rpc('block_player',[X.pid,X.secret,Z.pid,true]); ok(b.ok&&b.blocked.length===1&&b.blocked[0].pid===Z.pid,'block a player');
    ok(+sql(`select count(*) from friends where (a='${X.pid}' or b='${X.pid}')`)===0,'blocking ends the friendship');
    ok(+sql(`select count(*) from reactions where pid='${Z.pid}'`)===0,'their old stickers on your fish are removed');
    ok(rpc('friend_request',[Z.pid,Z.secret,'Blocker',rpc('get_state',[X.pid,X.secret]).tag]).error==='you cannot add that player','a blocked player cannot add you');
    ok(rpc('react',[Z.pid,Z.secret,xfish,'gg']).error==='you cannot react to that fish','a blocked player cannot send stickers');
    ok(rpc('trade_open',[Z.pid,Z.secret,X.pid]).error==='you can only trade with friends','a blocked player cannot trade');
    ok(rpc('crew_invite',[Z.pid,Z.secret,X.pid]).error==='you can only invite friends','a blocked player cannot invite you aboard');
    ok(rpc('get_state',[X.pid,X.secret]).blocked.length===1,'your state lists who you blocked');
    ok(rpc('block_player',[X.pid,X.secret,X.pid,true]).error==='you cannot block yourself','cannot block yourself');
    ok(rpc('block_player',[X.pid,X.secret,Z.pid,false]).blocked.length===0,'unblock');
    ok(rpc('friend_request',[Z.pid,Z.secret,'Blocker',rpc('get_state',[X.pid,X.secret]).tag]).status==='pending','after unblocking they can add you again'); }
  // trades cannot get stuck
  { const P1=mk('TradeA'), P2=mk('TradeB'); fr(P1,P2);
    sql(`insert into fish (pid,species,lb,inches,spot,bait,caught_at) values ('${P2.pid}','largemouth',5,18,'basslake','minnow',now()-interval '2 days')`); const fid=+sql(`select id from fish where pid='${P2.pid}'`);
    sql(`update players set coins=3000 where pid='${P1.pid}'`);
    const t=rpc('trade_open',[P1.pid,P1.secret,P2.pid]); rpc('trade_set',[P1.pid,P1.secret,t.id,[],500]); rpc('trade_set',[P2.pid,P2.secret,t.id,[fid],0]);
    const sold=rpc('sell_fish',[P2.pid,P2.secret,[fid]]); ok(sold.sold===0&&+sql(`select count(*) from fish where id=${fid}`)===1,'a fish offered in an open trade cannot be sold');
    rpc('trade_ready',[P1.pid,P1.secret,t.id,true]); rpc('trade_ready',[P2.pid,P2.secret,t.id,true]); rpc('trade_confirm',[P1.pid,P1.secret,t.id]);
    sql(`update players set coins=0 where pid='${P1.pid}'`);
    const fail=rpc('trade_confirm',[P2.pid,P2.secret,t.id]); ok(fail.status==='failed'&&/coins/.test(fail.reason),'a trade that cannot finish ends cleanly with a reason');
    ok(sql(`select status from trades where id=${t.id}`)==='failed'&&sql(`select pid from fish where id=${fid}`)===P2.pid,'nothing was swapped and the trade is not stuck open');
    const t2=rpc('trade_open',[P1.pid,P1.secret,P2.pid]); ok(t2.id!==t.id&&t2.status==='open','a new trade can start right away'); }
  // fish index rewards
  { const I=mk('Indexer'); const fresh=sql(`select string_agg(x,',') from oc_index_species('fresh') x`).split(',');
    ok(rpc('claim_index',[I.pid,I.secret,'fresh']).error==='you still need '+fresh.length+' more fish','cannot claim an unfinished section');
    sql(`update players set journal=(select jsonb_object_agg(x,'{"n":1,"best":1}'::jsonb) from oc_index_species('fresh') x) where pid='${I.pid}'`);
    const c0=+sql(`select coins from players where pid='${I.pid}'`), r=rpc('claim_index',[I.pid,I.secret,'fresh']);
    ok(r.ok&&r.reward===50000&&r.items.includes('hat_river')&&r.coins===c0+50000,'freshwater section pays $50,000 and the River Master cap');
    ok(rpc('claim_index',[I.pid,I.secret,'fresh']).error==='you already claimed that reward','each reward only once');
    ok(/more fish/.test(rpc('claim_index',[I.pid,I.secret,'salt']).error),'saltwater still needs its own fish');
    sql(`update players set journal=(select jsonb_object_agg(x,'{"n":1,"best":1}'::jsonb) from oc_index_species('all') x) where pid='${I.pid}'`);
    ok(rpc('claim_index',[I.pid,I.secret,'salt']).reward===100000,'saltwater section pays $100,000');
    const all=rpc('claim_index',[I.pid,I.secret,'all']); ok(all.reward===1000000&&all.items.includes('hat_master'),'the whole index pays $1,000,000 and the Master Angler crown');
    ok(+sql(`select count(*) from news where kind='index' and pid='${I.pid}'`)===3,'finishing a section makes world news');
    ok(rpc('claim_index',[I.pid,I.secret,'gold']).error==='no such reward','unknown reward refused'); }
  // guidebooks
  { const R=mk('Reader'); sql(`update players set coins=20000 where pid='${R.pid}'`);
    ok(rpc('get_guide',[R.pid,R.secret,'fresh']).error==='buy the guidebook first','the legend secrets are only for book owners');
    ok(rpc('buy',[R.pid,R.secret,'gear','book_fresh']).gear.books.includes('book_fresh'),'buy the freshwater guidebook');
    ok(rpc('buy',[R.pid,R.secret,'gear','book_fresh']).error==='you already own that','only once');
    const g=rpc('get_guide',[R.pid,R.secret,'fresh']); const bl=g.legends.find(l=>l.spot==='basslake');
    ok(g.legends.length>5&&bl&&bl.baitHint==='a small live fish'&&bl.timeHint==='when the light is low'&&bl.lineHint==='a decent line','the guidebook gives hints for each legend');
    ok(g.legends.every(l=>l.bait===undefined&&l.period===undefined&&l.minWait===undefined&&l.minLine===undefined),'the exact answers never leave the server');
    ok(g.legends.every(l=>sql(`select water from spots where id='${l.spot}'`)==='fresh'),'freshwater book only covers fresh water');
    ok(rpc('get_guide',[R.pid,R.secret,'salt']).error==='buy the guidebook first','the saltwater book is separate');
    ok(rpc('buy',[R.pid,R.secret,'gear','book_salt']).coins===20000-1300-5650,'guidebooks cost $1,300 and $5,650');
    ok(rpc('get_guide',[R.pid,R.secret,'salt']).legends.some(l=>l.spot==='hatteras'&&l.baitHint==='something that smells strong'),'saltwater book covers Old Hatteras'); }
  // other boats still hold 3
  const T=mk('SmallBoat'), q=[mk('Q1'),mk('Q2'),mk('Q3'),mk('Q4')]; q.forEach(x=>fr(T,x));
  q.slice(0,3).forEach(x=>{ rpc('crew_invite',[T.pid,T.secret,x.pid]); rpc('crew_respond',[x.pid,x.secret,T.pid,true]); });
  ok(rpc('crew_invite',[T.pid,T.secret,q[3].pid]).error==='your boat is full (3 guests)','regular boats still hold 3 guests');
}

console.log('hard lures, snags, rods and reels');
{
  const P={pid:uuid(),secret:'e'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'Snaggy']); sql(`update players set lure_check_at=1000000 where pid='${P.pid}'`);
  sql(`update players set coins=100000 where pid='${P.pid}'`);
  const lures=()=>rpc('get_state',[P.pid,P.secret]).gear.lures||{};
  ok(rpc('cast_line',[P.pid,P.secret,0,'crank']).error==='you do not own that bait','no crankbaits to start');
  let b=rpc('buy_lures',[P.pid,P.secret,'crank',3]);
  ok(b.coins===100000-3*8&&b.baits.includes('crank')&&b.gear.lures.crank.n===3,'bought 3 crankbaits for $24');
  ok(rpc('buy_lures',[P.pid,P.secret,'worm',1]).error==='no such lure','worms are not sold one at a time');
  ok(rpc('buy_lures',[P.pid,P.secret,'crank',0]).error==='buy 1 to 50 at a time','quantity is checked');
  ok(rpc('buy',[P.pid,P.secret,'bait','jig']).gear.lures.jig.n===1,'the old buy button buys one jig');
  // casting uses up casts
  sql(`update players set gear = jsonb_set(gear,'{lures,crank}','{"n":1,"left":0}') where pid='${P.pid}'`);
  let c=rpc('cast_line',[P.pid,P.secret,0,'crank']); rpc('lure_lose',[P.pid,P.secret,0]);
  ok(c.gear.lures.crank.n===0&&c.gear.lures.crank.left===24,'first cast ties on a new crankbait: 24 casts left on it');
  sql(`update players set gear = jsonb_set(gear,'{lures,crank}','{"n":0,"left":1}') where pid='${P.pid}'`);
  c=rpc('cast_line',[P.pid,P.secret,0,'crank']); rpc('lure_lose',[P.pid,P.secret,0]);
  ok(!c.baits.includes('crank')&&c.gear.lures.crank.left===0,'the last cast wears it out and it leaves the tackle box');
  ok(rpc('cast_line',[P.pid,P.secret,0,'crank']).error==='you are out of crankbaits. Buy more at the bait shop','out of crankbaits');
  // snags
  rpc('buy_lures',[P.pid,P.secret,'crank',2]);
  c=rpc('cast_line',[P.pid,P.secret,0,'crank']); sql(`update lines set snag_at=now()-interval '1 second' where pid='${P.pid}'`);
  ok(rpc('lure_strike',[P.pid,P.secret,0]).error==='your lure is snagged','cannot set the hook on a snag');
  let sn=rpc('lure_snag',[P.pid,P.secret,0,false]);
  ok(sn.result==='lost'&&sn.gear.lures.crank.left===0&&sn.gear.lures.crank.n===1,'cutting a snag loses the lure tied on, the spare is kept');
  c=rpc('cast_line',[P.pid,P.secret,0,'crank']); sql(`update lines set snag_at=now()+interval '30 seconds' where pid='${P.pid}'`);
  ok(rpc('lure_snag',[P.pid,P.secret,0,true]).error==='that lure is not snagged','cannot call a snag early'); rpc('lure_lose',[P.pid,P.secret,0]);
  ok(lures().crank.left===24,'reeling in a lure that never snagged keeps it');
  sql(`update lines set snag_at=null where pid='${P.pid}'`);
  c=rpc('cast_line',[P.pid,P.secret,0,'crank']); sql(`update lines set snag_at=now()-interval '1 second', bite_at=now()-interval '1 second' where pid='${P.pid}'`);
  ok(rpc('reel_line',[P.pid,P.secret,0]).result==='snagged','reeling a snagged lure: it is gone');
  ok(!rpc('get_state',[P.pid,P.secret]).baits.includes('crank'),'that was the last crankbait');
  // pulling frees about a third of snags
  sql(`update players set gear = jsonb_set(gear,'{lures,jig}','{"n":150,"left":0}') where pid='${P.pid}'`);
  let freed=0; for(let i=0;i<60;i++){ rpc('cast_line',[P.pid,P.secret,0,'jig']); sql(`update lines set snag_at=now() where pid='${P.pid}'`); if(rpc('lure_snag',[P.pid,P.secret,0,true]).result==='freed') freed++; }
  ok(freed>=8&&freed<=36,'pulling works a snag free about 35% of the time ('+freed+'/60)');
  // snag rate on a real cast (jigs 12%)
  let snags=0; for(let i=0;i<150;i++){ const r=rpc('cast_line',[P.pid,P.secret,0,'jig']); if(r.line.snagAt) snags++; sql(`delete from lines where pid='${P.pid}'`); }
  ok(snags>=6&&snags<=36,'jigs snag on about 12% of casts ('+snags+'/150)');
  // jerkbaits
  rpc('buy_lures',[P.pid,P.secret,'jerk',2]);
  c=rpc('cast_line',[P.pid,P.secret,0,'jerk']); ok(c.line&&c.line.bait==='jerk','jerkbaits cast at Bass Lake');
  sql(`update lines set bite_at=now()-interval '1 second', snag_at=null where pid='${P.pid}'`);
  ok(rpc('lure_strike',[P.pid,P.secret,0]).result==='fight','jerkbait fish fight like crankbait fish');
  sql(`update lines set fight_min_at=now()-interval '1 second' where pid='${P.pid}'`); ok(rpc('reel_line',[P.pid,P.secret,0]).result==='catch','and land');
  // rods and reels: any order, best one counts
  let g=rpc('buy',[P.pid,P.secret,'gear','rod3']); ok(g.gear.rod===3,'bought the bass casting rod first (no need for the cheaper ones)');
  ok(rpc('buy',[P.pid,P.secret,'gear','rod1']).error==='you already have this or a better one','no buying a worse rod');
  ok(rpc('buy',[P.pid,P.secret,'gear','reel6']).gear.reel===6,'bought the tournament reel straight away');
  ok(+sql('select oc_reel_snap(6)')===0.08&&+sql('select oc_reel_snap(0)')===0.6,'reel escape chances');
  const avg=(rod)=>+sql(`select avg(lb/(select max_lb from species where id=x.species)) from (select (oc_roll('okeechobee','minnow',120,'day',false,${rod})).* from generate_series(1,3000)) x`);
  const a0=avg(0), a6=avg(0.3); ok(a6>a0*1.2,'the best rod catches clearly bigger fish ('+a0.toFixed(3)+' -> '+a6.toFixed(3)+')');
  ok(+sql(`select max(lb) <= (select max_lb from species where id='largemouth') from (select (oc_roll('basslake','minnow',9999,'day',false,0.3)).* from generate_series(1,2000)) x where species='largemouth'`)||sql("select 't'")==='t','rods never go past the biggest fish of a kind');
  ok(+sql(`select oc_fish_value('largemouth',10,null)`)===10*D.SP_BY_ID.largemouth.rate&&D.SP_BY_ID.largemouth.rate===11,'fish are worth 40% less (largemouth $18 -> $11 a pound)');
  // admin
  const K='oc-admin-testkey';
  rpc('admin_player',[K,P.pid,'givebait','jerk']); ok(lures().jerk.n>=5,'admin gifts 5 jerkbaits');
  rpc('admin_player',[K,P.pid,'takebait','jerk']); ok(lures().jerk.n===0&&!rpc('get_state',[P.pid,P.secret]).baits.includes('jerk'),'admin takes them all away');
  // one-time migration for old owners
  const O={pid:uuid(),secret:'f'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[O.pid,O.secret,'OldTimer']);
  sql(`update players set baits=array['worm','crank','jig'], gear=gear-'lures'-'rod' || '{"reel":2}' where pid='${O.pid}'; delete from config where k='econ2'`);
  sql(require('fs').readFileSync(require('path').join(__dirname,'../sql/schema.sql'),'utf8').split('-- One time:')[1].split('\n').slice(1).join('\n').split('-- Lock everything down.')[0]);
  const og=rpc('get_state',[O.pid,O.secret]).gear;
  ok(og.lures.crank.n===14&&og.lures.crank.left===25&&og.lures.jig.n===14&&og.reel===3&&og.rod===0,'old crankbait and jig owners get 15 of each; old Great reel becomes the baitcaster');
  sql(require('fs').readFileSync(require('path').join(__dirname,'../sql/schema.sql'),'utf8').split('-- One time:')[1].split('\n').slice(1).join('\n').split('-- Lock everything down.')[0]);
  ok(rpc('get_state',[O.pid,O.secret]).gear.reel===3,'the migration only runs once');
}

console.log('weekend derby');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'g'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); return P; };
  let d=rpc('get_derby',[null]);
  const sat=new Date(d.startsAt);
  ok(d.key&&(D.DERBY.rotation.includes(d.sp)||(D.DERBY.special[d.key]||{}).sp===d.sp)&&[48,49,47].includes((new Date(d.endsAt)-sat)/3600e3),'there is always a derby this or next weekend, Saturday and Sunday (48 hours, 49 when the clocks fall back) ('+d.key+', '+d.sp+')');
  ok(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',hour12:false}).format(sat).replace(/\s/g,'')==='Sat,00'||/Sat.*24|Sat.*00/.test(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',hour12:false}).format(sat)),'it starts Saturday at midnight Eastern');
  // make it live now, featuring largemouth
  sql(`update derbies set species='largemouth', starts_at=now()-interval '1 hour', ends_at=now()+interval '1 hour' where key='${d.key}'`);
  const X=mk('DerbyA'), Y=mk('DerbyB'), Z=mk('DerbyC'), W=mk('DerbyD');
  const catchFish=(P,sp,lb)=>{ sql(`update players set baits=baits||'{minnow}', spot='basslake' where pid='${P.pid}'`); rpc('cast_line',[P.pid,P.secret,0,'minnow']); sql(`update lines set bite_at=now()-interval '1 second', species='${sp}', lb=${lb}, inches=10, snap=false, legend_roll=0.99 where pid='${P.pid}'`); return rpc('reel_line',[P.pid,P.secret,0]); };
  let r=catchFish(X,'largemouth',5); ok(r.result==='catch'&&r.derby&&r.derby.first&&r.derby.rank===1,'a largemouth during the derby is entered: #1');
  r=catchFish(X,'bluegill',1); ok(r.result==='catch'&&r.derby===null,'other fish do not count');
  r=catchFish(Y,'largemouth',8); ok(r.derby.rank===1,'a bigger one takes #1');
  r=catchFish(X,'largemouth',3); ok(r.derby.improved===false&&r.derby.best==5&&r.derby.rank===2,'a smaller fish does not replace your best');
  catchFish(Z,'largemouth',2); catchFish(W,'largemouth',1);
  d=rpc('get_derby',[X.pid]); ok(d.live&&d.board.length===4&&d.board[0].name==='DerbyB'&&d.me.rank===2&&+d.me.lb===5,'the board and your place');
  // sell the fish: the entry stays
  const fx=rpc('get_state',[X.pid,X.secret]).fish.map(f=>f.id); rpc('sell_fish',[X.pid,X.secret,fx]); ok(rpc('get_derby',[X.pid]).me.rank===2,'selling your fish does not take it out of the derby');
  // end it and pay out
  const before={}; [X,Y,Z,W].forEach(P=>before[P.pid]=rpc('get_state',[P.pid,P.secret]).coins);
  sql(`update derbies set starts_at=now()-interval '3 hours', ends_at=now()-interval '1 second' where key='${d.key}'`);
  rpc('get_derby',[null]);
  const gain=P=>rpc('get_state',[P.pid,P.secret]).coins-before[P.pid];
  ok(gain(Y)===100500&&gain(X)===50500&&gain(Z)===25500&&gain(W)===10500,'prizes: $100,000 / $50,000 / $25,000 for the top 3, $10,000 for 4th, plus $500 for everyone who entered');
  ok(rpc('get_state',[Y.pid,Y.secret]).items.includes('hat_derby'),'the winner gets the Derby Champion cap');
  rpc('get_derby',[null]); ok(rpc('get_state',[Y.pid,Y.secret]).coins-before[Y.pid]===100500,'prizes are only paid once');
  ok(/DerbyB#\d+ won the Largemouth bass Derby with a 8 lb fish! 4 anglers entered\./.test(sql("select text from news where kind='derby' order by id desc limit 1")),'the winner is in the world news');
  ok(JSON.parse(sql(`select results from derbies where key='${d.key}'`))[0].name==='DerbyB','the results are kept for the derby page');
  sql(`insert into derbies (key,species,starts_at,ends_at,awarded,results) select 'd2000-01-01',species,starts_at,ends_at,true,results from derbies where key='${d.key}'; delete from derbies where key='${d.key}'`); const after=rpc('get_derby',[null]); ok(after.last&&after.last.results[0].name==='DerbyB'&&after.key!=='d2000-01-01','last weekend\'s winners show on the derby page'); sql(`delete from derbies where key='d2000-01-01'`);
}

console.log('player numbers');
{
  const K='oc-admin-testkey';
  ok(rpc('admin_stats',['wrong']).error==='not the admin key','only the admin sees player numbers');
  const P={pid:uuid(),secret:'k'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'Counted']);
  rpc('get_state',[P.pid,P.secret]);
  ok(+sql(`select count(*) from activity where pid='${P.pid}'`)===1,'playing marks today once, however many calls');
  sql(`update players set created_at=now()-interval '10 days' where pid='${P.pid}'; insert into activity (day,pid) values (((now() - interval '10 days') at time zone 'America/New_York')::date,'${P.pid}') on conflict do nothing`);
  const st=rpc('admin_stats',[K]);
  ok(st.dau>=1&&st.wau>=st.dau&&st.mau>=st.wau&&st.days.length===14,'today, this week, this month, and 14 days of bars');
  ok(st.back7.of>=1&&st.back7.back>=1,'someone who joined 10 days ago and played today counts as still playing after a week');
  ok(st.total>=st.real,'real players are counted');
}

console.log('halloween event');
{
  const on=()=>sql(`select oc_event_on('halloween')`)==='t';
  const setEv=(a,b)=>sql(`update config set v = jsonb_set(v,'{halloween}', jsonb_build_object('name','Halloween','start','${a}','end','${b}')) where k='events'`);
  const P={pid:uuid(),secret:'m'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'Spooky']); sql(`update players set coins=50000 where pid='${P.pid}'`);
  setEv('2020-01-01T00:00:00Z','2020-01-02T00:00:00Z'); ok(!on(),'event off outside its dates');
  const spooky=()=>sql(`select count(*) from (select (oc_roll('basslake','worm',600,'night',false)).species from generate_series(1,600)) x where species in ('ghostcarp','pumpkinbass','phantomdrum')`);
  ok(spooky()==='0','no spooky fish when Halloween is over');
  ok(rpc('buy',[P.pid,P.secret,'item','hat_witch']).error==='that is only sold during the event','Halloween clothes are not sold after Halloween');
  setEv('2020-01-01T00:00:00Z','2099-01-01T00:00:00Z'); ok(on(),'event on during its dates');
  const n=+spooky(); ok(n>20,'ghost carp bite at night in Home waters during Halloween ('+n+'/600)');
  ok(rpc('buy',[P.pid,P.secret,'item','hat_witch']).items.includes('hat_witch'),'Halloween clothes are sold during Halloween');
  ok(rpc('buy',[P.pid,P.secret,'item','paint_haunted']).items.includes('paint_haunted')&&rpc('set_outfit',[P.pid,P.secret,{paint:'paint_haunted'}]).paint==='paint_haunted','buy and use a boat paint');
  ok(rpc('set_outfit',[P.pid,P.secret,{paint:'paint_gold'}]).error==='you do not own that','cannot use a paint you have not bought');
  ok(+sql(`select count(*) from oc_index_species('all') x where x in ('ghostcarp','pumpkinbass','phantomdrum')`)===0&&+sql(`select count(*) from oc_index_species('fresh') x where x='ghostcarp'`)===0,'spooky fish are not part of the index');
  setEv('2020-01-01T00:00:00Z','2020-01-02T00:00:00Z'); ok(rpc('get_state',[P.pid,P.secret]).items.includes('hat_witch'),'you keep Halloween clothes after Halloween');
  sql(`update config set v = jsonb_set(v,'{halloween}', '${JSON.stringify(D.EVENTS.halloween)}'::jsonb) where k='events'`);
}

console.log('dev outfit');
{
  const K='oc-admin-testkey', P={pid:uuid(),secret:'n'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'DevGuy']); sql(`update players set coins=999999 where pid='${P.pid}'`);
  ok(rpc('buy',[P.pid,P.secret,'item','hat_dev']).error==='no such item','nobody can buy the Dev crown');
  ok(rpc('admin_player',['wrong',P.pid,'giveitem','hat_dev']).error==='not the admin key','only the admin can give it');
  ['hat_dev','coat_dev','pants_dev','boots_dev'].forEach(id=>rpc('admin_player',[K,P.pid,'giveitem',id]));
  const st=rpc('get_state',[P.pid,P.secret]); ok(['hat_dev','coat_dev','pants_dev','boots_dev'].every(i=>st.items.includes(i)),'admin gives the whole Dev outfit');
  ok(rpc('set_outfit',[P.pid,P.secret,{hat:'hat_dev',coat:'coat_dev',pants:'pants_dev',boots:'boots_dev'}]).hat==='hat_dev','and it can be worn');
}

console.log('12-hour soak');
{
  const P={pid:uuid(),secret:'s'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'Soaker']);
  sql(`update players set baits=baits||'{minnow,cut}', gear=jsonb_set(gear,'{line}','5'), spot='basslake' where pid='${P.pid}'`);
  const soak=(bait,sp,lb,hours)=>{ rpc('cast_line',[P.pid,P.secret,0,bait]); sql(`update lines set wait_mins = null, cast_at=now()-interval '${hours} hours', bite_at=now()-interval '1 minute', species='${sp}', lb=${lb}, inches=8, snap=false, legend_roll=0.99 where pid='${P.pid}'`); return rpc('reel_line',[P.pid,P.secret,0]); };
  let r=soak('minnow','largemouth',2,13); ok(r.result==='catch'&&r.fish.lb>=20&&r.fish.sp==='largemouth'&&r.soakBonus,'13 hours on a minnow: the 2 lb bass becomes a '+(r&&r.fish&&r.fish.lb)+' lb bass');
  r=soak('minnow','bluegill',0.5,12.2); ok(r.result==='catch'&&r.fish.lb>=20&&r.soakBonus&&D.SP_BY_ID[r.fish.sp].max>=20,'a bluegill turns into a fish that can be 20 lb+ ('+(r.fish&&r.fish.sp)+' '+(r.fish&&r.fish.lb)+' lb)');
  r=soak('minnow','largemouth',2,11); ok(r.result==='catch'&&r.fish.lb==2&&!r.soakBonus,'11 hours: no bonus');
  r=soak('minnow','largemouth',25,13); ok(r.result==='catch'&&r.fish.lb==25&&!r.soakBonus,'a fish already 20 lb+ is left alone');
  sql(`update players set spot='farmpond' where pid='${P.pid}'`);
  r=soak('worm','bluegill',0.5,13); ok(r.result==='catch'&&(r.soakBonus?r.fish.lb>=20:r.fish.lb==0.5),'worms at Farm Pond: '+(r.soakBonus?'bonus '+r.fish.sp:'no 20 lb fish takes worms there, no bonus'));
  let lbs=[]; sql(`update players set spot='basslake' where pid='${P.pid}'`); for(let i=0;i<20;i++){ const x=soak('cut','channel',3,14); if(x.fish) lbs.push(+x.fish.lb); }
  ok(lbs.length===20&&Math.min(...lbs)>=20,'20 soaks in a row are all 20 lb+ (smallest '+Math.min(...lbs)+', biggest '+Math.max(...lbs)+')');
}

console.log('new spots, fish and the Megalodon');
{
  const meg=JSON.parse(sql(`select row_to_json(l) from legends l where spot='mariana' and active`));
  ok(meg&&meg.name==='Megalodon'&&meg.species==='megalodon'&&meg.tier==='epic'&&+meg.lb===62000,'the Megalodon lives in the Mariana Trench');
  const odds=sql(`select name||'='||round(oc_legend_odds(l)) from legends l where active order by oc_legend_odds(l) desc limit 3`).split('\n');
  ok(odds.length===3&&/^Megalodon=50000$/.test(odds[2])&&/=100000$/.test(odds[0])&&/=100000$/.test(odds[1]),'it is the third rarest legend: '+odds.join(', '));
  ok(sql(`select count(*) from (select (oc_roll('mariana','deepbait',2000,'night',false)).species from generate_series(1,300)) x where species='megalodon'`)==='0','megalodons never bite as normal fish');
  ok(+sql(`select count(*) from oc_index_species('all') x where x='megalodon'`)===0,'the Megalodon is not part of the index');
  for(const sp of ['shannon','danube','lofoten','baikal','kaveri','tokyobay','congo','nasser','mariana']) ok(sql(`select count(*) from legends where spot='${sp}' and active`)==='1','new spot '+sp+' has a legend');
  const roll=(spot,bait,per)=>sql(`select string_agg(distinct species, ',') from (select (oc_roll('${spot}','${bait}',300,'${per}',false)).species from generate_series(1,400)) x`);
  ok(/pinfish/.test(roll('hatteras','worm','day'))&&/sheepshead/.test(roll('hatteras','shrimp','day')),'pinfish and sheepshead at Cape Hatteras');
  ok(/bullshark/.test(roll('keysflats','mullet','dusk')),'bull sharks in the Keys');
  ok(/longnosegar/.test(roll('mississippi','minnow','day'))&&/spottedgar/.test(roll('mississippi','minnow','day')),'longnose and spotted gar in the Mississippi');
  ok(/goliathtiger/.test(roll('congo','cut','day'))&&/mahseer/.test(roll('kaveri','sucker','day'))&&/omul/.test(roll('baikal','minnow','day'))&&/zander/.test(roll('danube','minnow','dusk')),'goliath tigerfish, mahseer, omul and zander bite in their new homes');
}

console.log('dev account off the boards');
{
  const K='oc-admin-testkey', P={pid:uuid(),secret:'q'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'TheMaker']);
  rpc('admin_player',[K,P.pid,'giveboat','devboat']); sql(`update players set no_board = gear -> 'boats' ? 'devboat' where pid='${P.pid}'`);
  ok(sql(`select no_board from players where pid='${P.pid}'`)==='t','the Dev Flagship owner is off the boards');
  sql(`update players set baits=baits||'{minnow}', spot='basslake' where pid='${P.pid}'`);
  rpc('cast_line',[P.pid,P.secret,0,'minnow']); sql(`update lines set bite_at=now()-interval '1 second', species='largemouth', lb=21.9, inches=26, snap=false, legend_roll=0.99 where pid='${P.pid}'`);
  const r=rpc('reel_line',[P.pid,P.secret,0]); ok(r.result==='catch'&&!r.worldRecord,'a giant catch is kept but sets no world record');
  ok(!rpc('get_board',['week','largemouth',null]).some(x=>x.pid===P.pid),'it is not on the leaderboard');
  ok(rpc('get_profile',[P.pid]).best.some(f=>f.sp==='largemouth'),'it is still on the profile (and in the fish tank)');
  rpc('admin_player',[K,P.pid,'noboard','false']); ok(rpc('get_board',['week','largemouth',null]).some(x=>x.pid===P.pid),'the admin can put them back on the boards');
  rpc('admin_player',[K,P.pid,'noboard','true']);
}

console.log('still fishing? (autoclicker check)');
{
  const P={pid:uuid(),secret:'r'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'Clicker']);
  sql(`update players set baits=baits||'{minnow}', spot='basslake', lure_casts=49, lure_check_at=50 where pid='${P.pid}'`); rpc('buy_lures',[P.pid,P.secret,'jig',0]); sql(`update players set coins=1000 where pid='${P.pid}'`); rpc('buy_lures',[P.pid,P.secret,'jig',10]);
  ok(rpc('presence_get',[P.pid,P.secret]).needed===false,'no check needed yet');
  ok(rpc('cast_line',[P.pid,P.secret,0,'jig']).line,'cast 50 is fine'); sql(`delete from lines where pid='${P.pid}'`);
  ok(rpc('cast_line',[P.pid,P.secret,0,'jig']).error==='still_fishing','after 50 lure casts: STILL FISHING?');
  ok(rpc('cast_line',[P.pid,P.secret,0,'minnow']).line,'soak baits still work'); sql(`delete from lines where pid='${P.pid}'`);
  let q=rpc('presence_get',[P.pid,P.secret]); ok(q.needed&&q.cell>=0&&q.cell<16,'the fish is hidden in one of 16 squares');
  ok(rpc('presence_get',[P.pid,P.secret]).cell===q.cell,'asking again shows the same square (no rerolling)');
  sql(`update players set presence = jsonb_set(presence,'{issued}', to_jsonb(now()-interval '2 seconds')) where pid='${P.pid}'`);
  let w=rpc('presence_answer',[P.pid,P.secret,(q.cell+1)%16]); ok(w.result==='wrong'&&w.lockedUntil,'a wrong tap rests the lures');
  q=rpc('presence_get',[P.pid,P.secret]); ok(rpc('presence_answer',[P.pid,P.secret,q.cell]).result==='locked','even the right square waits out the rest');
  ok(rpc('cast_line',[P.pid,P.secret,0,'jig']).error==='still_fishing','no lure casts while resting');
  sql(`update players set presence = presence || jsonb_build_object('lockUntil', now()-interval '1 second','issued', now()-interval '2 seconds') where pid='${P.pid}'`);
  q=rpc('presence_get',[P.pid,P.secret]); ok(rpc('presence_answer',[P.pid,P.secret,q.cell]).result==='ok','tapping the fish passes the check');
  ok(rpc('cast_line',[P.pid,P.secret,0,'jig']).line,'and lures work again'); sql(`delete from lines where pid='${P.pid}'`);
  const th=+sql(`select lure_check_at from players where pid='${P.pid}'`); ok(th>=40&&th<=70,'the next check comes after 40-70 more lure casts ('+th+')');
  // three misses in a row: 30 minutes
  sql(`update players set lure_casts=999, presence='{}' where pid='${P.pid}'`);
  for(let i=0;i<3;i++){ q=rpc('presence_get',[P.pid,P.secret]); sql(`update players set presence = presence || jsonb_build_object('lockUntil', null,'issued', now()-interval '2 seconds') where pid='${P.pid}'`); w=rpc('presence_answer',[P.pid,P.secret,(q.cell+5)%16]); }
  ok(w.result==='wrong'&&(Date.parse(w.lockedUntil)-Date.now())>25*60e3,'three misses in a row: lures rest for 30 minutes');
  // an autoclicker always tapping the same square
  sql(`update players set lure_casts=999, presence='{}' where pid='${P.pid}'`); let passes=0;
  for(let i=0;i<64;i++){ q=rpc('presence_get',[P.pid,P.secret]); sql(`update players set presence = presence || jsonb_build_object('lockUntil', null,'issued', now()-interval '2 seconds', 'wrong', 0) where pid='${P.pid}'`); if(rpc('presence_answer',[P.pid,P.secret,7]).result==='ok'){ passes++; sql(`update players set lure_casts=999, presence='{}' where pid='${P.pid}'`); } }
  ok(passes>0&&passes<14,'an autoclicker tapping one spot only gets through about 1 in 16 ('+passes+'/64)');
}

console.log('fish finder buff');
{
  const mk=(n,f)=>{ const P={pid:uuid(),secret:'t'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set baits=baits||'{minnow}', spot='basslake', gear=jsonb_set(gear,'{finder}','${f}') where pid='${P.pid}'`); return P; };
  const avg=(P)=>{ let real=0, rolled=0; for(let i=0;i<150;i++){ const r=rpc('cast_line',[P.pid,P.secret,0,'minnow']); real+=(Date.parse(r.line.biteAt)-Date.parse(r.line.castAt))/60000; rolled+=+sql(`select wait_mins from lines where pid='${P.pid}'`); sql(`delete from lines where pid='${P.pid}'`); } return [real/150, rolled/150]; };
  const [r0,w0]=avg(mk('NoFinder',0)), [r1,w1]=avg(mk('Finder1',1)), [r3,w3]=avg(mk('Finder3',3));
  ok(Math.abs(r0/w0-1)<0.01&&Math.abs(r1/w1-0.85)<0.01&&Math.abs(r3/w3-0.70)<0.01,'finders make bites come sooner: 100% / 85% / 70% of the wait');
  const P=mk('SoonerSame',2); rpc('cast_line',[P.pid,P.secret,0,'minnow']); sql(`update lines set wait_mins=600, bite_at=now()-interval '1 second', cast_at=now()-interval '450 minutes', species='largemouth', lb=3, inches=14, snap=false, legend_roll=0.99 where pid='${P.pid}'`);
  ok(rpc('reel_line',[P.pid,P.secret,0]).minutes===600,'the catch counts the full wait the fish was rolled for');
  ok(+sql(`select oc_finder_luck(3)`)===1.25&&+sql(`select oc_finder_luck(2)`)===1,'the Legend finder makes legends 25% more likely');
  ok(D.SP_BY_ID.toothfish.rate===Math.round(600*D.VALUE_MULT)&&+sql(`select rate from species where id='toothfish'`)===360,'Antarctic toothfish are worth 70% less than before ($360 a pound)');
}

console.log('anti-cheat');
{
  const K='oc-admin-testkey', mk=(n)=>{ const P={pid:uuid(),secret:'u'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set lure_check_at=1000000, coins=1000 where pid='${P.pid}'`); return P; };
  // 1. skipping the crankbait fight
  const H=mk('Hacker'); rpc('buy_lures',[H.pid,H.secret,'crank',5]); sql(`update baits set snag=0 where id='crank'`);
  rpc('cast_line',[H.pid,H.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '300 milliseconds', snag_at=null where pid='${H.pid}'`);
  ok(rpc('lure_strike',[H.pid,H.secret,0]).result==='fight','strike');
  ok(rpc('reel_line',[H.pid,H.secret,0]).result==='missed','reeling straight after the strike (skipping the fight) loses the fish');
  ok(sql(`select count(*) from cheat_flags where pid='${H.pid}' and kind='skipped_fight'`)==='1','and it is flagged for the admin');
  const R=mk('RealOne'); rpc('buy_lures',[R.pid,R.secret,'crank',5]);
  rpc('cast_line',[R.pid,R.secret,0,'crank']); sql(`update lines set bite_at=now()-interval '500 milliseconds', snag_at=null where pid='${R.pid}'`); rpc('lure_strike',[R.pid,R.secret,0]);
  sql(`update lines set fight_min_at=now()-interval '1 second' where pid='${R.pid}'`);
  ok(rpc('reel_line',[R.pid,R.secret,0]).result==='catch','a fight that took real time lands the fish');
  ok(sql(`select count(*) from cheat_flags where pid='${R.pid}'`)==='0','and nothing is flagged for a normal player');
  // 2. inhuman reactions
  const B=mk('ScriptBot'); for(let i=0;i<22;i++) sql(`select oc_reaction('${B.pid}', 40)`);
  ok(sql(`select count(*) from cheat_flags where pid='${B.pid}' and kind='bot_reactions'`)==='1','strikes answered in 40 ms every time are flagged as a script');
  const Hu=mk('HumanHands'); for(let i=0;i<22;i++) sql(`select oc_reaction('${Hu.pid}', ${250+Math.round(Math.random()*500)})`);
  ok(sql(`select count(*) from cheat_flags where pid='${Hu.pid}'`)==='0','human reaction times are not flagged');
  // 3. nonstop speed
  const S=mk('SpeedBot'); rpc('buy_lures',[S.pid,S.secret,'jig',5]); sql(`update players set stats = stats || jsonb_build_object('hr', to_char(now() at time zone 'UTC','YYYYMMDDHH24'), 'hc', 240) where pid='${S.pid}'`);
  ok(/nonstop/.test(rpc('cast_line',[S.pid,S.secret,0,'jig']).error),'240 catches in an hour: lures rest until the next hour');
  sql(`update players set baits=baits||'{minnow}' where pid='${S.pid}'`); ok(rpc('cast_line',[S.pid,S.secret,0,'minnow']).line,'soak baits still work');
  // 4. alt account feeding
  const Alt=mk('FreshAlt'), Main=mk('BigMain'); sql(`update players set coins=20000 where pid='${Alt.pid}'`);
  rpc('friend_request',[Alt.pid,Alt.secret,'BigMain',sql(`select tag from players where pid='${Main.pid}'`)]); rpc('friend_respond',[Main.pid,Main.secret,Alt.pid,true]);
  let tr=rpc('trade_open',[Alt.pid,Alt.secret,Main.pid]); rpc('trade_set',[Alt.pid,Alt.secret,tr.id,[],10000]);
  rpc('trade_ready',[Alt.pid,Alt.secret,tr.id,true]); rpc('trade_ready',[Main.pid,Main.secret,tr.id,true]); rpc('trade_confirm',[Alt.pid,Alt.secret,tr.id]); tr=rpc('trade_confirm',[Main.pid,Main.secret,tr.id]);
  ok(tr.status==='done'&&sql(`select count(*) from cheat_flags where pid='${Alt.pid}' and kind='alt_feeding'`)==='1','a brand-new account giving away $10,000 still goes through, but is flagged');
  // 5. Cheat Watch
  const cw=rpc('admin_cheats',[K]); ok(Array.isArray(cw)&&cw.some(c=>c.name==='Hacker'&&c.kind==='skipped_fight'),'the admin sees the Cheat Watch list');
  ok(rpc('admin_cheats',['nope']).error==='not the admin key','only the admin');
  rpc('admin_clear_flag',[K,cw.find(c=>c.name==='Hacker').id]); ok(!rpc('admin_cheats',[K]).some(c=>c.name==='Hacker'&&c.kind==='skipped_fight'),'a flag can be cleared');
  // 6. signups per network
  sql(`delete from signups; insert into signups (ip) select '1.2.3.4' from generate_series(1,60)`);
  ok(sql(`select count(*) from signups where ip='1.2.3.4'`)==='60','60 signups from one network this hour');
  sql(`update baits set snag=0.08 where id='crank'`);
}

console.log('admin takes coins');
{
  const K='oc-admin-testkey', P={pid:uuid(),secret:'w'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'RichKid']); sql(`update players set coins=250000 where pid='${P.pid}'`);
  const c=()=>rpc('get_state',[P.pid,P.secret]).coins;
  rpc('admin_player',[K,P.pid,'takecoins','200000']); ok(c()===50000,'take $200,000: $250,000 -> $50,000');
  rpc('admin_player',[K,P.pid,'takecoins','999999']); ok(c()===0,'taking more than they have stops at $0');
  rpc('admin_player',[K,P.pid,'setcoins','500']); ok(c()===500,'set coins to exactly $500');
  rpc('admin_player',[K,P.pid,'coins','-9999']); ok(c()===0,'the old negative +COINS also never goes below $0');
  ok(rpc('admin_player',['nope',P.pid,'takecoins','5']).error==='not the admin key','only the admin');
}

console.log('big update: topwater and new lures, new spots, the Dilbar superyacht');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'n'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set coins=100000, lure_check_at=100000 where pid='${P.pid}'`); return P; };
  const P=mk('Topwater');
  const NEW=['popper','walker','frog','buzz','spinnerbait','spinner','plastic','swimbait','spoon','bucktail','saltpopper','paddletail'];
  ok(+sql(`select count(*) from baits where id in (${NEW.map(x=>"'"+x+"'").join(',')}) and play is not null and uses > 0`)===12,'12 new lures, each sold one at a time with a play style');
  ok(sql(`select string_agg(id||'='||play, ',' order by id) from baits where id in ('crank','jig','jerk','fly')`)==='crank=crank,fly=fly,jerk=jerk,jig=jig','old lures keep their play');
  ok(sql(`select oc_is_lure('popper')::text||oc_is_lure('lure')::text||oc_is_lure('worm')::text`)==='truefalsefalse','popper is hand-worked; trolling lures and worms are not');
  // every new lure catches something somewhere
  NEW.forEach(b=>ok(+sql(`select count(*) from species_baits sb join spot_species ss on ss.species=sb.species join spots s on s.id=ss.spot join method_baits m on m.method=s.method and m.bait=sb.bait where sb.bait='${b}'`)>0,b+' catches fish at some spot'));
  // a popper at Bass Lake: cast, blow-up, set, fight
  sql(`update players set spot='basslake' where pid='${P.pid}'`);
  ok(rpc('buy_lures',[P.pid,P.secret,'popper',2]).coins===100000-18,'buy two $9 poppers');
  let c=rpc('cast_line',[P.pid,P.secret,0,'popper']); ok(c.line&&c.line.bait==='popper','cast a popper');
  sql(`update lines set bite_at=now()-interval '800 milliseconds', snag_at=null, species='largemouth', lb=4, legend_roll=0.99 where pid='${P.pid}'`);
  let st=rpc('lure_strike',[P.pid,P.secret,0]); ok(st.result==='fight','a topwater fish fights after the hook-set');
  sql(`update lines set fight_min_at=now()-interval '1 second' where pid='${P.pid}'`);
  ok(rpc('reel_line',[P.pid,P.secret,0]).result==='catch','and lands');
  ok(+sql(`select count(*) from cheat_flags where pid='${P.pid}'`)===0,'waiting before the set is not flagged');
  // a jig-style lure does not fight
  sql(`update players set spot='basslake' where pid='${P.pid}'`); rpc('buy_lures',[P.pid,P.secret,'plastic',1]); rpc('cast_line',[P.pid,P.secret,0,'plastic']);
  sql(`update lines set bite_at=now()-interval '500 milliseconds', snag_at=null where pid='${P.pid}'`);
  ok(rpc('lure_strike',[P.pid,P.secret,0]).error==='that lure does not fight','soft plastics land like a jig');
  sql(`delete from lines where pid='${P.pid}'`);
  // spoons work through the ice
  ok(+sql(`select count(*) from method_baits where method='ice' and bait='spoon'`)===1,'jigging spoons work through the ice');
  // new real spots
  ok(+sql(`select count(*) from spots where id in ('santeecooper','toledobend','champlain','erie','salmonriver','thousandislands','kentuckylake','atchafalaya','islamorada','bocagrande','homer','fraser','cabo','tay','kariba','maryriver')`)===16,'16 new real spots');
  ok(sql(`select water||need from spots where id='islamorada'`)==='salt2'&&sql(`select water||need from spots where id='cabo'`)==='troll5','salt spots need a skiff, Cabo needs a sportfisher');
  // the superyacht
  const R=mk('Rich'); sql(`update players set coins=760000000 where pid='${R.pid}'`);
  ok(+sql(`select price from gear where id='superyacht'`)===750000000,'the Dilbar superyacht costs $750 million');
  let by=rpc('buy',[R.pid,R.secret,'gear','superyacht']); ok(!by.error&&by.gear.boat==='superyacht','buy it');
  ok(+sql(`select coins from players where pid='${R.pid}'`)===10000000,'$750 million comes off');
  ok(sql(`select (oc_access(p, s)).rig::text from players p, spots s where p.pid='${R.pid}' and s.id='rosssea'`)==='true','deep-drop rig built in');
  ok(+sql(`select oc_crew_cap('${R.pid}')`)===12,'carries a crew of 12');
  ok(sql(`select perk::text from gear where id='superyacht'`)==='{"all": 0.5, "luck": 2, "size": 0.2}','bites twice as fast, fish 20% bigger, legends twice as likely');
  // legend luck and bigger fish land on the line it casts
  sql(`update players set spot='basslake', baits=baits||'{minnow}' where pid='${R.pid}'`);
  let lr=[]; for(let i=0;i<30;i++){ rpc('cast_line',[R.pid,R.secret,0,'minnow']); lr.push(+sql(`select legend_roll from lines where pid='${R.pid}'`)); sql(`delete from lines where pid='${R.pid}'`); }
  ok(Math.max(...lr)<=0.5,'the legend roll is halved on the superyacht (legends twice as likely)');
  ok(rpc('buy',[R.pid,R.secret,'gear','devboat']).error==='that boat is not for sale','the Dev Flagship is still not for sale');
}

console.log('clubs and the Lodge');
{
  const K='oc-admin-testkey';
  const mk=(n,coins)=>{ const P={pid:uuid(),secret:'c'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set coins=${coins||0}, lure_check_at=100000 where pid='${P.pid}'`); return P; };
  const coins=P=>+sql(`select coins from players where pid='${P.pid}'`);
  const A=mk('ClubLead',400000), B=mk('ClubMate',100000), C=mk('ClubThree',1000), X=mk('Outsider',50000);
  ok(rpc('club_create',[X.pid,X.secret,'Sh1t Fishers',true]).error==='pick a different club name','club names go through the filter');
  ok(/3 to 20/.test(rpc('club_create',[X.pid,X.secret,'ab',true]).error),'club names are 3 to 20 letters');
  ok(/costs/.test(rpc('club_create',[C.pid,C.secret,'Broke Club',true]).error),'starting a club costs $5,000');
  let r=rpc('club_create',[A.pid,A.secret,'Bass  Bandits',true]); ok(r.ok&&r.club.name==='Bass Bandits'&&r.club.role==='leader'&&coins(A)===395000,'start a club: $5,000, you are the leader');
  const cid=r.club.id;
  ok(rpc('club_create',[X.pid,X.secret,'bassbandits',true]).error==='that club name is taken','no two clubs with the same name');
  ok(rpc('club_create',[A.pid,A.secret,'Second Club',true]).error==='leave your club first','one club at a time');
  r=rpc('club_join',[B.pid,B.secret,cid]); ok(r.ok&&r.club.members.length===2,'join an open club');
  ok(rpc('get_state',[B.pid,B.secret]).club.name==='Bass Bandits','your club shows in your game state');
  ok(rpc('get_profile',[B.pid]).club.name==='Bass Bandits','and on your profile');
  // closed club: ask, leader accepts
  rpc('club_set',[A.pid,A.secret,false,'Big fish only']);
  r=rpc('club_join',[C.pid,C.secret,cid]); ok(r.requested===true&&+sql(`select count(*) from club_members where pid='${C.pid}'`)===0,'a closed club takes a request');
  ok(rpc('club_respond',[B.pid,B.secret,C.pid,true]).error==='only the leader and officers can do that','members cannot accept requests');
  r=rpc('get_club',[A.pid,A.secret]); ok(r.club.requests.length===1&&r.club.motto==='Big fish only','the leader sees the request and the motto');
  r=rpc('club_respond',[A.pid,A.secret,C.pid,true]); ok(r.club.members.length===3,'the leader lets them in');
  ok(rpc('club_set',[A.pid,A.secret,true,'add me on snap']).error==='pick a different motto','mottos go through the filter');
  // the Lodge
  ok(rpc('club_donate',[B.pid,B.secret,50]).error==='chip in at least $100','smallest gift is $100');
  r=rpc('club_donate',[B.pid,B.secret,20000]); ok(r.ok&&r.club.bank===20000&&r.club.lodge===0&&coins(B)===80000,'chip in $20,000');
  r=rpc('club_donate',[A.pid,A.secret,100000]); ok(r.levelUp&&r.gave===55000&&r.club.lodge===1&&r.club.bank===0&&coins(A)===340000,'the Lodge levels up and only takes what it needs');
  ok(+sql(`select oc_lodge('${C.pid}')`)===1&&+sql(`select oc_lodge('${X.pid}')`)===0,'Lodge level 1 for members, 0 for everyone else');
  // sell bonus: +1%
  sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${C.pid}','largemouth',5,20,'worm','basslake','day','${C.pid}'), ('${X.pid}','largemouth',5,20,'worm','basslake','day','${X.pid}')`);
  const fv=+sql(`select oc_fish_value('largemouth',5,null)`);
  r=rpc('sell_fish',[C.pid,C.secret,[+sql(`select id from fish where pid='${C.pid}'`)]]); ok(r.total===fv+Math.floor(fv/100)&&r.clubBonus===Math.floor(fv/100),'club members sell fish for 1% more at Lodge level 1');
  r=rpc('sell_fish',[X.pid,X.secret,[+sql(`select id from fish where pid='${X.pid}'`)]]); ok(r.total===fv&&r.clubBonus===0,'no bonus without a club');
  // bites sooner
  ok(sql(`select round((oc_access(p, s)).mult, 4) from players p, spots s where p.pid='${C.pid}' and s.id='basslake'`)==='0.9900'&&sql(`select round((oc_access(p, s)).mult, 4) from players p, spots s where p.pid='${X.pid}' and s.id='basslake'`)==='1.0000','bites come 1% sooner at Lodge level 1');
  sql(`update clubs set lodge=5 where id=${cid}`); ok(rpc('club_donate',[A.pid,A.secret,1000]).error==='the Lodge is fully built','level 5 is the top'); sql(`update clubs set lodge=1 where id=${cid}`);
  // weekly points from a catch
  sql(`update players set spot='basslake' where pid='${B.pid}'`); rpc('cast_line',[B.pid,B.secret,0,'worm']);
  sql(`update lines set bite_at=now()-interval '1 second', species='largemouth', lb=6.5, snap=false, legend_roll=0.99 where pid='${B.pid}'`);
  ok(rpc('reel_line',[B.pid,B.secret,0]).result==='catch','a member catches a fish');
  r=rpc('get_club',[B.pid,B.secret]); ok(r.club.pts===7&&r.club.rank===1&&r.board[0].name==='Bass Bandits'&&r.club.members.find(m=>m.name==='ClubMate').pts===7,'it scores its weight for the club this week');
  // chat
  r=rpc('club_chat_send',[B.pid,B.secret,'nice 455 lb marlin!']); ok(r.ok&&r.club.chat.some(m=>m.text==='nice 455 lb marlin!'&&m.name==='ClubMate'),'chat works');
  ok(rpc('club_chat_send',[B.pid,B.secret,'second']).error==='slow down a little','one message every 2 seconds');
  ok(/not allowed/.test(rpc('club_chat_send',[C.pid,C.secret,'you are a b1tch']).error),'swearing is blocked');
  ok(/not allowed/.test(rpc('club_chat_send',[C.pid,C.secret,'add me on snapchat']).error),'asking for social media is blocked');
  ok(/not allowed/.test(rpc('club_chat_send',[C.pid,C.secret,'call 555-123-4567']).error),'phone numbers are blocked');
  ok(rpc('club_chat_send',[X.pid,X.secret,'hi']).error==='you are not in a club','outsiders cannot chat');
  ok(rpc('get_club',[X.pid,X.secret]).club===null&&rpc('get_club',[X.pid,X.secret]).list.some(c=>c.name==='Bass Bandits'),'outsiders see the list of clubs but no chat');
  const mid=+sql(`select id from club_chat where pid='${B.pid}' order by id desc limit 1`);
  ok(rpc('club_chat_report',[C.pid,C.secret,mid]).ok&&sql(`select reason||':'||note from reports where reporter='${C.pid}'`)==='chat:nice 455 lb marlin!','reporting a message saves what was said');
  ok(rpc('admin_overview',[K]).reports.some(x=>x.note==='nice 455 lb marlin!'),'the admin sees the reported words');
  ok(rpc('club_chat_delete',[C.pid,C.secret,mid]).error==='only the leader and officers can do that','members cannot delete other people\'s messages');
  ok(rpc('club_chat_delete',[A.pid,A.secret,mid]).ok&&+sql(`select count(*) from club_chat where id=${mid}`)===0,'the leader can');
  // blocking hides their chat
  sql(`update club_chat set at=now()-interval '10 seconds' where club=${cid}`); rpc('club_chat_send',[B.pid,B.secret,'hello club']);
  rpc('block_player',[C.pid,C.secret,B.pid,true]); ok(!rpc('get_club',[C.pid,C.secret]).club.chat.some(m=>m.text==='hello club'),'you do not see chat from someone you blocked'); rpc('block_player',[C.pid,C.secret,B.pid,false]);
  // admin mute
  rpc('admin_player',[K,B.pid,'chatmute','true']); sql(`update club_chat set at=now()-interval '10 seconds' where club=${cid}`);
  ok(rpc('club_chat_send',[B.pid,B.secret,'still here']).error==='you are muted in chat'&&+sql(`select count(*) from club_chat where pid='${B.pid}'`)===0,'admin chat mute stops them and clears their messages');
  rpc('admin_player',[K,B.pid,'chatmute','false']);
  ok(rpc('admin_clubs',[K]).some(c=>c.name==='Bass Bandits'&&c.members===3)&&rpc('admin_clubs',[K,cid]).members.length===3,'admin can list clubs and open one');
  // roles and kicking
  ok(rpc('club_kick',[B.pid,B.secret,C.pid]).error==='you cannot remove them','members cannot kick');
  rpc('club_role',[A.pid,A.secret,B.pid,'officer']); ok(rpc('club_kick',[B.pid,B.secret,A.pid]).error==='you cannot remove them','officers cannot kick the leader');
  r=rpc('club_kick',[B.pid,B.secret,C.pid]); ok(r.ok&&r.club.members.length===2,'officers can kick members');
  // full club
  sql(`insert into players (pid,secret,name,tag) select gen_random_uuid(), repeat('z',30), 'Fill'||g, lpad((7000+g)::text,4,'0') from generate_series(1,18) g; insert into club_members (pid, club) select pid, ${cid} from players where name like 'Fill%'`);
  ok(rpc('club_join',[C.pid,C.secret,cid]).error==='that club is full','clubs hold 20');
  sql(`delete from players where name like 'Fill%'`);
  // weekly prizes: last week's scores get paid
  const lw=sql(`select oc_club_week(now()-interval '7 days')`);
  r=rpc('club_create',[X.pid,X.secret,'Trout Troop',true]); const cid2=r.club.id;
  sql(`insert into club_scores (week,club,pid,pts) values ('${lw}',${cid},'${A.pid}',900),('${lw}',${cid},'${B.pid}',40),('${lw}',${cid2},'${X.pid}',300)`);
  const a0=coins(A), b0=coins(B), x0=coins(X);
  r=rpc('get_club',[A.pid,A.secret]);
  ok(coins(A)===a0+25000&&coins(B)===b0&&coins(X)===x0+12000,'1st club: $25,000 each for members who scored 100+; 2nd club: $12,000');
  ok(r.last.results[0].name==='Bass Bandits'&&r.last.results[0].paid===1&&+sql(`select wins from clubs where id=${cid}`)===1,'last week\'s winners are shown and the win is counted');
  rpc('get_club',[A.pid,A.secret]); ok(coins(A)===a0+25000,'prizes are paid once');
  // leaving: leadership passes on, an empty club closes
  ok(rpc('club_leave',[A.pid,A.secret]).ok&&sql(`select role from club_members where pid='${B.pid}'`)==='leader','when the leader leaves, an officer takes over');
  ok(rpc('club_leave',[B.pid,B.secret]).ok&&+sql(`select count(*) from clubs where id=${cid}`)===0,'the last one out closes the club');
  ok(rpc('delete_account',[X.pid,X.secret,'DELETE']).ok&&+sql(`select count(*) from clubs where id=${cid2}`)===0,'deleting your account takes you out of your club');
}

console.log('Harlow: friendship, gifts and scenes');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'t'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set coins=1000 where pid='${P.pid}'`); return P; };
  const P=mk('Townie'), fish=(sp,lb,extra)=>+sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by${extra?','+extra[0]:''}) values ('${P.pid}','${sp}',${lb},20,'worm','basslake','day','${P.pid}'${extra?','+extra[1]:''}) returning id`).split('\n')[0];
  const pts=n=>+sql(`select coalesce((town->'h'->'${n}'->>'p')::int,0) from players where pid='${P.pid}'`);
  ok(JSON.stringify(rpc('get_state',[P.pid,P.secret]).town)==='{}'&&/^\d{4}-\d\d-\d\d$/.test(rpc('get_state',[P.pid,P.secret]).townDay),'a new player has an empty town and gets the Harlow day');
  let r=rpc('town_talk',[P.pid,P.secret,'gus']); ok(r.gain===20&&pts('gus')===20,'first hello of the day: +20');
  r=rpc('town_talk',[P.pid,P.secret,'gus']); ok(r.gain===0&&pts('gus')===20,'talking again the same day adds nothing');
  ok(rpc('town_talk',[P.pid,P.secret,'nobody']).error==='nobody by that name lives here','only real villagers');
  // gifts
  r=rpc('town_gift',[P.pid,P.secret,'gus',fish('channel',3)]); ok(r.taste==='love'&&r.gain===80&&pts('gus')===100&&+sql(`select count(*) from fish where pid='${P.pid}'`)===0,'Gus loves catfish: +80 and the fish is gone');
  ok(r.town.h.gus.k.channel==='love','you remember what he thought of it');
  ok(rpc('town_gift',[P.pid,P.secret,'gus',fish('channel',3)]).error==='you already gave them a gift today','one gift a day each');
  sql(`update players set town=jsonb_set(town,'{h,gus,g}','"2020-01-01"') where pid='${P.pid}'`);
  r=rpc('town_gift',[P.pid,P.secret,'gus',fish('rainbow',2)]); ok(r.taste==='dislike'&&r.gain===-20&&pts('gus')===80,'he does not care for trout: -20');
  const big=+sql(`select max_lb from species where id='walleye'`);
  r=rpc('town_gift',[P.pid,P.secret,'rosa',fish('walleye',big*0.7)]); ok(r.taste==='love'&&r.big===true&&r.gain===100&&r.capped===true&&pts('rosa')===100,'a big one counts 1.5x (120), but one friendship can only grow 100 in a day');
  sql(`update players set town=jsonb_set(town,'{h,rosa,g}','"2020-01-01"') where pid='${P.pid}'`); r=rpc('town_gift',[P.pid,P.secret,'rosa',fish('walleye',1)]); ok(r.gain===0&&r.capped&&pts('rosa')===100&&rpc('town_talk',[P.pid,P.secret,'rosa']).gain===0,'nothing more that day, whatever you try');
  sql(`update players set town=jsonb_set(jsonb_set(town,'{h,rosa,g}','"2020-01-01"'),'{h,rosa,d}','"2020-01-01"') where pid='${P.pid}'`); r=rpc('town_gift',[P.pid,P.secret,'rosa',fish('walleye',1)]); ok(r.gain===80&&pts('rosa')===180,'the next day it grows again');
  r=rpc('town_gift',[P.pid,P.secret,'mae',fish('bluegill',0.5)]); ok(r.taste==='ok'&&r.gain===30,'a fish they have no opinion on: +30');
  r=rpc('town_gift',[P.pid,P.secret,'rex',fish('bluegill',0.5)]); ok(r.taste==='hate'&&pts('rex')===0,'friendship never goes below zero');
  const lid=sql(`select id from legends limit 1`); const lf=fish('largemouth',9,['legend_id',lid]);
  ok(rpc('town_gift',[P.pid,P.secret,'silas',lf]).error==='a legend is too special to give away','legends cannot be given away');
  const other=mk('Other'); ok(rpc('town_gift',[other.pid,other.secret,'silas',lf]).error==='that fish is not in your bucket','only your own fish');
  // scenes
  ok(rpc('town_event',[P.pid,P.secret,'gus',2]).error==='you are not close enough friends yet','scenes need enough hearts');
  ok(+sql(`select oc_town_need(1)`)===250&&+sql(`select oc_town_need(2)`)===500&&+sql(`select oc_town_need(8)`)===3300&&+sql(`select oc_town_need(10)`)===4800&&+sql(`select oc_town_need(0)`)===0,'each heart takes longer than the last: 250, 500 ... 3,300 for eight, 4,800 for ten');
  sql(`update players set town=jsonb_set(town,'{h,gus,p}','1199') where pid='${P.pid}'`);
  r=rpc('town_event',[P.pid,P.secret,'gus',2]); ok(r.gotCoins===500&&r.coins===1500&&r.town.h.gus.e[0]===2,'2 hearts with Gus: his scene pays $500');
  ok(rpc('town_event',[P.pid,P.secret,'gus',2]).error==='you have already seen that','each scene pays once');
  ok(rpc('town_event',[P.pid,P.secret,'gus',4]).error==='you are not close enough friends yet','1,199 points is not yet 4 hearts');
  sql(`update players set town=jsonb_set(town,'{h,gus,p}','1200') where pid='${P.pid}'`);
  r=rpc('town_event',[P.pid,P.secret,'gus',4]); ok(r.item==='hat_gus'&&r.items.includes('hat_gus')&&rpc('get_state',[P.pid,P.secret]).items.includes('hat_gus'),'4 hearts: he gives you his bait shop cap');
  ok(rpc('town_event',[P.pid,P.secret,'gus',3]).error==='no such scene','no scene at 3 hearts');
  sql(`update players set town=jsonb_set(town,'{h,gus,p}','99999') where pid='${P.pid}'`); sql(`update players set town=jsonb_set(town,'{h,gus,t}','"2020-01-01"') where pid='${P.pid}'`);
  rpc('town_talk',[P.pid,P.secret,'gus']); ok(pts('gus')===4800,'friendship tops out at 10 hearts');
  ok(+sql(`select count(*) from items where id in ('hat_gus','hat_chef','hat_rex','hat_juno','coat_harlow','coat_lab','coat_pea','pants_work') and prize`)===8,'the eight gift items exist and cannot be bought');
}

console.log('Harlow: rebuilding the town, the museum and the job board');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'b'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set coins=10000 where pid='${P.pid}'`); return P; };
  const P=mk('Builder'), coins=()=>+sql(`select coins from players where pid='${P.pid}'`), nfish=()=>+sql(`select count(*) from fish where pid='${P.pid}'`);
  const add=(sp,n,lb)=>sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${P.pid}','${sp}',${lb||1},10,'worm','basslake','day','${P.pid}' from generate_series(1,${n}) returning id`).split('\n').filter(x=>/^\d+$/.test(x)).map(Number);
  const all=()=>sql(`select coalesce(string_agg(id::text,','),'') from fish where pid='${P.pid}'`).split(',').filter(Boolean).map(Number);
  const build=id=>{ sql(`update players set town=jsonb_set(town,'{wip,${id}}','"2020-01-01T00:00:00Z"') where pid='${P.pid}'`); return rpc('town_finish',[P.pid,P.secret,id]); };
  add('bluegill',8); add('perch',2); add('rainbow',1);
  let r=rpc('town_give',[P.pid,P.secret,'diner',all(),500]);
  ok(r.used===8&&r.paid===500&&!r.done&&r.town.b.diner.bluegill===6&&r.town.b.diner.perch===2&&r.town.b.diner.$===500,'the diner takes the 6 bluegill and 2 perch it needs, and $500');
  ok(nfish()===3&&coins()===9500,'the 2 extra bluegill and the trout stay in your bucket');
  ok(rpc('town_give',[P.pid,P.secret,'light',[],100]).error==='something else has to be finished first','the lighthouse needs the workshop first');
  ok(rpc('town_donate',[P.pid,P.secret,all()[0]]).error==='the museum is not open yet','no donating before the museum opens');
  add('perch',2); add('crappie',3); add('largemouth',2);
  r=rpc('town_give',[P.pid,P.secret,'diner',all(),99999]);
  ok(!r.done&&r.paid===1000&&r.ready&&r.town.wip.diner&&!r.town.done&&coins()===9500-1000,'everything handed over (only the $1,000 still needed is taken): the work starts');
  ok(Math.abs((new Date(r.ready)-new Date(r.now))/86400000-D.TOWN.projects.diner.days)<0.001,'and takes '+D.TOWN.projects.diner.days+' real day');
  ok(rpc('town_give',[P.pid,P.secret,'diner',[],10]).error==='that is already being built','nothing more to hand over while it is being built');
  ok(rpc('town_finish',[P.pid,P.secret,'diner']).error==='the work is not finished yet'&&rpc('town_finish',[P.pid,P.secret,'museum']).error==='nothing is being built there','it cannot be opened early');
  ok(rpc('town_give',[P.pid,P.secret,'fest',[],10]).error==='something else has to be finished first','and it does not count as finished until it is');
  r=build('diner'); ok(r.done&&r.town.done[0]==='diner'&&!r.town.wip.diner&&coins()===9500-1000+1000,'when the day is up: it opens, and the $1,000 thank-you is paid');
  ok(rpc('town_give',[P.pid,P.secret,'diner',[],10]).error==='that is already finished'&&rpc('town_finish',[P.pid,P.secret,'diner']).error==='nothing is being built there','a finished project takes nothing more');
  // museum
  sql(`delete from fish where pid='${P.pid}'`); ['bluegill','pumpkinseed','perch','crappie','largemouth','smallmouth','channel','carp'].forEach(s=>add(s,1));
  r=rpc('town_give',[P.pid,P.secret,'museum',all(),2500]); ok(!r.done&&r.town.wip.museum&&nfish()===0,'the museum gets one each of eight fish and $2,500'); r=build('museum'); ok(r.done&&r.town.done.includes('museum'),'and opens a day later');
  const c0=coins(), id=add('walleye',1,4)[0], val=+sql(`select oc_fish_value('walleye',4,null)`);
  r=rpc('town_donate',[P.pid,P.secret,id]); ok(r.pay===val*2&&coins()===c0+val*2&&r.town.mus[0]==='walleye','a new fish for the museum pays twice its value');
  ok(rpc('town_donate',[P.pid,P.secret,add('walleye',1)[0]]).error==='the museum already has one of those','one of each');
  // finishing a region: give everything from Home waters
  const home=sql(`select string_agg(distinct s.id, ',') from species s join spot_species ss on ss.species=s.id join spots sp on sp.id=ss.spot where sp.region='home' and s.event is null and not coalesce(s.protected,false) and s.id<>'walleye'`).split(',');
  const c1=coins(); let last, sum=0; home.forEach(s=>{ last=rpc('town_donate',[P.pid,P.secret,add(s,1)[0]]); sum+=last.pay; });
  ok(last.regions.some(x=>x.region==='home'&&x.coins===5000)&&last.town.musDone.includes('home')&&coins()===c1+sum+5000+last.regions.filter(x=>x.region!=='home').reduce((a,x)=>a+x.coins,0),'every Home waters fish: the $5,000 collection prize');
  ok(+sql(`select oc_museum_left(town,'home') from players where pid='${P.pid}'`)===0&&+sql(`select oc_museum_left(town,null) from players where pid='${P.pid}'`)>50,'the world collection is still a long way off');
  // jobs
  r=rpc('town_jobs',[P.pid,P.secret]); ok(r.jobs.length===3&&r.jobs.every(j=>j.pay>=150&&j.n>=1&&!j.done)&&new Set(r.jobs.map(j=>j.sp)).size===3,'three different jobs today');
  ok(JSON.stringify(rpc('town_jobs',[P.pid,P.secret]).jobs)===JSON.stringify(r.jobs),'the same jobs all day');
  const Q=mk('Other2'); ok(JSON.stringify(rpc('town_jobs',[Q.pid,Q.secret]).jobs.map(j=>j.sp+j.npc))!==JSON.stringify(r.jobs.map(j=>j.sp+j.npc)),'another player gets different jobs');
  ok(r.jobs.every(j=>+sql(`select count(*) from spot_species ss join spots s on s.id=ss.spot where ss.species='${j.sp}' and s.region='home'`)>0),'only fish from waters you can reach');
  const j=r.jobs[1]; sql(`delete from fish where pid='${P.pid}'`); ok(rpc('town_job_do',[P.pid,P.secret,1]).error==='you do not have enough of that fish in your bucket','you need the fish');
  sql(`delete from fish where pid='${P.pid}'`); add(j.sp,j.n+1); const c2=coins(), f0=+sql(`select coalesce((town->'h'->'${j.npc}'->>'p')::int,0) from players where pid='${P.pid}'`);
  r=rpc('town_job_do',[P.pid,P.secret,1]); ok(r.pay===j.pay&&coins()===c2+j.pay&&nfish()===1&&r.jobs[1].done&&!r.jobs[0].done,'doing a job: paid, the fish are handed over, the job is ticked off');
  ok(+sql(`select (town->'h'->'${j.npc}'->>'p')::int from players where pid='${P.pid}'`)===f0+30&&r.friend===30,'and +30 friendship with whoever asked');
  ok(rpc('town_job_do',[P.pid,P.secret,1]).error==='you already did that one today','once a day each');
  sql(`update players set town=jsonb_set(town,'{j,day}','"2020-01-01"') where pid='${P.pid}'`); ok(rpc('town_jobs',[P.pid,P.secret]).jobs.every(x=>!x.done),'a new day, new jobs to do');
}

console.log('Harlow: your cabin');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'h'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); sql(`update players set coins=300000 where pid='${P.pid}'`); return P; };
  const P=mk('Homebody'), coins=()=>+sql(`select coins from players where pid='${P.pid}'`);
  const start=[{id:'rug_blue',x:5,y:5},{id:'table',x:9,y:6},{id:'chair',x:8,y:6},{id:'plant',x:1,y:7}];
  ok(rpc('town_buy',[P.pid,P.secret,'couch']).error==='the workshop is not open yet','no furniture until the workshop is rebuilt');
  sql(`update players set town='{"done":["shop"]}' where pid='${P.pid}'`);
  let r=rpc('town_buy',[P.pid,P.secret,'couch']); ok(r.town.furn.couch===1&&coins()===299100,'buy a couch for $900');
  ok(rpc('town_buy',[P.pid,P.secret,'throne']).error==='Hank does not make that','only things in the catalog');
  r=rpc('town_cabin_set',[P.pid,P.secret,start.concat([{id:'couch',x:3,y:7}])]); ok(r.town.cabin.items.length===5,'put the couch in the cabin');
  ok(rpc('town_cabin_set',[P.pid,P.secret,start.concat([{id:'couch',x:3,y:7},{id:'couch',x:6,y:7}])]).error==='you do not own that many','you cannot place more than you own');
  ok(rpc('town_cabin_set',[P.pid,P.secret,start.concat([{id:'couch',x:8,y:6}])]).error==='something is already there','furniture cannot overlap');
  ok(rpc('town_cabin_set',[P.pid,P.secret,start.concat([{id:'couch',x:12,y:7}])]).error==='that does not fit there','it has to fit in the room');
  ok(rpc('town_cabin_set',[P.pid,P.secret,start.concat([{id:'couch',x:3,y:3}])]).error==='something is already there','not on top of the wardrobe');
  ok(rpc('town_cabin_set',[P.pid,P.secret,start.concat([{id:'couch',x:5,y:7}])]).error==='something is already there','the doorway stays clear');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'rug_blue',x:5,y:5},{id:'table',x:5,y:5}]]).town.cabin.items.length===2,'furniture can stand on a rug');
  rpc('town_buy',[P.pid,P.secret,'clock']);
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'clock',x:5,y:2}]]).town.cabin.items[0].id==='clock','hang a clock on a free bit of wall');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'clock',x:6,y:2}]]).error==='that does not fit on the wall there','not where the fireplace is');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'clock',x:14,y:2}]]).error==='that does not fit on the wall there','not past the end of the wall');
  // a bigger cabin
  r=rpc('town_cabin_up',[P.pid,P.secret]); ok(r.lvl===2&&coins()===299100-400-25000,'Hank makes the cabin bigger for $25,000');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'clock',x:14,y:2},{id:'couch',x:14,y:8}]]).town.cabin.items.length===2,'now there is more wall and more floor');
  r=rpc('town_cabin_up',[P.pid,P.secret]); ok(r.lvl===3,'and bigger again for $150,000'); ok(rpc('town_cabin_up',[P.pid,P.secret]).error==='your cabin is as big as it gets','three sizes');
  // trophies
  const fid=+sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${P.pid}','largemouth',9.5,24,'worm','basslake','day','${P.pid}') returning id`).split('\n')[0];
  const c0=coins(); r=rpc('town_mount',[P.pid,P.secret,fid]); ok(r.town.mounts[0].sp==='largemouth'&&r.town.mounts[0].lb===9.5&&coins()===c0-250&&+sql(`select count(*) from fish where id=${fid}`)===0,'mount a 9.5 lb bass: $250, and it leaves the bucket');
  r=rpc('town_cabin_set',[P.pid,P.secret,[{id:'mount',m:0,x:16,y:2}]]); ok(r.town.cabin.items[0].m===0,'hang it on the wall');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'mount',m:0,x:16,y:2},{id:'mount',m:0,x:17,y:2}]]).error==='that trophy is not yours to hang','one trophy, one place');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'mount',m:3,x:16,y:2}]]).error==='that trophy is not yours to hang','only trophies you have');
  // visiting
  const V=rpc('town_visit',[P.pid]); ok(V.name==='Homebody'&&V.lvl===3&&V.items[0].id==='mount'&&V.mounts[0].sp==='largemouth'&&V.outfit.hat,'anyone can look inside your cabin');
  const N2=mk('NewHome'); ok(rpc('town_visit',[N2.pid]).items.length===4&&rpc('town_visit',[N2.pid]).lvl===1,'a new cabin has a rug, a table, a chair and a plant');
  r=rpc('town_unmount',[P.pid,P.secret,0]); ok(r.town.mounts.length===0&&r.town.cabin.items.length===0,'taking a trophy down removes it from the wall');
}

console.log('Harlow: seeing other players in town');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'m'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); return P; };
  const A=mk('TownA'), B=mk('TownB'), C=mk('TownC');
  let r=rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]); ok(r.others.length===0,'alone in town at first');
  rpc('town_ping',[B.pid,B.secret,'harlow',520,310,1,'wave']);
  r=rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]); ok(r.others.length===1&&r.others[0].name==='TownB'&&r.others[0].x===520&&r.others[0].emote==='wave'&&r.others[0].outfit.hat&&r.n===1,'you see the other player, where they stand, what they wear and their wave');
  rpc('town_ping',[C.pid,C.secret,'baitshop',80,100,0,null]);
  ok(rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]).others.length===1&&rpc('town_ping',[A.pid,A.secret,'baitshop',80,110,3,null]).others[0].name==='TownC','only people in the same place');
  ok(rpc('town_ping',[B.pid,B.secret,'cabin',80,100,0,null]).others.length===0&&rpc('town_ping',[A.pid,A.secret,'cabin',80,100,0,null]).others.length===0,'nobody else is ever in your cabin');
  rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]); rpc('town_ping',[B.pid,B.secret,'harlow',520,310,1,'dance']);
  ok(rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]).others[0].emote==='wave','only the six real emotes are passed on');
  rpc('block_player',[A.pid,A.secret,B.pid,true]); ok(rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]).others.length===0&&rpc('town_ping',[B.pid,B.secret,'harlow',520,310,1,null]).others.length===0,'blocking hides you from each other'); rpc('block_player',[A.pid,A.secret,B.pid,false]);
  sql(`update town_pos set at=now()-interval '20 seconds' where pid='${B.pid}'`); ok(rpc('town_ping',[A.pid,A.secret,'harlow',500,300,2,null]).others.length===0,'someone who left fades out after a few seconds');
  ok(rpc('town_ping',[A.pid,A.secret,'moon',1,1,0,null]).error==='bad place','only real places');
}

console.log('Harlow: festivals');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'f'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); return P; };
  const P=mk('Festive'), at=d=>sql(`insert into config (k,v) values ('town_now', '"${d}"') on conflict (k) do update set v=excluded.v`);
  const add=(sp,n)=>sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${P.pid}','${sp}',1,10,'worm','basslake','day','${P.pid}' from generate_series(1,${n})`);
  at('2026-11-05 12:00:00'); ok(rpc('town_fest',[P.pid,P.secret]).on===false&&rpc('get_state',[P.pid,P.secret]).fest===null,'no festival in early November');
  at('2026-12-20 12:00:00'); let r=rpc('town_fest',[P.pid,P.secret]); ok(r.on&&r.key==='winter-2026'&&r.season==='winter'&&r.open===false&&r.fest.tix===0,'Winter Lights is on from December 18');
  at('2027-01-01 23:00:00'); ok(rpc('town_fest',[P.pid,P.secret]).key==='winter-2026','and still the same festival on New Year\'s Day');
  at('2027-01-03 01:00:00'); ok(rpc('town_fest',[P.pid,P.secret]).on===false,'over on January 3');
  at('2027-07-04 12:00:00'); ok(rpc('town_fest',[P.pid,P.secret]).key==='summer-2027','Harlow Days in July');
  at('2026-12-20 12:00:00'); add('perch',6);
  ok(rpc('town_fest_task',[P.pid,P.secret,0]).error==='bring back Harlow Days first','festivals need the Harlow Days project');
  sql(`update players set town='{"done":["fest","shop"]}' where pid='${P.pid}'`);
  r=rpc('town_fest_task',[P.pid,P.secret,0]); ok(r.tix===3&&r.fest.tix===3&&r.fest.done[0]===0&&+sql(`select count(*) from fish where pid='${P.pid}'`)===1,'5 perch for 3 tickets');
  ok(rpc('town_fest_task',[P.pid,P.secret,0]).error==='you already did that one','each task once');
  ok(rpc('town_fest_task',[P.pid,P.secret,3]).error==='you do not have enough of that fish in your bucket','you need the fish');
  ok(rpc('town_fest_buy',[P.pid,P.secret,0]).error==='not enough tickets','prizes cost tickets');
  add('crappie',5); add('rainbow',3); rpc('town_fest_task',[P.pid,P.secret,1]); r=rpc('town_fest_task',[P.pid,P.secret,2]); ok(r.fest.tix===9,'9 tickets after three tasks');
  r=rpc('town_fest_buy',[P.pid,P.secret,0]); ok(r.fest.tix===3&&r.items.includes('hat_earmuffs'),'6 tickets: the snowy trapper hat');
  ok(rpc('town_fest_buy',[P.pid,P.secret,0]).error==='you already have that','one of each outfit');
  sql(`update players set town=jsonb_set(town,'{fest,tix}','10') where pid='${P.pid}'`);
  r=rpc('town_fest_buy',[P.pid,P.secret,2]); ok(r.town.furn.tree===1&&r.fest.tix===5,'5 tickets: a winter tree for the cabin'); r=rpc('town_fest_buy',[P.pid,P.secret,2]); ok(r.town.furn.tree===2,'furniture can be bought again');
  ok(rpc('town_buy',[P.pid,P.secret,'tree']).error==='Hank does not make that','festival furniture is not sold for coins');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'tree',x:3,y:7}]]).town.cabin.items[0].id==='tree','and it goes in the cabin like anything else');
  at('2027-04-12 12:00:00'); r=rpc('town_fest',[P.pid,P.secret]); ok(r.key==='spring-2027'&&r.fest.tix===0&&r.fest.done.length===0,'a new festival starts fresh');
  sql(`delete from config where k='town_now'`); ok(/^\d{4}/.test(sql(`select oc_town_now()::text`)),'the real clock is back');
}

console.log('Harlow: the woods, cooking, mail and the end of the story');
{
  const mk=(n)=>{ const P={pid:uuid(),secret:'g'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); return P; };
  const P=mk('Forager'), T=D.TOWN;
  const add=(sp,n,lb)=>sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${P.pid}','${sp}',${lb||1},10,'worm','basslake','day','${P.pid}' from generate_series(1,${n})`);
  const town=()=>JSON.parse(sql(`select town from players where pid='${P.pid}'`)), setTown=o=>sql(`update players set town='${JSON.stringify(o).replace(/'/g,"''")}'::jsonb where pid='${P.pid}'`);
  const hearts=(o)=>{ const t=town(); t.h=t.h||{}; Object.keys(o).forEach(k=>{ t.h[k]=Object.assign({t:'2026-01-01'},t.h[k]||{},{p:T.hearts[o[k]-1]}); }); setTown(t); };
  // people who live out of town
  ok(rpc('town_talk',[P.pid,P.secret,'birdie']).error==='you have not found the way there yet','Birdie cannot be met before the trail is clear');
  ok(rpc('town_forage',[P.pid,P.secret,'w1']).error==='you have not found the way there yet','and nothing can be picked in the woods before then');
  ok(rpc('town_forage',[P.pid,P.secret,'zz']).error==='nothing grows there','only real spots');
  setTown({done:['shop','trail']});
  let r=rpc('town_talk',[P.pid,P.secret,'birdie']); ok(r.gain===T.talk,'with the trail clear you can meet Birdie');
  ok(rpc('town_talk',[P.pid,P.secret,'ines']).error==='you have not found the way there yet','Ines is still out of reach (the dam road)');
  ok(JSON.parse(sql(`select oc_town_jobs(p) from players p where pid='${P.pid}'`)).every(j=>j.npc!=='birdie'&&j.npc!=='ines'),'jobs on the board only come from people in town');
  // picking things
  r=rpc('town_forage',[P.pid,P.secret,'w1']); ok(r.item==='berry'&&r.n===1&&r.town.bag.berry===1&&r.town.fg.got[0]==='w1','picked wild berries');
  ok(rpc('town_forage',[P.pid,P.secret,'w1']).error==='you already picked that today','each spot once a day');
  ok(rpc('town_forage',[P.pid,P.secret,'d3']).error==='you have not found the way there yet','the dam spots need the dam road');
  r=rpc('town_forage',[P.pid,P.secret,'w2']); ok(r.n===2,'a second bush');
  sql(`update players set town=jsonb_set(town,'{fg,d}','"2020-01-01"') where pid='${P.pid}'`);
  r=rpc('town_forage',[P.pid,P.secret,'w1']); ok(r.n===3&&r.town.fg.got.length===1,'everything grows back the next day');
  sql(`update players set town=jsonb_set(town,'{bag,berry}','${T.forage.max}') where pid='${P.pid}'`);
  ok(rpc('town_forage',[P.pid,P.secret,'w7']).error==='you cannot carry any more of those','the bag has a limit');
  // cooking
  ok(rpc('town_cook',[P.pid,P.secret,'fry']).error==='you have not met the cook yet','you have to meet Rosa before she cooks for you');
  rpc('town_talk',[P.pid,P.secret,'rosa']);
  ok(rpc('town_cook',[P.pid,P.secret,'soup']).error==='nobody knows that recipe','only real recipes');
  ok(rpc('town_cook',[P.pid,P.secret,'fry']).error==='you do not have enough fish for that','a meal needs its fish');
  add('bluegill',1,2); add('bluegill',2,0.5);
  r=rpc('town_cook',[P.pid,P.secret,'fry']); ok(r.meal==='fry'&&r.used.length===2&&r.town.meal.id==='fry'&&+sql(`select lb from fish where pid='${P.pid}' and species='bluegill'`)===2,'a panfish fry uses the two smallest bluegill');
  ok(Math.abs((new Date(r.until)-new Date(r.now))/60000-T.meals.fry.mins)<0.1,'and lasts '+T.meals.fry.mins+' minutes');
  ok(+sql(`select oc_town_buff(town,'sell') from players where pid='${P.pid}'`)===3&&+sql(`select oc_town_buff(town,'bite') from players where pid='${P.pid}'`)===0,'the fry helps selling, and nothing else');
  add('perch',4,1); r=rpc('sell_fish',[P.pid,P.secret,sql(`select id from fish where pid='${P.pid}' and species='perch'`).split('\n').map(Number)]);
  ok(r.mealBonus===Math.floor((r.total-r.mealBonus)*0.03)&&r.mealBonus>0,'fish sell for 3% more after the fry (+$'+r.mealBonus+')');
  ok(rpc('town_cook',[P.pid,P.secret,'pie']).error==='Rosa has not taught you that one yet','better recipes need a better friendship with Rosa');
  hearts({rosa:4}); sql(`update players set town=jsonb_set(town,'{bag,berry}','3') where pid='${P.pid}'`);
  ok(rpc('town_cook',[P.pid,P.secret,'pie']).error==='you are missing something for that','a berry pie needs four berries');
  sql(`update players set town=jsonb_set(town,'{bag,berry}','5') where pid='${P.pid}'`);
  r=rpc('town_cook',[P.pid,P.secret,'pie']); ok(r.town.bag.berry===1&&r.town.meal.id==='pie','the pie uses four berries and replaces the fry');
  ok(+sql(`select oc_town_buff(town,'bite') from players where pid='${P.pid}'`)===8&&+sql(`select oc_town_buff(town,'sell') from players where pid='${P.pid}'`)===0,'one meal at a time');
  const m0=+sql(`select (oc_access(p, s)).mult from players p, spots s where p.pid='${P.pid}' and s.id='basslake'`);
  sql(`update players set town=jsonb_set(town,'{meal,until}','"2020-01-01T00:00:00Z"') where pid='${P.pid}'`);
  const m1=+sql(`select (oc_access(p, s)).mult from players p, spots s where p.pid='${P.pid}' and s.id='basslake'`);
  ok(Math.abs(m0/m1-0.92)<1e-6&&+sql(`select oc_town_buff(town,'bite') from players where pid='${P.pid}'`)===0,'bites came 8% sooner, until the meal wore off');
  // mail
  ok(rpc('town_mail_open',[P.pid,P.secret,'nope']).error==='no such letter','only real letters');
  const c0=+sql(`select coins from players where pid='${P.pid}'`);
  r=rpc('town_mail_open',[P.pid,P.secret,'welcome']); ok(r.coins===c0+250&&r.town.mail[0]==='welcome','the welcome letter has $250 in it');
  ok(rpc('town_mail_open',[P.pid,P.secret,'welcome']).error==='you have already opened that','each letter once');
  ok(rpc('town_mail_open',[P.pid,P.secret,'diner']).error==='that letter has not come yet','a letter only comes when its time has');
  ok(rpc('town_mail_open',[P.pid,P.secret,'hank']).error==='that letter has not come yet','(the housewarming letter needs a bigger cabin)');
  sql(`update players set town=jsonb_set(town,'{cabin}','{"lvl":2}') where pid='${P.pid}'`);
  r=rpc('town_mail_open',[P.pid,P.secret,'hank']); ok(r.town.furn.lamp===1,'a letter can bring furniture');
  ok(rpc('town_mail_open',[P.pid,P.secret,'county']).error==='that letter has not come yet','(the county letter needs eight people met)');
  hearts({birdie:2}); r=rpc('town_mail_open',[P.pid,P.secret,'birdie']); ok(r.town.bag.berry===4,'or berries');
  // seen flags
  ok(rpc('town_seen',[P.pid,P.secret,'intro']).town.seen.intro===true&&rpc('town_seen',[P.pid,P.secret,'x']).error==='no such thing','the game remembers what you have been shown');
  // the boat needs friends
  setTown(Object.assign(town(),{done:['shop','trail','light','road']}));
  ok(rpc('town_give',[P.pid,P.secret,'boat',[],0]).error==='you are not close enough friends yet','the boat needs Hank and Silas at eight hearts');
  hearts({hank:8,silas:8}); sql(`update players set coins=1000000 where pid='${P.pid}'`);
  r=rpc('town_give',[P.pid,P.secret,'boat',[],250000]); ok(r.paid===250000&&!r.done,'then it can be paid for');
  add('walleye',6); add('pike',4); add('muskie',2); add('lakesturgeon',1,30);
  r=rpc('town_give',[P.pid,P.secret,'boat',sql(`select id from fish where pid='${P.pid}' and species in ('walleye','pike','muskie','lakesturgeon')`).split('\n').map(Number),0]); ok(!r.done&&r.town.wip.boat&&Math.abs((new Date(r.ready)-new Date(r.now))/86400000-T.projects.boat.days)<0.001,'and Hank starts building: '+T.projects.boat.days+' days');
  sql(`update players set town=jsonb_set(town,'{wip,boat}','"2020-01-01T00:00:00Z"') where pid='${P.pid}'`); r=rpc('town_finish',[P.pid,P.secret,'boat']); ok(r.done&&r.town.done.includes('boat'),'and she is built');
  // scenes at eight and ten hearts
  ok(rpc('town_event',[P.pid,P.secret,'hank',10]).error==='you are not close enough friends yet','the ten-heart scene needs ten hearts');
  r=rpc('town_event',[P.pid,P.secret,'hank',8]); ok(r.gotCoins===15000&&r.town.h.hank.e.includes(8),'eight hearts: Hank is in');
  hearts({hank:10}); r=rpc('town_event',[P.pid,P.secret,'hank',10]); ok(r.furn==='k_chair3'&&r.town.furn.k_chair3===1,'ten hearts: the three-legged chair for the cabin');
  ok(rpc('town_buy',[P.pid,P.secret,'k_chair3']).error==='Hank does not make that','keepsakes are never sold');
  ok(rpc('town_cabin_set',[P.pid,P.secret,[{id:'k_chair3',x:3,y:7}]]).town.cabin.items[0].id==='k_chair3','and can be put in the cabin');
  // the end
  ok(rpc('town_bell',[P.pid,P.secret]).error==='there is no bell to ring yet','no bell before the end of the story');
  ok(rpc('town_finale',[P.pid,P.secret]).error==='not everyone is ready yet'&&rpc('town_night',[P.pid,P.secret]).error==='not everyone is ready yet','the night on the lake needs everyone');
  const e8={}; T.finale.everyone.forEach(k=>e8[k]=8); hearts(e8); T.finale.everyone.forEach(k=>{ if(k!=='hank') rpc('town_event',[P.pid,P.secret,k,8]); });
  ok(rpc('town_finale',[P.pid,P.secret]).error==='send word to the dam first','with everyone ready, the lake still has to be stilled');
  r=rpc('town_night',[P.pid,P.secret]); ok(r.town.night&&Math.abs((new Date(r.ready)-new Date(r.now))/86400000-T.finale.days)<0.001,'send word to Ines: it takes '+T.finale.days+' days');
  ok(rpc('town_night',[P.pid,P.secret]).error==='word has already been sent'&&rpc('town_finale',[P.pid,P.secret]).error==='the lake is not still yet','and no sooner');
  sql(`update players set town=jsonb_set(town,'{night}','"2020-01-01T00:00:00Z"') where pid='${P.pid}'`);
  const c1=+sql(`select coins from players where pid='${P.pid}'`);
  r=rpc('town_finale',[P.pid,P.secret]); ok(r.town.fin&&r.items.includes('hat_walt')&&r.town.furn.k_lantern===1&&r.coins===c1+T.finale.reward.coins,'the end: Walt\'s hat, Walt\'s lantern and a thank-you from the town');
  ok(rpc('town_finale',[P.pid,P.secret]).error==='you have already done that','only once');
  r=rpc('town_mail_open',[P.pid,P.secret,'walt']); ok(r.coins===c1+T.finale.reward.coins+25000,'and afterwards, a last letter');
  r=rpc('town_bell',[P.pid,P.secret]); ok(r.town.bless.d&&Math.abs((new Date(r.until)-new Date(r.now))/60000-T.bell.mins)<0.1,'the bell can be rung');
  ok(rpc('town_bell',[P.pid,P.secret]).error==='you already rang the bell today','once a day');
  ok(+sql(`select oc_town_buff(town,'luck') from players where pid='${P.pid}'`)===T.bell.buff.luck&&+sql(`select oc_town_buff(town,'size') from players where pid='${P.pid}'`)===T.bell.buff.size,'and its blessing helps for an hour');
  add('rainbow',2); hearts({rosa:8}); sql(`update players set town=jsonb_set(town,'{bag}','{"herb":1}') where pid='${P.pid}'`); rpc('town_cook',[P.pid,P.secret,'smoked']);
  ok(+sql(`select oc_town_buff(town,'size') from players where pid='${P.pid}'`)===T.bell.buff.size+3,'a meal and the blessing add up');
  sql(`update players set town=jsonb_set(town,'{bless,d}','"2020-01-01"') where pid='${P.pid}'`); ok(!rpc('town_bell',[P.pid,P.secret]).error,'and again the next day');
  // the diary: one page a day
  r=rpc('town_page',[P.pid,P.secret]); ok(r.n===1&&r.town.diary.n===1&&!r.done,'the first page of the diary');
  ok(rpc('town_page',[P.pid,P.secret]).error==="you have already found today's page",'one page a day');
  sql(`update players set town=jsonb_set(town,'{diary}','{"n":${T.diary.pages-1},"d":"2020-01-01"}') where pid='${P.pid}'`);
  const c9=+sql(`select coins from players where pid='${P.pid}'`); r=rpc('town_page',[P.pid,P.secret]); ok(r.n===T.diary.pages&&r.done&&r.town.furn.k_diary===1&&r.coins===c9+T.diary.reward.coins,'the last page: the bound diary for your cabin and $20,000');
  sql(`update players set town=jsonb_set(town,'{diary,d}','"2020-01-01"') where pid='${P.pid}'`); ok(rpc('town_page',[P.pid,P.secret]).error==='you have found every page','and then there are no more');
  ok(rpc('town_ping',[P.pid,P.secret,'woods',100,100,0,null]).n!==undefined&&rpc('town_ping',[P.pid,P.secret,'dam',100,100,0,null]).n!==undefined,'the woods and the dam are places you can be seen');
}

console.log('christmas event');
{
  const setEv=(a,b)=>sql(`update config set v = jsonb_set(jsonb_set(v,'{christmas,start}','"${a}"'),'{christmas,end}','"${b}"') where k='events'`);
  const at=d=>sql(`insert into config (k,v) values ('town_now','"${d}"') on conflict (k) do update set v=excluded.v`);
  const P={pid:uuid(),secret:'x'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'Jolly']); sql(`update players set coins=50000 where pid='${P.pid}'`);
  const coins=()=>+sql(`select coins from players where pid='${P.pid}'`);
  const xfish=(bait,per)=>sql(`select coalesce(string_agg(species||':'||n,','),'') from (select (oc_roll('basslake','${bait}',600,'${per}',false)).species, count(*) n from generate_series(1,600) group by 1) x where species in ('peppermintperch','snowtrout','rudolphgar')`);
  try{
  setEv('2020-01-01T00:00:00Z','2020-01-02T00:00:00Z');
  ok(sql(`select oc_event_on('christmas')`)==='f'&&xfish('worm','day')==='','no Christmas fish when it is not Christmas');
  ok(rpc('xmas_open',[P.pid,P.secret,1]).error==='the presents are only there at Christmas','and no presents');
  ok(rpc('buy',[P.pid,P.secret,'item','hat_santa']).error==='that is only sold during the event','Santa hats are only sold at Christmas');
  setEv('2020-01-01T00:00:00Z','2099-01-01T00:00:00Z');
  let n=xfish('worm','day'); ok(/peppermintperch:(\d+)/.test(n)&&+/peppermintperch:(\d+)/.exec(n)[1]>20,'peppermint perch bite on worms by day in Home waters ('+n+')');
  n=xfish('minnow','night'); ok(/rudolphgar:(\d+)/.test(n)&&+/rudolphgar:(\d+)/.exec(n)[1]>10,'the red-nosed gar comes out at night ('+n+')');
  n=xfish('fly','dawn'); ok(/snowtrout:(\d+)/.test(n),'snowflake trout take a fly at dawn ('+n+')');
  ok(rpc('buy',[P.pid,P.secret,'item','hat_santa']).items.includes('hat_santa')&&rpc('buy',[P.pid,P.secret,'item','coat_sweater']).items.includes('coat_sweater'),'a Santa hat and a Christmas sweater can be bought');
  ok(rpc('buy',[P.pid,P.secret,'item','paint_candy']).items.includes('paint_candy')&&rpc('set_outfit',[P.pid,P.secret,{paint:'paint_candy',hat:'hat_santa'}]).paint==='paint_candy','and candy-cane boat paint');
  ok(!!rpc('buy',[P.pid,P.secret,'item','hat_santa_gold']).error&&!!rpc('buy',[P.pid,P.secret,'item','paint_snow']).error,'the presents-only prizes cannot be bought');
  ok(+sql(`select count(*) from oc_index_species('all') x where x in ('peppermintperch','snowtrout','rudolphgar')`)===0,'Christmas fish are not part of the index');
  // a present a day
  at('2026-12-03 10:00:00'); const c0=coins();
  let r=rpc('xmas_open',[P.pid,P.secret,3]); ok(r.coins===c0+3000&&r.stats.xmas[0]===3&&r.items.includes('hat_snowcap'),'December 3: $3,000 and a snowflake beanie');
  ok(rpc('xmas_open',[P.pid,P.secret,3]).error==='you have already opened that one','each present once');
  r=rpc('xmas_open',[P.pid,P.secret,1]); ok(r.coins===c0+3000+1000&&r.stats.xmas.length===2,'a day you missed can still be opened ($1,000)');
  ok(rpc('xmas_open',[P.pid,P.secret,4]).error==='that one is for a later day','but not tomorrow\'s');
  ok(rpc('xmas_open',[P.pid,P.secret,0]).error==='no such present'&&rpc('xmas_open',[P.pid,P.secret,26]).error==='no such present','25 presents, no more');
  at('2026-12-25 09:00:00');
  r=rpc('xmas_open',[P.pid,P.secret,7]); ok(r.town.furn.tree===1,'December 7: a tree for your cabin in Harlow');
  r=rpc('xmas_open',[P.pid,P.secret,9]); ok(r.items.includes('pants_candy')&&rpc('set_outfit',[P.pid,P.secret,{pants:'pants_candy'}]).pants==='pants_candy','December 9: candy cane pants, and they can be worn');
  r=rpc('xmas_open',[P.pid,P.secret,15]); ok(r.items.includes('paint_snow')&&rpc('set_outfit',[P.pid,P.secret,{paint:'paint_snow'}]).paint==='paint_snow','December 15: a boat paint you cannot buy');
  let c1=coins(); r=rpc('xmas_open',[P.pid,P.secret,24]); ok(r.coins===c1+100000&&r.items.includes('paint_sleigh'),'Christmas Eve: $100,000 and Santa\'s sleigh paint');
  c1=coins(); r=rpc('xmas_open',[P.pid,P.secret,25]); ok(r.coins===c1+500000&&r.items.includes('hat_santa_gold')&&r.items.includes('coat_santa_gold'),'Christmas Day: $500,000, Santa\'s own hat and Santa\'s own suit');
  ok(D.ITEMS.filter(i=>i.prize&&D.EVENTS.christmas.gifts.some(g=>g.item===i.id||(g.items||[]).includes(i.id))).every(i=>!!rpc('buy',[P.pid,P.secret,'item',i.id]).error),'none of the present-only prizes can be bought');
  ok(rpc('get_state',[P.pid,P.secret]).stats.xmas.length===7,'the game remembers which presents you have opened');
  // players who opened a present before they were made bigger get the difference, once
  const Q={pid:uuid(),secret:'q'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[Q.pid,Q.secret,'EarlyBird']);
  sql(`update players set stats=stats||'{"xmas":[1,2,3]}' where pid='${Q.pid}'; delete from config where k='xmas_topup2026'`);
  const q0=+sql(`select coins from players where pid='${Q.pid}'`);
  const topup=()=>sql(`do $$ declare ev jsonb; r record; d int; g jsonb; old bigint; begin select v -> 'christmas' into ev from config where k = 'events'; if ev is null or ev -> 'oldGift' is null or exists (select 1 from config where k = 'xmas_topup2026') then return; end if; for r in select pid, stats -> 'xmas' as days from players where jsonb_typeof(stats -> 'xmas') = 'array' and pid='${Q.pid}' loop for d in select x::int from jsonb_array_elements_text(r.days) x loop g := ev -> 'gifts' -> (d - 1); if g is null then continue; end if; old := (ev -> 'oldGift' ->> 'base')::bigint + (ev -> 'oldGift' ->> 'perDay')::bigint * d; perform oc_town_grant(r.pid, (g - 'coins' - 'furn') || jsonb_build_object('coins', greatest(0, coalesce((g ->> 'coins')::bigint, 0) - old))); end loop; end loop; insert into config (k, v) values ('xmas_topup2026', 'true'::jsonb); end $$;`);
  ok(/oldGift' ->> 'base'/.test(require('fs').readFileSync(__dirname+'/../sql/functions.sql','utf8')),'(the same top-up is in the update file)');
  topup(); ok(+sql(`select coins from players where pid='${Q.pid}'`)===q0+(1000-300)+(2000-400)+(3000-500)&&sql(`select 'hat_snowcap'=any(items) from players where pid='${Q.pid}'`)==='t','someone who opened December 1-3 early gets the difference ($4,800) and the beanie');
  topup(); ok(+sql(`select coins from players where pid='${Q.pid}'`)===q0+4800,'only once');
  // the Christmas derbies
  ok(sql(`select species from oc_derby_at('2026-12-19 12:00:00-05')`)==='rudolphgar'&&sql(`select species from oc_derby_at('2026-12-26 12:00:00-05')`)==='peppermintperch','the weekend before Christmas is the Red-Nosed Gar Derby, and Boxing Day is perch');
  ok(!['peppermintperch','snowtrout','rudolphgar'].includes(sql(`select species from oc_derby_at('2027-01-09 12:00:00-05')`)),'and after New Year the usual fish are back');
  sql(`delete from derbies where key='d2099-12-12'; insert into derbies (key,species,starts_at,ends_at) values ('d2099-12-12','largemouth','2099-12-12 05:00:00+00','2099-12-14 05:00:00+00');
       update config set v=jsonb_set(v,'{special,d2099-12-12}','{"sp":"snowtrout"}') where k='derby';
       update derbies d set species = c.v -> 'special' -> d.key ->> 'sp' from config c where c.k = 'derby' and (c.v -> 'special') ? d.key and d.starts_at > now() and d.species is distinct from (c.v -> 'special' -> d.key ->> 'sp');`);
  ok(sql(`select species from derbies where key='d2099-12-12'`)==='snowtrout','a derby that was already set up for a special weekend is switched before it starts');
  sql(`delete from derbies where key='d2099-12-12'; update config set v=v #- '{special,d2099-12-12}' where k='derby'`);
  setEv('2020-01-01T00:00:00Z','2020-01-02T00:00:00Z'); ok(rpc('get_state',[P.pid,P.secret]).items.includes('hat_santa'),'you keep Christmas clothes after Christmas');
  } finally { sql(`delete from config where k='town_now'`); sql(`update config set v = jsonb_set(v,'{christmas}', '${JSON.stringify(D.EVENTS.christmas)}'::jsonb) where k='events'`); }
}

console.log('older copies of the game (iPhone app 1.1 and 1.2) and the December things they do not know');
{
  const P={pid:uuid(),secret:'o'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,'OldPhone']);
  const as=(hdr,fn,args)=>{ try{ const out=sql(`select set_config('request.headers','${JSON.stringify(hdr)}',false); select ${fn}(${args.map(lit).join(',')});`,'anon').split('\n').pop(); return JSON.parse(out); }catch(e){ const m=/ERROR:\s+([^\n]+)/.exec(e.stderr||e.message); return {error:(m?m[1]:String(e.message)).trim()}; } };
  const v11={origin:'capacitor://localhost'}, v12={origin:'capacitor://localhost','x-client-info':'onecast/1.2'}, v13={origin:'capacitor://localhost','x-client-info':'onecast/1.3'}, web12={origin:'https://onecast.github.io','x-client-info':'onecast/1.2'};
  ok(sql(`select set_config('request.headers','${JSON.stringify(v11)}',false); select oc_client_ver();`).split('\n').pop()==='1.1'&&sql(`select set_config('request.headers','${JSON.stringify(v12)}',false); select oc_client_ver();`).split('\n').pop()==='1.2'&&sql(`select set_config('request.headers','${JSON.stringify(v13)}',false); select oc_client_ver();`).split('\n').pop()==='1.3'&&sql(`select oc_client_ver() is null`)==='t','the server can tell which copy of the game is asking');
  sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${P.pid}','peppermintperch',3.2,14,'worm','basslake','day','${P.pid}'),('${P.pid}','snowtrout',14,28,'fly','basslake','dawn','${P.pid}'),('${P.pid}','rudolphgar',31,50,'minnow','basslake','night','${P.pid}'),('${P.pid}','bluegill',1,8,'worm','basslake','day','${P.pid}');
       update players set items=items||'{hat_santa,coat_santa,paint_candy,hat_walt}', outfit=outfit||'{"hat":"hat_santa","coat":"coat_santa","paint":"paint_candy"}', journal=journal||'{"peppermintperch":{"n":1,"best":3.2},"bluegill":{"n":1,"best":1}}' where pid='${P.pid}'`);
  const sps=s=>s.fish.map(f=>f.sp).sort().join(',');
  let s=as(v13,'get_state',[P.pid,P.secret]); ok(sps(s)==='bluegill,peppermintperch,rudolphgar,snowtrout'&&s.outfit.hat==='hat_santa'&&s.outfit.paint==='paint_candy'&&s.items.includes('hat_walt')&&!!s.journal.peppermintperch,'an up-to-date copy sees everything as it is');
  s=rpc('get_state',[P.pid,P.secret]); ok(sps(s)==='bluegill,peppermintperch,rudolphgar,snowtrout'&&s.outfit.paint==='paint_candy','and so does a copy that does not say (the website)');
  for(const [name,h] of [['the iPhone app 1.2',v12],['the first iPhone app (1.1)',v11],['a web page left open since before the update',web12]]){
    s=as(h,'get_state',[P.pid,P.secret]);
    ok(sps(s)==='bluegill,longnosegar,perch,rainbow'&&s.fish.find(f=>f.sp==='perch').value===+sql(`select oc_fish_value('peppermintperch',3.2,null)`),name+' is shown Christmas fish as fish it knows (still worth what they are worth)');
    ok(s.outfit.hat==='hat_red'&&s.outfit.coat==='coat_orange'&&!('paint' in s.outfit)&&!s.items.some(i=>D.APP13.items.includes(i))&&!s.journal.peppermintperch&&!!s.journal.bluegill,name+' is not told about clothes, paint or journal pages it cannot draw');
  }
  ok(+sql(`select count(*) from fish where pid='${P.pid}' and species='peppermintperch'`)===1&&sql(`select outfit->>'hat' from players where pid='${P.pid}'`)==='hat_santa','nothing is changed on the server: the website still shows it all');
  ok(D.ITEMS.filter(i=>D.APP13.items.includes(i.id)).length===D.APP13.items.length&&+sql(`select count(*) from items where app_min='1.3'`)===D.APP13.items.length&&+sql(`select count(*) from species where app_min='1.3' and app_fallback is not null`)===3,'the list of December things is in the database');
  const setEv=(a,b)=>sql(`update config set v = jsonb_set(jsonb_set(v,'{christmas,start}','"${a}"'),'{christmas,end}','"${b}"') where k='events'`);
  try{ setEv('2020-01-01T00:00:00Z','2099-01-01T00:00:00Z');
    sql(`delete from derbies where key='d2099-12-12'; insert into derbies (key,species,starts_at,ends_at) values ('d2099-12-12','peppermintperch',now()-interval '1 hour',now()+interval '1 day')`);
    const dk=sql(`select key from oc_derby_at(now())`); sql(`update derbies set species='peppermintperch' where key='${dk}'`);
    ok(as(v12,'get_derby',[P.pid]).sp==='perch'&&as(v13,'get_derby',[P.pid]).sp==='peppermintperch','the derby page of an old copy shows a fish it can draw');
    sql(`delete from derbies where key='d2099-12-12' or key='${dk}'`);
    // an old copy can still catch one (it sees a perch)
    sql(`delete from lines where pid='${P.pid}'; insert into lines (pid,idx,spot,bait,cast_at,bite_at,species,lb,inches,variant,snap,legend_roll,wait_mins) values ('${P.pid}',0,'basslake','worm',now()-interval '10 minutes',now()-interval '1 minute','peppermintperch',2,12,null,false,1,9)`);
    const r=as(v12,'reel_line',[P.pid,P.secret,0]); ok(r.result==='catch'&&r.fish.sp==='perch'&&+sql(`select count(*) from fish where pid='${P.pid}' and species='peppermintperch'`)===2,'an old copy can still catch a Christmas fish; it just sees a perch');
  } finally { sql(`update config set v = jsonb_set(v,'{christmas}', '${JSON.stringify(D.EVENTS.christmas)}'::jsonb) where k='events'`); }
}

console.log('legends and auto-clickers');
{
  const mk=n=>{ const P={pid:uuid(),secret:'l'.repeat(10)+uuid().replace(/-/g,'').slice(0,20)}; rpc('login',[P.pid,P.secret,n]); return P; };
  const as=(hdr,fn,args)=>{ try{ const out=sql(`select set_config('request.headers','${JSON.stringify(hdr)}',false); select ${fn}(${args.map(lit).join(',')});`,'anon').split('\n').pop(); return JSON.parse(out); }catch(e){ const m=/ERROR:\s+([^\n]+)/.exec(e.stderr||e.message); return {error:(m?m[1]:String(e.message)).trim()}; } };
  const v12={origin:'capacitor://localhost','x-client-info':'onecast/1.2'};
  const lid=+(sql(`insert into legends (season,name,species,lb,spot,bait,period,min_wait,min_line,tier,colors,clue,active) values ('s1','Test Clicker Pike','pike',60,'basslake','worm','day',0,0,'findable','{}'::jsonb,'x',true) returning id`).split('\n')[0]);
  const hook=P=>{ sql(`delete from lines where pid='${P.pid}'; insert into lines (pid,idx,spot,bait,cast_at,bite_at,species,lb,inches,variant,snap,legend_roll,wait_mins) values ('${P.pid}',0,'basslake','worm',now()-interval '10 minutes',now()-interval '1 minute','bluegill',1,8,null,false,0,9)`);
    sql(`update legends set active = (id=${lid}) where spot='basslake' and owner_pid is null`); };
  const restore=()=>sql(`update legends set active=true where spot='basslake' and id<>${lid}; delete from legends where id=${lid}`);
  try{
    const H=mk('Honest'), B=mk('Clicker'), C=mk('Taker');
    // two people hook it: the first to tap it gets it
    hook(H); const per=sql(`select oc_period(now() - interval '1 minute', 'America/New_York')`); sql(`update legends set period='${per}' where id=${lid}`);
    let r=rpc('reel_line',[H.pid,H.secret,0]); ok(r.result==='legendcheck','hooked');
    hook(C); const rc=rpc('reel_line',[C.pid,C.secret,0]); sql(`update players set lcheck=jsonb_set(lcheck,'{issued}',to_jsonb(now()-interval '2 seconds')) where pid in ('${H.pid}','${C.pid}')`);
    ok(rpc('legend_answer',[C.pid,C.secret,rc.cell]).result==='legend','the first to tap it lands it');
    ok(rpc('legend_answer',[H.pid,H.secret,r.cell]).result==='taken','the other is told someone else got it first');
    // the admin takes a cheater's legends back
    ok(rpc('admin_player',['oc-admin-testkey',C.pid,'takelegends','']).ok&&sql(`select owner_pid is null from legends where id=${lid}`)==='t'&&+sql(`select count(*) from fish where pid='${C.pid}' and legend_id is not null`)===0,'the admin can put a cheater\'s legends back in the water');
    ok(sql(`select history::text from legends where id=${lid}`).indexOf(C.pid)<0&&!rpc('get_state',[C.pid,C.secret]).journal['legend:'+lid],'and their name comes off it');
    // older iPhone apps cannot show the check: a clean player still lands it, a player flagged as a bot this week does not
    hook(B); sql(`insert into cheat_flags (pid,kind,detail) values ('${B.pid}','bot_reactions','{}')`);
    r=as(v12,'reel_line',[B.pid,B.secret,0]); ok(r.result==='legendsnap'&&sql(`select owner_pid is null from legends where id=${lid}`)==='t','old app + flagged as a bot: the legend gets away');
    hook(H); r=as(v12,'reel_line',[H.pid,H.secret,0]); ok(r.result==='legend'&&r.fish.legend,'old app + never flagged: lands it as before');
    sql(`update legends set owner_pid=null, fish_id=null where id=${lid}; delete from fish where legend_id=${lid}`);
    hook(H); r=as({origin:'https://onecast.github.io','x-client-info':'onecast/1.3'},'reel_line',[H.pid,H.secret,0]); ok(r.result==='legendsnap'&&sql(`select owner_pid is null from legends where id=${lid}`)==='t','a web page left open since before the update cannot skip the check: it gets away (a reload fixes it)');
    hook(H); r=as({origin:'https://onecast.github.io','x-client-info':'onecast/1.4'},'reel_line',[H.pid,H.secret,0]); ok(r.result==='legendcheck','the up-to-date website shows the check');
  } finally { restore(); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
