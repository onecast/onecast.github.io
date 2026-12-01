/* One Cast: Harlow, the town you can walk around. This file is the engine: maps, walking, collisions, the camera, doors,
   things you can use, the talk box and drawing. The maps themselves are in town-maps.js and the art is in town-art.js.
   Fishing is untouched: lines keep soaking while you walk, and the FISH button (or the pier) takes you back to them. */
(function(root){
'use strict';
var D=root.OC, A=root.ART, T=root.TOWNART, N=root.NET, UI=root.UI, TS=16;
var TW={on:false,MAPS:{},map:null,pl:{x:0,y:0,dir:0,anim:0,moving:false},cam:{x:0,y:0},keys:{},path:null,goal:null,fade:0,fadeDir:0,t:0,frame:0,scale:2,busy:false,talking:false,hooks:[]};
root.TOWN=TW;
function $(id){ return document.getElementById(id); }
function G(){ return root.G; }
var cv, cx, built={}, raf=0, last=0, joy=null, prompt=null, cool=0, glow=null;

/* ---------- maps ---------- */
function TMap(id){ this.id=id; this.w=0; this.h=0; this.t=[]; this.solid=[]; this.objs=[]; this.doors=[]; this.acts=[]; this.npcs=[]; this.opt={}; this.indoor=false; this.layers=[]; this.name=''; }
TMap.prototype.size=function(w,h,ch){ this.w=w; this.h=h; for(var y=0;y<h;y++){ this.t[y]=[]; this.solid[y]=[]; for(var x=0;x<w;x++){ this.t[y][x]=ch; this.solid[y][x]=0; } } return this; };
TMap.prototype.fill=function(x,y,w,h,ch){ for(var j=Math.max(0,y);j<Math.min(this.h,y+h);j++) for(var i=Math.max(0,x);i<Math.min(this.w,x+w);i++) this.t[j][i]=ch; return this; };
TMap.prototype.rows=function(rows){ this.size(rows[0].length,rows.length,'='); for(var y=0;y<rows.length;y++) for(var x=0;x<rows[y].length;x++) this.t[y][x]=rows[y][x]; return this; };
TMap.prototype.block=function(x,y,w,h,v){ for(var j=Math.max(0,y);j<Math.min(this.h,y+(h||1));j++) for(var i=Math.max(0,x);i<Math.min(this.w,x+(w||1));i++) this.solid[j][i]=v===0?0:1; return this; };
/* put a thing on the map. spr: a function that returns its picture (so it can change with the season).
   tx,ty: top-left tile of the part you bump into; fw,fh: how many tiles that part covers. */
TMap.prototype.put=function(spr,tx,ty,o){ o=o||{}; var ob={spr:spr,tx:tx,ty:ty,fw:o.fw==null?1:o.fw,fh:o.fh==null?1:o.fh,ox:o.ox||0,oy:o.oy||0,solid:o.solid!==false,flat:!!o.flat,glow:o.glow||null,zo:o.zo||0};
  this.objs.push(ob); if(ob.solid) this.block(tx,ty,ob.fw,ob.fh); return ob; };
TMap.prototype.door=function(x,y,to,tx,ty,dir){ this.doors.push({x:x,y:y,to:to,tx:tx,ty:ty,dir:dir==null?3:dir}); this.block(x,y,1,1,0); return this; };
/* something you can walk up to and use */
TMap.prototype.act=function(x,y,w,h,label,fn,o){ var a={x:x,y:y,w:w,h:h,label:label,fn:fn}; if(o) for(var k in o) a[k]=o[k]; this.acts.push(a); return a; };
/* a building: bottom three rows are solid, the door is in the bottom row */
TMap.prototype.building=function(tx,ty,o,link){ var self=this, by=ty+o.h-3, dcol=tx+(o.door==null?Math.floor(o.w/2):o.door);
  var ob=this.put(function(){ return T.building(o); },tx,by,{fw:o.w,fh:3}); ob.bld=o;
  if(link&&link.to&&!o.ruin) this.door(dcol,by+2,link.to,link.tx,link.ty,3);
  if(link&&link.act) this.act(dcol,by+2,1,1,link.act.label,link.act.fn,link.act);
  return ob; };
TW.TMap=TMap;
function tileAt(m,tx,ty){ return (ty<0||tx<0||ty>=m.h||tx>=m.w)?'=':m.t[ty][tx]; }
function solidAt(m,tx,ty){ if(ty<0||tx<0||ty>=m.h||tx>=m.w) return true; return !!(m.solid[ty][tx]||T.SOLID[m.t[ty][tx]]); }
function blocked(m,px,py){ return solidAt(m,Math.floor(px/TS),Math.floor(py/TS)); }
function boxFree(m,x,y){ return !(blocked(m,x-4,y-5)||blocked(m,x+4,y-5)||blocked(m,x-4,y+1)||blocked(m,x+4,y+1)); }
TW.build=function(id){ var def=TW.MAPS[id]; if(!def) return null; var m=new TMap(id); def(m,TW); built[id]=m; return m; };
TW.rebuild=function(){ var id=TW.map&&TW.map.id; built={}; if(id){ TW.map=TW.build(id); if(TW.onMap) TW.onMap(TW.map); } };
function layer(m,frame){ if(m.layers[frame]) return m.layers[frame];
  var c=document.createElement('canvas'); c.width=m.w*TS; c.height=m.h*TS; var x=c.getContext('2d');
  var r=function(a,b,w,h,col){ x.fillStyle=col; x.fillRect(a,b,w,h); };
  for(var ty=0;ty<m.h;ty++) for(var tx=0;tx<m.w;tx++) (function(tx,ty){ T.tile(r,m.t[ty][tx],tx,ty,function(dx,dy){ return tileAt(m,tx+dx,ty+dy); },frame,m.opt); })(tx,ty);
  m.objs.forEach(function(o){ if(o.flat){ var s=sprite(o); x.drawImage(s.c,s.x,s.y); } });
  return (m.layers[frame]=c); }
function sprite(o){ if(o._s&&o._season===T.season) return o._s; var s=o.spr(), c=s.c||s; o._season=T.season;
  return (o._s={c:c,lights:s.lights||null,x:Math.round(o.tx*TS+o.fw*TS/2-c.width/2+o.ox),y:(o.ty+o.fh)*TS-c.height+o.oy,key:(o.ty+o.fh)*TS+o.zo}); }

/* ---------- finding a way ---------- */
/* Breadth-first search over the tile grid from (sx,sy) until done(tx,ty) says yes. Returns the tiles to walk through. */
function route(m,sx,sy,done,extra){ var W=m.w, H=m.h, prev=new Int32Array(W*H).fill(-1), q=[sy*W+sx], head=0, n, x, y, k, dirs=[[0,-1],[1,0],[0,1],[-1,0]]; prev[sy*W+sx]=sy*W+sx;
  while(head<q.length&&head<6000){ n=q[head++]; x=n%W; y=(n-x)/W; if(done(x,y)){ var out=[]; while(prev[n]!==n){ out.push([n%W,Math.floor(n/W)]); n=prev[n]; } return out.reverse(); }
    for(k=0;k<4;k++){ var nx=x+dirs[k][0], ny=y+dirs[k][1], nn=ny*W+nx; if(nx<0||ny<0||nx>=W||ny>=H||prev[nn]>=0||solidAt(m,nx,ny)||(extra&&extra(nx,ny))) continue; prev[nn]=n; q.push(nn); } }
  return null; }
TW.route=route;
function near(x,y,a){ return x>=a.x-1&&x<=a.x+a.w&&y>=a.y-1&&y<=a.y+a.h&&!((x<a.x||x>=a.x+a.w)&&(y<a.y||y>=a.y+a.h)); }   // next to a rectangle, not diagonal

/* ---------- coming and going ---------- */
function resize(){ if(!cv) return; var w=cv.clientWidth||innerWidth, h=cv.clientHeight||innerHeight, dpr=Math.min(3,root.devicePixelRatio||1);
  TW.scale=TW.forceScale||Math.max(2,Math.min(5,Math.round(Math.max(w,h)/(TS*26)))); cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); TW.vw=w/TW.scale; TW.vh=h/TW.scale; TW.dpr=dpr; }
function place(id,px,py,dir){ var m=built[id]||TW.build(id); if(!m) return false; TW.map=m; TW.pl.x=px; TW.pl.y=py; TW.pl.dir=dir==null?TW.pl.dir:dir; TW.path=null; TW.goal=null; cool=0.35;
  if(TW.onMap) TW.onMap(m); $('townWhere').textContent=hudText(); return true; }
function tileC(t){ return t*TS+TS/2; }
TW.go=function(id,tx,ty,dir){ if(TW.busy) return; TW.busy=true; TW.fadeDir=1; TW.afterFade=function(){ place(id,tileC(tx),ty*TS+TS-4,dir); save(); TW.fadeDir=-1; TW.busy=false; }; };
function save(){ var g=G(); if(g&&g.s&&TW.map&&TW.map.id!=='visit') g.prefs({town:{m:TW.map.id,x:Math.round(TW.pl.x),y:Math.round(TW.pl.y),d:TW.pl.dir}}); }
function hudText(){ var g=G(), sp=D.SPOT_BY_ID.basslake; return (TW.map?TW.map.name.toUpperCase():'HARLOW')+' · '+T.season.toUpperCase()+' · '+g.clockAt(sp); }
TW.hour=function(){ return G().hourAt(D.SPOT_BY_ID.basslake); };
TW.enter=function(){ var g=G(); if(!g||!g.s||TW.on) return;
  if(!cv){ cv=$('townCanvas'); cx=cv.getContext('2d'); bind(); }
  var want=T.seasonOf(new Date()); if(TW.forceSeason) want=TW.forceSeason; if(want!==T.season){ T.setSeason(want); built={}; }
  UI.closeAll(); $('townView').hidden=false; document.body.classList.add('in-town'); TW.on=true; resize();
  var sv=g.s.prefs&&g.s.prefs.town, ok=false;
  if(sv&&TW.MAPS[sv.m]&&sv.m!=='visit'){ ok=place(sv.m,sv.x,sv.y,sv.d||0); if(ok&&!boxFree(TW.map,TW.pl.x,TW.pl.y)) ok=false; }
  if(!ok){ var sp=TW.SPAWN||{m:'harlow',x:31,y:29,d:3}; place(sp.m,tileC(sp.x),sp.y*TS+TS-4,sp.d); }
  TW.fade=1; TW.fadeDir=-1; last=0; cancelAnimationFrame(raf); raf=requestAnimationFrame(loop); TW.hud();
  if(TW.onEnter) TW.onEnter(); };
TW.exit=function(){ if(!TW.on) return; save(); TW.on=false; TW.keys={}; joy=null; cancelAnimationFrame(raf); $('townView').hidden=true; document.body.classList.remove('in-town'); endTalk(true); if(TW.onExit) TW.onExit(); var g=G(); if(g&&g.s) g.renderAll(); };
function hud(){ var g=G(); if(!g||!g.s) return; $('townCoins').textContent=D.money(g.s.coins); $('townWhere').textContent=hudText();
  var on=g.lines().some(function(l){ return g.hooked(l); }); $('townFish').classList.toggle('alert',on); $('townFish').textContent=on?'FISH ON!':'FISH'; }
TW.hud=hud;

/* ---------- the talk box ---------- */
var talk=null;
/* TW.say(who, lines) shows lines one at a time. who: {name, look} or a name. A line can be text, or {t:text, pick:[{t:label, fn:function}]}.
   Returns a promise that settles when the talk is over (with the choice picked, if there was one). */
TW.say=function(who,lines){ if(typeof lines==='string') lines=[lines]; endTalk(true);
  return new Promise(function(res){ talk={who:who,lines:lines.slice(),i:0,shown:0,res:res,picked:null}; TW.talking=true; TW.path=null; TW.keys={}; joy=null;
    var box=$('townTalk'), p=$('talkFace'); p.innerHTML=''; if(who&&who.look){ p.appendChild(T.portrait(who.look)); p.hidden=false; } else p.hidden=true;
    $('talkName').textContent=who?(who.name||who):''; if(who&&who.html){ var sp=document.createElement('span'); sp.className='tt-sub'; sp.innerHTML=who.html; $('talkName').appendChild(sp); } $('talkName').hidden=!who; box.hidden=false; $('townAct').hidden=true; line(); }); };
function line(){ var l=talk.lines[talk.i]; talk.text=typeof l==='string'?l:l.t; talk.pick=(typeof l==='object'&&l.pick)||null; talk.shown=0; $('talkPick').innerHTML=''; $('talkMore').hidden=true; $('talkText').textContent=''; }
function talkTick(dt){ if(!talk) return; if(talk.shown<talk.text.length){ talk.shown=Math.min(talk.text.length,talk.shown+dt*60); $('talkText').textContent=talk.text.slice(0,Math.floor(talk.shown)); if(talk.shown>=talk.text.length) shownAll(); } }
function shownAll(){ talk.shown=talk.text.length; $('talkText').textContent=talk.text;
  if(talk.pick){ var box=$('talkPick'); box.innerHTML=''; talk.pick.forEach(function(c,i){ var b=document.createElement('button'); b.type='button'; b.className='pbtn'+(c.gold?' gold':''); b.textContent=c.t; b.onclick=function(e){ e.stopPropagation(); var t=talk; t.picked=i; var r=c.fn&&c.fn(); if(talk===t) next(true); return r; }; box.appendChild(b); }); }
  else $('talkMore').hidden=false; }
function next(force){ if(!talk) return; if(talk.shown<talk.text.length){ shownAll(); return; } if(talk.pick&&!force) return;
  talk.i++; if(talk.i>=talk.lines.length){ endTalk(); return; } line(); }
function endTalk(quiet){ if(!talk){ $('townTalk')&&($('townTalk').hidden=true); TW.talking=false; return; } var t=talk; talk=null; TW.talking=false; $('townTalk').hidden=true; cool=0.25; t.res(quiet?null:t.picked); }
TW.endTalk=endTalk;

/* ---------- input ---------- */
function typing(){ var a=document.activeElement; return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'); }
function idle(){ return TW.on&&!TW.busy&&!TW.talking&&!TW.busyPanel&&!UI.anyOpen()&&$('confirmOv').hidden&&$('nameOv').hidden; }
function bind(){
  root.addEventListener('resize',function(){ if(TW.on) resize(); });
  root.addEventListener('keydown',function(e){ if(!TW.on||typing()||UI.anyOpen()) return; if(TW.busyPanel){ if(e.key==='Escape') TW.closePanel(); return; } var k=e.key.toLowerCase();
    if(TW.talking){ if(k===' '||k==='enter'||k==='e'){ e.preventDefault(); if(!e.repeat) next(); } return; }
    if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].indexOf(k)>=0){ TW.keys[k]=true; TW.path=null; TW.goal=null; e.preventDefault(); }
    else if((k==='e'||k===' '||k==='enter')&&!e.repeat){ e.preventDefault(); use(); } });
  root.addEventListener('keyup',function(e){ delete TW.keys[e.key.toLowerCase()]; });
  root.addEventListener('blur',function(){ TW.keys={}; joy=null; });
  cv.addEventListener('pointerdown',function(e){ if(TW.talking){ next(); return; } if(!idle()) return; try{ cv.setPointerCapture(e.pointerId); }catch(x){} joy={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,drag:false,t:performance.now()}; });
  cv.addEventListener('pointermove',function(e){ if(!joy||joy.id!==e.pointerId) return; joy.x=e.clientX; joy.y=e.clientY; if(!joy.drag&&Math.hypot(joy.x-joy.sx,joy.y-joy.sy)>12){ joy.drag=true; TW.path=null; TW.goal=null; } });
  var up=function(e){ if(!joy||joy.id!==e.pointerId) return; var j=joy; joy=null; if(!j.drag&&idle()) tap(j.sx,j.sy); };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',function(){ joy=null; });
  $('townTalk').addEventListener('click',function(){ next(); });
  $('townAct').addEventListener('click',function(){ use(); });
  $('townFish').onclick=function(){ TW.exit(); };
  $('townBag').onclick=function(){ UI.open('bucketOv'); };
  $('townMenu').onclick=function(){ UI.open('menuOv'); };
}
function toWorld(cxp,cyp){ var b=cv.getBoundingClientRect(); return {x:TW.cam.x+(cxp-b.left)/TW.scale,y:TW.cam.y+(cyp-b.top)/TW.scale}; }
function plTile(){ return [Math.floor(TW.pl.x/TS),Math.floor((TW.pl.y-2)/TS)]; }
/* a tap or click: walk there. Tapping a person or a thing you can use walks up to it and uses it. */
function tap(cxp,cyp){ var m=TW.map, w=toWorld(cxp,cyp), tx=Math.floor(w.x/TS), ty=Math.floor(w.y/TS), p=plTile(), target=null, i;
  if(TW.onTap&&TW.onTap(tx,ty,w)) return;
  for(i=0;i<m.npcs.length;i++){ var n=m.npcs[i]; if(!n.hidden&&Math.abs(w.x-n.x)<9&&w.y>n.y-18&&w.y<n.y+4){ target={npc:n,x:Math.floor(n.x/TS),y:Math.floor((n.y-2)/TS),w:1,h:1}; break; } }
  if(!target) for(i=0;i<m.acts.length;i++){ var a=m.acts[i]; if(a.hidden&&a.hidden()) continue; var top=a.tall?a.y-a.tall:a.y; if(tx>=a.x&&tx<a.x+a.w&&ty>=top&&ty<a.y+a.h){ target={act:a,x:a.x,y:a.y,w:a.w,h:a.h}; break; } }
  var occupied=function(x,y){ return m.npcs.some(function(n){ return !n.hidden&&Math.floor(n.x/TS)===x&&Math.floor((n.y-2)/TS)===y; }); };
  var path=target?route(m,p[0],p[1],function(x,y){ return near(x,y,target)||(target.act&&target.act.on&&x>=target.x&&x<target.x+target.w&&y>=target.y&&y<target.y+target.h); },occupied)
    :solidAt(m,tx,ty)?route(m,p[0],p[1],function(x,y){ return Math.abs(x-tx)+Math.abs(y-ty)===1; },occupied):route(m,p[0],p[1],function(x,y){ return x===tx&&y===ty; },occupied);
  if(!path) return; TW.path=path; TW.goal=target; TW.mark={x:w.x,y:w.y,t:0.5}; if(!path.length) arrive(); }
function arrive(){ var g=TW.goal; TW.path=null; TW.goal=null; if(!g) return;
  var cxp=(g.x+g.w/2)*TS, cyp=(g.y+g.h/2)*TS, dx=cxp-TW.pl.x, dy=cyp-(TW.pl.y-3); TW.pl.dir=Math.abs(dx)>Math.abs(dy)?(dx<0?1:2):(dy<0?3:0);
  if(g.npc) TW.talkTo(g.npc); else if(g.act) g.act.fn(TW,g.act); }
function reach(){ var m=TW.map, best=null, bd=1e9, px=TW.pl.x, py=TW.pl.y-3, i;
  for(i=0;i<m.npcs.length;i++){ var n=m.npcs[i]; if(n.hidden) continue; var d=Math.hypot(n.x-px,(n.y-3)-py); if(d<20&&d<bd){ bd=d; best={npc:n,label:'TALK TO '+(n.first||n.name.split(' ')[0]).toUpperCase()}; } }
  for(i=0;i<m.acts.length;i++){ var a=m.acts[i]; if(a.hidden&&a.hidden()) continue; var x0=a.x*TS, y0=a.y*TS, x1=x0+a.w*TS, y1=y0+a.h*TS, dx=Math.max(x0-px,0,px-x1), dy=Math.max(y0-py,0,py-y1), d2=Math.hypot(dx,dy);
    if(d2<=(a.reach||9)&&d2<bd){ bd=d2; best={act:a,label:typeof a.label==='function'?a.label(TW):a.label}; } }
  return best; }
function use(){ if(!idle()||cool>0) return; var r=reach(); if(!r) return; TW.path=null; TW.goal=null;
  if(r.npc){ var n=r.npc, dx=n.x-TW.pl.x, dy=n.y-TW.pl.y; TW.pl.dir=Math.abs(dx)>Math.abs(dy)?(dx<0?1:2):(dy<0?3:0); TW.talkTo(n); } else r.act.fn(TW,r.act); }
TW.use=use;
/* walk to a tile (used by scenes and tests). Returns false if there is no way there. */
TW.walkTo=function(tx,ty){ var m=TW.map, p=plTile(), path=route(m,p[0],p[1],function(x,y){ return x===tx&&y===ty; },function(x,y){ return m.npcs.some(function(n){ return !n.hidden&&Math.floor(n.x/TS)===x&&Math.floor((n.y-2)/TS)===y; }); }); if(path){ TW.path=path; TW.goal=null; } return !!path; };
TW.talkTo=function(n){ n.dir=Math.abs(TW.pl.x-n.x)>Math.abs(TW.pl.y-n.y)?(TW.pl.x<n.x?1:2):(TW.pl.y<n.y?3:0); n.stopT=1.5; if(TW.onTalk) TW.onTalk(n); else TW.say(n,n.hello||'...'); };

/* ---------- every frame ---------- */
function move(dt){ var p=TW.pl, m=TW.map, vx=0, vy=0, k=TW.keys, cap=1e9;
  if(idle()){
    if(k.arrowleft||k.a) vx-=1; if(k.arrowright||k.d) vx+=1; if(k.arrowup||k.w) vy-=1; if(k.arrowdown||k.s) vy+=1;
    if(joy&&joy.drag){ var jx=joy.x-joy.sx, jy=joy.y-joy.sy, jl=Math.hypot(jx,jy); if(jl>12){ vx=jx/jl; vy=jy/jl; if(Math.abs(vx)<0.38) vx=0; if(Math.abs(vy)<0.38) vy=0; } }
    if(!vx&&!vy&&TW.path){ if(!TW.path.length) arrive(); else { var node=TW.path[0], gx=tileC(node[0]), gy=node[1]*TS+TS-5, ddx=gx-p.x, ddy=gy-p.y, dl=Math.hypot(ddx,ddy); if(dl<0.5){ TW.path.shift(); if(!TW.path.length) arrive(); } else { vx=ddx/dl; vy=ddy/dl; cap=dl; } } }
  }
  var len=Math.hypot(vx,vy); p.moving=len>0;
  if(p.moving){ vx/=len; vy/=len; var sp=Math.min(cap,(TW.speed||74)*dt), nx=p.x+vx*sp, ny=p.y+vy*sp, hit=function(x,y){ return !boxFree(m,x,y)||m.npcs.some(function(n){ return !n.hidden&&Math.abs(n.x-x)<9&&Math.abs(n.y-y)<7&&Math.hypot(n.x-x,n.y-y)<Math.hypot(n.x-p.x,n.y-p.y); }); };
    if(!hit(nx,p.y)) p.x=nx; else if(TW.path&&!TW.goal){ /* nudged off the path */ }
    if(!hit(p.x,ny)) p.y=ny;
    p.dir=Math.abs(vx)>Math.abs(vy)?(vx<0?1:2):(vy<0?3:0); p.anim+=dt*9;
    if(TW.path){ if(Math.abs(p.x-(p.lx||0))+Math.abs(p.y-(p.ly||0))<0.05){ p.stuck=(p.stuck||0)+dt; if(p.stuck>0.5){ TW.path=null; TW.goal=null; p.stuck=0; } } else p.stuck=0; } p.lx=p.x; p.ly=p.y;
  } else p.anim=0;
  // doors and other things you trigger by walking onto them
  if(cool<=0&&!TW.busy){ var tx=Math.floor(p.x/TS), ty=Math.floor((p.y-2)/TS);
    for(var i=0;i<m.doors.length;i++){ var d=m.doors[i]; if(d.x===tx&&d.y===ty){ TW.go(d.to,d.tx,d.ty,d.dir); break; } } }
}
function camera(){ var m=TW.map, W=m.w*TS, H=m.h*TS; TW.cam.x=W<=TW.vw?(W-TW.vw)/2:Math.max(0,Math.min(W-TW.vw,TW.pl.x-TW.vw/2)); TW.cam.y=H<=TW.vh?(H-TW.vh)/2:Math.max(0,Math.min(H-TW.vh,TW.pl.y-10-TW.vh/2)); }
function dark(){ var h=TW.forceHour!=null?TW.forceHour:TW.hour(); return h>=7&&h<18?0:h>=18&&h<21?(h-18)/3*0.55:h>=5&&h<7?(7-h)/2*0.55:0.55; }
TW.dark=dark;
function drawPerson(look,x,y,dir,anim,moving){ var c=T.person(look,dir,moving?Math.floor(anim)%4:0); cx.drawImage(c,Math.round(x-6),Math.round(y-15)+(moving&&Math.floor(anim)%2?-1:0)); }
function draw(){ var m=TW.map, s=TW.scale*TW.dpr, i; cx.setTransform(1,0,0,1,0,0); cx.imageSmoothingEnabled=false; cx.fillStyle=m.indoor?'#070B16':T.P.water[1]; cx.fillRect(0,0,cv.width,cv.height);
  var camx=Math.round(TW.cam.x*TW.scale)/TW.scale, camy=Math.round(TW.cam.y*TW.scale)/TW.scale;
  cx.setTransform(s,0,0,s,-camx*s,-camy*s);
  cx.drawImage(layer(m,m.indoor?0:TW.frame),0,0);
  if(TW.mark&&TW.mark.t>0){ cx.fillStyle='rgba(255,231,160,'+(TW.mark.t*1.4).toFixed(2)+')'; var r=3+(0.5-TW.mark.t)*10; cx.fillRect(TW.mark.x-r,TW.mark.y-1,r*2,1); cx.fillRect(TW.mark.x-1,TW.mark.y-r/2,1,r); }
  var list=[], x0=camx-48, x1=camx+TW.vw+48, y0=camy-8, y1=camy+TW.vh+110;
  for(i=0;i<m.objs.length;i++){ var o=m.objs[i]; if(o.flat) continue; var sp=sprite(o); if(sp.x>x1||sp.x+sp.c.width<x0||sp.y>y1||sp.y+sp.c.height<y0) continue; list.push({k:sp.key,o:sp}); }
  for(i=0;i<m.npcs.length;i++){ var n=m.npcs[i]; if(!n.hidden) list.push({k:n.y,n:n}); }
  if(TW.others) for(i=0;i<TW.others.length;i++){ var ot=TW.others[i]; if(ot.m===m.id) list.push({k:ot.y,p:ot}); }
  list.push({k:TW.pl.y,me:true});
  list.sort(function(a,b){ return a.k-b.k; });
  for(i=0;i<list.length;i++){ var e=list[i];
    if(e.o) cx.drawImage(e.o.c,e.o.x,e.o.y);
    else if(e.n){ shadow(e.n.x,e.n.y); drawPerson(e.n.look,e.n.x,e.n.y,e.n.dir,e.n.anim||0,e.n.moving); if(e.n.mark) bubble(e.n.x,e.n.y-20,e.n.mark); }
    else if(e.p){ shadow(e.p.x,e.p.y); drawPerson(e.p.look,e.p.x,e.p.y,e.p.dir,e.p.anim||0,e.p.moving); }
    else { shadow(TW.pl.x,TW.pl.y); drawPerson(TW.look,TW.pl.x,TW.pl.y,TW.pl.dir,TW.pl.anim,TW.pl.moving); } }
  if(TW.drawOver) TW.drawOver(cx,m);
  // night
  var dk=m.indoor?0:dark();
  if(dk>0){ cx.setTransform(1,0,0,1,0,0); cx.fillStyle='rgba(8,14,52,'+dk.toFixed(3)+')'; cx.fillRect(0,0,cv.width,cv.height); cx.setTransform(s,0,0,s,-camx*s,-camy*s);
    var L=Math.min(1,dk*2.2); cx.globalAlpha=L;
    for(i=0;i<list.length;i++){ var b=list[i].o; if(!b) continue; if(b.lights) for(var j=0;j<b.lights.length;j++){ var l=b.lights[j]; cx.fillStyle='#FFD86A'; cx.fillRect(b.x+l.x,b.y+l.y,l.w,l.h); cx.fillStyle='#FFF2B0'; cx.fillRect(b.x+l.x+1,b.y+l.y+1,l.w-2,2); } }
    cx.globalCompositeOperation='lighter';
    for(i=0;i<m.objs.length;i++){ var g=m.objs[i]; if(!g.glow) continue; var gs=sprite(g), gx=gs.x+gs.c.width/2+(g.glow.x||0), gy=gs.y+(g.glow.y||4), gr=g.glow.r||26; if(gx<x0-gr||gx>x1+gr||gy<y0-gr||gy>y1+gr) continue; cx.drawImage(glowC(),gx-gr,gy-gr,gr*2,gr*2); }
    cx.globalCompositeOperation='source-over'; cx.globalAlpha=1; }
  // names of other players
  if(TW.others&&TW.others.length){ cx.setTransform(1,0,0,1,0,0); cx.textAlign='center'; cx.font=Math.round(6*TW.dpr*Math.max(1,TW.scale/2))+'px "Press Start 2P",monospace';
    for(i=0;i<TW.others.length;i++){ var op=TW.others[i]; if(op.m!==m.id) continue; var sx=(op.x-camx)*s, sy=(op.y-19-camy)*s; cx.fillStyle='rgba(5,11,28,.7)'; var tw=cx.measureText(op.name).width; cx.fillRect(sx-tw/2-3*TW.dpr,sy-8*TW.dpr*Math.max(1,TW.scale/2),tw+6*TW.dpr,10*TW.dpr*Math.max(1,TW.scale/2)); cx.fillStyle=op.friend?'#5CF08A':'#EAF5FF'; cx.fillText(op.name,sx,sy);
      if(op.emote&&op.emoteT>0){ cx.font=Math.round(14*TW.dpr*Math.max(1,TW.scale/2))+'px sans-serif'; cx.fillText(op.emote,sx,sy-12*TW.dpr*Math.max(1,TW.scale/2)); cx.font=Math.round(6*TW.dpr*Math.max(1,TW.scale/2))+'px "Press Start 2P",monospace'; } } }
  if(TW.myEmote&&TW.myEmoteT>0){ cx.setTransform(1,0,0,1,0,0); cx.textAlign='center'; cx.font=Math.round(14*TW.dpr*Math.max(1,TW.scale/2))+'px sans-serif'; cx.fillText(TW.myEmote,(TW.pl.x-camx)*s,(TW.pl.y-20-camy)*s); }
  if(joy&&joy.drag){ cx.setTransform(TW.dpr,0,0,TW.dpr,0,0); var b2=cv.getBoundingClientRect(), jx=joy.sx-b2.left, jy=joy.sy-b2.top, ddx=joy.x-joy.sx, ddy=joy.y-joy.sy, dl=Math.hypot(ddx,ddy), mx=Math.min(dl,34); cx.fillStyle='rgba(234,245,255,.16)'; cx.beginPath(); cx.arc(jx,jy,40,0,7); cx.fill(); cx.fillStyle='rgba(255,201,74,.75)'; cx.beginPath(); cx.arc(jx+(dl?ddx/dl*mx:0),jy+(dl?ddy/dl*mx:0),16,0,7); cx.fill(); }
  if(TW.drawScreen){ cx.setTransform(TW.dpr,0,0,TW.dpr,0,0); TW.drawScreen(cx,cv.width/TW.dpr,cv.height/TW.dpr,m); }
  if(TW.fade>0){ cx.setTransform(1,0,0,1,0,0); cx.fillStyle='rgba(3,7,18,'+Math.min(1,TW.fade).toFixed(3)+')'; cx.fillRect(0,0,cv.width,cv.height); }
}
function shadow(x,y){ cx.fillStyle='rgba(0,0,0,.22)'; cx.fillRect(Math.round(x-4),Math.round(y-1),8,2); cx.fillRect(Math.round(x-3),Math.round(y+1),6,1); }
function bubble(x,y,ch){ cx.fillStyle='#F4F0E0'; cx.fillRect(Math.round(x-4),Math.round(y-8),9,9); cx.fillRect(Math.round(x-1),Math.round(y+1),2,2); cx.fillStyle=ch==='!'?'#E5484D':ch==='?'?'#3A6EA8':'#E0508A';
  if(ch==='!'){ cx.fillRect(Math.round(x),Math.round(y-7),1,4); cx.fillRect(Math.round(x),Math.round(y-2),1,1); } else if(ch==='?'){ cx.fillRect(Math.round(x-1),Math.round(y-7),3,1); cx.fillRect(Math.round(x+1),Math.round(y-6),1,2); cx.fillRect(Math.round(x),Math.round(y-4),1,1); cx.fillRect(Math.round(x),Math.round(y-2),1,1); }
  else { cx.fillRect(Math.round(x-2),Math.round(y-6),2,2); cx.fillRect(Math.round(x+1),Math.round(y-6),2,2); cx.fillRect(Math.round(x-2),Math.round(y-5),5,2); cx.fillRect(Math.round(x-1),Math.round(y-3),3,1); cx.fillRect(Math.round(x),Math.round(y-2),1,1); } }
function glowC(){ if(glow) return glow; glow=document.createElement('canvas'); glow.width=glow.height=64; var g=glow.getContext('2d'), gr=g.createRadialGradient(32,32,2,32,32,32); gr.addColorStop(0,'rgba(255,216,120,.55)'); gr.addColorStop(0.5,'rgba(255,190,90,.18)'); gr.addColorStop(1,'rgba(255,180,80,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return glow; }
var hudT=0;
function loop(ms){ if(!TW.on) return; raf=requestAnimationFrame(loop); var dt=last?Math.min(0.05,(ms-last)/1000):0.016; last=ms; TW.t+=dt; TW.frame=Math.floor(TW.t*2.2)%3; if(cool>0) cool-=dt;
  if(TW.fadeDir){ TW.fade+=TW.fadeDir*dt*5; if(TW.fadeDir>0&&TW.fade>=1){ TW.fade=1; TW.fadeDir=0; var f=TW.afterFade; TW.afterFade=null; if(f) f(); } else if(TW.fadeDir<0&&TW.fade<=0){ TW.fade=0; TW.fadeDir=0; } }
  if(TW.mark) TW.mark.t-=dt; if(TW.myEmoteT>0) TW.myEmoteT-=dt; if(TW.others) TW.others.forEach(function(o){ if(o.emoteT>0) o.emoteT-=dt; });
  move(dt); if(TW.tick) TW.tick(dt); talkTick(dt); camera(); draw();
  var r=idle()&&cool<=0?reach():null, lab=r?r.label:null; if(lab!==prompt){ prompt=lab; var b=$('townAct'); b.hidden=!lab; if(lab) b.innerHTML=(matchMedia('(hover:hover)').matches?'<span class="key">E</span>':'')+lab; }
  hudT-=dt; if(hudT<=0){ hudT=1; TW.hud(); } }
/* for tests and for other files */
TW._={tileC:tileC,plTile:plTile,place:place,boxFree:boxFree,solidAt:solidAt,reach:reach,tap:tap,next:next,built:function(){ return built; },talk:function(){ return talk; },toWorld:toWorld,save:save};
})(typeof window!=='undefined'?window:this);
