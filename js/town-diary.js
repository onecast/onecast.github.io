/* One Cast: your grandfather's diary. Walt Calloway kept one for sixty-seven years, and its pages are tucked all over
   Harlow. One page turns up every day, in order; a clue says where to look. If the place is somewhere you cannot get to
   yet, the page washes up in a bottle on the beach below your cabin instead. The server keeps count (D.TOWN.diary). */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, N=root.NET, TS=16;
function G(){ return root.G; }
function $(id){ return document.getElementById(id); }
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
function st(){ return TW.state(); }

/* at: [map, tile x, tile y]. needs: the project that opens the way there. clue: where to look. */
var PAGES=[
 {at:['harlow',13,28],clue:'Start where your letters come.',date:'June 1958',text:['Dad says a man should write down what he catches, or he will start lying about it.','So. One bluegill, off the town pier. Mr. Marlow at the bait shop wrote it in his book and gave me a hook for free.','I am going to catch every fish there is.']},
 {at:['harlow',31,19],clue:'At the feet of the leaping fish.',date:'May 1959',text:['Ringing Day. They let me pull the rope this year. Seven times, and then everybody goes quiet and you wait.','I am not supposed to write down what happens next. Mayor Finch says some things are just for Harlow.','I will say this. It likes the heel of the loaf best.']},
 {at:['harlow',41,31],clue:'Where the boats tie up. Mind the third plank.',date:'August 1959',text:['Pulled Silas Reed out of the harbor today. He went off the dock like a dropped anchor.','Ruined my Sunday suit. Got a hiding for the suit, and Silas got a slice of pie for nearly drowning. There is no justice.','He still can\'t swim. I told him I am not doing it twice.']},
 {at:['townhall',3,4],clue:'Among the town\'s records.',date:'March 1961',text:['Men from the county in the square, with maps. They say a dam. They say the whole valley: the church, the school, Main Street.','Mr. Marlow says they have been saying it for twenty years and it never comes.','Nobody at supper said anything at all.']},
 {at:['harlow',35,14],clue:'Where the town pins up its news.',date:'May 1962',text:['No Ringing Day this year. The county has the valley roped off, and men with clipboards at the church.','Everybody stayed home.','I didn\'t.']},
 {at:['baitshop',8,7],clue:'Where the worms are sold.',date:'October 1962',text:['Moving day for the last of us. The Vegas, the Larks, us. Eleven families said they would not go, and ten of them went.','I bought some things at Marlow\'s with everything I had saved. He asked what a boy wanted with all that.','I am not writing down what for.']},
 {at:['harlow',32,33],clue:'Halfway down the pier, where it is quiet.',date:'October 1962, the next morning',text:['Walked up the hill at dawn, wet through. Mother didn\'t ask.','The water is over the school roof now. It is very quiet.','I can still hear it, if I stand at the end of the new pier and hold still. I don\'t think anyone else can.']},
 {at:['harlow',39,9],clue:'On the road north, as it starts to climb.',date:'April 1967',text:['Engineer Calder came down from the dam. Stood on the porch with his hat in his hands and said he was sorry about the valley.','I said I knew a way he could be useful.','He didn\'t laugh. He said: which gate, and for how long?']},
 {at:['harlow',57,30],clue:'On the sand, where the lighthouse looks down.',date:'July 1974',text:['Caught a walleye off the point that went nine pounds. Let her go.','The fishing in this lake gets better every year, and the man from the university can\'t say why.','I could tell him. He wouldn\'t write it down.']},
 {at:['diner',7,7],needs:'diner',clue:'Where the stew is.',date:'November 1979',text:['Elena Vega brought stew up to the cabin. She says the secret is something that only grows where the old river still comes out.','I said that makes two of us with a secret about the old river.','She laughed for about a minute. Then she made me eat a second bowl.']},
 {at:['woods',16,18],needs:'trail',clue:'By a bench near a garden gate, where you can\'t see the lake.',date:'September 1983',text:['Sat on the bench by Birdie\'s gate again. She doesn\'t ask why I come.','I come because from her woods you can\'t see the lake at all.','Some Sundays a man wants a rest from keeping an eye on things.']},
 {at:['harlow',28,16],clue:'Under a bench in the square.',date:'June 1986',text:['Opal Finch is mayor now, same as her father. The first thing she did was mend the fountain herself, in her good shoes.','She has his stubbornness and twice his sense.','She asked me what happened to the pages from \'62. I said, ask your father. She said she had.']},
 {at:['harlow',48,26],clue:'Outside the lodge with the red roof.',date:'May 1988',text:['June Avery has started at the bait shop. She sews a yellow stitch in every cap so Gus can\'t lose them.','Gus has lost four already.','He is going to marry her, and he is the only person in Harlow who doesn\'t know it yet.']},
 {at:['workshop',8,7],needs:'shop',clue:'Where things get built.',date:'February 1991',text:['The chain will not last forever. I went down as far as I dared with a lamp, and it is thinner than it was.','Drew up a boat tonight. Showed young Hank Brandt.','He asked what she was for, and I couldn\'t make my mouth say it.']},
 {at:['harlow',19,24],clue:'By the well.',date:'March 1991',text:['Told Hank to forget the boat.','It isn\'t a job for one man. It was a job for one boy, once, because there was nobody else. That\'s different.','If it is ever done again, it should be the whole town or nobody.']},
 {at:['harlow',14,27],clue:'On your own doorstep.',date:'August 1993',text:['Built the new cabin down by the water. Hank offered to help and I said no.','It leans. I like that it leans.','From the porch I can see the place where the steeple comes up on a still morning.']},
 {at:['dam',3,9],needs:'road',clue:'By a bench that faces the water and keeps count.',date:'October 1997',text:['Cut another notch in the bench at the dam. Thirty-six.','Calder\'s girl has the keys now. She does the thing every October and doesn\'t know why, and has never once asked.','I like her.']},
 {at:['museum',6,6],needs:'museum',clue:'Where old things are kept under glass.',date:'January 2001',text:['Fewer people every year. The school has closed. The diner will be next.','I am not worried about the lake. I am worried about the town.','A bell wants somebody to hear it.']},
 {at:['harlow',4,18],clue:'At the west end of Main Street.',date:'June 2004',text:['Taught a boy named Rex to cast off the pier. He is loud and he is hopeless and he comes back every single morning.','That is most of fishing. He doesn\'t know that yet.','He thinks it\'s the casting.']},
 {at:['woods',37,8],needs:'trail',clue:'At the foot of a carved stone.',date:'October 2019',text:['The big oak came down across the dam road in the storm.','Fifty-seven notches, and I can\'t get up there for the fifty-eighth.','Ines will do the thing in October whether I cut a notch for it or not. I know she will. I\'d still rather have cut it.']},
 {at:['dam',18,11],needs:'road',clue:'Where the lake is measured.',date:'July 2022',text:['A scientist has come for the summer. Dr. Okafor. She counts everything.','She\'ll work it out. I hope she is kind about it when she does.','I think she will be. She apologised to a perch this morning.']},
 {at:['woods',21,6],needs:'trail',clue:'Where cold water comes up in the woods.',date:'March 2024',text:['Old Vega bought the diner building the week it shut. Says he\'ll have his name over the door by spring.','First good news in ten years.','I ate there in my head all winter.']},
 {at:['dam',11,18],needs:'road',clue:'Where the mint grows.',date:'May 2024',text:['The Park girl asked if I had a blender I wasn\'t using. I gave her the outboard off the old skiff instead.','Her mother is going to have words with me.','That child is going to get to the bottom of this lake before any of us. I\'d put money on it.']},
 {at:['harlow',34,29],clue:'On the beach, beside the pier.',date:'The last page',text:['I can\'t get down to the pier every day now. So I have put things where they will keep.','Silas has the rowboat and the log. Opal has the missing pages. Gus has the order slip, though he has forgotten it. Hank has the drawing. Calder\'s girl has the gate. Birdie remembers the rest.','Nobody has all of it. That is on purpose.','Somebody will have to go round and make friends with every last one of them.','I hope they like fish.']}
];
var FALL=['harlow',10,29];
TW.DIARY=PAGES;
function total(){ return Math.min(PAGES.length,D.TOWN.diary.pages); }
function found(){ return Math.min(total(),(st().diary||{}).n||0); }
function foundToday(){ var d=st().diary; return !!(d&&d.d===G().s.townDay); }
function locked(i){ var p=PAGES[i]; return !!(p&&p.needs&&!TW.fixed(p.needs)); }
/* is there a page to pick up right now? */
function waiting(){ return found()<total()&&!foundToday(); }
TW.pageWaiting=waiting;
TW.pagePlace=function(){ var i=found(); return waiting()?(locked(i)?FALL:PAGES[i].at):null; };

/* every map gets the pages that are hidden on it; only today's one can be seen */
var ob=TW.build;
TW.build=function(id){ var m=ob(id); if(!m) return m;
  PAGES.forEach(function(p,i){ if(p.at[0]===id) m.act(p.at[1],p.at[2],1,1,'PICK UP THE PAGE',function(){ pick(); },{page:1,hidden:function(){ return !(waiting()&&found()===i&&!locked(i)); }}); });
  if(id===FALL[0]) m.act(FALL[1],FALL[2],1,1,'PICK UP THE BOTTLE',function(){ pick(); },{page:1,hidden:function(){ return !(waiting()&&locked(found())); }});
  return m; };
/* a little twinkle where the page is lying */
var od=TW.drawOver;
TW.drawOver=function(cx,m){ if(od) od(cx,m); for(var i=0;i<m.acts.length;i++){ var a=m.acts[i]; if(!a.page||a.hidden()) continue;
    var x=a.x*TS+8, y=a.y*TS+9, k=(Math.sin(TW.t*5)+1)/2, r=2+Math.round(k*2);
    cx.fillStyle='#F4ECD8'; cx.fillRect(x-3,y-1,6,5); cx.fillStyle='#C8B48A'; cx.fillRect(x-2,y,4,1); cx.fillRect(x-2,y+2,3,1);
    cx.fillStyle='rgba(255,231,160,'+(0.55+0.45*k).toFixed(2)+')'; cx.fillRect(x-r,y-6,r*2+1,1); cx.fillRect(x,y-6-r,1,r*2+1); cx.fillStyle='#FFFFFF'; cx.fillRect(x,y-6,1,1); } };

var busy=false;
function pick(){ var g=G(); if(busy) return; busy=true;
  N.me('town_page').then(function(r){ busy=false; g.s.town=r.town; if(r.coins!=null) g.s.coins=r.coins; TW.hud(); if(root.NATIVE) root.NATIVE.buzz('tap');
    TW.panel('WALT\'S DIARY',function(body){ page(body,r.n-1,true); });
    if(r.done){ var rw=r.reward||{}, fu=rw.furn&&D.TOWN.cabin.furni[rw.furn]; g.toast('That is the whole diary. You got: '+[fu&&fu.name,rw.coins&&D.money(rw.coins)].filter(Boolean).join(', ')+'.',6000,'good'); }
    else g.toast('Page '+r.n+' of '+total()+'. Another will turn up tomorrow.',3200,'good'); })
  .catch(function(e){ busy=false; g.fail(e); }); }
function page(body,i,fresh){ var p=PAGES[i]; body.innerHTML='';
  var pg=el('div','letter'); pg.appendChild(el('div','letter-h',esc(p.date)+' · page '+(i+1)+' of '+total())); p.text.forEach(function(t){ pg.appendChild(el('p',null,esc(t))); }); body.appendChild(pg);
  var row=el('div','reset-row'); row.appendChild(btn('pbtn',fresh?'ALL THE PAGES':'BACK',function(){ list(body); })); body.appendChild(row); }
function list(body){ var n=found(), i=n; body.innerHTML='';
  body.appendChild(el('div','derby-me','Your grandfather kept a diary for sixty-seven years. You have <b>'+n+'</b> of <b>'+total()+'</b> pages. One turns up somewhere in Harlow every day.'));
  body.appendChild(el('div','derby-box',n>=total()?'You have the whole diary.':foundToday()?'You found today\'s page. Another will turn up <b>tomorrow</b>.'
    :'<b style="color:var(--gold)">TODAY\'S PAGE:</b> '+esc(locked(i)?'You can\'t get to where it was hidden yet. But something has washed up on the beach below your cabin.':PAGES[i].clue)));
  if(!n) return;
  var ul=el('ul','rows'); for(var k=n-1;k>=0;k--){ (function(k){ var p=PAGES[k], li=el('li','row'); li.appendChild(el('div','ic','<span class="env"></span>'));
    li.appendChild(el('div',null,'<div class="nm">'+esc(p.date)+'</div><div class="sub">'+esc(p.text[0].length>64?p.text[0].slice(0,62)+'...':p.text[0])+'</div>')); li.appendChild(btn('pbtn','READ',function(){ page(body,k,false); })); ul.appendChild(li); })(k); }
  body.appendChild(ul); }
TW.diary=function(){ TW.panel('WALT\'S DIARY',function(body){ list(body); }); };

/* the DIARY button at the side: gold when there is a page to find today */
function boot(){ var side=$('townSide'); if(!side||$('townDiary')) return; var b=btn('pbtn','DIARY',function(){ TW.diary(); }); b.id='townDiary'; side.appendChild(b);
  var oh=TW.hud; TW.hud=function(){ oh.apply(TW,arguments); var g=G(); if(g&&g.s) b.classList.toggle('gold',waiting()); }; }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})(typeof window!=='undefined'?window:this);
