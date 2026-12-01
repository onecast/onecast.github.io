// Stage 7 in a real browser: the welcome and the mailbox, Whisper Woods and the old dam (everything can be reached, things
// can be picked, the two people who live there can be met), cooking, the festivals list, the night on the lake, and the bell.
const L=require('./town-lib.js'), sql=L.sql, SH=process.env.SHOTS||'/home/claude/shots/more-';
(async()=>{ const p=await L.open('Wanderer',{width:1280,height:800},false);
  const pid=p.pid, at=()=>p.evaluate(()=>({m:TOWN.map.id,t:TOWN._.plTile()}));
  async function walk(tx,ty,want){ const ok=await p.evaluate(([x,y])=>{ TOWN.speed=520; return TOWN.walkTo(x,y); },[tx,ty]); if(!ok) console.log('  NO WAY to',tx,ty);
    for(let i=0;i<100;i++){ await p.waitForTimeout(100); const a=await at(); if(want?a.m===want:(a.t[0]===tx&&a.t[1]===ty&&!(await p.evaluate(()=>!!TOWN.path)))) break; } await p.waitForTimeout(450); }
  async function talkThrough(max){ const seen=[]; for(let i=0;i<(max||60);i++){ const s=await p.evaluate(()=>{ const t=TOWN._.talk(); return t?{text:t.text,done:t.shown>=t.text.length,pick:[...document.querySelectorAll('#talkPick button')].map(b=>b.textContent)}:null; });
      if(!s) break; if(s.pick.length&&s.done) return {seen,pick:s.pick}; if(s.done&&seen[seen.length-1]!==s.text) seen.push(s.text); await p.keyboard.press('e'); await p.waitForTimeout(90); } return {seen,pick:[]}; }
  const pickBtn=t=>p.evaluate(t=>[...document.querySelectorAll('#talkPick button')].find(b=>b.textContent===t).click(),t);
  const prompt=()=>p.evaluate(()=>{ const b=document.getElementById('townAct'); return b.hidden?null:b.textContent; });
  const toast=()=>p.evaluate(()=>document.getElementById('toast').textContent);
  // everything you can use on this map, every door and every place a person stands can be walked to
  const reachAll=()=>p.evaluate(()=>{ const m=TOWN.map, s=TOWN._.plTile(), bad=[];
    const to=(a)=>TOWN.route(m,s[0],s[1],(x,y)=>{ const dx=Math.max(a.x-x,0,x-(a.x+a.w-1)), dy=Math.max(a.y-y,0,y-(a.y+a.h-1)); return (dx+dy===1)||(a.on&&dx+dy===0)||(a.reach>9&&dx<=1&&dy<=1); });
    m.acts.forEach(a=>{ if(!to(a)) bad.push(typeof a.label==='function'?a.label(TOWN):a.label); });
    m.doors.forEach(d=>{ if(!TOWN.route(m,s[0],s[1],(x,y)=>x===d.x&&y===d.y)) bad.push('door to '+d.to); });
    TOWN.PEOPLE.forEach(id=>{ const P=TOWN.NPC[id], sc=typeof P.sched==='function'?P.sched():P.sched; sc.forEach(q=>{ if(q[1]!==m.id) return; if(TOWN._.solidAt(m,q[2],q[3])||!TOWN.route(m,s[0],s[1],(x,y)=>x===q[2]&&y===q[3])) bad.push(id+' at '+q[2]+','+q[3]); }); });
    if(m.home&&!TOWN.route(m,s[0],s[1],(x,y)=>x===m.home[0]&&y===m.home[1])) bad.push('home');
    return {acts:m.acts.length,doors:m.doors.length,objs:m.objs.length,bad}; });
  try{
  sql(`update players set coins=900000, town='{"done":["diner","museum","shop","light","road","trail","fest"]}' where pid='${pid}';
    insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${pid}','bluegill',0.5,7,'worm','basslake','day','${pid}' from generate_series(1,4);
    insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) select '${pid}','perch',1,10,'worm','basslake','day','${pid}' from generate_series(1,3)`);
  await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);

  // ---- the welcome ----
  await p.evaluate(()=>{ TOWN.forceHour=10; TOWN.testIntro=true; TOWN.npcSpeed=10; TOWN.enter(); }); await p.waitForTimeout(1600);
  await p.screenshot({path:SH+'welcome.png'});
  let t=await talkThrough(); console.log('welcome:', t.seen.length, 'lines | first:', t.seen[0]); await p.waitForTimeout(900);
  console.log('remembered:', await p.evaluate(()=>!!(G.s.town.seen&&G.s.town.seen.intro)));
  await p.evaluate(()=>{ TOWN.exit(); TOWN.enter(); }); await p.waitForTimeout(1500); console.log('not shown twice:', await p.evaluate(()=>!TOWN.talking));
  console.log('harlow: can reach', JSON.stringify(await reachAll()));

  // ---- the mailbox ----
  await walk(12,29); console.log('mailbox prompt:', await prompt()); await p.keyboard.press('e'); await p.waitForTimeout(700);
  console.log('letters waiting:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows')][0].querySelectorAll('li').length), await p.evaluate(()=>TOWN.mailWaiting().join(',')));
  await p.screenshot({path:SH+'mailbox.png'});
  const c0=await p.evaluate(()=>G.s.coins); await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows li')].find(li=>/Welcome to Harlow/.test(li.textContent)).querySelector('button').click()); await p.waitForTimeout(900);
  console.log('opened:', await p.evaluate(()=>document.querySelector('#townPanel .letter-h').textContent), '| paragraphs:', await p.evaluate(()=>document.querySelectorAll('#townPanel .letter p').length), '| gift:', await p.evaluate(()=>document.querySelector('#townPanel .derby-me').textContent), '| coins +', (await p.evaluate(()=>G.s.coins))-c0);
  await p.screenshot({path:SH+'letter.png'}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('mailbox prompt after:', await prompt());

  // ---- the diary ----
  console.log('DIARY button gold:', await p.evaluate(()=>document.getElementById('townDiary').classList.contains('gold')), '| page lies at', JSON.stringify(await p.evaluate(()=>TOWN.pagePlace())));
  await p.evaluate(()=>TOWN.diary()); await p.waitForTimeout(400); console.log('diary says:', await p.evaluate(()=>document.querySelector('#townPanel .derby-box').textContent)); await p.keyboard.press('Escape');
  await walk(13,29); await p.waitForTimeout(300); console.log('prompt:', await prompt()); await p.screenshot({path:SH+'page-glint.png'}); await p.keyboard.press('e'); await p.waitForTimeout(900);
  console.log('page 1:', await p.evaluate(()=>document.querySelector('#townPanel .letter-h').textContent), '|', await p.evaluate(()=>document.querySelector('#townPanel .letter p').textContent.slice(0,60)), '|', await toast()); await p.screenshot({path:SH+'diary-page.png'});
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); console.log('gone for today:', (await prompt())!=='EPICK UP THE PAGE', '| button gold:', await p.evaluate(()=>document.getElementById('townDiary').classList.contains('gold')));
  // every hiding place can be walked to (and the bottle on the beach)
  console.log('hiding places that cannot be reached:', JSON.stringify(await p.evaluate(()=>{ const bad=[], by={}; TOWN.DIARY.forEach((pg,i)=>{ (by[pg.at[0]]=by[pg.at[0]]||[]).push([i,pg.at[1],pg.at[2]]); }); by.harlow.push(['bottle',10,29]);
    Object.keys(by).forEach(id=>{ const m=TOWN._.built()[id]||TOWN.build(id), d=m.doors[0], s=m.indoor?[d.x,d.y-1]:id==='harlow'?[31,30]:id==='woods'?[40,15]:[19,33];
      by[id].forEach(q=>{ if(TOWN._.solidAt(m,q[1],q[2])||!TOWN.route(m,s[0],s[1],(x,y)=>x===q[1]&&y===q[2])) bad.push(id+' page '+q[0]); }); }); return bad; })));
  sql(`update players set town=jsonb_set(town,'{diary}','{"n":9,"d":"2020-01-01"}') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);
  console.log('page 10 is in the diner (open):', JSON.stringify(await p.evaluate(()=>TOWN.pagePlace())));
  sql(`update players set town=jsonb_set(town,'{done}','["museum","shop","light","road","trail","fest"]') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);
  console.log('with the diner shut it washes up instead:', JSON.stringify(await p.evaluate(()=>TOWN.pagePlace()))); await walk(10,30); await p.waitForTimeout(300); console.log('prompt:', await prompt());
  sql(`update players set town=jsonb_set(jsonb_set(town,'{done}','["diner","museum","shop","light","road","trail","fest"]'),'{diary}','{"n":1,"d":"2099-01-01"}') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);

  // ---- Whisper Woods ----
  await walk(2,17,'woods'); console.log('walked west into:', JSON.stringify(await at()), '|', await p.evaluate(()=>document.getElementById('townWhere').textContent));
  console.log('woods: can reach', JSON.stringify(await reachAll()));
  await p.evaluate(()=>{ TOWN.forceScale=1; window.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(600); await p.screenshot({path:SH+'woods-map.png'});
  await p.evaluate(()=>{ TOWN.forceScale=null; window.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(300);
  await walk(35,13); console.log('berry prompt:', await prompt()); await p.keyboard.press('e'); await p.waitForTimeout(900);
  console.log('picked:', await toast(), '| bag:', JSON.stringify(await p.evaluate(()=>G.s.town.bag)), '| prompt gone:', (await prompt())===null);
  await p.screenshot({path:SH+'woods-berries.png'});
  for(const [x,y] of [[23,14],[25,6],[19,20],[12,23],[37,22],[7,8],[39,24]]){ await walk(x,y); await p.keyboard.press('e'); await p.waitForTimeout(600); }
  console.log('after a walk round the woods:', JSON.stringify(await p.evaluate(()=>G.s.town.bag)));
  await walk(17,19); await p.waitForTimeout(300); console.log('near Birdie:', await prompt()); await p.keyboard.press('e'); await p.waitForTimeout(500); await p.screenshot({path:SH+'birdie.png'});
  t=await talkThrough(); await p.waitForTimeout(900); console.log('Birdie:', t.seen[0], '| met:', await p.evaluate(()=>!!(G.s.town.h&&G.s.town.h.birdie&&G.s.town.h.birdie.t)));
  await walk(37,8); await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('the carved stone:', t.seen[t.seen.length-1]);
  await walk(42,15,'harlow'); console.log('back in town at', JSON.stringify(await at()));

  // ---- the old dam ----
  await walk(38,3,'dam'); console.log('walked north into:', JSON.stringify(await at()));
  console.log('dam: can reach', JSON.stringify(await reachAll()));
  await p.evaluate(()=>{ TOWN.forceScale=1; window.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(600); await p.screenshot({path:SH+'dam-map.png'});
  await p.evaluate(()=>{ TOWN.forceScale=null; window.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(300);
  await walk(12,18); console.log('mint prompt:', await prompt()); await p.keyboard.press('e'); await p.waitForTimeout(800); console.log('picked:', await toast());
  await walk(10,10); await p.waitForTimeout(300); await p.screenshot({path:SH+'dam-top.png'});
  const n=await p.evaluate(()=>{ const n=TOWN.folk.ines; return n.m+'@'+Math.floor(n.x/16)+','+Math.floor((n.y-2)/16); }); console.log('Ines is', n);
  await walk(16,11); await p.waitForTimeout(400); console.log('near the gauge:', await prompt());
  await p.evaluate(()=>TOWN.talkTo(TOWN.folk.ines)); await p.waitForTimeout(400); t=await talkThrough(); await p.waitForTimeout(900); console.log('Ines:', t.seen[0], '| met:', await p.evaluate(()=>!!(G.s.town.h&&G.s.town.h.ines&&G.s.town.h.ines.t)));
  await walk(9,10); await p.evaluate(()=>TOWN.map.acts.find(a=>a.label==='LOOK OUT OVER THE LAKE').fn()); await p.waitForTimeout(300); t=await talkThrough(); console.log('the view at 10 AM:', t.seen[1]);
  await walk(20,35,'harlow'); console.log('back in town at', JSON.stringify(await at()));

  // ---- cooking ----
  await walk(46,16,'diner'); await p.waitForTimeout(400);
  await p.evaluate(()=>TOWN.talkTo(TOWN.folk.rosa)); await p.waitForTimeout(300); t=await talkThrough(); await p.waitForTimeout(800);   // meet Rosa
  await p.evaluate(()=>TOWN.talkTo(TOWN.folk.rosa)); await p.waitForTimeout(300); t=await talkThrough(); console.log('Rosa offers:', t.pick.join(' / '));
  await pickBtn('COOK A MEAL'); await p.waitForTimeout(600);
  console.log('recipes:', await p.evaluate(()=>document.querySelectorAll('#townPanel .cook li').length), '| can cook now:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .cook li')].filter(li=>!li.querySelector('button').disabled).map(li=>li.querySelector('.nm').textContent).join(', ')));
  await p.screenshot({path:SH+'kitchen.png'});
  await p.evaluate(()=>[...document.querySelectorAll('#townPanel .cook li')].find(li=>/Panfish fry/.test(li.textContent)).querySelector('button').click()); await p.waitForTimeout(1100);
  console.log('ate:', await toast(), '| bluegill left:', await p.evaluate(()=>G.s.fish.filter(f=>f.sp==='bluegill').length), '| chip:', await p.evaluate(()=>document.querySelector('.town-top .chip.buff').textContent));
  console.log('panel now says:', await p.evaluate(()=>document.querySelector('#townPanel .derby-me').textContent.slice(0,70)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(()=>TOWN.exit()); await p.waitForTimeout(500); console.log('chip on the fishing screen:', await p.evaluate(()=>{ const c=document.querySelector('.hud .chip.buff'); return c?c.textContent+' ('+c.title+')':null; }));
  await p.screenshot({path:SH+'fishing-chip.png'}); await p.evaluate(()=>TOWN.enter()); await p.waitForTimeout(700);

  // ---- the notice board: festivals, and the boat once Hank has told you about it ----
  await walk(6,8,'harlow'); await p.waitForTimeout(300); await p.evaluate(()=>TOWN.board()); await p.waitForTimeout(500);
  await p.evaluate(()=>[...document.querySelectorAll('#townPanel .tabs button')].find(b=>b.textContent==='FESTIVALS').click()); await p.waitForTimeout(300);
  console.log('festivals listed:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows li .nm')].map(e=>e.textContent).join(' | '))); await p.screenshot({path:SH+'festivals.png'});
  await p.evaluate(()=>[...document.querySelectorAll('#townPanel .tabs button')].find(b=>b.textContent==='TOWN PROJECTS').click()); await p.waitForTimeout(300);
  console.log('projects before Hank\'s story:', await p.evaluate(()=>[...document.querySelectorAll('#townPanel .rows li .nm')].map(e=>e.textContent).join(' | ')));
  await p.keyboard.press('Escape');
  const H8=3300, all=['opal','gus','rosa','mae','rex','juno','silas','hank','birdie','ines'];
  sql(`update players set town=town||jsonb_build_object('h',(select jsonb_object_agg(k, jsonb_build_object('p',${H8},'t','2026-01-01','e','[2,4,6]'::jsonb)) from unnest(array['${all.join("','")}']) k)) where pid='${pid}'`);
  await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);
  await p.evaluate(()=>TOWN.ruin('boat')); await p.waitForTimeout(400); console.log('the boat project:', await p.evaluate(()=>document.querySelector('#townPanel .d-title').textContent), '| rows:', await p.evaluate(()=>document.querySelectorAll('#townPanel .proj-list li').length)); await p.screenshot({path:SH+'boat-project.png'}); await p.keyboard.press('Escape');

  // ---- eight hearts: one of the new scenes, then the boat, then the night on the lake ----
  await walk(41,34); await p.evaluate(()=>TOWN.talkTo(TOWN.folk.silas)); await p.waitForTimeout(300); t=await talkThrough(); await p.waitForTimeout(1000);
  console.log('Silas at 8 hearts:', t.seen.length, 'lines |', t.seen[4].slice(0,60), '|', await toast());
  sql(`update players set town=jsonb_set(town,'{done}',(town->'done')||'["boat"]'::jsonb) where pid='${pid}'`); await p.evaluate(()=>G.refresh(true).then(()=>TOWN.rebuild())); await p.waitForTimeout(600);
  await walk(40,33); console.log('at the harbor:', await prompt()); await p.screenshot({path:SH+'walts-boat.png'});
  await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('not everyone yet:', t.seen[t.seen.length-1].slice(0,90));
  sql(`update players set town=jsonb_set(town,'{h}',(select jsonb_object_agg(k, v||'{"e":[2,4,6,8]}'::jsonb) from jsonb_each(town->'h') as x(k,v))) where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);
  await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('everyone ready:', t.pick.join(' / '));
  await pickBtn('SEND WORD TO INES'); await p.waitForTimeout(900); t=await talkThrough(); await p.waitForTimeout(900);
  console.log('word sent:', t.seen.length, 'lines |', await toast(), '| chip:', await p.evaluate(()=>[...document.querySelectorAll('.town-top .chip.buff')].map(c=>c.textContent).join(' ')));
  await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('waiting:', t.seen[t.seen.length-1]);
  sql(`update players set town=jsonb_set(town,'{night}','"2020-01-01T00:00:00Z"') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  console.log('a week later the chip says:', await p.evaluate(()=>[...document.querySelectorAll('.town-top .chip.buff')].map(c=>c.textContent).join(' ')));
  await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('the lake is still:', t.pick.join(' / '));
  await pickBtn('CAST OFF'); await p.waitForTimeout(1800); await p.screenshot({path:SH+'night.png'});
  t=await talkThrough(80); console.log('the night on the lake:', t.seen.length, 'lines | last:', t.seen[t.seen.length-1]); await p.waitForTimeout(2600);
  console.log('after:', await toast(), '| finished:', await p.evaluate(()=>!!G.s.town.fin), '| hat:', await p.evaluate(()=>G.s.items.includes('hat_walt')), '| lantern:', await p.evaluate(()=>G.s.town.furn.k_lantern));
  await walk(29,30); await p.waitForTimeout(300); console.log('on the beach:', await prompt()); await p.screenshot({path:SH+'bell.png'});
  await p.keyboard.press('e'); await p.waitForTimeout(900); t=await talkThrough(); console.log('rang it:', t.seen[t.seen.length-1], '| chips:', await p.evaluate(()=>[...document.querySelectorAll('.town-top .chip.buff')].map(c=>c.textContent).join(' ')));
  await p.waitForTimeout(300); console.log('and now it says:', await prompt());
  console.log('the last letter is waiting:', await p.evaluate(()=>TOWN.mailWaiting().includes('walt')));

  // ---- keepsakes all have a picture, and one goes in the cabin ----
  console.log('keepsake pictures:', await p.evaluate(()=>Object.keys(OC.TOWN.cabin.furni).filter(k=>OC.TOWN.cabin.furni[k].gift).map(k=>{ const c=TOWN.furnSprite(k); return c&&c.width>0?1:0; }).join('')));
  await walk(11,26,'cabin'); await p.waitForTimeout(500);
  const set=await p.evaluate(()=>NET.me('town_cabin_set',{p_items:[{id:'k_lantern',x:7,y:6},{id:'rug_blue',x:5,y:5}]}).then(r=>{ G.s.town=r.town; TOWN.rebuild(); return r.town.cabin.items.length; })); await p.waitForTimeout(600);
  console.log('lantern in the cabin:', set); await p.screenshot({path:SH+'cabin-lantern.png'});
  } catch(e){ console.log('TEST ERROR:', e.message.split('\n')[0]); await p.screenshot({path:SH+'error.png'}); }
  console.log('errors:', p.errs.length?p.errs:'none'); await p.br.close(); })();
