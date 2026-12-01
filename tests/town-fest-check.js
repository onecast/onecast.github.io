// A festival in a real browser: Winter Lights is on, the square is dressed up and everyone gathers in the evening;
// hand over festival fish for tickets and buy a prize at the booth.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/fest-';
(async()=>{ const br=await chromium.launch(); const ctx=await br.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn','Reveler'); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  const pid=await p.evaluate(()=>G.s.pid);
  try{
  sql(`insert into config (k,v) values ('town_now','"2026-12-21 18:00:00"') on conflict (k) do update set v=excluded.v;
       update players set coins=5000, town='{"done":["diner","museum","shop","fest"]}', prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${pid}';
       insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${pid}','perch',1,10,'worm','basslake','day','${pid}' from generate_series(1,5);
       insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${pid}','walleye',3,18,'worm','basslake','day','${pid}' from generate_series(1,3)`);
  await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  console.log('festival in the game state:', await p.evaluate(()=>G.s.fest));
  await p.evaluate(()=>{ TOWN.forceSeason='winter'; TOWN.forceHour=18.2; TOWN.npcSpeed=10; TOWN.speed=420; TOWN.enter(); }); await p.waitForTimeout(1200);
  console.log('festival chip:', await p.evaluate(()=>document.getElementById('townFest').textContent), '| everyone in the square:', await p.evaluate(()=>TOWN.map.npcs.map(n=>n.id+'@'+Math.floor(n.x/16)+','+Math.floor((n.y-2)/16)).join(' ')));
  await p.evaluate(()=>TOWN.walkTo(31,21)); await p.waitForTimeout(2500); await p.screenshot({path:SH+'square-night.png'});
  await p.evaluate(()=>TOWN.walkTo(28,20)); await p.waitForTimeout(1800); console.log('prompt:', await p.evaluate(()=>document.getElementById('townAct').textContent));
  await p.keyboard.press('e'); await p.waitForTimeout(900); await p.screenshot({path:SH+'booth.png'});
  console.log('tasks:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows')][0].querySelectorAll('li').length), '| prizes:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows')][1].querySelectorAll('li').length));
  const hand=async n=>{ await p.evaluate(n=>[...document.querySelectorAll('#townPanel .rows')][0].querySelectorAll('li')[n].querySelector('button').click(),n); await p.waitForTimeout(1500); };
  await hand(0); await hand(3); console.log('after 5 perch and 3 walleye:', await p.evaluate(()=>document.querySelector('#townPanel .derby-me').textContent));
  await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows')][1].querySelectorAll('li')[0].querySelector('button').click()); await p.waitForTimeout(1200);
  console.log('bought:', await p.evaluate(()=>document.getElementById('toast').textContent), '| owns the hat:', await p.evaluate(()=>G.s.items.includes('hat_earmuffs')), '| tickets left:', await p.evaluate(()=>document.querySelector('#townPanel .derby-me').textContent.match(/(\d+) ticket/)[1]));
  await p.keyboard.press('Escape');
  await p.evaluate(()=>{ TOWN.forceHour=12; }); await p.waitForTimeout(1500); await p.evaluate(()=>TOWN.walkTo(32,24)); await p.waitForTimeout(2000); await p.screenshot({path:SH+'square-day.png'});
  } finally { sql(`delete from config where k='town_now'`); }
  await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(1500); console.log('festival over: chip hidden:', await p.evaluate(()=>document.getElementById('townFest').hidden), '| booth gone:', await p.evaluate(()=>!TOWN.map.acts.some(a=>/BOOTH/.test(a.label))));
  console.log('errors:', errs.length?errs:'none'); await br.close(); })();
