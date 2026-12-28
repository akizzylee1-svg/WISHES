// Santa Chase — 3-lane endless runner (Subway Surfers style), canvas HD
(function(){
let cv,ctx,W,H,raf,running=false,lane=1,x=0,y=0,vy=0,slide=0,speed=6,score=0,coins=0,obs=[],coinArr=[],frame=0,lastSpawn=0;
const laneX=l=>W*(0.25+0.25*l);
function init(){
  cv=document.getElementById('santaCanvas'); if(!cv)return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  W=cv.clientWidth||340; H=cv.clientHeight||520; cv.width=W*dpr; cv.height=H*dpr; cv.style.height=H+'px';
  ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
  let sx=0,sy=0;
  cv.ontouchstart=e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY};
  cv.ontouchend=e=>{const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;
    if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>24)move(dx>0?1:-1);
    else if(dy<-24)jump(); else if(dy>24)doSlide();};
  draw();
}
function move(d){lane=Math.max(0,Math.min(2,lane+d))}
function jump(){if(y===0){vy=-15;slide=0}}
function doSlide(){if(y===0)slide=28}
function start(){
  init(); lane=1;x=laneX(1);y=0;vy=0;slide=0;speed=6;score=0;coins=0;obs=[];coinArr=[];frame=0;running=true;
  document.getElementById('santaScore').textContent='Score 0 · 🪙 0';
  cancelAnimationFrame(raf); loop();
}
function spawn(){
  const l=Math.floor(Math.random()*3);
  const type=Math.random()<0.5?'barrier':'train';
  obs.push({lane:l,z:1,type});
  if(Math.random()<0.7){const cl=Math.floor(Math.random()*3);for(let i=0;i<5;i++)coinArr.push({lane:cl,z:1+i*0.06})}
}
function loop(){
  if(!running)return;
  frame++; score+=Math.round(speed/3); speed=Math.min(16,speed+0.008);
  if(frame-lastSpawn>Math.max(38,80-speed*3)){spawn();lastSpawn=frame}
  x+=(laneX(lane)-x)*0.22;
  if(y<0||vy<0){y+=vy;vy+=0.9;if(y>=0){y=0;vy=0}}
  if(slide>0)slide--;
  obs.forEach(o=>o.z-=speed/900); coinArr.forEach(c=>c.z-=speed/900);
  // collisions at z~0
  for(const o of obs){ if(o.z<0.04&&o.z>-0.04&&o.lane===lane){
    const cleared=o.type==='barrier'?y<-55:slide>0;
    if(!cleared)return gameOver();
  }}
  coinArr=coinArr.filter(c=>{ if(c.z<0.04&&c.z>-0.04&&c.lane===lane&&y>-90){coins++;return false} return c.z>-0.1});
  obs=obs.filter(o=>o.z>-0.1);
  document.getElementById('santaScore').textContent='Score '+score+' · 🪙 '+coins;
  draw(); raf=requestAnimationFrame(loop);
}
function draw(){
  if(!ctx)return;
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0f172a');g.addColorStop(0.55,'#1e3a5f');g.addColorStop(1,'#292524');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // buildings + snow
  ctx.fillStyle='#111827';
  for(let i=0;i<7;i++){const bw=W/6,bh=70+((i*53)%90);ctx.fillRect(i*bw,H*0.52-bh,bw-6,bh);
    ctx.fillStyle='#fcd34d';for(let r=0;r<4;r++)for(let c=0;c<3;c++)if((i+r+c)%2)ctx.fillRect(i*bw+8+c*14,H*0.52-bh+12+r*20,7,9);ctx.fillStyle='#111827';}
  ctx.fillStyle='rgba(255,255,255,.85)';
  for(let i=0;i<50;i++){ctx.beginPath();ctx.arc((i*67+frame*2)%W,(i*41+frame*3)%(H*0.6),1.8,0,7);ctx.fill()}
  // track perspective
  const horizon=H*0.52, ground=H;
  ctx.fillStyle='#44403c';ctx.beginPath();ctx.moveTo(W*0.32,horizon);ctx.lineTo(W*0.68,horizon);ctx.lineTo(W,ground);ctx.lineTo(0,ground);ctx.fill();
  for(let l=0;l<3;l++){ctx.strokeStyle='#d6d3d1';ctx.lineWidth=3;ctx.beginPath();
    ctx.moveTo(W*(0.42+0.08*l),horizon);ctx.lineTo(laneX(l)-26,ground);ctx.stroke();
    ctx.beginPath();ctx.moveTo(W*(0.46+0.08*l),horizon);ctx.lineTo(laneX(l)+26,ground);ctx.stroke();}
  for(let i=0;i<8;i++){const t=((i/8)+(frame*speed/900)%0.125);const yy=horizon+(ground-horizon)*t*t;
    ctx.strokeStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.moveTo(W*0.32-(W*0.32)*t,yy);ctx.lineTo(W*0.68+(W*0.32)*t,yy);ctx.stroke();}
  const proj=(l,z)=>{const t=1-z;return{x:W/2+(laneX(l)-W/2)*t*t,y:horizon+(ground-horizon)*t*t,s:0.25+0.75*t*t}};
  // coins
  coinArr.slice().sort((a,b)=>b.z-a.z).forEach(c=>{const p=proj(c.lane,c.z);
    ctx.font=(26*p.s)+'px serif';ctx.textAlign='center';ctx.fillText('🪙',p.x,p.y-30*p.s)});
  // obstacles
  obs.slice().sort((a,b)=>b.z-a.z).forEach(o=>{const p=proj(o.lane,o.z);
    ctx.textAlign='center';
    if(o.type==='train'){ctx.font=(86*p.s)+'px serif';ctx.fillText('🚆',p.x,p.y)}
    else{ctx.font=(58*p.s)+'px serif';ctx.fillText('🚧',p.x,p.y)}});
  // Santa
  const baseY=H-46+y;
  ctx.font=slide>0?'44px serif':'64px serif';ctx.textAlign='center';
  ctx.fillText(slide>0?'🛷':'🎅',x,baseY);
  if(!running){ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#fcd34d';ctx.font='bold 30px sans-serif';ctx.fillText('🎅 SANTA CHASE',W/2,H/2-10);
    ctx.fillStyle='#fff';ctx.font='16px sans-serif';ctx.fillText('Swipe ← → move · ↑ jump · ↓ slide',W/2,H/2+24);}
}
async function gameOver(){
  running=false;draw();
  const el=document.getElementById('santaScore');
  el.innerHTML='💥 Caught! Score <b>'+score+'</b> · 🪙 '+coins;
  if(window.SFX)SFX.error();
  if(score>=500&&window.vault){
    try{const amt=await vault.claimGameWin('santa');el.innerHTML+=' · <b style="color:#4ade80">Win '+fmt(amt)+' 🎉</b>';burst(120);refresh();}
    catch(e){el.innerHTML+=' · <span class="muted">'+esc(e.message)+'</span>'}
  } else el.innerHTML+=' · <span class="muted">Reach 500 score win money</span>';
}
window.santaStart=start;window.santaMove=move;window.santaJump=jump;window.santaSlide=doSlide;window.santaInit=init;
document.addEventListener('keydown',e=>{if(!running)return;
  if(e.key==='ArrowLeft')move(-1);else if(e.key==='ArrowRight')move(1);
  else if(e.key==='ArrowUp')jump();else if(e.key==='ArrowDown')doSlide();});
})();
