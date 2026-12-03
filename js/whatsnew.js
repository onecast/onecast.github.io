/* One Cast: the "What's new" box. It shows once per player (saved on their account, so not again on another device) the first
   time they come in after the December 2026 update. Players who started after the update never see it. */
(function(root){
'use strict';
var D=root.OC, A=root.ART, UI=root.UI, $=function(id){ return document.getElementById(id); };
var KEY='news2026dec';
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
function G(){ return root.G; }
function go(fn){ return function(){ UI.closeAll(); setTimeout(fn,60); }; }
/* the pictures */
function townPic(){ var T=root.TOWNART, c=document.createElement('canvas'); c.width=34; c.height=26; var x=c.getContext('2d'); x.imageSmoothingEnabled=false;
  try{ ['gus','rosa'].forEach(function(id,i){ var P=root.TOWN.NPC[id]; x.drawImage(T.person(P.look,0,0),1+i*16,1); }); }catch(e){} c.className='wn-pic px'; return c; }
function clubPic(){ var c; try{ c=UI.lodgeCanvas(3); }catch(e){ c=document.createElement('canvas'); } c.className='wn-pic px'; return c; }
function fishPic(sp){ var w=el('div','wn-pic'); try{ w.appendChild(A.fishImg(sp,40,false,2,null,null,'')); }catch(e){} return w; }
function render(){ var body=$('whatsNewBody'), g=G(); body.innerHTML='';
  body.appendChild(el('p','wn-lead','The biggest One Cast update yet is here. Here is what\'s new:'));
  var xmas=D.eventOn&&D.eventOn('christmas'), gifts=UI.giftsWaiting?UI.giftsWaiting():0;
  var cards=[
    {pic:townPic(),h:'THE TOWN OF HARLOW',t:'Press the gold <b>TOWN</b> button to walk around a town by the lake. Make friends, fix up the town, decorate your own cabin, and solve the mystery of the lake.',b:['GO TO HARLOW',go(function(){ if(root.TOWN) root.TOWN.enter(); })]},
    {pic:clubPic(),h:'CLUBS',t:'Team up with up to <b>20</b> friends. Build a <b>Lodge</b> that makes your fish worth more, and race other clubs every week.',b:['SEE CLUBS',go(function(){ UI.open('clubOv'); })]},
    xmas?{pic:fishPic('peppermintperch'),h:'CHRISTMAS',t:'Three <b>Christmas fish</b>, Santa outfits, candy-cane boat paint, and <b>a present every day</b> until Christmas.',b:[gifts?'OPEN '+(gifts>1?'YOUR '+gifts+' PRESENTS':'YOUR PRESENT'):'SEE CHRISTMAS',go(function(){ UI.open('eventOv'); })]}:null,
    {pic:fishPic('largemouth'),h:'BIGGER DERBY PRIZES',t:'1st place now wins <b>'+D.money(D.DERBY.prizes[0])+'</b>, and the whole top 10 gets paid.',b:['SEE THE DERBY',go(function(){ UI.open('derbyOv'); })]}
  ].filter(Boolean);
  cards.forEach(function(c){ var row=el('div','wn-card'); row.appendChild(c.pic); var txt=el('div',null,'<div class="wn-h">'+c.h+'</div><div class="wn-t">'+c.t+'</div>'); txt.appendChild(btn('pbtn',c.b[0],c.b[1])); row.appendChild(txt); body.appendChild(row); });
  var end=el('div','reset-row'); end.appendChild(btn('pbtn gold','LET\'S GO FISHING',function(){ UI.closeAll(); })); body.appendChild(end); }
UI.RENDER.whatsNewOv=render;
UI.whatsNew=function(){ UI.open('whatsNewOv'); };
/* show it once, to players who were here before the update */
var tried=false;
UI.whatsNewIntro=function(){ var g=G(); if(tried||!g||!g.s||!g.s.prefs) return false; tried=true;
  if(g.s.prefs[KEY]) return false;
  var old=Object.keys(g.s.journal||{}).length>0||((g.s.stats||{}).catches||0)>0;
  var p={}; p[KEY]=1; g.prefs(p);
  if(!old) return false;
  try{ localStorage.setItem('onecast.seenChristmas2026','1'); }catch(e){}   // this box covers Christmas: don't show the Christmas page on top of it
  setTimeout(function(){ if(!(root.TOWN&&root.TOWN.on)) UI.open('whatsNewOv'); },1200); return true; };
})(typeof window!=='undefined'?window:this);
