/* One Cast: out of town. Whisper Woods (west of Main Street, once the trail is cleared) and the old dam (up the north road,
   once the fallen oak is gone), and the things that grow wild there: berries, mushrooms, herbs and river mint for Rosa's
   cooking. What grows where, and how much you can carry, is in D.TOWN.forage; the server keeps count. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, N=root.NET, O=T.obj;
function G(){ return root.G; }
function st(){ return TW.state(); }
function say(who,txt){ return function(){ return TW.say(who,txt); }; }

TW.BLD.cottage={w:6,h:5,kind:'cabin',wall:['#9A8A6A','#7E7054'],roof:['#6A5A8A','#52446E'],trim:'#E8E0C8',door:2,chimney:true,doorCol:'#4A6A4A'};
TW.BLD.keeper={w:6,h:5,wall:['#B8BCC4','#9CA0AA'],roof:['#3A4A5A','#2A3846'],trim:'#F4F0E0',door:3,sign:'KEEPER',chimney:true,doorCol:'#8A2E2E'};

/* ---------- things that grow wild ---------- */
/* where each spot is: [map, tile x, tile y] */
TW.FORAGE={w1:['woods',35,12],w2:['woods',23,13],w3:['woods',25,5],w4:['woods',19,19],w5:['woods',12,22],w6:['woods',37,21],w7:['woods',7,7],w8:['woods',39,23],
  d1:['dam',6,22],d2:['dam',25,19],d3:['dam',12,17],d4:['dam',10,31],d5:['dam',27,32]};
function picked(id){ var fg=st().fg; return !!(fg&&fg.d===G().s.townDay&&fg.got&&fg.got.indexOf(id)>=0); }
TW.picked=picked;
function grow(m,id){ var kind=D.TOWN.forage.spots[id][0], pos=TW.FORAGE[id], v=pos[1]*3+pos[2], name=D.TOWN.forage.items[kind].name;
  var ob=m.put(function(){ var g=picked(id)?1:0; return kind==='berry'?O.berries(v%2,g):kind==='mushroom'?O.mushrooms(v%2,g):O.herbs(kind==='mint'?9:v%3,g); },pos[1],pos[2],{});
  ob.forage=id; m.act(pos[1],pos[2],1,1,'PICK '+name.toUpperCase(),function(){ pick(id,ob); },{hidden:function(){ return picked(id); }}); }
var busy=false;
function pick(id,ob){ var g=G(); if(busy) return; busy=true;
  N.me('town_forage',{p_spot:id}).then(function(r){ busy=false; g.s.town=r.town; ob._s=null; var it=D.TOWN.forage.items[r.item]; g.toast('+1 '+it.name+' (you have '+r.n+')',2200,'good'); if(root.NATIVE) root.NATIVE.buzz('tap'); })
    .catch(function(e){ busy=false; if(/already picked/.test(e.message)){ ob._s=null; return g.refresh(true); } g.fail(e); }); }
/* a new day: everything has grown back */
var lastDay=null, oh=TW.hud;
TW.hud=function(){ oh.apply(TW,arguments); var g=G(), d=g&&g.s&&g.s.townDay; if(d&&d!==lastDay){ lastDay=d; if(TW.map) TW.map.objs.forEach(function(o){ if(o.forage) o._s=null; }); } };

/* a forest you can always walk through: trees stand only on every other tile, never side by side */
function forest(m,x0,y0,x1,y1,keep,dense){ for(var y=y0;y<=y1;y+=2) for(var x=x0;x<=x1;x+=2){ var ch=m.t[y][x]; if('gGF'.indexOf(ch)<0||m.solid[y][x]||keep(x,y)||T.h2(x,y,17)>dense) continue;
  (function(k){ m.put(function(){ return k%3===0?O.oak(k%5):O.pine(k%3); },x,y,{ox:Math.round((T.h2(x,y,5)-0.5)*8),oy:Math.round((T.h2(x,y,6)-0.5)*5)}); })(Math.floor(T.h2(x,y,3)*30)); } }
function rim(m){ var x,y,w=m.w,h=m.h, land=function(x,y){ return 'gGF'.indexOf(m.t[y][x])>=0; }, tree=function(x,y,v,o){ if(land(x,y)) m.put(function(){ return v%3?O.pine(v%3):O.oak(1+v%2); },x,y,Object.assign({solid:false},o)); };
  for(x=0;x<w;x+=2){ tree(x,0,x,{}); if(x+1<w) tree(x+1,1,x+1,{}); tree(x,h-1,x+2,{oy:6}); }
  for(y=2;y<h-1;y+=2){ tree(0,y,y,{ox:2}); tree(w-1,y,y+1,{ox:-2}); } }
function near(list,x,y,d){ for(var i=0;i<list.length;i++) if(Math.abs(list[i][0]-x)<=d&&Math.abs(list[i][1]-y)<=d) return true; return false; }
function open(m,x,y){ for(var dy=-1;dy<=1;dy++) for(var dx=-1;dx<=1;dx++){ var r=m.t[y+dy], ch=r&&r[x+dx]; if(ch&&'gGF'.indexOf(ch)<0) return true; } return false; }

/* ---------- Whisper Woods ---------- */
TW.MAPS.woods=function(m){
  m.name='Whisper Woods'; m.size(44,32,'g'); m.home=[10,19];
  var i;
  [[3,4,8,5,'G'],[16,3,8,4,'F'],[32,3,9,5,'G'],[18,12,9,6,'G'],[33,18,8,4,'F'],[3,24,10,5,'G'],[17,22,7,6,'F'],[36,24,6,5,'G']].forEach(function(a){ for(var j=a[1];j<a[1]+a[3];j++) for(var k=a[0];k<a[0]+a[2];k++) if(T.h2(k,j,4)>0.3) m.t[j][k]=a[4]; });
  // the trail
  m.fill(30,15,13,2,'p'); m.fill(30,9,2,8,'p'); m.fill(14,9,18,2,'p'); m.fill(14,9,2,11,'p'); m.fill(9,19,7,1,'p'); m.fill(30,17,2,5,'p');
  // the pond and its brook
  m.fill(26,24,9,4,'w'); m.fill(27,23,7,1,'w'); m.fill(28,28,5,1,'w'); m.fill(35,26,9,1,'w'); m.fill(28,22,5,1,'s'); m.t[23][26]='s'; m.t[23][34]='s';
  // Birdie's garden
  for(var gy=21;gy<=23;gy++) for(var gx=9;gx<=14;gx++) m.t[gy][gx]='F';
  // the edge
  m.block(0,0,44,3); m.block(0,29,44,3); m.block(0,0,2,32); m.block(43,0,1,32); m.block(42,0,1,15); m.block(42,17,1,15); rim(m);
  m.door(42,15,'harlow',4,17,2); m.door(42,16,'harlow',4,18,2);
  // Birdie's cottage
  m.building(8,14,Object.assign({},TW.BLD.cottage),{act:{label:'KNOCK ON THE DOOR',fn:function(){ var n=TW.folk&&TW.folk.birdie; if(n&&n.m==='woods') TW.say(null,'Nobody answers. She must be out in the woods somewhere.'); else TW.say(null,'A light is on inside, and someone is humming. Best not to disturb her tonight.'); }}});
  m.put(O.beehive,4,20,{}); m.put(O.beehive,6,20,{}); m.put(O.beehive,5,22,{}); m.act(4,20,3,1,'LOOK AT THE BEEHIVES',say(null,['Three white hives, humming like a far-off engine.','A hand-painted sign says: THEY WERE HERE FIRST. BE POLITE.']));
  m.put(function(){ return O.flowerbed(1); },12,18,{oy:-2}); m.put(function(){ return O.flowerbed(3); },13,18,{oy:-2}); m.put(O.barrel,7,18,{}); m.put(O.stump,16,21,{}); m.put(O.bench,17,17,{});
  m.put(O.fence,9,24,{oy:-2}); m.put(O.fence,10,24,{oy:-2}); m.put(O.fence,11,24,{oy:-2}); m.put(O.fence,12,24,{oy:-2}); m.put(O.fence,13,24,{oy:-2}); m.put(O.fence,14,24,{oy:-2});
  // old things in the woods
  m.put(O.spring,21,5,{fw:1,fh:1}); m.act(21,5,1,1,'LOOK AT THE OLD SPRING',say(null,['Cold, clear water wells up between two stones and runs off downhill toward the lake.','Someone has kept the moss cleared away for a very long time.']));
  m.put(O.stone,37,7,{}); m.act(37,7,1,1,'LOOK AT THE CARVED STONE',function(){ TW.say(null,['A river stone as tall as you are, carved with a long fish. It has too many fins for a bass.','Under it, worn almost smooth:','THE WARDEN KEEPS THE RIVER. THE BELL KEEPS THE WARDEN. HARLOW, 1911.']); });
  m.put(function(){ return O.sign('HARLOW'); },40,14,{}); m.put(O.log,23,20,{fw:3,fh:1}); m.put(function(){ return O.rock(1); },34,10,{}); m.put(function(){ return O.rock(2); },8,27,{}); m.put(function(){ return O.rock(0); },26,14,{});
  m.act(29,23,3,1,'LOOK INTO THE POND',say(null,['Brown water, green at the edges. Frogs go quiet as you come close.','Nothing in here is big enough to keep. That feels like a relief.']),{reach:8});
  // what grows here
  var spots=Object.keys(TW.FORAGE).filter(function(k){ return TW.FORAGE[k][0]==='woods'; }), pts=spots.map(function(k){ return [TW.FORAGE[k][1],TW.FORAGE[k][2]]; }).concat([[21,5],[37,7],[17,17],[16,21]]);
  spots.forEach(function(k){ grow(m,k); });
  forest(m,2,3,41,28,function(x,y){ return open(m,x,y)||near(pts,x,y,1)||(x>=3&&x<=16&&y>=12&&y<=26); },0.9);
  [[19,7],[27,13],[33,21],[39,11],[5,10],[21,25],[39,19],[13,5]].forEach(function(p,k){ if('gGF'.indexOf(m.t[p[1]][p[0]])>=0&&!m.solid[p[1]][p[0]]&&p[0]%2) m.put(function(){ return O.bush(k); },p[0],p[1],{}); });
};

/* ---------- the old dam ---------- */
TW.MAPS.dam=function(m){
  m.name='The Old Dam'; m.size(40,36,'g'); m.home=[34,10];
  // the lake, held back by the wall. Below the wall, the old river bed and what is left of the river.
  m.fill(4,0,25,10,'w'); m.fill(0,0,4,6,'w'); m.fill(4,10,25,2,'D'); m.fill(4,12,25,3,'X');
  m.fill(15,15,2,21,'w'); m.fill(14,15,4,2,'w'); m.fill(15,25,2,1,'d');
  m.fill(4,15,10,1,'R'); m.fill(18,15,11,1,'R');
  [[5,18,8,5,'G'],[19,17,8,5,'G'],[4,27,9,6,'F'],[22,28,8,5,'G'],[31,14,6,6,'F'],[0,14,4,8,'G']].forEach(function(a){ for(var j=a[1];j<a[1]+a[3];j++) for(var k=a[0];k<a[0]+a[2];k++) if(m.t[j][k]==='g'&&T.h2(k,j,4)>0.3) m.t[j][k]=a[4]; });
  // the road up from town, and the paths
  m.fill(19,27,2,9,'p'); m.fill(19,26,13,2,'p'); m.fill(30,10,2,17,'p'); m.fill(29,10,8,2,'p'); m.fill(1,9,3,2,'p'); m.fill(2,11,2,15,'p'); m.fill(2,25,13,1,'p'); m.fill(17,25,3,1,'p');
  // the edge
  m.block(29,0,11,3); m.block(38,0,2,36); m.block(0,6,1,30); m.block(0,35,40,1); rim(m);
  m.door(19,35,'harlow',38,5,0); m.door(20,35,'harlow',39,5,0);
  // the keeper's house
  m.building(31,5,Object.assign({},TW.BLD.keeper),{act:{label:'KNOCK ON THE DOOR',fn:function(){ var n=TW.folk&&TW.folk.ines; if(n&&n.m==='dam') TW.say(null,'No answer. The kettle inside is still warm.'); else TW.say(null,'The lights are out. A note on the door says: GONE TO BED. THE DAM WILL STILL BE HERE TOMORROW.'); }}});
  m.put(O.lamp,30,9,{glow:{r:30,y:5}}); m.put(O.lamp,36,12,{glow:{r:30,y:5}}); m.put(O.crate,37,10,{}); m.put(O.barrel,37,11,{});
  // on the dam
  m.put(O.gauge,16,10,{}); m.act(16,10,1,1,'READ THE GAUGE',say(null,['LAKE LEVEL: 90 FT.','Someone has pencilled notes beside the dial, going back decades. The handwriting changes twice.','Every one is from October: "Dropped 6 in. overnight. No gate open."']));
  m.put(O.valve,27,10,{}); m.act(27,10,1,1,'LOOK AT THE WHEEL',say(null,['The wheel for the main gate. It is chained, and the padlock is new.','A brass tag reads: NOT WITHOUT THE KEEPER.']));
  m.act(8,9,5,1,'LOOK OUT OVER THE LAKE',function(){ var h=TW.forceHour!=null?TW.forceHour:TW.hour();
    TW.say(null,h>=5&&h<9?['The water is like glass this early.','Far out, past the end of the pier, a thin dark line stands up out of the lake. It is the top of a steeple.']:h>=20||h<5?['Black water, and the lighthouse beam going round.','For a moment you think you see a second light, small and yellow, a long way down. Then it is gone.']:['Wind on the water, and the town small and bright on the far shore.','Somewhere under all of that is the other half of Harlow.']); },{reach:10});
  m.put(O.bench,2,8,{}); m.act(2,8,1,1,'LOOK AT THE BENCH',say(null,['An old bench facing the water. One line is cut deep and neat into the back rail:','STILL HERE. W.C.','Under it is a row of small notches. You count fifty-seven.']));
  m.put(function(){ return O.sign('DAM'); },21,28,{});
  // below the dam
  m.put(O.spring,13,17,{}); m.act(13,17,1,1,'LOOK AT THE SPRING',say(null,['Water seeps out from under the dam here, cold as a cellar.','Bright green mint grows all along it. It smells like Rosa\'s kitchen.']));
  m.put(function(){ return O.rock(1); },8,17,{}); m.put(function(){ return O.rock(0); },22,16,{}); m.put(function(){ return O.rock(2); },12,28,{}); m.put(O.log,5,24,{fw:3,fh:1}); m.put(O.stump,24,24,{});
  var spots=Object.keys(TW.FORAGE).filter(function(k){ return TW.FORAGE[k][0]==='dam'; }), pts=spots.map(function(k){ return [TW.FORAGE[k][1],TW.FORAGE[k][2]]; }).concat([[13,17],[24,24]]);
  spots.forEach(function(k){ grow(m,k); });
  forest(m,2,16,37,34,function(x,y){ return open(m,x,y)||near(pts,x,y,1)||(x>=29&&y<=13); },0.72);
};
})(typeof window!=='undefined'?window:this);
