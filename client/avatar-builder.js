// Live animated avatar builder. Design code: cx:skin,hair,hairColor,outfit,accessory,bg
window.AVB = {
  skins: ['#8d5524','#a9713a','#c68642','#e0ac69','#f1c27d','#ffdbac'],
  hairStyles: ['Fade','Afro','Braids','Waves','Mohawk','Bald'],
  hairColors: ['#111111','#3b2314','#6b4423','#b8860b','#c0c0c0','#7c3aed','#dc2626','#2563eb'],
  outfits: ['#dc2626','#f59e0b','#16a34a','#2563eb','#7c3aed','#111827','#ec4899','#f8fafc'],
  outfitNames: ['Red','Gold','Green','Blue','Purple','Black','Pink','White'],
  accessories: ['None','Shades','Gold chain','Cap','Earrings','Crown'],
  bgs: ['#fcd34d','#38bdf8','#4ade80','#f472b6','#a78bfa','#111827','#f97316','#0ea5e9']
};
window.avbParse = function(code){
  const d = [1,0,0,1,1,0];
  if (typeof code === 'string' && code.startsWith('cx:')) {
    code.slice(3).split(',').forEach((v,i)=>{ const n=parseInt(v,10); if(!isNaN(n)) d[i]=n; });
  }
  return d;
};
window.avbSvg = function(code, px){
  px = px || 72;
  const [skin,hair,hc,outfit,acc,bg] = window.avbParse(code);
  const S=window.AVB.skins[skin%6], H=window.AVB.hairColors[hc%8],
        O=window.AVB.outfits[outfit%8], B=window.AVB.bgs[bg%8];
  let hairSvg='';
  if(hair===0) hairSvg=`<path d="M32 34a18 16 0 0 1 36 0l-2-8a20 14 0 0 0-32 0z" fill="${H}"/>`;
  else if(hair===1) hairSvg=`<circle cx="50" cy="26" r="20" fill="${H}"/><circle cx="34" cy="32" r="10" fill="${H}"/><circle cx="66" cy="32" r="10" fill="${H}"/>`;
  else if(hair===2) hairSvg=`<path d="M30 38a20 18 0 0 1 40 0v22h-6V40a14 12 0 0 0-28 0v20h-6z" fill="${H}"/>`;
  else if(hair===3) hairSvg=`<path d="M31 36a19 15 0 0 1 38 0c-6-4-12 2-19-1s-13-3-19 1z" fill="${H}"/>`;
  else if(hair===4) hairSvg=`<path d="M44 30c0-14 4-20 6-22 2 2 6 8 6 22z" fill="${H}"/>`;
  let accSvg='';
  if(acc===1) accSvg=`<rect x="33" y="42" width="14" height="8" rx="3" fill="#111"/><rect x="53" y="42" width="14" height="8" rx="3" fill="#111"/><rect x="46" y="44" width="8" height="3" fill="#111"/>`;
  else if(acc===2) accSvg=`<path d="M38 68q12 12 24 0" stroke="#fcd34d" stroke-width="4" fill="none"/><circle cx="50" cy="78" r="4" fill="#fcd34d"/>`;
  else if(acc===3) accSvg=`<path d="M30 32a20 14 0 0 1 40 0z" fill="#dc2626"/><rect x="26" y="30" width="48" height="6" rx="3" fill="#991b1b"/>`;
  else if(acc===4) accSvg=`<circle cx="30" cy="52" r="3.5" fill="#fcd34d"/><circle cx="70" cy="52" r="3.5" fill="#fcd34d"/>`;
  else if(acc===5) accSvg=`<path d="M34 24l6-10 10 8 10-8 6 10z" fill="#fcd34d" stroke="#b8860b"/>`;
  const uid = Math.random().toString(36).slice(2,8);
  return `<svg width="${px}" height="${px}" viewBox="0 0 100 100" style="border-radius:50%;vertical-align:middle" role="img" aria-label="avatar">
  <style>.bob${uid}{animation:bob${uid} 2.2s ease-in-out infinite;transform-origin:50px 90px}
  .eye${uid}{animation:blink${uid} 3.4s infinite;transform-origin:center;transform-box:fill-box}
  .arm${uid}{animation:wave${uid} 1.6s ease-in-out infinite;transform-origin:72px 72px}
  @keyframes bob${uid}{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
  @keyframes blink${uid}{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
  @keyframes wave${uid}{0%,100%{transform:rotate(0)}50%{transform:rotate(-24deg)}}</style>
  <circle cx="50" cy="50" r="50" fill="${B}"/>
  <g class="bob${uid}">
    <path d="M24 100c2-18 12-26 26-26s24 8 26 26z" fill="${O}"/>
    <path class="arm${uid}" d="M72 72l14-16" stroke="${S}" stroke-width="9" stroke-linecap="round"/>
    <circle cx="50" cy="46" r="20" fill="${S}"/>
    ${hairSvg}
    <circle class="eye${uid}" cx="42" cy="46" r="2.6" fill="#111"/>
    <circle class="eye${uid}" cx="58" cy="46" r="2.6" fill="#111"/>
    <path d="M42 56q8 6 16 0" stroke="#111" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${accSvg}
  </g></svg>`;
};
