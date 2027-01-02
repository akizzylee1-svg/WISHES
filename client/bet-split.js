/* Bets = football only. Everything else stays on Games side. */
(function(){
function footballCard(){
  var hs=document.querySelectorAll('#p-games h2');
  for(var i=0;i<hs.length;i++){if(hs[i].textContent.indexOf('Football Betting')>-1)return hs[i].closest('.card')}
  return null;
}
function apply(kind){
  var fc=footballCard();if(!fc)return;
  var cards=document.querySelectorAll('#p-games > .card');
  cards.forEach(function(c){
    if(kind==='bet'){c.style.display=(c===fc)?'':'none'}
    else if(kind==='games'){c.style.display=(c===fc)?'none':''}
  });
  if(kind==='bet'){fc.scrollIntoView({behavior:'smooth'})}
}
var tries=0;
var iv=setInterval(function(){
  tries++;
  if(typeof window.openPhoneApp==='function'&&!window.__betSplit){
    window.__betSplit=true;
    var orig=window.openPhoneApp;
    window.openPhoneApp=function(kind){
      orig(kind);
      if(kind==='bet'||kind==='games'){setTimeout(function(){apply(kind)},60)}
    };
    clearInterval(iv);
  }
  if(tries>40)clearInterval(iv);
},300);
})();
