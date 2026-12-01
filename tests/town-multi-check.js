// Two players in Harlow at once: they see each other, see each other walk, wave, and tap to open a profile.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/multi-';
async function open(br,name,vp){ const ctx=await br.newContext({viewport:vp}); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn',name); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  p.pid=await p.evaluate(()=>G.s.pid); sql(`update players set prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${p.pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500);
  await p.evaluate(()=>{ TOWN.forceHour=3; TOWN.pingEvery=1; TOWN.speed=200; TOWN.enter(); }); await p.waitForTimeout(800); return p; }
(async()=>{ const br=await chromium.launch(); const a=await open(br,'Alice',{width:900,height:700}), b=await open(br,'Bobby',{width:900,height:700});
  await a.waitForTimeout(2500);
  console.log('Alice sees:', await a.evaluate(()=>TOWN.others.map(o=>o.name+'@'+Math.round(o.x)+','+Math.round(o.y)).join(' ')), '| Bobby sees:', await b.evaluate(()=>TOWN.others.map(o=>o.name).join(' ')));
  await b.evaluate(()=>TOWN.walkTo(34,26)); await a.waitForTimeout(3500);
  console.log('Bobby walked; Alice sees him at:', await a.evaluate(()=>TOWN.others.map(o=>Math.floor(o.x/16)+','+Math.floor((o.y-2)/16)).join(' ')));
  await b.click('#townWave'); await b.waitForTimeout(200); await b.evaluate(()=>document.querySelector('#townEmotes button').click()); await a.waitForTimeout(2200);
  console.log('Bobby waved; Alice sees emote:', await a.evaluate(()=>!!(TOWN.others[0]&&TOWN.others[0].emote&&TOWN.others[0].emoteT>0)), '| in-town count chip:', await a.evaluate(()=>document.getElementById('townCount').textContent));
  await a.screenshot({path:SH+'two-players.png'});
  const pt=await a.evaluate(()=>{ const o=TOWN.others[0]; if(!o) return [10,10]; const r=document.getElementById('townCanvas').getBoundingClientRect(); return [r.left+(o.x-TOWN.cam.x)*TOWN.scale, r.top+(o.y-8-TOWN.cam.y)*TOWN.scale]; });
  await a.mouse.click(pt[0],pt[1]); await a.waitForTimeout(1200); console.log('tapping Bobby opens his profile:', await a.evaluate(()=>!document.getElementById('profileOv').hidden&&/Bobby/.test(document.getElementById('profileBody').textContent))); await a.evaluate(()=>UI.closeAll());
  await b.evaluate(()=>TOWN.walkTo(11,26)); await b.waitForTimeout(6000); await a.waitForTimeout(1500);
  console.log('Bobby went into his cabin (' + (await b.evaluate(()=>TOWN.map.id)) + '); Alice still sees him outside:', await a.evaluate(()=>TOWN.others.length>0));
  await b.evaluate(()=>TOWN.exit()); await a.waitForTimeout(14000); console.log('Bobby left town; Alice sees:', await a.evaluate(()=>TOWN.others.length), 'others');
  console.log('errors:', a.errs.concat(b.errs).length?a.errs.concat(b.errs):'none'); await br.close(); })();
