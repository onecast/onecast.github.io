// "Still fishing?" after 30 minutes of nonstop fishing with soak bait, in a real browser (computer and phone).
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim().split('\n')[0];
const B='http://localhost:'+(process.env.PORT||8810), Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/still30-';
(async()=>{ const br=await chromium.launch();
  for(const [vp,mob,tag] of [[{width:1280,height:800},false,''],[{width:390,height:844},true,'phone-']]){
  const ctx=await br.newContext({viewport:vp,isMobile:mob,hasTouch:mob,deviceScaleFactor:mob?2:1}), p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn','Steady'+vp.width); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
  const pid=await p.evaluate(()=>G.s.pid);
  sql(`update players set prefs=prefs||'{"tut":99,"pwTip2":true}', play_since=now()-interval '31 minutes', play_last=now()-interval '1 minute' where pid='${pid}'`);
  await p.evaluate(()=>{ UI.closeAll(); return G.refresh(true); }); await p.waitForTimeout(500);
  await p.evaluate(()=>{ G.sel=0; G.cast(); }); await p.waitForTimeout(1500);
  console.log(tag+'after 30 minutes, casting worms shows the box:', await p.isVisible('#stillOv'), '|', await p.textContent('#stillMsg'), '| bait button hidden:', await p.evaluate(()=>document.getElementById('stillBait').hidden));
  await p.screenshot({path:SH+tag+'box.png'});
  const right=await p.evaluate(()=>[...document.querySelectorAll('#stillGrid button')].findIndex(b=>b.getAttribute('aria-label')==='Fish'));
  await p.waitForTimeout(500); await p.click('#stillGrid button:nth-child('+(((right+2)%16)+1)+')'); await p.waitForTimeout(900);
  console.log(' a slip:', await p.textContent('#stillMsg'), '| no wait:', !(await p.evaluate(()=>document.getElementById('stillGrid').classList.contains('locked'))));
  const right2=await p.evaluate(()=>[...document.querySelectorAll('#stillGrid button')].findIndex(b=>b.getAttribute('aria-label')==='Fish'));
  await p.waitForTimeout(500); await p.click('#stillGrid button:nth-child('+(right2+1)+')'); await p.waitForTimeout(1800);
  console.log(' right tap: box gone', !(await p.isVisible('#stillOv')), '| line cast:', await p.evaluate(()=>G.s.lines.length), '|', await p.textContent('#toast'));
  console.log(' errors:', errs.length?errs:'none'); await ctx.close(); }
  await br.close(); })();
