// Christmas in a real browser: the event page opens by itself, a present is opened, the fishing scene by day and by night,
// the three Christmas fish, costumes and boat paint, the menu, the derby, and the tree in the town square.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/xmas-';
async function run(name,vp,mob){ const br=await chromium.launch(), ctx=await br.newContext({viewport:vp,isMobile:!!mob,hasTouch:!!mob,deviceScaleFactor:mob?2:1}), p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); }catch(e){} });
  const tag=mob?'phone-':'';
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn',name); await p.keyboard.press('Enter'); await p.waitForTimeout(3600);
  console.log('['+name+'] event page opened by itself:', await p.isVisible('#eventOv'), '| title:', await p.textContent('#eventOv .d-title'), '| christmas theme:', await p.evaluate(()=>document.body.classList.contains('christmas')));
  const pid=await p.evaluate(()=>G.s.pid);
  console.log('presents:', await p.$$eval('.gift',b=>b.length), '| can open:', await p.$$eval('.gift.can',b=>b.map(x=>x.textContent).join(',')), '| intro:', (await p.textContent('#eventBody .ev-intro')).slice(0,60));
  await p.screenshot({path:SH+tag+'event.png'});
  const c0=await p.evaluate(()=>G.s.coins); await p.click('.gift.can'); await p.waitForTimeout(1200);
  console.log('opened:', await p.textContent('#toast'), '| coins +', (await p.evaluate(()=>G.s.coins))-c0, '| still to open:', await p.$$eval('.gift.can',b=>b.length), '| says:', (await p.$$eval('#eventBody .ev-intro',e=>e[1].textContent)).slice(0,50));
  console.log('fish on the page:', await p.$$eval('#eventBody .ev-n',e=>e.map(x=>x.textContent).join(' | ')), '| derbies:', await p.$$eval('#eventBody .ev-box span b',e=>e.map(x=>x.textContent).join(' | ')));
  await p.evaluate(()=>document.querySelector('#eventOv .dialog').scrollTo(0,9999)); await p.waitForTimeout(200); await p.screenshot({path:SH+tag+'event-fish.png'});
  sql(`update players set coins=50000, gear=jsonb_set(jsonb_set(gear,'{boats}','["paddle","kayak","skiff","bassboat"]'),'{boat}','"bassboat"'), prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${pid}';
       insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${pid}','peppermintperch',3.2,14,'worm','basslake','day','${pid}'),('${pid}','snowtrout',14,28,'fly','basslake','dawn','${pid}'),('${pid}','rudolphgar',31,50,'minnow','basslake','night','${pid}'),('${pid}','bluegill',1.2,8,'worm','basslake','day','${pid}');
       update players set journal = journal || '{"peppermintperch":{"n":1,"best":3.2}}' where pid='${pid}'`);
  await p.evaluate(()=>{ UI.closeAll(); return G.refresh(true); }); await p.waitForTimeout(800);
  await p.evaluate(()=>{ window.__hour=G.hourAt; window.setHour=function(h){ var f=h==null?window.__hour:function(){ return h; }; G.hourAt=f; SCENE.hooks.hourAt=f; }; setHour(13); }); await p.waitForTimeout(1000); await p.screenshot({path:SH+tag+'day.png'});
  await p.evaluate(()=>setHour(22)); await p.waitForTimeout(1200); await p.screenshot({path:SH+tag+'night.png'});
  await p.evaluate(()=>UI.open('bucketOv')); await p.waitForTimeout(600); await p.screenshot({path:SH+tag+'bucket.png'}); console.log('bucket:', (await p.textContent('#bucketOv')).replace(/\s+/g,' ').slice(0,160));
  await p.evaluate(()=>UI.open('menuOv')); await p.waitForTimeout(400); console.log('menu:', await p.evaluate(()=>document.querySelector('#menuList').firstElementChild.textContent.slice(0,90))); await p.screenshot({path:SH+tag+'menu.png'});
  await p.evaluate(()=>UI.open('shopOv')); await p.waitForTimeout(500); console.log('Christmas things in the clothes shop:', await p.$$eval('#shopItems .item.event',b=>b.map(x=>x.textContent).join(' | ')));
  console.log('presents-only prizes hidden:', await p.evaluate(()=>!/Santa's own hat|Snowflake beanie/.test(document.getElementById('shopOv').textContent)));
  const hat=await p.evaluate(()=>NET.me('buy',{p_kind:'item',p_id:'hat_santa'}).then(r=>{ G.s.items=r.items; G.s.coins=r.coins; return NET.me('buy',{p_kind:'item',p_id:'coat_santa'}); }).then(r=>{ G.s.items=r.items; G.s.coins=r.coins; return NET.me('set_outfit',{p_outfit:{hat:'hat_santa',coat:'coat_santa'}}); }).then(r=>{ G.s.outfit=r; G.renderAll(); return r.hat; }).catch(e=>'ERR '+e.message));
  console.log('wearing:', hat); await p.screenshot({path:SH+tag+'shop.png'});
  await p.evaluate(()=>UI.open('dockOv')); await p.waitForTimeout(400); console.log('boat paints:', await p.$$eval('.paint-sw .sw',b=>b.map(x=>x.textContent.replace(/\s+/g,' ')).filter(t=>/CHRISTMAS|Snow/i.test(t)).join(' | ')));
  await p.evaluate(()=>[...document.querySelectorAll('.paint-sw .sw')].find(b=>/Candy cane/.test(b.textContent)).click()); await p.waitForTimeout(300);
  await p.evaluate(()=>[...document.querySelectorAll('.paint-box button')].find(b=>/BUY AND PAINT/.test(b.textContent)).click()); await p.waitForTimeout(1200);
  console.log('paint now:', await p.evaluate(()=>G.s.outfit.paint));
  await p.evaluate(()=>{ UI.closeAll(); setHour(9); }); await p.waitForTimeout(1000); await p.screenshot({path:SH+tag+'santa-boat.png'});
  await p.evaluate(()=>UI.open('derbyOv')); await p.waitForTimeout(900); console.log('derby:', (await p.textContent('#derbyOv .derby-sp').catch(()=>'?'))); await p.screenshot({path:SH+tag+'derby.png'});
  // the town square
  await p.evaluate(()=>{ setHour(null); UI.closeAll(); });
  await p.evaluate(()=>{ TOWN.forceHour=19.5; TOWN.speed=420; TOWN.enter(); }); await p.waitForTimeout(1200);
  await p.evaluate(()=>TOWN.walkTo(30,15)); await p.waitForTimeout(2600); console.log('at the tree:', await p.evaluate(()=>document.getElementById('townAct').textContent)); await p.screenshot({path:SH+tag+'town-tree.png'});
  await p.keyboard.press('e'); await p.waitForTimeout(700); console.log('the tree opens the presents:', await p.isVisible('#eventOv'));
  await p.evaluate(()=>{ UI.closeAll(); TOWN.forceHour=11; }); await p.waitForTimeout(600); await p.screenshot({path:SH+tag+'town-day.png'});
  console.log('['+name+'] errors:', errs.length?errs:'none'); await br.close(); }
(async()=>{ await run('Jolly',{width:1280,height:800},false); await run('Merry',{width:390,height:844},true); })();
