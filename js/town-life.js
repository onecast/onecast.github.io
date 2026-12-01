/* One Cast: life in Harlow. What the things in town do: shops, the notice board, the mailbox, the people.
   The engine is town.js; the maps are town-maps.js. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, N=root.NET, UI=root.UI;
function G(){ return root.G; }

/* shop counters open the shops the game already has */
TW.shop=function(kind){
  if(kind==='bait') return TW.say(TW.keeper('gus'),[{t:'What\'ll it be?',pick:[
    {t:'BAIT',gold:true,fn:function(){ TW.endTalk(true); UI.open('baitOv'); }},
    {t:'RODS & REELS',fn:function(){ TW.endTalk(true); UI.open('rodOv'); }},
    {t:'GEAR',fn:function(){ TW.endTalk(true); UI.open('gearOv'); }},
    {t:'JUST LOOKING',fn:function(){}}]}]);
  if(kind==='diner') return TW.say(TW.keeper('rosa'),'Kitchen\'s not open yet, hon. Soon!');
  if(kind==='workshop') return TW.say(TW.keeper('hank'),'Still setting up the shop. Come back soon.');
};
TW.keeper=function(id){ var n=TW.NPC&&TW.NPC[id]; return n?{name:n.name,look:n.look}:null; };
TW.board=function(){ UI.open('newsOv'); };
TW.mail=function(){ return TW.say(null,'No mail today.'); };
TW.rest=function(){ return TW.say(null,'You sit on the bed for a minute. Your lines are still in the water.'); };
TW.display=function(){ return TW.say(null,'An empty glass case. A little brass plate says: RESERVED.'); };
TW.ruin=function(){ return TW.say(null,'The windows are boarded up. Nobody has been inside in years.'); };

/* the buttons that open and close the town */
function boot(){ var b=document.getElementById('townBtn'); if(b) b.onclick=function(){ TW.enter(); };
  var of=TW.enter; TW.enter=function(){ var g=G(); if(g&&g.s) TW.look=T.lookOf(g.s.outfit||D.DEFAULT_OUTFIT); return of.apply(TW,arguments); };
  var oh=TW.hud; TW.hud=function(){ var g=G(); if(g&&g.s) TW.look=T.lookOf(g.s.outfit||D.DEFAULT_OUTFIT); return oh.apply(TW,arguments); }; }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})(typeof window!=='undefined'?window:this);
