/* January pack: calendar, crown board, Ludo, Whot PvP, party room, badges,
   win card, push setup, birthday club, January shop. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return typeof window.fmt==='function'?window.fmt(n):'₦'+Math.round(+n||0).toLocaleString()}
function toastN(m,t){if(typeof window.toast==='function')window.toast(m,t||'info')}
function username(){return window.__vaultName||'player'}
function todayLagos(){return new Date(Date.now()+3600000).toISOString().slice(0,10)}
function modal(html){
  if(window.__nyModal)return window.__nyModal(html);
  var m=document.createElement('div');m.className='ny-modal';
  m.innerHTML='<div class="ny-box" style="text-align:left">'+html+'</div>';
  m.addEventListener('click',function(e){if(e.target===m)m.remove()});
  document.body.appendChild(m);return m}
function closeBtn(){return '<button class="ghost" onclick="this.closest(\'.ny-modal\').remove()" style="margin-top:12px">Close</button>'}
function fx(n){if(window.nyFireworks)nyFireworks(n||3);if(window.nyCoinRain)nyCoinRain(24)}

var css=document.createElement('style');
css.textContent=[
'#janPack{margin-top:12px;border:2px solid rgba(167,139,250,.7)}',
'#janPack h3{color:#fcd34d;text-align:center}',
'.jan-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}',
'.jan-grid button{min-height:50px}',
'.jan-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:10px}',
'.jan-day{padding:10px 2px;text-align:center;border-radius:10px;background:rgba(255,255,255,.07);font-size:13px}',
'.jan-day.done{background:linear-gradient(160deg,#f59e0b,#db2777);color:#fff;font-weight:800}',
'.jan-day.today{outline:2px solid #fcd34d}',
'.ludo-track{display:grid;grid-template-columns:repeat(8,1fr);gap:5px;margin:12px 0}',
'.ludo-cell{min-height:42px;border-radius:10px;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-size:20px}',
'.jan-row{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)}',
'.jan-shop{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}',
'.jan-item{padding:12px;border:1px solid rgba(252,211,77,.35);border-radius:14px;text-align:center}'
].join('\n');document.head.appendChild(css);

function build(){
  if(document.getElementById('janPack'))return true;
  var anchor=document.getElementById('ny2027')||document.getElementById('homeBanner');
  if(!anchor||!window.__vaultName)return false;
  var sec=document.createElement('section');sec.id='janPack';sec.className='card';
  sec.innerHTML='<h3>🎉 January Pack</h3><p class="muted" style="text-align:center">All January features dey inside your phone 📱 — tap phone, open mini app.</p><div style="text-align:center;margin-top:8px"><button class="btn" onclick="openPhone()">📱 Open phone</button></div><div style="display:none">'+
   '<div class="jan-grid">'+
   '<button class="btn" data-jan="cal">📅 Daily Calendar</button>'+
   '<button class="btn" data-jan="crown">👑 King/Queen of January</button>'+
   '<button class="btn" data-jan="ludo">🎲 Ludo vs Computer</button>'+
   '<button class="btn" data-jan="whot">🃏 Whot vs Friends</button>'+
   '<button class="ghost" data-jan="party">🎤 Voice Party Room</button>'+
   '<button class="ghost" data-jan="badges">🏆 My Badges</button>'+
   '<button class="ghost" data-jan="wincard">📸 Win Card</button>'+
   '<button class="ghost" data-jan="push">🔔 Push Notifications</button>'+
   '<button class="ghost" data-jan="birthday">🎂 Birthday Club</button>'+
   '<button class="ghost" data-jan="shop">🛍️ January Shop</button>'+
   '</div></div>';
  anchor.parentNode.insertBefore(sec,anchor.nextSibling);
  addPhoneApps();
  sec.querySelectorAll('[data-jan]').forEach(function(b){b.onclick=function(){open(b.getAttribute('data-jan'))}});
  return true;
}
var PHONE_APPS=[
 ['🧧','Envelope',function(){window.__nyApps&&__nyApps.envelope()}],
 ['🎆','Fireworks',function(){window.__nyApps&&__nyApps.tap()}],
 ['🖼️','2027 Frame',function(){window.__nyApps&&__nyApps.frame()}],
 ['📜','Resolutions',function(){if(window.closePhone)closePhone();window.__nyApps&&__nyApps.reswall()}],
 ['📅','Calendar',function(){calendar()}],
 ['👑','Crown',function(){crown()}],
 ['🎲','Ludo',function(){ludo()}],
 ['🃏','Whot',function(){whot()}],
 ['🎤','Party',function(){party()}],
 ['🏆','Badges',function(){badges()}],
 ['📸','Win Card',function(){winCard()}],
 ['🔔','Push',function(){pushSetup()}],
 ['🎂','Birthday',function(){birthday()}],
 ['🛍️','Jan Shop',function(){shop()}]
];
function addPhoneApps(){
  var grid=document.querySelector('#phoneMenu .appgrid');
  if(!grid||grid.querySelector('[data-janphone]'))return;
  PHONE_APPS.forEach(function(app,i){
    var b=document.createElement('button');
    b.setAttribute('data-keep','1');b.setAttribute('data-janphone','1');
    b.innerHTML='<span class="ai" style="background:'+['#fde68a','#fecaca','#ddd6fe','#bbf7d0','#fbcfe8','#bae6fd'][i%6]+'">'+app[0]+'</span>'+app[1];
    b.onclick=function(){app[2]()};
    grid.appendChild(b);
  });
}
function open(kind){
  ({cal:calendar,crown:crown,ludo:ludo,whot:whot,party:party,badges:badges,
    wincard:winCard,push:pushSetup,birthday:birthday,shop:shop}[kind]||function(){})();
}

/* 1. Daily login calendar (January streak) */
async function calendar(){
  var m=modal('<h3 style="color:#fcd34d">📅 January Daily Calendar</h3><p class="muted">Claim every day. Reward grow as streak grow, miss one day e reset.</p><div id="janCal">Dey load...</div>'+closeBtn());
  var st=null;try{st=await vault.streakStatus()}catch(e){}
  var today=+todayLagos().slice(8,10),claimedDays=[];
  try{claimedDays=JSON.parse(localStorage.getItem('jan_claimed_'+username())||'[]')}catch(e){}
  var html='<div class="jan-cal">';
  for(var d=1;d<=31;d++){
    var done=claimedDays.indexOf(d)>=0;
    html+='<div class="jan-day'+(done?' done':'')+(d===today?' today':'')+'">'+d+(done?'<br>✅':d===today?'<br>🎁':'')+'</div>';
  }
  html+='</div>';
  if(st)html+='<p style="margin-top:10px">Streak: <b>'+(st.streak||0)+' day(s)</b>'+(st.claimed_today?' · Today don claim ✅':' · Today reward dey wait 🎁')+'</p>';
  html+='<button class="btn" id="janClaim" style="width:100%">🎁 Claim today</button>';
  m.querySelector('#janCal').innerHTML=html;
  m.querySelector('#janClaim').onclick=async function(){
    this.disabled=true;
    try{var r=await vault.claimStreak();
      var amt=(r&&r.amount)||r;
      if(claimedDays.indexOf(today)<0){claimedDays.push(today);localStorage.setItem('jan_claimed_'+username(),JSON.stringify(claimedDays))}
      toastN('January streak claim: '+fmtN(amt)+' 🎉','success');fx(4);
      if(typeof window.refresh==='function')refresh();
      m.remove();calendar();
    }catch(e){toastN(e.message,'error');this.disabled=false}
  };
}

/* 2. King/Queen of January */
async function crown(){
  var m=modal('<h3 style="color:#fcd34d">👑 King/Queen of January</h3><p class="muted">First Week tournament points + PvP wins. Top player wear crown.</p><div id="janCrown">Dey load...</div>'+closeBtn());
  var tourn=null,pvp=[];
  try{tourn=await vault.tournamentBoard()}catch(e){}
  try{pvp=await vault.pvpLeaderboard()||[]}catch(e){}
  var rows=(tourn&&(tourn.board||tourn.rows||tourn.leaderboard))||[];
  var html='';
  if(rows.length){
    html+='<h4>🏆 Tournament board</h4>'+rows.slice(0,10).map(function(r,i){
      return '<div class="jan-row"><span>'+(i===0?'👑 ':i+1+'. ')+'@'+esc(r.username||r.name||'')+'</span><b>'+fmtN(r.points||r.total_sent||r.score||0)+'</b></div>'}).join('');
  }else html+='<p class="muted">Tournament board never get points yet — send gift/chop money make your name enter.</p>';
  if(pvp.length){
    html+='<h4 style="margin-top:14px">⚔️ PvP kings/queens</h4>'+pvp.slice(0,10).map(function(r,i){
      return '<div class="jan-row"><span>'+(i===0?'👑 ':i+1+'. ')+'@'+esc(r.username||r.name||'')+'</span><b>'+(r.wins||0)+' win(s)</b></div>'}).join('');
  }
  m.querySelector('#janCrown').innerHTML=html;
}

/* 3. Ludo vs Computer — race to 30, capture sends rival back. */
function ludo(){
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🎲 Ludo vs Computer</h3>'+
   '<p class="muted" style="text-align:center">First reach house (30) win. Land on rival, send am back to start. Roll 6, roll again.</p>'+
   '<div class="ludo-track" id="ludoTrack"></div>'+
   '<p id="ludoMsg" style="text-align:center">Your turn. Roll dice!</p>'+
   '<div style="text-align:center"><button class="btn" id="ludoRoll" style="font-size:20px">🎲 Roll</button></div>'+closeBtn());
  var me=0,cpu=0,over=false;
  function draw(){
    var cells='';
    for(var i=0;i<=30;i++){
      var t=i===0?'🏁':i===30?'🏠':'';
      if(me===i&&cpu===i)t='🟢🔴';else if(me===i)t='🟢';else if(cpu===i)t='🔴';
      cells+='<div class="ludo-cell" title="'+i+'">'+t+'</div>';
    }
    m.querySelector('#ludoTrack').innerHTML=cells;
  }
  function msg(t){m.querySelector('#ludoMsg').innerHTML=t}
  async function finish(won){
    over=true;draw();
    if(won){msg('<b style="color:#4ade80;font-size:20px">🎉 You reach house first — you win!</b>');fx(5);
      try{var amt=await vault.claimGameWin('ludo');msg('<b style="color:#4ade80;font-size:20px">🎉 You win '+fmtN(amt)+'!</b>');
        if(typeof window.refresh==='function')refresh();
      }catch(e){msg('You win game 🎉 '+(e.message||''))}
    }else msg('<b>Computer reach house first. Rematch?</b>');
    m.querySelector('#ludoRoll').textContent='↻ Play again';
    m.querySelector('#ludoRoll').onclick=function(){m.remove();ludo()};
  }
  draw();
  m.querySelector('#ludoRoll').onclick=function(){
    if(over)return;
    var btn=this;btn.disabled=true;
    var roll=1+Math.floor(Math.random()*6);
    me=Math.min(30,me+roll);
    var note='You roll <b>'+roll+'</b> → position '+me+'. ';
    if(me===cpu&&me>0&&me<30){cpu=0;note+='💥 You capture computer, send am back! '}
    draw();
    if(me>=30){finish(true);return}
    if(roll===6){msg(note+'Six! Roll again 🎲');btn.disabled=false;return}
    msg(note+'Computer dey roll...');
    setTimeout(function(){
      var r2=1+Math.floor(Math.random()*6);
      cpu=Math.min(30,cpu+r2);
      var n2='Computer roll <b>'+r2+'</b> → position '+cpu+'. ';
      if(cpu===me&&cpu>0&&cpu<30){me=0;n2+='💥 Computer capture you! Back to start. '}
      draw();
      if(cpu>=30){finish(false);return}
      if(r2===6){msg(n2+'Computer roll six again...');
        setTimeout(function(){btn.disabled=false;msg(n2+'Your turn — roll!')},700);
      }else{msg(n2+'Your turn — roll!');btn.disabled=false}
    },750);
  };
}

/* 4. Whot vs Friends — quick score match, wager through PvP Arena backend. */
function whotScore(){
  /* 5 rounds: pick matching shape/number from 3 cards. Returns 0-5. */
  return new Promise(function(resolve){
    var shapes=['●','▲','■','★','✚'],score=0,round=0;
    var m=modal('<h3 style="color:#fcd34d;text-align:center">🃏 Whot</h3><div id="whotBody"></div>');
    function next(){
      if(round>=5){m.remove();resolve(score);return}
      round++;
      var target={s:shapes[Math.floor(Math.random()*5)],n:1+Math.floor(Math.random()*14)};
      var cards=[{s:target.s,n:1+Math.floor(Math.random()*14)}];
      while(cards.length<3)cards.push({s:shapes[Math.floor(Math.random()*5)],n:1+Math.floor(Math.random()*14)});
      cards.sort(function(){return Math.random()-.5});
      m.querySelector('#whotBody').innerHTML=
       '<p style="text-align:center">Round '+round+'/5 · Score '+score+'</p>'+
       '<p style="text-align:center;font-size:22px">Play card wey match <b style="color:#fcd34d">'+target.s+' or '+target.n+'</b></p>'+
       '<div style="display:flex;gap:8px;justify-content:center;margin:14px 0">'+
       cards.map(function(c,i){return '<button class="btn" data-whot="'+i+'" style="font-size:24px;padding:18px 14px">'+c.s+'<br>'+c.n+'</button>'}).join('')+
       '</div><p class="muted" style="text-align:center">No matching card? Tap any — e go miss.</p>';
      m.querySelectorAll('[data-whot]').forEach(function(b){b.onclick=function(){
        var c=cards[+b.getAttribute('data-whot')];
        if(c.s===target.s||c.n===target.n){score++;toastN('Sharp! Card match 🃏','success')}
        else toastN('E no match. Next round.','error');
        next();
      }});
    }
    next();
  });
}
async function whot(){
  var m=modal('<h3 style="color:#fcd34d">🃏 Whot vs Friends</h3>'+
   '<p class="muted">Play your 5 rounds first, score hide. Friend accept and play im own — higher score chop wager.</p>'+
   '<label>Friend username</label><input id="whotOpp" placeholder="username" style="width:100%;margin:6px 0">'+
   '<label>Stake (₦10,000 – ₦10,000,000)</label><input id="whotStake" type="number" value="100000" style="width:100%;margin:6px 0">'+
   '<button class="btn" id="whotStart" style="width:100%">▶ Play my rounds & challenge</button>'+
   '<h4 style="margin-top:16px">Open Whot challenges</h4><div id="whotList">Dey load...</div>'+closeBtn());
  async function loadList(){
    var rows=[];try{rows=(await vault.listPvp()||[]).filter(function(c){return c.game==='whot'})}catch(e){try{rows=(await vault.listPvpGames()||[]).filter(function(c){return c.game==='whot'})}catch(e2){}}
    var el=m.querySelector('#whotList');if(!el)return;
    el.innerHTML=rows.length?rows.map(function(c){
      return '<div class="jan-row"><span>@'+esc(c.challenger_name)+' vs @'+esc(c.opponent_name)+' · '+fmtN(c.stake)+' · '+esc(c.status)+'</span>'+
      (c.status==='open'&&!c.mine?'<button class="btn" data-whotacc="'+c.id+'">Play</button>':'')+'</div>'}).join('')
      :'<p class="muted">No Whot challenge yet. Start one!</p>';
    el.querySelectorAll('[data-whotacc]').forEach(function(b){b.onclick=async function(){
      var score=await whotScore();
      try{var r=await vault.respondPvpGame(+b.getAttribute('data-whotacc'),true,score);
        toastN('Whot done — score '+score+'/5 🃏','success');fx(3);
        if(typeof window.refresh==='function')refresh();loadList();
      }catch(e){toastN(e.message,'error')}
    }});
  }
  loadList();
  m.querySelector('#whotStart').onclick=async function(){
    var opp=m.querySelector('#whotOpp').value.trim().replace(/^@/,'');
    var stake=+m.querySelector('#whotStake').value;
    if(!opp){toastN('Enter friend username.','error');return}
    if(!(stake>=10000&&stake<=10000000)){toastN('Stake na ₦10,000 to ₦10,000,000.','error');return}
    var score=await whotScore();
    try{await vault.createPvpGame(opp,'whot',stake,score);
      toastN('Whot challenge sent to @'+opp+' — your score '+score+'/5 hide 🃏','success');fx(3);
      if(typeof window.refresh==='function')refresh();loadList();
    }catch(e){toastN(e.message,'error')}
  };
}

/* 5. Voice Party Room — lounge voice + DJ queue + party beat. */
function party(){
  var queue=[];try{queue=JSON.parse(localStorage.getItem('jan_dj_queue')||'[]')}catch(e){}
  var m=modal('<h3 style="color:#fcd34d">🎤 Voice Party Room</h3>'+
   '<p class="muted">Shout, drop voice note for Players Lounge, queue songs for party.</p>'+
   '<div style="display:flex;gap:6px"><input id="partyMsg" maxlength="200" placeholder="Party shout..." style="flex:1"><button class="btn" id="partySend">Shout</button></div>'+
   '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn" id="partyVoice" style="flex:1">🎤 Voice note (2 min)</button>'+
   '<button class="ghost" id="partyBeat" style="flex:1">🥁 Party beat</button></div>'+
   '<h4 style="margin-top:16px">🎧 DJ queue</h4>'+
   '<div style="display:flex;gap:6px"><input id="djSong" placeholder="Song name — artist" style="flex:1"><button class="btn" id="djAdd">Add</button></div>'+
   '<div id="djList" style="margin-top:8px"></div>'+
   '<h4 style="margin-top:16px">📣 Latest lounge</h4><div id="partyFeed">Dey load...</div>'+closeBtn());
  function drawQueue(){
    m.querySelector('#djList').innerHTML=queue.length?queue.map(function(s,i){
      return '<div class="jan-row"><span>'+(i+1)+'. 🎵 '+esc(s)+'</span><button class="ghost" data-djdel="'+i+'">✕</button></div>'}).join('')
      :'<p class="muted">Queue empty. Add first song!</p>';
    m.querySelectorAll('[data-djdel]').forEach(function(b){b.onclick=function(){
      queue.splice(+b.getAttribute('data-djdel'),1);
      localStorage.setItem('jan_dj_queue',JSON.stringify(queue));drawQueue()}});
  }
  drawQueue();
  m.querySelector('#djAdd').onclick=function(){
    var v=m.querySelector('#djSong').value.trim();if(!v)return;
    queue.push(v);localStorage.setItem('jan_dj_queue',JSON.stringify(queue));
    m.querySelector('#djSong').value='';drawQueue();toastN('Song enter DJ queue 🎧','success')};
  async function loadFeed(){
    var rows=[];try{rows=(await vault.listLounge()||[]).slice(-8).reverse()}catch(e){}
    var el=m.querySelector('#partyFeed');if(!el)return;
    el.innerHTML=rows.length?rows.map(function(r){
      return '<div class="jan-row"><span><b>@'+esc(r.username||'')+'</b> '+(r.kind==='voice'?'🎤 voice note':esc(r.body||''))+'</span></div>'}).join('')
      :'<p class="muted">Lounge quiet. Start party!</p>';
  }
  loadFeed();
  m.querySelector('#partySend').onclick=async function(){
    var v=m.querySelector('#partyMsg').value.trim();if(!v)return;
    try{await vault.postLounge(v,'text');m.querySelector('#partyMsg').value='';fx(2);loadFeed()}
    catch(e){toastN(e.message,'error')}};
  var rec=null,chunks=[];
  m.querySelector('#partyVoice').onclick=async function(){
    var btn=this;
    if(rec&&rec.state==='recording'){rec.stop();btn.textContent='🎤 Voice note (2 min)';return}
    try{
      var stream=await navigator.mediaDevices.getUserMedia({audio:true});
      rec=new MediaRecorder(stream,{audioBitsPerSecond:16000});chunks=[];
      rec.ondataavailable=function(e){chunks.push(e.data)};
      rec.onstop=function(){
        stream.getTracks().forEach(function(t){t.stop()});
        var blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});
        if(blob.size>900000){toastN('Voice note too big','error');return}
        var rd=new FileReader();
        rd.onload=async function(){try{await vault.postLounge(rd.result,'voice');
          toastN('Voice note sent 🎤','success');loadFeed()}catch(e){toastN(e.message,'error')}};
        rd.readAsDataURL(blob);
      };
      rec.start();btn.textContent='⏹️ Stop recording';
      setTimeout(function(){if(rec&&rec.state==='recording'){rec.stop();btn.textContent='🎤 Voice note (2 min)'}},120000);
    }catch(e){toastN('Microphone permission needed for voice note','error')}
  };
  var beatOn=false,beatTimer=null,actx=null;
  m.querySelector('#partyBeat').onclick=function(){
    if(beatOn){clearInterval(beatTimer);beatOn=false;this.textContent='🥁 Party beat';return}
    try{
      actx=actx||new (window.AudioContext||window.webkitAudioContext)();
      var step=0;
      var play=function(){
        var o=actx.createOscillator(),g=actx.createGain();
        o.connect(g);g.connect(actx.destination);
        o.frequency.value=step%4===0?120:step%2?800:400;
        g.gain.setValueAtTime(.18,actx.currentTime);
        g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+.16);
        o.start();o.stop(actx.currentTime+.17);step++;
      };
      play();beatTimer=setInterval(play,300);beatOn=true;this.textContent='⏹️ Stop beat';fx(2);
    }catch(e){toastN('Beat no gree play for this phone.','error')}
  };
}

/* 6. Achievement badges */
async function badges(){
  var m=modal('<h3 style="color:#fcd34d">🏆 My Badges</h3><div id="janBadges">Dey load...</div>'+closeBtn());
  var me=window.me||{},pvp={};
  try{pvp=await vault.myPvpProfile()||{}}catch(e){}
  var sent=+me.total_sent||0,recv=+me.total_received||0;
  var list=[
    ['🎲 First Player',true,'Enter New Yearizzy'],
    ['💸 Big Sender',sent>=1000000,'Send ₦1M total'],
    ['👑 Odogwu Sender',sent>=100000000,'Send ₦100M total'],
    ['🎁 Chop Money Receiver',recv>0,'Receive money/gift'],
    ['🩸 First Blood',(pvp.wins||0)>=1,'Win 1 PvP'],
    ['🎯 Sharp Shooter',(pvp.wins||0)>=5,'Win 5 PvP'],
    ['🔥 PvP King/Queen',(pvp.wins||0)>=10,'Win 10 PvP'],
    ['💰 Money Maker',(pvp.won||0)>=50000000,'Win ₦50M for PvP'],
    ['📅 January Regular',!!localStorage.getItem('jan_claimed_'+username()),'Claim January calendar'],
    ['🧧 Envelope Opener',Object.keys(localStorage).some(function(k){return k.indexOf('ny_env_'+username())===0}),'Open Lucky Envelope']
  ];
  m.querySelector('#janBadges').innerHTML=list.map(function(b){
    return '<div class="jan-row"><span style="'+(b[1]?'':'opacity:.45')+'">'+b[0]+'<br><small class="muted">'+b[2]+'</small></span><b>'+(b[1]?'✅':'🔒')+'</b></div>'}).join('');
}

/* 7. Win card generator */
function winCard(){
  var m=modal('<h3 style="color:#fcd34d">📸 Win Card</h3>'+
   '<label>Wetin you win?</label><input id="wcWhat" value="Big win for New Yearizzy!" maxlength="60" style="width:100%;margin:6px 0">'+
   '<label>Amount (₦)</label><input id="wcAmt" type="number" value="1000000" style="width:100%;margin:6px 0">'+
   '<button class="btn" id="wcMake" style="width:100%">Make my win card</button>'+closeBtn());
  m.querySelector('#wcMake').onclick=function(){
    var what=m.querySelector('#wcWhat').value.trim()||'Big win!';
    var amt=+m.querySelector('#wcAmt').value||0;
    var c=document.createElement('canvas');c.width=1080;c.height=1350;
    var x=c.getContext('2d'),g=x.createLinearGradient(0,0,1080,1350);
    g.addColorStop(0,'#2e1065');g.addColorStop(1,'#db2777');
    x.fillStyle=g;x.fillRect(0,0,1080,1350);
    x.strokeStyle='#fcd34d';x.lineWidth=16;x.strokeRect(36,36,1008,1278);
    x.textAlign='center';x.font='150px sans-serif';x.fillText('🏆',540,330);
    x.fillStyle='#fcd34d';x.font='bold 84px Georgia,serif';x.fillText('I WIN!',540,500);
    x.fillStyle='#fff';x.font='bold 96px sans-serif';x.fillText(fmtN(amt),540,660);
    x.font='48px sans-serif';x.fillStyle='#ede9fe';
    var words=what.split(' '),line='',y=790;
    words.forEach(function(w){if((line+' '+w).length>26){x.fillText(line,540,y);y+=62;line=w}else line=line?line+' '+w:w});
    if(line)x.fillText(line,540,y);
    x.fillStyle='#fcd34d';x.font='bold 56px sans-serif';
    x.fillText('@'+username()+' · New Yearizzy',540,1080);
    x.font='bold 52px sans-serif';x.fillText('is.gd/4513uU',540,1180);
    c.toBlob(async function(blob){
      if(!blob)return;
      var file=new File([blob],'new-yearizzy-win.png',{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        try{await navigator.share({files:[file],title:'I win for New Yearizzy!'});fx(4);return}catch(e){if(e.name==='AbortError')return}
      }
      var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='new-yearizzy-win.png';a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href)},4000);
      toastN('Win card don download 📸','success');fx(4);
    },'image/png');
  };
}

/* 8. Push notifications setup */
async function pushSetup(){
  var m=modal('<h3 style="color:#fcd34d">🔔 Push Notifications</h3>'+
   '<p class="muted">Get alert for friend request, PvP challenge and new money — even when game close.</p>'+
   '<p id="pushState">Dey check...</p>'+
   '<button class="btn" id="pushOn" style="width:100%">🔔 Turn on push</button>'+closeBtn());
  var state=m.querySelector('#pushState');
  if(!('serviceWorker' in navigator)||!('PushManager' in window)){
    state.textContent='This browser no support push. Page-open alerts still dey work with 🔔 On for top.';
    m.querySelector('#pushOn').disabled=true;return;
  }
  state.textContent='Permission now: '+Notification.permission;
  m.querySelector('#pushOn').onclick=async function(){
    this.disabled=true;
    try{
      var perm=await Notification.requestPermission();
      if(perm!=='granted'){state.textContent='Permission no grant. Page-open alerts still dey.';this.disabled=false;return}
      var reg=await navigator.serviceWorker.ready;
      var sub=await reg.pushManager.getSubscription();
      if(!sub){
        /* VAPID public key is set by admin after push SQL + key setup. */
        var key=localStorage.getItem('jan_vapid_public');
        if(!key)throw new Error('Push server never switch on yet — permission don save, page-open alerts dey work. Admin go finish server setup.');
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      }
      try{await vault.savePushSubscription(JSON.stringify(sub))}catch(e){}
      localStorage.setItem('jan_push_sub',JSON.stringify(sub));
      state.textContent='✅ Push don on for this phone.';
      reg.showNotification('New Yearizzy 🎆',{body:'Push don work, Yami! Alerts go reach you.',icon:'/api/icon-192'});
      fx(3);
    }catch(e){state.textContent=e.message||'Push no gree on.';this.disabled=false}
  };
}

/* 9. Birthday club */
function birthday(){
  var me=window.me||{};
  var m=modal('<h3 style="color:#fcd34d">🎂 Birthday Club</h3>'+
   '<p class="muted">Set your birthday. For your day, collect birthday money and friends fit gift you.</p>'+
   '<input id="bdayIn" type="date" style="width:100%;margin:8px 0" value="'+(me.birthday?'2000-'+esc(me.birthday):'')+'">'+
   '<button class="btn" id="bdaySave" style="width:100%">Save birthday</button>'+
   '<button class="ghost" id="bdayClaim" style="width:100%;margin-top:8px">🎁 Collect birthday money</button>'+
   '<p id="bdayMsg" style="margin-top:8px"></p>'+closeBtn());
  m.querySelector('#bdaySave').onclick=async function(){
    var v=m.querySelector('#bdayIn').value;
    if(!v){toastN('Pick date first.','error');return}
    try{await vault.updateProfile({birthday:v.slice(5)});
      if(window.me)me.birthday=v.slice(5);
      toastN('Birthday saved 🎂','success');fx(2);
    }catch(e){toastN(e.message,'error')}
  };
  m.querySelector('#bdayClaim').onclick=async function(){
    var b=(window.me&&me.birthday)||'';
    var today=todayLagos().slice(5);
    var msg=m.querySelector('#bdayMsg');
    if(!b){msg.textContent='Save your birthday first.';return}
    if(b!==today){msg.textContent='Your birthday na '+b+' — money go open that day 🎂';return}
    var key='jan_bday_'+username()+'_'+todayLagos().slice(0,4);
    if(localStorage.getItem(key)){msg.textContent='You don collect this year birthday money already 🎂';return}
    this.disabled=true;
    try{var amt=await vault.claimGameWin('birthday');
      localStorage.setItem(key,'1');
      msg.innerHTML='<b style="color:#4ade80">Happy birthday! 🎂 '+fmtN(amt)+'</b>';fx(6);
      if(typeof window.refresh==='function')refresh();
    }catch(e){msg.textContent=e.message;this.disabled=false}
  };
}

/* 10. January shop */
var JAN_ITEMS=[
  ['champagne-pop','🍾','Champagne pop',300000],
  ['fireworks-pack','🎆','Fireworks pack',150000],
  ['glasses-2027','🕶️','2027 glasses',202700],
  ['gold-chain-2027','⛓️','2027 gold chain',1500000],
  ['lucky-charm-2027','🍀','Lucky charm 2027',202700],
  ['aso-ebi','👘','New Year aso-ebi',400000],
  ['soft-life-hamper','🧺','Soft life hamper',750000],
  ['first-class-2027','✈️','First class ticket 2027',3000000]
];
function shop(){
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🛍️ January Shop</h3>'+
   '<p class="muted" style="text-align:center">Tap item, pick friend, send am as gift.</p>'+
   '<div class="jan-shop">'+JAN_ITEMS.map(function(it){
     return '<div class="jan-item"><div style="font-size:42px">'+it[1]+'</div><b>'+it[2]+'</b><br>'+fmtN(it[3])+
      '<br><button class="btn" data-janshop="'+it[0]+'" style="margin-top:8px">Send gift</button></div>'}).join('')+
   '</div>'+closeBtn());
  m.querySelectorAll('[data-janshop]').forEach(function(b){b.onclick=function(){
    m.remove();
    if(typeof window.openSend==='function')openSend({giftId:b.getAttribute('data-janshop')});
    else toastN('Open Gift shop for phone menu.','error');
  }});
}

var tries=0;
var boot=setInterval(function(){tries++;if(build()||tries>120)clearInterval(boot)},500);
})();
