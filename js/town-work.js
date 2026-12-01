/* One Cast: rebuilding Harlow. Boarded-up buildings and other town projects (bring fish and coins), the notice board with
   its daily jobs, and the museum's collection of every fish in the world. Rules and prices are in D.TOWN; the server does the sums. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, A=root.ART, N=root.NET, UI=root.UI;
function G(){ return root.G; }
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
function st(){ return TW.state(); }
function apply(r){ var g=G(); if(r.town) g.s.town=r.town; if(r.coins!=null) g.s.coins=r.coins; if(r.items) g.s.items=r.items; TW.hud(); }
function bucket(){ return G().s.fish.filter(function(f){ return !f.legend&&!f.released; }); }
function first(id){ var n=TW.NPC[id].name.split(' '); return n.length>2?n[1]:n[0]; }

/* building work: once everything is handed over, a project takes real days. TW.wip(id) = when it will be ready (ms), or 0 */
TW.wip=function(id){ var w=(st().wip||{})[id]; return w?Date.parse(w):0; };
TW.wipReady=function(id){ var w=TW.wip(id); return !!w&&N.now()>=w; };
function span(ms){ var m=Math.max(1,Math.ceil(ms/60000)), d=Math.floor(m/1440), h=Math.floor(m%1440/60); return d?d+' day'+(d>1?'s':'')+(h?' '+h+'h':''):h?h+'h '+(m%60)+'m':m+' min'; }
TW.span=span;
/* what to call the thing you walk up to, while it is a ruin, being built, or ready */
TW.ruinLabel=function(id,label){ return function(){ return TW.wipReady(id)?'IT IS FINISHED! TAKE A LOOK':TW.wip(id)?'LOOK AT THE BUILDING WORK':label; }; };
/* which buildings start boarded up */
TW.RUINS={diner:1,museum:1,shop:1};
TW.fixed=function(id){ return (st().done||[]).indexOf(id)>=0; };

/* the story of each project: what the board says, and the scene when it is finished */
TW.PROJ={
  diner:{start:'You did it. That\'s everything! Now I scrub. Two years of dust, hon.',busy:'Don\'t come in! The floor is wet and so is the ceiling. Long story.',blurb:'The diner has been shut for two years. Rosa needs a kitchen\'s worth of fresh fish for opening day, and money to turn the gas and the lights back on.',
    done:[['rosa','You did it. You actually did it.'],[null,'She unlocks the door. Inside, every stool is still wrapped in plastic. She pulls one free and pats the seat.'],['rosa','That one\'s yours. By the window. Forever.'],['rosa','Now get out of my kitchen! I got two years of cooking to catch up on.']]},
  museum:{start:'That\'s all eight. Oh, this is really happening. I need to fill the tanks and let the water settle.',busy:'The pumps are in. The glass is in. One tank leaked on my notes. It\'s fine. I\'m fine.',blurb:'The Harlow Museum closed when the roof started to leak. Dr. Okafor wants to reopen it with a tank for every fish in the lake. To start she needs one each of eight local fish, and money for glass.',
    done:[['mae','Lights. We have LIGHTS. And the pumps are running!'],[null,'Eight tanks glow along the wall, each with one fish turning slowly in the green water.'],['mae','Eight down. About a hundred and fifty to go.'],['mae','Bring me one of every fish you ever catch. Anywhere in the world. I\'ll pay double what the market does.'],['mae','We\'re going to have the best fish collection on Earth, in a town nobody\'s heard of. I love that.']]},
  shop:{start:'That\'ll do it. Lumber\'s coming tomorrow. Roof first, then the bench.',busy:'Mind the ladder. Rafters are up. Shingles next.',blurb:'The workshop roof came in three winters ago. Hank needs lumber money, and plenty of fish to feed the crew helping him raise it.',
    done:[['hank','Hear that?'],[null,'From inside the workshop comes the long, clean rip of a saw.'],['hank','Three years since I heard that. Roof\'s tight, bench is level, tools are sharp.'],['hank','Anything you want built, you come to me. And tell Opal the bandstand\'s next. After the pier. And the lighthouse stairs.'],['hank','...I\'m going to need a longer list.']]},
  light:{start:'That\'s the lot. The parts come up from the coast by truck. Hank and I will carry them out at low water.',busy:'She\'s wired. Hank is up there now cursing the stairs.',blurb:'The lighthouse has been dark since the last keeper left. Captain Silas wants it lit again. The lamp needs parts from the coast, and the crew bringing them likes to be paid in saltwater fish.',
    done:[['silas','Stand here. Look up. Wait for it.'],[null,'High on the point, the lamp catches. A long gold beam swings out over the water, slow as breathing.'],['silas','There she is.'],['silas','Forty years I\'ve watched that tower sit dark. A harbor with no light is just a place boats happen to be.'],['silas','You\'ve earned the keeper\'s cap. The last keeper would want you to have it.']]},
  road:{start:'Right. Big saw, six strong backs, a lot of sandwiches. Stand well clear.',busy:'She\'s a big tree. We\'re down to the trunk.',blurb:'A fallen oak has blocked the road to the old dam since 2019. With the workshop\'s big saw and a few strong backs, Hank can clear it.',
    done:[['hank','Timber!'],[null,'The last section of the old oak rolls into the ditch. Beyond it the road climbs into the hills, green and silent.'],['hank','Nobody\'s been up to the dam in years. No reason to.'],['hank','Funny thing. There were fresh boot prints on the far side of that log. Going up.'],['hank','Somebody\'s been walking the dam road. And they didn\'t come through town.']]},
  fest:{start:'Oh, wonderful! I have eleven years of planning in a shoebox. Let me find the shoebox.',busy:'Do you know how many permits a parade needs? None. I checked. I\'m the one who\'d issue them.',blurb:'Harlow Days was the biggest weekend of the year: a fish fry, a parade and a derby. Mayor Finch still has the bunting. She needs fish for the fry, and money for everything else.',
    done:[['opal','Eleven years. ELEVEN YEARS I have kept this bunting in my attic!'],[null,'She is already halfway up a ladder. Red and white flags snap out across the square.'],['opal','Harlow Days is back. Four festivals a year, one for every season.'],['opal','And you, my dear, are getting the first official jacket. Don\'t argue with the mayor.']]},
  trail:{start:'Splendid! I\'ve rounded up volunteers. Well. I\'ve rounded up Hank, and Rex is coming to watch.',busy:'The brambles are fighting back, dear. But we\'re winning.',blurb:'The old trail into Whisper Woods has grown over. Birdie Lark lives out there on her own, and nobody has seen her in town for years. Mayor Finch wants it cleared: money for tools, and fish to feed the volunteers.',
    done:[['opal','Hold the ribbon, dear. No, higher. I only get to cut one of these every eleven years.'],[null,'The brambles are gone. A dirt trail runs west under the trees, dappled and quiet.'],['opal','Birdie Lark lives at the end of it. She knew your grandfather. She knew everybody\'s grandfather.'],['opal','Take her a trout. And mind the bees.']]},
  boat:{start:'That\'s the timber paid for and the crew fed. I start the keel tonight. I won\'t rush her. Walt waited thirty years, he can wait five more days.',busy:'Ribs are in. Planking\'s half done. Don\'t touch anything. Don\'t even look at it too hard.',blurb:'Your grandfather drew this boat in 1991 and never built her: wide and flat, with a two-ton winch and a padded cradle in the stern. Hank has the plans and the workshop. She needs seasoned timber, a great deal of money, and a crew fed on good fish.',
    done:[['hank','Stand back. Mind the rollers.'],[null,'The workshop doors swing wide, and the whole town comes out to watch her go down to the harbor on logs, an inch at a time.'],['hank','Thirty years late. Exactly to the drawing. I didn\'t change a line.'],['silas','She needs a name before she touches the water. It\'s bad luck otherwise.'],['you','PROMISE.'],[null,'Silas nods slowly. Gus paints it on the bow himself, and the letters are almost straight.'],['hank','She\'s at the harbor dock when you want her. But not alone. Walt was clear about that.']]}
};

/* ---------- one project ---------- */
function prog(id){ var pr=D.TOWN.projects[id], b=(st().b||{})[id]||{}, need=0, have=0; Object.keys(pr.fish).forEach(function(k){ need+=pr.fish[k]; have+=Math.min(pr.fish[k],b[k]||0); }); need+=1; have+=Math.min(1,(b.$||0)/pr.coins); return have/need; }
function locked(id){ return (D.TOWN.projects[id].needs||[]).filter(function(d){ return !TW.fixed(d); }); }
/* friends a project needs first: the ones who do not know you well enough yet */
function strangers(id){ var hs=D.TOWN.projects[id].hearts||{}; return Object.keys(hs).filter(function(k){ return TW.hearts(k)<hs[k]; }); }
/* some projects are not on the board until you have heard about them */
function known(id){ return id!=='boat'||TW.fixed('boat')||((TW.friend('hank')||{}).e||[]).indexOf(6)>=0; }
TW.ruin=function(id){ var pr=D.TOWN.projects[id]; if(!pr) return; if(TW.fixed(id)){ return TW.say(null,'That is all finished.'); }
  if(TW.wip(id)){ if(!TW.wipReady(id)) return TW.say(TW.keeper(pr.who),[TW.PROJ[id].busy||'We\'re hard at it.','It will be ready in '+span(TW.wip(id)-N.now())+'. Come back then.']);
    return N.me('town_finish',{p_project:id}).then(function(r){ apply(r); finished(id,r); }).catch(G().fail); }
  TW.panel(pr.name.toUpperCase(),function(body){ render(body,id); }); };
function render(body,id){ var g=G(), pr=D.TOWN.projects[id], b=(st().b||{})[id]||{}, lk=locked(id), sg=strangers(id), have=bucket(), give=[];
  body.innerHTML='';
  var head=el('div','proj-head'), face=el('div','ic face'); face.appendChild(T.portrait(TW.NPC[pr.who].look)); head.appendChild(face); head.appendChild(el('div',null,'<div class="sub" style="color:var(--ice)">'+esc(TW.PROJ[id].blurb)+'</div>')); body.appendChild(head);
  if(lk.length){ body.appendChild(el('div','derby-box','<b style="color:var(--gold)">NOT YET.</b> First: '+lk.map(function(d){ return esc(D.TOWN.projects[d].name); }).join(', ')+'.')); }
  if(sg.length){ body.appendChild(el('div','derby-box','<b style="color:var(--gold)">NOT YET.</b> This needs friends: '+sg.map(function(k){ return esc(first(k))+' at '+pr.hearts[k]+' hearts'; }).join(', ')+'.')); lk=lk.concat(sg); }
  var ul=el('ul','rows proj-list');
  Object.keys(pr.fish).forEach(function(k){ var sp=D.SP_BY_ID[k], got=b[k]||0, need=pr.fish[k], mine=have.filter(function(f){ return f.sp===k&&!f.variant; }).sort(function(a,c){ return a.lb-c.lb; }), can=Math.min(need-got,mine.length);
    mine.slice(0,can).forEach(function(f){ give.push(f.id); });
    var li=el('li','row'+(got>=need?' dim':'')), pic=el('div','ic'); pic.appendChild(A.fishImg(k,Math.min(30,A.sceneLen(sp.max)+8),false,2,null,null,sp.name)); li.appendChild(pic);
    li.appendChild(el('div',null,'<div class="nm">'+esc(sp.name)+'</div><div class="club-bar"><span style="width:'+Math.round(100*got/need)+'%"></span></div><div class="sub">'+got+' of '+need+(got>=need?' · <b style="color:var(--sonar)">DONE</b>':' · you have '+mine.length+' in your bucket')+'</div>'));
    ul.appendChild(li); });
  var paid=b.$||0, li2=el('li','row'+(paid>=pr.coins?' dim':'')); li2.appendChild(el('div','ic','<span class="coin"></span>'));
  li2.appendChild(el('div',null,'<div class="nm">Coins</div><div class="club-bar"><span style="width:'+Math.round(100*paid/pr.coins)+'%"></span></div><div class="sub">'+D.money(paid)+' of '+D.money(pr.coins)+(paid>=pr.coins?' · <b style="color:var(--sonar)">DONE</b>':' · you have '+D.money(g.s.coins))+'</div>'));
  ul.appendChild(li2); body.appendChild(ul);
  var row=el('div','reset-row'), left=pr.coins-paid, send=function(fish,coins){ N.me('town_give',{p_project:id,p_fish:fish,p_coins:coins}).then(function(r){ apply(r); g.s.fish=g.s.fish.filter(function(f){ return fish.indexOf(f.id)<0||false; }); return g.refresh(true).then(function(){ if(r.done) finished(id,r); else if(r.ready) started(id,r); else { g.toast(r.used||r.paid?'Handed over'+(r.used?' '+r.used+' fish':'')+(r.used&&r.paid?' and':'')+(r.paid?' '+D.money(r.paid):'')+'.':'Nothing to hand over.',2600,'good'); render(body,id); } }); }).catch(g.fail); };
  var fb=btn('pbtn gold','GIVE '+give.length+' FISH',function(){ send(give,0); }); fb.disabled=!give.length||!!lk.length; row.appendChild(fb);
  var cb=btn('pbtn gold','GIVE '+D.money(Math.min(left,g.s.coins)),function(){ send([],Math.min(left,g.s.coins)); }); cb.disabled=left<=0||g.s.coins<=0||!!lk.length; row.appendChild(cb);
  body.appendChild(row);
  var rw=pr.reward||{}, it=rw.item&&D.ITEM_BY_ID[rw.item]; body.appendChild(el('p','note','When it is finished: '+(it?'you get the '+esc(it.name)+'. ':rw.coins?D.money(rw.coins)+' thank-you. ':'')+esc(PERK[id]||'')));
}
var PERK={trail:'The trail to Whisper Woods opens: berries, mushrooms and herbs to pick, and someone new to meet.',boat:'The boat waits at the harbor dock. When everyone is ready, she can go out.',diner:'The diner opens, and Rosa moves her cooking indoors.',museum:'The museum opens and starts buying one of every fish for twice its price.',shop:'The workshop opens. Hank can then take on the lighthouse and the dam road.',light:'The lighthouse shines over the harbor every night.',road:'The road to the old dam opens.',fest:'Harlow holds a festival every season again.'};
/* everything is handed over: the work begins */
function started(id,r){ var g=G(), pr=D.TOWN.projects[id]; TW.closePanel(); TW.rebuild();
  TW.say(TW.keeper(pr.who),[TW.PROJ[id].start||'That\'s everything we need. Thank you.','Give us '+span(pr.days*86400000)+'. Come back and see.']).then(function(){ g.toast(pr.name+': the work has started. Ready in '+span(pr.days*86400000)+'.',4200,'good'); if(root.NATIVE) root.NATIVE.buzz('big'); }); }
function finished(id,r){ var g=G(); TW.closePanel(); var pr=D.TOWN.projects[id];
  TW.fade=0; TW.busy=true; TW.fadeDir=1; TW.afterFade=function(){ TW.rebuild(); TW.fadeDir=-1; TW.busy=false;
    setTimeout(function(){ TW.scene(TW.PROJ[id].done).then(function(){ var rw=r.reward||{}, it=rw.item&&D.ITEM_BY_ID[rw.item]; g.toast(pr.name+': DONE!'+(it?' You got the '+it.name+'.':rw.coins?' You got '+D.money(rw.coins)+'.':''),4200,'good'); if(root.NATIVE) root.NATIVE.buzz('big'); }); },450); }; }

/* ---------- the notice board ---------- */
var tab='jobs', jobs=null;
TW.board=function(){ TW.panel('NOTICE BOARD',function(body){ board(body); }); };
function board(body){ var g=G(); body.innerHTML='';
  var tabs=el('div','tabs'); [['jobs','JOBS TODAY'],['proj','TOWN PROJECTS'],['fest','FESTIVALS'],['news','NEWS']].forEach(function(t){ var b=btn(null,t[1],function(){ if(t[0]==='news'){ TW.closePanel(); UI.open('newsOv'); return; } tab=t[0]; board(body); }); b.setAttribute('aria-pressed',String(tab===t[0])); tabs.appendChild(b); }); body.appendChild(tabs);
  if(tab==='fest'){ TW.festTab(body); return; }
  if(tab==='proj'){ var ul=el('ul','rows');
    Object.keys(D.TOWN.projects).filter(known).forEach(function(id){ var pr=D.TOWN.projects[id], done=TW.fixed(id), wip=TW.wip(id), rdy=TW.wipReady(id), lk=locked(id).map(function(d){ return D.TOWN.projects[d].name; }).concat(strangers(id).map(function(k){ return first(k)+' at '+pr.hearts[k]+' hearts'; })), pc=Math.round(prog(id)*100), li=el('li','row'+(done?' dim':'')), face=el('div','ic face'); face.appendChild(T.portrait(TW.NPC[pr.who].look)); li.appendChild(face);
      li.appendChild(el('div',null,'<div class="nm">'+esc(pr.name)+'</div>'+(done?'<div class="sub"><b style="color:var(--sonar)">FINISHED</b></div>':rdy?'<div class="sub"><b style="color:var(--gold)">THE WORK IS DONE.</b> Go and see it!</div>':wip?'<div class="sub">Being built. Ready in <b>'+span(wip-N.now())+'</b>.</div>':lk.length?'<div class="sub">Needs first: '+lk.map(esc).join(', ')+'</div>':'<div class="club-bar"><span style="width:'+pc+'%"></span></div><div class="sub">'+pc+'% · asked for by '+esc(first(pr.who))+'</div>')));
      var b=btn('pbtn'+(done||lk.length||(wip&&!rdy)?'':' gold'),done?'DONE':rdy?'OPEN IT':'LOOK',function(){ if(TW.wip(id)) TW.closePanel(); TW.ruin(id); }); b.disabled=done; li.appendChild(b); ul.appendChild(li); });
    body.appendChild(el('p','note','Harlow has seen better days. Bring fish and coins to put it back together, one building at a time.')); body.appendChild(ul); return; }
  body.appendChild(el('p','note','Three small jobs a day. Each one pays well and makes you a better friend of whoever asked. New jobs every morning (Harlow time).'));
  var box=el('ul','rows'); box.appendChild(el('li','empty','Reading the board...')); body.appendChild(box);
  N.me('town_jobs').then(function(r){ jobs=r.jobs; drawJobs(box,body); }).catch(function(e){ box.innerHTML=''; box.appendChild(el('li','empty',esc(e.message))); });
}
function drawJobs(box,body){ var g=G(), have=bucket(); box.innerHTML='';
  jobs.forEach(function(j){ var sp=D.SP_BY_ID[j.sp], P=TW.NPC[j.npc], mine=have.filter(function(f){ return f.sp===j.sp&&!f.variant; }).length, li=el('li','row'+(j.done?' dim':'')), face=el('div','ic face'); face.appendChild(T.portrait(P.look)); li.appendChild(face);
    li.appendChild(el('div',null,'<div class="nm">'+esc(first(j.npc))+' wants '+j.n+' '+esc(sp.name)+'</div><div class="sub">Pays <b style="color:var(--gold)">'+D.money(j.pay)+'</b> · +'+D.TOWN.jobs.friend+' friendship · '+(j.done?'<b style="color:var(--sonar)">DONE TODAY</b>':'you have '+mine+' in your bucket')+'</div>'));
    var b=btn('pbtn'+(mine>=j.n&&!j.done?' gold':''),j.done?'DONE':'HAND OVER',function(){ b.disabled=true; N.me('town_job_do',{p_i:j.i}).then(function(r){ apply(r); jobs=r.jobs; return g.refresh(true).then(function(){ g.toast(first(j.npc)+' paid you '+D.money(r.pay)+'. +'+r.friend+' friendship.',3200,'good'); drawJobs(box,body); }); }).catch(function(e){ b.disabled=false; g.fail(e); }); });
    b.disabled=j.done||mine<j.n; li.appendChild(b); box.appendChild(li); }); }

/* ---------- the museum ---------- */
function regionOf(sp){ var rs={}; Object.keys(sp.spots||{}).forEach(function(k){ var s=D.SPOT_BY_ID[k]; if(s) rs[s.region]=1; }); return Object.keys(rs); }
function wanted(){ return D.SPECIES.filter(function(s){ return !s.event&&!s.protected&&regionOf(s).length; }); }
TW.museumCount=function(){ var mus=st().mus||[]; return [mus.length,wanted().length]; };
TW.shown=function(i){ var n=(st().mus||[]).length; return n>i*10?1+(i%2):0; };       // display cases fill up as the collection grows
TW.display=function(){ TW.museum(); };
TW.museum=function(){ TW.panel('THE HARLOW COLLECTION',function(body){ museum(body); }); };
function museum(body){ var g=G(), mus=st().mus||[], done=st().musDone||[], all=wanted(), fresh={}, mine=bucket().filter(function(f){ if(mus.indexOf(f.sp)>=0||fresh[f.sp]) return false; var sp=D.SP_BY_ID[f.sp]; if(!sp||sp.event||sp.protected) return false; fresh[f.sp]=1; return true; });
  body.innerHTML='';
  body.appendChild(el('div','derby-me','The museum has <b>'+mus.length+'</b> of <b>'+all.length+'</b> fish. It pays <b>twice the price</b> for one of each, with a prize for finishing every fish from a part of the world.'));
  if(mine.length){ body.appendChild(el('div','gear-group','IN YOUR BUCKET: NEW TO THE MUSEUM')); var ul=el('ul','rows');
    mine.forEach(function(f){ var sp=D.SP_BY_ID[f.sp], li=el('li','row'), pic=el('div','ic'); pic.appendChild(A.fishImg(f.sp,Math.min(34,A.heroLen(f.lb)+6),false,2,f.variant,f.colors,sp.name)); li.appendChild(pic);
      li.appendChild(el('div',null,'<div class="nm">'+esc(sp.name)+'</div><div class="sub">'+(+f.lb).toFixed(f.lb<10?2:1)+' lb · the museum pays <b style="color:var(--gold)">'+D.money(f.value*D.TOWN.museum.perFish)+'</b></div>'));
      var b=btn('pbtn gold','DONATE',function(){ b.disabled=true; N.me('town_donate',{p_fish:f.id}).then(function(r){ apply(r); g.s.fish=g.s.fish.filter(function(q){ return q.id!==f.id; });
        var msg='The museum paid '+D.money(r.pay)+' for the '+sp.name+'.'; (r.regions||[]).forEach(function(x){ var rg=D.REGIONS.filter(function(q){ return q.id===x.region; })[0]; msg+=' Every fish from '+(rg?rg.name:x.region)+': +'+D.money(x.coins)+'!'; }); if(r.all) msg+=' THE WHOLE COLLECTION IS COMPLETE!';
        g.toast(msg,(r.regions||[]).length?5200:3000,'good'); museum(body); if(TW.map&&TW.map.id==='museum') TW.rebuild(); }).catch(function(e){ b.disabled=false; g.fail(e); }); }); li.appendChild(b); ul.appendChild(li); });
    body.appendChild(ul); }
  else body.appendChild(el('p','note','Nothing in your bucket is new to the museum. Catch a fish it doesn\'t have yet and bring it here.'));
  D.REGIONS.forEach(function(rg){ var list=all.filter(function(s){ return regionOf(s).indexOf(rg.id)>=0; }); if(!list.length) return; var got=list.filter(function(s){ return mus.indexOf(s.id)>=0; }).length, fin=done.indexOf(rg.id)>=0;
    body.appendChild(el('div','gear-group',esc(rg.name.toUpperCase())+' · '+got+' of '+list.length+(fin?' · COMPLETE':' · prize '+D.money(D.TOWN.museum.regions[rg.id]||0))));
    var grid=el('div','mus-grid'); list.forEach(function(s){ var has=mus.indexOf(s.id)>=0, c=el('div','mus-cell'+(has?' on':'')); c.title=has?s.name:'???'; c.appendChild(A.fishImg(s.id,Math.min(26,A.sceneLen(s.max)+6),!has,1,null,null,has?s.name:'A fish the museum does not have yet')); if(has) c.appendChild(el('span',null,esc(s.name))); grid.appendChild(c); }); body.appendChild(grid); });
}

/* the keepers of the new places */
TW.KEEP.mae={map:'museum',label:'DONATE A FISH',fn:function(){ TW.museum(); }};
TW.KEEP.rosa={map:'diner',label:'ORDER',fn:function(){ TW.cook?TW.cook():TW.say(TW.keeper('rosa'),'Kitchen\'s still warming up, hon. Give me a few days and I\'ll cook anything you catch.'); }};
TW.KEEP.hank={map:'workshop',label:'SHOP',fn:function(){ TW.carpenter?TW.carpenter():TW.say(TW.keeper('hank'),'Still sharpening the tools. Soon I\'ll have furniture for that cabin of yours.'); }};
})(typeof window!=='undefined'?window:this);
