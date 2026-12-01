// Harlow in a real browser: go to town, walk with the keyboard, walk into the cabin and use the wardrobe, shop at the
// bait shop counter, walk to the end of the pier and go fishing, come back to where you were, and drag to walk on a phone.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/town-';
async function open(br,name,vp,mob){ const ctx=await br.newContext({viewport:vp,isMobile:mob,hasTouch:mob,deviceScaleFactor:mob?2:1}); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn',name); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  p.pid=await p.evaluate(()=>G.s.pid); sql(`update players set coins=50000, town='{"done":["diner","museum","shop"]}', prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${p.pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600); return p; }
const at=p=>p.evaluate(()=>({m:TOWN.map.id,t:TOWN._.plTile(),x:Math.round(TOWN.pl.x),y:Math.round(TOWN.pl.y)}));
async function walk(p,tx,ty,want){ const ok=await p.evaluate(([x,y])=>{ TOWN.speed=420; return TOWN.walkTo(x,y); },[tx,ty]); if(!ok) return 'NO WAY to '+tx+','+ty;
  for(let i=0;i<80;i++){ await p.waitForTimeout(100); const a=await at(p); if(want?a.m===want:(a.t[0]===tx&&a.t[1]===ty&&!(await p.evaluate(()=>!!TOWN.path)))) break; } await p.waitForTimeout(500); return JSON.stringify(await at(p)); }
(async()=>{ const br=await chromium.launch(); const p=await open(br,'Walker',{width:1280,height:800},false);
  console.log('TOWN button shows:', await p.isVisible('#townBtn')); await p.evaluate(()=>{ TOWN.forceHour=10; }); await p.click('#townBtn'); await p.waitForTimeout(900);
  console.log('in town:', await p.evaluate(()=>TOWN.on&&!document.getElementById('townView').hidden), JSON.stringify(await at(p)));
  await p.screenshot({path:SH+'arrive-computer.png'});
  const a0=await at(p); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(700); await p.keyboard.up('ArrowUp'); const a1=await at(p); console.log('arrow up moved:', a0.y-a1.y, 'px up, facing', await p.evaluate(()=>TOWN.pl.dir));
  await p.keyboard.down('d'); await p.waitForTimeout(500); await p.keyboard.up('d'); console.log('D moved right:', (await at(p)).x-a1.x, 'px');
  console.log('walls stop you:', await p.evaluate(()=>{ const m=TOWN.map; return TOWN._.solidAt(m,10,25)&&TOWN._.solidAt(m,5,35)&&!TOWN._.solidAt(m,31,35)&&!TOWN._.solidAt(m,11,26); }));
  console.log('to the cabin door:', await walk(p,11,26,'cabin')); await p.screenshot({path:SH+'cabin.png'});
  console.log('to the wardrobe:', await walk(p,4,4)); await p.waitForTimeout(300); console.log('prompt:', await p.evaluate(()=>document.getElementById('townAct').hidden?null:document.getElementById('townAct').textContent));
  await p.keyboard.press('e'); await p.waitForTimeout(600); console.log('wardrobe opens the outfit shop:', await p.evaluate(()=>!document.getElementById('shopOv').hidden)); await p.evaluate(()=>UI.closeAll());
  console.log('out the door:', await walk(p,6,8,'harlow'));
  console.log('into the bait shop:', await walk(p,19,16,'baitshop')); console.log('to the counter:', await walk(p,5,6)); await p.keyboard.press('e'); await p.waitForTimeout(500);
  for(let i=0;i<12&&await p.evaluate(()=>TOWN.talking);i++){ await p.keyboard.press('e'); await p.waitForTimeout(150); }                 // Gus says hello the first time
  await p.waitForTimeout(900); await p.keyboard.press('e'); await p.waitForTimeout(400); await p.keyboard.press('e'); await p.waitForTimeout(400);
  await p.evaluate(()=>[...document.querySelectorAll('#talkPick button')].find(b=>b.textContent==='SHOP').click()); await p.waitForTimeout(400); await p.keyboard.press('e'); await p.waitForTimeout(500); await p.screenshot({path:SH+'baitshop.png'});
  console.log('choices:', await p.evaluate(()=>[...document.querySelectorAll('#talkPick button')].map(b=>b.textContent).join(', ')));
  await p.evaluate(()=>[...document.querySelectorAll('#talkPick button')].find(b=>b.textContent==='BAIT').click()); await p.waitForTimeout(500); console.log('bait shop opens:', await p.evaluate(()=>!document.getElementById('baitOv').hidden&&!TOWN.talking)); await p.evaluate(()=>UI.closeAll());
  console.log('out:', await walk(p,5,8,'harlow'));
  for(const [nm,x,y,to] of [['town hall',31,12,'townhall'],['diner',46,16,'diner'],['museum',9,16,'museum'],['workshop',56,16,'workshop']]){ console.log(nm+':', await walk(p,x,y,to)); await p.screenshot({path:SH+to+'.png'}); const ex=await p.evaluate(()=>{ const d=TOWN.map.doors[0]; return [d.x,d.y]; }); console.log('  and out:', await walk(p,ex[0],ex[1],'harlow')); }
  console.log('to the pier end:', await walk(p,31,39)); await p.waitForTimeout(300); console.log('prompt:', await p.evaluate(()=>document.getElementById('townAct').textContent)); await p.screenshot({path:SH+'pier.png'});
  await p.keyboard.press('e'); await p.waitForTimeout(600); console.log('back to fishing:', await p.evaluate(()=>!TOWN.on&&document.getElementById('townView').hidden));
  await p.click('#townBtn'); await p.waitForTimeout(800); console.log('came back to the same place:', JSON.stringify(await at(p)));
  console.log('harbor:', await walk(p,40,36)); await p.keyboard.press('e'); await p.waitForTimeout(700); console.log('map opens at the harbor:', await p.evaluate(()=>!document.getElementById('mapOv').hidden)); await p.evaluate(()=>UI.closeAll());
  // night
  await p.evaluate(()=>{ TOWN.forceHour=22; }); await walk(p,31,20); await p.screenshot({path:SH+'night.png'}); 
  console.log('errors:', p.errs.length?p.errs:'none');
  // phone: tap to walk, drag to walk
  const q=await open(br,'Thumbs',{width:390,height:844},true); await q.evaluate(()=>UI.open('menuOv')); await q.waitForTimeout(300); await q.evaluate(()=>UI.closeAll());
  await q.evaluate(()=>{ TOWN.forceHour=3; }); await q.click('#townBtn'); await q.waitForTimeout(900); await q.screenshot({path:SH+'arrive-phone.png'});
  const b0=await at(q); await q.touchscreen.tap(195,300); await q.waitForTimeout(1800); const b1=await at(q); console.log('phone tap walks:', JSON.stringify(b0.t),'->',JSON.stringify(b1.t));
  const cdp=await q.context().newCDPSession(q); const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await T('touchStart',100,600); for(let i=1;i<=6;i++){ await T('touchMove',100+i*8,600); await q.waitForTimeout(30); } await q.waitForTimeout(700); await q.screenshot({path:SH+'joystick-phone.png'}); await T('touchEnd',148,600); const b2=await at(q);
  console.log('phone drag walks right:', b2.x-b1.x, 'px'); console.log('phone errors:', q.errs.length?q.errs:'none');
  await br.close(); })();
