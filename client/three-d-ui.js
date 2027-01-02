/* New Yearizzy 3D UI — poster style: glossy, deep, popping */
(function(){
const css=`
body{background:radial-gradient(120% 60% at 50% -10%,#5b21b6 0%,#2a1060 45%,#160a38 100%)!important}
h1,h2,h3{text-shadow:0 2px 0 rgba(0,0,0,.35),0 4px 14px rgba(0,0,0,.45)}
.card{background:linear-gradient(165deg,rgba(255,255,255,.16),rgba(255,255,255,.05) 55%,rgba(0,0,0,.18))!important;border:1px solid rgba(255,214,120,.45)!important;border-radius:26px!important;box-shadow:0 18px 34px rgba(0,0,0,.5),inset 0 2px 0 rgba(255,255,255,.35),inset 0 -10px 22px rgba(0,0,0,.28)!important;transform:perspective(900px) rotateX(1.2deg)}
.btn{background:linear-gradient(180deg,#ffe27a,#ffb300 55%,#f59e0b)!important;color:#3b1d00!important;border:0!important;border-radius:18px!important;font-weight:900!important;box-shadow:0 7px 0 #b45309,0 16px 28px rgba(0,0,0,.5),inset 0 2px 0 rgba(255,255,255,.8)!important;transition:transform .08s,box-shadow .08s}
.btn:active{transform:translateY(5px)!important;box-shadow:0 2px 0 #b45309,0 8px 16px rgba(0,0,0,.5),inset 0 2px 0 rgba(255,255,255,.8)!important}
.ghost{border-radius:16px!important;box-shadow:0 5px 0 rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.35)!important;transition:transform .08s,box-shadow .08s}
.ghost:active{transform:translateY(4px)!important;box-shadow:0 1px 0 rgba(0,0,0,.4)!important}
.appgrid{gap:20px 10px!important}
.appgrid button{font-weight:800!important;text-shadow:0 2px 6px rgba(0,0,0,.7)}
.appgrid .ai{width:66px!important;height:66px!important;border-radius:21px!important;font-size:34px!important;background:linear-gradient(155deg,#ffffff,#dbeafe 45%,#93c5fd)!important;box-shadow:0 8px 0 rgba(0,0,0,.35),0 20px 30px rgba(0,0,0,.55),inset 0 3px 0 #fff,inset 0 -8px 14px rgba(0,0,0,.18)!important;transform:perspective(500px) rotateX(8deg)}
.appgrid button:active .ai{transform:translateY(5px) scale(.96)!important;box-shadow:0 3px 0 rgba(0,0,0,.35),0 10px 18px rgba(0,0,0,.5),inset 0 3px 0 #fff!important}
.quickgrid{gap:14px!important}
.quickgrid button{border-radius:24px!important;padding:18px 4px!important;border:1px solid rgba(255,255,255,.4)!important;box-shadow:0 8px 0 rgba(0,0,0,.4),0 20px 32px rgba(0,0,0,.55),inset 0 3px 0 rgba(255,255,255,.55),inset 0 -12px 20px rgba(0,0,0,.3)!important;transform:perspective(600px) rotateX(6deg);transition:transform .08s,box-shadow .08s}
.quickgrid button:active{transform:translateY(6px)!important;box-shadow:0 2px 0 rgba(0,0,0,.4),0 10px 18px rgba(0,0,0,.5)!important}
.quickgrid .qi{font-size:38px!important;filter:drop-shadow(0 6px 6px rgba(0,0,0,.5))}
.chip{border-radius:18px!important;box-shadow:0 6px 0 rgba(0,0,0,.35),0 14px 24px rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.3)!important}
#bottomNav{box-shadow:0 -14px 34px rgba(0,0,0,.6),inset 0 2px 0 rgba(255,214,120,.5)!important;border-top:1px solid rgba(255,214,120,.5)!important}
#phoneMenu{box-shadow:0 34px 80px rgba(0,0,0,.75),inset 0 2px 0 rgba(255,255,255,.4)!important}
.modal .card,.window{box-shadow:0 30px 70px rgba(0,0,0,.7),inset 0 2px 0 rgba(255,255,255,.4)!important}
input,select,textarea{border-radius:16px!important;box-shadow:inset 0 4px 10px rgba(0,0,0,.45),0 2px 0 rgba(255,255,255,.18)!important}
.ny3d-coin{position:fixed;z-index:0;pointer-events:none;font-size:26px;opacity:.5;filter:drop-shadow(0 8px 8px rgba(0,0,0,.5));animation:ny3dfloat 7s ease-in-out infinite}
@keyframes ny3dfloat{0%,100%{transform:translateY(0) rotate(-8deg)}50%{transform:translateY(-22px) rotate(10deg)}}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
/* floating poster coins, light */
const spots=[[4,16],[92,12],[8,58],[90,52],[14,84],[86,82]];
spots.forEach(function(s,i){const c=document.createElement('div');c.className='ny3d-coin';c.textContent=i%2?'✨':'🪙';c.style.left=s[0]+'vw';c.style.top=s[1]+'vh';c.style.animationDelay=(i*0.9)+'s';document.body.appendChild(c);});
})();
