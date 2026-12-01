/* One Cast: your cabin in Harlow. Furniture you buy from Hank and put where you like, fish mounted on the wall,
   a bigger cabin, and visiting other players' cabins. Prices and sizes are in D.TOWN.cabin; the server checks every layout. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, A=root.ART, N=root.NET, UI=root.UI, IN=T.in, O=T.obj;
function G(){ return root.G; }
function $(id){ return document.getElementById(id); }
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
function st(){ return TW.state(); }
function cfg(){ return D.TOWN.cabin; }
function apply(r){ var g=G(); if(r.town) g.s.town=r.town; if(r.coins!=null) g.s.coins=r.coins; TW.hud(); }
var SIZE={1:[14,9],2:[18,11],3:[22,13]}, START=[{id:'rug_blue',x:5,y:5},{id:'table',x:9,y:6},{id:'chair',x:8,y:6},{id:'plant',x:1,y:7}];
var WALL_TAKEN=[3,4,6,7,9,10,11,12], BLOCKED=['1,3','2,3','3,3','4,3','6,3','7,3','9,3','10,3','11,3','12,3','1,4','2,4'];
function lvl(t){ return ((t||st()).cabin||{}).lvl||1; }
function items(t){ var c=(t||st()).cabin; return (c&&c.items)||START; }
function owned(id){ var f=st().furn||{}; return f[id]!=null?f[id]:(cfg().start[id]||0); }
TW.cabinDoor=function(){ var s=SIZE[lvl()]; return [Math.floor(s[0]/2)-1,s[1]-2]; };
/* the picture for each kind of furniture */
var SPR={rug_blue:function(){ return IN.rug('blue',4,2); },rug_red:function(){ return IN.rug('red',4,2); },rug_green:function(){ return IN.rug('green',2,2); },table:IN.table,chair:IN.chair,couch:IN.couch,armchair:IN.armchair,plant:IN.plant,lamp:IN.lamp,
  bookcase:IN.bookcase,tank:IN.tank,desk:IN.desk,display:function(){ return IN.display(1); },stove:IN.stove,crate:O.crate,barrel:O.barrel,tree:IN.tree,
  lantern:IN.lantern,vase:IN.vase,pumpkin:IN.pumpkin,bunting:IN.bunting,k_key:IN.kkey,k_book:IN.kbook,k_pot:IN.kpot,k_sonar:IN.ksonar,k_ribbons:IN.kribbons,k_sub:IN.ksub,k_wheel:IN.kwheel,k_chair3:IN.kchair3,k_honey:IN.khoney,k_gauge:IN.kgauge,k_lantern:IN.wlantern,k_diary:IN.kdiary,frame1:function(){ return IN.frame(1); },frame2:function(){ return IN.frame(2); },frame3:function(){ return IN.frame(3); },window:IN.window,clock:IN.clock};
function sprOf(it,mounts){ if(it.id==='mount'){ var mt=(mounts||[])[it.m]||{sp:'bluegill',lb:1}; return function(){ return IN.mount(mt.sp,mt.lb,mt.v); }; } return SPR[it.id]; }
TW.furnSprite=function(id){ return SPR[id](); };

/* build a cabin: the room, the things that are always there, then whatever its owner has put in it */
function buildCabin(m,data,mine){
  var s=SIZE[data.lvl||1], w=s[0], h=s[1], rows=[], x, y, mat=Math.floor(w/2)-1;
  for(y=0;y<h;y++){ var row=''; for(x=0;x<w;x++) row+=(x===0||x===w-1||y===0)?'=':y<=2?'#':y===h-1?(x===mat?'k':'='):'f'; rows.push(row); }
  m.name=mine?'Your cabin':data.name+'\'s cabin'; m.indoor=true; m.rows(rows); m.opt={wall:['#B89A6A','#A88A5C','#5A3E22']};
  if(mine) m.door(mat,h-1,'harlow',11,27,0); else m.act(mat,h-1,1,1,'LEAVE',function(){ TW.leaveVisit(); },{on:true,reach:3});
  m.put(IN.bed,1,3,{fw:2,fh:2}); m.put(IN.wardrobe,3,3,{fw:2,fh:1}); m.put(IN.fireplace,6,3,{fw:2,fh:1}); m.put(IN.bookcase,9,3,{fw:2,fh:1}); m.put(IN.tank,11,3,{fw:2,fh:1});
  if(mine){ m.act(1,3,2,2,'REST',function(){ TW.rest(); }); m.act(3,3,2,1,'CHANGE CLOTHES',function(){ UI.open('shopOv'); });
    m.act(6,3,2,1,'WARM YOUR HANDS',function(){ TW.say(null,'The fire crackles. The cabin smells like woodsmoke and old tackle boxes.'); });
    m.act(9,3,2,1,'READ YOUR FISH JOURNAL',function(){ UI.open('journalOv'); }); m.act(11,3,2,1,'LOOK AT YOUR FISH TANK',function(){ UI.profile(G().s.pid); }); }
  (data.items||START).forEach(function(it){ var d=it.id==='mount'?{w:1,h:1,wall:true}:cfg().furni[it.id], spr=sprOf(it,data.mounts); if(!d||!spr) return;
    if(d.wall){ var ob=m.put(spr,it.x,2,{solid:false,oy:it.id==='window'?-8:it.id==='bunting'?-14:-9,zo:-40}); ob.item=it; if(it.id==='mount'){ var mt=(data.mounts||[])[it.m]; if(mt) m.act(it.x,2,1,1,'LOOK AT THE TROPHY',function(){ var sp=D.SP_BY_ID[mt.sp]; TW.say(null,(mt.v?mt.v.charAt(0).toUpperCase()+mt.v.slice(1)+' ':'')+(sp?sp.name:'A fish')+', '+(+mt.lb).toFixed(mt.lb<10?2:1)+' lb.'+(mine?' You remember that one.':'')); },{reach:20}); } }
    else { var o2=m.put(spr,it.x,it.y,{fw:d.w,fh:d.h,flat:!!d.flat,solid:!d.flat,oy:d.flat?0:0}); o2.item=it;
      if(mine&&it.id==='stove') m.act(it.x,it.y,d.w,d.h,'COOK',function(){ TW.cook?TW.cook('home'):TW.say(null,'A good stove. You should learn to cook something on it.'); });
      if(mine&&it.id==='tank') m.act(it.x,it.y,d.w,d.h,'LOOK AT THE FISH TANK',function(){ UI.profile(G().s.pid); });
      if(it.id==='chair'||it.id==='couch'||it.id==='armchair') o2.oy=0; }
  });
}
TW.MAPS.cabin=function(m){ var s=st(); buildCabin(m,{lvl:lvl(),items:deco?deco.items:items(),mounts:s.mounts||[]},true); };
TW.MAPS.visit=function(m){ var v=TW.visiting; buildCabin(m,v,false);
  m.extra=[{id:'owner',name:v.name,look:T.lookOf(v.outfit||D.DEFAULT_OUTFIT),x:7*16+8,y:5*16+12,dir:0,home:0,still:true,say:v.name+' is out fishing. You can look around.',m:'visit'}]; };

/* ---------- decorating ---------- */
var deco=null;
function fits(list,it){ var s=SIZE[lvl()], d=it.id==='mount'?{w:1,h:1,wall:true}:cfg().furni[it.id], i, j, k, door=(Math.floor(s[0]/2)-1)+','+(s[1]-2);
  if(d.wall){ if(it.x<1||it.x>s[0]-2||WALL_TAKEN.indexOf(it.x)>=0) return false; return !list.some(function(o){ var od=o.id==='mount'?{wall:true}:cfg().furni[o.id]; return o!==it&&od.wall&&o.x===it.x; }); }
  if(it.x<1||it.y<3||it.x+d.w-1>s[0]-2||it.y+d.h-1>s[1]-2) return false;
  for(i=it.x;i<it.x+d.w;i++) for(j=it.y;j<it.y+d.h;j++){ k=i+','+j; if(BLOCKED.indexOf(k)>=0) return false; if(k===door&&!d.flat) return false;
    if(list.some(function(o){ if(o===it) return false; var od=o.id==='mount'?null:cfg().furni[o.id]; if(!od||od.wall||!!od.flat!==!!d.flat) return false; return i>=o.x&&i<o.x+od.w&&j>=o.y&&j<o.y+od.h; })) return false; }
  return true; }
function spare(){ var out=[], used={}; deco.items.forEach(function(it){ if(it.id!=='mount') used[it.id]=(used[it.id]||0)+1; });
  Object.keys(cfg().furni).forEach(function(id){ var n=owned(id)-(used[id]||0); if(n>0) out.push({id:id,n:n}); });
  (st().mounts||[]).forEach(function(mt,i){ if(!deco.items.some(function(it){ return it.id==='mount'&&it.m===i; })) out.push({id:'mount',m:i,n:1,mt:mt}); }); return out; }
function bar(){ var b=$('townDeco'); if(!b){ b=el('div','town-deco'); b.id='townDeco'; $('townView').appendChild(b); } b.hidden=!deco; if(!deco) return; b.innerHTML='';
  b.appendChild(el('div','td-hint',deco.sel?'Now tap where it goes'+(deco.selWall?' (on the wall)':'')+'.':'Tap a thing below, then tap where it goes. Tap something in the room to put it away.'));
  var list=el('div','td-list'), sp=spare(); if(!sp.length) list.appendChild(el('span','note','Everything you own is out. Hank sells more at the workshop.'));
  sp.forEach(function(s){ var c=el('button','td-item'+(deco.sel&&deco.sel.id===s.id&&deco.sel.m===s.m?' on':'')), src=sprOf(s,st().mounts)(), cv=document.createElement('canvas'); c.type='button'; cv.width=src.width; cv.height=src.height; cv.className='px'; cv.getContext('2d').drawImage(src,0,0); c.appendChild(cv);
    c.appendChild(el('span',null,s.id==='mount'?esc((D.SP_BY_ID[s.mt.sp]||{name:'Fish'}).name)+' trophy':esc(cfg().furni[s.id].name)+(s.n>1?' x'+s.n:''))); c.onclick=function(){ deco.sel=deco.sel&&deco.sel.id===s.id&&deco.sel.m===s.m?null:{id:s.id,m:s.m}; deco.selWall=deco.sel&&(s.id==='mount'||cfg().furni[s.id].wall); bar(); }; list.appendChild(c); });
  b.appendChild(list);
  var row=el('div','reset-row'); row.appendChild(btn('pbtn','MOUNT A FISH · '+D.money(cfg().mountFee),mountPicker)); row.appendChild(btn('pbtn','PUT EVERYTHING AWAY',function(){ deco.items=[]; deco.sel=null; redo(); })); row.appendChild(btn('pbtn gold','DONE',done)); b.appendChild(row); }
function redo(){ var m=TW.map; TW.rebuild(); if(!TW._.boxFree(TW.map,TW.pl.x,TW.pl.y)){ var d=TW.cabinDoor(); TW.pl.x=d[0]*16+8; TW.pl.y=d[1]*16+12; } bar(); }
TW.decorateOn=function(){ if(deco||!TW.map||TW.map.id!=='cabin') return; deco={items:items().map(function(i){ return Object.assign({},i); }),sel:null}; bar(); side(); };
function done(){ var g=G(), list=deco.items; N.me('town_cabin_set',{p_items:list}).then(function(r){ apply(r); deco=null; bar(); side(); TW.rebuild(); g.toast('Your cabin is saved.',2200,'good'); }).catch(function(e){ g.fail(e); }); }
TW.onTap=function(tx,ty){ if(!deco) return false;
  if(deco.sel){ var it={id:deco.sel.id,x:tx,y:deco.selWall?2:ty}; if(deco.sel.id==='mount') it.m=deco.sel.m; else { var d=cfg().furni[it.id]; if(!d.wall){ it.x=tx-Math.floor((d.w-1)/2); } }
    if(!fits(deco.items,it)){ G().toast('That doesn\'t fit there.',1600); return true; } deco.items.push(it); if(!spare().some(function(s){ return s.id===deco.sel.id&&s.m===deco.sel.m; })) deco.sel=null; redo(); return true; }
  for(var i=deco.items.length-1;i>=0;i--){ var o=deco.items[i], od=o.id==='mount'?{w:1,h:1,wall:true}:cfg().furni[o.id];
    if(od.wall?(o.x===tx&&ty<=2):(tx>=o.x&&tx<o.x+od.w&&ty>=o.y&&ty<o.y+od.h)){ if(!od.wall&&od.flat&&deco.items.some(function(q){ var qd=q.id==='mount'?null:cfg().furni[q.id]; return q!==o&&qd&&!qd.wall&&!qd.flat&&tx>=q.x&&tx<q.x+qd.w&&ty>=q.y&&ty<q.y+qd.h; })) continue; deco.items.splice(i,1); redo(); return true; } }
  return true; };
function mountPicker(){ var g=G(), fish=g.s.fish.filter(function(f){ return !f.legend&&!f.released; }).sort(function(a,b){ return b.lb-a.lb; });
  TW.panel('MOUNT A FISH',function(body){ body.appendChild(el('p','note','Pick a fish to mount for your wall. It costs '+D.money(cfg().mountFee)+' and the fish leaves your bucket for good. You can have '+cfg().mounts+' trophies ('+((st().mounts||[]).length)+' so far).'));
    if(!fish.length){ body.appendChild(el('div','empty','Your bucket is empty.')); return; }
    var ul=el('ul','rows'); fish.forEach(function(f){ var sp=D.SP_BY_ID[f.sp]; if(!sp) return; var li=el('li','row'), pic=el('div','ic'); pic.appendChild(A.fishImg(f.sp,Math.min(34,A.heroLen(f.lb)+6),false,2,f.variant,f.colors,sp.name)); li.appendChild(pic);
      li.appendChild(el('div',null,'<div class="nm">'+(f.variant?esc(f.variant)+' ':'')+esc(sp.name)+'</div><div class="sub">'+(+f.lb).toFixed(f.lb<10?2:1)+' lb</div>'));
      var b=btn('pbtn gold','MOUNT',function(){ b.disabled=true; N.me('town_mount',{p_fish:f.id}).then(function(r){ apply(r); g.s.fish=g.s.fish.filter(function(q){ return q.id!==f.id; }); TW.closePanel(); g.toast('Mounted! Pick it from the list and tap a free bit of wall.',3200,'good'); bar(); }).catch(function(e){ b.disabled=false; g.fail(e); }); }); li.appendChild(b); ul.appendChild(li); });
    body.appendChild(ul); }); }
/* the DECORATE button only shows inside your own cabin */
function side(){ var s=$('townSide'), b=$('townDecoBtn'); if(!s) return; if(!b){ b=btn('pbtn','DECORATE',function(){ TW.decorateOn(); }); b.id='townDecoBtn'; s.appendChild(b); } b.hidden=!(TW.map&&TW.map.id==='cabin')||!!deco; }
var om=TW.onMap; TW.onMap=function(m){ if(om) om(m); if(deco&&m.id!=='cabin'){ deco=null; bar(); } side(); };

/* ---------- Hank's workshop ---------- */
TW.carpenter=function(){ TW.panel('HANK\'S WORKSHOP',function(body){ shop(body); }); };
function shop(body){ var g=G(), L=lvl(), up=cfg().up[L-1]; body.innerHTML='';
  body.appendChild(el('div','derby-me','You have <b>'+D.money(g.s.coins)+'</b>. Furniture goes to your cabin: walk in and press <b>DECORATE</b> to put it out.'));
  var ub=el('div','derby-box','<b style="color:var(--gold)">A BIGGER CABIN</b><div class="sub" style="font:18px/1.2 var(--term);color:var(--muted)">'+(up?'Hank can knock out a wall. Size '+L+' of 3: more floor and more wall for trophies.':'Your cabin is as big as it gets.')+'</div>');
  if(up){ var b0=btn('pbtn gold','BUILD IT · '+D.money(up),function(){ UI.confirm({title:'MAKE YOUR CABIN BIGGER?',note:'It costs '+D.money(up)+'.',yes:'BUILD IT',no:'NOT NOW',danger:false}).then(function(v){ if(!v) return; N.me('town_cabin_up').then(function(r){ apply(r); delete TW._.built().harlow; delete TW._.built().cabin; g.toast('Your cabin is bigger! Go have a look.',3200,'good'); shop(body); }).catch(g.fail); }); }); b0.disabled=g.s.coins<up; b0.style.marginTop='8px'; ub.appendChild(b0); }
  body.appendChild(ub);
  var ul=el('ul','rows'); Object.keys(cfg().furni).filter(function(id){ return !cfg().furni[id].fest&&!cfg().furni[id].gift; }).forEach(function(id){ var f=cfg().furni[id], li=el('li','row'), pic=el('div','ic'), src=SPR[id](), cv=document.createElement('canvas'); cv.width=src.width; cv.height=src.height; cv.className='px'; cv.style.width=Math.min(64,src.width*2)+'px'; cv.getContext('2d').drawImage(src,0,0); pic.appendChild(cv); li.appendChild(pic);
    li.appendChild(el('div',null,'<div class="nm">'+esc(f.name)+'</div><div class="sub">'+(f.wall?'Hangs on the wall':f.flat?'Lies on the floor':f.w+' x '+f.h+' on the floor')+' · you own '+owned(id)+'</div>'));
    var b=btn('pbtn gold',D.money(f.price),function(){ b.disabled=true; N.me('town_buy',{p_id:id}).then(function(r){ apply(r); g.toast('Bought: '+f.name+'. It\'s waiting in your cabin.',2600,'good'); shop(body); }).catch(function(e){ b.disabled=false; g.fail(e); }); }); b.disabled=g.s.coins<f.price||owned(id)>=cfg().maxEach; li.appendChild(b); ul.appendChild(li); });
  body.appendChild(ul); }

/* ---------- visiting ---------- */
TW.visit=function(pid){ var g=G(); UI.closeAll();
  if(pid===g.s.pid){ if(!TW.on) TW.enter(); var d=TW.cabinDoor(); setTimeout(function(){ TW.go('cabin',d[0],d[1],3); },TW.map?50:400); return; }
  N.rpc('town_visit',{p_target:pid}).then(function(v){ TW.visiting=v; if(!TW.on) TW.enter();
    setTimeout(function(){ if(TW.map&&TW.map.id!=='visit') TW.back={m:TW.map.id,x:TW.pl.x,y:TW.pl.y}; var s=SIZE[v.lvl||1]; delete TW._.built().visit; TW.go('visit',Math.floor(s[0]/2)-1,s[1]-2,3); },400); }).catch(g.fail); };
TW.leaveVisit=function(){ var b=TW.back||{m:'harlow',x:31*16+8,y:30*16+12}; TW.busy=true; TW.fadeDir=1; TW.afterFade=function(){ TW._.place(b.m,b.x,b.y,0); TW.fadeDir=-1; TW.busy=false; }; };
})(typeof window!=='undefined'?window:this);
