// Clubs in a real browser: start a club, a second player joins, chip in until the Lodge levels up, chat (and get a bad
// message refused), look at the members tab and the weekly race. Screenshots on a phone and a computer.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/club-';
async function player(br,name,vp,mob){ const ctx=await br.newContext({viewport:vp,isMobile:mob,hasTouch:mob,deviceScaleFactor:2}); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn',name); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  p.pid=await p.evaluate(()=>G.s.pid); sql(`update players set coins=400000, prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${p.pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600); return p; }
const click=(p,txt)=>p.evaluate(t=>{ const b=[...document.querySelectorAll('#clubOv button, #confirmOv button')].find(b=>b.offsetParent&&b.textContent.trim().startsWith(t)); if(!b) throw new Error('no button '+t); b.click(); },txt);
(async()=>{ const br=await chromium.launch();
  const a=await player(br,'Captain',{width:390,height:844},true), b=await player(br,'Skipper',{width:1280,height:800},false);
  await a.evaluate(()=>UI.open('menuOv')); await a.waitForTimeout(400); console.log('menu has CLUBS:', await a.evaluate(()=>[...document.querySelectorAll('#menuList .t')].some(t=>t.textContent==='CLUBS')));
  await a.evaluate(()=>UI.open('clubOv')); await a.waitForTimeout(900); await a.screenshot({path:SH+'find-phone.png'});
  await a.fill('#clubName','Bass Bandits'); await click(a,'START A CLUB'); await a.waitForTimeout(400); await click(a,'START IT'); await a.waitForTimeout(1500);
  console.log('created:', await a.evaluate(()=>JSON.stringify({club:G.s.club,coins:G.s.coins})));
  await b.evaluate(()=>UI.open('clubOv')); await b.waitForTimeout(900); await b.screenshot({path:SH+'find-computer.png'});
  await click(b,'JOIN'); await b.waitForTimeout(1500); console.log('joined:', await b.evaluate(()=>JSON.stringify(G.s.club)));
  sql(`update clubs set bank=25000`); await b.evaluate(()=>UI.open('clubOv')); await b.waitForTimeout(900);
  await click(b,'+$10,000'); await b.waitForTimeout(900); await click(a,'+$10,000'); await a.waitForTimeout(900); await a.evaluate(()=>UI.open('clubOv')); await a.waitForTimeout(900);
  await click(a,'+$10,000'); await a.waitForTimeout(700); await click(a,'+$10,000'); await a.waitForTimeout(700); await click(a,'+$10,000'); await a.waitForTimeout(1200);
  console.log('lodge:', await a.evaluate(()=>JSON.stringify({lodge:UI._club().club.lodge,bank:UI._club().club.bank,coins:G.s.coins})));
  sql(`insert into club_scores (week,club,pid,pts) select oc_club_week(now()), club, pid, 1234 from club_members where pid='${a.pid}'; insert into club_scores (week,club,pid,pts) select oc_club_week(now()), club, pid, 310 from club_members where pid='${b.pid}'`);
  await a.evaluate(()=>UI.open('clubOv')); await a.waitForTimeout(1000); await a.screenshot({path:SH+'lodge-phone.png',fullPage:false});
  await b.evaluate(()=>UI.open('clubOv')); await b.waitForTimeout(1000); await b.screenshot({path:SH+'lodge-computer.png'});
  // chat
  await click(a,'CHAT'); await a.waitForTimeout(900); console.log('rules first:', await a.isVisible('.club-rules'), '| can type before agreeing:', await a.isVisible('#clubMsg')); await a.screenshot({path:(process.env.SHOTS||'/home/claude/shots/club-')+'rules.png'}); await click(a,'I AGREE'); await a.waitForTimeout(900); await a.fill('#clubMsg','Anyone want to hit Lake Erie for walleye?'); await a.keyboard.press('Enter'); await a.waitForTimeout(1200);
  await click(b,'CHAT'); await b.waitForTimeout(900); await click(b,'I AGREE'); await b.waitForTimeout(900); await b.fill('#clubMsg','im in, just got a 455 lb marlin'); await b.keyboard.press('Enter'); await b.waitForTimeout(1200);
  await b.waitForTimeout(1500); await b.fill('#clubMsg','add me on snapchat'); await b.keyboard.press('Enter'); await b.waitForTimeout(1200);
  console.log('bad message:', await b.evaluate(()=>document.getElementById('toast').textContent), '| in chat:', await b.evaluate(()=>UI._club().club.chat.some(m=>/snap/.test(m.text))));
  await b.fill('#clubMsg',''); await b.screenshot({path:SH+'chat-computer.png'});
  await a.evaluate(()=>UI.open('clubOv')); await a.waitForTimeout(1200); await a.screenshot({path:SH+'chat-phone.png'});
  console.log('chat seen by A:', await a.evaluate(()=>UI._club().club.chat.filter(m=>m.kind==='say').map(m=>m.name+': '+m.text).join(' | ')));
  await click(a,'MEMBERS'); await a.waitForTimeout(900); await a.screenshot({path:SH+'members-phone.png'});
  console.log('phone overflow:', await a.evaluate(()=>{ const d=document.querySelector('#clubOv .dialog'); return d.scrollWidth>d.clientWidth; }));
  // sell with the Lodge bonus
  sql(`insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${a.pid}','largemouth',8,24,'worm','basslake','day','${a.pid}')`);
  await a.evaluate(()=>G.refresh(true)); await a.waitForTimeout(600); const r=await a.evaluate(()=>NET.me('sell_fish',{p_ids:G.s.fish.map(f=>f.id)})); console.log('sale:', JSON.stringify({total:r.total,clubBonus:r.clubBonus}));
  // profile shows the club
  await b.evaluate(pid=>UI.profile(pid),a.pid); await b.waitForTimeout(1200); console.log('profile club line:', await b.evaluate(()=>/Club: Bass Bandits/.test(document.getElementById('profileBody').textContent)));
  console.log('errors:', a.errs.concat(b.errs).length?a.errs.concat(b.errs):'none'); await br.close(); })();
