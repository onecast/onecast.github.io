// Your cabin in a real browser: buy furniture and a bigger cabin from Hank, decorate, mount a fish on the wall,
// and have a second player come and visit.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/home-';
async function open(br,name,vp,mob){ const ctx=await br.newContext({viewport:vp,isMobile:!!mob,hasTouch:!!mob,deviceScaleFactor:mob?2:1}); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn',name); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  p.pid=await p.evaluate(()=>G.s.pid); sql(`update players set coins=100000, town='{"done":["diner","museum","shop"],"h":{"hank":{"p":40,"t":"2020-01-01"}}}', prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${p.pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  p.at=()=>p.evaluate(()=>({m:TOWN.map.id,t:TOWN._.plTile()}));
  p.walk=async(tx,ty,want)=>{ const ok=await p.evaluate(([x,y])=>{ TOWN.speed=420; return TOWN.walkTo(x,y); },[tx,ty]); if(!ok) return false; for(let i=0;i<80;i++){ await p.waitForTimeout(100); const a=await p.at(); if(want?a.m===want:(a.t[0]===tx&&a.t[1]===ty&&!(await p.evaluate(()=>!!TOWN.path)))) break; } await p.waitForTimeout(500); return true; };
  p.talk=async()=>{ for(let i=0;i<40;i++){ const s=await p.evaluate(()=>{ const t=TOWN._.talk(); return t?{done:t.shown>=t.text.length,pick:[...document.querySelectorAll('#talkPick button')].map(b=>b.textContent)}:null; }); if(!s) return []; if(s.pick.length) return s.pick; await p.keyboard.press('e'); await p.waitForTimeout(120); } return []; };
  p.panelBtn=(t,row)=>p.evaluate(([t,row])=>{ const scope=row?[...document.querySelectorAll('#townPanel li')].find(l=>l.textContent.includes(row)):document.getElementById('townPanel'); const b=[...scope.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(t)); if(!b) throw new Error('no button '+t); b.click(); },[t,row||null]);
  return p; }
(async()=>{ const br=await chromium.launch(); const p=await open(br,'Decorator',{width:1280,height:800});
  await p.evaluate(()=>{ TOWN.forceHour=10; TOWN.npcSpeed=10; TOWN.enter(); }); await p.waitForTimeout(1000);
  await p.walk(56,16,'workshop'); await p.walk(5,6); await p.keyboard.press('e'); await p.waitForTimeout(500); let pk=await p.talk(); console.log('Hank offers:', pk.join(' / '));
  await p.evaluate(()=>[...document.querySelectorAll('#talkPick button')].find(b=>b.textContent==='SHOP').click()); await p.waitForTimeout(500); await p.screenshot({path:SH+'workshop.png'});
  console.log('catalog:', await p.evaluate(()=>document.querySelectorAll('#townPanel .rows li').length), 'things');
  await p.panelBtn('$900','Couch'); await p.waitForTimeout(900); await p.panelBtn('$400','Wall clock'); await p.waitForTimeout(900); await p.panelBtn('$350','Floor lamp'); await p.waitForTimeout(900);
  await p.panelBtn('BUILD IT'); await p.waitForTimeout(400); await p.click('#cfYes'); await p.waitForTimeout(1200);
  console.log('after shopping:', await p.evaluate(()=>JSON.stringify({coins:G.s.coins,furn:TOWN.state().furn,lvl:TOWN.state().cabin.lvl}))); await p.keyboard.press('Escape');
  await p.walk(5,8,'harlow'); await p.walk(11,26,'cabin'); console.log('in the bigger cabin:', JSON.stringify(await p.at()), 'size', await p.evaluate(()=>TOWN.map.w+'x'+TOWN.map.h));
  console.log('DECORATE button:', await p.isVisible('#townDecoBtn')); await p.click('#townDecoBtn'); await p.waitForTimeout(400);
  console.log('spare things:', await p.evaluate(()=>[...document.querySelectorAll('.td-item span')].map(s=>s.textContent).join(', ')));
  const place=async(name,tx,ty)=>{ await p.evaluate(n=>[...document.querySelectorAll('.td-item')].find(c=>c.textContent.includes(n)).click(),name); await p.waitForTimeout(200); await p.evaluate(([x,y])=>TOWN.onTap(x,y),[tx,ty]); await p.waitForTimeout(400); };
  await place('Couch',14,8); await place('Wall clock',14,1); await place('Floor lamp',16,8);
  await p.evaluate(()=>{ [...document.querySelectorAll('.td-item')].find(c=>c.textContent.includes('Couch'))&&0; }); 
  sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${p.pid}','largemouth',9.5,24,'worm','basslake','day','${p.pid}')`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  await p.evaluate(()=>[...document.querySelectorAll('#townDeco button')].find(b=>b.textContent.startsWith('MOUNT')).click()); await p.waitForTimeout(400); await p.panelBtn('MOUNT'); await p.waitForTimeout(1000);
  await place('trophy',16,2); await p.screenshot({path:SH+'decorating.png'});
  await p.evaluate(()=>TOWN.onTap(5,5)); await p.waitForTimeout(300); console.log('tap the rug to put it away, spare now:', await p.evaluate(()=>[...document.querySelectorAll('.td-item span')].map(s=>s.textContent).join(', ')));
  await p.evaluate(()=>[...document.querySelectorAll('#townDeco button')].find(b=>b.textContent==='DONE').click()); await p.waitForTimeout(1200);
  console.log('saved:', sql(`select town->'cabin'->'items' from players where pid='${p.pid}'`), '| mounts:', sql(`select town->'mounts' from players where pid='${p.pid}'`));
  await p.walk(15,8); await p.screenshot({path:SH+'cabin-done.png'});
  await p.evaluate(()=>TOWN._.tap&&0); const r=await p.evaluate(()=>{ const a=TOWN.map.acts.find(a=>/TROPHY/.test(a.label)); a.fn(TOWN,a); return TOWN._.talk().text; }); console.log('trophy says:', r); await p.talk();
  console.log('errors:', p.errs.length?p.errs:'none');
  // a visitor
  const q=await open(br,'Visitor',{width:390,height:844},true); await q.evaluate(pid=>UI.profile(pid),p.pid); await q.waitForTimeout(1200);
  console.log('profile has the visit button:', await q.evaluate(()=>[...document.querySelectorAll('#profileBody button')].some(b=>b.textContent==='VISIT THEIR CABIN')));
  await q.evaluate(()=>[...document.querySelectorAll('#profileBody button')].find(b=>b.textContent==='VISIT THEIR CABIN').click()); await q.waitForTimeout(2500);
  console.log('visiting:', JSON.stringify(await q.at()), '| room:', await q.evaluate(()=>TOWN.map.name+' '+TOWN.map.w+'x'+TOWN.map.h+', '+TOWN.map.objs.filter(o=>o.item).length+' of their things, owner there: '+TOWN.map.npcs.some(n=>n.id==='owner')));
  await q.screenshot({path:SH+'visit-phone.png'}); console.log('no DECORATE for a visitor:', !(await q.isVisible('#townDecoBtn')));
  await q.evaluate(()=>{ const a=TOWN.map.acts.find(a=>a.label==='LEAVE'); a.fn(TOWN,a); }); await q.waitForTimeout(1200); console.log('left to:', JSON.stringify(await q.at()));
  await q.evaluate(()=>TOWN.exit()); await q.waitForTimeout(300); await q.evaluate(()=>TOWN.enter()); await q.waitForTimeout(800); console.log('coming back to town later:', (await q.at()).m);
  console.log('visitor errors:', q.errs.length?q.errs:'none'); await br.close(); })();
