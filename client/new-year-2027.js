/* New Yearizzy 2027 pack: animations + features. Lightweight, phone-first. */
(function(){
'use strict';
var REDUCED=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var css=document.createElement('style');
css.textContent=[
'#nyLanterns{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}',
'.ny-lantern{position:absolute;bottom:-60px;font-size:22px;opacity:.55;animation:nyFloat linear infinite;will-change:transform}',
'@keyframes nyFloat{to{transform:translateY(-115vh) translateX(30px) rotate(12deg)}}',
'#nyFx{position:fixed;inset:0;pointer-events:none;z-index:1500}',
'.ny-coin{position:fixed;top:-40px;z-index:1501;pointer-events:none;font-size:26px;animation:nyCoin linear forwards}',
'@keyframes nyCoin{to{transform:translateY(110vh) rotate(540deg)}}',
'#ny2027{margin-top:12px;text-align:center;border:2px solid #fcd34d;background:linear-gradient(160deg,rgba(124,58,237,.35),rgba(219,39,119,.22),rgba(245,158,11,.25));overflow:hidden;position:relative}',
'#ny2027 h2{font-size:34px;margin:6px 0;background:linear-gradient(90deg,#fcd34d,#fff,#f59e0b,#fcd34d);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyShine 2.4s linear infinite}',
'@keyframes nyShine{to{background-position:200% 0}}',
'.ny-spark{position:absolute;animation:nyTwinkle 1.6s ease-in-out infinite alternate;pointer-events:none}',
'@keyframes nyTwinkle{from{opacity:.25;transform:scale(.8)}to{opacity:1;transform:scale(1.25)}}',
'.ny-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}',
'.ny-grid button{min-height:52px}',
'#nyCount{font-size:22px;font-weight:800;color:#fcd34d}',
'.ny-modal{position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:1600;display:flex;align-items:center;justify-content:center;padding:14px}',
'.ny-box{background:#1e1033;border:2px solid #fcd34d;border-radius:20px;padding:18px;max-width:460px;width:100%;text-align:center;color:#fff;max-height:92vh;overflow:auto}',
'#nyTapArea{position:relative;height:340px;background:radial-gradient(circle at 50% 80%,#312e81,#0f0a24 70%);border-radius:16px;overflow:hidden;touch-action:manipulation}',
'.ny-target{position:absolute;font-size:38px;background:none;border:none;cursor:pointer;animation:nyPop .9s ease-out forwards;padding:6px}',
'@keyframes nyPop{0%{transform:scale(.4);opacity:0}25%{transform:scale(1.25);opacity:1}100%{transform:scale(.9);opacity:.15}}',
'.ny-env{font-size:84px;animation:nyWiggle 1s ease-in-out infinite alternate;cursor:pointer;background:none;border:none}',
'.fu-env{display:inline-flex;align-items:center;justify-content:center;width:118px;height:158px;border-radius:16px;background:linear-gradient(165deg,#dc2626,#991b1b);border:3px solid #fcd34d;box-shadow:0 14px 34px rgba(220,38,38,.45),inset 0 0 0 6px rgba(252,211,77,.25);color:#fcd34d;font-size:76px;font-weight:900;text-shadow:0 3px 0 #92400e,0 0 22px rgba(252,211,77,.75);font-family:serif}',
'.fu-row{font-size:30px;letter-spacing:14px;color:#fcd34d;text-shadow:0 0 16px rgba(252,211,77,.8);font-family:serif;font-weight:900;margin:4px 0}',
'@keyframes nyWiggle{from{transform:rotate(-5deg) scale(1)}to{transform:rotate(5deg) scale(1.08)}}',
'.ny-res{text-align:left;padding:10px;border:1px solid rgba(252,211,77,.35);border-radius:14px;margin-top:8px}',
'.ny-inphone{position:static!important;background:none!important;padding:0!important;display:block!important}',
'.ny-inphone .ny-box{max-width:none;width:100%}',
'#ny2027 .ny-grid{display:none}',
'@media (prefers-reduced-motion: reduce){.ny-lantern,.ny-coin,.ny-spark{animation:none!important}}'
].join('\n');
document.head.appendChild(css);

/* 4. Lantern background (few, cheap) */
if(!REDUCED){
  var wrap=document.createElement('div');wrap.id='nyLanterns';wrap.setAttribute('aria-hidden','true');
  var icons=['🏮','福','✨','禄','🎈','寿','🏮','财'];
  icons.forEach(function(ic,i){var s=document.createElement('span');s.className='ny-lantern';s.textContent=ic;
    s.style.left=(4+i*12)+'%';if('福禄寿财'.indexOf(ic)>=0){s.style.color='#fcd34d';s.style.fontWeight='900';s.style.textShadow='0 0 14px rgba(252,211,77,.9)';s.style.fontFamily='serif'}s.style.animationDuration=(16+i*3)+'s';s.style.animationDelay=(-i*4)+'s';wrap.appendChild(s);});
  document.body.appendChild(wrap);
}

/* 1. Fireworks canvas */
var fx=document.createElement('canvas');fx.id='nyFx';document.body.appendChild(fx);
var ctx=fx.getContext('2d'),parts=[],raf=null;
function sizeFx(){fx.width=innerWidth;fx.height=innerHeight}
addEventListener('resize',sizeFx);sizeFx();
function nyFireworks(bursts){
  if(REDUCED||document.hidden)return;
  var cols=['#fcd34d','#f472b6','#a78bfa','#34d399','#60a5fa','#fff'];
  bursts=bursts||3;
  for(var b=0;b<bursts;b++){
    var x=innerWidth*(0.15+Math.random()*0.7),y=innerHeight*(0.15+Math.random()*0.4),c=cols[b%cols.length];
    for(var i=0;i<46;i++){var a=Math.random()*Math.PI*2,v=1.5+Math.random()*4.2;
      parts.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:55+Math.random()*35,c:c});}
  }
  if(!raf)tickFx();
}
function tickFx(){
  ctx.clearRect(0,0,fx.width,fx.height);
  parts=parts.filter(function(p){return p.life>0});
  parts.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vy+=0.045;p.life--;
    ctx.globalAlpha=Math.max(0,p.life/70);ctx.fillStyle=p.c;
    ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,7);ctx.fill();});
  ctx.globalAlpha=1;
  raf=parts.length?requestAnimationFrame(tickFx):(ctx.clearRect(0,0,fx.width,fx.height),null);
}
window.nyFireworks=nyFireworks;

/* 2. Coin + confetti rain */
function nyCoinRain(n){
  if(REDUCED||document.hidden)return;
  n=n||26;
  for(var i=0;i<n;i++){var s=document.createElement('span');s.className='ny-coin';
    s.textContent=['🪙','💸','🎉','✨'][i%4];s.style.left=Math.random()*96+'vw';
    s.style.animationDuration=(1.8+Math.random()*1.6)+'s';s.style.animationDelay=(Math.random()*0.5)+'s';
    document.body.appendChild(s);setTimeout(function(el){el.remove()},4200,s);}
}
window.nyCoinRain=nyCoinRain;

/* Hook existing wins/claims: burst() is called on wins and claims. */
var tries=0;
var hook=setInterval(function(){
  tries++;
  if(typeof window.burst==='function'&&!window.burst.__ny){
    var orig=window.burst;
    var wrapped=function(n){orig(n);n=n||90;if(n>=140){nyFireworks(5);nyCoinRain(34)}else if(n>=80){nyFireworks(3)}};
    wrapped.__ny=true;window.burst=wrapped;clearInterval(hook);
  }
  if(tries>40)clearInterval(hook);
},250);

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return typeof window.fmt==='function'?window.fmt(n):'₦'+Math.round(+n||0).toLocaleString()}
function toastN(m,t){if(typeof window.toast==='function')window.toast(m,t||'info')}
function username(){return window.__vaultName||(window.me&&window.me.username)||'player'}
function todayLagos(){return new Date(Date.now()+3600000).toISOString().slice(0,10)}
function modal(html){
  var phone=document.getElementById('phoneMenu');
  var panel=document.getElementById('phoneAppPanel');
  if(phone&&panel&&phone.style.display==='block'){
    panel.style.display='block';
    var pp=document.getElementById('profilePanel');if(pp)pp.style.display='none';
    panel.innerHTML='';
    var m=document.createElement('div');m.className='ny-modal ny-inphone';
    m.innerHTML='<div class="ny-box">'+html+'</div>';
    panel.appendChild(m);
    panel.scrollIntoView({behavior:'smooth',block:'start'});
    return m;
  }
  var m=document.createElement('div');m.className='ny-modal';
  m.innerHTML='<div class="ny-box">'+html+'</div>';
  m.addEventListener('click',function(e){if(e.target===m)m.remove()});
  document.body.appendChild(m);return m;
}
window.__nyModal=modal;

/* 3 + 6. Banner + money-rain countdown, and feature buttons */
function buildBanner(){
  if(document.getElementById('ny2027'))return true;
  var anchor=document.getElementById('homeBanner');
  if(!anchor)return false;
  var sec=document.createElement('section');sec.id='ny2027';sec.className='card';
  var sparks='';for(var i=0;i<14;i++)sparks+='<span class="ny-spark" style="left:'+(i*7+2)+'%;top:'+(8+(i%4)*20)+'%;animation-delay:'+(i*0.15)+'s">✨</span>';
  sec.innerHTML=sparks+
   '<div style="font-size:30px">🎆🥂🎆</div><div class="fu-row">福 禄 寿 财 喜</div><h2>Happy New Year 2027!</h2><p class="muted" style="font-size:12px">福 luck · 禄 prosperity · 寿 long life · 财 wealth · 喜 happiness</p>'+
   '<p class="muted">Money rain dey open — claim before e close. First Week tournament + January streak dey run.</p>'+
   '<p>⏳ Money rain closes in<br><span id="nyCount">--</span></p>'+
   '<div class="ny-grid">'+
   '<button class="btn" id="nyEnvBtn">🧧 Lucky Envelope</button>'+
   '<button class="btn" id="nyTapBtn">🎆 Fireworks Tap</button>'+
   '<button class="ghost" id="nyFrameBtn">🖼️ 2027 Photo Frame</button>'+
   '<button class="ghost" id="nyResBtn">📜 Resolution Wall</button>'+
   '</div><div id="nyResWall" style="display:none;margin-top:14px;text-align:left"></div>';
  anchor.parentNode.insertBefore(sec,anchor.nextSibling);
  document.getElementById('nyEnvBtn').onclick=openEnvelope;
  document.getElementById('nyTapBtn').onclick=openTapGame;
  document.getElementById('nyFrameBtn').onclick=makeFrame;
  document.getElementById('nyResBtn').onclick=toggleResWall;
  var end=new Date('2027-01-07T23:59:59+01:00').getTime();
  function tick(){
    var el=document.getElementById('nyCount');if(!el)return;
    var ms=end-Date.now();
    if(ms<=0){el.textContent='Money rain don close';return}
    var d=Math.floor(ms/86400000),h=Math.floor(ms/3600000)%24,mn=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;
    el.textContent=d+'d '+h+'h '+mn+'m '+s+'s';
  }
  tick();setInterval(function(){if(!document.hidden)tick()},1000);
  return true;
}

/* 7. Lucky Envelope — one a day in January, paid by the games payout. */
function openEnvelope(){
  var key='ny_env_'+username()+'_'+todayLagos();
  if(localStorage.getItem(key)){toastN('You don open today envelope already. Come back tomorrow 🧧');return}
  var m=modal('<h3 style="color:#fcd34d">🧧 Lucky Envelope</h3><p class="muted">Tap the envelope, make we see wetin 2027 hide inside.</p>'+
    '<button class="ny-env" id="nyEnvTap" aria-label="Open lucky envelope"><span class="fu-env">福</span></button><p class="muted">福 = good luck &amp; blessing</p><p id="nyEnvMsg"></p>'+
    '<button class="ghost" onclick="this.closest(\'.ny-modal\').remove()">Close</button>');
  m.querySelector('#nyEnvTap').onclick=async function(){
    var btn=this;btn.disabled=true;
    try{
      var amt=await vault.claimGameWin('luckyenvelope');
      localStorage.setItem(key,'1');
      m.querySelector('#nyEnvMsg').innerHTML='<b style="color:#4ade80;font-size:24px">🎉 '+fmtN(amt)+'!</b><br>2027 don start well.';
      nyFireworks(5);nyCoinRain(30);
      if(typeof window.refresh==='function')refresh();
    }catch(e){
      m.querySelector('#nyEnvMsg').textContent=e.message||'Envelope no open. Try again.';
      btn.disabled=false;
    }
  };
}

/* 9. Fireworks Tap Game — 20 seconds, 15+ taps wins. */
function openTapGame(){
  var m=modal('<h3 style="color:#fcd34d">🎆 Fireworks Tap</h3>'+
    '<p class="muted">Tap every firework before e fade. Score 15+ in 20 seconds to win chop money.</p>'+
    '<p><b id="nyTapScore">Score: 0</b> · <b id="nyTapTime">20s</b></p>'+
    '<div id="nyTapArea"></div><p id="nyTapMsg"></p>'+
    '<div style="display:flex;gap:8px;justify-content:center;margin-top:8px"><button class="btn" id="nyTapStart">▶ Start</button>'+
    '<button class="ghost" onclick="this.closest(\'.ny-modal\').remove()">Close</button></div>');
  var area=m.querySelector('#nyTapArea'),score=0,playing=false,spawnT=null,clockT=null;
  m.querySelector('#nyTapStart').onclick=function(){
    if(playing)return;playing=true;score=0;area.innerHTML='';
    m.querySelector('#nyTapMsg').textContent='';this.disabled=true;
    var left=20;m.querySelector('#nyTapTime').textContent=left+'s';
    m.querySelector('#nyTapScore').textContent='Score: 0';
    spawnT=setInterval(function(){
      var b=document.createElement('button');b.className='ny-target';b.textContent=['🎆','🎇','✨','💥'][Math.floor(Math.random()*4)];
      b.style.left=(4+Math.random()*84)+'%';b.style.top=(4+Math.random()*78)+'%';
      b.onclick=function(){score++;m.querySelector('#nyTapScore').textContent='Score: '+score;
        nyFireworks(1);b.remove();};
      area.appendChild(b);setTimeout(function(){b.remove()},950);
    },520);
    clockT=setInterval(async function(){
      left--;m.querySelector('#nyTapTime').textContent=Math.max(0,left)+'s';
      if(left>0)return;
      clearInterval(spawnT);clearInterval(clockT);playing=false;
      m.querySelector('#nyTapStart').disabled=false;area.innerHTML='';
      if(score>=15){
        m.querySelector('#nyTapMsg').textContent='Score '+score+' — you win! 🎉';
        nyFireworks(6);nyCoinRain(30);
        try{var amt=await vault.claimGameWin('fireworkstap');
          m.querySelector('#nyTapMsg').innerHTML='Score '+score+' — <b style="color:#4ade80">you win '+fmtN(amt)+'!</b>';
          if(typeof window.refresh==='function')refresh();
        }catch(e){m.querySelector('#nyTapMsg').textContent='Score '+score+' — '+(e.message||'payout no enter, try again.')}
      }else{
        m.querySelector('#nyTapMsg').textContent='Score '+score+'/15 — small remain. Try again, Yami no dey give up.';
      }
    },1000);
  };
}

/* 8. 2027 Photo Frame — shareable player card. */
function makeFrame(){
  var c=document.createElement('canvas');c.width=1080;c.height=1350;
  var x=c.getContext('2d');
  var g=x.createLinearGradient(0,0,1080,1350);
  g.addColorStop(0,'#2e1065');g.addColorStop(.55,'#7c3aed');g.addColorStop(1,'#db2777');
  x.fillStyle=g;x.fillRect(0,0,1080,1350);
  x.strokeStyle='#fcd34d';x.lineWidth=18;x.strokeRect(36,36,1008,1278);
  x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=4;x.strokeRect(70,70,940,1210);
  var cols=['#fcd34d','#f472b6','#a78bfa','#34d399','#fff'];
  for(var i=0;i<160;i++){x.fillStyle=cols[i%5];x.globalAlpha=.35+Math.random()*.65;
    x.beginPath();x.arc(Math.random()*1080,Math.random()*1350,2+Math.random()*5,0,7);x.fill();}
  x.globalAlpha=1;x.textAlign='center';
  x.font='90px sans-serif';x.fillText('🎆🥂🎆',540,240);
  x.fillStyle='#fcd34d';x.font='bold 92px Georgia,serif';
  x.fillText('Happy New Year',540,390);x.fillText('2027!',540,500);
  x.fillStyle='#fff';x.font='bold 64px sans-serif';
  x.fillText('@'+username(),540,680);
  var bal=(document.getElementById('hBal')||{}).textContent||'';
  if(bal){x.font='52px sans-serif';x.fillStyle='#fde68a';x.fillText(bal.trim(),540,780);}
  x.fillStyle='#ede9fe';x.font='44px sans-serif';
  x.fillText('I dey play New Yearizzy 🎮',540,950);
  x.fillText('Money rain open till Jan 7',540,1020);
  x.fillStyle='#fcd34d';x.font='bold 54px sans-serif';
  x.fillText('is.gd/4513uU',540,1160);
  c.toBlob(async function(blob){
    if(!blob){toastN('Frame no gree make. Try again.','error');return}
    var file=new File([blob],'new-yearizzy-2027.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:'Happy New Year 2027 — New Yearizzy'});nyFireworks(3);return}catch(e){if(e.name==='AbortError')return}
    }
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='new-yearizzy-2027.png';a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href)},4000);
    toastN('2027 frame don download 🖼️ Share am for WhatsApp/Facebook.','success');nyFireworks(3);
  },'image/png');
}

/* 5. Resolution Wall — post, like, wager; biggest pot on top. */
var resOpen=false;
async function toggleResWall(){
  var box=document.getElementById('nyResWall');if(!box)return;
  resOpen=!resOpen;box.style.display=resOpen?'block':'none';
  if(!resOpen)return;
  box.innerHTML='<h3 style="color:#fcd34d;text-align:center">📜 2027 Resolution Wall</h3>'+
   '<p class="muted" style="text-align:center;font-size:13px">Post your resolution. People fit like am and wager — biggest pot na top of wall.</p>'+
   '<div style="display:flex;gap:6px"><input id="nyResText" maxlength="140" placeholder="For 2027, I go..." style="flex:1">'+
   '<button class="btn" id="nyResPost">Post</button></div><div id="nyResList"><p class="muted">Dey load...</p></div>';
  box.querySelector('#nyResPost').onclick=async function(){
    var t=box.querySelector('#nyResText').value.trim();
    if(t.length<3){toastN('Write your resolution first.','error');return}
    this.disabled=true;
    try{await vault.postResolution(t);toastN('Resolution don enter wall 📜','success');nyFireworks(3);loadResWall();}
    catch(e){toastN(e.message,'error');this.disabled=false}
  };
  loadResWall();
}
async function loadResWall(){
  var list=document.getElementById('nyResList');if(!list)return;
  var rows=[];
  try{rows=await vault.listResolutions()||[]}catch(e){}
  rows=rows.slice().sort(function(a,b){return ((+b.yes_pot||0)+(+b.no_pot||0))-((+a.yes_pot||0)+(+a.no_pot||0))});
  if(!rows.length){list.innerHTML='<p class="muted">No resolution yet. Post the first one!</p>';return}
  list.innerHTML=rows.slice(0,20).map(function(r){
    var pot=(+r.yes_pot||0)+(+r.no_pot||0);
    var liked=localStorage.getItem('ny_like_'+r.id)==='1';
    var likeCount=+(localStorage.getItem('ny_likes_'+r.id)||0);
    return '<div class="ny-res"><b>@'+esc(r.username)+'</b> <span class="muted">'+(r.status==='open'?'OPEN':r.status==='kept'?'✅ KEPT':'💔 BROKEN')+'</span>'+
     '<p style="margin:6px 0;font-size:16px">“'+esc(r.text)+'”</p>'+
     '<p class="muted" style="font-size:13px">Pot: <b>'+fmtN(pot)+'</b> · ❤️ '+likeCount+'</p>'+
     '<div style="display:flex;gap:6px;flex-wrap:wrap">'+
     '<button class="ghost" data-nylike="'+r.id+'">'+(liked?'❤️ Liked':'🤍 Like')+'</button>'+
     (r.status==='open'&&!r.mine&&!r.my_wager?'<button class="btn" data-nywager="'+r.id+'">✅ E go keep am</button><button class="ghost" data-nywagerno="'+r.id+'">💔 E go break am</button>':'')+
     '</div></div>';
  }).join('');
  list.querySelectorAll('[data-nylike]').forEach(function(b){b.onclick=function(){
    var id=b.getAttribute('data-nylike'),k='ny_like_'+id,ck='ny_likes_'+id;
    if(localStorage.getItem(k)==='1')return;
    localStorage.setItem(k,'1');localStorage.setItem(ck,String(+(localStorage.getItem(ck)||0)+1));
    nyFireworks(1);loadResWall();
  }});
  list.querySelectorAll('[data-nywager]').forEach(function(b){b.onclick=function(){if(typeof window.wagerRes==='function')wagerRes(+b.getAttribute('data-nywager'),true).then(loadResWall)}});
  list.querySelectorAll('[data-nywagerno]').forEach(function(b){b.onclick=function(){if(typeof window.wagerRes==='function')wagerRes(+b.getAttribute('data-nywagerno'),false).then(loadResWall)}});
}

window.__nyApps={envelope:openEnvelope,tap:openTapGame,frame:makeFrame,reswall:function(){var b=document.getElementById('nyResWall');if(b){b.style.display='block';resOpen=false;toggleResWall();var sec=document.getElementById('ny2027');if(sec)sec.scrollIntoView({behavior:'smooth'})}}};
/* Boot: wait for login/home, then banner + welcome fireworks once per session. */
var bootTries=0;
var boot=setInterval(function(){
  bootTries++;
  var loggedIn=!!window.__vaultName;
  if(loggedIn&&buildBanner()){
    clearInterval(boot);
    if(!sessionStorage.getItem('ny2027_welcomed')){
      sessionStorage.setItem('ny2027_welcomed','1');
      setTimeout(function(){nyFireworks(5);nyCoinRain(22)},700);
    }
  }
  if(bootTries>120)clearInterval(boot);
},500);
})();
