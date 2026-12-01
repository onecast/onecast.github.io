// shared helpers for town screenshots and tests
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b'; exports.sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810); exports.B=B;
exports.open=async function(name,vp,mob,init){ const br=await chromium.launch(); const ctx=await br.newContext({viewport:vp,isMobile:!!mob,hasTouch:!!mob,deviceScaleFactor:mob?2:1}); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource/.test(m.text())) p.errs.push('console: '+m.text()); });
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} }); if(init) await ctx.addInitScript(init);
  await p.goto(B+'/?server='+B+'&key=test'); await p.waitForTimeout(900); await p.fill('#nameIn',name); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  p.pid=await p.evaluate(()=>G.s.pid); exports.sql(`update players set coins=50000, prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${p.pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600); p.br=br; return p; };
