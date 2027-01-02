/* Show pack: live quiz, treasure map, memory match, snake, word wahala,
   daily fortune, ajo circle, secret admirer, dollar guess, winner of day. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return typeof window.fmt==='function'?window.fmt(n):'₦'+Math.round(+n||0).toLocaleString()}
function toastN(m,t){if(typeof window.toast==='function')window.toast(m,t||'info')}
function username(){return window.__vaultName||'player'}
function today(){return new Date(Date.now()+3600000).toISOString().slice(0,10)}
function lagosHour(){return new Date(Date.now()+3600000).getUTCHours()}
function seedNum(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%100000;return h}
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

var APPS=[
 ['🎤','Live Quiz',liveQuiz],['🗺️','Treasure',treasure],
 ['🃏','Memory',memoryMatch],['🐍','Snake',snake],
 ['🔤','Word Wahala',wordWahala],['🥠','Fortune',fortune],
 ['🤝','Ajo Circle',ajo],['💌','Admirer',admirer],
 ['💵','Dollar Guess',dollarGuess],['👑','Winner Day',winnerDay]
];
function build(){
  if(!window.__vaultName)return false;
  var grid=document.querySelector('#phoneMenu .appgrid');
  if(!grid)return false;
  if(!grid.querySelector('[data-showphone]')){
    APPS.forEach(function(app,i){
      var b=document.createElement('button');
      b.setAttribute('data-keep','1');b.setAttribute('data-showphone','1');
      b.innerHTML='<span class="ai" style="background:'+['#fbcfe8','#fde68a','#bae6fd','#bbf7d0','#ddd6fe','#fecaca'][i%6]+'">'+app[0]+'</span>'+app[1];
      b.onclick=function(){app[2]()};
      grid.appendChild(b);
    });
  }
  return true;
}

/* 1. Live Quiz Show 20:00-21:00 Lagos, same questions for everybody */
function liveQuiz(){
  var pool=[
    ['Capital of Nigeria?',['Lagos','Abuja','Kano'],1],
    ['Super Eagles jersey colour?',['Red','Green','Blue'],1],
    ['How many players for football team?',['9','10','11'],2],
    ['福 mean wetin?',['Good luck','Goodbye','Food'],0],
    ['New Yearizzy welcome bonus first 100?',['₦2M','₦20M','₦200M'],1],
    ['Which city be home of Nollywood?',['Lagos','Accra','Nairobi'],0],
    ['Rain Hour na which time?',['5pm','7pm','9pm'],1],
    ['How many days dey January?',['30','31','28'],1],
    ['Jollof na wetin?',['Dance','Rice dish','Car'],1],
    ['Which animal dey for ₦1000 note?',['Lion','Eagle','Elephant'],1]
  ];
  var start=seedNum(today())%pool.length;
  var qs=[0,1,2,3,4].map(function(i){return pool[(start+i)%pool.length]});
  var live=lagosHour()===20;
  var i=0,score=0;
  var m=modal('<h3 style="color:#f9a8d4;text-align:center">🎤 Live Quiz Show</h3>'+
   '<p style="text-align:center">'+(live
     ?'🔴 <b style="color:#fcd34d">LIVE now!</b> Everybody dey answer same questions.'
     :'Every day <b>8pm–9pm Lagos</b>. Practice round now, money round na 8pm.')+'</p>'+
   '<div id="lqBody"></div>'+closeBtn());
  function next(){
    if(i>=qs.length){
      var won=score>=4;
      m.querySelector('#lqBody').innerHTML='<p style="text-align:center;font-size:20px">You score '+score+'/5</p>'+
       (won&&live?'<button class="btn" id="lqClaim" style="width:100%">Collect quiz money 🎉</button>'
        :won?'<p style="text-align:center;color:#4ade80">Sharp! Come 8pm collect money for live round.</p>'
        :'<p style="text-align:center">Need 4/5. Try again!</p>')+
       '<button class="ghost" id="lqShout" style="width:100%;margin-top:8px">📣 Post my score for lounge</button>';
      var cb=m.querySelector('#lqClaim');
      if(cb)cb.onclick=async function(){this.disabled=true;
        var amt=await claim('livequiz','Live Quiz win');if(!amt)this.disabled=false};
      m.querySelector('#lqShout').onclick=async function(){
        try{await vault.postLounge('🎤 @'+username()+' score '+score+'/5 for Live Quiz Show! 8pm Lagos every day: is.gd/4513uU','text');
          toastN('Score don post 📣','success')}catch(e){toastN(e.message,'error')}};
      return;
    }
    var q=qs[i];
    m.querySelector('#lqBody').innerHTML='<p style="text-align:center">Question '+(i+1)+'/5 · Score '+score+'</p>'+
     '<p style="text-align:center;font-size:19px">'+esc(q[0])+'</p>'+
     '<div style="display:grid;gap:8px;margin-top:10px">'+
     q[1].map(function(a,j){return '<button class="btn" data-lq="'+j+'">'+esc(a)+'</button>'}).join('')+'</div>';
    m.querySelectorAll('[data-lq]').forEach(function(b){b.onclick=function(){
      if(+b.getAttribute('data-lq')===q[2])score++;i++;next()}});
  }
  next();
}

/* 2. Treasure Map */
function treasure(){
  var key='show_treasure_'+username()+'_'+today();
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🗺️ Treasure Map</h3>'+
   '<p class="muted" style="text-align:center">Dig 3 spots. Find the chest 💰 win ₦100,000. One map a day.</p>'+
   '<div id="trGrid" style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:14px 0"></div>'+
   '<p id="trMsg" style="text-align:center"></p>'+closeBtn());
  var grid=m.querySelector('#trGrid'),msg=m.querySelector('#trMsg');
  if(localStorage.getItem(key)){msg.textContent='You don dig today map. New map tomorrow 🗺️';return}
  var chest=seedNum(today()+username())%25;
  var dug=0,found=false,finished=false;
  for(var i=0;i<25;i++)(function(idx){
    var b=document.createElement('button');b.className='btn';b.textContent='🏝️';
    b.style.cssText='font-size:22px;padding:12px 0';
    b.onclick=async function(){
      if(finished||b.disabled)return;
      b.disabled=true;dug++;
      if(idx===chest){found=true;b.textContent='💰'}
      else b.textContent=['🪨','🌴','🐚','🦀'][idx%4];
      msg.textContent='Dug '+dug+'/3'+(found?' · CHEST FOUND! 💰':'');
      if(dug===3||found){
        finished=true;localStorage.setItem(key,'1');
        grid.querySelectorAll('button').forEach(function(x,j){
          if(j===chest)x.textContent='💰';x.disabled=true});
        if(found){msg.innerHTML='<b style="color:#4ade80;font-size:19px">Treasure don land! 🎉</b>';
          await claim('treasure','Treasure win')}
        else msg.textContent='No chest today — e dey where 💰 show. Tomorrow again!';
      }
    };
    grid.appendChild(b);
  })(i);
}

/* 3. Memory Match */
function memoryMatch(){
  var icons=['🎆','福','🎁','⚽','👑','💎'];
  var cards=icons.concat(icons).sort(function(){return Math.random()-0.5});
  var open=[],matched=0,flips=0,lock=false,done=false;
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🃏 Memory Match</h3>'+
   '<p class="muted" style="text-align:center">Match all 6 pairs. Finish win ₦100,000.</p>'+
   '<div id="mmGrid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0"></div>'+
   '<p id="mmMsg" style="text-align:center">Flips: 0 · Pairs: 0/6</p>'+closeBtn());
  var grid=m.querySelector('#mmGrid'),msg=m.querySelector('#mmMsg');
  cards.forEach(function(c,idx){
    var b=document.createElement('button');b.className='btn';b.textContent='❓';
    b.style.cssText='font-size:30px;padding:16px 0';
    b.onclick=async function(){
      if(lock||done||b.disabled||open.indexOf(idx)>-1)return;
      b.textContent=c;open.push(idx);flips++;
      msg.textContent='Flips: '+flips+' · Pairs: '+matched+'/6';
      if(open.length===2){
        var a=open[0],bb=open[1];open=[];
        if(cards[a]===cards[bb]){
          matched++;grid.children[a].disabled=true;grid.children[bb].disabled=true;
          msg.textContent='Flips: '+flips+' · Pairs: '+matched+'/6';
          if(matched===6){done=true;
            msg.innerHTML='<b style="color:#4ade80;font-size:19px">All pairs match! 🎉</b>';
            await claim('memorymatch','Memory Match win')}
        }else{
          lock=true;
          setTimeout(function(){
            grid.children[a].textContent='❓';grid.children[bb].textContent='❓';lock=false;
          },650);
        }
      }
    };
    grid.appendChild(b);
  });
}

/* 4. Snake */
function snake(){
  var m=modal('<h3 style="color:#4ade80;text-align:center">🐍 Snake</h3>'+
   '<p class="muted" style="text-align:center">Eat 5 food win ₦100,000. Use arrows or swipe.</p>'+
   '<canvas id="snCv" width="300" height="300" style="display:block;margin:10px auto;background:#0f0a24;border-radius:14px;max-width:100%"></canvas>'+
   '<p id="snMsg" style="text-align:center">Score: 0/5</p>'+
   '<div style="display:grid;grid-template-columns:repeat(3,64px);justify-content:center;gap:6px">'+
   '<span></span><button class="btn" data-dir="up">⬆️</button><span></span>'+
   '<button class="btn" data-dir="left">⬅️</button><button class="btn" data-dir="down">⬇️</button>'+
   '<button class="btn" data-dir="right">➡️</button></div>'+
   '<button class="btn" id="snStart" style="width:100%;margin-top:10px">Start 🐍</button>'+closeBtn());
  var cv=m.querySelector('#snCv'),ctx=cv.getContext('2d'),msg=m.querySelector('#snMsg');
  var N=15,cell=20,snakeBody,dir,nextDir,food,score,timer=null,claimed=false;
  function placeFood(){
    do{food={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}}
    while(snakeBody.some(function(s){return s.x===food.x&&s.y===food.y}));
  }
  function draw(){
    ctx.fillStyle='#0f0a24';ctx.fillRect(0,0,300,300);
    ctx.font='17px serif';ctx.fillText('🍎',food.x*cell+1,food.y*cell+16);
    snakeBody.forEach(function(s,i){
      ctx.fillStyle=i===0?'#4ade80':'#22c55e';
      ctx.fillRect(s.x*cell+1,s.y*cell+1,cell-2,cell-2);
    });
  }
  function end(text){
    clearInterval(timer);timer=null;msg.innerHTML=text;
    m.querySelector('#snStart').textContent='Play again 🐍';
  }
  async function step(){
    dir=nextDir;
    var head={x:snakeBody[0].x+dir.x,y:snakeBody[0].y+dir.y};
    if(head.x<0||head.y<0||head.x>=N||head.y>=N||
       snakeBody.some(function(s){return s.x===head.x&&s.y===head.y})){
      end('Game over! Score '+score+'/5 🐍');return;
    }
    snakeBody.unshift(head);
    if(head.x===food.x&&head.y===food.y){
      score++;msg.textContent='Score: '+score+'/5';placeFood();
      if(score>=5&&!claimed){
        claimed=true;end('<b style="color:#4ade80;font-size:19px">You win! 🎉</b>');
        await claim('snake','Snake win');return;
      }
    }else snakeBody.pop();
    draw();
  }
  function setDir(d){
    var map={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
    var nd=map[d];
    if(dir&&nd.x===-dir.x&&nd.y===-dir.y)return;
    nextDir=nd;
  }
  m.querySelectorAll('[data-dir]').forEach(function(b){
    b.onclick=function(){setDir(b.getAttribute('data-dir'))}});
  var tx=0,ty=0;
  cv.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;ty=e.touches[0].clientY});
  cv.addEventListener('touchend',function(e){
    var dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
    if(Math.abs(dx)>Math.abs(dy))setDir(dx>0?'right':'left');
    else setDir(dy>0?'down':'up');
  });
  m.querySelector('#snStart').onclick=function(){
    clearInterval(timer);
    snakeBody=[{x:7,y:7},{x:6,y:7},{x:5,y:7}];
    dir={x:1,y:0};nextDir=dir;score=0;claimed=false;
    msg.textContent='Score: 0/5';placeFood();draw();
    timer=setInterval(step,190);
    this.textContent='Restart 🐍';
  };
  snakeBody=[{x:7,y:7},{x:6,y:7},{x:5,y:7}];dir={x:1,y:0};nextDir=dir;placeFood();draw();
}

/* 5. Word Wahala */
function wordWahala(){
  var words=[
    ['JOLLOF',['Jollof','Pepper','Suya']],['LAGOS',['Abuja','Lagos','Kano']],
    ['NAIJA',['Ghana','Naija','Kenya']],['OWAMBE',['Owambe','Market','School']],
    ['ASOEBI',['Agbada','Asoebi','Gele']],['DANFO',['Danfo','Okada','Keke']],
    ['WAHALA',['Wahala','Softlife','Enjoy']],['CHOP',['Sleep','Chop','Run']]
  ].sort(function(){return Math.random()-0.5}).slice(0,5);
  var i=0,score=0;
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🔤 Word Wahala</h3><div id="wwBody"></div>'+closeBtn());
  function scramble(w){
    var a=w.split('');
    for(var k=a.length-1;k>0;k--){var j=Math.floor(Math.random()*(k+1));
      var t=a[k];a[k]=a[j];a[j]=t}
    return a.join(' ');
  }
  function next(){
    if(i>=words.length){
      var won=score>=4;
      m.querySelector('#wwBody').innerHTML='<p style="text-align:center;font-size:20px">You score '+score+'/5</p>'+
       (won?'<button class="btn" id="wwClaim" style="width:100%">Collect win money 🎉</button>'
           :'<p style="text-align:center">Need 4/5. Try again!</p>');
      if(won){fx(4);m.querySelector('#wwClaim').onclick=async function(){
        this.disabled=true;var amt=await claim('wordwahala','Word Wahala win');
        if(!amt)this.disabled=false}}
      return;
    }
    var w=words[i];
    m.querySelector('#wwBody').innerHTML='<p style="text-align:center">Word '+(i+1)+'/5 · Score '+score+'</p>'+
     '<p style="text-align:center;font-size:34px;font-weight:900;letter-spacing:4px">'+esc(scramble(w[0]))+'</p>'+
     '<div style="display:grid;gap:8px;margin-top:10px">'+
     w[1].map(function(a){return '<button class="btn" data-ww="'+esc(a)+'">'+esc(a)+'</button>'}).join('')+'</div>';
    m.querySelectorAll('[data-ww]').forEach(function(b){b.onclick=function(){
      if(b.getAttribute('data-ww').toUpperCase()===w[0])score++;i++;next()}});
  }
  next();
}

/* 6. Daily Fortune */
function fortune(){
  var fortunes=[
    '福 — Good luck dey follow you today. No rush, your time dey come.',
    '禄 — Prosperity near. One small step today go open big door.',
    '寿 — Long life and soft life. Rest small, body no be firewood.',
    '财 — Wealth dey your road. Save small, flex small, balance am.',
    '喜 — Happiness go find you today. Call person wey you miss.',
    '福禄寿 — Luck, prosperity, long life: triple blessing today.',
    'Today na your day to shine. Post that flex, no hide.'
  ];
  var s=seedNum(today()+username());
  var f=fortunes[s%fortunes.length];
  var nums=[0,1,2].map(function(i){return (s*(i+7))%49+1});
  var m=modal('<h3 style="color:#fcd34d;text-align:center">🥠 Daily Fortune</h3>'+
   '<div style="text-align:center;font-size:64px">福</div>'+
   '<p style="text-align:center;font-size:18px">'+esc(f)+'</p>'+
   '<p style="text-align:center">Lucky numbers: <b style="color:#fcd34d">'+nums.join(' · ')+'</b></p>'+
   '<button class="btn" id="foClaim" style="width:100%">Collect fortune money 🥠</button>'+closeBtn());
  m.querySelector('#foClaim').onclick=async function(){
    this.disabled=true;var amt=await claim('fortune','Fortune money');
    if(!amt)this.disabled=false};
}

/* 7. Ajo Circle (demo, real in-game money rotation) */
async function ajo(){
  var key='show_ajo_'+username();
  var saved=null;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
  var m=modal('<h3 style="color:#4ade80">🤝 Ajo Circle</h3><div id="ajoBody"></div>'+closeBtn());
  var body=m.querySelector('#ajoBody');
  if(!saved){
    body.innerHTML='<p class="muted">Demo ajo with your people: everybody contribute same amount daily, one person collect the pot each day by rotation.</p>'+
     '<input id="ajoMembers" placeholder="Members usernames, comma separate" style="width:100%">'+
     '<input id="ajoAmt" type="number" min="1000" placeholder="Daily contribution e.g. 20000" style="width:100%;margin-top:8px">'+
     '<button class="btn" id="ajoCreate" style="width:100%;margin-top:10px">Start ajo 🤝</button>';
    body.querySelector('#ajoCreate').onclick=function(){
      var members=body.querySelector('#ajoMembers').value.split(',')
        .map(function(s){return s.trim().replace(/^@/,'')}).filter(Boolean);
      var amt=Math.floor(+body.querySelector('#ajoAmt').value||0);
      if(members.length<2){toastN('Add at least 2 members','error');return}
      if(amt<1000){toastN('Contribution must reach ₦1,000','error');return}
      if(members.indexOf(username())<0)members.unshift(username());
      localStorage.setItem(key,JSON.stringify({members:members.slice(0,10),amt:amt,start:today()}));
      toastN('Ajo don start 🤝','success');m.remove();ajo();
    };
    return;
  }
  var dayIdx=Math.floor((Date.parse(today())-Date.parse(saved.start))/86400000);
  var receiver=saved.members[((dayIdx%saved.members.length)+saved.members.length)%saved.members.length];
  var pot=saved.amt*saved.members.length;
  var paidKey=key+'_paid_'+today();
  body.innerHTML='<p>Members: '+saved.members.map(function(u){return '@'+esc(u)}).join(' ')+'</p>'+
   '<div class="jan-row"><span>Daily contribution</span><b>'+fmtN(saved.amt)+'</b></div>'+
   '<div class="jan-row"><span>Daily pot</span><b>'+fmtN(pot)+'</b></div>'+
   '<div class="jan-row"><span>Today receiver 👑</span><b>@'+esc(receiver)+'</b></div>'+
   (receiver.toLowerCase()===username().toLowerCase()
     ?'<p style="text-align:center;color:#4ade80;font-weight:800">Na your turn collect today! 🎉</p>'
     :'<button class="btn" id="ajoPay" style="width:100%;margin-top:10px" '+
       (localStorage.getItem(paidKey)?'disabled':'')+'>'+
       (localStorage.getItem(paidKey)?'You don contribute today ✅':'Contribute '+fmtN(saved.amt)+' give @'+esc(receiver))+'</button>')+
   '<button class="ghost" id="ajoEnd" style="width:100%;margin-top:8px">End ajo</button>';
  var pay=body.querySelector('#ajoPay');
  if(pay&&!localStorage.getItem(paidKey))pay.onclick=async function(){
    this.disabled=true;
    try{
      var players=await allPlayers();
      var target=players.filter(function(x){
        return x.username.toLowerCase()===receiver.toLowerCase()})[0];
      if(!target)throw new Error('@'+receiver+' never join game yet');
      await vault.sendCash(target.id,saved.amt,'🤝 Ajo contribution from @'+username());
      localStorage.setItem(paidKey,'1');
      toastN('Ajo contribution don send 🤝','success');fx(3);
      await claim('ajo','Ajo bonus');
      m.remove();ajo();
    }catch(e){toastN(e.message,'error');this.disabled=false}
  };
  body.querySelector('#ajoEnd').onclick=function(){localStorage.removeItem(key);m.remove();ajo()};
}

/* 8. Secret Admirer */
function admirer(){
  var target=null;
  var m=modal('<h3 style="color:#f9a8d4;text-align:center">💌 Secret Admirer</h3>'+
   '<p class="muted" style="text-align:center">Send anonymous love note + money. Receiver no go know say na you. Valentine dey come!</p>'+
   '<div id="adPick"></div><p id="adWho" style="text-align:center"></p>'+
   '<input id="adMsg" maxlength="140" placeholder="Your secret message..." style="width:100%">'+
   '<input id="adAmt" type="number" min="1000" placeholder="Amount e.g. 50000" style="width:100%;margin-top:8px">'+
   '<button class="btn" id="adSend" style="width:100%;margin-top:10px">Send secretly 💌</button>'+closeBtn());
  playerPicker(m,'adPick',function(p){
    target=p;m.querySelector('#adWho').innerHTML='For: <b>@'+esc(p.username)+'</b>'});
  m.querySelector('#adSend').onclick=async function(){
    var amt=Math.floor(+m.querySelector('#adAmt').value||0);
    var note=m.querySelector('#adMsg').value.trim();
    if(!target){toastN('Pick who go receive am','error');return}
    if(!note){toastN('Write your secret message','error');return}
    if(amt<1000){toastN('Amount must reach ₦1,000','error');return}
    this.disabled=true;
    try{
      await vault.sendCash(target.id,amt,'💌 Secret Admirer: '+note,true);
      toastN('Secret don send 💌 Dem go dey guess!','success');fx(4);
      await claim('admirer','Admirer bonus');
    }catch(e){toastN(e.message,'error')}
    this.disabled=false;
  };
}

/* 9. Dollar Guess */
async function dollarGuess(){
  var key='show_dollar_'+username();
  var saved=null;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
  var m=modal('<h3 style="color:#4ade80;text-align:center">💵 Dollar Guess</h3>'+
   '<div id="dgBody">Dey check rate...</div>'+closeBtn());
  var body=m.querySelector('#dgBody');
  var rate=null;
  try{
    var r=await fetch('https://api.frankfurter.app/latest?from=USD&to=NGN');
    var j=await r.json();rate=j&&j.rates&&j.rates.NGN;
  }catch(e){}
  var html=rate?'<p style="text-align:center">Today rate: <b style="color:#4ade80">₦'+
      Math.round(rate).toLocaleString()+' / $1</b></p>'
    :'<p class="muted" style="text-align:center">Rate no load now — guess still dey work.</p>';
  if(saved&&saved.day<today()){
    var close=rate&&Math.abs(saved.guess-rate)/rate<=0.03;
    html+='<p style="text-align:center">Your guess '+esc(saved.day)+': <b>₦'+
      (+saved.guess).toLocaleString()+'</b></p>'+
     (rate?(close?'<p style="text-align:center;color:#4ade80;font-weight:800">Close enough! You win 🎉</p>'+
        '<button class="btn" id="dgClaim" style="width:100%">Collect dollar win</button>'
       :'<p style="text-align:center">Rate don move pass your guess. Try again!</p>')
      :'<p class="muted" style="text-align:center">Check back when rate load.</p>');
  }
  html+='<input id="dgGuess" type="number" min="100" placeholder="Guess tomorrow rate e.g. 1550" style="width:100%;margin-top:10px">'+
   '<button class="btn" id="dgSave" style="width:100%;margin-top:8px">Lock guess 🔒</button>'+
   '<p class="muted" style="font-size:12px;text-align:center">Within 3% of tomorrow rate win ₦250,000.</p>';
  body.innerHTML=html;
  var cb=body.querySelector('#dgClaim');
  if(cb)cb.onclick=async function(){this.disabled=true;
    var amt=await claim('dollarguess','Dollar Guess win');
    if(amt)localStorage.removeItem(key);else this.disabled=false};
  body.querySelector('#dgSave').onclick=function(){
    var g=Math.floor(+body.querySelector('#dgGuess').value||0);
    if(g<100){toastN('Enter correct guess','error');return}
    localStorage.setItem(key,JSON.stringify({day:today(),guess:g}));
    toastN('Guess locked 🔒 Come back tomorrow','success');m.remove();
  };
}

/* 10. Winner of the Day */
async function winnerDay(){
  var m=modal('<h3 style="color:#fcd34d;text-align:center">👑 Winner of the Day</h3>'+
   '<div id="wdBody">Dey load...</div>'+closeBtn());
  var players=[];try{players=await allPlayers()}catch(e){}
  var sorted=players.slice().sort(function(a,b){
    return (+b.total_received||0)-(+a.total_received||0)});
  var top=sorted[0];
  var isMe=top&&top.username.toLowerCase()===username().toLowerCase();
  m.querySelector('#wdBody').innerHTML=
   (top?'<div style="text-align:center;font-size:56px">👑</div>'+
     '<p style="text-align:center;font-size:22px"><b>@'+esc(top.username)+'</b></p>'+
     '<p style="text-align:center" class="muted">Top receiver: '+fmtN(top.total_received)+'</p>'
    :'<p class="muted" style="text-align:center">No winner yet.</p>')+
   sorted.slice(0,5).map(function(p,i){
     return '<div class="jan-row"><span>'+(i===0?'👑 ':i+1+'. ')+'@'+esc(p.username)+
      '</span><b>'+fmtN(p.total_received)+'</b></div>'}).join('')+
   (isMe?'<button class="btn" id="wdClaim" style="width:100%;margin-top:10px">Collect winner bonus 👑</button>'
        :'<p class="muted" style="text-align:center">Chop money pass everybody, crown go be your own.</p>')+
   '<button class="ghost" id="wdShout" style="width:100%;margin-top:8px">📣 Announce for lounge</button>';
  var cb=m.querySelector('#wdClaim');
  if(cb)cb.onclick=async function(){this.disabled=true;
    var amt=await claim('winnerday','Winner bonus');if(!amt)this.disabled=false};
  m.querySelector('#wdShout').onclick=async function(){
    if(!top)return;
    try{await vault.postLounge('👑 Winner of the Day na @'+top.username+' — top receiver for New Yearizzy!','text');
      toastN('Announcement don post 📣','success')}catch(e){toastN(e.message,'error')}};
}

var tries=0;
var boot=setInterval(function(){
  tries++;
  if(build())clearInterval(boot);
  if(tries>120)clearInterval(boot);
},500);
})();
