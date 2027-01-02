/* Tidy homepage: keep header, banner, 2027 card, daily reward, rewards
   pointer, quick games and winners. Everything else goes behind one
   "More" button so homepage no scatter. Nothing is removed. */
(function(){
'use strict';
var HIDE=['scene3d','countdown','janPack','growthFeed2','growthFeed3',
          'dailyBox','roomBox','eventBanner'];
function recoveryCard(){
  var cards=document.querySelectorAll('#p-home .card');
  for(var i=0;i<cards.length;i++){
    if(/Password recovery code/.test(cards[i].textContent))return cards[i];
  }
  return null;
}
function tidy(){
  if(!window.__vaultName)return false;
  var moved=[];
  HIDE.forEach(function(id){
    var el=document.getElementById(id);
    if(el&&!el.closest('#tidyMoreBody')&&el.style.display!=='none'){el.style.display='none';moved.push(el)}
  });
  var rec=recoveryCard();
  if(rec&&!rec.closest('#tidyMoreBody')&&rec.style.display!=='none'){rec.style.display='none';moved.push(rec)}
  if(document.getElementById('tidyMore'))return true;
  var anchor=document.getElementById('growthFeed')||document.getElementById('p-home');
  if(!anchor)return false;
  var sec=document.createElement('section');
  sec.id='tidyMore';sec.className='card';
  sec.style.cssText='margin-top:12px;text-align:center';
  sec.innerHTML='<button class="ghost" id="tidyMoreBtn" style="width:100%;padding:14px">'+
    '📂 More — missions, mystery box, lounge, season pass, recovery</button>'+
    '<div id="tidyMoreBody" style="display:none;text-align:left"></div>';
  anchor.parentNode.insertBefore(sec,anchor.nextSibling);
  var body=sec.querySelector('#tidyMoreBody');
  /* Move hidden sections inside More so their buttons still work. */
  ['growthFeed2','growthFeed3','dailyBox','roomBox'].forEach(function(id){
    var el=document.getElementById(id);
    if(el)body.appendChild(el);
  });
  if(rec)body.appendChild(rec);
  var open=false;
  sec.querySelector('#tidyMoreBtn').onclick=function(){
    open=!open;
    body.style.display=open?'block':'none';
    ['growthFeed2','growthFeed3','dailyBox','roomBox'].forEach(function(id){
      var el=document.getElementById(id);
      if(el)el.style.display=open?'':'none';
    });
    if(rec)rec.style.display=open?'':'none';
    this.textContent=open?'📂 Close More'
      :'📂 More — missions, mystery box, lounge, season pass, recovery';
    if(open)sec.scrollIntoView({behavior:'smooth',block:'start'});
  };
  return true;
}
var tries=0;
var boot=setInterval(function(){
  tries++;
  tidy();
  if(tries>40)clearInterval(boot);
},700);
})();
