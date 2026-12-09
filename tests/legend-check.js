// The "tap the legend" check in a real browser: a wrong tap lets it go, the right one lands it; and the admin page can take it back.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim().split('\n')[0];
const B='http://localhost:'+(process.env.PORT||8810), Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/lc-';
(async()=>{ const br=await chromium.launch();
  for(const [vp,mob,tag] of [[{width:1280,height:800},false,''],[{width:390,height:844},true,'phone-']]){
  const ctx=await br.newContext({viewport:vp,isMobile:mob,hasTouch:mob,deviceScaleFactor:mob?2:1}), p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn','Lander'+vp.width); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
  const pid=await p.evaluate(()=>G.s.pid);
  sql(`update players set prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${pid}'`);
  const per=sql(`select oc_period(now() - interval '1 minute', 'America/New_York')`);
  const lid=sql(`insert into legends (season,name,species,lb,spot,bait,period,min_wait,min_line,tier,colors,clue,active) values ('s1','Old Gnasher','pike',61,'basslake','worm','${per}',0,0,'findable','{"b": "#4A4036", "d": "#2E2822", "bel": "#C8B890", "fin": "#3A3028", "spot": "#1A1612"}'::jsonb,'x',true) returning id`);
  sql(`update legends set active=(id=${lid}) where spot='basslake' and owner_pid is null`);
  const hook=async()=>{ await p.evaluate(()=>{ UI.closeAll(); }); console.log('  cast:', JSON.stringify(await p.evaluate(()=>NET.me('cast_line',{p_idx:0,p_bait:'worm'}).then(r=>'ok').catch(e=>e.message)))); sql(`update lines set cast_at=now()-interval '10 minutes', bite_at=now()-interval '1 minute', legend_roll=0, species='bluegill', lb=1 where pid='${pid}' and idx=0`);
    await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(500); for(let i=0;i<120&&await p.evaluate(()=>G.busy||SCENE.busy());i++) await p.waitForTimeout(250); console.log('  busy?', await p.evaluate(()=>[G.busy,SCENE.busy(),!!G.line()].join(','))); await p.evaluate(()=>{ G.sel=0; G.reel(); }); await p.waitForTimeout(1200); };
  await hook();
  console.log(tag+'legend check shows:', await p.isVisible('#legendCheckOv'), '|', await p.textContent('#lcMsg')); await p.screenshot({path:SH+tag+'check.png'});
  const cell=await p.evaluate(()=>[...document.querySelectorAll('#lcGrid button')].findIndex(b=>b.getAttribute('aria-label')==='The legend'));
  await p.waitForTimeout(600); await p.click('#lcGrid button:nth-child('+(((cell+3)%16)+1)+')'); await p.waitForTimeout(2200);
  console.log(' wrong tap:', await p.textContent('#toast'), '| still in the water:', sql(`select owner_pid is null from legends where id=${lid}`));
  await p.waitForTimeout(1500); await hook();
  console.log(' errs so far '+JSON.stringify(errs)+' | second hook: check open', await p.isVisible('#legendCheckOv'), '| toast', await p.textContent('#toast'), '| line row', sql(`select count(*)||' '||coalesce(max(legend_roll)::text,'-') from lines where pid='${pid}'`), '| lcheck', sql(`select lcheck::text from players where pid='${pid}'`));
  const cell2=await p.evaluate(()=>[...document.querySelectorAll('#lcGrid button')].findIndex(b=>b.getAttribute('aria-label')==='The legend'));
  await p.waitForTimeout(600); await p.click('#lcGrid button:nth-child('+(cell2+1)+')'); await p.waitForTimeout(3500);
  console.log(' right tap: owner now', sql(`select owner_pid='${pid}' from legends where id=${lid}`), '| card:', await p.isVisible('#cardOv').catch(()=>'?'), '| in bucket:', await p.evaluate(()=>G.s.fish.some(f=>f.legend)));
  await p.screenshot({path:SH+tag+'landed.png'});
  console.log(' errors:', errs.length?errs:'none');
  if(!mob){ // admin page
    const ap=await ctx.newPage(); const aerr=[]; ap.on('pageerror',e=>aerr.push(e.message)); ap.on('dialog',d=>d.accept());
    await ap.goto(B+'/admin.html?server='+B+'&key=test'); await ap.waitForTimeout(800);
    await ap.evaluate(()=>localStorage.setItem('onecast.admin','oc-admin-testkey')); await ap.reload(); await ap.waitForTimeout(1500);
    await ap.fill('#q','Lander1280'); await ap.click('#find'); await ap.waitForTimeout(1200);
    console.log('admin shows:', (await ap.textContent('#found').catch(()=>'')).replace(/\s+/g,' ').slice(0,160));
    const btn=await ap.$('text=/TAKE LEGENDS BACK/'); console.log('admin button:', !!btn); if(btn){ await btn.click(); await ap.waitForTimeout(1500); }
    console.log('after the admin button: back in the water', sql(`select owner_pid is null from legends where id=${lid}`), '| errors:', aerr.length?aerr:'none');
    await ap.screenshot({path:SH+'admin.png'}); }
  sql(`update legends set active=true where spot='basslake' and id<>${lid}; delete from fish where legend_id=${lid}; delete from legends where id=${lid}`);
  await ctx.close(); }
  await br.close(); })();
