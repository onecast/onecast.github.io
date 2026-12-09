/* One Cast: a legend on the line. Before it lands, the same "tap the fish" check as the lure check: the legend hides in one of
   16 squares and the player has 45 seconds to tap it. Miss, or wait too long, and it throws the hook and stays in the water.
   It stops auto-clickers from landing legends. The server picks the square and decides (legend_answer). */
(function(root){
'use strict';
var N=root.NET, A=root.ART, UI=root.UI, $=function(id){ return document.getElementById(id); };
var box=null, timer=0;
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function decoy(i){ var c=document.createElement('canvas'); c.width=12; c.height=12; c.className='px'; var x=c.getContext('2d'), k=(i*7+3)%4;
  if(k===0){ x.fillStyle='#6A7480'; x.fillRect(2,5,8,5); x.fillRect(3,4,6,1); x.fillStyle='#8A949E'; x.fillRect(3,5,3,1); }
  else if(k===1){ x.fillStyle='#3F8A47'; for(var y=2;y<11;y++) x.fillRect(5+Math.round(Math.sin(y*0.8)),y,2,1); x.fillRect(3,7,2,1); }
  else if(k===2){ x.fillStyle='#E8C8A0'; x.fillRect(3,6,6,4); x.fillStyle='#C8A070'; x.fillRect(4,7,1,3); x.fillRect(6,7,1,3); }
  else { x.strokeStyle='#CFE6F0'; x.beginPath(); x.arc(6,6,3,0,Math.PI*2); x.stroke(); x.fillStyle='#FFFFFF'; x.fillRect(4,4,1,1); }
  return c; }
function build(){ if(box) return box;
  box=el('div','overlay still-ov'); box.id='legendCheckOv'; box.hidden=true;
  box.innerHTML='<div class="dialog still legend-check"><h2 class="d-title">A LEGEND IS ON YOUR LINE!</h2><p class="still-msg" id="lcMsg"></p><div class="still-grid" id="lcGrid"></div><p class="note">This quick check makes sure a real person lands every legend, not an auto-clicker.</p></div>';
  document.body.appendChild(box); return box; }
/* shows the check; resolves with the server's answer (legend, escaped or taken) */
UI.legendCheck=function(r){ build(); box.hidden=false; if(root.NATIVE) root.NATIVE.buzz('big');
  var lg=r.legend||{}, grid=$('lcGrid'), done=false, end=N.now()+(r.secs||45)*1000;
  grid.innerHTML='';
  return new Promise(function(res){
    function finish(p){ if(done) return; done=true; clearInterval(timer); grid.querySelectorAll('button').forEach(function(b){ b.disabled=true; }); p.then(function(x){ box.hidden=true; res(x); },function(e){ box.hidden=true; root.G.fail(e); res({result:'escaped'}); }); }
    function tick(){ var s=Math.max(0,Math.ceil((end-N.now())/1000)); $('lcMsg').innerHTML='Tap <b>'+String(lg.name||'the legend').toUpperCase()+'</b> to land it! <b>'+s+'</b>'; if(s<=0) finish(N.me('legend_answer',{p_cell:-1})); }
    for(var i=0;i<16;i++){ var b=el('button','still-cell'); b.type='button'; b.setAttribute('aria-label',i===r.cell?'The legend':'Not the legend');
      b.appendChild(i===r.cell?A.fishImg(lg.sp,16,false,3,null,lg.colors||null,lg.name||'Legend'):decoy(i+Math.floor(Math.random()*4)));
      (function(cell){ b.onclick=function(){ finish(N.me('legend_answer',{p_cell:cell})); }; })(i); grid.appendChild(b); }
    tick(); timer=setInterval(tick,500);
  }); };
})(typeof window!=='undefined'?window:this);
