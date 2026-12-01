/* One Cast town art: ground tiles, trees, buildings, furniture and walking characters for Harlow. All drawn by code.
   Tiles are 16x16. Everything that changes with the time of year reads the season palette (T.P). */
(function(root){
'use strict';
var A=root.ART, T={}; root.TOWNART=T;
var TS=16; T.TS=TS;
function h2(x,y,s){ return A.hash(x*12.9898+y*78.233+(s||0)*37.719); }
T.h2=h2;
function mk(w,h,fn){ var c=document.createElement('canvas'); c.width=w; c.height=h; var x=c.getContext('2d'); fn(function(a,b,ww,hh,col){ x.fillStyle=col; x.fillRect(a,b,ww,hh); },x); return c; }
T.mk=mk;

/* ---- seasons ---- */
T.SEASONS={
  spring:{g:['#58A04C','#488A40','#6CB45C'],leaf:['#4A9A44','#3A8038','#62B056'],blossom:'#F6B4D0',flower:['#F4A0C0','#FFE07A','#FFFFFF','#B48AF0'],pine:['#22643A','#184E2C','#2E7A48'],water:['#2F7FB8','#266A9E','#58A6D8'],snow:false},
  summer:{g:['#46933F','#387E35','#58A64C'],leaf:['#34863A','#266C2C','#4C9E4E'],blossom:null,flower:['#F4D03A','#F07A5A','#FFFFFF','#5AA8F0'],pine:['#1F5E34','#174A28','#2A7240'],water:['#2A78B0','#226498','#4E9CD0'],snow:false},
  fall:{g:['#8A9A48','#74843C','#9EAC58'],leaf:['#D8772A','#B3521E','#EDAE3E'],blossom:null,flower:['#C8502A','#E8A83A','#8A4A2A','#E8D060'],pine:['#22603A','#184A2C','#2C7444'],water:['#2C6E9E','#235A86','#4A8EBE'],snow:false},
  winter:{g:['#E2ECF4','#C8D8E6','#F6FBFF'],leaf:['#EAF2F8','#C8D8E6','#FFFFFF'],blossom:null,flower:['#C8D8E6','#F6FBFF','#C8D8E6','#F6FBFF'],pine:['#2A6A48','#1E5438','#E8F2F8'],water:['#356E98','#2A5A80','#9CC8E4'],snow:true}
};
T.seasonOf=function(d){ var m=(d||new Date()).getMonth(); return m<=1||m===11?'winter':m<=4?'spring':m<=7?'summer':'fall'; };
T.season='summer'; T.P=T.SEASONS.summer;
T.setSeason=function(s){ T.season=s; T.P=T.SEASONS[s]; cache={}; chars={}; };

/* ---- a tiny 3x5 font for shop signs ---- */
var FONT={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',
  '0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110','4':'101101111001001','5':'111100110001110','6':'011100110101010','7':'111001010010010','8':'010101010101010','9':'010101011001110','&':'010101010101011','!':'010010010000010','\'':'010010000000000','-':'000000111000000'};
T.textW=function(s){ return s.length*4-1; };
T.text=function(r,s,x,y,col){ s=String(s).toUpperCase(); for(var i=0;i<s.length;i++){ var g=FONT[s[i]]; if(!g) continue; for(var k=0;k<15;k++) if(g[k]==='1') r(x+i*4+k%3,y+Math.floor(k/3),1,1,col); } };

/* ---- ground tiles ---- */
var PATHS='pcdPbkDXR';                                            // tiles a path edge does not blend against
function baseCol(ch){ var P=T.P; return ch==='w'?P.water[0]:ch==='s'?'#E0CC94':ch==='p'?(P.snow?'#B8B0A4':'#C2A46C'):ch==='c'?'#8E8E98':ch==='d'?'#9A7446':P.g[0]; }
function edges(r,X,Y,tx,ty,nb,test,col,depth){                 // a ragged strip on each side that borders a different kind of ground
  var k,d,n;
  n=nb(0,-1); if(test(n)) for(k=0;k<16;k++){ d=1+Math.floor(h2(tx*16+k,ty,1)*depth); r(X+k,Y,1,d,col(n)); }
  n=nb(0,1);  if(test(n)) for(k=0;k<16;k++){ d=1+Math.floor(h2(tx*16+k,ty,2)*depth); r(X+k,Y+16-d,1,d,col(n)); }
  n=nb(-1,0); if(test(n)) for(k=0;k<16;k++){ d=1+Math.floor(h2(tx,ty*16+k,3)*depth); r(X,Y+k,d,1,col(n)); }
  n=nb(1,0);  if(test(n)) for(k=0;k<16;k++){ d=1+Math.floor(h2(tx,ty*16+k,4)*depth); r(X+16-d,Y+k,d,1,col(n)); }
}
function grass(r,X,Y,tx,ty){ var P=T.P,i; r(X,Y,16,16,P.g[0]);
  for(i=0;i<9;i++){ var hx=Math.floor(h2(tx,ty,i)*16), hy=Math.floor(h2(tx,ty,i+20)*15); r(X+hx,Y+hy,1,1+(i%2),P.g[1+(i%2)]); } }
T.tile=function(r,ch,tx,ty,nb,frame,opt){
  var X=tx*16, Y=ty*16, P=T.P, i, k;
  if(ch==='g'||ch==='G'||ch==='F'){ grass(r,X,Y,tx,ty);
    if(ch==='G'){ for(i=0;i<4;i++){ var gx=2+Math.floor(h2(tx,ty,i+40)*12), gy=3+Math.floor(h2(tx,ty,i+50)*10); r(X+gx,Y+gy,1,3,P.g[1]); r(X+gx-1,Y+gy+1,1,2,P.g[1]); r(X+gx+1,Y+gy+1,1,2,P.g[1]); } }
    if(ch==='F'){ for(i=0;i<3;i++){ var fx=2+Math.floor(h2(tx,ty,i+60)*12), fy=2+Math.floor(h2(tx,ty,i+70)*11), fc=P.flower[Math.floor(h2(tx,ty,i+80)*P.flower.length)]; r(X+fx,Y+fy+1,1,2,P.g[1]); r(X+fx-1,Y+fy,3,1,fc); r(X+fx,Y+fy-1,1,3,fc); if(!P.snow) r(X+fx,Y+fy,1,1,'#FFF2B0'); } }
  } else if(ch==='p'){ var pc=P.snow?['#B8B0A4','#A49C90','#CCC6BC']:['#C2A46C','#AE9058','#D4B880']; r(X,Y,16,16,pc[0]);
    for(i=0;i<7;i++) r(X+Math.floor(h2(tx,ty,i)*15),Y+Math.floor(h2(tx,ty,i+9)*15),1+(i%2),1,pc[1+(i%2)]);
    edges(r,X,Y,tx,ty,nb,function(n){ return PATHS.indexOf(n)<0&&n!=='#'&&n!=='='; },baseCol,3);
  } else if(ch==='c'){ r(X,Y,16,16,'#6E6E7A'); for(k=0;k<4;k++) for(i=0;i<3;i++){ var ox=(k%2)*4-2+i*8; r(X+Math.max(0,ox),Y+k*4,Math.min(7,16-Math.max(0,ox)),3,h2(tx*3+i,ty*4+k,5)>0.5?'#9A9AA6':'#8A8A96'); }
    if(P.snow) for(i=0;i<5;i++) r(X+Math.floor(h2(tx,ty,i+30)*14),Y+Math.floor(h2(tx,ty,i+33)*14),2,1,'#F6FBFF');
    edges(r,X,Y,tx,ty,nb,function(n){ return 'gGF'.indexOf(n)>=0; },baseCol,2);
  } else if(ch==='s'){ r(X,Y,16,16,'#E0CC94'); for(i=0;i<8;i++) r(X+Math.floor(h2(tx,ty,i)*15),Y+Math.floor(h2(tx,ty,i+9)*15),1,1,i%2?'#CDB67C':'#EEDDAE');
    edges(r,X,Y,tx,ty,nb,function(n){ return 'gGF'.indexOf(n)>=0; },baseCol,3);
  } else if(ch==='w'){ r(X,Y,16,16,P.water[0]);
    for(i=0;i<4;i++){ var wx=(Math.floor(h2(tx,ty,i)*16)+frame*(i+1)*2)%12, wy=1+Math.floor(h2(tx,ty,i+5)*14); r(X+wx,Y+wy,i%2?4:3,1,i<2?P.water[2]:P.water[1]); }
    var land=function(n){ return n!=='w'&&n!=='d'; };
    if(land(nb(0,-1))){ r(X,Y,16,2,'#D6EEF8'); r(X,Y+2,16,1,P.water[2]); for(k=0;k<16;k+=4) r(X+(k+frame)%16,Y+3,2,1,'#D6EEF8'); }
    if(land(nb(-1,0))) r(X,Y,1,16,'#D6EEF8'); if(land(nb(1,0))) r(X+15,Y,1,16,'#D6EEF8'); if(land(nb(0,1))) r(X,Y+15,16,1,'#D6EEF8');
    if(nb(0,-1)==='d'){ r(X,Y,16,3,'#16425F'); r(X+2,Y,2,6,'#5A4026'); r(X+12,Y,2,6,'#5A4026'); }      // shadow and posts under a dock
  } else if(ch==='d'){ r(X,Y,16,16,'#A07A4A'); for(k=0;k<16;k+=4){ r(X,Y+k+3,16,1,'#7A5A34'); r(X+(k*3)%14,Y+k,1,3,'#8A6A40'); } r(X+1,Y+1,1,1,'#5A4026'); r(X+14,Y+9,1,1,'#5A4026');
    if(P.snow) for(i=0;i<4;i++) r(X+Math.floor(h2(tx,ty,i)*13),Y+Math.floor(h2(tx,ty,i+3)*4)*4,3,1,'#F6FBFF');
    if(nb(-1,0)==='w') r(X,Y,1,16,'#5A4026'); if(nb(1,0)==='w') r(X+15,Y,1,16,'#5A4026');
  } else if(ch==='f'){ r(X,Y,16,16,'#B48654'); for(k=0;k<16;k+=8){ r(X,Y+k+7,16,1,'#8E6238'); r(X+((ty*2+k/8)%2?4:12),Y+k,1,7,'#9A6E42'); } r(X+3,Y+3,2,1,'#C89A66');
  } else if(ch==='t'){ var odd=(tx+ty)%2; r(X,Y,16,16,odd?'#EDE6D6':'#B8423A'); r(X,Y+15,16,1,odd?'#CFC6B2':'#8E2E28'); r(X+15,Y,1,16,odd?'#CFC6B2':'#8E2E28');
  } else if(ch==='m'){ r(X,Y,16,16,'#D4D6E0'); r(X,Y+15,16,1,'#B4B6C4'); r(X+15,Y,1,16,'#B4B6C4'); for(i=0;i<3;i++) r(X+2+Math.floor(h2(tx,ty,i)*10),Y+2+Math.floor(h2(tx,ty,i+4)*11),3,1,'#E6E8F0');
  } else if(ch==='r'){ var rc=(opt&&opt.rug)||['#8A2E3A','#B04450','#E8C870']; r(X,Y,16,16,rc[0]); r(X+3,Y+3,10,10,rc[1]); r(X+7,Y+7,2,2,rc[2]);
    if(nb(0,-1)!=='r') r(X,Y,16,2,rc[2]); if(nb(0,1)!=='r') r(X,Y+14,16,2,rc[2]); if(nb(-1,0)!=='r') r(X,Y,2,16,rc[2]); if(nb(1,0)!=='r') r(X+14,Y,2,16,rc[2]);
  } else if(ch==='#'){ var wc=(opt&&opt.wall)||['#C8B48A','#B8A478','#6A4A2A']; r(X,Y,16,16,wc[0]); for(k=0;k<16;k+=4) r(X+k,Y,1,13,wc[1]); if(nb(0,1)!=='#'){ r(X,Y+13,16,3,wc[2]); r(X,Y+13,16,1,'rgba(255,255,255,.18)'); } else r(X,Y+15,16,1,wc[1]);
  } else if(ch==='k'){ r(X,Y,16,16,'#3A2A1A'); r(X+1,Y+2,14,12,'#5A4026'); r(X+2,Y+4,12,1,'#7A5A34'); r(X+2,Y+8,12,1,'#7A5A34'); r(X+2,Y+12,12,1,'#7A5A34');  // door mat
  } else if(ch==='D'){ r(X,Y,16,16,'#A8ACB4'); r(X,Y+15,16,1,'#8E929C'); r(X+15,Y,1,16,'#989CA6'); for(i=0;i<4;i++) r(X+Math.floor(h2(tx,ty,i)*14),Y+Math.floor(h2(tx,ty,i+6)*14),2,1,i%2?'#BCC0C8':'#989CA6');   // the top of the dam
    if(P.snow) for(i=0;i<5;i++) r(X+Math.floor(h2(tx,ty,i+30)*14),Y+Math.floor(h2(tx,ty,i+33)*14),2,1,'#F6FBFF');
    if(nb(0,-1)!=='D'){ r(X,Y,16,3,'#6A6E7A'); r(X,Y,16,1,'#C8CCD4'); for(k=1;k<16;k+=5) r(X+k,Y-0,1,3,'#4A4E5A'); } if(nb(0,1)!=='D'){ r(X,Y+13,16,3,'#6A6E7A'); r(X,Y+13,16,1,'#C8CCD4'); }
  } else if(ch==='X'){ r(X,Y,16,16,'#7E828C'); for(k=0;k<16;k+=4){ r(X+k,Y,1,16,'#6E727C'); r(X+k+2,Y+Math.floor(h2(tx*4+k,ty,2)*10),1,5,'#5E626C'); } r(X,Y,16,1,'#5A5E68'); if(nb(0,1)!=='X') r(X,Y+13,16,3,'#4A4E5A');   // the face of the dam
    if(h2(tx,ty,9)>0.6) r(X+3+Math.floor(h2(tx,ty,4)*8),Y+4,2,9,'#56705A');
  } else if(ch==='R'){ r(X,Y,16,16,'#6E6A66'); for(i=0;i<5;i++){ var rx=Math.floor(h2(tx,ty,i)*12), ry=Math.floor(h2(tx,ty,i+7)*12); r(X+rx,Y+ry,4,3,i%2?'#8A8680':'#5A5652'); r(X+rx,Y+ry,4,1,'#9A9690'); } if(P.snow) r(X,Y,16,3,'#F6FBFF'); else if(nb(0,-1)!=='R') r(X,Y,16,2,P.g[1]);   // bare rock
  } else { r(X,Y,16,16,'#070B16'); }
};
T.SOLID={w:1,'#':1,'=':1,X:1,R:1};

/* ---- outdoor things ---- */
var cache={};
function memo(key,fn){ return cache[key]||(cache[key]=fn()); }
function blob(r,cx,cy,rx,ry,cols,seed){ for(var y=-ry;y<=ry;y++){ var w=Math.round(rx*Math.sqrt(Math.max(0,1-(y*y)/(ry*ry)))); for(var x=-w;x<=w;x++){ var n=h2(cx+x,cy+y,seed), e=(x<=-w+1||y<=-ry+1)?2:(x>=w-1||y>=ry-2)?1:(n>0.86?2:n<0.14?1:0); r(cx+x,cy+y,1,1,cols[e]); } } }
T.obj={
  oak:function(v){ return memo('oak'+v,function(){ var P=T.P; return mk(32,44,function(r){
    r(14,30,4,13,'#6A4A2A'); r(13,40,6,3,'#5A3E22'); r(15,30,1,12,'#8A6A40');
    if(T.season==='winter'){ r(15,12,2,20,'#6A4A2A'); [[15,14,-9,-6],[16,18,9,-7],[15,22,-7,-4],[16,24,8,-3],[16,12,3,-8]].forEach(function(b){ for(var i=0;i<=8;i++){ var bx=Math.round(b[0]+b[2]*i/8), by=Math.round(b[1]+b[3]*i/8); r(bx,by,1,1,'#6A4A2A'); if(i%3===0) r(bx,by-1,2,1,'#F6FBFF'); } }); }
    else { var cols=[P.leaf[0],P.leaf[1],P.leaf[2]]; blob(r,16,22,13,9,cols,v); blob(r,10,14,8,7,cols,v+1); blob(r,22,14,8,7,cols,v+2); blob(r,16,9,9,7,cols,v+3);
      if(P.blossom) for(var i=0;i<14;i++) r(5+Math.floor(h2(i,v,7)*22),4+Math.floor(h2(i,v,8)*22),2,1,P.blossom); }
  }); }); },
  pine:function(v){ return memo('pine'+v,function(){ var P=T.P; return mk(24,46,function(r){ r(11,38,3,8,'#5A3E22');
    for(var t=0;t<4;t++){ var top=2+t*9, hgt=14; for(var y=0;y<hgt;y++){ var w=1+Math.floor(y*(5+t*1.5)/hgt); r(12-w,top+y,w*2+1,1,(y+t)%4===0?P.pine[1]:P.pine[0]); if(y>hgt-3) r(12-w,top+y,w*2+1,1,P.pine[1]); if(P.snow&&y<4+t) r(12-w,top+y,w*2+1,1,'#F6FBFF'); else if(y%5===1) r(12-w+1,top+y,2,1,P.pine[2]); } }
  }); }); },
  bush:function(v){ return memo('bush'+v,function(){ var P=T.P; return mk(16,14,function(r){ blob(r,8,8,7,5,[P.leaf[0],P.leaf[1],P.leaf[2]],v); if(!P.snow&&v%2) for(var i=0;i<4;i++) r(3+Math.floor(h2(i,v,3)*10),5+Math.floor(h2(i,v,4)*5),1,1,T.P.flower[i%T.P.flower.length]); }); }); },
  rock:function(v){ return memo('rock'+v,function(){ return mk(16,12,function(r){ blob(r,8,7,6,4,['#8A8E9A','#6A6E7A','#A8ACB8'],v); if(T.P.snow) r(4,3,8,2,'#F6FBFF'); }); }); },
  lamp:function(){ return memo('lamp',function(){ return mk(10,30,function(r){ r(4,8,2,22,'#2A2E3A'); r(3,27,4,3,'#1A1E28'); r(2,2,6,6,'#2A2E3A'); r(3,3,4,4,'#FFE7A0'); r(3,1,4,1,'#1A1E28'); r(4,0,2,1,'#1A1E28'); }); }); },
  bench:function(){ return memo('bench',function(){ return mk(22,12,function(r){ r(1,2,20,3,'#8A5A30'); r(1,3,20,1,'#6A4424'); r(0,6,22,3,'#9A6A3A'); r(0,8,22,1,'#6A4424'); r(2,9,2,3,'#3A2A1A'); r(18,9,2,3,'#3A2A1A'); if(T.P.snow) r(1,1,20,1,'#F6FBFF'); }); }); },
  sign:function(txt){ return memo('sign'+txt,function(){ var w=Math.max(16,T.textW(txt)+6); return mk(w,18,function(r){ r(Math.floor(w/2)-1,9,2,9,'#5A3E22'); r(0,0,w,10,'#6A4424'); r(1,1,w-2,8,'#C8A064'); T.text(r,txt,3,3,'#3A2414'); }); }); },
  board:function(){ return memo('board',function(){ return mk(30,26,function(r){ r(2,8,2,18,'#5A3E22'); r(26,8,2,18,'#5A3E22'); r(0,2,30,16,'#6A4424'); r(2,4,26,12,'#C8A064'); r(0,0,30,3,'#8A2E2E'); r(4,6,7,5,'#F4F0E0'); r(13,5,6,7,'#FFE7A0'); r(21,7,5,6,'#F4F0E0'); r(7,6,1,1,'#E5484D'); r(15,5,1,1,'#3FA7F0'); r(23,7,1,1,'#E5484D'); r(5,8,5,1,'#8A8E9A'); r(14,8,4,1,'#8A8E9A'); r(22,10,3,1,'#8A8E9A'); }); }); },
  mailbox:function(){ return memo('mail',function(){ return mk(10,18,function(r){ r(4,8,2,10,'#5A3E22'); r(1,2,8,6,'#3A6EA8'); r(1,2,8,1,'#5A8EC8'); r(2,4,4,1,'#1E3E68'); r(8,1,1,4,'#E5484D'); r(8,1,2,2,'#E5484D'); }); }); },
  barrel:function(){ return memo('barrel',function(){ return mk(12,15,function(r){ r(1,1,10,13,'#8A5A30'); r(0,3,12,9,'#8A5A30'); r(1,3,10,1,'#3A3E48'); r(1,10,10,1,'#3A3E48'); r(3,1,1,13,'#6A4424'); r(7,1,1,13,'#6A4424'); r(2,0,8,2,'#A87444'); }); }); },
  crate:function(){ return memo('crate',function(){ return mk(14,14,function(r){ r(0,0,14,14,'#6A4424'); r(1,1,12,12,'#B08050'); r(1,6,12,1,'#8A5A30'); r(6,1,1,12,'#8A5A30'); r(1,1,12,1,'#C89A66'); }); }); },
  fence:function(){ return memo('fence',function(){ return mk(16,14,function(r){ r(0,4,16,2,'#C8A878'); r(0,9,16,2,'#C8A878'); r(0,5,16,1,'#9A7A50'); r(0,10,16,1,'#9A7A50'); r(2,1,2,13,'#B89868'); r(11,1,2,13,'#B89868'); r(2,0,2,1,'#D8B888'); r(11,0,2,1,'#D8B888'); }); }); },
  fountain:function(){ return memo('fountain',function(){ var P=T.P; return mk(44,40,function(r){ // a stone basin with a leaping bass in the middle: Harlow's town statue
    r(2,22,40,16,'#6E6E7A'); r(0,24,44,12,'#8A8A96'); r(2,22,40,2,'#B4B4C0'); r(4,25,36,8,P.water[0]); r(6,27,10,1,P.water[2]); r(24,29,8,1,P.water[2]); r(0,34,44,2,'#5A5A66');
    r(19,14,6,12,'#8A8A96'); r(17,24,10,3,'#9A9AA6');
    r(14,6,14,6,'#5E8A4A'); r(12,8,3,3,'#5E8A4A'); r(27,4,3,3,'#3F6A34'); r(29,2,3,3,'#3F6A34'); r(27,9,3,3,'#3F6A34'); r(16,10,10,2,'#D8E4B8'); r(14,7,2,1,'#10161C'); r(17,5,8,1,'#3F6A34');
    r(10,3,1,5,'#D6EEF8'); r(9,7,1,4,'#D6EEF8'); r(33,6,1,6,'#D6EEF8'); r(34,11,1,4,'#D6EEF8');
  }); }); },
  well:function(){ return memo('well',function(){ return mk(20,26,function(r){ r(1,14,18,11,'#8A8A96'); r(1,14,18,2,'#B4B4C0'); r(3,17,6,3,'#6E6E7A'); r(11,20,6,3,'#6E6E7A'); r(1,2,2,13,'#5A3E22'); r(17,2,2,13,'#5A3E22'); r(0,0,20,4,'#8A2E2E'); r(0,3,20,1,'#6A2020'); r(9,4,1,7,'#C8B48A'); r(7,10,5,4,'#6A4424'); }); }); },
  rowboat:function(){ return memo('rowboat',function(){ return mk(34,16,function(r){ r(2,5,30,8,'#8A5A30'); r(0,6,34,5,'#8A5A30'); r(2,5,30,2,'#B08050'); r(4,7,26,4,'#5A3E22'); r(10,7,2,4,'#B08050'); r(21,7,2,4,'#B08050'); r(2,12,30,2,'#3A2A1A'); r(14,2,1,9,'#C8A878'); }); }); },
  flowerbed:function(v){ return memo('fbed'+v,function(){ var P=T.P; return mk(16,10,function(r){ r(0,3,16,7,'#5A3E22'); r(1,4,14,5,'#3A2A1A'); for(var i=0;i<5;i++){ var fc=P.flower[(i+v)%P.flower.length]; r(2+i*3,3,1,3,P.snow?'#C8D8E6':'#3A8038'); r(1+i*3,1,3,2,fc); } }); }); },
  cart:function(){ return memo('cart',function(){ return mk(30,34,function(r){ // Rosa's food cart, for while the diner is shut
    for(var x=0;x<30;x+=4) r(x,0,4,7,(x/4)%2?'#F4F0E0':'#B8423A'); r(0,7,30,1,'rgba(0,0,0,.25)'); r(2,7,1,12,'#6A6E7A'); r(27,7,1,12,'#6A6E7A');
    r(1,17,28,12,'#C89A66'); r(1,17,28,2,'#E0B888'); r(1,27,28,2,'#8A5A30'); r(5,13,6,4,'#8A8E9A'); r(6,11,4,2,'#D6EEF8'); r(15,14,5,3,'#F4F0E0'); r(22,13,3,4,'#B8423A');
    r(4,29,6,5,'#2A2E3A'); r(20,29,6,5,'#2A2E3A'); r(6,31,2,2,'#8A8E9A'); r(22,31,2,2,'#8A8E9A'); T.text(r,'FOOD',8,20,'#5A3414'); }); }); },
  stall:function(){ return memo('stall'+T.season,function(){ var c={winter:['#2E7D3A','#B8302A'],spring:['#F6B4D0','#F4F0E0'],summer:['#C8302A','#F4F0E0'],fall:['#D8772A','#5A3E22']}[T.season]; return mk(34,36,function(r){ // the festival booth
    for(var x=0;x<34;x+=4) r(x,0,4,8,c[(x/4)%2]); r(0,8,34,1,'rgba(0,0,0,.25)'); r(2,8,1,13,'#6A4A2A'); r(31,8,1,13,'#6A4A2A'); r(1,19,32,14,'#C89A66'); r(1,19,32,2,'#E0B888'); r(1,31,32,2,'#8A5A30');
    r(4,14,5,5,'#FFC94A'); r(12,13,4,6,'#E5484D'); r(19,15,6,4,'#9FD3F2'); r(27,14,3,5,'#5CF08A'); T.text(r,'PRIZES',5,23,'#5A3414'); r(3,33,3,3,'#3A2A1A'); r(28,33,3,3,'#3A2A1A'); }); }); },
  /* a string of flags to hang across the square */
  flags:function(){ return memo('flags',function(){ return mk(160,14,function(r){ var c=['#E5484D','#FFC94A','#3FA7F0','#5CF08A','#F4F0E0']; for(var x=0;x<160;x++){ var sag=Math.round(5*Math.sin(Math.PI*x/160)); r(x,sag,1,1,'#F4F0E0'); if(x%8===2){ var col=c[(x/8|0)%5]; r(x,sag+1,5,2,col); r(x+1,sag+3,3,2,col); r(x+2,sag+5,1,1,col); } } }); }); },
  bonfire:function(){ return memo('bonfire',function(){ return mk(18,20,function(r){ r(2,14,14,3,'#5A3E22'); r(4,16,10,3,'#3A2A1A'); r(1,16,3,2,'#6A4A2A'); r(14,16,3,2,'#6A4A2A'); r(5,7,8,9,'#FF9A3A'); r(6,4,6,8,'#FF9A3A'); r(7,6,4,8,'#FFD86A'); r(8,9,2,5,'#FFF2B0'); r(8,1,2,4,'#FF9A3A'); r(4,10,1,3,'#E5484D'); r(13,9,1,4,'#E5484D'); }); }); },
  stump:function(){ return memo('stump',function(){ return mk(14,12,function(r){ r(1,3,12,8,'#6A4A2A'); r(0,9,14,3,'#5A3E22'); r(1,1,12,4,'#C8A878'); r(3,2,8,2,'#B08E5A'); r(6,2,2,2,'#8A6A40'); }); }); },
  /* things that grow wild: full, or picked for the day */
  berries:function(v,gone){ return memo('berries'+v+gone,function(){ var P=T.P; return mk(16,14,function(r){ blob(r,8,8,7,5,[P.leaf[0],P.leaf[1],P.leaf[2]],v+11); if(!gone){ var c=v%2?['#C8303A','#F06A72']:['#4A4AB8','#8A8AF0']; [[4,6],[8,5],[11,7],[6,9],[10,10],[3,9]].forEach(function(b){ r(b[0],b[1],2,2,c[0]); r(b[0],b[1],1,1,c[1]); }); } }); }); },
  mushrooms:function(v,gone){ return memo('shrooms'+v+gone,function(){ return mk(16,12,function(r){ if(gone){ r(3,9,3,2,'#6A4A2A'); r(9,10,3,1,'#6A4A2A'); return; } var c=v%2?['#C8843A','#E8B070']:['#C8302A','#F06A5A'];
    [[2,5,5],[8,3,6],[11,8,4]].forEach(function(m){ r(m[0]+1,m[1]+2,m[2]-2,5,'#F0E6D2'); r(m[0],m[1],m[2],3,c[0]); r(m[0]+1,m[1]-1,m[2]-2,1,c[0]); r(m[0]+1,m[1],1,1,c[1]); if(v%2===0) r(m[0]+m[2]-2,m[1]+1,1,1,'#FFFFFF'); }); }); }); },
  herbs:function(v,gone){ return memo('herbs'+v+gone,function(){ var g=v===9?['#5CC878','#3FA060','#A8F0B8']:['#6AA84A','#4A8838','#F4F0E0']; return mk(16,12,function(r){ if(gone){ for(var i=0;i<5;i++) r(3+i*2,9,1,2,g[1]); return; }
    for(var k=0;k<6;k++){ var x=2+k*2, h=4+Math.floor(h2(k,v,2)*5); r(x,11-h,1,h,g[1]); r(x-1,11-h,3,2,g[0]); r(x,10-h,1,1,g[2]); } }); }); },
  beehive:function(){ return memo('hive',function(){ return mk(14,20,function(r){ r(2,16,2,4,'#5A3E22'); r(10,16,2,4,'#5A3E22'); for(var i=0;i<3;i++){ r(1,3+i*4,12,4,'#F4F0E0'); r(1,6+i*4,12,1,'#C8C0A8'); } r(0,1,14,3,'#8A8E9A'); r(5,12,4,1,'#3A2A1A'); r(8,9,1,1,'#FFC94A'); if(T.P.snow) r(0,0,14,2,'#F6FBFF'); }); }); },
  bell:function(){ return memo('bell',function(){ return mk(22,30,function(r){ r(2,4,2,26,'#6A4A2A'); r(18,4,2,26,'#6A4A2A'); r(0,2,22,3,'#8A6A40'); r(0,2,22,1,'#A88A58'); r(1,28,4,2,'#5A3E22'); r(17,28,4,2,'#5A3E22'); r(10,5,2,3,'#3A3E48');
    r(7,8,8,3,'#E8B84A'); r(6,11,10,6,'#E8B84A'); r(5,17,12,2,'#C8962A'); r(7,9,2,7,'#FFE7A0'); r(10,19,2,3,'#8A6A2A'); r(11,21,1,6,'#C8B48A'); if(T.P.snow) r(0,1,22,1,'#F6FBFF'); }); }); },
  stone:function(){ return memo('stone',function(){ return mk(16,26,function(r){ r(2,3,12,22,'#8A8E9A'); r(3,1,10,3,'#8A8E9A'); r(1,8,14,16,'#8A8E9A'); r(3,2,8,1,'#A8ACB8'); r(2,4,1,18,'#A8ACB8'); r(12,6,2,18,'#6A6E7A'); r(1,23,14,3,'#6A6E7A');
    r(4,9,8,3,'#5A5E68'); r(3,10,1,1,'#5A5E68'); r(12,8,1,5,'#5A5E68'); r(6,8,3,1,'#5A5E68'); r(5,15,6,1,'#5A5E68'); r(5,17,6,1,'#5A5E68'); r(6,19,4,1,'#5A5E68'); if(T.P.snow) r(3,0,10,2,'#F6FBFF'); else r(1,22,5,2,'#4A9A44'); }); }); },
  spring:function(){ return memo('spring',function(){ var P=T.P; return mk(24,16,function(r){ blob(r,7,9,6,5,['#8A8E9A','#6A6E7A','#A8ACB8'],2); blob(r,17,10,6,4,['#8A8E9A','#6A6E7A','#A8ACB8'],5); r(9,8,7,6,P.water[0]); r(10,9,4,1,P.water[2]); r(11,4,2,5,'#D6EEF8'); r(12,12,3,1,P.water[2]); }); }); },
  gauge:function(){ return memo('gaugeh',function(){ return mk(18,26,function(r){ r(1,6,16,20,'#9A9EA8'); r(1,6,16,2,'#BCC0C8'); r(0,3,18,4,'#4A4E5A'); r(3,24,12,2,'#6A6E7A'); r(5,10,8,8,'#F4F0E0'); r(4,11,10,6,'#F4F0E0'); r(8,13,1,4,'#E5484D'); r(9,12,2,1,'#E5484D'); r(6,20,6,3,'#2A2E3A'); if(T.P.snow) r(0,2,18,2,'#F6FBFF'); }); }); },
  valve:function(){ return memo('valve',function(){ return mk(14,20,function(r){ r(6,8,2,12,'#4A4E5A'); r(4,18,6,2,'#3A3E48'); r(1,2,12,2,'#C8302A'); r(1,8,12,2,'#C8302A'); r(1,2,2,8,'#C8302A'); r(11,2,2,8,'#C8302A'); r(6,2,2,8,'#8E1E1A'); r(1,5,12,1,'#8E1E1A'); r(6,5,2,2,'#E8B84A'); }); }); },
  /* the boat your grandfather drew: wide and flat, with a winch and a padded cradle in the stern */
  waltboat:function(){ return memo('waltboat',function(){ return mk(60,30,function(r){ r(4,14,52,10,'#3F6A4A'); r(1,15,58,7,'#3F6A4A'); r(4,14,52,2,'#5E8A6A'); r(6,16,48,6,'#8A6A40'); r(6,16,48,1,'#A88A58'); r(3,23,54,3,'#2E5238'); r(6,25,48,2,'#1E3A28');
    r(40,4,10,12,'#C8B48A'); r(39,3,12,2,'#8A2E2E'); r(42,7,3,4,'#9FD3F2'); r(46,7,3,4,'#9FD3F2');                                    // wheelhouse
    r(10,6,2,11,'#4A4E5A'); r(10,5,12,2,'#4A4E5A'); r(20,6,1,6,'#C8CCD4'); r(19,12,3,2,'#8A8E9A'); r(8,15,6,3,'#2A2E3A'); r(9,14,4,1,'#8A8E9A');   // winch and hook
    r(24,13,12,4,'#6A4A2A'); r(25,12,10,2,'#D8C8A0'); r(26,12,2,1,'#F4F0E0'); r(31,12,2,1,'#F4F0E0'); T.text(r,'PROMISE',12,18,'#F4F0E0'); }); }); },
  xmastree:function(){ return memo('xmastree',function(){ return mk(36,58,function(r){ r(16,50,4,8,'#5A3E22'); r(11,55,14,3,'#8A2E2E');
    for(var t=0;t<4;t++){ var top=5+t*11, hgt=16; for(var y=0;y<hgt;y++){ var w=2+Math.floor(y*(6+t*2.2)/hgt); r(18-w,top+y,w*2,1,(y+t)%4===0?'#1E5A34':'#2A7A46'); if(y>hgt-3) r(18-w,top+y,w*2,1,'#1A4A2A'); if(y<3) r(18-w,top+y,w*2,1,'#F6FBFF'); } }
    [[14,12],[21,15],[11,22],[24,25],[17,27],[8,33],[27,35],[14,37],[21,40],[6,45],[30,46],[12,47],[24,48],[18,20],[18,33]].forEach(function(b,i){ r(b[0],b[1],2,2,['#E5484D','#FFC94A','#3FA7F0','#F4F4F4'][i%4]); });
    r(17,0,2,6,'#FFE7A0'); r(15,2,6,2,'#FFE7A0'); r(16,1,4,4,'#FFF2B0');
    r(3,52,7,6,'#D8202A'); r(6,52,1,6,'#FFC94A'); r(3,54,7,1,'#FFC94A'); r(26,53,6,5,'#3FA7F0'); r(28,53,1,5,'#F4F4F4'); r(22,55,4,3,'#5CF08A'); }); }); },
  log:function(){ return memo('log',function(){ return mk(46,18,function(r){ r(2,4,42,11,'#6A4A2A'); r(2,4,42,2,'#8A6A40'); r(0,5,4,9,'#C8A878'); r(1,7,2,5,'#B08E5A'); r(42,5,4,9,'#5A3E22'); r(10,9,8,1,'#5A3E22'); r(26,11,10,1,'#5A3E22'); r(20,1,2,4,'#6A4A2A'); r(21,0,5,2,'#6A4A2A'); if(T.P.snow) r(4,3,38,2,'#F6FBFF'); else { r(14,3,6,2,'#4A9A44'); r(30,3,4,2,'#4A9A44'); } }); }); }
};

/* ---- buildings ----
   o: {w,h in tiles, wall:[main,shade], roof:[main,shade], trim, sign, awning:[a,b], ruin, kind:'shop'|'cabin'|'lodge', lvl}
   The door is always in the bottom row; o.door = its tile column inside the building. Returns {c, lights:[...]}. */
T.building=function(o){
  var key='b'+JSON.stringify(o)+T.season; if(cache[key]) return cache[key];
  var W=o.w*16, H=o.h*16, roofH=Math.round(H*0.46), lights=[], ruin=!!o.ruin, P=T.P;
  function grey(c){ if(!ruin) return c; var n=parseInt(c.slice(1),16), R=n>>16, G=(n>>8)&255, B=n&255, g=Math.round(R*0.3+G*0.5+B*0.2); R=Math.round(R*0.35+g*0.5); G=Math.round(G*0.35+g*0.5); B=Math.round(B*0.35+g*0.55); return '#'+((1<<24)+(R<<16)+(G<<8)+B).toString(16).slice(1); }
  var wall=o.wall.map(grey), roof=o.roof.map(grey), trim=grey(o.trim||'#F4F0E0'), doorX=(o.door==null?Math.floor(o.w/2):o.door)*16;
  var c=mk(W,H,function(r){
    var y,x,i;
    // walls
    r(2,roofH-2,W-4,H-roofH+2,wall[0]);
    if(o.kind==='cabin'||o.kind==='lodge'){ for(y=roofH;y<H;y+=4){ r(2,y+3,W-4,1,wall[1]); } r(2,roofH-2,2,H-roofH+2,wall[1]); r(W-4,roofH-2,2,H-roofH+2,wall[1]); }
    else { for(y=roofH+2;y<H;y+=5) r(2,y,W-4,1,wall[1]); r(2,roofH-2,2,H-roofH+2,trim); r(W-4,roofH-2,2,H-roofH+2,trim); }
    r(2,H-3,W-4,3,grey('#5A5A66')); r(2,H-3,W-4,1,grey('#7A7A86'));
    // roof: rows of shingles, wider at the eaves
    for(y=0;y<roofH;y++){ var inset=Math.round((roofH-1-y)*0.42); r(inset,y,W-inset*2,1,(Math.floor(y/3)%2)?roof[0]:roof[1]); if(y%3===0) for(x=inset+((Math.floor(y/3)%2)?2:5);x<W-inset-1;x+=6) r(x,y+1,1,2,roof[1]); }
    r(0,roofH-1,W,2,roof[1]); r(Math.round((roofH-1)*0.42),0,W-Math.round((roofH-1)*0.42)*2,1,roof[1]);
    if(P.snow){ for(y=0;y<roofH;y+=3){ var ins=Math.round((roofH-1-y)*0.42); for(x=ins;x<W-ins;x++) if(h2(x,y,o.w)>0.25) r(x,y,1,y<3?3:1,'#F6FBFF'); } r(0,roofH-1,W,1,'#F6FBFF'); }
    if(ruin){ for(i=0;i<3;i++){ var hx=10+Math.floor(h2(i,o.w,1)*(W-30)), hy=6+Math.floor(h2(i,o.w,2)*(roofH-16)); r(hx,hy,8,5,'#1A1A22'); r(hx+2,hy-1,5,1,'#1A1A22'); r(hx+1,hy+5,4,1,'#1A1A22'); } }
    if(o.chimney){ var cx=W-26; r(cx,2,8,Math.round(roofH*0.5),grey('#8A4A3A')); r(cx-1,1,10,3,grey('#6A3428')); for(y=6;y<roofH*0.5;y+=4) r(cx,y,8,1,grey('#6A3428')); }
    // windows
    var wy=roofH+Math.round((H-roofH)*0.18), ww=10, wh=Math.min(12,H-roofH-14), cols=[];
    for(x=8;x<W-8-ww+1;x+=Math.max(16,Math.round((W-16-ww)/Math.max(1,Math.round((W-16)/22)-1)))) cols.push(x);
    cols.forEach(function(wx){ if(wx+ww>doorX-3&&wx<doorX+19) return;
      r(wx-1,wy-1,ww+2,wh+2,trim); r(wx,wy,ww,wh,ruin?'#3A3E48':'#9FD3F2'); if(!ruin){ r(wx,wy,ww,2,'#D6EEF8'); r(wx+Math.floor(ww/2),wy,1,wh,trim); r(wx,wy+Math.floor(wh/2),ww,1,trim); lights.push({x:wx,y:wy,w:ww,h:wh}); r(wx-1,wy+wh+1,ww+2,2,grey('#8A5A30')); if(!P.snow&&o.boxes){ r(wx,wy+wh,ww,1,'#3A8038'); r(wx+1,wy+wh-1,2,1,P.flower[0]); r(wx+5,wy+wh-1,2,1,P.flower[1]); } }
      else { r(wx-2,wy+2,ww+4,2,'#6A4A2A'); r(wx-2,wy+wh-4,ww+4,2,'#7A5A34'); r(wx+1,wy-1,2,wh+2,'#6A4A2A'); } });
    // door
    var dw=14, dh=20, dx=doorX+1, dy=H-dh;
    r(dx-1,dy-1,dw+2,dh+1,trim); r(dx,dy,dw,dh,grey(o.doorCol||'#6A4424')); r(dx+1,dy+1,dw-2,8,grey('#8A5A30')); r(dx+1,dy+11,dw-2,8,grey('#8A5A30')); r(dx+dw-3,dy+11,1,2,'#FFC94A');
    if(ruin){ r(dx-3,dy+5,dw+6,3,'#7A5A34'); r(dx-3,dy+12,dw+6,3,'#6A4A2A'); }
    else if(o.glassDoor){ r(dx+2,dy+2,dw-4,6,'#9FD3F2'); lights.push({x:dx+2,y:dy+2,w:dw-4,h:6}); }
    // awning
    if(o.awning&&!ruin){ for(x=0;x<W-12;x+=4){ r(6+x,roofH+1,4,5,o.awning[(x/4)%2]); r(6+x,roofH+6,4,1,o.awning[(x/4)%2]); } r(6,roofH+5,W-12,1,'rgba(0,0,0,.25)'); }
    // sign over the door
    if(o.sign){ var tw=T.textW(o.sign), sw=tw+6, sx=Math.max(2,Math.min(W-sw-2,doorX+8-Math.round(sw/2))), sy=roofH-12;
      if(ruin){ r(sx,sy+2,sw,9,'#4A4036'); T.text(r,o.sign,sx+3,sy+4,'#2A241E'); r(sx+sw-6,sy,7,4,grey(roof[0])); }
      else { r(sx-1,sy-1,sw+2,11,'#3A2414'); r(sx,sy,sw,9,o.signCol||'#F0E2B8'); T.text(r,o.sign,sx+3,sy+2,o.signInk||'#3A2414'); } }
    if(o.wip){ var pl='#C8A064', pd='#8A6A40';                                  // scaffolding: poles, planks and a ladder
      for(x=6;x<W-4;x+=Math.max(18,Math.round((W-12)/3))){ r(x,roofH-10,2,H-roofH+8,pd); r(x,roofH-10,1,H-roofH+8,pl); }
      r(3,roofH+6,W-6,3,pl); r(3,roofH+8,W-6,1,pd); r(3,H-22,W-6,3,pl); r(3,H-20,W-6,1,pd);
      for(y=roofH+9;y<H-22;y+=4) r(W-14,y,6,1,pd); r(W-15,roofH+9,1,H-roofH-31,pd); r(W-8,roofH+9,1,H-roofH-31,pd);
      r(8,H-9,10,6,'#B8423A'); r(9,H-8,8,1,'#E0685A'); r(20,H-6,8,3,pl); }
    if(o.flag){ r(6,-0,1,1,'#000'); }
  });
  return (cache[key]={c:c,lights:lights});
};
/* extras that sit on top of a building or stand alone */
T.lighthouse=function(){ return memo('lighthouse',function(){ return mk(40,104,function(r){
  r(4,92,32,12,'#6E6E7A'); r(2,96,36,8,'#5A5A66'); r(6,90,28,3,'#8A8A96');
  for(var y=22;y<92;y++){ var w=9+Math.round((y-22)*0.08); r(20-w,y,w*2,1,Math.floor((y-22)/14)%2?'#E5484D':'#F4F0E0'); r(20-w,y,2,1,'rgba(0,0,0,.18)'); }
  r(8,18,24,5,'#2A2E3A'); r(11,8,18,10,'#3A3E48'); r(13,9,14,8,'#FFE7A0'); r(19,9,2,8,'#3A3E48'); r(9,5,22,4,'#8A2E2E'); r(13,2,14,3,'#8A2E2E'); r(19,0,2,2,'#2A2E3A');
  r(17,78,6,14,'#6A4424'); r(17,50,5,6,'#9FD3F2'); r(18,34,4,5,'#9FD3F2');
}); }); };
T.flag=function(col){ return memo('flag'+col,function(){ return mk(14,34,function(r){ r(1,0,1,34,'#C8D0D8'); r(2,1,11,7,col); r(2,1,11,1,'rgba(255,255,255,.35)'); r(0,32,3,2,'#6E6E7A'); }); }); };

/* ---- indoor furniture ---- */
T.in={
  counter:function(w){ return memo('counter'+w,function(){ return mk(w*16,20,function(r){ r(0,4,w*16,16,'#6A4424'); r(0,0,w*16,6,'#C89A66'); r(0,5,w*16,1,'#8A5A30'); for(var x=3;x<w*16;x+=12) r(x,8,8,9,'#7A5430'); }); }); },
  shelf:function(v){ return memo('shelf'+v,function(){ return mk(30,30,function(r){ r(0,0,30,30,'#5A3E22'); r(2,2,26,26,'#3A2A1A'); for(var s=0;s<3;s++){ r(2,9+s*9,26,2,'#8A5A30'); for(var i=0;i<6;i++){ var col=['#E5484D','#3FA7F0','#FFC94A','#5CF08A','#F4F0E0','#B07CFF'][(i+s*2+v)%6]; r(3+i*4,4+s*9+(i%2),3,5-(i%2),col); } } }); }); },
  table:function(){ return memo('table',function(){ return mk(26,18,function(r){ r(0,2,26,10,'#C89A66'); r(0,2,26,1,'#E0B888'); r(0,11,26,2,'#8A5A30'); r(2,13,3,5,'#6A4424'); r(21,13,3,5,'#6A4424'); }); }); },
  dtable:function(){ return memo('dtable',function(){ return mk(26,18,function(r){ r(0,2,26,10,'#F4F0E0'); r(0,2,26,1,'#FFFFFF'); r(0,11,26,2,'#B8423A'); r(2,13,3,5,'#6A6E7A'); r(21,13,3,5,'#6A6E7A'); r(5,4,6,5,'#FFFFFF'); r(6,5,4,3,'#E8A050'); r(16,4,4,4,'#9FD3F2'); }); }); },
  stool:function(){ return memo('stool',function(){ return mk(10,12,function(r){ r(1,1,8,4,'#B8423A'); r(1,1,8,1,'#E0685A'); r(4,5,2,6,'#6A6E7A'); r(2,10,6,2,'#4A4E5A'); }); }); },
  chair:function(){ return memo('chair',function(){ return mk(12,16,function(r){ r(1,0,10,8,'#8A5A30'); r(2,1,8,6,'#A87444'); r(1,8,10,4,'#C89A66'); r(1,12,2,4,'#6A4424'); r(9,12,2,4,'#6A4424'); }); }); },
  bed:function(){ return memo('bed',function(){ return mk(30,40,function(r){ r(0,0,30,8,'#6A4424'); r(1,1,28,6,'#8A5A30'); r(0,8,30,30,'#F4F0E0'); r(3,10,24,8,'#FFFFFF'); r(0,20,30,18,'#3A6EA8'); r(0,20,30,2,'#5A8EC8'); for(var i=0;i<4;i++) r(2+i*7,26,5,5,'#5A8EC8'); r(0,37,30,3,'#5A3E22'); }); }); },
  stove:function(){ return memo('stove',function(){ return mk(30,26,function(r){ r(0,2,30,24,'#4A4E5A'); r(0,2,30,5,'#2A2E3A'); r(3,0,7,3,'#8A8E9A'); r(18,0,9,3,'#8A8E9A'); r(4,10,22,12,'#2A2E3A'); r(6,12,18,8,'#1A1A22'); r(8,15,14,4,'#FF9A3A'); r(11,14,3,2,'#FFD86A'); r(17,15,2,2,'#FFD86A'); }); }); },
  tank:function(){ return memo('tank',function(){ return mk(30,28,function(r){ r(0,18,30,10,'#5A3E22'); r(0,0,30,20,'#2A2E3A'); r(2,2,26,16,'#2A78B0'); r(2,14,26,4,'#C8B48A'); r(6,6,6,3,'#F07A1A'); r(11,7,2,1,'#F07A1A'); r(18,10,5,2,'#FFC94A'); r(22,9,2,4,'#FFC94A'); r(4,10,1,5,'#3A8038'); r(24,8,1,7,'#3A8038'); r(3,3,24,1,'#58A6D8'); }); }); },
  wardrobe:function(){ return memo('wardrobe',function(){ return mk(26,34,function(r){ r(0,0,26,34,'#5A3E22'); r(2,2,10,28,'#8A5A30'); r(14,2,10,28,'#8A5A30'); r(10,14,1,4,'#FFC94A'); r(15,14,1,4,'#FFC94A'); r(0,0,26,2,'#6A4A2A'); r(1,31,3,3,'#3A2A1A'); r(22,31,3,3,'#3A2A1A'); }); }); },
  bookcase:function(){ return memo('bookcase',function(){ return mk(28,32,function(r){ r(0,0,28,32,'#5A3E22'); for(var s=0;s<3;s++){ r(2,2+s*10,24,8,'#3A2A1A'); for(var i=0;i<8;i++) r(3+i*3,3+s*10+(i%3===0?1:0),2,7-(i%3===0?1:0),['#B8423A','#3A6EA8','#3A8038','#C8A064','#6A3A9A'][(i+s)%5]); } }); }); },
  plant:function(){ return memo('plant',function(){ return mk(14,22,function(r){ r(3,14,8,8,'#B8623A'); r(2,13,10,2,'#D87A4A'); blob(r,7,7,6,6,['#3A8038','#2A6A2C','#58A84C'],3); }); }); },
  display:function(v){ return memo('display'+v,function(){ return mk(30,26,function(r){ r(0,10,30,16,'#5A3E22'); r(1,11,28,3,'#8A5A30'); r(0,0,30,12,'#9FD3F2'); r(1,1,28,10,'#D6EEF8'); r(0,0,30,1,'#F4F0E0'); r(0,11,30,1,'#F4F0E0'); r(0,0,1,12,'#F4F0E0'); r(29,0,1,12,'#F4F0E0');
    if(v===1){ r(8,4,12,4,'#8A8E9A'); r(19,3,3,6,'#8A8E9A'); r(10,5,2,1,'#10161C'); } else if(v===2){ r(11,3,8,7,'#C8A064'); r(13,5,4,3,'#8A5A30'); } }); }); },
  frame:function(v){ return memo('frame'+v,function(){ return mk(20,14,function(r){ r(0,0,20,14,'#C8A064'); r(1,1,18,12,'#8A5A30'); r(2,2,16,10,v?'#2A78B0':'#F4F0E0'); if(v){ r(5,5,9,4,['#5E8A4A','#F07A1A','#8A8E9A','#FFC94A'][v%4]); r(13,4,3,6,['#5E8A4A','#F07A1A','#8A8E9A','#FFC94A'][v%4]); r(6,6,1,1,'#10161C'); } }); }); },
  window:function(){ return memo('window',function(){ return mk(16,12,function(r){ r(0,0,16,12,'#6A4424'); r(1,1,14,10,'#9FD3F2'); r(1,1,14,3,'#D6EEF8'); r(7,1,2,10,'#6A4424'); r(1,5,14,1,'#6A4424'); }); }); },
  fridge:function(){ return memo('fridge',function(){ return mk(18,32,function(r){ r(0,0,18,32,'#D4D6E0'); r(0,0,18,1,'#F4F4FA'); r(0,11,18,1,'#8A8E9A'); r(14,3,2,6,'#8A8E9A'); r(14,14,2,10,'#8A8E9A'); r(0,30,18,2,'#6A6E7A'); }); }); },
  desk:function(){ return memo('desk',function(){ return mk(30,20,function(r){ r(0,2,30,10,'#8A5A30'); r(0,2,30,1,'#A87444'); r(0,11,30,2,'#5A3E22'); r(1,13,8,7,'#6A4424'); r(21,13,8,7,'#6A4424'); r(4,4,8,5,'#F4F0E0'); r(16,3,2,6,'#3A6EA8'); r(20,5,6,3,'#C8A064'); }); }); },
  couch:function(){ return memo('couch',function(){ return mk(30,18,function(r){ r(0,0,30,9,'#2E5A8A'); r(1,1,28,7,'#3A6EA8'); r(0,6,4,10,'#2E5A8A'); r(26,6,4,10,'#2E5A8A'); r(3,8,24,7,'#4A7EB8'); r(14,8,1,7,'#2E5A8A'); r(3,8,24,1,'#6A9ED0'); r(1,15,3,3,'#3A2A1A'); r(26,15,3,3,'#3A2A1A'); }); }); },
  armchair:function(){ return memo('armchair',function(){ return mk(14,17,function(r){ r(1,0,12,9,'#8A2E3A'); r(2,1,10,7,'#B04450'); r(0,6,3,9,'#8A2E3A'); r(11,6,3,9,'#8A2E3A'); r(3,8,8,6,'#C85A66'); r(1,14,2,3,'#3A2A1A'); r(11,14,2,3,'#3A2A1A'); }); }); },
  lamp:function(){ return memo('flamp',function(){ return mk(12,28,function(r){ r(5,9,2,17,'#5A5A66'); r(3,25,6,3,'#3A3E48'); r(1,1,10,9,'#F0D890'); r(2,0,8,1,'#D8B860'); r(1,9,10,1,'#D8B860'); r(4,3,4,5,'#FFF2B0'); }); }); },
  tree:function(){ return memo('xtree',function(){ return mk(16,28,function(r){ r(7,23,2,5,'#5A3E22'); for(var t=0;t<3;t++){ var top=3+t*7; for(var y=0;y<9;y++){ var w=1+Math.floor(y*(3+t)/9); r(8-w,top+y,w*2,1,y%3?'#22643A':'#184E2C'); } }
    [[6,9,'#E5484D'],[10,12,'#FFC94A'],[5,16,'#3FA7F0'],[11,19,'#E5484D'],[8,21,'#FFC94A'],[4,22,'#5CF08A']].forEach(function(b){ r(b[0],b[1],1,1,b[2]); }); r(7,0,2,3,'#FFE7A0'); r(6,1,4,1,'#FFE7A0'); }); }); },
  clock:function(){ return memo('clock',function(){ return mk(12,12,function(r){ r(2,0,8,12,'#6A4424'); r(0,2,12,8,'#6A4424'); r(2,2,8,8,'#F4F0E0'); r(5,3,1,4,'#1B1B24'); r(6,6,3,1,'#1B1B24'); r(5,1,2,1,'#FFC94A'); }); }); },
  rug:function(col,w,h){ return memo('rug'+col+w+h,function(){ var c={blue:['#2E5A8A','#4A7AB0','#E8C870'],red:['#8A2E3A','#B04450','#E8C870'],green:['#2E6A3A','#4A9A58','#F0E6D2']}[col]; return mk(w*16,h*16,function(r){ r(0,0,w*16,h*16,c[2]); r(2,2,w*16-4,h*16-4,c[0]); r(5,5,w*16-10,h*16-10,c[1]); for(var x=10;x<w*16-10;x+=12) for(var y=10;y<h*16-10;y+=12) r(x,y,2,2,c[2]); }); }); },
  /* a fish mounted on a wooden plaque */
  mount:function(sp,lb,v){ return memo('mount'+sp+'|'+v,function(){ var f=A.fishCanvas(sp,13,false,v||null); return mk(16,13,function(r,x){ r(1,2,14,10,'#6A4424'); r(0,4,16,6,'#6A4424'); r(2,3,12,8,'#8A5A30'); r(1,5,14,4,'#8A5A30'); x.drawImage(f,Math.round(8-f.width/2),Math.round(7-f.height/2)); }); }); },
  lantern:function(){ return memo('lantern',function(){ return mk(12,20,function(r){ r(5,0,2,3,'#3A2A1A'); r(2,3,8,12,'#E5484D'); r(1,5,10,8,'#E5484D'); r(3,4,6,10,'#FF8A5A'); r(5,6,2,6,'#FFE7A0'); r(2,3,8,1,'#3A2A1A'); r(2,14,8,1,'#3A2A1A'); r(5,15,2,4,'#FFC94A'); }); }); },
  vase:function(){ return memo('vase',function(){ return mk(12,20,function(r){ r(3,11,6,8,'#5A8EC8'); r(2,13,8,4,'#5A8EC8'); r(4,10,4,1,'#3A6EA8'); r(3,12,1,5,'#9FD3F2'); [[2,4,'#F4A0C0'],[6,2,'#FFE07A'],[9,5,'#F4A0C0'],[4,7,'#FFFFFF'],[8,8,'#B48AF0']].forEach(function(f){ r(f[0],f[1],2,2,f[2]); r(f[0],f[1]+2,1,10-f[1],'#3A8038'); }); }); }); },
  pumpkin:function(){ return memo('pumpkin',function(){ return mk(14,13,function(r){ r(1,4,12,8,'#F07A1A'); r(2,3,10,10,'#F07A1A'); r(4,3,1,10,'#C85A0A'); r(9,3,1,10,'#C85A0A'); r(2,4,2,6,'#FF9A3A'); r(6,0,2,4,'#3A7A2A'); r(7,0,3,1,'#3A7A2A'); }); }); },
  bunting:function(){ return memo('wbunt',function(){ return mk(16,9,function(r){ r(0,0,16,1,'#F4F0E0'); var c=['#E5484D','#FFC94A','#3FA7F0','#5CF08A']; for(var i=0;i<4;i++){ r(i*4,1,4,2,c[i]); r(i*4+1,3,2,2,c[i]); r(i*4+1,5,1,1,c[i]); } }); }); },
  /* keepsakes from friends */
  kkey:function(){ return memo('kkey',function(){ return mk(16,12,function(r){ r(0,0,16,12,'#6A4424'); r(1,1,14,10,'#2E3E5A'); r(3,4,4,4,'#FFC94A'); r(4,5,2,2,'#2E3E5A'); r(7,5,6,2,'#FFC94A'); r(10,7,1,2,'#FFC94A'); r(12,7,1,2,'#FFC94A'); }); }); },
  kbook:function(){ return memo('kbook',function(){ return mk(14,18,function(r){ r(5,9,4,7,'#6A4424'); r(2,15,10,3,'#5A3E22'); r(0,3,14,7,'#8A5A30'); r(1,2,12,6,'#F0E6D2'); r(6,2,2,6,'#C8B48A'); r(2,4,3,1,'#8A8E9A'); r(9,4,3,1,'#8A8E9A'); r(2,6,3,1,'#8A8E9A'); r(9,6,2,1,'#3A6EA8'); }); }); },
  kpot:function(){ return memo('kpot',function(){ return mk(14,16,function(r){ r(1,6,12,9,'#3A3E48'); r(2,5,10,1,'#5A5E68'); r(0,7,1,3,'#3A3E48'); r(13,7,1,3,'#3A3E48'); r(2,6,10,2,'#C8643A'); r(4,6,2,1,'#E8A050'); r(2,8,1,5,'#5A5E68'); r(5,1,1,3,'#C8CCD4'); r(8,0,1,4,'#C8CCD4'); r(3,15,2,1,'#2A2E3A'); r(9,15,2,1,'#2A2E3A'); }); }); },
  ksonar:function(){ return memo('ksonar',function(){ return mk(18,13,function(r){ r(0,0,18,13,'#3A3E48'); r(1,1,16,11,'#0A2A3A'); for(var i=0;i<7;i++) r(2+i*2,9-(i%3),2,2+(i%3),'#1E6A5A'); r(6,4,2,5,'#1E6A5A'); r(6,3,2,1,'#2A8A72'); r(9,6,7,1,'#E8F4E0'); r(10,5,5,1,'#E8F4E0'); r(15,6,1,1,'#FFC94A'); }); }); },
  kribbons:function(){ return memo('kribbons',function(){ return mk(18,13,function(r){ r(0,0,18,13,'#C8A064'); r(1,1,16,11,'#F0E6D2'); for(var i=0;i<9;i++){ var x=2+(i%5)*3+(i>4?1:0), y=i>4?7:2; r(x,y,2,2,'#C8302A'); r(x,y+2,1,2,'#8E1E1A'); r(x+1,y+2,1,2,'#C8302A'); } }); }); },
  ksub:function(){ return memo('ksub',function(){ return mk(16,16,function(r){ r(2,5,11,8,'#3A6EA8'); r(1,6,13,6,'#3A6EA8'); r(2,5,11,2,'#F4F0E0'); r(4,8,3,3,'#9FD3F2'); r(5,9,1,1,'#F4F4FA'); r(13,7,3,4,'#8A8E9A'); r(15,6,1,6,'#6A6E7A'); r(6,2,2,3,'#8A8E9A'); r(6,2,4,1,'#8A8E9A'); r(3,13,3,2,'#5A3E22'); r(9,13,3,2,'#5A3E22'); r(9,9,3,1,'#FFC94A'); }); }); },
  kwheel:function(){ return memo('kwheel',function(){ return mk(14,14,function(r){ r(3,1,8,12,'#8A5A30'); r(1,3,12,8,'#8A5A30'); r(4,3,6,8,'#C8B48A'); r(3,4,8,6,'#C8B48A'); r(6,0,2,14,'#6A4424'); r(0,6,14,2,'#6A4424'); r(2,2,2,2,'#6A4424'); r(10,2,2,2,'#6A4424'); r(2,10,2,2,'#6A4424'); r(10,10,2,2,'#6A4424'); r(5,5,4,4,'#FFC94A'); r(6,6,2,2,'#8A5A30'); }); }); },
  kchair3:function(){ return memo('kchair3',function(){ return mk(12,17,function(r){ r(1,1,9,7,'#A87444'); r(2,2,7,5,'#C89A66'); r(1,8,10,3,'#B08050'); r(1,10,10,1,'#8A5A30'); r(1,11,2,6,'#6A4424'); r(9,11,2,5,'#8A6A40'); r(5,11,2,4,'#5A3E22'); }); }); },
  khoney:function(){ return memo('khoney',function(){ return mk(12,16,function(r){ r(2,5,8,10,'#E8A020'); r(1,7,10,6,'#E8A020'); r(3,6,2,7,'#FFD060'); r(2,3,8,3,'#F4F0E0'); r(3,2,6,1,'#D8D0BC'); r(4,9,5,3,'#F4F0E0'); r(5,10,3,1,'#8A5A30'); r(2,15,8,1,'#B87A10'); }); }); },
  kgauge:function(){ return memo('kgauge',function(){ return mk(14,14,function(r){ r(3,0,8,14,'#B8862A'); r(0,3,14,8,'#B8862A'); r(1,1,12,12,'#B8862A'); r(2,2,10,10,'#F4F0E0'); r(3,3,8,8,'#F4F0E0'); r(6,3,1,2,'#1B1B24'); r(3,6,2,1,'#1B1B24'); r(10,6,1,1,'#1B1B24'); r(7,7,3,1,'#E5484D'); r(9,6,1,1,'#E5484D'); r(6,6,2,2,'#1B1B24'); r(1,1,12,1,'#E8B84A'); }); }); },
  kdiary:function(){ return memo('kdiary',function(){ return mk(14,18,function(r){ r(5,10,4,6,'#6A4424'); r(2,15,10,3,'#5A3E22'); r(0,3,14,8,'#3A4A2A'); r(1,2,12,7,'#4E6238'); r(1,2,2,7,'#2A361E'); r(4,4,7,1,'#E8D08A'); r(4,6,5,1,'#E8D08A'); r(11,2,1,7,'#F0E6D2'); r(8,9,1,3,'#B8302A'); }); }); },
  wlantern:function(){ return memo('wlantern',function(){ return mk(12,20,function(r){ r(4,0,4,1,'#8A8E9A'); r(3,1,1,3,'#8A8E9A'); r(8,1,1,3,'#8A8E9A'); r(2,4,8,2,'#3A3E48'); r(3,6,6,9,'#FFE7A0'); r(4,8,4,5,'#FFF8D8'); r(5,9,2,3,'#FF9A3A'); r(2,6,1,9,'#3A3E48'); r(9,6,1,9,'#3A3E48'); r(5,6,1,9,'rgba(58,62,72,.5)'); r(1,15,10,2,'#3A3E48'); r(2,17,8,3,'#5A5E68'); }); }); },
  fireplace:function(){ return memo('fire',function(){ return mk(32,30,function(r){ r(0,0,32,30,'#8A4A3A'); for(var y=0;y<30;y+=5){ r(0,y+4,32,1,'#6A3428'); for(var x=(y/5%2)*5;x<32;x+=10) r(x,y,1,4,'#6A3428'); } r(0,0,32,3,'#5A3E22'); r(7,12,18,18,'#1A1A22'); r(10,20,12,8,'#FF9A3A'); r(13,17,6,5,'#FFD86A'); r(15,15,2,3,'#FFF2B0'); r(9,27,14,3,'#5A3E22'); }); }); }
};

/* ---- people ----
   Three views of the same 12-pixel-wide person: front, back and side. The outfit colours are the same ones the
   fishing sprite uses, so anything a player wears in the game shows up in town. */
var HAT_F={
  beanie:[".....W......","....RRRR....","...RRRRRR...","...CCCCCC..."], cap:["............","....RRRR....","...RRRRRR...","..rrrrrrrr.."], straw:["............","....RRRR....","...RRRRRR...",".rrRRRRRRrr."],
  bucket:["............","....RRRR....","...RRRRRR...","..rrRRRRrr.."], trapper:["....RRRR....","...RRRRRR...","..RRRRRRRR..","..CCCCCCCC.."], captain:["............","....RRRR....","...RRYYRR...","..rCCCCCCr.."],
  crown:["............","...Y.YY.Y...","...YYYYYY...","...yJyyUy..."], champ:["............","....BBBB....","...BBYYBB...","..bbbbbbbb.."], devcrown:[".C...CC...C.",".CC.CCCC.CC.","..YYYYYYYY..","..YJYYYYJY.."],
  witch:[".....RR.....","....RRRR....","...YYYYYY...",".rrrRRRRrrr."], pumpkin:[".....g......","...RRRRRR...","..RkRRRRkR..","..RRkkkkRR.."],
  short:["............","............","....HHHH....","...HHHHHH..."], long:["............","............","....HHHH....","..HHHHHHHH.."], bun:["............",".....HH.....","....HHHH....","...HHHHHH..."], bald:["............","............","............","....SSSS...."],
  chef:["...WWWWWW...","...WWWWWW...","....WWWW....","...WWWWWW..."], hood:["............","....OOOO....","...OOOOOO...","..OOOOOOOO.."],
  goggles:["............","....RRRR....","...RRRRRR...","...CYCCYC..."],
  santa:["........RW..","....RRRRR...","...RRRRRR...","..WWWWWWWW.."], elf:[".....Y......",".....RR.....","....RRRR....","...rrrrrr..."], antlers:["..R.R..R.R..","..RRR..RRR..","...R....R...","...rrrrrr..."]
};
var HAT_S={ short:["............","............","...HHHHH....","..HHHHHH...."], long:["............","............","...HHHHH....","..HHHHHH...."], bun:["............",".HH.........","..HHHHH.....","..HHHHHH...."], bald:["............","............","............","....SSSS...."],
  chef:["...WWWWWW...","...WWWWWW...","....WWWW....","...WWWWWW..."], hood:["............","...OOOOO....","..OOOOOOO...","..OOOOOOO..."] };
var HEAD={ f:["...SSSSSS...","...SESSES...","...SSSSSS..."], b:["...HHHHHH...","...HHHHHH...","...SSSSSS..."], s:["...SSSSSE...","...SSSSSS...","....SSSS...."] };
var TORSO={ f:["..OOOOOOOO..",".OoOOOOOOoO.",".SoOOOOOOoS.","...oOOOOo..."], b:["..OOOOOOOO..",".OoOOOOOOoO.",".SoOOOOOOoS.","...oOOOOo..."], s:["...OOOOOO...","...OOoOOO...","...OOSOOO...","...oOOOOo..."] };
var LEGS={ f:[["...PPPPPP...","...PP..PP...","...PP..PP...","...KK..KK..."],["...PPPPPP...","...PP..PP...","...PP..KK...","...KK......."],["...PPPPPP...","...PP..PP...","...KK..PP...",".......KK..."]],
           s:[["....PPPP....","....PPPP....","....PPPP....","....KKKKK..."],["....PPPP....","...PP.PP....","..PP...PP...","..KK...KKK.."],["....PPPP....","....PPPP....","....PPP.....","....KKKK...."]] };
function setCh(s,i,c){ return s.slice(0,i)+c+s.slice(i+1); }
var chars={};
/* look: {hat:style, c:{S,s,O,o,P,p,K,k,H, plus hat colours}}. dir: 0 down, 1 left, 2 right, 3 up. frame: 0..3 */
T.person=function(look,dir,frame){
  var key=look.key+'|'+dir+'|'+frame; if(chars[key]) return chars[key];
  var view=dir===0?'f':dir===3?'b':'s', st=look.hat||'short', hat=(view==='s'?(HAT_S[st]||A.HAT_ROWS[st]):HAT_F[st])||HAT_F.short;
  var head=HEAD[view].slice(), leg=(view==='s'?LEGS.s:LEGS.f)[[0,1,0,2][frame%4]], torso=TORSO[view];
  if(view==='b'&&HAT_F[st]&&'short long bun bald chef hood'.indexOf(st)<0){ head[0]="...HHHHHH..."; }      // a little hair under a hat, seen from behind
  if(st==='bald'&&view==='b'){ head[0]="...SSSSSS..."; head[1]="...SSSSSS..."; }
  if(st==='long'){ if(view==='f'){ head[0]=setCh(setCh(head[0],2,'H'),9,'H'); head[1]=setCh(setCh(head[1],2,'H'),9,'H'); head[2]=setCh(setCh(head[2],2,'H'),9,'H'); } else if(view==='b'){ head[2]="..HHHHHHHH.."; } else { head[0]=setCh(head[0],3,'H'); head[1]=setCh(setCh(head[1],3,'H'),2,'H'); head[2]=setCh(head[2],3,'H'); } }
  if(st==='trapper'&&view!=='s'){ head[0]=setCh(setCh(head[0],2,'C'),9,'C'); head[1]=setCh(setCh(head[1],2,'C'),9,'C'); }
  if(st==='hood'){ if(view==='b'){ head[0]="..OOOOOOOO.."; head[1]="..OOOOOOOO.."; head[2]="...OOOOOO..."; } else if(view==='f'){ head[0]=setCh(setCh(head[0],2,'O'),9,'O'); head[1]=setCh(setCh(head[1],2,'O'),9,'O'); } }
  if(view==='s'&&look.c.H&&(st==='short'||st==='long'||st==='bun')) head[0]=setCh(head[0],3,'H');
  var rows=hat.concat(head,torso,leg);
  var m={E:'#1B1B24',H:'#4A3020',W:'#F4F4F4'}; Object.assign(m,look.c);
  var c=A.spriteCanvas(rows,m);
  if(dir===1){ var f=document.createElement('canvas'); f.width=c.width; f.height=c.height; var x=f.getContext('2d'); x.translate(c.width,0); x.scale(-1,1); x.drawImage(c,0,0); c=f; }
  return (chars[key]=c);
};
/* the look of a player, from the outfit they wear in the game */
T.lookOf=function(of){ var D=root.OC, c={}, hat=D.ITEM_BY_ID[of.hat]||D.ITEM_BY_ID[D.DEFAULT_OUTFIT.hat];
  ['skin','coat','pants','boots','hat'].forEach(function(s){ var it=D.ITEM_BY_ID[of[s]]||D.ITEM_BY_ID[D.DEFAULT_OUTFIT[s]]; Object.assign(c,it.c); });
  return {key:'p'+[of.hat,of.coat,of.pants,of.boots,of.skin].join(','),hat:hat.hat,c:c}; };
/* a big face for the talk box */
T.portrait=function(look){ var c=T.person(look,0,0), p=document.createElement('canvas'); p.width=12; p.height=11; p.className='px'; p.getContext('2d').drawImage(c,0,0); return p; };
})(typeof window!=='undefined'?window:this);
