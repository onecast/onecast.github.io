/* One Cast: other players in Harlow. Every few seconds the game tells the server where you are standing and gets back
   everyone else in the same place, so you see each other walk around. No chat here: you can wave, and tap someone to see
   their profile. Your own cabin is private. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, N=root.NET, UI=root.UI;
function G(){ return root.G; }
function $(id){ return document.getElementById(id); }
var EMOTE={wave:'👋',smile:'😀',fish:'🎣',heart:'❤️',thumb:'👍',laugh:'😂'};
var others={}, timer=0, pending=null, busy=false, count=0;
TW.others=[];
function ping(){ if(!TW.on||busy||!TW.map||TW.map.id==='visit'||document.hidden) return; busy=true; var e=pending; pending=null;
  N.me('town_ping',{p_map:TW.map.id,p_x:Math.round(TW.pl.x),p_y:Math.round(TW.pl.y),p_dir:TW.pl.dir,p_emote:e}).then(function(r){ busy=false; count=r.n||0; var seen={}, m=TW.map.id;
    (r.others||[]).forEach(function(o){ seen[o.pid]=1; var c=others[o.pid];
      if(!c||c.m!==m){ c=others[o.pid]={pid:o.pid,m:m,x:o.x,y:o.y,dir:o.dir,anim:0,moving:false}; }
      c.tx=o.x; c.ty=o.y; c.tdir=o.dir; c.name=o.name; c.friend=o.friend; c.look=T.lookOf(o.outfit||D.DEFAULT_OUTFIT);
      if(o.emote&&o.emote!==c.lastEmote){ c.emote=EMOTE[o.emote]; c.emoteT=3; } c.lastEmote=o.emote; });
    Object.keys(others).forEach(function(k){ if(!seen[k]) delete others[k]; }); TW.others=Object.keys(others).map(function(k){ return others[k]; }); label();
  }).catch(function(){ busy=false; }); }
function label(){ var b=$('townWave'); if(b) b.title=count?count+' other angler'+(count>1?'s':'')+' in town right now':'Nobody else is in town right now'; var c=$('townCount'); if(c){ c.hidden=!count; c.textContent=count+' IN TOWN'; } }
/* glide everyone toward where the server last saw them */
var ot=TW.tick; TW.tick=function(dt){ if(ot) ot(dt); timer-=dt; if(timer<=0){ timer=TW.pingEvery||3; ping(); }
  for(var i=0;i<TW.others.length;i++){ var o=TW.others[i], dx=o.tx-o.x, dy=o.ty-o.y, dl=Math.hypot(dx,dy);
    if(dl>120){ o.x=o.tx; o.y=o.ty; o.moving=false; } else if(dl>1){ var sp=Math.min(dl,80*dt); o.x+=dx/dl*sp; o.y+=dy/dl*sp; o.dir=Math.abs(dx)>Math.abs(dy)?(dx<0?1:2):(dy<0?3:0); o.moving=true; o.anim+=dt*9; } else { o.moving=false; o.dir=o.tdir; } } };
var om=TW.onMap; TW.onMap=function(m){ if(om) om(m); others={}; TW.others=[]; timer=0.3; };
var ox=TW.onExit; TW.onExit=function(){ if(ox) ox(); others={}; TW.others=[]; };
/* tapping another player opens their profile */
var otap=TW.onTap; TW.onTap=function(tx,ty,w){ if(otap&&otap(tx,ty,w)) return true; if(!w) return false;
  for(var i=0;i<TW.others.length;i++){ var o=TW.others[i]; if(Math.abs(w.x-o.x)<9&&w.y>o.y-18&&w.y<o.y+4){ UI.profile(o.pid); return true; } } return false; };
TW.emote=function(k){ if(!EMOTE[k]) return; pending=k; TW.myEmote=EMOTE[k]; TW.myEmoteT=3; timer=0; };
function boot(){ var side=$('townSide'); if(!side||$('townWave')) return;
  var b=document.createElement('button'); b.type='button'; b.className='pbtn'; b.id='townWave'; b.textContent='WAVE'; var box=document.createElement('div'); box.className='town-emotes'; box.id='townEmotes'; box.hidden=true;
  Object.keys(EMOTE).forEach(function(k){ var e=document.createElement('button'); e.type='button'; e.textContent=EMOTE[k]; e.setAttribute('aria-label',k); e.onclick=function(){ TW.emote(k); box.hidden=true; }; box.appendChild(e); });
  b.onclick=function(){ box.hidden=!box.hidden; }; side.appendChild(b); side.appendChild(box);
  var c=document.createElement('span'); c.className='chip'; c.id='townCount'; c.hidden=true; var chips=document.querySelector('.town-top .chips'); if(chips) chips.appendChild(c); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})(typeof window!=='undefined'?window:this);
