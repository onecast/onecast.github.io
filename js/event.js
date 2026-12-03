/* One Cast events (Halloween, Christmas): a page with the event's fish, costumes, boat paint and its special derbies,
   shown once when the event starts, plus a colour theme while it is on. At Christmas there is also a present to open every day. */
(function(root){
'use strict';
var D=root.OC, A=root.ART, N=root.NET, UI=root.UI, $=function(id){ return document.getElementById(id); };
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
/* what each event calls its things */
var EV={
  halloween:{title:'HAPPY HALLOWEEN!',menu:'HALLOWEEN EVENT',blurb:'Spooky fish, costumes and boat paint',fish:'SPOOKY FISH',derby:'HALLOWEEN DERBY',seen:'onecast.seenHalloween2026',
    intro:function(t){ return 'The spooky fish are biting until <b>Sunday night at midnight</b> (Eastern), '+t+' from now. When Monday comes, they are gone until next year.'; },shop:'Only sold until Monday, and you keep them forever: '},
  christmas:{title:'MERRY CHRISTMAS!',menu:'CHRISTMAS EVENT',blurb:'A present every day, Christmas fish, costumes and boat paint',fish:'CHRISTMAS FISH',derby:'CHRISTMAS DERBIES',seen:'onecast.seenChristmas2026',
    intro:function(t){ return 'It is Christmas on every water in One Cast. There are lights on the shore, three Christmas fish in <b>Home waters</b>, and a present under the tree for you every day until Christmas Day. It all lasts until <b>New Year\'s Day</b> (Eastern), '+t+' from now.'; },shop:'Only sold until New Year, and you keep them forever: '}
};
function cur(){ return Object.keys(EV).filter(function(k){ return D.eventOn(k); })[0]||null; }
function on(){ return !!cur(); }
function left(ms){ var m=Math.max(0,Math.round(ms/60000)), d=Math.floor(m/1440), h=Math.floor(m%1440/60); return d?d+' day'+(d>1?'s':'')+' '+h+'h':h+'h '+(m%60)+'m'; }
UI.eventBlurb=function(){ var k=cur(); return k?EV[k].blurb+' · ends in '+left(Date.parse(D.EVENTS[k].end)-N.now()):''; };
UI.eventTitle=function(){ var k=cur(); return k?EV[k].menu:'EVENT'; };
UI.eventOn=on;
/* ---- Christmas presents: one a day until Christmas Day; a day you missed can still be opened ---- */
function giftDay(){ var e=D.EVENTS.christmas; if(!e||!e.gifts) return 0; var d0=Date.parse(e.giftsFrom+'T00:00:00-05:00'); return Math.max(0,Math.min(e.gifts.length,Math.floor((N.now()-d0)/86400000)+1)); }
function opened(){ var G=root.G; return (G&&G.s&&G.s.stats&&G.s.stats.xmas)||[]; }
UI.giftsWaiting=function(){ if(!D.eventOn('christmas')) return 0; var o=opened(), n=0; for(var d=1;d<=giftDay();d++) if(o.indexOf(d)<0) n++; return n; };
function things(g){ return (g.items||[]).concat(g.item?[g.item]:[]).filter(function(i){ return D.ITEM_BY_ID[i]; }); }
function giftText(g){ var out=[]; things(g).forEach(function(i){ out.push(D.ITEM_BY_ID[i].name); }); if(g.furn&&D.TOWN.cabin.furni[g.furn]) out.push(D.TOWN.cabin.furni[g.furn].name+' (for your cabin in Harlow)'); if(g.coins) out.push(D.money(g.coins)); return out.join(' and '); }
function presents(body){ var G=root.G, e=D.EVENTS.christmas, today=giftDay(), o=opened(), wait=UI.giftsWaiting();
  body.appendChild(el('div','gear-group','PRESENTS UNDER THE TREE'));
  body.appendChild(el('p','ev-intro',wait?'You have <b>'+wait+'</b> present'+(wait>1?'s':'')+' to open! There is a new one every day until Christmas Day: more money every day, clothes and boat paints you cannot buy anywhere else, and <b>'+D.money(e.gifts[e.gifts.length-1].coins)+'</b> on Christmas Day.':today>=e.gifts.length?'You have opened every present. Merry Christmas!':'You have opened today\'s present. Come back tomorrow for the next one.'));
  var grid=el('div','gift-grid');
  e.gifts.forEach(function(g,i){ var d=i+1, got=o.indexOf(d)>=0, can=!got&&d<=today, th=things(g), b=el('button','gift'+(got?' got':can?' can':' later')+((th.length||g.furn)?' big':'')); b.type='button'; b.disabled=!can;
    b.innerHTML='<span class="gd">'+d+'</span><span class="gt">'+(got?esc(th.length?D.ITEM_BY_ID[th[0]].name:g.furn?D.TOWN.cabin.furni[g.furn].name:D.money(g.coins)):can?'OPEN':'DEC '+d)+'</span>';
    b.onclick=function(){ b.disabled=true; N.me('xmas_open',{p_day:d}).then(function(r){ G.s.coins=r.coins; G.s.items=r.items; G.s.stats=r.stats; if(r.town) G.s.town=r.town; G.bump(); G.toast('December '+d+': '+giftText(r.gift)+'!',4200,'good'); if(root.NATIVE) root.NATIVE.buzz('big'); G.renderAll(); render(); }).catch(function(x){ b.disabled=false; G.fail(x); }); };
    grid.appendChild(b); });
  body.appendChild(grid); }
function render(){
  var k=cur(), body=$('eventBody'); body.innerHTML=''; if(!k){ body.appendChild(el('p','ev-intro','There is no event on right now.')); return; }
  var E=EV[k], G=root.G, j=(G&&G.s&&G.s.journal)||{}, h=document.querySelector('#eventOv .d-title'); if(h) h.textContent=E.title;
  body.appendChild(el('p','ev-intro',E.intro(left(Date.parse(D.EVENTS[k].end)-N.now()))));
  if(k==='christmas') presents(body);
  body.appendChild(el('div','gear-group',E.fish));
  D.EVENT_SPECIES.filter(function(sp){ return sp.event===k; }).forEach(function(sp){ var caught=!!j[sp.id], row=el('div','ev-fish'+(caught?' got':''));
    var pic=el('div','ev-pic'); pic.appendChild(A.fishImg(sp.id,34,false,2,null,null,'')); row.appendChild(pic);
    var homes=D.SPOTS.filter(function(s){ return (sp.spots[s.id]||0)>0; }).map(function(s){ return s.name; });
    var baits=Object.keys(sp.baits).sort(function(a,b){ return sp.baits[b]-sp.baits[a]; }).slice(0,3).map(function(b){ return D.BAIT_BY_ID[b].name; });
    var prof=D.ACT_PROFILES[sp.act], best=Object.keys(prof).sort(function(a,b){ return prof[b]-prof[a]; })[0];
    row.appendChild(el('div',null,'<div class="ev-n">'+esc(sp.name.toUpperCase())+(caught?' <span class="tag green">CAUGHT</span>':'')+'</div><div class="ev-d">'+esc(sp.desc)+'</div><div class="ev-f"><b>Where:</b> '+esc(homes.length>3?homes.slice(0,3).join(', ')+' and '+(homes.length-3)+' more Home waters spots':homes.join(', '))+'<br><b>Bait:</b> '+esc(baits.join(', '))+' · <b>Best:</b> '+D.PERIOD_NAME[best].toLowerCase()+' · up to '+D.fmtWeight(sp.max)+'</div>'));
    body.appendChild(row); });
  /* this event's special derby weekends that have not finished yet */
  var mine={}; D.EVENT_SPECIES.forEach(function(sp){ if(sp.event===k) mine[sp.id]=1; });
  var MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var ders=Object.keys(D.DERBY.special||{}).filter(function(dk){ return mine[D.DERBY.special[dk].sp]&&Date.parse(dk.slice(1)+'T00:00:00-05:00')+2*86400000>N.now(); }).sort();
  if(ders.length){ body.appendChild(el('div','gear-group',E.derby));
    var dv=el('div','ev-box',ders.map(function(dk){ var s=D.DERBY.special[dk], p=dk.slice(1).split('-'); return '<span><b>'+esc(s.name)+'</b>: Saturday '+MON[+p[1]-1]+' '+(+p[2])+' and the Sunday after. The biggest '+esc(D.SP_BY_ID[s.sp].name.toLowerCase())+' wins '+D.money(D.DERBY.prizes[0])+' and the Derby Champion cap.</span>'; }).join(''));
    dv.appendChild(btn('pbtn gold','SEE THE DERBY',function(){ UI.open('derbyOv'); })); body.appendChild(dv); }
  body.appendChild(el('div','gear-group','COSTUMES AND BOAT PAINT'));
  var cs=el('div','ev-box',E.shop+D.ITEMS.filter(function(i){ return i.event===k; }).map(function(i){ return '<b>'+esc(i.name)+'</b> '+D.money(i.price); }).join(' · ')+'. ');
  var row=el('div','reset-row'); row.appendChild(btn('pbtn','CLOTHES',function(){ UI.open('shopOv'); })); row.appendChild(btn('pbtn','PAINT MY BOAT',function(){ UI.open('dockOv'); })); cs.appendChild(row); body.appendChild(cs);
}
UI.RENDER.eventOv=render;
function theme(){ var k=cur(); Object.keys(EV).forEach(function(e){ document.body.classList.toggle(e,k===e); }); }
theme(); setInterval(theme,60000);
/* show the page once, the first time a player comes in during the event */
UI.eventIntro=function(){ var k=cur(); if(!k) return; try{ if(localStorage.getItem(EV[k].seen)) return; localStorage.setItem(EV[k].seen,'1'); }catch(e){ return; }
  setTimeout(function(){ if(!UI.anyOpen()&&!(root.TOWN&&root.TOWN.on)) UI.open('eventOv'); },1800); };
})(typeof window!=='undefined'?window:this);
