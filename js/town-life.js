/* One Cast: life in Harlow. The people walking around on their daily rounds, talking to them, friendship hearts,
   giving fish as gifts, story scenes, and what the things in town do (shops, the notice board, the mailbox).
   The engine is town.js, the maps are town-maps.js and the people are town-people.js. The server keeps the scores. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, A=root.ART, N=root.NET, UI=root.UI, TS=16;
function G(){ return root.G; }
function $(id){ return document.getElementById(id); }
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function st(){ var g=G(); return (g&&g.s&&g.s.town)||{}; }
function fr(id){ return (st().h||{})[id]||null; }
function setTown(t){ var g=G(); if(t&&g&&g.s) g.s.town=t; }
TW.state=st; TW.friend=fr;
TW.hearts=function(id){ var f=fr(id); return f?Math.floor((f.p||0)/D.TOWN.heart):0; };
function heartsHtml(id){ var h=TW.hearts(id), s=''; for(var i=0;i<D.TOWN.maxHearts;i++) s+='<i class="hrt'+(i<h?' on':'')+'"></i>'; return s; }
function who(id){ var P=TW.NPC[id]; return {name:P.name,look:P.look,html:fr(id)?heartsHtml(id):''}; }
function me(){ var g=G(); return {name:g.s.name,look:TW.look}; }
TW.keeper=function(id){ return TW.NPC[id]?who(id):null; };
function day(){ return G().s.townDay; }
function pick(list,seed){ return list[Math.floor(A.hash(seed)*list.length)%list.length]; }
function dayNum(){ var d=day()||'2026-01-01'; return +d.replace(/-/g,''); }

/* ---------- a panel over the town (lists, pickers) ---------- */
TW.panel=function(title,build){ var p=$('townPanel'); p.innerHTML=''; var d=el('div','dialog wide'), head=el('div','d-head','<h2 class="d-title">'+esc(title)+'</h2>'), x=el('button','x','X'); x.type='button'; x.setAttribute('aria-label','Close'); x.onclick=TW.closePanel; head.appendChild(x); d.appendChild(head);
  var body=el('div','town-pbody'); d.appendChild(body); p.appendChild(d); p.hidden=false; p.onclick=function(e){ if(e.target===p) TW.closePanel(); }; build(body); TW.busyPanel=true; return body; };
TW.closePanel=function(){ $('townPanel').hidden=true; $('townPanel').innerHTML=''; TW.busyPanel=false; };
function toast(msg,kind){ G().toast(msg,3000,kind||'good'); }

/* ---------- where everybody is ---------- */
var folk={}, checkT=0;
TW.folk=folk;
function slot(id,hour){ var n=TW.NPC[id], s=typeof n.sched==='function'?n.sched():n.sched, cur=s[s.length-1]; for(var i=0;i<s.length;i++){ if(hour>=s[i][0]) cur=s[i]; else break; } return cur; }
TW.slot=slot;
function feet(tx,ty){ return [tx*TS+TS/2,ty*TS+12]; }
function tileOf(n){ return [Math.floor(n.x/TS),Math.floor((n.y-2)/TS)]; }
function hourNow(){ return TW.forceHour!=null?TW.forceHour:TW.hour(); }
/* the tile where someone walks in or out of a map when going to or from another one */
function gate(mapId,other){ var m=TW._.built()[mapId]||TW.build(mapId); if(!m) return null;
  if(m.indoor){ var d=m.doors[0]; return d?[d.x,d.y-1]:null; }
  for(var i=0;i<m.doors.length;i++) if(m.doors[i].to===other) return [m.doors[i].x,m.doors[i].y+1];
  return [38,7]; }                                            // "home": up the north road
function ensure(id){ if(folk[id]) return folk[id]; var P=TW.NPC[id], s=slot(id,hourNow()), f=s[1]==='off'?[0,0]:feet(s[2],s[3]);
  return (folk[id]={id:id,name:P.name,look:P.look,m:s[1],x:f[0],y:f[1],dir:s[4]||0,home:s[4]||0,anim:0,moving:false,path:null,then:null,key:s.join(','),glance:3+Math.random()*5}); }
function present(){ var m=TW.map; if(!m) return; m.npcs=TW.PEOPLE.map(ensure).filter(function(n){ return n.m===m.id; }); m.npcs.forEach(function(n){ n.hidden=false; n.mark=markFor(n.id); }); }
function markFor(id){ var f=fr(id); if(!f||!f.t) return '!'; return nextEvent(id)?'!':null; }
function walk(n,to,then){ var m=TW.map, t=tileOf(n), path=TW.route(m,t[0],t[1],function(x,y){ return x===to[0]&&y===to[1]; }); if(!path){ then&&then(); return; } n.path=path; n.then=then||null; }
function retarget(n){ var s=slot(n.id,hourNow()), key=s.join(','); if(key===n.key&&!n.lost) return; n.key=key; n.lost=false;
  var here=TW.map&&TW.map.id, dest=s[1], spot=dest==='off'?null:[s[2],s[3]], face=s[4]||0;
  var land=function(){ n.m=dest; n.path=null; n.moving=false; if(spot){ var f=feet(spot[0],spot[1]); n.x=f[0]; n.y=f[1]; } n.dir=n.home=face; present(); };
  if(n.m===here&&dest===here){ n.home=face; walk(n,spot,function(){ n.dir=face; }); }
  else if(n.m===here){ var out=gate(here,dest); if(out) walk(n,out,land); else land(); }                       // leaving the map you are on
  else if(dest===here){ var inn=gate(here,n.m==='off'?null:n.m); n.m=here; if(inn){ var f2=feet(inn[0],inn[1]); n.x=f2[0]; n.y=f2[1]; } n.home=face; present(); walk(n,spot,function(){ n.dir=face; }); }
  else land(); }
TW.onMap=function(m){ TW.PEOPLE.forEach(function(id){ var n=ensure(id); n.path=null; n.moving=false; n.lost=true; var s=slot(id,hourNow()); n.m=s[1]; if(s[1]!=='off'){ var f=feet(s[2],s[3]); n.x=f[0]; n.y=f[1]; } n.dir=n.home=s[4]||0; n.key=s.join(','); n.lost=false; }); present(); };
TW.tick=function(dt){ var m=TW.map; if(!m) return;
  checkT-=dt; if(checkT<=0){ checkT=1; TW.PEOPLE.forEach(function(id){ retarget(ensure(id)); }); m.npcs.forEach(function(n){ n.mark=n.flash||markFor(n.id); }); }
  for(var i=0;i<m.npcs.length;i++){ var n=m.npcs[i];
    if(n.stopT>0){ n.stopT-=dt; n.moving=false; continue; }
    if(n.flashT>0){ n.flashT-=dt; if(n.flashT<=0) n.flash=null; }
    if(n.path&&n.path.length){ var node=n.path[0], g=feet(node[0],node[1]), pt=TW._.plTile();
      if(pt[0]===node[0]&&pt[1]===node[1]&&!n.ghost){ n.moving=false; n.wait=(n.wait||0)+dt;                      // you are in the way: wait a moment, then go around (or squeeze past)
        if(n.wait>1.2){ n.wait=0; var end=n.path[n.path.length-1], t0=tileOf(n), alt=TW.route(m,t0[0],t0[1],function(x,y){ return x===end[0]&&y===end[1]; },function(x,y){ return x===pt[0]&&y===pt[1]; }); if(alt&&alt.length) n.path=alt; else n.ghost=true; }
        continue; }
      n.wait=0;
      var dx=g[0]-n.x, dy=g[1]-n.y, dl=Math.hypot(dx,dy), sp=Math.min(dl,36*dt*(TW.npcSpeed||1));
      if(dl<0.5){ n.path.shift(); n.ghost=false; if(!n.path.length){ n.moving=false; var f=n.then; n.then=null; n.path=null; if(f) f(); } }
      else { n.x+=dx/dl*sp; n.y+=dy/dl*sp; n.dir=Math.abs(dx)>Math.abs(dy)?(dx<0?1:2):(dy<0?3:0); n.moving=true; n.anim=(n.anim||0)+dt*7; } }
    else { n.moving=false; n.glance-=dt; if(n.glance<=0){ if(n.dir===n.home){ n.dir=[0,1,2,0][Math.floor(Math.random()*4)]; n.glance=1.2+Math.random(); } else { n.dir=n.home; n.glance=4+Math.random()*7; } } }
  } };

/* ---------- talking, gifts and scenes ---------- */
function nextEvent(id){ var P=TW.NPC[id], f=fr(id), cfg=D.TOWN.people[id]; if(!P||!f||!cfg||!P.events) return 0; var seen=f.e||[], h=TW.hearts(id);
  return Object.keys(P.events).map(Number).sort(function(a,b){ return a-b; }).filter(function(k){ return cfg.events&&cfg.events[k]&&h>=k&&seen.indexOf(k)<0; })[0]||0; }
TW.nextEvent=nextEvent;
function tier(id){ var h=TW.hearts(id), P=TW.NPC[id], ks=Object.keys(P.daily).map(Number).sort(function(a,b){ return b-a; }); for(var i=0;i<ks.length;i++) if(h>=ks[i]) return P.daily[ks[i]]; return P.daily[0]; }
function dailyLine(id){ var list=tier(id).concat(TW.hearts(id)>=2?TW.NPC[id].daily[0]:[]); return pick(list,dayNum()*7.3+id.length*31.7+id.charCodeAt(0)); }
/* play a scene: [[speaker, text], ...]. speaker: a person's id, 'you', or null for the storyteller */
TW.scene=function(lines){ var i=0; function step(){ if(i>=lines.length) return Promise.resolve(); var sp=lines[i][0], run=[]; while(i<lines.length&&lines[i][0]===sp){ run.push(lines[i][1]); i++; }
    return TW.say(sp==='you'?me():sp?who(sp):null,run).then(step); } return step(); };
function playEvent(id,h){ var P=TW.NPC[id], ev=P.events[h];
  return TW.scene(ev.lines).then(function(){ return N.me('town_event',{p_npc:id,p_hearts:h}); }).then(function(r){ var g=G(); setTown(r.town); g.s.coins=r.coins; if(r.items) g.s.items=r.items; TW.hud(); present();
    var it=r.item&&D.ITEM_BY_ID[r.item]; toast(it?P.name.split(' ').slice(-2,-1)[0]+' gave you: '+it.name+'! It is in your wardrobe.':r.gotCoins?'You got '+D.money(r.gotCoins)+'.':'A new memory with '+P.name+'.'); if(root.NATIVE) root.NATIVE.buzz('big'); }).catch(function(e){ G().fail(e); }); }
TW.onTalk=function(n){ var id=n.id, P=TW.NPC[id], f=fr(id), g=G();
  if(!f||!f.t) return TW.say({name:P.name,look:P.look},P.intro).then(function(){ return N.me('town_talk',{p_npc:id}); }).then(function(r){ setTown(r.town); present(); toast('You met '+P.name+'.'); }).catch(g.fail);
  var ev=nextEvent(id); if(ev) return playEvent(id,ev);
  var first=f.t!==day(), gifted=f.g===day(), keeps=KEEP[id]&&TW.map.id===KEEP[id].map, picks=[];
  if(keeps) picks.push({t:KEEP[id].label,gold:true,fn:function(){ TW.endTalk(true); KEEP[id].fn(); }});
  picks.push({t:gifted?'GIFT GIVEN TODAY':'GIVE A FISH',gold:!keeps&&!gifted,fn:function(){ if(gifted){ TW.endTalk(true); TW.say(who(id),'You\'ve already given me something today. Tomorrow!'); return; } TW.endTalk(true); giftPicker(id); }});
  picks.push({t:'BYE',fn:function(){}});
  if(first) N.me('town_talk',{p_npc:id}).then(function(r){ setTown(r.town); if(r.gain) toast('+'+r.gain+' friendship with '+P.name.split(' ')[P.name.split(' ').length-2]||P.name); present(); }).catch(function(){});
  return TW.say(who(id),[{t:dailyLine(id),pick:picks}]); };
/* shop counters: the keeper has to be behind the counter */
var KEEP={gus:{map:'baitshop',label:'SHOP',fn:function(){ TW.say(who('gus'),[{t:'What\'ll it be?',pick:[
      {t:'BAIT',gold:true,fn:function(){ TW.endTalk(true); UI.open('baitOv'); }},{t:'RODS & REELS',fn:function(){ TW.endTalk(true); UI.open('rodOv'); }},{t:'GEAR',fn:function(){ TW.endTalk(true); UI.open('gearOv'); }},{t:'NEVER MIND',fn:function(){}}]}]); }},
  silas:{map:'harlow',label:'BOATS',fn:function(){ UI.open('dockOv'); }}};
TW.KEEP=KEEP;
TW.shop=function(kind){ var id={bait:'gus',diner:'rosa',workshop:'hank'}[kind], n=folk[id];
  if(n&&n.m===TW.map.id) return TW.talkTo(n);
  var s=typeof TW.NPC[id].sched==='function'?TW.NPC[id].sched():TW.NPC[id].sched, open=s.filter(function(x){ return x[1]===TW.map.id; })[0];
  return TW.say(null,'Nobody is behind the counter.'+(open?' '+TW.NPC[id].name.split(' ')[0]+' is here from '+clock(open[0])+'.':'')); };
function clock(h){ return (h%12||12)+(h<12?' AM':' PM'); }
var TASTE={love:['LOVES IT','#FF8A8D'],like:['LIKES IT','#5CF08A'],ok:['FINE','#93B2D2'],dislike:['NOT A FAN','#C9A850'],hate:['HATES IT','#E5484D']};
function giftPicker(id){ var g=G(), P=TW.NPC[id], f=fr(id)||{}, known=f.k||{}, first=P.name.split(' ').length>2?P.name.split(' ')[1]:P.name.split(' ')[0];
  var fish=g.s.fish.filter(function(x){ return !x.legend&&!x.released; });
  TW.panel('GIVE '+first.toUpperCase()+' A FISH',function(body){
    body.appendChild(el('p','note','One gift a day. Everyone has fish they love and fish they can\'t stand, and a big one counts for more. You\'ll remember what they thought.'));
    if(!fish.length){ body.appendChild(el('div','empty','Your bucket is empty. Catch something first!')); return; }
    var order={love:0,like:1,undefined:2,ok:3,dislike:4,hate:5}; fish.sort(function(a,b){ return (order[known[a.sp]]-order[known[b.sp]])||(b.lb-a.lb); });
    var ul=el('ul','rows gift-list'); fish.forEach(function(x){ var sp=D.SP_BY_ID[x.sp]; if(!sp) return; var li=el('li','row'), k=known[x.sp];
      var pic=el("div","ic"); pic.appendChild(A.fishImg(x.sp,Math.min(34,A.heroLen(x.lb)+6),false,2,x.variant,x.colors,sp.name)); li.appendChild(pic);
      li.appendChild(el('div','info','<div class="nm">'+esc(sp.name)+'</div><div class="sub">'+(+x.lb).toFixed(x.lb<10?2:1)+' lb'+(k?' · <b style="color:'+TASTE[k][1]+'">'+TASTE[k][0]+'</b>':' · <span style="color:var(--muted)">?</span>')+'</div>'));
      var b=el('button','pbtn gold','GIVE'); b.type='button'; b.onclick=function(){ b.disabled=true; give(id,x); }; li.appendChild(b); ul.appendChild(li); });
    body.appendChild(ul); }); }
function give(id,x){ var g=G(), P=TW.NPC[id], before=TW.hearts(id);
  N.me('town_gift',{p_npc:id,p_fish:x.id}).then(function(r){ TW.closePanel(); setTown(r.town); g.s.fish=g.s.fish.filter(function(q){ return q.id!==x.id; }); var n=folk[id]; if(n){ n.flash=r.gain>0?'h':null; n.flashT=3; n.mark=n.flash; }
    var after=TW.hearts(id), line=pick(P.gift[r.taste],x.id*1.7+dayNum());
    toast((r.gain>=0?'+':'')+r.gain+' friendship'+(r.big?' (a big one!)':'')+(after>before?' · '+after+' heart'+(after>1?'s':'')+'!':''),r.gain>=0?'good':undefined);
    return TW.say(who(id),line).then(function(){ present(); if(nextEvent(id)) toast(P.name.split(' ')[0]==='Mayor'||P.name.split(' ')[0]==='Dr.'||P.name.split(' ')[0]==='Captain'?P.name.split(' ')[1]+' has something to tell you. Talk again!':P.name.split(' ')[0]+' has something to tell you. Talk again!','info'); });
  }).catch(function(e){ TW.closePanel(); g.fail(e); }); }

/* ---------- the townsfolk list ---------- */
var PLACE={baitshop:'at the bait shop',townhall:'at Town Hall',diner:'at the diner',museum:'at the museum',workshop:'at the workshop',off:'at home for the night'};
function whereNow(id){ var s=slot(id,hourNow()); if(s[1]!=='harlow') return PLACE[s[1]]||'around town'; var x=s[2], y=s[3];
  return y>=36&&x<36?'out on the pier':y>=29&&x>=38&&x<=43?'at the harbor':y>=29?'on the beach':x>=27&&x<=36&&y>=13&&y<=22?'in the square':x>=44&&y>=20?'near the lodge':x<=14?'outside the museum':x>=52?'outside the workshop':'around town'; }
TW.people=function(){ TW.panel('THE PEOPLE OF HARLOW',function(body){ var ul=el('ul','rows people');
  TW.PEOPLE.forEach(function(id){ var P=TW.NPC[id], f=fr(id), met=f&&f.t, li=el('li','row'), face=el("div","ic face"); face.appendChild(T.portrait(P.look)); if(!met) face.classList.add('unmet'); li.appendChild(face);
    var known=(f&&f.k)||{}, loves=Object.keys(known).filter(function(k){ return known[k]==='love'; }).map(function(k){ return D.SP_BY_ID[k].name; }), hates=Object.keys(known).filter(function(k){ return known[k]==='hate'||known[k]==='dislike'; }).map(function(k){ return D.SP_BY_ID[k].name; });
    li.appendChild(el('div','info',met?'<div class="nm">'+esc(P.name)+' <span class="tt-sub">'+heartsHtml(id)+'</span></div><div class="sub">'+esc(P.job)+' · now '+whereNow(id)+'</div><div class="sub">'+esc(P.bio)+'</div>'+
      (loves.length?'<div class="sub"><b style="color:#FF8A8D">Loves:</b> '+esc(loves.join(', '))+'</div>':'')+(hates.length?'<div class="sub"><b style="color:#C9A850">Doesn\'t like:</b> '+esc(hates.join(', '))+'</div>':'')+
      '<div class="sub">'+(f.t===day()?'Talked today':'<b>Say hello today</b>')+' · '+(f.g===day()?'gift given':'<b>no gift yet today</b>')+(nextEvent(id)?' · <b style="color:var(--gold)">has something to tell you!</b>':'')+'</div>'
      :'<div class="nm">???</div><div class="sub">Someone you haven\'t met yet. They\'re '+whereNow(id)+' right now.</div>'));
    ul.appendChild(li); });
  body.appendChild(el('p','note','Talk to people once a day and bring them fish they love. As you become friends they\'ll tell you more, and give you things you can\'t buy.')); body.appendChild(ul); }); };

/* ---------- other things in town ---------- */
TW.board=function(){ UI.open('newsOv'); };
TW.mail=function(){ return TW.say(null,'No mail today.'); };
TW.rest=function(){ return TW.say(null,'You sit on the bed for a minute. Your lines are still in the water.'); };
TW.display=function(){ return TW.say(null,'An empty glass case. A little brass plate says: RESERVED.'); };
TW.ruin=function(){ return TW.say(null,'The windows are boarded up. Nobody has been inside in years.'); };

/* ---------- start-up ---------- */
function boot(){ var b=$('townBtn'); if(b) b.onclick=function(){ TW.enter(); };
  var of=TW.enter; TW.enter=function(){ var g=G(); if(g&&g.s) TW.look=T.lookOf(g.s.outfit||D.DEFAULT_OUTFIT); return of.apply(TW,arguments); };
  var oh=TW.hud; TW.hud=function(){ var g=G(); if(g&&g.s) TW.look=T.lookOf(g.s.outfit||D.DEFAULT_OUTFIT); return oh.apply(TW,arguments); };
  var side=$('townSide'); if(side&&!side.children.length){ var pb=el('button','pbtn','PEOPLE'); pb.type='button'; pb.id='townPeople'; pb.onclick=function(){ TW.people(); }; side.appendChild(pb); } }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})(typeof window!=='undefined'?window:this);
