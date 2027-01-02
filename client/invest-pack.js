/* Invest pack: crypto trading + houses/cars investment, game money only.
   Prices move by the same formula the server uses; server settles trades. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return typeof window.fmt==='function'?window.fmt(n):'₦'+Math.round(+n||0).toLocaleString()}
function toastN(m,t){if(typeof window.toast==='function')window.toast(m,t||'info')}
function modal(html){if(window.__nyModal)return window.__nyModal(html);
  var m=document.createElement('div');m.className='ny-modal';
  m.innerHTML='<div class="ny-box" style="text-align:left">'+html+'</div>';
  m.addEventListener('click',function(e){if(e.target===m)m.remove()});
  document.body.appendChild(m);return m}
function closeBtn(){return '<button class="ghost" onclick="this.closest(\'.ny-modal\').remove()" style="margin-top:12px">Close</button>'}
function fx(n){if(window.nyFireworks)nyFireworks(n||3);if(window.nyCoinRain)nyCoinRain(24)}

var ASSETS={
 crypto:[
  {id:'BTC',icon:'₿',name:'Bitcoin',base:150000000,seed:1},
  {id:'ETH',icon:'Ξ',name:'Ethereum',base:8000000,seed:2},
  {id:'SOL',icon:'◎',name:'Solana',base:250000,seed:3},
  {id:'DOGE',icon:'Ð',name:'Dogecoin',base:350,seed:4},
  {id:'AKIZZY',icon:'🎆',name:'Akizzy Coin',base:1000,seed:5}
 ],
 property:[
  {id:'lekki',icon:'🏠',name:'Lekki Duplex',base:80000000,seed:6},
  {id:'ikoyi',icon:'🏰',name:'Ikoyi Mansion',base:500000000,seed:7},
  {id:'abuja',icon:'🏡',name:'Abuja Bungalow',base:45000000,seed:8},
  {id:'village',icon:'🛖',name:'Village House',base:8000000,seed:9},
  {id:'corolla',icon:'🚗',name:'Toyota Corolla',base:12000000,seed:10},
  {id:'gwagon',icon:'🚙',name:'Benz G-Wagon',base:180000000,seed:11},
  {id:'range',icon:'🛻',name:'Range Rover',base:150000000,seed:12},
  {id:'keke',icon:'🛺',name:'Keke Napep',base:3500000,seed:13}
  ,{id:'banana',icon:'🏝️',name:'Banana Island Mansion',base:900000000,seed:14}
  ,{id:'eko',icon:'🌆',name:'Eko Atlantic Penthouse',base:350000000,seed:15}
  ,{id:'maitama',icon:'🏛️',name:'Maitama Villa',base:400000000,seed:16}
  ,{id:'rolls',icon:'🚘',name:'Rolls Royce',base:600000000,seed:17}
  ,{id:'lambo',icon:'🏎️',name:'Lamborghini',base:450000000,seed:18}
  ,{id:'ferrari',icon:'🏎️',name:'Ferrari',base:500000000,seed:19}
  ,{id:'cruiser',icon:'🚙',name:'Land Cruiser',base:120000000,seed:20}
  ,{id:'jet',icon:'✈️',name:'Private Jet',base:2500000000,seed:21}
  ,{id:'yacht',icon:'🛥️',name:'Luxury Yacht',base:1800000000,seed:22}
 ]
};
function isCrypto(id){return ASSETS.crypto.some(function(a){return a.id===id})}
function priceAt(a,epochSec){
  var vol=isCrypto(a.id)?0.25:0.06;
  var speed=isCrypto(a.id)?3600:86400;
  return Math.round(a.base*(1+vol*Math.sin(epochSec/speed+a.seed)));
}
function priceNow(a){return priceAt(a,Date.now()/1000)}
function changePct(a){
  var now=Date.now()/1000;
  var ago=isCrypto(a.id)?3600:86400;
  var p0=priceAt(a,now-ago),p1=priceAt(a,now);
  return p0?((p1-p0)/p0*100):0;
}
function spark(a){
  var now=Date.now()/1000,step=isCrypto(a.id)?600:14400,pts=[];
  for(var i=11;i>=0;i--)pts.push(priceAt(a,now-i*step));
  var min=Math.min.apply(null,pts),max=Math.max.apply(null,pts),range=(max-min)||1;
  var bars='▁▂▃▄▅▆▇█';
  return pts.map(function(p){return bars[Math.min(7,Math.floor((p-min)/range*8))]}).join('');
}
function findAsset(id){
  return ASSETS.crypto.concat(ASSETS.property).filter(function(a){return a.id===id})[0];
}

var APPS=[['📈','Crypto',function(){invest('crypto')}],
          ['🏠','Property',property]];
function build(){
  if(!window.__vaultName)return false;
  var grid=document.querySelector('#phoneMenu .appgrid');
  if(!grid)return false;
  if(!grid.querySelector('[data-investphone]')){
    APPS.forEach(function(app,i){
      var b=document.createElement('button');
      b.setAttribute('data-keep','1');b.setAttribute('data-investphone','1');
      b.innerHTML='<span class="ai" style="background:'+(i?'#fde68a':'#bbf7d0')+'">'+app[0]+'</span>'+app[1];
      b.onclick=app[2];
      grid.appendChild(b);
    });
  }
  return true;
}

async function invest(kind){
  var isC=kind==='crypto';
  var m=modal('<h3 style="color:#4ade80">'+(isC?'📈 Crypto Trading':'🏠 Houses & Cars')+'</h3>'+
   '<p class="muted">'+(isC
     ?'Buy low, sell high with game money. Prices dey move every hour. Akizzy Coin na our own coin 🎆'
     :'Invest for houses and cars with game money. Prices dey move small small every day. Buy share if full price too big.')+'</p>'+
   '<div id="invPort">Dey load portfolio...</div>'+
   '<h4 style="margin-top:14px">Market</h4><div id="invMarket"></div>'+closeBtn());
  var market=m.querySelector('#invMarket'),port=m.querySelector('#invPort');
  var holdings={};
  async function loadPortfolio(){
    holdings={};
    try{
      var rows=await vault.investPortfolio()||[];
      rows.forEach(function(r){holdings[r.asset]=r});
      var mine=rows.filter(function(r){return isCrypto(r.asset)===isC});
      var total=mine.reduce(function(s,r){return s+(+r.value||0)},0);
      port.innerHTML='<div class="jan-row"><span>💼 Your '+(isC?'crypto':'property')+
        ' portfolio</span><b style="color:#4ade80">'+fmtN(total)+'</b></div>'+
       (mine.length?mine.map(function(r){
         var a=findAsset(r.asset);
         var pl=(+r.price-+r.avg_price)*(+r.qty);
         return '<div class="jan-row"><span>'+(a?a.icon+' '+esc(a.name):esc(r.asset))+
          ' · '+(+r.qty).toFixed(4)+'</span><b>'+fmtN(r.value)+
          ' <span style="color:'+(pl>=0?'#4ade80':'#f87171')+'">('+(pl>=0?'+':'')+fmtN(pl)+')</span></b></div>'
       }).join(''):'<p class="muted">You never buy anything yet.</p>');
    }catch(e){
      port.innerHTML='<p class="muted">Portfolio never ready — server setup still dey pending.</p>';
    }
  }
  function renderMarket(){
    market.innerHTML=ASSETS[kind].map(function(a){
      var p=priceNow(a),ch=changePct(a),held=holdings[a.id];
      return '<div style="border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:10px;margin:8px 0">'+
       '<div class="jan-row"><span style="font-size:18px">'+a.icon+' <b>'+esc(a.name)+'</b></span>'+
       '<b>'+fmtN(p)+'</b></div>'+
       '<div class="jan-row"><span style="letter-spacing:2px;color:#4ade80">'+spark(a)+'</span>'+
       '<span style="color:'+(ch>=0?'#4ade80':'#f87171')+'">'+(ch>=0?'▲':'▼')+' '+Math.abs(ch).toFixed(1)+'%</span></div>'+
       (held?'<div class="jan-row"><span>You get</span><b>'+(+held.qty).toFixed(4)+' · '+fmtN(held.value)+'</b></div>':'')+
       '<div style="display:flex;gap:6px;margin-top:8px">'+
       '<input id="buy-'+a.id+'" type="number" min="10000" placeholder="Buy amount ₦" style="flex:1;min-width:0">'+
       '<button class="btn" data-buy="'+a.id+'">Buy</button></div>'+
       (held?'<div style="display:flex;gap:6px;margin-top:6px">'+
         [25,50,100].map(function(pc){
           return '<button class="ghost" data-sell="'+a.id+'" data-pc="'+pc+'" style="flex:1">Sell '+pc+'%</button>'}).join('')+
         '</div>':'')+
       '</div>';
    }).join('');
    market.querySelectorAll('[data-buy]').forEach(function(b){
      b.onclick=async function(){
        var id=b.getAttribute('data-buy');
        var amt=Math.floor(+market.querySelector('#buy-'+id).value||0);
        if(amt<10000){toastN('Minimum buy na ₦10,000','error');return}
        b.disabled=true;
        try{
          var r=await vault.investBuy(id,amt);
          toastN('You buy '+findAsset(id).name+' for '+fmtN(amt)+' 📈','success');fx(3);
          if(typeof window.refresh==='function')refresh();
          await loadPortfolio();renderMarket();
        }catch(e){toastN(e.message,'error');b.disabled=false}
      }});
    market.querySelectorAll('[data-sell]').forEach(function(b){
      b.onclick=async function(){
        var id=b.getAttribute('data-sell'),pc=+b.getAttribute('data-pc');
        var held=holdings[id];if(!held)return;
        b.disabled=true;
        try{
          var r=await vault.investSell(id,(+held.qty)*pc/100);
          toastN('Sold! '+fmtN(r&&r.proceeds)+' don enter balance 💰','success');fx(4);
          if(typeof window.refresh==='function')refresh();
          await loadPortfolio();renderMarket();
        }catch(e){toastN(e.message,'error');b.disabled=false}
      }});
  }
  await loadPortfolio();
  renderMarket();
}


/* Property ownership: buy am, na your own. No shares, no investment.
   Owned houses/cars show for your estate/garage, collect rent daily,
   sell back anytime at 90% of current price. */
async function property(){
  var m=modal('<h3 style="color:#fcd34d">🏠 My Properties</h3>'+
   '<p class="muted">Buy house or car, na <b>your own</b> be that. Collect rent every day, sell back anytime.</p>'+
   '<div id="propMine">Dey load your estate...</div>'+
   '<h4 style="margin-top:14px">🛒 Buy property</h4><div id="propMarket"></div>'+closeBtn());
  var mine=m.querySelector('#propMine'),market=m.querySelector('#propMarket');
  var holdings={};
  async function load(){
    holdings={};
    try{
      var rows=await vault.investPortfolio()||[];
      rows.forEach(function(r){holdings[r.asset]=r});
      var owned=ASSETS.property.filter(function(a){
        return holdings[a.id]&&Math.floor(+holdings[a.id].qty)>=1});
      mine.innerHTML=owned.length
        ?owned.map(function(a){
           var n=Math.floor(+holdings[a.id].qty);
           return '<div style="border:2px solid #fcd34d;border-radius:16px;padding:12px;margin:8px 0;text-align:center">'+
            '<div style="font-size:52px">'+a.icon+'</div>'+
            '<b style="font-size:19px">'+esc(a.name)+'</b>'+(n>1?' × '+n:'')+
            '<div style="color:#fcd34d;font-weight:900">👑 YOURS</div>'+
            '<button class="ghost" data-sellback="'+a.id+'" style="margin-top:8px">Sell back '+fmtN(priceNow(a)*0.9)+'</button></div>';
         }).join('')+
         '<button class="btn" id="rentBtn" style="width:100%">Collect daily rent ₦250,000 🏠</button>'
        :'<p class="muted" style="text-align:center">You never own property yet. Buy your first one below 👇</p>';
      var rent=mine.querySelector('#rentBtn');
      if(rent)rent.onclick=async function(){
        this.disabled=true;
        try{var amt=await vault.claimGameWin('rent');
          toastN('Rent don enter: '+fmtN(amt)+' 🏠','success');fx(4);
          if(typeof window.refresh==='function')refresh();
        }catch(e){toastN(e.message,'error');this.disabled=false}};
      mine.querySelectorAll('[data-sellback]').forEach(function(b){
        b.onclick=async function(){
          var id=b.getAttribute('data-sellback');b.disabled=true;
          try{var r=await vault.ownSell(id);
            toastN('Sold! '+fmtN(r&&r.proceeds)+' don enter balance 💰','success');fx(3);
            if(typeof window.refresh==='function')refresh();
            await load();render();
          }catch(e){toastN(e.message,'error');b.disabled=false}}});
    }catch(e){
      mine.innerHTML='<p class="muted">Estate never ready — server setup still dey pending.</p>';
    }
  }
  function render(){
    market.innerHTML=ASSETS.property.map(function(a){
      var owned=holdings[a.id]&&Math.floor(+holdings[a.id].qty)>=1;
      return '<div class="jan-row" style="align-items:center">'+
       '<span style="font-size:17px">'+a.icon+' <b>'+esc(a.name)+'</b>'+
       (owned?' <span style="color:#fcd34d">👑 owned</span>':'')+'<br>'+
       '<span class="muted">'+fmtN(priceNow(a))+'</span></span>'+
       '<button class="btn" data-own="'+a.id+'">Buy am</button></div>';
    }).join('');
    market.querySelectorAll('[data-own]').forEach(function(b){
      b.onclick=async function(){
        var id=b.getAttribute('data-own');b.disabled=true;
        try{await vault.ownBuy(id);
          toastN(findAsset(id).name+' na your own now 👑','success');fx(5);
          if(typeof window.refresh==='function')refresh();
          await load();render();
        }catch(e){toastN(e.message,'error');b.disabled=false}}});
  }
  await load();render();
}

var tries=0;
var boot=setInterval(function(){
  tries++;
  if(build())clearInterval(boot);
  if(tries>120)clearInterval(boot);
},500);
})();
