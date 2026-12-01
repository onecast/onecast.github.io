/* One Cast: more to do in Harlow. Cooking a meal (at Rosa's, or on your own stove) that helps your fishing for a while,
   the mailbox, the welcome on your first walk into town, the night on the lake that ends the story, and the bell on
   the beach afterwards. Recipes, letters and rewards are in D.TOWN; the words of the story are in town-story.js. */
(function(root){
'use strict';
var TW=root.TOWN, T=root.TOWNART, D=root.OC, A=root.ART, N=root.NET, UI=root.UI;
function G(){ return root.G; }
function $(id){ return document.getElementById(id); }
function el(t,c,h){ var e=document.createElement(t); if(c) e.className=c; if(h!=null) e.innerHTML=h; return e; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function btn(cls,txt,fn){ var b=el('button',cls,txt); b.type='button'; b.onclick=fn; return b; }
function st(){ return TW.state(); }
function apply(r){ var g=G(); if(r.town) g.s.town=r.town; if(r.coins!=null) g.s.coins=r.coins; if(r.items) g.s.items=r.items; TW.hud(); }
function first(id){ return TW.firstName(id); }

/* ---------- what is helping your fishing right now ---------- */
function left(o){ if(!o||!o.until) return 0; var ms=Date.parse(o.until)-N.now(); return ms>0?ms:0; }
function mins(ms){ var m=Math.ceil(ms/60000); if(m>=1440){ var d=Math.floor(m/1440), h=Math.floor(m%1440/60); return d+'d'+(h?' '+h+'h':''); } return m>=60?Math.floor(m/60)+'h'+(m%60?' '+(m%60)+'m':''):m+'m'; }
function buffText(b){ var out=[]; if(b.sell) out.push('fish sell for '+b.sell+'% more'); if(b.bite) out.push('bites come '+b.bite+'% sooner'); if(b.size) out.push('fish run '+b.size+'% bigger'); if(b.luck) out.push('legends are '+b.luck+'% likelier'); return out.join(', '); }
TW.buffText=buffText;
/* the meal and the blessing that are working right now: [{k, name, text, ms}] */
TW.buffs=function(){ var s=st(), out=[], m=s.meal&&D.TOWN.meals[s.meal.id], ms=left(s.meal);
  if(m&&ms) out.push({k:'MEAL',name:m.name,text:buffText(m.buff),ms:ms});
  ms=left(s.bless); if(ms) out.push({k:'BELL',name:'The Warden\'s blessing',text:buffText(D.TOWN.bell.buff),ms:ms});
  // building work in town (the one that is ready, or else the soonest), and the wait for the night on the lake
  var w=Object.keys(s.wip||{}).filter(function(id){ return D.TOWN.projects[id]; }).map(function(id){ return {id:id,ms:Date.parse(s.wip[id])-N.now()}; }).sort(function(a,b){ return a.ms-b.ms; })[0];
  if(w) out.push({k:'WORK',name:D.TOWN.projects[w.id].name,text:w.ms>0?'the work is going on in Harlow':'the work is finished. Go to Harlow and see it',ms:w.ms,done:w.ms<=0});
  if(s.night&&!s.fin){ ms=Date.parse(s.night)-N.now(); out.push({k:'NIGHT',name:'The night on the lake',text:ms>0?'Ines is closing the gates on the dam':'the lake is still. Go to Walt\'s boat at the harbor',ms:ms,done:ms<=0}); }
  return out; };
function chips(box,pre){ if(!box) return; var list=TW.buffs(), old=box.querySelectorAll('.chip.buff'), i;
  for(i=0;i<Math.max(old.length,list.length);i++){ var c=old[i], b=list[i];
    if(!b){ c.remove(); continue; }
    if(!c){ c=el('button','chip btn buff'); c.type='button'; box.appendChild(c); }
    c.innerHTML='<span class="k">'+b.k+'</span><span class="t">'+(b.done?'READY':mins(b.ms))+'</span>'; c.title=b.name+': '+b.text; c.classList.toggle('ready',!!b.done);
    (function(b){ c.onclick=function(){ G().toast(b.name+': '+b.text+'.'+(b.done?'':' '+mins(b.ms)+' left.'),4200,'info'); }; })(b); } }
function tickChips(){ var g=G(); if(!g||!g.s) return; chips(document.querySelector('.hud .chips')); chips(document.querySelector('.town-top .chips')); }
setInterval(tickChips,5000);
var oh=TW.hud; TW.hud=function(){ oh.apply(TW,arguments); tickChips(); };

/* ---------- cooking ---------- */
function bucket(){ return G().s.fish.filter(function(f){ return !f.legend&&!f.released&&!f.variant; }); }
function basket(){ var bag=st().bag||{}, it=D.TOWN.forage.items; return Object.keys(it).filter(function(k){ return bag[k]>0; }).map(function(k){ return bag[k]+' '+it[k].name.toLowerCase(); }); }
TW.cook=function(where){ var f=TW.friend('rosa');
  if(!f||!f.t) return TW.say(null,where==='home'?'A good stove. You should find someone to teach you to cook on it.':'It smells wonderful in here. You should meet the cook first.');
  TW.panel(where==='home'?'YOUR STOVE':'ROSA\'S KITCHEN',function(body){ drawCook(body,where); }); };
function drawCook(body,where){ var g=G(), M=D.TOWN.meals, bag=st().bag||{}, have=bucket(), rosa=TW.hearts('rosa'), now=TW.buffs().filter(function(b){ return b.k==='MEAL'; })[0], bk=basket();
  body.innerHTML='';
  body.appendChild(el('div','derby-me',now?'You have eaten: <b>'+esc(now.name)+'</b>. For another <b>'+mins(now.ms)+'</b>, '+esc(now.text)+'. A new meal takes its place.'
    :'A good meal helps your fishing for a while, wherever in the world you go. One meal at a time.'));
  body.appendChild(el('p','note',(bk.length?'In your basket: <b>'+esc(bk.join(', '))+'</b>. ':'Your basket is empty. ')+'Berries, mushrooms and herbs grow in Whisper Woods and up at the old dam. '+(where==='home'?'Rosa teaches you a new recipe every time you get to know her better.':'')));
  var ul=el('ul','rows cook');
  Object.keys(M).forEach(function(id){ var m=M[id], known=rosa>=m.hearts, ok=known, need=[];
    Object.keys(m.fish||{}).forEach(function(k){ var n=have.filter(function(f){ return f.sp===k; }).length, good=n>=m.fish[k]; if(!good) ok=false; need.push('<span class="'+(good?'ok':'no')+'">'+m.fish[k]+' '+esc(D.SP_BY_ID[k].name)+' ('+n+')</span>'); });
    Object.keys(m.bag||{}).forEach(function(k){ var n=bag[k]||0, good=n>=m.bag[k]; if(!good) ok=false; need.push('<span class="'+(good?'ok':'no')+'">'+m.bag[k]+' '+esc(D.TOWN.forage.items[k].name.toLowerCase())+' ('+n+')</span>'); });
    var li=el('li','row'+(known?'':' dim')), pic=el('div','ic'), sp=Object.keys(m.fish||{})[0];
    if(sp) pic.appendChild(A.fishImg(sp,Math.min(30,A.sceneLen(D.SP_BY_ID[sp].max)+8),!known,2,null,null,m.name)); else pic.innerHTML='<span class="pie"></span>';
    li.appendChild(pic);
    li.appendChild(el('div',null,'<div class="nm">'+esc(m.name)+'</div><div class="sub">For <b>'+mins(m.mins*60000)+'</b>: <b style="color:var(--sonar)">'+esc(buffText(m.buff))+'</b></div><div class="sub needs">'+(known?'Needs: '+need.join(', '):'Rosa teaches this at <b>'+m.hearts+' heart'+(m.hearts===1?'':'s')+'</b>')+'</div>'));
    var b=btn('pbtn'+(ok?' gold':''),'COOK',function(){ b.disabled=true; N.me('town_cook',{p_meal:id}).then(function(r){ apply(r); g.s.fish=g.s.fish.filter(function(f){ return r.used.indexOf(f.id)<0; });
      g.toast('You ate '+m.name+'. For '+mins(m.mins*60000)+', '+buffText(m.buff)+'.',4200,'good'); if(root.NATIVE) root.NATIVE.buzz('big'); drawCook(body,where); }).catch(function(e){ b.disabled=false; g.fail(e); }); });
    b.disabled=!ok; li.appendChild(b); ul.appendChild(li); });
  body.appendChild(ul); }
TW.KEEP.rosa={map:'diner',also:function(){ return !TW.fixed('diner')&&TW.map.id==='harlow'; },label:'COOK A MEAL',fn:function(){ TW.cook(); }};

/* ---------- the mailbox ---------- */
function ready(w){ var s=st(), h=s.h||{}, k; w=w||{};
  if(w.done&&!TW.fixed(w.done)) return false;
  if(w.hearts) for(k in w.hearts) if(TW.hearts(k)<w.hearts[k]) return false;
  if(w.met&&Object.keys(h).filter(function(q){ return h[q].t; }).length<w.met) return false;
  if(w.mus&&(s.mus||[]).length<w.mus) return false;
  if(w.cabin&&((s.cabin||{}).lvl||1)<w.cabin) return false;
  if(w.fin&&!s.fin) return false;
  return true; }
TW.mailWaiting=function(){ var got=st().mail||[]; return Object.keys(D.TOWN.mail).filter(function(id){ return got.indexOf(id)<0&&TW.LETTERS[id]&&ready(D.TOWN.mail[id].when); }); };
TW.mail=function(){ var w=TW.mailWaiting(), old=(st().mail||[]).filter(function(id){ return TW.LETTERS[id]; });
  if(!w.length&&!old.length) return TW.say(null,'The mailbox is empty.');
  TW.panel('YOUR MAILBOX',function(body){ drawMail(body); }); };
function from(id){ var who=D.TOWN.mail[id].from; return who&&TW.NPC[who]?TW.NPC[who]:null; }
function giftText(gf){ var out=[]; if(!gf) return ''; if(gf.coins) out.push(D.money(gf.coins)); if(gf.furn) out.push(D.TOWN.cabin.furni[gf.furn].name+' (it is waiting in your cabin)'); if(gf.item&&D.ITEM_BY_ID[gf.item]) out.push(D.ITEM_BY_ID[gf.item].name);
  if(gf.bag) Object.keys(gf.bag).forEach(function(k){ out.push(gf.bag[k]+' '+D.TOWN.forage.items[k].name.toLowerCase()); }); return out.join(', '); }
function drawMail(body){ var w=TW.mailWaiting(), old=(st().mail||[]).filter(function(id){ return TW.LETTERS[id]; }).reverse(); body.innerHTML='';
  var row=function(id,fresh){ var L=TW.LETTERS[id], P=from(id), li=el('li','row'+(fresh?'':' dim')), face=el('div','ic face'); if(P) face.appendChild(T.portrait(P.look)); else face.innerHTML='<span class="env"></span>'; li.appendChild(face);
    li.appendChild(el('div',null,'<div class="nm">'+esc(L.title)+'</div><div class="sub">'+(P?'From '+esc(P.name):'No return address')+(fresh?' · <b style="color:var(--gold)">NEW</b>':'')+'</div>'));
    var b=btn('pbtn'+(fresh?' gold':''),fresh?'OPEN':'READ',function(){ if(!fresh) return letter(body,id,null); b.disabled=true;
      N.me('town_mail_open',{p_id:id}).then(function(r){ apply(r); letter(body,id,r.gift); if(root.NATIVE) root.NATIVE.buzz('tap'); }).catch(function(e){ b.disabled=false; G().fail(e); }); }); li.appendChild(b); return li; };
  if(w.length){ body.appendChild(el('div','gear-group','NEW')); var ul=el('ul','rows'); w.forEach(function(id){ ul.appendChild(row(id,true)); }); body.appendChild(ul); }
  else body.appendChild(el('p','note','Nothing new today. Letters turn up as you get to know people and put the town back together.'));
  if(old.length){ body.appendChild(el('div','gear-group','LETTERS YOU KEPT')); var ul2=el('ul','rows'); old.forEach(function(id){ ul2.appendChild(row(id,false)); }); body.appendChild(ul2); } }
function letter(body,id,gift){ var L=TW.LETTERS[id], gt=giftText(gift); body.innerHTML='';
  var page=el('div','letter'); page.appendChild(el('div','letter-h',esc(L.title))); L.text.forEach(function(p){ page.appendChild(el('p',null,esc(p))); }); body.appendChild(page);
  if(gt) body.appendChild(el('div','derby-me','Inside the envelope: <b style="color:var(--gold)">'+esc(gt)+'</b>'));
  var row=el('div','reset-row'); row.appendChild(btn('pbtn','BACK TO THE MAILBOX',function(){ drawMail(body); })); body.appendChild(row); }

/* ---------- the first walk into town ---------- */
var introBusy=false, oe=TW.onEnter;
TW.onEnter=function(){ if(oe) oe(); var s=st(); if((s.seen&&s.seen.intro)||introBusy||(TW.forceHour!=null&&!TW.testIntro)) return;   // (tests pin the clock, and skip the welcome)
  introBusy=true; setTimeout(function(){ if(!TW.on){ introBusy=false; return; }
    TW.scene(TW.INTRO).then(function(){ return N.me('town_seen',{p_key:'intro'}); }).then(function(r){ G().s.town=r.town; introBusy=false; }).catch(function(){ introBusy=false; }); },700); };

/* ---------- Walt's boat and the night on the lake ---------- */
function missing(){ var f=D.TOWN.finale; return f.everyone.filter(function(id){ var fr=TW.friend(id); return !(fr&&(fr.e||[]).indexOf(f.hearts)>=0); }); }
TW.waltBoat=function(){ var s=st();
  if(s.fin) return TW.say(null,['The PROMISE, tied up snug. There is still a little lake weed on the winch.','Silas keeps her fuelled. "In case the chain ever needs looking at," he says. "In sixty years or so."']);
  var miss=missing();
  if(miss.length) return TW.say(null,['The PROMISE. Wide and flat, with a winch that could lift a truck and a padded cradle in the stern. Hank built her exactly to your grandfather\'s plans.','She is ready. But this is not a job for one person. Walt was very clear about that.',
    'Still to say they are coming: '+miss.map(function(id){ var fr=TW.friend(id); return fr&&fr.t?first(id):'someone you have not met'; }).join(', ')+'. (Each of them will tell you at '+D.TOWN.finale.hearts+' hearts.)']);
  var days=D.TOWN.finale.days||0, ms=s.night?Date.parse(s.night)-N.now():0;
  if(days&&!s.night) return TW.say(null,['The PROMISE is ready, and everybody has said they are coming.',{t:'All that is left is the lake itself. Ines has to close every gate on the dam, slowly, and let the water go still. That takes '+days+' days. Send word up to the dam?',pick:[{t:'SEND WORD TO INES',gold:true,fn:function(){ TW.endTalk(true); sendWord(); }},{t:'NOT YET',fn:function(){}}]}]);
  if(ms>0) return TW.say(null,['The PROMISE is loaded: new chain in the locker, SUB-4 lashed down in the bow, Rosa\'s biggest pot wedged in by the wheelhouse.','Up at the dam the gates are coming down one by one. The lake will be still in '+TW.span(ms)+'.']);
  return TW.say(null,[{t:'The lake is as flat as a plate, and there is not a breath of wind. Everybody is here. Go out tonight?',pick:[{t:'CAST OFF',gold:true,fn:function(){ TW.endTalk(true); night(); }},{t:'NOT YET',fn:function(){}}]}]); };
function sendWord(){ var g=G(), days=D.TOWN.finale.days; N.me('town_night').then(function(r){ apply(r);
    return TW.scene([[null,'You walk up the dam road and tell her yourself.'],['ines',days+' days. I close them one at a time, a quarter turn a day, or the old girl groans.'],['ines','Tell them all to be ready. And tell that boy with the sunglasses to leave his rod at home.'],[null,'That evening a lamp flashes twice from the top of the dam. It has started.']]); })
  .then(function(){ g.toast('The night on the lake is in '+days+' days.',4200,'good'); if(root.NATIVE) root.NATIVE.buzz('big'); }).catch(g.fail); }
function night(){ var g=G(); TW.forceHour=23; TW.fade=0; TW.busy=true; TW.fadeDir=1;
  TW.afterFade=function(){ TW.fadeDir=-1; TW.busy=false; setTimeout(function(){
    TW.scene(TW.FINALE).then(function(){ return N.me('town_finale'); }).then(function(r){ apply(r); TW.forceHour=null; TW.busy=true; TW.fadeDir=1;
      TW.afterFade=function(){ TW.rebuild(); TW.fadeDir=-1; TW.busy=false; var rw=r.reward||{}, it=rw.item&&D.ITEM_BY_ID[rw.item], fu=rw.furn&&D.TOWN.cabin.furni[rw.furn];
        setTimeout(function(){ g.toast('THE BELL OF HARLOW rings again. You got: '+[fu&&fu.name,it&&it.name,rw.coins&&D.money(rw.coins)].filter(Boolean).join(', ')+'.',7000,'good'); if(root.NATIVE) root.NATIVE.buzz('big'); },500); }; })
    .catch(function(e){ TW.forceHour=null; g.fail(e); }); },500); }; }

/* ---------- the bell on the beach ---------- */
TW.bellRung=function(){ var b=st().bless; return !!(b&&b.d===G().s.townDay); };
TW.ringBell=function(){ var g=G();
  if(TW.bellRung()){ var ms=left(st().bless); return TW.say(null,ms?['You have rung it today. Somewhere out past the pier, something very old is paying attention.','For another '+mins(ms)+', '+buffText(D.TOWN.bell.buff)+'.']:'You have rung it today. Once is enough. So it knows we\'re still here.'); }
  return N.me('town_bell').then(function(r){ apply(r); if(root.NATIVE) root.NATIVE.buzz('big');
    return TW.say(null,['You ring the bell once. The note goes out flat across the lake.','A long moment. Then, far out and deep down, something answers.','For the next '+mins(D.TOWN.bell.mins*60000)+', '+buffText(D.TOWN.bell.buff)+'.']); }).catch(g.fail); };

/* ---------- the notice board: what festivals are coming ---------- */
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], ORDER=['spring','summer','fall','winter'];
TW.festTab=function(body){ var on=TW.festKey&&TW.festKey(), cur=on?on.split('-')[0]:null, open=TW.fixed('fest');
  body.appendChild(el('p','note',open?'Four festivals a year, one for every season. Bring the festival fish to the booth in the square for tickets, and spend the tickets on prizes you cannot get any other way.'
    :'Harlow has not held a festival in eleven years. Finish <b>Bring Back Harlow Days</b> (under TOWN PROJECTS) and there will be one every season.'));
  var ul=el('ul','rows'); ORDER.forEach(function(k){ var f=D.TOWN.fests[k], li=el('li','row'+(cur===k?'':' dim')), pic=el('div','ic','<span class="fest-dot '+k+'"></span>'); li.appendChild(pic);
    var prizes=f.shop.map(function(p){ return p.item?D.ITEM_BY_ID[p.item].name:D.TOWN.cabin.furni[p.furn].name; }).join(', ');
    li.appendChild(el('div',null,'<div class="nm">'+esc(f.name)+(cur===k?' <b style="color:var(--gold)">· ON NOW</b>':'')+'</div><div class="sub">'+MON[f.from[0]-1]+' '+f.from[1]+' to '+MON[f.to[0]-1]+' '+f.to[1]+'</div><div class="sub">Prizes: '+esc(prizes)+'</div>'));
    if(cur===k&&open) li.appendChild(btn('pbtn gold','GO',function(){ TW.closePanel(); TW.festival(); })); ul.appendChild(li); });
  body.appendChild(ul); };
})(typeof window!=='undefined'?window:this);
