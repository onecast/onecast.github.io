// The What's New box: a player from before the update sees it once (not again after a reload, nor on another device); a brand-new player never does.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810), Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/wn-';
async function page(br,vp,mob,id){ const ctx=await br.newContext({viewport:vp,isMobile:!!mob,hasTouch:!!mob,deviceScaleFactor:mob?2:1}), p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(id=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); if(id&&!localStorage.getItem('onecast.id')) localStorage.setItem('onecast.id',id); }catch(e){} },id||null); return p; }
(async()=>{ const br=await chromium.launch();
  for(const [vp,mob,tag] of [[{width:1280,height:800},false,''],[{width:390,height:844},true,'phone-']]){
    let p=await page(br,vp,mob); await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn','Newbie'+vp.width); await p.keyboard.press('Enter'); await p.waitForTimeout(3200);
    console.log(tag+'brand-new player sees the box:', await p.isVisible('#whatsNewOv'), '| sees the Christmas page:', await p.isVisible('#eventOv'));
    const id=await p.evaluate(()=>localStorage.getItem('onecast.id')), pid=JSON.parse(id).pid; console.log(' errors:',p.errs.length?p.errs:'none'); await p.context().close();
    // the same account as a player from before the update: has caught fish and never seen the box
    sql(`update players set journal='{"bluegill":{"n":3,"best":1.2}}', prefs=(prefs - 'news2026dec')||'{"tut":99,"pwTip2":true}' where pid='${pid}'`);
    p=await page(br,vp,mob,id); await p.goto(B+Q); await p.waitForTimeout(3200);
    console.log(tag+'returning player sees the box:', await p.isVisible('#whatsNewOv'), '| Christmas page hidden:', !(await p.isVisible('#eventOv')));
    console.log(' sections:', await p.$$eval('#whatsNewBody .wn-h',e=>e.map(x=>x.textContent).join(' | ')), '| buttons:', await p.$$eval('#whatsNewBody button',e=>e.map(x=>x.textContent).join(' | ')));
    await p.screenshot({path:SH+tag+'top.png'}); await p.evaluate(()=>document.querySelector('#whatsNewOv .dialog').scrollTo(0,9999)); await p.waitForTimeout(200); await p.screenshot({path:SH+tag+'bottom.png'});
    await p.evaluate(()=>[...document.querySelectorAll('#whatsNewBody button')].find(b=>/PRESENT|CHRISTMAS/.test(b.textContent)).click()); await p.waitForTimeout(700);
    console.log(' the Christmas button opens the presents:', await p.isVisible('#eventOv'), '| saved on the account:', sql(`select prefs->>'news2026dec' from players where pid='${pid}'`));
    await p.reload(); await p.waitForTimeout(3200); console.log(' after a reload, shown again:', await p.isVisible('#whatsNewOv'));
    await p.evaluate(()=>{ UI.open('whatsNewOv'); }); await p.waitForTimeout(400); await p.evaluate(()=>[...document.querySelectorAll('#whatsNewBody button')].find(b=>/HARLOW/.test(b.textContent)).click()); await p.waitForTimeout(1500);
    console.log(' GO TO HARLOW walks into town:', await p.evaluate(()=>!!(TOWN&&TOWN.on))); console.log(' errors:',p.errs.length?p.errs:'none'); await p.context().close();
    p=await page(br,vp,mob,id); await p.goto(B+Q); await p.waitForTimeout(3200); console.log(tag+'on another device, shown again:', await p.isVisible('#whatsNewOv'), '| errors:', p.errs.length?p.errs:'none'); await p.context().close();
  }
  await br.close(); })();
