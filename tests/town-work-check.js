// Rebuilding Harlow in a real browser: the diner starts boarded up with Rosa at a food cart; hand over fish and coins,
// watch it reopen, do a job from the notice board, reopen the museum and donate a fish to the collection.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/work-';
(async()=>{ const br=await chromium.launch(); const ctx=await br.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn','Fixer'); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  const pid=await p.evaluate(()=>G.s.pid); const add=(sp,n,lb)=>sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${pid}','${sp}',${lb||1},10,'worm','basslake','day','${pid}' from generate_series(1,${n})`);
  sql(`update players set coins=20000, prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${pid}'`); add('bluegill',7); add('perch',4); add('crappie',3); add('largemouth',1);
  await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  const at=()=>p.evaluate(()=>({m:TOWN.map.id,t:TOWN._.plTile()}));
  async function walk(tx,ty,want){ const ok=await p.evaluate(([x,y])=>{ TOWN.speed=420; return TOWN.walkTo(x,y); },[tx,ty]); if(!ok) return false; for(let i=0;i<80;i++){ await p.waitForTimeout(100); const a=await at(); if(want?a.m===want:(a.t[0]===tx&&a.t[1]===ty&&!(await p.evaluate(()=>!!TOWN.path)))) break; } await p.waitForTimeout(500); return true; }
  async function talkThrough(max){ const seen=[]; for(let i=0;i<(max||40);i++){ const s=await p.evaluate(()=>{ const t=TOWN._.talk(); return t?{text:t.text,done:t.shown>=t.text.length,pick:[...document.querySelectorAll('#talkPick button')].map(b=>b.textContent)}:null; }); if(!s) break; if(s.pick.length) return {seen,pick:s.pick}; if(s.done&&seen[seen.length-1]!==s.text) seen.push(s.text); await p.keyboard.press('e'); await p.waitForTimeout(120); } return {seen,pick:[]}; }
  const panelBtn=t=>p.evaluate(t=>{ const b=[...document.querySelectorAll('#townPanel button')].find(b=>b.textContent.trim().startsWith(t)); if(!b) throw new Error('no button '+t+' in: '+[...document.querySelectorAll('#townPanel button')].map(b=>b.textContent).join('|')); b.click(); },t);
  await p.evaluate(()=>{ TOWN.forceHour=10; TOWN.npcSpeed=10; TOWN.enter(); }); await p.waitForTimeout(1200);
  console.log('boarded up, no way in:', await p.evaluate(()=>['diner','museum','workshop'].map(id=>id+':'+(!TOWN.map.doors.some(d=>d.to===id))).join(' ')), '| Rosa at her cart:', await p.evaluate(()=>{ const n=TOWN.folk.rosa; return n.m+' '+Math.floor(n.x/16)+','+Math.floor((n.y-2)/16); }));
  await walk(40,18); await p.screenshot({path:SH+'ruins.png'});
  await walk(46,17); await p.waitForTimeout(300); console.log('prompt at the diner:', await p.evaluate(()=>document.getElementById('townAct').textContent)); await p.keyboard.press('e'); await p.waitForTimeout(600); await p.screenshot({path:SH+'project.png'});
  console.log('project panel:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .proj-list .nm')].map((e,i)=>e.textContent+' '+document.querySelectorAll('#townPanel .proj-list .sub')[i].textContent.split('·')[0].trim()).join(' | ')), '| buttons:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .reset-row button')].map(b=>b.textContent+(b.disabled?' (off)':'')).join(' / ')));
  await panelBtn('GIVE 14 FISH'); await p.waitForTimeout(1500); console.log('after the fish:', await p.evaluate(()=>JSON.stringify(TOWN.state().b.diner)), '| bucket left:', await p.evaluate(()=>G.s.fish.length));
  await panelBtn('GIVE $1,500'); await p.waitForTimeout(1500); console.log('still needs a largemouth:', await p.evaluate(()=>!TOWN.fixed('diner')&&G.s.coins));
  add('largemouth',1); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(700); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.keyboard.press('e'); await p.waitForTimeout(600);
  await panelBtn('GIVE 1 FISH'); await p.waitForTimeout(1800);
  let t=await talkThrough(); await p.waitForTimeout(800); console.log('everything handed over:', t.seen.join(' / '), '| toast:', await p.evaluate(()=>document.getElementById('toast').textContent));
  console.log('being built:', await p.evaluate(()=>!TOWN.fixed('diner')&&!!TOWN.wip('diner')&&!TOWN.wipReady('diner')), '| prompt:', await p.evaluate(()=>document.getElementById('townAct').textContent), '| chip:', await p.evaluate(()=>{ const c=document.querySelector('.town-top .chip.buff'); return c&&c.textContent; })); await p.screenshot({path:SH+'building.png'});
  await p.keyboard.press('e'); await p.waitForTimeout(500); t=await talkThrough(); console.log('too early:', t.seen.join(' / '));
  sql(`update players set town=jsonb_set(town,'{wip,diner}','"2020-01-01T00:00:00Z"') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(700);
  console.log('a day later the prompt says:', await p.evaluate(()=>document.getElementById('townAct').textContent), '| chip:', await p.evaluate(()=>{ const c=document.querySelector('.town-top .chip.buff'); return c&&c.textContent; }));
  await p.keyboard.press('e'); await p.waitForTimeout(2600); await p.screenshot({path:SH+'reopened.png'});
  t=await talkThrough(); await p.waitForTimeout(800); console.log('opening scene:', t.seen.length, 'lines | toast:', await p.evaluate(()=>document.getElementById('toast').textContent));
  console.log('the diner is open:', await p.evaluate(()=>TOWN.fixed('diner')&&TOWN.map.doors.some(d=>d.to==='diner')), '| coins (20000-1500+1000):', await p.evaluate(()=>G.s.coins), '| Rosa:', await p.evaluate(()=>TOWN.folk.rosa.m));
  console.log('walk in:', await walk(46,16,'diner'), JSON.stringify(await at())); await p.screenshot({path:SH+'diner-inside.png'}); await walk(6,8,'harlow');
  // the notice board
  await walk(34,14); await p.waitForTimeout(300); await p.keyboard.press('e'); await p.waitForTimeout(1200); await p.screenshot({path:SH+'jobs.png'});
  const jobs=await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows li')].map(l=>l.querySelector('.nm').textContent+' ['+l.querySelector('button').textContent+(l.querySelector('button').disabled?' off':'')+']')); console.log('jobs:', jobs.join(' | '));
  const j=JSON.parse(sql(`select (town_jobs('${pid}', (select secret from players where pid='${pid}'))->'jobs'->0)::text`)); add(j.sp,j.n); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.keyboard.press('e'); await p.waitForTimeout(1200); const c0=await p.evaluate(()=>G.s.coins);
  await p.evaluate(()=>document.querySelector('#townPanel .rows li button').click()); await p.waitForTimeout(1500); console.log('job done: paid', (await p.evaluate(()=>G.s.coins))-c0, '(want '+j.pay+') | toast:', await p.evaluate(()=>document.getElementById('toast').textContent), '| first job now:', await p.evaluate(()=>document.querySelector('#townPanel .rows li button').textContent));
  await panelBtn('TOWN PROJECTS'); await p.waitForTimeout(400); await p.screenshot({path:SH+'projects.png'}); console.log('projects:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows li')].map(l=>l.querySelector('.nm').textContent+' ['+l.querySelector('button').textContent+']').join(' | '))); await p.keyboard.press('Escape');
  // the museum
  ['bluegill','pumpkinseed','perch','crappie','largemouth','smallmouth','channel','carp'].forEach(s=>add(s,1)); add('walleye',1,5); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  await walk(9,17); await p.keyboard.press('e'); await p.waitForTimeout(600); await panelBtn('GIVE 8 FISH'); await p.waitForTimeout(1500); await panelBtn('GIVE $2,500'); await p.waitForTimeout(1800); await talkThrough(); await p.waitForTimeout(600);
  sql(`update players set town=jsonb_set(town,'{wip,museum}','"2020-01-01T00:00:00Z"') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600); await p.keyboard.press('e'); await p.waitForTimeout(2600); await talkThrough(); await p.waitForTimeout(600);
  console.log('museum open:', await p.evaluate(()=>TOWN.fixed('museum')), '| walk in:', await walk(9,16,'museum'));
  await walk(10,7); await p.waitForTimeout(300); console.log('prompt at the desk:', await p.evaluate(()=>document.getElementById('townAct').textContent)); await p.keyboard.press('e'); await p.waitForTimeout(500); t=await talkThrough(); await p.waitForTimeout(900);
  await p.keyboard.press('e'); await p.waitForTimeout(500); t=await talkThrough(); console.log('Mae offers:', t.pick.join(' / ')); await p.evaluate(()=>[...document.querySelectorAll('#talkPick button')].find(b=>b.textContent==='DONATE A FISH').click()); await p.waitForTimeout(600);
  await p.screenshot({path:SH+'museum.png'}); const c1=await p.evaluate(()=>G.s.coins); await panelBtn('DONATE'); await p.waitForTimeout(1200);
  console.log('donated: paid', (await p.evaluate(()=>G.s.coins))-c1, '| collection:', await p.evaluate(()=>TOWN.museumCount().join(' of ')), '| toast:', await p.evaluate(()=>document.getElementById('toast').textContent)); await p.keyboard.press('Escape');
  // the lighthouse
  sql(`update players set town=jsonb_set(town,'{done}',(town->'done')||'["shop","light"]'::jsonb) where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600); await walk(6,8,'harlow'); await p.evaluate(()=>{ TOWN.forceHour=22; TOWN.rebuild(); }); await walk(42,36); await p.waitForTimeout(500); await p.screenshot({path:SH+'lighthouse-night.png'});
  console.log('workshop open after rebuild:', await p.evaluate(()=>TOWN.map.doors.some(d=>d.to==='workshop')));
  console.log('errors:', errs.length?errs:'none'); await br.close(); })();
