// The people of Harlow in a real browser: everyone is where their day says, meet Gus, give him a catfish, see his
// 2-heart scene and get its reward, open the townsfolk list, and watch him walk out when the shop closes.
const {chromium}=require('playwright');const {execFileSync}=require('child_process');
const DB=process.env.OC_DB||'club_b', sql=q=>execFileSync('su',['postgres','-c','psql -X -At -d '+DB],{input:q,encoding:'utf8'}).trim();
const B='http://localhost:'+(process.env.PORT||8810),Q='/?server='+B+'&key=test', SH=process.env.SHOTS||'/home/claude/shots/people-';
(async()=>{ const br=await chromium.launch(); const ctx=await br.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('onecast.appBannerClosed','1'); localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){} });
  await p.goto(B+Q); await p.waitForTimeout(900); await p.fill('#nameIn','Neighbor'); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  const pid=await p.evaluate(()=>G.s.pid); sql(`update players set coins=1000, prefs=prefs||'{"tut":99,"pwTip2":true}' where pid='${pid}';
    insert into fish (pid,species,lb,inches,bait,spot,period,caught_by) values ('${pid}','channel',4,22,'worm','basslake','day','${pid}'),('${pid}','rainbow',2,16,'worm','basslake','day','${pid}'),('${pid}','bluegill',0.4,7,'worm','basslake','day','${pid}')`);
  await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(600);
  const at=()=>p.evaluate(()=>({m:TOWN.map.id,t:TOWN._.plTile()}));
  async function walk(tx,ty,want){ await p.evaluate(([x,y])=>{ TOWN.speed=420; TOWN.walkTo(x,y); },[tx,ty]); for(let i=0;i<80;i++){ await p.waitForTimeout(100); const a=await at(); if(want?a.m===want:(a.t[0]===tx&&a.t[1]===ty&&!(await p.evaluate(()=>!!TOWN.path)))) break; } await p.waitForTimeout(500); }
  async function talkThrough(max){ const seen=[]; for(let i=0;i<(max||30);i++){ const s=await p.evaluate(()=>{ const t=TOWN._.talk(); return t?{text:t.text,done:t.shown>=t.text.length,pick:[...document.querySelectorAll('#talkPick button')].map(b=>b.textContent)}:null; }); if(!s) break; if(s.pick.length) return {seen,pick:s.pick}; if(s.done&&seen[seen.length-1]!==s.text) seen.push(s.text); await p.keyboard.press('e'); await p.waitForTimeout(120); } return {seen,pick:[]}; }
  const pickBtn=t=>p.evaluate(t=>[...document.querySelectorAll('#talkPick button')].find(b=>b.textContent===t).click(),t);
  await p.evaluate(()=>{ TOWN.forceHour=10; TOWN.npcSpeed=10; TOWN.enter(); }); await p.waitForTimeout(1200);
  console.log('10 AM, who is where:', await p.evaluate(()=>TOWN.PEOPLE.map(id=>id+':'+TOWN.folk[id].m).join(' ')));
  console.log('outside now:', await p.evaluate(()=>TOWN.map.npcs.map(n=>n.id+'@'+Math.floor(n.x/16)+','+Math.floor((n.y-2)/16)+(n.mark?n.mark:'')).join(' ')));
  await walk(38,33); await p.screenshot({path:SH+'harbor.png'});
  // meet Gus at his counter
  await walk(19,16,'baitshop'); await walk(5,6); await p.waitForTimeout(400); console.log('prompt at the counter:', await p.evaluate(()=>document.getElementById('townAct').textContent));
  await p.keyboard.press('e'); await p.waitForTimeout(500); await p.screenshot({path:SH+'meet-gus.png'}); let t=await talkThrough(); console.log('meeting Gus:', t.seen.length, 'lines, last:', JSON.stringify(t.seen[t.seen.length-1])); await p.waitForTimeout(900);
  console.log('met:', await p.evaluate(()=>!!TOWN.friend('gus').t), '| toast:', await p.evaluate(()=>document.getElementById('toast').textContent));
  await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('second talk:', JSON.stringify(t.seen), 'choices:', t.pick.join(' / '));
  await pickBtn('GIVE A GIFT'); await p.waitForTimeout(500); await p.screenshot({path:SH+'gift.png'});
  console.log('gift list:', await p.evaluate(()=>[...document.querySelectorAll('.gift-list .nm')].map(e=>e.textContent).join(', ')));
  await p.evaluate(()=>[...document.querySelectorAll('.gift-list li')].find(l=>/catfish/i.test(l.textContent)).querySelector('button').click()); await p.waitForTimeout(900);
  console.log('after the gift:', await p.evaluate(()=>JSON.stringify({toast:document.getElementById('toast').textContent,says:TOWN._.talk()&&TOWN._.talk().text,pts:TOWN.friend('gus').p,knows:TOWN.friend('gus').k,fishLeft:G.s.fish.length}))); await p.screenshot({path:SH+'gift-thanks.png'});
  await talkThrough(); await p.waitForTimeout(700);
  await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('same day:', t.pick.join(' / ')); await pickBtn('BYE'); await p.waitForTimeout(400);
  // 2 hearts: the scene
  sql(`update players set town=jsonb_set(town,'{h,gus,p}','520') where pid='${pid}'`); await p.evaluate(()=>G.refresh(true)); await p.waitForTimeout(1500);
  console.log('Gus has a ! over his head:', await p.evaluate(()=>TOWN.folk.gus.mark));
  await p.keyboard.press('e'); await p.waitForTimeout(500); await p.screenshot({path:SH+'scene.png'}); t=await talkThrough(40); await p.waitForTimeout(1200);
  console.log('scene:', t.seen.length, 'lines | reward toast:', await p.evaluate(()=>document.getElementById('toast').textContent), '| coins:', await p.evaluate(()=>G.s.coins), '| seen:', await p.evaluate(()=>JSON.stringify(TOWN.friend('gus').e)));
  await p.waitForTimeout(800); await p.keyboard.press('e'); await p.waitForTimeout(400); t=await talkThrough(); console.log('shop choice still there:', t.pick.join(' / ')); await pickBtn('SHOP'); await p.waitForTimeout(500); t=await talkThrough(); await pickBtn('BAIT'); await p.waitForTimeout(400); console.log('bait shop opens:', await p.evaluate(()=>!document.getElementById('baitOv').hidden)); await p.evaluate(()=>UI.closeAll());
  await p.click('#townPeople'); await p.waitForTimeout(500); await p.screenshot({path:SH+'list.png'}); console.log('people list rows:', await p.evaluate(()=>document.querySelectorAll('.people li').length), '| Gus row:', await p.evaluate(()=>[...document.querySelectorAll('.people li')].find(l=>/Gus/.test(l.textContent)).textContent.slice(0,150)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // closing time: Gus walks out
  await p.evaluate(()=>{ TOWN.forceHour=19.5; }); let gone=false; for(let i=0;i<60;i++){ await p.waitForTimeout(250); if(await p.evaluate(()=>TOWN.folk.gus.m!=='baitshop')){ gone=true; break; } }
  console.log('7:30 PM, Gus left the shop:', gone, '| counter now says:'); await walk(5,6); await p.keyboard.press('e'); await p.waitForTimeout(600); console.log('  ', await p.evaluate(()=>TOWN._.talk()&&TOWN._.talk().text)); await talkThrough();
  await walk(5,8,'harlow'); await p.waitForTimeout(600); console.log('Gus on the square:', await p.evaluate(()=>{ const n=TOWN.folk.gus; return n.m+' '+Math.floor(n.x/16)+','+Math.floor((n.y-2)/16); }));
  await walk(30,15); await p.screenshot({path:SH+'evening.png'});
  console.log('errors:', errs.length?errs:'none'); await br.close(); })();
