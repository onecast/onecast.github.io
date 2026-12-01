/* One Cast: the maps of Harlow. The town itself, and the inside of each building. Each map is a function that fills in a
   blank map: ground tiles, things, doors, and things you can walk up to and use.
   Which buildings are boarded up depends on the player's own town (TW.fixed(id)); see town-life.js. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, UI=root.UI, O=T.obj, IN=T.in;
function G(){ return root.G; }
TW.SPAWN={m:'harlow',x:31,y:30,d:3};
TW.fixed=TW.fixed||function(){ return false; };

/* how each building looks. ruin is filled in when the map is built. */
TW.BLD={
  cabin:{w:6,h:5,kind:'cabin',wall:['#8A5A30','#6A4424'],roof:['#3F6A4A','#2E5238'],trim:'#C8A878',door:3,chimney:true,doorCol:'#5A3414'},
  museum:{w:8,h:5,wall:['#D8D0BC','#BEB49C'],roof:['#5A6E8A','#42546E'],trim:'#F4F0E0',door:4,sign:'MUSEUM',signCol:'#2E3E5A',signInk:'#F4F0E0'},
  bait:{w:7,h:5,wall:['#4E8A9A','#3C7080'],roof:['#8A4A3A','#6A3428'],trim:'#F4F0E0',door:3,sign:'BAIT & TACKLE',boxes:true,glassDoor:true},
  hall:{w:8,h:6,wall:['#C8A064','#AE8850'],roof:['#7A3A3A','#5C2A2A'],trim:'#F4F0E0',door:3,sign:'TOWN HALL',boxes:true},
  diner:{w:8,h:5,wall:['#E8E0D0','#CFC6B2'],roof:['#B8423A','#8E2E28'],trim:'#F4F0E0',door:4,sign:'DINER',awning:['#B8423A','#F4F0E0'],glassDoor:true,signCol:'#B8423A',signInk:'#FFFFFF'},
  shop:{w:7,h:5,wall:['#B88A5A','#9A7046'],roof:['#4A5A3A','#38462C'],trim:'#F4F0E0',door:3,sign:'WORKSHOP',chimney:true},
  lodge:{w:9,h:6,kind:'lodge',wall:['#7A5230','#5C3C20'],roof:['#8A2E2E','#6A2020'],trim:'#C8A878',door:4,sign:'CLUB LODGE',chimney:true,doorCol:'#4A2A12'}
};
function bld(id){ var o=Object.assign({},TW.BLD[id]); if(TW.RUINS&&TW.RUINS[id]&&!TW.fixed(id)){ o.ruin=true; if(TW.wip&&TW.wip(id)) o.wip=true; } return o; }
function say(who,txt){ return function(){ return TW.say(who,txt); }; }

TW.MAPS.harlow=function(m){
  m.name='Harlow'; m.size(64,46,'g');
  var x,y,i;
  // the lake and the beach
  m.fill(0,31,64,15,'w'); m.fill(0,29,64,2,'s');
  [[0,28,9],[13,28,7],[35,28,6],[52,28,12]].forEach(function(a){ m.fill(a[0],a[1],a[2],1,'s'); });
  for(x=0;x<64;x++) if(T.h2(x,31,9)>0.6) m.t[31][x]='s';
  // streets
  m.fill(2,17,60,2,'p');                                   // Main Street
  m.fill(27,13,10,10,'c');                                 // the square
  m.fill(31,23,2,6,'p');                                   // down to the water
  m.fill(31,29,2,10,'d'); m.fill(29,38,6,3,'d');           // the pier
  m.fill(40,29,2,8,'d'); m.fill(38,36,6,2,'d');            // the harbor dock
  m.fill(38,5,2,12,'p');                                   // the old dam road, north
  m.fill(16,19,1,9,'p'); m.fill(11,27,6,1,'p');            // to your cabin
  m.fill(44,19,1,8,'p'); m.fill(44,26,7,1,'p');            // to the lodge
  m.fill(9,17,1,1,'p');
  // flowers and long grass
  [[3,20,5,2,'F'],[19,21,4,2,'F'],[24,24,3,2,'G'],[34,25,5,3,'G'],[52,20,6,2,'F'],[56,24,5,3,'G'],[3,7,6,3,'G'],[12,8,5,2,'F'],[44,7,7,3,'G'],[22,6,4,3,'F'],[6,25,2,3,'F'],[14,24,2,2,'F'],[55,9,5,2,'F']].forEach(function(a){ for(var j=a[1];j<a[1]+a[3];j++) for(var k=a[0];k<a[0]+a[2];k++) if(m.t[j][k]==='g'&&T.h2(k,j,3)>0.25) m.t[j][k]=a[4]; });

  // the edge of the map: thick forest on three sides
  m.block(0,0,64,5); m.block(0,0,2,31); m.block(62,0,2,31);
  for(y=1;y<=4;y+=1) for(x=(y%2);x<64;x+=2){ if(x>=37&&x<=40) continue; m.put(function(v){ return function(){ return O.pine(v); }; }((x+y)%3),x,y,{solid:false,ox:(y%2)*2-1}); }
  for(y=6;y<29;y+=2){ if(y!==16&&y!==18){ m.put(function(v){ return function(){ return v?O.pine(v):O.oak(1); }; }(y%3),0,y,{solid:false,ox:4}); m.put(function(v){ return function(){ return v?O.pine(v):O.oak(2); }; }((y+1)%3),63,y,{solid:false,ox:-4}); }
    if(y!==16&&y!==18) { m.put(function(v){ return function(){ return v?O.oak(v):O.pine(1); }; }(y%3),1,y+1,{solid:false}); m.put(function(v){ return function(){ return v?O.oak(v+3):O.pine(2); }; }(y%3),62,y+1,{solid:false}); } }

  // buildings
  m.building(5,12,bld('museum'),{to:'museum',tx:6,ty:7,act:TW.RUINS&&TW.RUINS.museum&&!TW.fixed('museum')?{label:TW.ruinLabel('museum','LOOK AT THE MUSEUM'),fn:function(){ TW.ruin('museum'); }}:null});
  m.building(16,12,bld('bait'),{to:'baitshop',tx:5,ty:7});
  m.building(28,7,bld('hall'),{to:'townhall',tx:5,ty:7});
  m.building(42,12,bld('diner'),{to:'diner',tx:6,ty:7,act:TW.RUINS&&TW.RUINS.diner&&!TW.fixed('diner')?{label:TW.ruinLabel('diner','LOOK AT THE DINER'),fn:function(){ TW.ruin('diner'); }}:null});
  m.building(53,12,bld('shop'),{to:'workshop',tx:5,ty:7,act:TW.RUINS&&TW.RUINS.shop&&!TW.fixed('shop')?{label:TW.ruinLabel('shop','LOOK AT THE WORKSHOP'),fn:function(){ TW.ruin('shop'); }}:null});
  var cd=TW.cabinDoor?TW.cabinDoor():[6,7]; m.building(8,22,bld('cabin'),{to:'cabin',tx:cd[0],ty:cd[1]});
  var lodge=bld('lodge'); m.building(46,20,lodge,{act:{label:function(){ var c=G().s.club; return c?'ENTER '+c.name.toUpperCase():'CLUB LODGE'; },fn:function(){ UI.open('clubOv'); }}});
  m.put(function(){ return T.flag('#FFC94A'); },55,25,{});

  // the square
  m.put(O.fountain,30,17,{fw:3,fh:2,oy:4}); m.act(30,17,3,2,'LOOK AT THE STATUE',function(){ TW.say(null,TW.state().fin?['THE LEAPING BASS. Harlow, founded 1911.','Somebody has scratched out BASS on the plaque and written WARDEN. The handwriting looks a lot like the mayor\'s.']:['THE LEAPING BASS. Harlow, founded 1911.','Somebody has rubbed its nose shiny for luck.']); });
  [[27,13],[36,13],[27,22],[36,22]].forEach(function(p){ m.put(O.lamp,p[0],p[1],{glow:{r:30,y:5}}); });
  [[6,19],[14,19],[22,19],[41,19],[50,19],[58,19],[33,27]].forEach(function(p){ m.put(O.lamp,p[0],p[1],{glow:{r:30,y:5}}); });
  m.put(O.bench,28,15,{}); m.put(O.bench,35,15,{}); m.put(O.bench,29,21,{}); m.put(O.bench,34,21,{});
  m.put(O.board,34,13,{fw:2,fh:1}); m.act(34,13,2,1,'READ THE NOTICE BOARD',function(){ TW.board(); });
  if(TW.RUINS&&TW.RUINS.diner&&!TW.fixed('diner')){ m.put(O.cart,34,20,{fw:2,fh:1,ox:0}); m.act(34,20,2,1,'LOOK AT THE FOOD CART',function(){ var n=TW.folk&&TW.folk.rosa; if(n&&n.m==='harlow') TW.talkTo(n); else TW.say(null,'Rosa\'s food cart. It smells incredible even when it\'s closed.'); }); }
  if(TW.festOn&&TW.festOn()){ m.put(O.flags,27,13,{fw:10,fh:1,solid:false,oy:-22,zo:400}); m.put(O.flags,27,22,{fw:10,fh:1,solid:false,oy:-22,zo:400}); m.put(O.stall,28,19,{fw:2,fh:1}); m.act(28,19,2,1,'LOOK AT THE FESTIVAL BOOTH',function(){ TW.festival(); });
    if(T.season==='winter'||T.season==='fall'){ m.put(O.bonfire,33,19,{glow:{r:44,y:8}}); m.act(33,19,1,1,'WARM UP BY THE FIRE',function(){ TW.say(null,'The whole town is out tonight. Somebody hands you a cup of something hot.'); }); } }
  m.put(function(){ return O.flowerbed(0); },28,13,{oy:-2}); m.put(function(){ return O.flowerbed(1); },29,13,{oy:-2});
  if(D.eventOn&&D.eventOn('christmas')){ m.put(O.xmastree,30,14,{glow:{r:46,y:26}}); m.act(30,14,1,1,function(){ var n=UI.giftsWaiting?UI.giftsWaiting():0; return n?'OPEN YOUR PRESENT'+(n>1?'S ('+n+')':''):'LOOK AT THE CHRISTMAS TREE'; },function(){ UI.open('eventOv'); },{tall:3}); }

  // your cabin
  m.put(O.mailbox,12,28,{}); m.act(12,28,1,1,function(){ var n=TW.mailWaiting?TW.mailWaiting().length:0; return 'CHECK THE MAIL'+(n?' ('+n+')':''); },function(){ TW.mail(); });
  m.put(O.well,19,23,{fw:1,fh:1}); m.act(19,23,1,1,'LOOK DOWN THE WELL',function(){ TW.say(null,TW.state().fin?['It is a long way down.','Far below you can hear water moving. The old river, still going somewhere.']:['It is a long way down.','Something glints at the bottom. You can\'t reach it.']); });
  [[6,27],[7,27],[8,27],[9,27]].forEach(function(p){ m.put(O.fence,p[0],p[1],{oy:-2}); });
  m.put(O.stump,5,24,{}); m.put(function(){ return O.flowerbed(2); },14,26,{oy:-2});

  // around town
  m.put(O.barrel,23,16,{}); m.put(O.crate,15,16,{}); m.put(O.crate,24,16,{oy:-1});
  m.put(O.crate,43,30,{}); m.put(O.barrel,44,30,{}); m.put(O.crate,38,29,{});
  m.put(O.rowboat,44,34,{solid:false,ox:-2,oy:-6});
  m.put(function(){ return O.sign('HARBOR'); },42,28,{}); m.act(42,28,1,1,'READ THE SIGN',say(null,'HARLOW HARBOR. Boats to every water in the world leave from the end of this dock.'));
  m.put(function(){ return O.sign('PIER'); },33,28,{});
  if(!TW.fixed('road')){ m.put(O.log,37,6,{fw:4,fh:1}); m.act(37,6,4,1,TW.ruinLabel('road','LOOK AT THE FALLEN TREE'),function(){ TW.ruin('road'); }); }
  else { m.put(O.stump,37,6,{}); m.fill(38,3,2,2,'p'); m.block(38,4,2,1,0); m.door(38,3,'dam',19,33,3); m.door(39,3,'dam',20,33,3); m.put(function(){ return O.sign('DAM'); },40,7,{}); }
  m.put(function(){ return O.sign('WOODS'); },3,16,{});
  if(!TW.fixed('trail')){ m.block(2,17,1,2); m.put(O.fence,2,17,{}); m.put(O.fence,2,18,{}); m.act(2,17,1,2,TW.ruinLabel('trail','LOOK DOWN THE TRAIL'),function(){ TW.ruin('trail'); }); }
  else { m.door(2,17,'woods',40,15,1); m.door(2,18,'woods',40,16,1); }
  m.put(function(){ return O.sign('CLOSED'); },60,16,{}); m.block(61,17,1,2); m.put(O.fence,61,17,{}); m.put(O.fence,61,18,{}); m.act(61,17,1,2,'LOOK DOWN THE ROAD',say(null,'ROAD CLOSED. The old cannery is down this way. It shut years ago.'));
  [[3,30],[25,30],[55,29],[12,30],[48,30]].forEach(function(p,k){ m.put(function(){ return O.rock(k); },p[0],p[1],{}); });
  // the lighthouse on its rock
  m.fill(56,36,4,2,'s'); m.t[35][57]='s'; m.t[35][58]='s'; m.put(T.lighthouse,57,36,{fw:2,fh:1,glow:TW.fixed('light')?{r:70,y:13}:null});

  // trees and bushes scattered where there is room
  var spots=[[4,6],[9,7],[14,6],[19,8],[24,9],[11,10],[21,11],[25,5],[43,6],[47,9],[51,6],[55,8],[59,6],[60,11],[51,10],[41,9],[3,10],[3,13],
    [4,22],[20,25],[23,22],[25,26],[18,27],[3,25],[36,24],[39,26],[37,21],[41,22],[57,21],[59,25],[57,27],[60,22],[22,21],[56,19]];
  spots.forEach(function(p,k){ var tx=p[0], ty=p[1]; for(var dy=-1;dy<=1;dy++) for(var dx=-1;dx<=1;dx++){ var ch=m.t[ty+dy]&&m.t[ty+dy][tx+dx]; if(!ch||'gGF'.indexOf(ch)<0||m.solid[ty+dy][tx+dx]) return; }
    m.put(function(){ return k%3===0?O.pine(k%3):O.oak(k%5); },tx,ty,{}); });
  [[7,9],[16,10],[26,11],[45,10],[58,10],[21,26],[38,23],[58,23],[5,21],[24,20],[40,20],[54,27]].forEach(function(p,k){ if('gGF'.indexOf(m.t[p[1]][p[0]])>=0&&!m.solid[p[1]][p[0]]) m.put(function(){ return O.bush(k); },p[0],p[1],{}); });

  // the pier and the harbor
  m.act(29,39,6,2,function(){ var g=G(); return 'GO FISHING'+(g.s.spot!=='basslake'?' ('+g.spot().name.toUpperCase()+')':''); },function(){ TW.exit(); },{on:true,reach:2});
  m.act(38,36,6,2,'SET SAIL (WORLD MAP)',function(){ UI.open('mapOv'); },{on:true,reach:2});
  if(!TW.fixed('light')) m.act(43,37,1,1,TW.ruinLabel('light','LOOK AT THE LIGHTHOUSE'),function(){ TW.ruin('light'); },{reach:10});
  if(TW.fixed('boat')){ m.put(O.waltboat,36,33,{solid:false,fw:3,fh:1,ox:8,oy:4}); m.act(39,32,1,3,'WALT\'S BOAT',function(){ TW.waltBoat(); },{reach:10}); }
  if(TW.state&&TW.state().fin){ m.put(O.bell,29,29,{}); m.act(29,29,1,1,function(){ return TW.bellRung&&TW.bellRung()?'LOOK AT THE BELL':'RING THE BELL'; },function(){ TW.ringBell(); }); }
};

/* ---- insides ---- */
function room(m,name,rows,o){ m.name=name; m.indoor=true; m.rows(rows); m.opt=o||{}; return m; }
function wallArt(m,spr,x,oy){ m.put(spr,x,2,{solid:false,oy:oy==null?-8:oy,zo:-40}); }

TW.MAPS.cabin=function(m){
  room(m,'Your cabin',["==============","=############=","=############=","=ffffffffffff=","=ffffffffffff=","=ffffrrrrffff=","=ffffrrrrffff=","=ffffffffffff=","======k======="],{wall:['#B89A6A','#A88A5C','#5A3E22'],rug:['#2E5A8A','#4A7AB0','#E8C870']});
  m.door(6,8,'harlow',11,27,0);
  m.put(IN.bed,1,3,{fw:2,fh:2}); m.act(1,3,2,2,'REST',function(){ TW.rest(); });
  m.put(IN.wardrobe,3,3,{fw:2,fh:1}); m.act(3,3,2,1,'CHANGE CLOTHES',function(){ UI.open('shopOv'); });
  m.put(IN.fireplace,6,3,{fw:2,fh:1}); m.act(6,3,2,1,'WARM YOUR HANDS',say(null,'The fire crackles. The cabin smells like woodsmoke and old tackle boxes.'));
  m.put(IN.bookcase,9,3,{fw:2,fh:1}); m.act(9,3,2,1,'READ YOUR FISH JOURNAL',function(){ UI.open('journalOv'); });
  m.put(IN.tank,11,3,{fw:2,fh:1}); m.act(11,3,2,1,'LOOK AT YOUR FISH TANK',function(){ UI.profile(G().s.pid); });
  m.put(IN.table,9,6,{fw:2,fh:1}); m.put(IN.chair,8,6,{}); m.put(IN.plant,1,7,{});
  wallArt(m,function(){ return IN.frame(0); },5,-10); wallArt(m,IN.window,8,-8);
  if(TW.decorate) TW.decorate(m);
};
TW.MAPS.baitshop=function(m){
  room(m,'Bait & Tackle',["============","=##########=","=##########=","=ffffffffff=","=ffffffffff=","=ffffffffff=","=ffffffffff=","=ffffffffff=","=====k======"],{wall:['#7AA6B0','#6A96A0','#3C5E66']});
  m.door(5,8,'harlow',19,17,0);
  m.put(function(){ return IN.shelf(0); },1,3,{fw:2,fh:1}); m.put(function(){ return IN.shelf(2); },9,3,{fw:2,fh:1});
  m.put(function(){ return IN.counter(6); },3,5,{fw:6,fh:1});
  m.act(3,5,6,1,'SHOP',function(){ TW.shop('bait'); });
  m.put(O.barrel,1,7,{}); m.put(O.crate,10,7,{}); m.put(O.crate,10,6,{oy:-1}); m.put(IN.plant,1,5,{});
  wallArt(m,function(){ return IN.frame(1); },4,-10); wallArt(m,function(){ return IN.frame(2); },7,-10);
};
TW.MAPS.townhall=function(m){
  room(m,'Town Hall',["============","=##########=","=##########=","=ffffffffff=","=ffffffffff=","=ffrrrrrrff=","=ffrrrrrrff=","=ffffffffff=","=====k======"],{wall:['#C8B48A','#B8A478','#6A4A2A'],rug:['#8A2E3A','#B04450','#E8C870']});
  m.door(5,8,'harlow',31,13,0);
  m.put(IN.bookcase,1,3,{fw:2,fh:1}); m.put(IN.bookcase,9,3,{fw:2,fh:1});
  m.put(IN.desk,5,4,{fw:2,fh:1}); m.put(IN.plant,1,7,{}); m.put(IN.plant,10,7,{});
  m.act(1,3,2,1,'LOOK AT THE BOOKS',function(){ var e=((TW.friend&&TW.friend('opal'))||{}).e||[]; TW.say(null,e.indexOf(8)>=0?['Town records going back to 1911. The page from 1962 is back where it belongs.','Eleven names in faded ink, and a twelfth in fresh blue. Yours.']:'Town records going back to 1911. The pages from 1962 have been torn out.'); });
  wallArt(m,function(){ return IN.frame(3); },4,-10); wallArt(m,IN.window,7,-8);
};
TW.MAPS.diner=function(m){
  room(m,'The Diner',["==============","=############=","=############=","=tttttttttttt=","=tttttttttttt=","=tttttttttttt=","=tttttttttttt=","=tttttttttttt=","======k======="],{wall:['#E8D8B8','#DCC8A4','#B8423A']});
  m.door(6,8,'harlow',46,17,0);
  m.put(IN.stove,1,3,{fw:2,fh:1}); m.put(IN.fridge,3,3,{}); m.act(1,3,2,1,'LOOK AT THE STOVE',function(){ TW.cook&&TW.cook(); });
  m.put(function(){ return IN.counter(6); },1,5,{fw:6,fh:1}); m.act(1,5,6,1,'ORDER',function(){ TW.shop('diner'); });
  [[2,6],[4,6],[6,6]].forEach(function(p){ m.put(IN.stool,p[0],p[1],{solid:false,oy:-3}); });
  m.put(IN.dtable,9,4,{fw:2,fh:1}); m.put(IN.dtable,9,6,{fw:2,fh:1}); m.put(IN.chair,8,4,{solid:false}); m.put(IN.chair,11,4,{solid:false}); m.put(IN.chair,8,6,{solid:false}); m.put(IN.chair,11,6,{solid:false});
  m.put(IN.plant,12,7,{});
  wallArt(m,IN.window,6,-8); wallArt(m,IN.window,9,-8); wallArt(m,function(){ return IN.frame(1); },11,-10);
};
TW.MAPS.museum=function(m){
  room(m,'Harlow Museum',["==============","=############=","=############=","=mmmmmmmmmmmm=","=mmmmmmmmmmmm=","=mmmrrrrrrmmm=","=mmmrrrrrrmmm=","=mmmmmmmmmmmm=","======k======="],{wall:['#C8CCD8','#B8BCCC','#5A6E8A'],rug:['#2E3E5A','#42546E','#E8C870']});
  m.door(6,8,'harlow',9,17,0);
  for(var i=0;i<4;i++){ (function(i){ m.put(function(){ return IN.display(TW.shown?TW.shown(i):0); },1+i*3,3,{fw:2,fh:1}); m.act(1+i*3,3,2,1,'LOOK AT THE DISPLAY',function(){ TW.display(i); }); })(i); }
  m.put(IN.desk,10,6,{fw:2,fh:1}); m.act(10,6,2,1,'DONATE A FISH',function(){ TW.shop('museum'); }); m.put(IN.plant,1,7,{}); m.put(IN.plant,12,7,{});
  wallArt(m,function(){ return IN.frame(1); },3,-10); wallArt(m,function(){ return IN.frame(2); },6,-10); wallArt(m,function(){ return IN.frame(3); },9,-10);
};
TW.MAPS.workshop=function(m){
  room(m,'The Workshop',["============","=##########=","=##########=","=ffffffffff=","=ffffffffff=","=ffffffffff=","=ffffffffff=","=ffffffffff=","=====k======"],{wall:['#A88A5C','#98794E','#4A3620']});
  m.door(5,8,'harlow',56,17,0);
  m.put(function(){ return IN.shelf(1); },1,3,{fw:2,fh:1}); m.put(function(){ return IN.shelf(3); },9,3,{fw:2,fh:1});
  m.put(function(){ return IN.counter(4); },4,5,{fw:4,fh:1}); m.act(4,5,4,1,'SHOP',function(){ TW.shop('workshop'); });
  m.put(O.crate,1,6,{}); m.put(O.crate,1,7,{}); m.put(O.barrel,10,7,{}); m.put(O.stump,10,5,{});
  wallArt(m,IN.window,5,-8);
};
})(typeof window!=='undefined'?window:this);
