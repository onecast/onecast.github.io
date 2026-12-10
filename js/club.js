/* One Cast clubs and the Lodge. A club is up to 20 anglers. Everyone chips in coins to build the Lodge (each level: fish sell
   1% higher and bites come 1% sooner), every catch scores its weight for the weekly club race, and members can chat.
   The server decides everything, filters the chat and pays the prizes; this page shows it. */
(function(root){
'use strict';
var D=root.OC, A=root.ART, N=root.NET, UI=root.UI, $=function(id){ return document.getElementById(id); };
var data=null, tab='home', q='', pollT=0, lastChatId=0, typing='';
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function G(){ return root.G; }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
function left(ms){ var m=Math.max(0,Math.round(ms/60000)), d=Math.floor(m/1440), h=Math.floor(m%1440/60), mm=m%60; return d?d+'d '+h+'h':h?h+'h '+mm+'m':mm+'m'; }
function ago(t){ var m=(N.now()-Date.parse(t))/60000; return m<1?'now':m<60?Math.floor(m)+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'; }
function cfg(){ return (data&&data.cfg)||D.CLUBS; }
function chatOff(){ var g=G(); return !!(g&&g.s&&g.s.prefs&&g.s.prefs.chatOff); }
function load(){ return N.me('get_club',{p_q:q||null}).then(function(d){ data=d; sync(); return d; }); }
function sync(){ var g=G(); if(g&&g.s&&data) g.s.club=data.club?{id:data.club.id,name:data.club.name,lodge:data.club.lodge,role:data.club.role}:null; }
function act(fn,args,msg){ var g=G(); return N.me(fn,args||{}).then(function(r){ if(r&&r.club!==undefined&&data){ data.club=r.club; sync(); } if(r&&r.coins!=null){ g.s.coins=r.coins; g.renderHUD(); } if(msg) g.toast(msg,2600,'good'); return r; }); }
UI.clubBlurb=function(){ var g=G(), c=g&&g.s&&g.s.club; return c?c.name+' · Lodge level '+c.lodge:'Team up, build a Lodge, win the weekly race'; };

/* ---- the Lodge picture: it grows with every level ---- */
function lodgeCanvas(lvl){
  var W=96,H=54,c=document.createElement('canvas'); c.width=W; c.height=H; c.className='px club-lodge'; var x=c.getContext('2d');
  function r(a,b,w,h,col){ x.fillStyle=col; x.fillRect(a,b,w,h); }
  r(0,0,W,H,'#1B2F55'); r(0,0,W,20,'#16264A');                                    // dusk sky
  [[8,6],[22,3],[40,8],[63,4],[80,9],[90,3]].forEach(function(s){ r(s[0],s[1],1,1,'#EAF5FF'); });
  r(0,34,W,20,'#1E4A2A'); r(0,34,W,1,'#2E6A3A');                                   // grass
  r(0,46,W,8,'#1D5A7A'); r(0,46,W,1,'#3A86A8');                                    // the lake in front
  function tree(tx,th){ r(tx+2,34-3,2,4,'#3A2A18'); for(var i=0;i<th;i++){ var w=2+Math.floor(i*0.9); r(tx+3-Math.floor(w/2),34-3-th+i,w,1,i%3===0?'#1E5A2E':'#174A26'); } }
  tree(2,14); tree(84,16); if(lvl<4) tree(12,10); tree(74,11);
  var G1='#6A4A2A',G2='#523820',RF='#8A2E2E',RF2='#6A2020',WN=lvl>=1?'#FFD86A':'#2A3A5A';
  if(lvl===0){                                                                     // campsite: a tent and a fire
    for(var i=0;i<9;i++) r(40-i,25+i,2+i*2,1,i%2?'#C8A050':'#B08A3A'); r(40,29,2,5,'#3A2A18');
    r(58,31,6,2,'#3A2A18'); r(60,28,2,3,'#FF9A3A'); r(60,27,1,1,'#FFD86A'); r(61,29,1,1,'#FFD86A');
  } else {
    var bw=[0,22,30,38,50,60][lvl], bh=[0,10,11,18,20,24][lvl], bx=Math.round((W-bw)/2), by=34-bh;
    r(bx,by,bw,bh,G1); for(var y=by+2;y<34;y+=3) r(bx,y,bw,1,G2);                  // log walls
    for(i=0;i<8;i++) r(bx-2+i,by-1-i<by-8?by-8:by-1-i,bw+4-i*2,1,i%2?RF:RF2);       // roof
    r(bx-2,by-1,bw+4,1,RF2);
    r(bx+Math.floor(bw/2)-2,34-7,4,7,'#3A2414'); r(bx+Math.floor(bw/2)+1,34-4,1,1,'#FFC94A'); // door
    var wins=[[],[[4,4]],[[4,4],[bw-8,4]],[[4,4],[bw-8,4],[4,11],[bw-8,11]],[[4,4],[bw-8,4],[14,4],[bw-18,4],[4,12],[bw-8,12]],[[4,4],[bw-8,4],[14,4],[bw-18,4],[4,13],[bw-8,13],[14,13],[bw-18,13]]][lvl];
    wins.forEach(function(w){ r(bx+w[0],by+w[1],4,4,WN); r(bx+w[0]+2,by+w[1],1,4,G2); });
    if(lvl>=2){ r(bx+bw-7,by-9,3,7,'#5A5A62'); r(bx+bw-7,by-10,3,1,'#3A3A42'); r(bx+bw-6,by-13,1,2,'rgba(220,230,240,0.5)'); } // chimney
    if(lvl>=3){ r(bx-3,33,bw+6,1,'#8A6A3A'); for(i=bx-2;i<bx+bw+3;i+=4) r(i,30,1,3,'#8A6A3A'); r(bx-3,30,bw+6,1,'#8A6A3A'); } // porch rail
    if(lvl>=4){ r(40,40,14,2,'#7A5A30'); r(42,42,1,6,'#523820'); r(51,42,1,6,'#523820'); r(46,36,3,4,'#7A5A30');   // dock
      r(bx-6,by-10,1,24,'#C8D0D8'); r(bx-5,by-10,6,4,'#FFC94A'); }                 // flag
    if(lvl>=5){ r(bx+Math.floor(bw/2)-7,by-6,14,5,'#FFC94A'); r(bx+Math.floor(bw/2)-5,by-5,8,3,'#2F7C9A'); r(bx+Math.floor(bw/2)+3,by-4,2,1,'#FFC94A'); // the golden fish sign
      r(56,43,10,2,'#C8D0D8'); r(58,41,5,2,'#C8D0D8'); }                           // a boat at the dock
  }
  return c;
}
UI.lodgeCanvas=lodgeCanvas;

/* ---- not in a club: find one or start one ---- */
function renderFind(body){
  var g=G(), c=cfg();
  body.appendChild(el('div','derby-box','<b style="color:var(--gold)">WHY JOIN A CLUB?</b><ul class="derby-rules"><li>Build a <b>Lodge</b> together. Each level makes your fish sell for <b>1% more</b> and bites come <b>1% sooner</b> (up to 5%).</li><li>Every fish you catch scores its weight for your club. The <b>top 3 clubs each week</b> win '+D.money(c.prizes[0])+', '+D.money(c.prizes[1])+' and '+D.money(c.prizes[2])+' for every member who scored.</li><li>Chat with your club.</li></ul>'));
  var mk=el('div','club-make'); var inp=el('input'); inp.type='text'; inp.maxLength=20; inp.placeholder='Club name'; inp.id='clubName'; inp.autocomplete='off';
  mk.appendChild(inp); mk.appendChild(btn('pbtn gold','START A CLUB · '+D.money(c.create),function(){ var nm=inp.value.trim(); if(nm.length<3){ g.toast('Type a club name first (3 to 20 letters).',2600); return; }
    UI.confirm({title:'START "'+nm.toUpperCase()+'"?',note:'It costs '+D.money(c.create)+'. You will be the leader.',yes:'START IT',no:'NOT NOW',danger:false}).then(function(v){ if(!v){ UI.open('clubOv'); return; } act('club_create',{p_name:nm,p_open:true},'Your club is open!').then(function(){ tab='home'; UI.open('clubOv'); }).catch(function(e){ UI.open('clubOv'); g.fail(e); }); }); }));
  body.appendChild(el('div','gear-group','START YOUR OWN')); body.appendChild(mk);
  body.appendChild(el('div','gear-group','JOIN A CLUB'));
  var sr=el('div','club-make'); var si=el('input'); si.type='search'; si.placeholder='Search clubs'; si.value=q; si.maxLength=20; sr.appendChild(si);
  sr.appendChild(btn('pbtn','SEARCH',function(){ q=si.value.trim(); render(); })); si.onkeydown=function(e){ if(e.key==='Enter'){ q=si.value.trim(); render(); } }; body.appendChild(sr);
  var ul=el('ul','club-list'); if(!data.list.length) ul.appendChild(el('li','empty',q?'No club with that name.':'No clubs yet. Start the first one!'));
  data.list.forEach(function(k){ var li=el('li'), full=k.members>=c.max, asked=data.requested.indexOf(k.id)>=0;
    li.appendChild(lodgeMini(k.lodge));
    li.appendChild(el('div','ci','<div class="cn">'+esc(k.name)+(k.wins?' <span class="tag gold">'+k.wins+' WIN'+(k.wins>1?'S':'')+'</span>':'')+'</div><div class="cs">'+k.members+'/'+c.max+' members · Lodge level '+k.lodge+' · '+Number(k.pts).toLocaleString()+' lb this week'+(k.motto?'<br><i>'+esc(k.motto)+'</i>':'')+'</div>'));
    var b=btn('pbtn'+(full||asked?'':' gold'),full?'FULL':asked?'ASKED':k.open?'JOIN':'ASK TO JOIN',function(){ act('club_join',{p_club:k.id}).then(function(r){ if(r.requested){ g.toast('Request sent. The leader has to let you in.',3200,'good'); data.requested.push(k.id); render(); } else { g.toast('Welcome to '+k.name+'!',3000,'good'); tab='home'; render(); } }).catch(g.fail); }); b.disabled=full||asked; li.appendChild(b); ul.appendChild(li); });
  body.appendChild(ul);
  board(body);
}
function lodgeMini(lvl){ var c=lodgeCanvas(lvl); c.className='px club-mini'; return c; }

/* ---- the weekly race ---- */
function board(body){
  var c=cfg(), g=G();
  body.appendChild(el('div','gear-group','THIS WEEK\'S CLUB RACE · ends in '+left(Date.parse(data.endsAt)-N.now())));
  var ol=el('ol','derby-board'); if(!data.board.length) ol.appendChild(el('li','gap','No club has scored yet this week.'));
  data.board.forEach(function(r){ var li=el('li',data.club&&r.id===data.club.id?'me':''); li.innerHTML='<span class="rk">#'+r.rank+'</span><span class="nm">'+esc(r.name)+' <small>'+r.members+' members · Lodge '+r.lodge+'</small></span><span class="lb">'+Number(r.pts).toLocaleString()+' lb</span>'; ol.appendChild(li); });
  body.appendChild(ol);
  body.appendChild(el('div','derby-box','<ul class="derby-rules"><li>Every fish a member keeps scores <b>its weight in pounds</b> (up to '+c.fishCap+' per fish).</li><li>The race runs <b>Monday to Sunday</b> (US Eastern time), then starts over.</li><li>Every member who scored at least <b>'+c.minPts+' lb</b> that week and is still in the club gets the prize.</li></ul><div class="derby-prizes"><div><b>1ST</b>'+D.money(c.prizes[0])+'<small>each</small></div><div><b>2ND</b>'+D.money(c.prizes[1])+'<small>each</small></div><div><b>3RD</b>'+D.money(c.prizes[2])+'<small>each</small></div></div>'));
  if(data.last&&data.last.results&&data.last.results.length){ body.appendChild(el('div','gear-group','LAST WEEK'));
    body.appendChild(el('div','derby-box','<ol class="derby-board">'+data.last.results.slice(0,3).map(function(r){ return '<li><span class="rk">#'+r.rank+'</span><span class="nm">'+esc(r.name)+'</span><span class="lb">'+Number(r.pts).toLocaleString()+' lb</span></li>'; }).join('')+'</ol>')); }
}

/* ---- in a club ---- */
function renderHome(body){
  var k=data.club, c=cfg(), g=G(), names=D.LODGE_NAMES;
  var head=el('div','club-head'); head.appendChild(lodgeCanvas(k.lodge));
  head.appendChild(el('div',null,'<div class="derby-sp">'+esc(k.name.toUpperCase())+(k.wins?' <span class="tag gold">'+k.wins+' WIN'+(k.wins>1?'S':'')+'</span>':'')+'</div>'+(k.motto?'<div class="club-motto">"'+esc(k.motto)+'"</div>':'')+
    '<div class="derby-when">'+esc(names[k.lodge])+' · Lodge level '+k.lodge+' of 5</div><div class="note">'+(k.lodge?'Everyone in the club sells fish for <b>'+k.lodge+'% more</b> and gets bites <b>'+k.lodge+'% sooner</b>.':'Build the Lodge to level 1 and everyone sells fish for <b>1% more</b> and gets bites <b>1% sooner</b>.')+'</div>'));
  body.appendChild(head);
  body.appendChild(el('div','derby-me','This week: <b>'+Number(k.pts).toLocaleString()+' lb</b> · your club is <b>#'+k.rank+'</b>'+(k.rank<=3&&k.pts>0?' (in the money!)':'')+' · ends in '+left(Date.parse(data.endsAt)-N.now())));
  body.appendChild(el('div','gear-group','BUILD THE LODGE'));
  var box=el('div','derby-box');
  if(k.next==null) box.innerHTML='The Lodge is <b style="color:var(--gold)">fully built</b>. Nice work, everyone.';
  else { var pct=Math.min(100,Math.round(100*k.bank/k.next));
    box.innerHTML='<div>Next: <b style="color:var(--gold)">'+esc(names[k.lodge+1])+'</b> (level '+(k.lodge+1)+': fish sell '+(k.lodge+1)+'% higher, bites '+(k.lodge+1)+'% sooner)</div><div class="club-bar"><span style="width:'+pct+'%"></span></div><div>'+D.money(k.bank)+' of '+D.money(k.next)+' · '+D.money(k.next-k.bank)+' to go</div>';
    var row=el('div','club-give'); [1000,10000,100000,1000000].forEach(function(a){ if(a>k.next) return; var b=btn('pbtn gold','+'+D.money(a),function(){ give(a); }); b.disabled=g.s.coins<Math.min(a,k.next-k.bank); row.appendChild(b); });
    row.appendChild(btn('pbtn','OTHER',function(){ var v=prompt('How much do you want to chip in? (You have '+D.money(g.s.coins)+')','5000'); if(v==null) return; v=parseInt(String(v).replace(/[^0-9]/g,''),10); if(v) give(v); }));
    box.appendChild(row); box.appendChild(el('div','note','Coins you chip in stay in the Lodge for good. You have '+D.money(g.s.coins)+'.')); }
  body.appendChild(box);
  board(body);
  var foot=el('div','reset-row');
  if(k.role==='leader'){ foot.appendChild(btn('pbtn',k.open?'ANYONE CAN JOIN: ON':'ANYONE CAN JOIN: OFF',function(){ act('club_set',{p_open:!k.open,p_motto:k.motto}).then(render).catch(g.fail); }));
    foot.appendChild(btn('pbtn','SET MOTTO',function(){ var v=prompt('Club motto (up to 60 letters):',k.motto||''); if(v==null) return; act('club_set',{p_open:k.open,p_motto:v},'Motto saved.').then(render).catch(g.fail); })); }
  foot.appendChild(btn('pbtn danger','LEAVE CLUB',function(){ UI.confirm({title:'LEAVE '+k.name.toUpperCase()+'?',note:(k.members.length===1?'You are the last member, so the club will close for good.':k.role==='leader'?'Someone else will become the leader.':'You lose the Lodge bonus.')+' Coins you chipped in stay with the club.',yes:'LEAVE',no:'STAY'}).then(function(v){ if(!v){ UI.open('clubOv'); return; } act('club_leave',{}).then(function(){ data=null; tab='home'; UI.open('clubOv'); }).catch(function(e){ UI.open('clubOv'); g.fail(e); }); }); }));
  body.appendChild(foot);
}
function give(a){ var g=G(); act('club_donate',{p_amount:a}).then(function(r){ g.toast(r.levelUp?'THE LODGE LEVELED UP! It is now level '+r.club.lodge+'.':'You chipped in '+D.money(r.gave)+'.',r.levelUp?4200:2400,'good'); if(r.levelUp&&root.NATIVE) root.NATIVE.buzz('big'); render(); }).catch(g.fail); }

function renderMembers(body){
  var k=data.club, g=G(), me=g.s.pid;
  if(k.requests&&k.requests.length){ body.appendChild(el('div','gear-group','WANT TO JOIN ('+k.requests.length+')'));
    var rq=el('ul','club-list'); k.requests.forEach(function(r){ var li=el('li'); li.appendChild(el('div','ci','<div class="cn"><a href="#" data-pid="'+r.pid+'">'+esc(r.name)+'</a><small>#'+r.tag+'</small></div><div class="cs">'+(r.catches||0)+' catches</div>'));
      var bx=el('div','club-btns'); bx.appendChild(btn('pbtn gold','LET IN',function(){ act('club_respond',{p_target:r.pid,p_accept:true}).then(render).catch(g.fail); })); bx.appendChild(btn('pbtn','NO',function(){ act('club_respond',{p_target:r.pid,p_accept:false}).then(render).catch(g.fail); })); li.appendChild(bx); rq.appendChild(li); });
    body.appendChild(rq); }
  body.appendChild(el('div','gear-group','MEMBERS ('+k.members.length+' of '+k.max+')'));
  var ul=el('ul','club-list');
  k.members.slice().sort(function(a,b){ return b.pts-a.pts; }).forEach(function(m){ var li=el('li',m.pid===me?'me':'');
    li.appendChild(el('div','ci','<div class="cn"><span class="dot'+(m.online?' on':'')+'"></span><a href="#" data-pid="'+m.pid+'">'+esc(m.name)+'</a><small>#'+m.tag+'</small>'+(m.role!=='member'?' <span class="tag'+(m.role==='leader'?' gold':'')+'">'+m.role.toUpperCase()+'</span>':'')+'</div><div class="cs">'+Number(m.pts).toLocaleString()+' lb this week · chipped in '+D.money(m.donated)+'</div>'));
    var bx=el('div','club-btns');
    if(m.pid!==me&&k.role==='leader'){ bx.appendChild(btn('pbtn',m.role==='officer'?'MAKE MEMBER':'MAKE OFFICER',function(){ act('club_role',{p_target:m.pid,p_role:m.role==='officer'?'member':'officer'}).then(render).catch(g.fail); }));
      bx.appendChild(btn('pbtn','MAKE LEADER',function(){ UI.confirm({title:'MAKE '+m.name.toUpperCase()+' THE LEADER?',note:'You become an officer.',yes:'YES',no:'NO',danger:false}).then(function(v){ UI.open('clubOv'); if(v) act('club_role',{p_target:m.pid,p_role:'leader'}).then(render).catch(g.fail); }); })); }
    if(m.pid!==me&&(k.role==='leader'||(k.role==='officer'&&m.role==='member'))) bx.appendChild(btn('pbtn danger','REMOVE',function(){ UI.confirm({title:'REMOVE '+m.name.toUpperCase()+'?',note:'They can ask to join again later.',yes:'REMOVE',no:'KEEP'}).then(function(v){ UI.open('clubOv'); if(v) act('club_kick',{p_target:m.pid}).then(render).catch(g.fail); }); }));
    if(bx.children.length) li.appendChild(bx); ul.appendChild(li); });
  body.appendChild(ul);
  body.appendChild(el('p','note','Officers can let people in, remove members and take down chat messages. Only the leader picks officers.'));
}

function renderChat(body){
  var k=data.club, g=G(), me=g.s.pid, mod=k.role==='leader'||k.role==='officer';
  if(chatOff()){ body.appendChild(el('div','empty','Club chat is turned off on this account.')); body.appendChild(btn('pbtn','TURN CHAT ON',function(){ setChat(false); })); return; }
  var log=el('div','club-chat'); log.id='clubLog';
  if(!k.chat.length) log.appendChild(el('div','note','Nobody has said anything yet. Say hi!'));
  k.chat.forEach(function(m){ var row=el('div','cm'+(m.kind==='note'?' sys':m.pid===me?' mine':''));
    if(m.kind==='note') row.innerHTML=esc(m.text);
    else { row.innerHTML='<span class="who">'+esc(m.name)+'</span> <span class="tx">'+esc(m.text)+'</span> <span class="when">'+ago(m.at)+'</span>';
      if(m.pid===me||mod){ var d=btn('cx','X',function(){ act('club_chat_delete',{p_id:m.id}).then(render).catch(g.fail); }); d.title='Take this message down'; d.setAttribute('aria-label','Take this message down'); row.appendChild(d); }
      if(m.pid!==me){ var rp=btn('cx','!',function(){ UI.confirm({title:'REPORT THIS MESSAGE?',note:'"'+m.text+'" by '+m.name+'. It goes to the game\'s admin.',yes:'REPORT',no:'CANCEL'}).then(function(v){ UI.open('clubOv'); if(v) act('club_chat_report',{p_id:m.id},'Reported. Thank you.').catch(g.fail); }); }); rp.title='Report this message'; rp.setAttribute('aria-label','Report this message'); row.appendChild(rp); } }
    log.appendChild(row); });
  body.appendChild(log);
  // before anyone's first message: the chat rules, which they have to agree to (Apple requires this for apps with chat)
  if(!(g.s.prefs&&g.s.prefs.chatRules)){ var rules=el('div','club-rules','<b>CLUB CHAT RULES</b><ul><li>Be kind. No bullying, no swearing, nothing mean or gross.</li><li>Never share your real name, phone number, address, school, photos or social media, and never ask anyone for theirs.</li><li>Do not try to meet up with anyone from the game.</li><li>Tap <b>!</b> to report a message. Block anyone from their profile.</li></ul><p>Breaking the rules gets your messages taken down, your chat turned off, or your account banned.</p>');
    rules.appendChild(btn('pbtn gold','I AGREE',function(){ g.prefs({chatRules:1}); render(true); })); body.appendChild(rules); return; }
  var form=el('form','club-say'); var inp=el('input'); inp.type='text'; inp.maxLength=140; inp.placeholder=data.muted?'You are muted in chat':'Say something to your club'; inp.id='clubMsg'; inp.autocomplete='off'; inp.value=typing; inp.disabled=!!data.muted; inp.oninput=function(){ typing=inp.value; };
  var send=el('button','pbtn gold','SEND'); send.type='submit'; send.disabled=!!data.muted; form.appendChild(inp); form.appendChild(send);
  form.onsubmit=function(e){ e.preventDefault(); var t=inp.value.trim(); if(!t) return; send.disabled=true; act('club_chat_send',{p_text:t}).then(function(){ typing=''; render(true); }).catch(function(err){ send.disabled=false; g.fail(err); }); };
  body.appendChild(form);
  body.appendChild(el('p','note','Be kind. Never share your real name, phone number, address, school or social media. Tap <b>!</b> to report a message, or block someone from their profile.'));
  body.appendChild(btn('pbtn','TURN CHAT OFF',function(){ setChat(true); }));
  setTimeout(function(){ log.scrollTop=log.scrollHeight; },0);
  lastChatId=k.chat.length?k.chat[k.chat.length-1].id:0; try{ localStorage.setItem('onecast.clubSeen',String(lastChatId)); }catch(e){}
}
function setChat(off){ var g=G(); g.s.prefs.chatOff=off; N.me('set_prefs',{p_prefs:{chatOff:off}}).catch(function(){}); render(); }

function render(keepFocus){
  var body=$('clubBody'); if(!data) body.innerHTML='<p class="note">Loading clubs...</p>';
  return load().then(function(d){ var g=G(); body.innerHTML='';
    if(!d.club){ renderFind(body); }
    else { var tabs=el('div','tabs'); [['home','LODGE'],['members','MEMBERS'+(d.club.requests&&d.club.requests.length?' ('+d.club.requests.length+')':'')],['chat','CHAT']].forEach(function(t){ var b=btn(null,t[1],function(){ tab=t[0]; render(); }); b.setAttribute('aria-pressed',String(tab===t[0])); tabs.appendChild(b); });
      body.appendChild(tabs);
      (tab==='members'?renderMembers:tab==='chat'?renderChat:renderHome)(body);
      if(keepFocus&&$('clubMsg')) $('clubMsg').focus(); }
    body.querySelectorAll('a[data-pid]').forEach(function(a){ a.onclick=function(e){ e.preventDefault(); UI.profile(a.getAttribute('data-pid')); }; });
    if(g.renderHUD) g.renderHUD();
  }).catch(function(e){ body.innerHTML='<div class="empty">'+esc(e.message)+'</div>'; });
}
UI.RENDER.clubOv=function(){ render(); clearInterval(pollT); pollT=setInterval(function(){ var ov=$('clubOv'); if(!ov||ov.hidden){ clearInterval(pollT); return; }
  if(data&&data.club&&tab==='chat'&&!chatOff()&&document.activeElement&&document.activeElement.id==='clubMsg') { load().then(function(){ var k=data.club; if(k&&k.chat.length&&k.chat[k.chat.length-1].id!==lastChatId) render(true); }).catch(function(){}); }
  else if(data&&data.club&&tab==='chat') render(); },8000); };
UI._club=function(){ return data; };
})(typeof window!=='undefined'?window:this);
