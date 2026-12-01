/* One Cast: the seasons and the four festivals in Harlow. The town follows the real calendar: snow in winter, blossom in
   spring, falling leaves in autumn, fireflies on summer nights. During a festival the square is dressed up, everyone
   gathers there in the evening, and a booth swaps festival fish for tickets and tickets for prizes. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, A=root.ART, N=root.NET;
function G(){ return root.G; }
function $(id){ return document.getElementById(id); }
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }

/* ---------- weather in the air ---------- */
var bits=[];
function seed(n){ bits=[]; for(var i=0;i<n;i++) bits.push({x:Math.random(),y:Math.random(),s:0.5+Math.random(),p:Math.random()*6.28}); }
TW.drawScreen=function(cx,w,h,m){ if(m.indoor) return; var s=T.season, night=TW.dark()>0.3, i, b, t=TW.t;
  if(s==='winter'){ if(bits.length!==46) seed(46); cx.fillStyle='rgba(246,251,255,.85)'; for(i=0;i<bits.length;i++){ b=bits[i]; var x=((b.x*w+Math.sin(t*0.7+b.p)*14+t*6*b.s)%w+w)%w, y=(b.y*h+t*26*b.s)%h, z=b.s>1.1?3:2; cx.fillRect(Math.round(x),Math.round(y),z,z); } }
  else if(s==='fall'||s==='spring'){ if(bits.length!==16) seed(16); for(i=0;i<bits.length;i++){ b=bits[i]; var lx=((b.x*w+t*18*b.s+Math.sin(t+b.p)*22)%w+w)%w, ly=(b.y*h+t*20*b.s)%h; cx.fillStyle=s==='fall'?['#D8772A','#EDAE3E','#B3521E'][i%3]:['#F6B4D0','#FFFFFF','#F4A0C0'][i%3]; cx.fillRect(Math.round(lx),Math.round(ly),3,2); cx.fillRect(Math.round(lx)+1,Math.round(ly)+2,2,1); } }
  else if(night){ if(bits.length!==12) seed(12); for(i=0;i<bits.length;i++){ b=bits[i]; var a=0.35+0.35*Math.sin(t*2*b.s+b.p); if(a<0.2) continue; cx.fillStyle='rgba(220,255,140,'+a.toFixed(2)+')'; cx.fillRect(Math.round(b.x*w+Math.sin(t*0.4+b.p)*30),Math.round(h*0.3+b.y*h*0.6+Math.cos(t*0.5+b.p)*18),3,3); } } };

/* ---------- festivals ---------- */
function key(){ var g=G(); return (g&&g.s&&g.s.fest)||null; }
function season(){ var k=key(); return k?k.split('-')[0]:null; }
function def(){ var s=season(); return s?D.TOWN.fests[s]:null; }
TW.festKey=key;
TW.festOn=function(){ return !!key()&&TW.fixed('fest'); };
/* during a festival: Opal minds the booth all day, and everyone comes to the square in the evening */
var GATHER={opal:[30,20,0],gus:[29,16,0],rosa:[33,16,0],mae:[33,20,3],rex:[35,19,1],juno:[31,15,0],silas:[29,21,3],hank:[35,17,1]};
TW.festSpot=function(id,hour){ if(!TW.festOn()) return null; if(id==='opal'&&hour>=9&&hour<21) return [9,'harlow',30,20,0]; if(hour>=17&&hour<21&&GATHER[id]&&id!=='opal'){ if(id==='rosa'&&!TW.fixed('diner')) return null; var g=GATHER[id]; return [17,'harlow',g[0],g[1],g[2]]; } return null; };
function daysLeft(){ var f=def(); if(!f) return 0; var now=new Date(), y=now.getFullYear(), end=new Date(y,f.to[0]-1,f.to[1],23,59); if(end<now&&f.to[0]<f.from[0]) end=new Date(y+1,f.to[0]-1,f.to[1],23,59); return Math.max(0,Math.ceil((end-now)/86400000)); }
TW.festival=function(){ var f=def(); if(!f) return TW.say(null,'There is no festival on right now.');
  TW.panel(f.name.toUpperCase(),function(body){ body.appendChild(el('p','note','Loading...')); N.me('town_fest').then(function(r){ draw(body,r); }).catch(function(e){ body.innerHTML='<div class="empty">'+esc(e.message)+'</div>'; }); }); };
function draw(body,r){ var g=G(), f=D.TOWN.fests[r.season], fs=r.fest, have=g.s.fish.filter(function(x){ return !x.legend&&!x.released&&!x.variant; }); body.innerHTML='';
  if(!r.on){ body.appendChild(el('div','empty','The festival is over. See you next season!')); return; }
  body.appendChild(el('div','derby-me','<b>'+esc(f.name)+'</b> is on for <b>'+daysLeft()+'</b> more day'+(daysLeft()===1?'':'s')+'. You have <b style="color:var(--gold)">'+fs.tix+' ticket'+(fs.tix===1?'':'s')+'</b>.'));
  if(!r.open){ body.appendChild(el('div','derby-box','Harlow hasn\'t held a festival in eleven years. Finish <b style="color:var(--gold)">Bring Back Harlow Days</b> on the notice board to join in.')); return; }
  body.appendChild(el('div','gear-group','FESTIVAL FISH: BRING THESE FOR TICKETS')); var ul=el('ul','rows');
  f.tasks.forEach(function(t,i){ var sp=D.SP_BY_ID[t.sp], done=fs.done.indexOf(i)>=0, mine=have.filter(function(x){ return x.sp===t.sp; }).length, li=el('li','row'+(done?' dim':'')), pic=el('div','ic'); pic.appendChild(A.fishImg(t.sp,Math.min(30,A.sceneLen(sp.max)+8),false,2,null,null,sp.name)); li.appendChild(pic);
    li.appendChild(el('div',null,'<div class="nm">'+t.n+' '+esc(sp.name)+'</div><div class="sub"><b style="color:var(--gold)">'+t.tix+' tickets</b> · '+(done?'<b style="color:var(--sonar)">DONE</b>':'you have '+mine+' in your bucket')+'</div>'));
    var b=btn('pbtn'+(mine>=t.n&&!done?' gold':''),done?'DONE':'HAND OVER',function(){ b.disabled=true; N.me('town_fest_task',{p_i:i}).then(function(x){ g.s.town=x.town; return g.refresh(true).then(function(){ g.toast('+'+x.tix+' festival tickets!',2600,'good'); r.fest=x.fest; draw(body,r); }); }).catch(function(e){ b.disabled=false; g.fail(e); }); }); b.disabled=done||mine<t.n; li.appendChild(b); ul.appendChild(li); });
  body.appendChild(ul);
  body.appendChild(el('div','gear-group','PRIZES: ONLY AT THIS FESTIVAL')); var ul2=el('ul','rows');
  f.shop.forEach(function(p,i){ var it=p.item&&D.ITEM_BY_ID[p.item], fu=p.furn&&D.TOWN.cabin.furni[p.furn], got=it&&(g.s.items.indexOf(p.item)>=0), li=el('li','row'+(got?' dim':'')), pic=el('div','ic');
    if(it){ var of=Object.assign({},g.s.outfit); of[it.slot]=it.id; var c=A.fisherCanvas(of), cc=document.createElement('canvas'); cc.width=c.width; cc.height=c.height; cc.className='px'; cc.style.width=c.width*2+'px'; cc.getContext('2d').drawImage(c,0,0); pic.appendChild(cc); }
    else { var src=TW.furnSprite(p.furn), cv=document.createElement('canvas'); cv.width=src.width; cv.height=src.height; cv.className='px'; cv.style.width=src.width*2+'px'; cv.getContext('2d').drawImage(src,0,0); pic.appendChild(cv); }
    li.appendChild(pic); li.appendChild(el('div',null,'<div class="nm">'+esc(it?it.name:fu.name)+'</div><div class="sub">'+(it?'To wear':'For your cabin')+(got?' · <b style="color:var(--sonar)">YOURS</b>':'')+'</div>'));
    var b=btn('pbtn gold',p.tix+' TICKETS',function(){ b.disabled=true; N.me('town_fest_buy',{p_i:i}).then(function(x){ g.s.town=x.town; if(x.items) g.s.items=x.items; g.toast('You got: '+(it?it.name+'. It is in your wardrobe.':fu.name+'. It is waiting in your cabin.'),3200,'good'); r.fest=x.fest; draw(body,r); }).catch(function(e){ b.disabled=false; g.fail(e); }); }); b.disabled=got||fs.tix<p.tix; li.appendChild(b); ul2.appendChild(li); });
  body.appendChild(ul2); }
/* a chip at the top while a festival is on, and rebuild the square when one starts or ends */
var lastKey;
var oh=TW.hud; TW.hud=function(){ oh.apply(TW,arguments); var c=$('townFest'), f=def(); if(!c){ c=el('button','chip btn derby'); c.id='townFest'; c.type='button'; c.onclick=function(){ TW.festival(); }; var chips=document.querySelector('.town-top .chips'); if(chips) chips.appendChild(c); }
  c.hidden=!f; if(f) c.innerHTML='<span class="k">FESTIVAL</span><span class="t">'+esc(f.name)+'</span>';
  var k=TW.festOn()?key():null; if(lastKey!==undefined&&k!==lastKey&&TW.on&&TW.map&&TW.map.id==='harlow'&&!TW.talking) TW.rebuild(); lastKey=k; };
})(typeof window!=='undefined'?window:this);
