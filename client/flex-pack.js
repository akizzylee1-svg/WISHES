/* Flex pack: slots, jackpot, scratch, guess song, flex wall, squad,
   gift bomb, rain hour, predictor, red envelope. All inside phone. */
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
    toastN((msg||'Money don enter')+': '+fmtN(amt)+' 🎉','success');fx(4);
    if(typeof window.refresh==='function')refresh();return amt;
  }catch(e){toastN(e.message,'error');return null}
}
async function allPlayers(){
  var p=await vault.players();var rows=(p&&p.data)||p||[];
  return rows.filter(function(r){return r&&r.username});
}
function playerPicker(m,boxId,onPick){
  var box=m.querySelector('#'+boxId);
  box.innerHTML='<input id="'+boxId+'Q" placeholder="Search username" style="width:100%">'+
   '<div id="'+boxId+'R" style="margin-top:8px"></div>';
  var q=box.querySelector('#'+boxId+'Q'),r=box.querySelector('#'+boxId+'R'),cache=null;
  q.oninput=async function(){
    var v=q.value.trim().toLowerCase();
    if(v.length<2){r.innerHTML='<p class="muted">Type at least 2 letters.</p>';return}
    if(!cache){try{cache=await allPlayers()}catch(e){cache=[]}}
    var hits=cache.filter(function(x){return x.username.toLowerCase().indexOf(v)>-1&&
      x.username.toLowerCase()!==username().toLowerCase()}).slice(0,8);
    r.innerHTML=hits.length?hits.map(function(x,i){
      return '<button class="btn" data-pick="'+i+'" style="width:100%;margin:4px 0">@'+esc(x.username)+'</button>'}).join('')
      :'<p class="muted">No player found.</p>';
    r.querySelectorAll('[data-pick]').forEach(function(b){
      b.onclick=function(){onPick(hits[+b.getAttribute('data-pick')])}});
  };
}

/* Phone apps */
var APPS=[
 ['🎰','Slots',slots],['💎','Jackpot',jackpot],
 ['🪙','Scratch',scratch],['🎵','Guess Song',guessSong],
 ['📸','Flex Wall',flexWall],['👥','Squad',squad],
 ['🎁','Gift Bomb',giftBomb],['🌧️','Rain Hour',rainHour],
 ['⚽','Predictor',predictor],['🧧','Red Envelope',redEnvelope]
];
function build(){
  if(!window.__vaultName)return false;
  var grid=document.querySelector('#phoneMenu .appgrid');
  if(!grid)return false;
  if(!grid.querySelector('[data-flexphone]')){
    APPS.forEach(function(app,i){
      var b=document.createElement('button');
      b.setAttribute('data-keep','1');b.setAttribute('data-flexphone','1');
      b.innerHTML='<span class="ai" style="background:'+['#fde68a','#bae6fd','#fecaca','#ddd6fe','#fbcfe8','#bbf7d0'][i%6]+'">'+app[0]+'</span>'+app[1];
      b.onclick=function(){app[2]()};
      grid.appendChild(b);
    });
  }
  return true;
}
window.flexSlots=slots;window.flexJackpot=jackpot;

/* 1 + 2. Slots / Jackpot */
function spinEngine(kind){
  var isJack=kind==='jackpot';
  var syms=isJack?['7️⃣','💎','👑','🍀','⭐','🎆']:['🍒','🍋','🔔','💎','⭐','福'];
  var m=modal('<h3 style="color:#fcd34d;text-align:center">'+(isJack?'💎 Jackpot':'🎰 Slots')+'</h3>'+
   (isJack?'<p style="text-align:center;font-size:22px">Prize: <b style="color:#fcd34d">₦2,000,000</b></p>'+
     '<p class="muted" style="text-align:center">Land 7️⃣ 7️⃣ 7️⃣ carry the jackpot. One jackpot win per day.</p>'
    :'<p class="muted" style="text-align:center">Match 3 same symbols win ₦100,000. Up to 3 wins a day.</p>')+
   '<div id="spinReels" style="display:flex;justify-content:center;gap:10px;font-size:56px;margin:16px 0">'+
   '<span>❓</span><span>❓</span><span>❓</span></div>'+
   '<p id="spinMsg" style="text-align:center"></p>'+
   '<button class="btn" id="spinBtn" style="width:100%">SPIN</button>'+closeBtn());
  m.querySelector('#spinBtn').onclick=async function(){
    var btn=this;btn.disabled=true;
    var reels=m.querySelectorAll('#spinReels span'),msg=m.querySelector('#spinMsg');
    msg.textContent='';
    var final=[0,0,0].map(function(){return syms[Math.floor(Math.random()*syms.length)]});
    /* Keep wins exciting but not every spin: slots ~1 in 6, jackpot 777 rare. */
    var roll=Math.random();
    if(!isJack&&roll<0.16){var s=syms[Math.floor(Math.random()*syms.length)];final=[s,s,s]}
    if(isJack&&roll<0.03){final=['7️⃣','7️⃣','7️⃣']}
    for(var t=0;t<12;t++){
      reels.forEach(function(r,i){if(t<8+i*2)r.textContent=syms[Math.floor(Math.random()*syms.length)]});
      await new Promise(function(res){setTimeout(res,70)});
    }
    reels.forEach(function(r,i){r.textContent=final[i]});
    var won=isJack?(final[0]==='7️⃣'&&final[1]==='7️⃣'&&final[2]==='7️⃣')
                   :(final[0]===final[1]&&final[1]===final[2]);
    if(won){
      msg.innerHTML='<b style="color:#4ade80;font-size:20px">'+(isJack?'JACKPOT!!! 💎':'You win! 🎉')+'</b>';
      await claim(isJack?'jackpot':'slots',isJack?'Jackpot':'Slots win');
    }else{
      msg.textContent=isJack?'No 777 yet — spin again!':'No match — spin again!';
    }
    btn.disabled=false;
  };
}
function slots(){spinEngine('slots')}
function jackpot(){spinEngine('jackpot')}

/* 3. Scratch card: pick 3 squares, 2+ 福 wins */
function scratch(){
  var key='flex_scratch_'+username()+'_'+today();
  var done=localStorage.getItem(key);
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🪙 Daily Scratch Card</h3>'+
   '<p class="muted" style="text-align:center">Pick 3 squares. Find 2 or more 福 win ₦100,000. One card a day.</p>'+
   '<div id="scratchGrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0"></div>'+
   '<p id="scratchMsg" style="text-align:center"></p>'+closeBtn());
  var grid=m.querySelector('#scratchGrid'),msg=m.querySelector('#scratchMsg');
  if(done){msg.textContent='You don scratch today card. Come back tomorrow 🪙';return}
  var cells=['福','福','福','福','🍀','⭐','🎁','💎','🍒']
    .sort(function(){return Math.random()-0.5});
  var picked=0,fu=0,finished=false;
  cells.forEach(function(c){
    var b=document.createElement('button');b.className='btn';b.textContent='🪙';
    b.style.cssText='font-size:34px;padding:18px 0';
    b.onclick=async function(){
      if(finished||b.disabled)return;
      b.disabled=true;b.textContent=c;picked++;
      if(c==='福')fu++;
      msg.textContent='Picked '+picked+'/3 · 福 found: '+fu;
      if(picked===3){
        finished=true;localStorage.setItem(key,'1');
        grid.querySelectorAll('button').forEach(function(x,i){x.textContent=cells[i];x.disabled=true});
        if(fu>=2){
          msg.innerHTML='<b style="color:#4ade80;font-size:19px">You win! 🎉</b>';
          await claim('scratch','Scratch card win');
        }else msg.textContent='Only '+fu+' 福 — no win today. Tomorrow again 🍀';
      }
    };
    grid.appendChild(b);
  });
}

/* 4. Guess the song (emoji clues) */
function guessSong(){
  var qs=[
    ['🌧️🚗💨',['Rain Dey Fall','Ojuelegba','Essence','Calm Down'],2],
    ['🇳🇬👑🎤',['African Queen','Joro','Buga','Last Last'],0],
    ['💃🏾🔥🎉',['Party Scatter','Sungba','Kulosa','Bandana'],1],
    ['🌙⭐❤️',['All of Me','Perfect','Love Me Jeje','Adore You'],1],
    ['🏃🏾💨🏆',['Champion','Running','Faster','Winner'],0],
    ['🍾🥂🎆',['New Year Party','Celebration','Toast','Cheers'],1]
  ].sort(function(){return Math.random()-0.5}).slice(0,5);
  var i=0,score=0;
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🎵 Guess the Song</h3><div id="gsBody"></div>'+closeBtn());
  function next(){
    if(i>=qs.length){
      var won=score>=4;
      m.querySelector('#gsBody').innerHTML='<p style="text-align:center;font-size:20px">You score '+score+'/5</p>'+
       (won?'<p style="text-align:center;color:#4ade80;font-weight:800">Sharp ear! You win 🎉</p>'+
         '<button class="btn" id="gsClaim" style="width:100%">Collect win money</button>'
        :'<p style="text-align:center">Need 4/5 to win. Try again!</p>');
      if(won){fx(4);m.querySelector('#gsClaim').onclick=async function(){
        this.disabled=true;var amt=await claim('guesssong','Guess the Song win');
        if(!amt)this.disabled=false}}
      return;
    }
    var q=qs[i];
    m.querySelector('#gsBody').innerHTML='<p style="text-align:center">Song '+(i+1)+'/5 · Score '+score+'</p>'+
     '<p style="text-align:center;font-size:44px;margin:10px 0">'+q[0]+'</p>'+
     '<div style="display:grid;gap:8px">'+
     q[1].map(function(a,j){return '<button class="btn" data-gs="'+j+'">'+esc(a)+'</button>'}).join('')+'</div>';
    m.querySelectorAll('[data-gs]').forEach(function(b){b.onclick=function(){
      if(+b.getAttribute('data-gs')===q[2])score++;i++;next()}});
  }
  next();
}

/* 5. Flex Wall */
async function flexWall(){
  var m=modal('<h3 style="color:#fcd34d">📸 Flex Wall</h3>'+
   '<p class="muted">Post your flex for lounge — big win, balance, anything. Post today collect ₦100,000 flex bonus.</p>'+
   '<input id="flexText" maxlength="180" placeholder="I just chop ₦1M for Slots 🎰" style="width:100%">'+
   '<button class="btn" id="flexPost" style="width:100%;margin-top:8px">Post my flex 📸</button>'+
   '<h4 style="margin-top:16px">🔥 Latest flex</h4><div id="flexList">Dey load...</div>'+closeBtn());
  async function load(){
    var rows=[];try{rows=await vault.listLounge()||[]}catch(e){}
    var flex=rows.filter(function(r){return (r.body||'').indexOf('📸 FLEX:')===0}).slice(0,10);
    m.querySelector('#flexList').innerHTML=flex.length?flex.map(function(r){
      return '<div class="jan-row"><span>'+esc(r.body)+'</span></div>'}).join('')
      :'<p class="muted">No flex yet — be first!</p>';
  }
  load();
  m.querySelector('#flexPost').onclick=async function(){
    var t=m.querySelector('#flexText').value.trim();
    if(!t){toastN('Write your flex first','error');return}
    this.disabled=true;
    try{
      await vault.postLounge('📸 FLEX: @'+username()+' — '+t,'text');
      toastN('Flex don post 📸','success');fx(3);load();
      await claim('flexwall','Flex bonus');
    }catch(e){toastN(e.message,'error')}
    this.disabled=false;
  };
}

/* 6. Squad */
async function squad(){
  var key='flex_squad_'+username();
  var saved=null;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
  var m=modal('<h3 style="color:#fcd34d">👥 Squad</h3><div id="squadBody"></div>'+closeBtn());
  var body=m.querySelector('#squadBody');
  if(!saved){
    body.innerHTML='<p class="muted">Create squad with your people. Squad score na total money una don send/gift — climb together.</p>'+
     '<input id="squadName" maxlength="30" placeholder="Squad name e.g. Yarmy FC" style="width:100%">'+
     '<input id="squadMembers" placeholder="Members usernames, comma separate" style="width:100%;margin-top:8px">'+
     '<button class="btn" id="squadCreate" style="width:100%;margin-top:10px">Create squad 👥</button>';
    body.querySelector('#squadCreate').onclick=async function(){
      var name=body.querySelector('#squadName').value.trim();
      var members=body.querySelector('#squadMembers').value.split(',')
        .map(function(s){return s.trim().replace(/^@/,'')}).filter(Boolean);
      if(!name){toastN('Give squad name','error');return}
      if(members.indexOf(username())<0)members.unshift(username());
      localStorage.setItem(key,JSON.stringify({name:name,members:members.slice(0,10)}));
      try{await vault.postLounge('👥 New squad don land: '+name+' ('+members.map(function(x){return '@'+x}).join(' ')+') — who fit challenge us?','text')}catch(e){}
      toastN('Squad created 👥','success');fx(3);
      await claim('squad','Squad bonus');
      squad();
    };
    return;
  }
  body.innerHTML='<p style="font-size:20px;text-align:center"><b>'+esc(saved.name)+'</b></p>'+
   '<div id="squadRows">Dey load scores...</div>'+
   '<button class="btn" id="squadShout" style="width:100%;margin-top:10px">📣 Challenge other squads for lounge</button>'+
   '<button class="ghost" id="squadLeave" style="width:100%;margin-top:8px">Leave squad</button>';
  var players=[];try{players=await allPlayers()}catch(e){}
  var rows=saved.members.map(function(u){
    var p=players.filter(function(x){return x.username.toLowerCase()===u.toLowerCase()})[0];
    return {u:u,score:p?(+p.total_sent||0):0,found:!!p};
  }).sort(function(a,b){return b.score-a.score});
  var total=rows.reduce(function(s,r){return s+r.score},0);
  body.querySelector('#squadRows').innerHTML=
   rows.map(function(r,i){return '<div class="jan-row"><span>'+(i===0?'👑 ':'')+'@'+esc(r.u)+
     (r.found?'':' (never join yet)')+'</span><b>'+fmtN(r.score)+'</b></div>'}).join('')+
   '<div class="jan-row"><span><b>Squad total</b></span><b style="color:#fcd34d">'+fmtN(total)+'</b></div>';
  body.querySelector('#squadShout').onclick=async function(){
    try{await vault.postLounge('👥 Squad '+saved.name+' total don reach '+fmtN(total)+' — any squad fit pass us?','text');
      toastN('Challenge don post 📣','success')}catch(e){toastN(e.message,'error')}};
  body.querySelector('#squadLeave').onclick=function(){localStorage.removeItem(key);m.remove();squad()};
}

/* 7. Gift Bomb: send cash to up to 5 friends at once */
function giftBomb(){
  var chosen=[];
  var m=modal('<h3 style="color:#fcd34d">🎁 Gift Bomb</h3>'+
   '<p class="muted">Pick up to 5 friends, send everybody money one tap.</p>'+
   '<div id="bombPick"></div><div id="bombChosen" style="margin:10px 0"></div>'+
   '<input id="bombAmt" type="number" min="1000" placeholder="Amount for each person e.g. 50000" style="width:100%">'+
   '<button class="btn" id="bombSend" style="width:100%;margin-top:10px">Send Gift Bomb 🎁</button>'+closeBtn());
  function show(){
    m.querySelector('#bombChosen').innerHTML=chosen.length
      ?chosen.map(function(c){return '<span style="display:inline-block;background:#312e81;border-radius:999px;padding:4px 10px;margin:2px">@'+esc(c.username)+'</span>'}).join('')
      :'<span class="muted">Nobody picked yet.</span>';
  }
  show();
  playerPicker(m,'bombPick',function(p){
    if(chosen.length>=5){toastN('Max 5 friends','error');return}
    if(chosen.some(function(c){return c.id===p.id})){toastN('Already picked','error');return}
    chosen.push(p);show();
  });
  m.querySelector('#bombSend').onclick=async function(){
    var amt=Math.floor(+m.querySelector('#bombAmt').value||0);
    if(!chosen.length){toastN('Pick at least one friend','error');return}
    if(amt<1000){toastN('Amount must reach ₦1,000','error');return}
    this.disabled=true;var ok=0;
    for(var i=0;i<chosen.length;i++){
      try{await vault.sendCash(chosen[i].id,amt,'🎁 Gift Bomb from @'+username());ok++}catch(e){}
    }
    if(ok){toastN('Gift Bomb land for '+ok+' friend(s) 🎁','success');fx(5);
      if(typeof window.refresh==='function')refresh();}
    else toastN('E no send — check balance','error');
    this.disabled=false;
  };
}

/* 8. Rain Hour: daily 19:00-20:00 Lagos */
function rainHour(){
  var now=new Date(Date.now()+3600000),h=now.getUTCHours();
  var live=h===19;
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🌧️ Rain Hour</h3>'+
   '<p style="text-align:center;font-size:20px">'+(live
     ?'🎉 <b style="color:#fcd34d">Rain Hour dey LIVE now!</b>'
     :'Every day <b>7pm–8pm Lagos</b> money rain fall.')+'</p>'+
   '<p class="muted" style="text-align:center">Enter game that hour collect ₦250,000. Tell your friends make dem no miss am.</p>'+
   '<button class="btn" id="rainBtn" style="width:100%" '+(live?'':'disabled')+'>'+
   (live?'Collect Rain Hour money 🌧️':'Come back 7pm Lagos')+'</button>'+
   '<button class="ghost" id="rainShout" style="width:100%;margin-top:8px">📣 Remind lounge</button>'+closeBtn());
  if(live)m.querySelector('#rainBtn').onclick=async function(){
    this.disabled=true;var amt=await claim('rainhour','Rain Hour');
    if(!amt)this.disabled=false};
  m.querySelector('#rainShout').onclick=async function(){
    try{await vault.postLounge('🌧️ Rain Hour na 7pm–8pm Lagos every day for New Yearizzy — enter collect ₦250,000: is.gd/4513uU','text');
      toastN('Reminder don post 📣','success')}catch(e){toastN(e.message,'error')}};
}

/* 9. Predictor: pick 5 open matches, all correct collect */
async function predictor(){
  var key='flex_predict_'+username();
  var saved=null;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
  var m=modal('<h3 style="color:#fcd34d">⚽ Predictor</h3><div id="predBody">Dey load matches...</div>'+closeBtn());
  var body=m.querySelector('#predBody');
  var matches=[];try{matches=await vault.listMatches()||[]}catch(e){}
  if(saved&&saved.picks&&saved.picks.length){
    var byId={};matches.forEach(function(x){byId[x.id]=x});
    var settled=saved.picks.filter(function(p){return byId[p.match]&&byId[p.match].result});
    var correct=saved.picks.filter(function(p){
      var x=byId[p.match];return x&&x.result&&x.result===p.pick}).length;
    body.innerHTML='<p>Your predictions ('+esc(saved.day)+'):</p>'+
     saved.picks.map(function(p){
       var x=byId[p.match];
       var state=!x?'waiting':(x.result?(x.result===p.pick?'✅ correct':'❌ '+esc(x.result)):'⏳ never settle');
       return '<div class="jan-row"><span>'+esc(p.label)+' → '+esc(p.pickLabel)+'</span><b>'+state+'</b></div>'}).join('')+
     '<p style="text-align:center">'+correct+'/'+saved.picks.length+' correct</p>'+
     (settled.length===saved.picks.length&&correct===saved.picks.length
       ?'<button class="btn" id="predClaim" style="width:100%">Collect predictor win 🎉</button>'
       :settled.length===saved.picks.length
         ?'<button class="btn" id="predNew" style="width:100%">Predict new round</button>'
         :'<p class="muted" style="text-align:center">Matches settle every hour. Come back check.</p>');
    var claimBtn=body.querySelector('#predClaim');
    if(claimBtn)claimBtn.onclick=async function(){
      this.disabled=true;var amt=await claim('predictor','Predictor win');
      if(amt){localStorage.removeItem(key)}else this.disabled=false};
    var newBtn=body.querySelector('#predNew');
    if(newBtn)newBtn.onclick=function(){localStorage.removeItem(key);m.remove();predictor()};
    return;
  }
  var open=matches.filter(function(x){return !x.result}).slice(0,5);
  if(open.length<5){body.innerHTML='<p class="muted">No enough open matches now. Try again soon.</p>';return}
  var picks={};
  body.innerHTML='<p class="muted">Predict these 5 matches. All 5 correct collect ₦500,000.</p>'+
   open.map(function(x,i){
     return '<div style="margin:12px 0"><b>'+esc(x.home)+' vs '+esc(x.away)+'</b>'+
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:6px">'+
      [['home',x.home],['draw','Draw'],['away',x.away]].map(function(o){
        return '<button class="btn" data-pred="'+i+'" data-pick="'+o[0]+'" data-label="'+esc(o[1])+'">'+esc(o[1])+'</button>'}).join('')+
      '</div></div>'}).join('')+
   '<button class="btn" id="predSave" style="width:100%">Lock predictions 🔒</button>';
  body.querySelectorAll('[data-pred]').forEach(function(b){
    b.onclick=function(){
      var i=+b.getAttribute('data-pred');
      picks[i]={match:open[i].id,pick:b.getAttribute('data-pick'),
        pickLabel:b.getAttribute('data-label'),label:open[i].home+' vs '+open[i].away};
      body.querySelectorAll('[data-pred="'+i+'"]').forEach(function(x){x.style.outline=''});
      b.style.outline='3px solid #fcd34d';
    }});
  body.querySelector('#predSave').onclick=function(){
    if(Object.keys(picks).length<5){toastN('Pick all 5 matches','error');return}
    localStorage.setItem(key,JSON.stringify({day:today(),
      picks:[0,1,2,3,4].map(function(i){return picks[i]})}));
    toastN('Predictions locked 🔒','success');m.remove();predictor();
  };
}

/* 10. Red envelope for friend */
function redEnvelope(){
  var target=null;
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🧧 Red Envelope</h3>'+
   '<div style="text-align:center"><span class="fu-env" style="width:84px;height:112px;font-size:56px">福</span></div>'+
   '<p class="muted" style="text-align:center">Send 福 envelope give friend. Money enter their account with your blessing.</p>'+
   '<div id="envPick"></div><p id="envWho" style="text-align:center"></p>'+
   '<input id="envAmt" type="number" min="1000" placeholder="Amount e.g. 100000" style="width:100%">'+
   '<input id="envMsg" maxlength="100" placeholder="Blessing message (optional)" style="width:100%;margin-top:8px">'+
   '<button class="btn" id="envSend" style="width:100%;margin-top:10px">Send envelope 🧧</button>'+closeBtn());
  playerPicker(m,'envPick',function(p){
    target=p;m.querySelector('#envWho').innerHTML='For: <b>@'+esc(p.username)+'</b>'});
  m.querySelector('#envSend').onclick=async function(){
    var amt=Math.floor(+m.querySelector('#envAmt').value||0);
    var note=m.querySelector('#envMsg').value.trim();
    if(!target){toastN('Pick who go receive am','error');return}
    if(amt<1000){toastN('Amount must reach ₦1,000','error');return}
    this.disabled=true;
    try{
      await vault.sendCash(target.id,amt,'🧧 福 Red Envelope from @'+username()+(note?': '+note:''));
      toastN('Envelope don reach @'+target.username+' 🧧','success');fx(5);
      if(typeof window.refresh==='function')refresh();
    }catch(e){toastN(e.message,'error')}
    this.disabled=false;
  };
}

var tries=0;
var boot=setInterval(function(){
  tries++;
  if(build())clearInterval(boot);
  if(tries>120)clearInterval(boot);
},500);
})();
