/* Yamizzy Bot pack: booking code, drops, tournament, gifts, news, challenge,
   lucky hour, welcome tour, stats, Fu envelope rain. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return typeof window.fmt==='function'?window.fmt(n):'₦'+Math.round(+n||0).toLocaleString()}
function toastN(m,t){if(typeof window.toast==='function')window.toast(m,t||'info')}
function username(){return window.__vaultName||'player'}
function today(){return new Date(Date.now()+3600000).toISOString().slice(0,10)}
function modal(html){if(window.__nyModal)return window.__nyModal(html);
  var m=document.createElement('div');m.className='ny-modal';
  m.innerHTML='<div class="ny-box" style="text-align:left">'+html+'</div>';
  m.addEventListener('click',function(e){if(e.target===m)m.remove()});
  document.body.appendChild(m);return m}
function closeBtn(){return '<button class="ghost" onclick="this.closest(\'.ny-modal\').remove()" style="margin-top:12px">Close</button>'}
function fx(n){if(window.nyFireworks)nyFireworks(n||3);if(window.nyCoinRain)nyCoinRain(24)}
async function claim(game,msg){
  try{var amt=await vault.claimGameWin(game);
    toastN((msg||'Bot don pay you')+': '+fmtN(amt)+' 🎉','success');fx(4);
    if(typeof window.refresh==='function')refresh();return amt;
  }catch(e){toastN(e.message,'error');return null}
}

/* Phone apps + slim homepage card */
var APPS=[
 ['🎟️','Bot Code',bookingCode],['💸','Money Drop',moneyDrop],
 ['🏆','Bot Tourney',tournament],['🎁','Bot Gift',botGift],
 ['📣','Bot News',botNews],['⚔️','Bot Challenge',botChallenge],
 ['🎡','Lucky Hour',luckyHour],['👋','Welcome',welcomeTour],
 ['📊','Bot Stats',botStats],['福','福 Rain',fuRain]
];
function build(){
  if(!window.__vaultName)return false;
  var grid=document.querySelector('#phoneMenu .appgrid');
  if(grid&&!grid.querySelector('[data-botphone]')){
    APPS.forEach(function(app,i){
      var b=document.createElement('button');
      b.setAttribute('data-keep','1');b.setAttribute('data-botphone','1');
      b.innerHTML='<span class="ai" style="background:'+['#bbf7d0','#fde68a','#fecaca','#ddd6fe','#bae6fd','#fbcfe8'][i%6]+'">'+app[0]+'</span>'+app[1];
      b.onclick=function(){app[2]()};
      grid.appendChild(b);
    });
  }
  if(!document.getElementById('botPack')){
    var anchor=document.getElementById('janPack')||document.getElementById('ny2027');
    if(anchor){
      var sec=document.createElement('section');sec.id='botPack';sec.className='card';
      sec.style.cssText='margin-top:12px;border:2px solid rgba(52,211,153,.7);text-align:center';
      sec.innerHTML='<h3 style="color:#6ee7b7">🤖 Yamizzy Bot dey work</h3>'+
       '<p class="muted">Daily booking code, money drops, bot gifts, tournament host, 福 rain — all inside phone 📱</p>'+
       '<div id="botPackLine" style="margin:8px 0"></div>'+
       '<button class="btn" onclick="openPhone()">📱 Open phone</button>';
      anchor.parentNode.insertBefore(sec,anchor.nextSibling);
      updateLine();
    }
  }
  return !!document.getElementById('botPack');
}
function luckyHourNum(){
  var d=today(),h=0;for(var i=0;i<d.length;i++)h=(h*31+d.charCodeAt(i))%24;return h;
}
function updateLine(){
  var el=document.getElementById('botPackLine');if(!el)return;
  var nowH=new Date(Date.now()+3600000).getUTCHours();
  el.innerHTML=nowH===luckyHourNum()
    ?'🎡 <b style="color:#fcd34d">LUCKY HOUR dey live now!</b> Open phone → Lucky Hour collect.'
    :'🎡 Today Lucky Hour: <b>'+luckyHourNum()+':00 Lagos</b> · 🎟️ Bot booking code dey phone';
}

/* 1. Daily booking code from open fixtures (lowest odds picks) */
async function bookingCode(){
  var m=modal('<h3 style="color:#6ee7b7">🎟️ Bot Daily Booking Code</h3><div id="botCode">Bot dey pick games...</div>'+closeBtn());
  var key='bot_code_'+today(),saved=localStorage.getItem(key);
  if(saved){show(saved);return}
  try{
    var matches=(await vault.listMatches()||[]).filter(function(x){return !x.result});
    var picks=matches.map(function(x){
      var opts=[['home',+x.odds_home,x.home],['draw',+x.odds_draw,'Draw'],['away',+x.odds_away,x.away]]
        .filter(function(o){return o[1]>0}).sort(function(a,b){return a[1]-b[1]});
      return {match:x.id,pick:opts[0][0],odds:opts[0][1],label:x.home+' vs '+x.away+' → '+opts[0][2]};
    }).sort(function(a,b){return a.odds-b.odds}).slice(0,5);
    if(!picks.length)throw new Error('No open match now. Try again soon.');
    var code=await vault.createBookingCode(picks.map(function(p){return{match:p.match,pick:p.pick}}));
    localStorage.setItem(key,JSON.stringify({code:code,labels:picks.map(function(p){return p.label+' ('+p.odds+')'})}));
    show(localStorage.getItem(key));
  }catch(e){m.querySelector('#botCode').textContent=e.message}
  function show(raw){
    var d=JSON.parse(raw);
    m.querySelector('#botCode').innerHTML=
     '<p style="text-align:center;font-size:34px;font-weight:900;color:#fcd34d;letter-spacing:3px">'+esc(d.code)+'</p>'+
     d.labels.map(function(l){return '<div class="jan-row"><span>⚽ '+esc(l)+'</span></div>'}).join('')+
     '<button class="btn" id="botCodeCopy" style="width:100%;margin-top:10px">Copy code</button>'+
     '<p class="muted" style="font-size:12px">Paste am for Bets → booking code. Bot pick lowest-odds games; no be guarantee o.</p>';
    m.querySelector('#botCodeCopy').onclick=async function(){
      try{await navigator.clipboard.writeText(d.code);toastN('Booking code copied 🎟️','success')}
      catch(e){prompt('Copy:',d.code)}};
  }
}

/* 2 + 10. Money drop / Fu rain */
function drop(kind){
  var isFu=kind==='fu';
  var m=modal('<h3 style="color:#6ee7b7;text-align:center">'+(isFu?'福 Envelope Rain':'💸 Bot Money Drop')+'</h3>'+
   '<p class="muted" style="text-align:center">Tap the '+(isFu?'福 envelope':'money')+' as e fall. Catch am collect!</p>'+
   '<div id="dropArea" style="position:relative;height:320px;background:radial-gradient(circle at 50% 80%,#312e81,#0f0a24 70%);border-radius:16px;overflow:hidden"></div>'+
   '<p id="dropMsg" style="text-align:center"></p>'+closeBtn());
  var area=m.querySelector('#dropArea'),caught=false;
  var b=document.createElement('button');
  b.innerHTML=isFu?'<span class="fu-env" style="width:74px;height:98px;font-size:48px">福</span>':'💸';
  b.style.cssText='position:absolute;top:-110px;left:'+(10+Math.random()*70)+'%;background:none;border:none;font-size:54px;cursor:pointer;transition:top 2.6s linear';
  area.appendChild(b);
  requestAnimationFrame(function(){b.style.top='330px'});
  b.onclick=async function(){
    if(caught)return;caught=true;b.remove();
    m.querySelector('#dropMsg').textContent='You catch am! 🎉';
    await claim(isFu?'fudrop':'botdrop',isFu?'福 luck don enter':'Bot money drop');
  };
  setTimeout(function(){if(!caught){b.remove();
    m.querySelector('#dropMsg').innerHTML='E don fall pass 😅 <button class="btn" id="dropAgain">Try again</button>';
    var again=m.querySelector('#dropAgain');
    if(again)again.onclick=function(){m.remove();drop(kind)};
  }},2800);
}
function moneyDrop(){drop('money')}
function fuRain(){drop('fu')}

/* 3. Bot tournament host */
async function tournament(){
  var m=modal('<h3 style="color:#6ee7b7">🏆 Bot Tournament Host</h3><div id="botTourn">Dey load...</div>'+closeBtn());
  var tourn=null,pvp=[];
  try{tourn=await vault.tournamentBoard()}catch(e){}
  try{pvp=await vault.pvpTournament()}catch(e){}
  var rows=(tourn&&(tourn.board||tourn.rows||tourn.leaderboard))||[];
  var html='<p class="muted">Bot dey host: First Week tournament (Jan 1–7) + PvP tournament. Prizes 🥇 ₦2M · 🥈 ₦1M · 🥉 ₦500k.</p>';
  html+=rows.length?rows.slice(0,10).map(function(r,i){
    return '<div class="jan-row"><span>'+(i===0?'👑 ':i+1+'. ')+'@'+esc(r.username||'')+'</span><b>'+fmtN(r.points||r.total_sent||0)+'</b></div>'}).join('')
    :'<p class="muted">Board never get points yet — send gift/chop money enter.</p>';
  html+='<button class="btn" id="botTournShout" style="width:100%;margin-top:10px">📣 Announce for lounge</button>';
  m.querySelector('#botTourn').innerHTML=html;
  m.querySelector('#botTournShout').onclick=async function(){
    try{await vault.postLounge('🏆 Tournament dey run for New Yearizzy! First Week prizes ₦2M/₦1M/₦500k — enter game: is.gd/4513uU','text');
      toastN('Tournament announcement don post 📣','success');fx(2);
    }catch(e){toastN(e.message,'error')}};
}

/* 4. Bot gifting */
function botGift(){
  var m=modal('<h3 style="color:#6ee7b7;text-align:center">🎁 Bot Gift</h3>'+
   '<p class="muted" style="text-align:center">Yamizzy Bot dey gift players. New users collect ₦500,000 welcome gift from bot automatically. Tap collect your own bot gift today.</p>'+
   '<div style="text-align:center;font-size:70px">🤖🎁</div>'+
   '<button class="btn" id="botGiftBtn" style="width:100%">Collect bot gift</button>'+closeBtn());
  m.querySelector('#botGiftBtn').onclick=async function(){
    this.disabled=true;
    var amt=await claim('botgift','Bot gift');
    if(!amt)this.disabled=false;
  };
}

/* 5. Bot announcer / news */
async function botNews(){
  var m=modal('<h3 style="color:#6ee7b7">📣 Bot News</h3><div id="botNewsBody">Dey load...</div>'+closeBtn());
  var feed=[],lounge=[];
  try{feed=await vault.activityFeed()||[]}catch(e){}
  try{lounge=await vault.listLounge()||[]}catch(e){}
  var botPosts=lounge.filter(function(r){return /Yamizzy Bot/.test(r.body||'')});
  var html='';
  if(botPosts.length)html+='<h4>🤖 Bot announcements</h4>'+botPosts.slice(0,5).map(function(r){
    return '<div class="jan-row"><span>'+esc(r.body)+'</span></div>'}).join('');
  html+='<h4 style="margin-top:12px">🔥 Latest activity</h4>';
  html+=feed.length?feed.slice(0,10).map(function(r){
    return '<div class="jan-row"><span>'+esc(r.text||r.body||r.message||JSON.stringify(r))+'</span></div>'}).join('')
    :'<p class="muted">No activity yet today.</p>';
  m.querySelector('#botNewsBody').innerHTML=html;
}

/* 6. Bot challenger — quick trivia vs bot */
function botChallenge(){
  var qs=[
    ['Capital of Nigeria?',['Lagos','Abuja','Kano'],1],
    ['Super Eagles jersey colour?',['Red','Green','Blue'],1],
    ['How many players for football team?',['9','10','11'],2],
    ['福 mean wetin?',['Good luck','Goodbye','Food'],0],
    ['New Yearizzy welcome bonus first 100?',['₦2M','₦20M','₦200M'],1]
  ];
  var i=0,score=0;
  var m=modal('<h3 style="color:#6ee7b7;text-align:center">⚔️ Challenge Yamizzy Bot</h3><div id="botChBody"></div>'+closeBtn());
  function next(){
    if(i>=qs.length){
      var won=score>=4;
      m.querySelector('#botChBody').innerHTML='<p style="text-align:center;font-size:20px">You '+score+'/5 vs Bot '+(5-score)+'/5</p>'+
       (won?'<p style="text-align:center;color:#4ade80;font-weight:800">You beat bot! 🎉</p><button class="btn" id="botChClaim" style="width:100%">Collect win money</button>'
           :'<p style="text-align:center">Bot win this round 🤖 Try again!</p>');
      if(won){fx(4);m.querySelector('#botChClaim').onclick=async function(){
        this.disabled=true;var amt=await claim('botchallenge','You beat bot');
        if(!amt)this.disabled=false;}}
      return;
    }
    var q=qs[i];
    m.querySelector('#botChBody').innerHTML='<p style="text-align:center">Round '+(i+1)+'/5 · Score '+score+'</p>'+
     '<p style="text-align:center;font-size:19px">'+esc(q[0])+'</p>'+
     '<div style="display:grid;gap:8px;margin-top:10px">'+
     q[1].map(function(a,j){return '<button class="btn" data-botch="'+j+'">'+esc(a)+'</button>'}).join('')+'</div>';
    m.querySelectorAll('[data-botch]').forEach(function(b){b.onclick=function(){
      if(+b.getAttribute('data-botch')===q[2])score++;i++;next()}});
  }
  next();
}

/* 7. Lucky hour */
function luckyHour(){
  var nowH=new Date(Date.now()+3600000).getUTCHours(),lh=luckyHourNum();
  var live=nowH===lh;
  var m=modal('<h3 style="color:#6ee7b7;text-align:center">🎡 Bot Lucky Hour</h3>'+
   '<p style="text-align:center;font-size:20px">'+(live?'🎉 <b style="color:#fcd34d">Lucky Hour dey LIVE now!</b>':'Today Lucky Hour na <b>'+lh+':00 Lagos</b>')+'</p>'+
   '<p class="muted" style="text-align:center">For Lucky Hour, collect bonus money from bot.</p>'+
   '<button class="btn" id="luckyBtn" style="width:100%" '+(live?'':'disabled')+'>'+(live?'Collect Lucky Hour bonus':'Come back '+lh+':00')+'</button>'+closeBtn());
  if(live)m.querySelector('#luckyBtn').onclick=async function(){
    this.disabled=true;var amt=await claim('luckyhour','Lucky Hour bonus');
    if(!amt)this.disabled=false;};
}

/* 8. Welcome tour */
function welcomeTour(){
  var steps=[
    ['👋 Welcome to New Yearizzy!','Free game. First 100 people collect ₦20,000,000 welcome bonus.'],
    ['📱 Your phone na everything','Tap pink phone: Bets, Games, Wallet, Messages and all mini apps dey inside.'],
    ['🎆 January dey hot','Money rain till Jan 7, daily calendar, Lucky Envelope 福, tournament and streak.'],
    ['🤖 Yamizzy Bot dey help','Daily booking code, money drops, bot gifts and announcements — check Bot apps for phone.'],
    ['👥 Bring your people','Invite friends, challenge dem PvP/Whot, send gifts and chop money.']
  ];
  var i=0;
  var m=modal('<div id="welcomeBody"></div>'+closeBtn());
  function show(){
    m.querySelector('#welcomeBody').innerHTML='<h3 style="color:#6ee7b7;text-align:center">'+steps[i][0]+'</h3>'+
     '<p style="text-align:center">'+steps[i][1]+'</p>'+
     '<p class="muted" style="text-align:center">'+(i+1)+' / '+steps.length+'</p>'+
     '<button class="btn" id="welcomeNext" style="width:100%">'+(i<steps.length-1?'Next →':'Start play 🎮')+'</button>';
    m.querySelector('#welcomeNext').onclick=function(){
      if(i<steps.length-1){i++;show()}
      else{localStorage.setItem('bot_welcomed_'+username(),'1');m.remove();fx(4)}};
  }
  show();
}

/* 9. Bot stats */
async function botStats(){
  var m=modal('<h3 style="color:#6ee7b7">📊 Bot Daily Stats</h3><div id="botStatsBody">Dey load...</div>'+closeBtn());
  var players=[],matches=[],feed=[];
  try{var p=await vault.players();players=(p&&p.data)||p||[]}catch(e){}
  try{matches=(await vault.listMatches()||[]).filter(function(x){return !x.result})}catch(e){}
  try{feed=await vault.activityFeed()||[]}catch(e){}
  var top=players.slice().sort(function(a,b){return (+b.total_sent||0)-(+a.total_sent||0)})[0];
  m.querySelector('#botStatsBody').innerHTML=
   '<div class="jan-row"><span>👥 Players</span><b>'+players.length+'</b></div>'+
   '<div class="jan-row"><span>⚽ Open matches</span><b>'+matches.length+'</b></div>'+
   '<div class="jan-row"><span>🔥 Recent activity</span><b>'+feed.length+'</b></div>'+
   '<div class="jan-row"><span>🎡 Lucky Hour today</span><b>'+luckyHourNum()+':00 Lagos</b></div>'+
   (top?'<div class="jan-row"><span>👑 Biggest sender</span><b>@'+esc(top.username)+' · '+fmtN(top.total_sent)+'</b></div>':'')+
   '<p class="muted" style="font-size:12px">Bot dey run fixtures every hour, preset winners, settle and pay automatically.</p>';
}

var tries=0;
var boot=setInterval(function(){
  tries++;
  if(build()){
    clearInterval(boot);
    if(!localStorage.getItem('bot_welcomed_'+username())){
      setTimeout(function(){if(!localStorage.getItem('bot_welcomed_'+username()))welcomeTour()},2500);
    }
  }
  if(tries>120)clearInterval(boot);
},500);
})();
