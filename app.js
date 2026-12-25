let S = {
  day:0, tab:'holding', activeEnt:0,
  enterprises:[],
  history:[],
  pricePct:0,
  lastMsg:''
};

function newEnt(type){
  return {
    loc: 0,          // индекс текущей локации
    seg: 'middle',   // выбранный сегмент
    id: S.enterprises.length,
    type,
    title: ENT_TYPES[type].title,
    money: type==='shop' ? 25000000000 : 0,
    area: type==='shop' ? 6 : 0,
    sellers:0, keepers:0, suppliers:0, workers:0, tech:0,
    rep: type==='shop' ? 20 : 0,
    loyalty: type==='shop' ? 50 : 0,
    sup:1, ads:0, depth:7,
    cats: ITEMS.map(c=>({ stock:0, price:c.m, m:c.m, pend:[], soldYesterday:0, salesLog:[], starveLog:[] })),
    rawStock:{}, prodStock:{},
    equip:{ conveyor:0, tech:0 },
    supplierChoice:'raw',
    autoSell:true,
    sellPrice:0,
    loc:0,
    seg:'middle',
    cart:{}, draft:{}, rec:{}, draftSup:1,
    co:[], ws:null,
    revAcc:0, purAcc:0, hireAcc:0, expAcc:0,
    history:[]
  };
}

const fmt = n => Math.round(n||0).toLocaleString('ru-RU');
const M = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
const dstr = d => { const x = new Date(2026,11,1+d); return x.getDate()+' '+M[x.getMonth()]; };

function season(c,m){
  const w=[11,0,1,2].includes(m), a=[8,9,10].includes(m), sp=[3,4].includes(m), su=[5,6,7].includes(m);
  if(c==='akb')  return w?1.8:(a||sp?1.1:0.5);
  if(c==='anti') return w?1.5:(su?0.7:0.9);
  if(c==='wip')  return (w||a)?1.4:0.8;
  if(c==='susp') return (sp||a)?1.25:(w?0.8:1);
  if(c==='oil')  return w?1.1:1;
  return 1;
}

const shopEnt = () => S.enterprises.find(e=>e.type==='shop');
const entsOfType = t => S.enterprises.filter(e=>e.type===t);
const usedV = e => {
  if(e.type!=='shop') return 0;
  return e.cats.reduce((s,c,i)=>{
    const stock=Number(c.stock)||0;
    const pend=(c.pend||[]).reduce((a,p)=>a+(Number(p.q)||0),0);
    const v=ITEMS[i]?Number(ITEMS[i].v)||0:0;
    return s+(stock+pend)*v;
  },0);
};
const capV = e => e.area*20 + e.keepers*60;
const maxO = e => e.keepers ? 200 : 60;
const units = e => Math.floor(e.area/6);
const maxSellers = e => units(e)*3;
const maxKeepers = e => units(e);
const capS = e => 10 + e.sellers*40;

function totalHoldingCash(){
  return S.enterprises.reduce((a,e)=>a+e.money,0);
}
function getSupplierList(e){
  const list = [];
  const seg = (e && SEGMENTS[e.seg]) || SEGMENTS.middle;
  const allowed = seg.suppliers || [0,1,2];

  allowed.forEach(idx=>{
    const s = SUP[idx];
    if(!s) return;
    list.push({ value:idx, label:s.n, type:'ext', ext:s });
  });

  S.enterprises.forEach(en=>{
    if(en.type==='shop') return;
    if(en.type==='wholesale' || ['oilfilter','paper','steel','rubber','sawmill'].includes(en.type)){
      // свои предприятия доступны всегда (или тоже по сегменту — на твой вкус)
      list.push({ value:'ent_'+en.id, label:en.title+' (холдинг)', type:'ent', ent:en });
    }
  });
  return list;
}

function getSelectedSupplier(e){
  const v = e.sup;
  if(typeof v === 'string' && v.indexOf('ent_')===0){
    const id = +v.slice(4);
    const en = S.enterprises.find(x=>x.id===id);
    if(en) return { type:'ent', ent:en, name:en.title, k:1, d:1, min:0 };
  }
  const idx = Math.max(0, Math.min(SUP.length-1, Number(v)||0));
  const s = SUP[idx];
  return { type:'ext', ext:s, name:s.n, k:s.k, d:s.d, min:s.min };
}
function payFromHolding(e, cost){
  if(cost<=0) return true;
  let need = cost;
  const order = [e, ...S.enterprises.filter(x=>x!==e)];
  for(const x of order){
    if(need<=0) break;
    const take = Math.min(x.money, need);
    x.money -= take;
    need -= take;
  }
  return need<=0;
}

function save(){ localStorage.setItem('larek3', JSON.stringify(S)); }

function sanitize(){
  S.day = Number(S.day)||0;
  S.tab = S.tab||'holding';
  S.activeEnt = Number(S.activeEnt)||0;
  S.enterprises = Array.isArray(S.enterprises)?S.enterprises:[];
  if(!S.enterprises.length){
    S.enterprises.push(newEnt('shop'));
  }
  S.enterprises.forEach((e,i)=>{
    e.id=i;
    e.money=Number(e.money)||0;
    e.revAcc=Number(e.revAcc)||0;
    e.purAcc=Number(e.purAcc)||0;
    e.hireAcc=Number(e.hireAcc)||0;
    e.expAcc=Number(e.expAcc)||0;
    e.cats = Array.isArray(e.cats)?e.cats:ITEMS.map(c=>({stock:0,price:c.m,m:c.m,pend:[],soldYesterday:0,salesLog:[],starveLog:[]}));
    e.rawStock = e.rawStock||{};
    e.prodStock = e.prodStock||{};
    e.equip = e.equip||{conveyor:0,tech:0};
    e.cart = e.cart||{};
    e.draft = e.draft||{};
    e.rec = e.rec||{};
    e.co = Array.isArray(e.co)?e.co:[];
    if(e.ws === undefined) e.ws = null;
    e.history = Array.isArray(e.history)?e.history:[];
    if(e.autoSell === undefined) e.autoSell = true;
    if(e.sellPrice === undefined) e.sellPrice = 0;
    if(e.loc === undefined) e.loc = 0;
    if(e.seg === undefined) e.seg = 'middle';
    if(e.loyalty === undefined) e.loyalty = e.type==='shop' ? 50 : 0;
  });
    S.enterprises.forEach(e=>{
    if(typeof e.sup === 'string' && e.sup.indexOf('ent_')===0){
      const id = +e.sup.slice(4);
      if(!S.enterprises.find(x=>x.id===id)) e.sup = 1;
    }
    if(e.supplierChoice && e.supplierChoice!=='raw'){
      const id = +e.supplierChoice;
      if(!S.enterprises.find(x=>x.id===id)) e.supplierChoice = 'raw';
    }
  });
  S.history = Array.isArray(S.history)?S.history:[];
  S.pricePct = Math.max(-50,Math.min(200,Number(S.pricePct)||0));
  S.logLines = Array.isArray(S.logLines)?S.logLines:[];
}

function load(){
  const s = localStorage.getItem('larek3');
  if(s){ try{ S = JSON.parse(s); sanitize(); }catch(e){ S = {day:0,tab:'holding',activeEnt:0,enterprises:[],history:[],pricePct:0,lastMsg:''}; S.enterprises.push(newEnt('shop')); } }
  else { S.enterprises.push(newEnt('shop')); }
}

function log(t){
  S.lastMsg = t;
  S.logLines = S.logLines || [];
  S.logLines.push(dstr(S.day)+': '+t);
  if(S.logLines.length>100) S.logLines.shift();
  const e = document.getElementById('log');
  if(e){ const d=document.createElement('div'); d.innerHTML=dstr(S.day)+': '+t; e.prepend(d); }
}

function showTab(t){ S.tab=t; save(); render(); }

function render(){
  const map = {holding:'page-holding', enterprise:'page-enterprise', dev:'page-dev', reports:'page-rep'};
  Object.keys(map).forEach(k=>{
    const el=document.getElementById(map[k]); if(el) el.style.display = S.tab===k?'':'none';
  });
  ['holding','enterprise','dev','reports'].forEach(k=>{
    const b=document.getElementById('tab-'+k); if(b) b.className = S.tab===k?'act':'';
  });
  if(S.tab==='holding') renderHolding();
  else if(S.tab==='enterprise') renderEnterprise();
  else if(S.tab==='dev') renderDev();
  else renderRep();
}

function holdingTotals(){
  let money=0, rev=0, pur=0, sal=0, rent=0, ads=0, tax=0, interest=0, hire=0, exp=0, profit=0;
  S.enterprises.forEach(e=>{
    money += e.money;
    e.history.slice(-7).forEach(r=>{
      rev+=r.rev||0; pur+=r.pur||0; sal+=r.sal||0; rent+=r.rent||0;
      ads+=r.ads||0; tax+=r.tax||0; interest+=r.interest||0;
      hire+=r.hire||0; exp+=r.exp||0; profit+=r.profit||0;
    });
  });
  return {money,rev,pur,sal,rent,ads,tax,interest,hire,exp,profit};
}

function renderHolding(){
  const t = holdingTotals();
  document.getElementById('holdingTop').innerHTML =
    '<div>📅 <b>'+dstr(S.day)+'</b></div>' +
    '<div>💰 Касса холдинга: <b>'+fmt(t.money)+' ₽</b></div>' +
    '<div>🏢 Предприятий: <b>'+S.enterprises.length+'</b></div>' +
    '<div>⭐ Ср. репутация: <b>'+Math.round(S.enterprises.reduce((a,e)=>a+(e.rep||0),0)/S.enterprises.length)+'</b></div>' +
    '<div style="margin-left:auto;"><button class="ok" style="font-size:15px;padding:10px 20px;" onclick="endDay()">Завершить день</button></div>';

  document.getElementById('holdingKpi').innerHTML =
    '<div>Выручка (7 дн.): <b class="plus">'+fmt(t.rev)+' ₽</b></div>' +
    '<div>Закупки: <b class="minus">'+fmt(t.pur)+' ₽</b></div>' +
    '<div>Зарплаты: <b class="minus">'+fmt(t.sal)+' ₽</b></div>' +
    '<div>Аренда: <b class="minus">'+fmt(t.rent)+' ₽</b></div>' +
    '<div>Реклама: <b class="minus">'+fmt(t.ads)+' ₽</b></div>' +
    '<div>Найм: <b class="minus">'+fmt(t.hire)+' ₽</b></div>' +
    '<div>Расширение: <b class="minus">'+fmt(t.exp)+' ₽</b></div>' +
    '<div>Налог: <b class="minus">'+fmt(t.tax)+' ₽</b></div>' +
    '<div>Проценты: <b class="minus">'+fmt(t.interest)+' ₽</b></div>' +
    '<div>Чистая прибыль: <b class="'+(t.profit>=0?'plus':'minus')+'">'+(t.profit>=0?'+':'−')+fmt(Math.abs(t.profit))+' ₽</b></div>';

  let h='';
  S.enterprises.forEach((e,i)=>{
    h += '<div class="card"><h4>'+ENT_TYPES[e.type].icon+' '+e.title+' <span class="badge">#'+(i+1)+'</span></h4>' +
      '<div class="small">'+ENT_TYPES[e.type].desc+'</div>' +
      '<div style="margin:8px 0;font-size:13px;">💰 '+fmt(e.money)+' ₽ · ⭐ '+Math.round(e.rep||0)+
      (e.type==='shop'?' · 🏬 '+e.area+' м²':'')+'</div>' +
      '<button class="ok" onclick="openEnt('+i+')">Открыть →</button>' +
      (e.type==='shop' ? '' : ' <button class="danger" onclick="liquidateEnt('+i+')">Ликвидировать</button>') +
      '</div>';
  });
  document.getElementById('entList').innerHTML = h || '<div class="small">Предприятий пока нет.</div>';

  const totalCash = totalHoldingCash();
  let c='';
  Object.keys(ENT_TYPES).forEach(k=>{
    if(k==='shop' && entsOfType('shop').length) return;
    const t2 = ENT_TYPES[k];
    const can = totalCash >= t2.baseCost;
    c += '<div class="card" style="display:inline-block;width:calc(33% - 10px);vertical-align:top;margin:5px;">' +
      '<h4>'+t2.icon+' '+t2.title+'</h4>' +
      '<div class="small">'+t2.desc+'</div>' +
      '<div style="margin:6px 0;font-size:12px;">' +
        'Земля: '+fmt(t2.land)+' ₽<br>' +
        'Здание: '+fmt(t2.building)+' ₽<br>' +
        'Разрешения: '+fmt(t2.permits)+' ₽' +
      '</div>' +
      '<div style="margin:6px 0;font-size:13px;">Итого CAPEX: <b>'+fmt(t2.baseCost)+' ₽</b></div>' +
      '<button onclick="createEnt(\''+k+'\')" '+(can?'':'disabled')+'>Создать</button></div>';
  });
  document.getElementById('createBox').innerHTML = c;
}

function createEnt(type){
  const t = ENT_TYPES[type];
  const totalCash = totalHoldingCash();
  if(totalCash < t.baseCost){
    log('⚠️ Не хватает денег в холдинге: нужно '+fmt(t.baseCost)+' ₽, есть '+fmt(totalCash)+' ₽.');
    save(); render(); return;
  }
  let need = t.baseCost;
  const shop = shopEnt();
  const order = [shop, ...S.enterprises.filter(e=>e!==shop)];
  for(const e of order){
    if(need<=0) break;
    const take = Math.min(e.money, need);
    e.money -= take;
    need -= take;
  }
  const e = newEnt(type);
  e.id = S.enterprises.length;
  e.money = 0;
  e.area = t.area || 0;
  S.enterprises.push(e);
  log('🏢 Открыто предприятие: '+t.title+'. CAPEX '+fmt(t.baseCost)+' ₽ (земля '+fmt(t.land)+', здание '+fmt(t.building)+', разрешения '+fmt(t.permits)+').');
  save(); render();
}
function liquidateEnt(i){
  const e = S.enterprises[i];
  if(!e) return;
  if(e.type==='shop'){
    log('⚠️ Магазин ликвидировать нельзя — это основа холдинга.');
    save(); render(); return;
  }
  if(!confirm('Ликвидировать «'+e.title+'»? Имущество будет продано за 50% стоимости, товар — по закупочной цене.')) return;

  // 1) возврат за имущество: 50% от CAPEX (земля+здание+разрешения)
  const t = ENT_TYPES[e.type];
  const salvage = Math.round((t.baseCost || 0) * 0.5);

  // 2) возврат за сырьё и готовую продукцию
  let rawValue = 0;
  for(const r in e.rawStock){
    const q = e.rawStock[r]||0;
    if(q>0){
      const price = RAW[r] ? RAW[r].b : 1000;
      rawValue += q*price;
    }
  }
  let prodValue = 0;
  for(const k in e.prodStock){
    const q = e.prodStock[k]||0;
    if(q>0){
      const price = ITEMS[k] ? ITEMS[k].b : (RAW[k] ? RAW[k].b : 1000);
      prodValue += q*price;
    }
  }
  // для магазина (на всякий случай, если когда-то разрешим) — товар на складе
  let catsValue = 0;
  if(e.type==='shop'){
    e.cats.forEach((c,idx)=>{
      const q = c.stock||0;
      if(q>0) catsValue += q*ITEMS[idx].b;
    });
  }

  const total = salvage + rawValue + prodValue + catsValue;

  // 3) начисляем на счёт предприятия, затем удаляем — общая касса холдинга увидит деньги
  e.money += total;

  log('🧹 Ликвидировано «'+e.title+'». Возврат: имущество '+fmt(salvage)+' ₽, сырьё '+fmt(rawValue)+' ₽, продукция '+fmt(prodValue)+' ₽. Итого +'+fmt(total)+' ₽.');

  S.enterprises.splice(i, 1);

  // 4) чистим ссылки на удалённое предприятие
  S.enterprises.forEach(x=>{
    if(typeof x.sup === 'string' && x.sup.indexOf('ent_')===0){
      const id = +x.sup.slice(4);
      if(!S.enterprises.find(y=>y.id===id)) x.sup = 1; // сброс на «База»
    }
    if(x.supplierChoice && x.supplierChoice!=='raw'){
      const id = +x.supplierChoice;
      if(!S.enterprises.find(y=>y.id===id)) x.supplierChoice = 'raw';
    }
  });

  // 5) если активным был удалённый — переключаемся на магазин
  S.activeEnt = 0;
  S.tab = 'holding';
  save(); render();
}
function openEnt(i){ S.activeEnt=i; S.tab='enterprise'; save(); render(); }

function renderEnterprise(){
  const e = S.enterprises[S.activeEnt];
  if(!e){ S.tab='holding'; render(); return; }
  document.getElementById('entTop').innerHTML =
    '<div>'+ENT_TYPES[e.type].icon+' <b>'+e.title+'</b></div>' +
    '<div>📅 <b>'+dstr(S.day)+'</b></div>' +
    '<div>💰 <b>'+fmt(e.money)+' ₽</b></div>' +
    (e.type==='shop'?'<div>🏬 <b>'+e.area+' м²</b>, склад: <b>'+Math.round(usedV(e))+' / '+capV(e)+'</b></div>':'') +
    (e.type==='shop'?'<div>📍 <b>'+(LOCATIONS[e.loc]?LOCATIONS[e.loc].n:'Спальный район')+'</b> · сегмент: <b>'+(SEGMENTS[e.seg]?SEGMENTS[e.seg].n:'Средний')+'</b> · поток ×'+(LOCATIONS[e.loc]?LOCATIONS[e.loc].flow:1).toFixed(1)+' · наценка до +'+Math.round(((SEGMENTS[e.seg]?SEGMENTS[e.seg].priceCap:1.4)-1)*100)+'%</div>':'') +
        '<div>⭐ Репутация: <b>'+Math.round(e.rep||0)+'</b> · 🤝 Лояльность: <b>'+Math.round(e.loyalty||0)+'</b>' +
      (e.type==='shop'?' <span class="small">(+1/день, если средняя цена продаж ≤ 102% рынка; −1, если &gt; 150%)</span>':'')+
    '</div>' +
    (e.type==='shop'?'':'<div>Автопродажа: <b>'+(e.autoSell?'вкл':'выкл')+'</b> <button onclick="toggleAutoSell()">'+(e.autoSell?'Выключить':'Включить')+'</button></div>') +
    '<button onclick="S.tab=\'holding\';render()">← Назад</button>';

  if(e.type==='shop') renderShop(e);
  else if(e.type==='wholesale') renderWholesale(e);
  else renderFactory(e);
}
function toggleAutoSell(){
  const e = S.enterprises[S.activeEnt];
  if(!e) return;
  e.autoSell = !e.autoSell;
  log('🔁 Автопродажа для «'+e.title+'»: '+(e.autoSell?'включена':'выключена')+'.');
  save(); render();
}
function setShopSup(v){
  const e = S.enterprises[S.activeEnt];
  if(!e) return;
  e.sup = (typeof v==='string' && v.indexOf('ent_')===0) ? v : +v;
  save(); render();
}
function renderShop(e){
  document.getElementById('entBody').innerHTML =
    '<div class="panel"><b>Каталог и закупки</b>' +
    '<div id="pricebar" style="margin:8px 0;"></div>' +
    '<div style="overflow-x:auto;"><table id="cat"></table></div>' +
    '<div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap;">' +
    'Поставщик: <select id="sup" onchange="setShopSup(this.value)"></select>' +
    '<span id="cartinfo" class="gold"></span>' +
    '<button class="buy" onclick="placeOrder()">🛒 Оформить заказ</button>' +
    '<button onclick="fillCart()">📋 Наполнить по вчерашним продажам</button></div></div>' +
    '<div id="events"></div>' +
    '<h3>Журнал</h3><div id="log"></div>';

  const supList = getSupplierList();
  const curVal = String(e.sup);
  document.getElementById('sup').innerHTML = supList.map(s=>'<option value="'+s.value+'"'+(String(s.value)===curVal?' selected':'')+'>'+s.label+'</option>').join('');
    document.getElementById('pricebar').innerHTML =
    'Установить цены: <input type="number" id="pricePct" step="5" value="'+(S.pricePct||0)+'"> % от рынка ' +
    '<button class="buy" onclick="applyPricePct()">🏷 Применить ко всем</button>' +
        '<div class="small" style="margin-top:4px;">⭐ Репутация растёт (+1/день), если средняя цена продаж ≤ 102% рынка (и +2 при ≤ 90%). Падает (−1), если &gt; 150%. Спрос падает при цене выше рынка: 120% → −12%, 150% → −30%, 200% → −60%.</div>';
  const selSup = getSelectedSupplier(e);
  let h='<tr><th>Товар</th><th>Объём/шт</th><th>Продано вчера</th><th>Склад</th><th>В пути</th><th>Закупка</th><th>У поставщика</th><th>Рынок</th><th>Моя цена</th><th>Маржа</th><th>В корзину</th></tr>';
  e.cats.forEach((c,i)=>{
    const it=ITEMS[i];
    let buy;
    if(selSup.type==='ent' && selSup.ent){
      const src = selSup.ent;
      const market = (src.type==='oilfilter' && i===0) ? ITEMS[0].m : (RAW[i] ? RAW[i].m : ITEMS[i].m);
      buy = (src.sellPrice && src.sellPrice>0) ? src.sellPrice : market;
    } else {
      buy = Math.round(it.b * selSup.k);
    }
    let have = '—';
    if(selSup.type==='ent' && selSup.ent){
      const src = selSup.ent;
      const key = (src.type==='oilfilter' && i===0) ? 'oilfilter' : i;
      have = (src.prodStock && src.prodStock[key]) || 0;
    }
    const marg=Math.round((c.price/it.b-1)*100);
    const pn=c.pend.reduce((a,p)=>a+p.q,0);
    h+='<tr><td style="text-align:left">'+it.n+'</td><td>'+it.v+'</td>'+
      '<td class="'+(c.soldYesterday>0?'gold':'')+'">'+(c.soldYesterday||0)+'</td>'+
      '<td>'+c.stock+'</td><td>'+pn+'</td>'+
      '<td>'+fmt(buy)+' ₽</td><td>'+(have==='—'?'—':have)+'</td><td>'+fmt(c.m)+' ₽</td>'+
      '<td><input type="number" value="'+c.price+'" onchange="S.enterprises['+S.activeEnt+'].cats['+i+'].price=Math.max(1,this.valueAsNumber||1);save();render()"></td>'+
      '<td class="'+(marg>=40?'plus':marg<10?'minus':'')+'">'+marg+'%</td>'+
      '<td><input type="number" min="0" value="'+(e.cart[i]||0)+'" onchange="S.enterprises['+S.activeEnt+'].cart['+i+']=Math.max(0,this.valueAsNumber);render()"></td></tr>';
  });
  document.getElementById('cat').innerHTML = h;

  let cost=0,vol=0,q=0;
  for(const k in e.cart){
    const n=e.cart[k];
    if(n>0){
      let price;
      if(selSup.type==='ent' && selSup.ent){
        const src = selSup.ent;
        const market = (src.type==='oilfilter' && +k===0) ? ITEMS[0].m : (RAW[k] ? RAW[k].m : ITEMS[k].m);
        price = (src.sellPrice && src.sellPrice>0) ? src.sellPrice : market;
      } else {
        price = ITEMS[k].b*selSup.k;
      }
      cost+=n*price; vol+=n*ITEMS[k].v; q+=n;
    }
  }
  document.getElementById('cartinfo').textContent = q?('Корзина: '+q+' шт, '+fmt(cost)+' ₽, объём '+Math.round(vol)+' ед.'):'';

  let eh='<h3>События</h3>';
  if(!e.co.length && !e.ws) eh+='<div class="ev">Сегодня клиентов с особыми запросами нет.</div>';
  e.co.forEach((o,ix)=>{
    const it=ITEMS[o.i];
    if(o.st==='offer') eh+='<div class="ev">🙋 Клиент ищет: <b>'+it.n+' ×'+o.q+'</b>, платит <b>'+fmt(o.pr)+' ₽/шт</b>. Ждёт до '+dstr(o.dl)+'. <button class="ok" onclick="acceptCo('+ix+')">Принять</button><button class="warn" onclick="declineCo('+ix+')">Отказать</button></div>';
    else eh+='<div class="ev">⏳ Предзаказ в работе: '+it.n+' ×'+o.q+', к '+dstr(o.dl)+'.</div>';
  });
  if(e.ws) eh+='<div class="ev">📦 Оптовик предлагает: <b>'+ITEMS[e.ws.i].n+' ×'+e.ws.q+'</b> по '+fmt(e.ws.pr)+' ₽. <button class="ok" onclick="acceptWs()">Продать</button><button class="warn" onclick="declineWs()">Отказать</button></div>';
  document.getElementById('events').innerHTML = eh;
    const lg = document.getElementById('log');
  if(lg){
    S.logLines.slice().reverse().forEach(line=>{
      const d=document.createElement('div'); d.innerHTML=line; lg.appendChild(d);
    });
  }
}
function newEvents(){
  // чистим просроченные предложения и оптовика
  S.enterprises.forEach(e=>{
    if(e.type!=='shop') return;
    e.co = (e.co||[]).filter(o=>{
      if(o.st==='offer' && S.day > o.created + 1){ log('😕 Клиент не дождался ответа и ушёл.'); return false; }
      return true;
    });
    if(e.ws && S.day > e.ws.exp){ e.ws = null; log('Оптовик ушёл к конкурентам.'); }
  });

  const shop = shopEnt();
  if(!shop) return;

  if((shop.co||[]).length < 3 && Math.random() < 0.5){
    const i = Math.floor(Math.random()*ITEMS.length);
    const q = 1 + Math.floor(Math.random()*5);
    shop.co.push({
      i, q,
      pr: Math.round(ITEMS[i].m * (1.12 + Math.random()*0.18)),
      dl: S.day + 3 + Math.floor(Math.random()*4),
      st: 'offer',
      created: S.day,
      dep: 0
    });
  }

  if(!shop.ws && Math.random() < 0.3){
    const i = Math.floor(Math.random()*ITEMS.length);
    shop.ws = {
      i,
      q: 5 + Math.floor(Math.random()*15),
      pr: Math.round(ITEMS[i].b * 1.18),
      exp: S.day + 2
    };
  }
}

function acceptCo(ix){
  const shop = shopEnt();
  if(!shop) return;
  const o = shop.co[ix];
  if(!o) return;
  const it = ITEMS[o.i];

  if(shop.cats[o.i].stock >= o.q){
    shop.cats[o.i].stock -= o.q;
    const total = o.q * o.pr;
    shop.money += total;
    shop.revAcc += total;
    shop.rep = Math.min(100, (shop.rep||0) + 2);
    shop.co.splice(ix, 1);
    log('🤝 Продали клиенту со склада: '+it.n+' ×'+o.q+' за '+fmt(total)+' ₽. Репутация +2.');
    save(); render(); return;
  }

  // если на складе нет — оформляем предзаказ через поставщика
  const wait = o.dl - S.day;
  let supIdx = -1;
  for(let s = 2; s >= 0; s--){
    if(SUP[s].d <= wait) supIdx = s;
  }
  if(supIdx < 0){
    log('⚠️ Клиент ждёт слишком мало — поставщик не успеет. Отказ.');
    save(); render(); return;
  }
  const cost = Math.round(o.q * it.b * SUP[supIdx].k);
  const dep = Math.round(o.q * o.pr * 0.3);
  if(totalHoldingCash() < cost - dep){ log('⚠️ Не хватает денег на предзаказ.'); save(); render(); return; }
  payFromHolding(shop, cost - dep);
  shop.money += dep;
  shop.purAcc += cost;
  shop.cats[o.i].pend.push({q:o.q, d:SUP[supIdx].d});
  o.st = 'wait';
  o.dep = dep;
  log('🤝 Предзаказ принят. Депозит +'+fmt(dep)+' ₽, закупка «'+SUP[supIdx].n+'» за '+fmt(cost)+' ₽.');
  save(); render();
}

function declineCo(ix){
  const shop = shopEnt();
  if(!shop) return;
  shop.co.splice(ix, 1);
  log('Клиент ушёл без покупки.');
  save(); render();
}

function acceptWs(){
  const shop = shopEnt();
  if(!shop || !shop.ws) return;
  const w = shop.ws;
  if(shop.cats[w.i].stock >= w.q){
    shop.cats[w.i].stock -= w.q;
    const total = w.q * w.pr;
    shop.money += total;
    shop.revAcc += total;
    log('📦 Опт: продали '+ITEMS[w.i].n+' ×'+w.q+' за '+fmt(total)+' ₽.');
    shop.ws = null;
    save(); render();
  } else {
    log('⚠️ На складе меньше, чем хочет оптовик.');
    save(); render();
  }
}

function declineWs(){
  const shop = shopEnt();
  if(!shop) return;
  shop.ws = null;
  log('Оптовик ушёл.');
  save(); render();
}
function placeOrder(){
  const e = S.enterprises[S.activeEnt];
  const selSup = getSelectedSupplier(e);

  let cost = 0, vol = 0, any = false;
  const tmp = {};
  for(const k in e.cart){
    let n = Math.floor(e.cart[k]||0);
    if(n>0){
      if(n>maxO(e)) n = maxO(e);
      tmp[k]=n; any=true;
      const price = (selSup.type==='ent') ? 0 : ITEMS[k].b*selSup.k;
      cost += n*price;
      vol += n*ITEMS[k].v;
    }
  }
  if(!any){ log('⚠️ Корзина пуста.'); save(); render(); return; }
  if(selSup.type==='ext' && cost < selSup.min){ log('⚠️ Минимальный заказ у этого поставщика — '+fmt(selSup.min)+' ₽.'); save(); render(); return; }
  if(vol > capV(e)-usedV(e)){ log('⚠️ Не хватит места на складе.'); save(); render(); return; }

 if(selSup.type==='ent'){
  const src = selSup.ent;
  if(!src){ log('⚠️ Поставщик не найден — выберите заново.'); save(); render(); return; }
  const keyFor = (k)=>{
    if(src.type==='oilfilter' && +k===0) return 'oilfilter';
    return k;
  };
  // цена = sellPrice поставщика, иначе рыночная
  const priceFor = (k)=>{
    const market = (src.type==='oilfilter' && +k===0)
      ? ITEMS[0].m
      : (RAW[k] ? RAW[k].m : ITEMS[k].m);
    return (src.sellPrice && src.sellPrice>0) ? src.sellPrice : market;
  };
  for(const k in tmp){
    const key = keyFor(k);
    const have = src.prodStock[key] || 0;
    if(have < tmp[k]){
      log('⚠️ У «'+src.title+'» недостаточно товара «'+ITEMS[k].n+'»: есть '+have+', нужно '+tmp[k]+'.');
      save(); render(); return;
    }
  }
  let cost2 = 0;
  for(const k in tmp) cost2 += tmp[k] * priceFor(k);
  if(totalHoldingCash() < cost2){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost2);
  e.purAcc += cost2;
  for(const k in tmp){
    const key = keyFor(k);
    const p = priceFor(k);
    src.prodStock[key] -= tmp[k];
    src.money += Math.round(tmp[k]*p);
    src.revAcc += Math.round(tmp[k]*p);
    e.cats[k].pend.push({q:tmp[k], d:1});
  }
  e.cart = {};
  log('📦 Заказ у «'+src.title+'» на '+fmt(cost2)+' ₽ — придёт завтра.');
  save(); render(); return;
}

  if(totalHoldingCash() < cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.purAcc += cost;
  for(const k in tmp) e.cats[k].pend.push({q:tmp[k], d:selSup.d});
  e.cart = {};
  log('📦 Заказ у «'+selSup.name+'» на '+fmt(cost)+' ₽ — придёт через '+selSup.d+' дн.');
  save(); render();
}
function fillCart(){
  const e = S.enterprises[S.activeEnt];
  const selSup = getSelectedSupplier(e);
  const d = selSup.type==='ent' ? 1 : selSup.d;
  let n = 0;
  e.cats.forEach((c,i)=>{
    const sl = (c.salesLog||[]).slice(-7);
    const st = (c.starveLog||[]).slice(-7);
    let avg = ITEMS[i].d;
    if(sl.length){
      let sum = 0;
      for(let j=0;j<sl.length;j++) sum += st[j] ? ITEMS[i].d : sl[j];
      avg = sum/sl.length;
    }
    const pend = (c.pend||[]).reduce((a,p)=>a+(Number(p.q)||0),0);
    const q = Math.max(0, Math.ceil(avg*(d+2)) - c.stock - pend);
    if(q>0){ e.cart[i] = Math.min(q, maxO(e)); n += q; }
  });
  if(n>0) log('📋 Корзина наполнена: '+n+' шт.');
  else log('📋 Заказывать нечего — остатки и «в пути» покрывают запас.');
  save(); render();
}
function renderWholesale(e){
  const factories = S.enterprises.filter(x=>['oilfilter','paper','steel','rubber','sawmill'].includes(x.type));
  let opt = '<option value="raw">Склад сырья (базовая цена)</option>';
  factories.forEach(f=>{ opt += '<option value="'+f.id+'"'+(e.supplierChoice==f.id?' selected':'')+'>'+ENT_TYPES[f.type].icon+' '+f.title+'</option>'; });

  let h = '<div class="panel"><b>Оптовый склад</b><div class="small">Продажа всего ассортимента оптом. Скидка 20% при заказе от 500 000 ₽. Поставщик — один из заводов холдинга или склад сырья.</div>'+
    '<div style="margin:8px 0;">Поставщик: <select onchange="S.enterprises['+S.activeEnt+'].supplierChoice=this.value;save();render()">'+opt+'</select></div>'+
    '<div style="overflow-x:auto;"><table><tr><th>Товар</th><th>Склад</th><th>Цена (опт)</th><th>Заказать</th></tr>';
  ITEMS.forEach((it,i)=>{
    const st = (e.prodStock[i]||0);
    const price = Math.round(it.m*0.7);
    h += '<tr><td style="text-align:left">'+it.n+'</td><td>'+st+'</td><td>'+fmt(price)+' ₽</td>'+
      '<td><input type="number" min="0" value="'+(e.cart[i]||0)+'" onchange="S.enterprises['+S.activeEnt+'].cart['+i+']=Math.max(0,this.valueAsNumber);render()"></td></tr>';
  });
  h += '</table></div>';

  let cost=0;
  for(const k in e.cart){ const n=e.cart[k]; if(n>0) cost += n*ITEMS[k].b; }
  const disc = cost>=500000?0.8:1;
  cost*=disc;
  h += '<div style="margin-top:10px;">Сумма: <b>'+fmt(cost)+' ₽</b>'+(disc<1?' <span class="plus">(скидка 20%)</span>':'')+'</div>';
  h += '<div style="margin-top:8px;"><button class="buy" onclick="wholesaleOrder()">🛒 Заказать оптом</button></div></div>';

  h += '<div class="panel"><b>Продажа оптом</b><div class="small">Отгрузка товара со склада оптовика в магазин или другим предприятиям.</div>'+
    '<div style="margin-top:8px;"><button onclick="wholesaleSell()">📤 Продать всё в магазин (по закупочной цене)</button></div></div>';

  document.getElementById('entBody').innerHTML = h;
}

function wholesaleOrder(){
  const e = S.enterprises[S.activeEnt];
  let cost=0;
  for(const k in e.cart){ const n=e.cart[k]; if(n>0) cost += n*ITEMS[k].b; }
  const disc = cost>=500000?0.8:1;
  cost=Math.round(cost*disc);
  if(cost<=0){ log('⚠️ Корзина пуста.'); save(); render(); return; }
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.purAcc += cost;
  for(const k in e.cart){ const n=e.cart[k]; if(n>0){ e.prodStock[k]=(e.prodStock[k]||0)+n; } }
  e.cart={};
  log('📦 Оптовый склад закупил товар на '+fmt(cost)+' ₽.');
  save(); render();
}

function wholesaleSell(){
  const e = S.enterprises[S.activeEnt];
  const shop = shopEnt();
  if(!shop){ log('⚠️ Нет магазина для отгрузки.'); save(); render(); return; }
  let total=0;
  for(const k in e.prodStock){
    const n=e.prodStock[k]||0;
    if(n>0){ total += n*ITEMS[k].b; shop.cats[k].stock += n; e.prodStock[k]=0; }
  }
  shop.money += total; e.money += total;
  log('📤 Оптовый склад отгрузил товар магазину на '+fmt(total)+' ₽.');
  save(); render();
}

function unitCost(e){
  let dailyOut = 0;
  if(e.type==='sawmill'){
    dailyOut = (e.workers||0) * 5;
  } else {
    const recipe = RECIPES[e.type];
    if(recipe){
      const batches = (e.equip.conveyor||0) * 200;
      dailyOut = batches * recipe.q;
    }
  }
  if(dailyOut <= 0) dailyOut = 1;

  let rawCost = 0;
  if(e.type!=='sawmill'){
    const recipe = RECIPES[e.type];
    if(recipe){
      for(const r in recipe.need){
        const price = RAW[r] ? RAW[r].b : 1000;
        rawCost += recipe.need[r] * price;
      }
    }
  }

  const dailySal = (e.workers||0) * 1800;
  const laborCost = dailySal / dailyOut;

  let dailyEnergy = 0;
  if(e.type==='sawmill') dailyEnergy = (e.equip.tech||0) * 300;
  else dailyEnergy = (e.equip.conveyor||0) * 500;
  const energyCost = dailyEnergy / dailyOut;

  let dailyAmort = 0;
  if(e.type==='sawmill') dailyAmort = (e.equip.tech||0) * 120;
  else dailyAmort = (e.equip.conveyor||0) * 150;
  const amortCost = dailyAmort / dailyOut;

  return {
    raw: Math.round(rawCost),
    labor: Math.round(laborCost),
    energy: Math.round(energyCost),
    amort: Math.round(amortCost),
    total: Math.round(rawCost + laborCost + energyCost + amortCost)
  };
}

function renderFactory(e){
  const isSaw = e.type==='sawmill';
  const recipe = RECIPES[e.type];

  let h = '<div class="panel"><b>'+ENT_TYPES[e.type].icon+' '+e.title+'</b>'+
    '<div class="small">'+ENT_TYPES[e.type].desc+'</div>';

  if(!isSaw){
    const supOpts = '<option value="raw">Склад сырья (базовая цена)</option>';
    const producers = S.enterprises.filter(x=>['oilfilter','paper','steel','rubber','sawmill'].includes(x.type) && x.id!==e.id);
    let opt = supOpts;
    producers.forEach(f=>{ opt += '<option value="'+f.id+'"'+(e.supplierChoice==f.id?' selected':'')+'>'+ENT_TYPES[f.type].icon+' '+f.title+'</option>'; });
    h += '<div style="margin:8px 0;">Поставщик сырья: <select onchange="S.enterprises['+S.activeEnt+'].supplierChoice=this.value;save();render()">'+opt+'</select></div>';

    const prodEnt = (e.supplierChoice && e.supplierChoice!=='raw')
      ? S.enterprises.find(x=>x.id==+e.supplierChoice)
      : null;
    let prodKey = null;
    if(prodEnt){
      if(prodEnt.type==='sawmill') prodKey = 'wood';
      else if(prodEnt.type==='paper') prodKey = 'paper';
      else if(prodEnt.type==='steel') prodKey = 'steel';
      else if(prodEnt.type==='rubber') prodKey = 'rubber';
      else if(prodEnt.type==='oilfilter') prodKey = 'oilfilter';
    }
    h += '<b>Склад сырья</b><div style="overflow-x:auto;"><table><tr><th>Сырьё</th><th>Остаток</th><th>У поставщика</th><th>Заказать</th></tr>';
    const raws = Object.keys(recipe?recipe.need:{});
    raws.forEach(r=>{
      const meta = RAW[r] || (r==='ore'?{n:'Железная руда',unit:'т'}:r==='latex'?{n:'Каучук',unit:'кг'}:{n:r,unit:'ед.'});
      const st = e.rawStock[r]||0;
      const have = (prodEnt && prodKey===r) ? (prodEnt.prodStock[prodKey]||0) : '—';
      h += '<tr><td style="text-align:left">'+meta.n+'</td><td>'+st+'</td><td>'+have+'</td>'+
        '<td><input type="number" min="0" value="'+(e.cart['raw_'+r]||0)+'" onchange="S.enterprises['+S.activeEnt+'].cart[\'raw_'+r+'\']=Math.max(0,this.valueAsNumber);render()"></td></tr>';
    });
    h += '</table></div>';

    h += '<div style="margin-top:10px;"><button class="buy" onclick="factoryBuyRaw()">🛒 Закупить сырьё</button> '+
      '<span class="small">У производителя — на 40% дешевле рыночной цены. Минимальная партия — 5 млн ₽.</span></div>';
  }

  h += '<hr class="sep"><b>Производство</b>';
  if(isSaw){
    h += '<div class="small">Требуются лесорубы и спецтехника. Лесорубы: '+e.workers+', спецтехника: '+e.equip.tech+' ед.</div>';
    h += '<div class="small">Производство идёт автоматически в конце дня: '+(e.workers*5)+' м³/день.</div>';
  } else {
    const eq = e.equip.conveyor||0;
    h += '<div class="small">Конвейер: '+eq+' ед. Производство идёт автоматически в конце дня: до '+(eq*200)+' партий/день.</div>';
    if(recipe){
      let needTxt = '';
      for(const r in recipe.need) needTxt += (RAW[r]?RAW[r].n:r)+': '+(e.rawStock[r]||0)+' / '+recipe.need[r]+' на 1 ед. · ';
      h += '<div class="small">'+needTxt+'</div>';
    }
  }

  const uc = unitCost(e);
  const marketPrice = isSaw ? RAW.wood.m : (recipe ? (RAW[recipe.out]?RAW[recipe.out].m:ITEMS[0].m) : ITEMS[0].m);
  const curPrice = (e.sellPrice && e.sellPrice>0) ? e.sellPrice : marketPrice;
  const belowCost = curPrice < uc.total;

  h += '<hr class="sep"><b>Готовая продукция</b>'+
    '<div class="small">Себестоимость 1 ед.: сырьё '+fmt(uc.raw)+' ₽ + труд '+fmt(uc.labor)+' ₽ + энергия '+fmt(uc.energy)+' ₽ + амортизация '+fmt(uc.amort)+' ₽ = <b>'+fmt(uc.total)+' ₽</b></div>'+
    '<div style="margin:8px 0;">Цена продажи: <input type="number" min="0" step="10" value="'+curPrice+'" onchange="setSellPrice(this.valueAsNumber||0)"> ₽ '+
      '<span class="small">(рынок: '+fmt(marketPrice)+' ₽, себестоимость: '+fmt(uc.total)+' ₽)</span>'+
      (belowCost?' <span class="minus">⚠️ ниже себестоимости</span>':' <span class="plus">✔ прибыльно</span>')+
    '</div>'+
    '<div style="overflow-x:auto;"><table><tr><th>Продукт</th><th>Остаток</th><th>Себестоимость</th><th>Цена продажи</th><th>Маржа</th></tr>';

  const marg = Math.round((curPrice/uc.total - 1)*100);
  if(isSaw){
    h += '<tr><td style="text-align:left">Древесина</td><td>'+(e.prodStock['wood']||0)+'</td><td>'+fmt(uc.total)+' ₽</td><td>'+fmt(curPrice)+' ₽</td><td class="'+(marg>=30?'plus':marg<0?'minus':'')+'">'+marg+'%</td></tr>';
  } else if(recipe){
    h += '<tr><td style="text-align:left">'+(RAW[recipe.out]?RAW[recipe.out].n:recipe.out)+'</td><td>'+(e.prodStock[recipe.out]||0)+'</td><td>'+fmt(uc.total)+' ₽</td><td>'+fmt(curPrice)+' ₽</td><td class="'+(marg>=30?'plus':marg<0?'minus':'')+'">'+marg+'%</td></tr>';
  } else if(e.type==='oilfilter'){
    h += '<tr><td style="text-align:left">Масляный фильтр</td><td>'+(e.prodStock[0]||0)+'</td><td>'+fmt(uc.total)+' ₽</td><td>'+fmt(curPrice)+' ₽</td><td class="'+(marg>=30?'plus':marg<0?'minus':'')+'">'+marg+'%</td></tr>';
  }
  h += '</table></div></div>';

  h += '<h3>Журнал</h3><div id="log"></div>';
  document.getElementById('entBody').innerHTML = h;
  const lg = document.getElementById('log');
  if(lg){
    S.logLines.slice().reverse().forEach(line=>{
      const d=document.createElement('div'); d.innerHTML=line; lg.appendChild(d);
    });
  }
}

function setSellPrice(v){
  const e = S.enterprises[S.activeEnt];
  if(!e) return;
  e.sellPrice = Math.max(0, Math.floor(v)||0);
  save(); render();
}
function factoryBuyRaw(){
  const e = S.enterprises[S.activeEnt];
  if(e.type==='sawmill'){
    log('⚠️ Лесопилка не закупает сырьё — нужны лесорубы и спецтехника (вкладка «Развитие»).');
    save(); render(); return;
  }
  const recipe = RECIPES[e.type];
  const raws = Object.keys(recipe?recipe.need:{});

  const supplier = e.supplierChoice;
  const prodEnt = (supplier && supplier!=='raw')
    ? S.enterprises.find(x=>x.id==+supplier)
    : null;

  let prodKey = null;
  if(prodEnt){
    if(prodEnt.type==='sawmill') prodKey = 'wood';
    else if(prodEnt.type==='paper') prodKey = 'paper';
    else if(prodEnt.type==='steel') prodKey = 'steel';
    else if(prodEnt.type==='rubber') prodKey = 'rubber';
    else if(prodEnt.type==='oilfilter') prodKey = 'oilfilter';
  }

  let totalQty=0;
  let costFromSupplier=0;
  let costFromRaw=0;
  let needFromSupplier=0;

  for(const r of raws){
    const q = e.cart['raw_'+r]||0;
    if(q<=0) continue;
    totalQty += q;

    if(prodEnt && prodKey===r){
      const price = (RAW[r]?RAW[r].m:1000)*0.6;
      costFromSupplier += q*price;
      needFromSupplier += q;
    } else {
      const price = RAW[r]?RAW[r].m:1000;
      costFromRaw += q*price;
    }
  }

  if(totalQty<=0){ log('⚠️ Не указано количество сырья.'); save(); render(); return; }

  if(prodEnt && needFromSupplier>0){
    const have = prodEnt.prodStock[prodKey]||0;
    if(have < needFromSupplier){
      log('⚠️ У поставщика «'+prodEnt.title+'» недостаточно товара: есть '+have+', нужно '+needFromSupplier+'.');
      save(); render(); return;
    }
  }

  const totalCost = costFromSupplier + costFromRaw;
  if(totalHoldingCash()<totalCost){ log('⚠️ Не хватает денег на сырьё.'); save(); render(); return; }

  payFromHolding(e, totalCost);
  e.purAcc += totalCost;

  if(prodEnt && needFromSupplier>0){
    prodEnt.prodStock[prodKey] -= needFromSupplier;
    prodEnt.money += Math.round(costFromSupplier);
    prodEnt.revAcc += Math.round(costFromSupplier);
    log('📥 «'+e.title+'» купил у «'+prodEnt.title+'»: '+needFromSupplier+' ед. на '+fmt(costFromSupplier)+' ₽.');
  }

  for(const r of raws){
    const q=e.cart['raw_'+r]||0;
    if(q>0){ e.rawStock[r]=(e.rawStock[r]||0)+q; }
  }
  e.cart={};
  log('🚚 Закуплено сырьё на '+fmt(totalCost)+' ₽.');
  save(); render();
}

function endDay(){
  S.enterprises.forEach(e=>{
    if(e.type==='shop') endDayShop(e);
    else if(e.type==='wholesale') endDayWholesale(e);
    else endDayFactory(e);
  });
  S.day++;
    if(S.day % 7 === 0){
    ITEMS.forEach(it=>{ it.m = Math.round(it.m * (0.93 + Math.random()*0.14)); });
    log('📈 Рынок пересмотрел цены.');
  }
  newEvents();
  save(); render();
}

function endDayShop(e){
  e.cats.forEach((c,ix)=>{
    c.pend = c.pend.filter(p=>{ p.d--; if(p.d<=0){ c.stock+=p.q; return false; } return true; });
  });

  const loc = LOCATIONS[e.loc] || LOCATIONS[0];
  const seg = SEGMENTS[e.seg] || SEGMENTS.middle;
  const repK = 0.8 + (e.rep||0)/100*0.4;
  const loyK = 0.8 + (e.loyalty||0)/100*0.4;
  const flowK = loc.flow * seg.flowK * repK * loyK;

  let rev=0, sumRatio=0, cntSold=0, wantTotal=0, soldTotal=0;
  e.cats.forEach((c,i)=>{
    const maxPrice = Math.round(ITEMS[i].m * seg.priceCap);
    if(c.price > maxPrice) c.price = maxPrice;

    const ratio = c.price / ITEMS[i].m;
    const priceK = ratio <= 1 ? 1.1 - 0.1*ratio : Math.max(0.15, 1.2 - 0.6*(ratio-1));
    const want = Math.floor(ITEMS[i].d * flowK * priceK * (0.8+Math.random()*0.4));
    const sold = Math.min(c.stock, want);

    c.stock -= sold;
    c.soldYesterday = sold;
    rev += sold*c.price;

    wantTotal += want;
    soldTotal += sold;
    if(sold > 0){
      sumRatio += ratio;
      cntSold++;
    }
  });

      // репутация за цены + бонус локации
  if(cntSold > 0){
    const avgRatio = sumRatio / cntSold;
    let repDelta = 0;
    if(avgRatio <= 0.9) repDelta = 2;
    else if(avgRatio <= 1.02) repDelta = 1;
    else if(avgRatio > 1.5) repDelta = -1;

    // ТЦ / центр / клуб ускоряют рост репутации (A)
    if(repDelta > 0 && (e.loc===1 || e.loc===2 || e.loc===3)) repDelta += 1;

    e.rep = Math.max(0, Math.min(100, (e.rep||0) + repDelta));
  }

  // лояльность: растёт при честных ценах и выполнении спроса, падает при жадности/дефиците
  let loyDelta = 0;
  if(cntSold > 0){
    const avgRatio = sumRatio / cntSold;
    if(avgRatio <= 1.02) loyDelta += 1;
    else if(avgRatio > 1.5) loyDelta -= 2;
  }
  if(wantTotal > 0 && soldTotal / wantTotal < 0.7) loyDelta -= 1; // дефицит
  e.loyalty = Math.max(0, Math.min(100, (e.loyalty||0) + loyDelta));

  const sal = e.sellers*1800 + e.keepers*1500 + e.suppliers*2000;
  const rent = e.area*400 + (loc.rent||0);
  const tax = rev*0.06;
  const profit = rev - sal - rent - e.ads - tax - e.hireAcc - e.expAcc;
  e.money += profit;
  e.history.push({d:S.day, rev, pur:e.purAcc, sal, rent, ads:e.ads, tax, interest:0, hire:e.hireAcc, exp:e.expAcc, profit});
  e.hireAcc=0; e.expAcc=0; e.revAcc=0; e.purAcc=0;
  log('— '+dstr(S.day)+': магазин — выручка '+fmt(rev)+' ₽, прибыль '+(profit>=0?'+':'−')+fmt(Math.abs(profit))+' ₽');
}

function endDayWholesale(e){
  let rev=0;
  for(const k in e.prodStock){
    const n = e.prodStock[k]||0;
    if(n>0){ rev += n*Math.round(ITEMS[k].m*0.7); e.prodStock[k]=0; }
  }
  const rent = e.area*400;
  const tax = rev*0.06;
  const profit = rev - rent - tax - e.hireAcc - e.expAcc;
  e.money += profit;
  e.history.push({d:S.day, rev, pur:e.purAcc, sal:0, rent, ads:0, tax, interest:0, hire:e.hireAcc, exp:e.expAcc, profit});
  e.hireAcc=0; e.expAcc=0; e.revAcc=0; e.purAcc=0;
  log('— '+dstr(S.day)+': опт — выручка '+fmt(rev)+' ₽, прибыль '+(profit>=0?'+':'−')+fmt(Math.abs(profit))+' ₽');
}

function endDayFactory(e){
  const isSaw = e.type==='sawmill';
  let rev=0, prodQty=0;

  if(isSaw){
    if(e.workers>0 && (e.equip.tech||0)>0){
      const qty = e.workers*5;
      e.prodStock['wood'] = (e.prodStock['wood']||0) + qty;
      prodQty = qty;
    }
    if(e.autoSell){
      const n = e.prodStock['wood']||0;
      if(n>0){
        const market = RAW.wood.m;
        const price = (e.sellPrice && e.sellPrice>0) ? e.sellPrice : market;
        rev += n*price;
        e.prodStock['wood']=0;
      }
    }
  } else {
    const recipe = RECIPES[e.type];
    if(recipe && (e.equip.conveyor||0)>0){
      const batches = e.equip.conveyor * 200;
      for(let b=0;b<batches;b++){
        let can = true;
        for(const r in recipe.need){
          if((e.rawStock[r]||0) < recipe.need[r]){ can=false; break; }
        }
        if(!can) break;
        for(const r in recipe.need){ e.rawStock[r] -= recipe.need[r]; }
        e.prodStock[recipe.out] = (e.prodStock[recipe.out]||0) + recipe.q;
        prodQty += recipe.q;
      }
    }
    if(recipe && e.autoSell){
      const n = e.prodStock[recipe.out]||0;
      if(n>0){
        const market = RAW[recipe.out]?RAW[recipe.out].m:ITEMS[0].m;
        const price = (e.sellPrice && e.sellPrice>0) ? e.sellPrice : market;
        rev += n*price;
        e.prodStock[recipe.out]=0;
      }
    }
  }
  rev += e.revAcc;
  const sal = e.workers*1800;
  const rent = e.area*400;
  const tax = rev*0.06;
  const profit = rev - sal - rent - tax - e.hireAcc - e.expAcc;
  e.money += profit;
  e.history.push({d:S.day, rev, pur:e.purAcc, sal, rent, ads:0, tax, interest:0, hire:e.hireAcc, exp:e.expAcc, profit});
  e.hireAcc=0; e.expAcc=0; e.revAcc=0; e.purAcc=0;
  log('— '+dstr(S.day)+': '+e.title+' — произведено '+prodQty+' ед., выручка '+fmt(rev)+' ₽, прибыль '+(profit>=0?'+':'−')+fmt(Math.abs(profit))+' ₽');
}

function renderDev(){
  const e = S.enterprises[S.activeEnt];
  if(!e){ document.getElementById('devbox').innerHTML='<div class="small">Выберите предприятие во вкладке «Холдинг».</div>'; return; }
  const cash = totalHoldingCash();
        let h = '<b>'+ENT_TYPES[e.type].icon+' '+e.title+' — развитие</b>'+
    '<div class="small">Общая касса холдинга: '+fmt(cash)+' ₽. Все покупки списываются с холдинга.</div><hr class="sep">';
  if(e.type==='shop'){
    const needSellers = Math.max(1, Math.ceil(e.sellers > 0 ? (capS(e)/40) : 1)); // грубая оценка
    if(e.sellers > 4) h += '<div class="small minus">Продавцов много: '+e.sellers+'. При текущем потоке рекомендуется 2–4 — лишние жгут зарплату ('+fmt(e.sellers*1800)+' ₽/день).</div>';
        const loc = LOCATIONS[e.loc] || LOCATIONS[0];
    const seg = SEGMENTS[e.seg] || SEGMENTS.middle;

    h += '<b>Позиционирование</b><br><span class="small">Локация: '+loc.n+' (поток ×'+loc.flow.toFixed(1)+', макс. сегмент: '+segCapName(loc.segCap)+', аренда '+fmt(loc.rent)+' ₽/день)</span><br>'+
      '<span class="small">Сегмент: '+seg.n+' (поток ×'+seg.flowK.toFixed(1)+', наценка до +'+Math.round((seg.priceCap-1)*100)+'%, мин. репутация '+seg.minRep+')</span><br><br>';
    h += '<div class="small">⭐ Репутация: <b>'+Math.round(e.rep||0)+'</b>. Растёт +1/день, если средняя цена продаж ≤ 102% рынка; падает −1 при &gt; 150%.</div><br>';

    // сегменты
    let segHtml = '<b>Доступные сегменты</b><br>';
    Object.keys(SEGMENTS).forEach(k=>{
      const s = SEGMENTS[k];
      const canByRep = (e.rep||0) >= s.minRep;
      const canByLoc = segOrder(s) <= segOrder(loc.segCap) && segOrder(k) <= segOrder(loc.segCap);
      const active = e.seg===k;
      segHtml += '<span class="small">'+(active?'✔ ':'')+'<b>'+s.n+'</b> — реп ≥ '+s.minRep+', поток ×'+s.flowK.toFixed(1)+', наценка +'+Math.round((s.priceCap-1)*100)+'% '+
        (active?'':'<button onclick="setSegment(\''+k+'\')" '+(canByRep&&canByLoc?'':'disabled')+'>Выбрать</button>')+
        (!canByRep?' <span class="minus">не хватает репутации</span>':'')+
        (!canByLoc?' <span class="minus">локация не позволяет</span>':'')+
        '</span><br>';
    });
    h += segHtml + '<br>';

    // локации
    let locHtml = '<b>Локации</b><br>';
    LOCATIONS.forEach((l,idx)=>{
      const active = e.loc===idx;
      const canRep = (e.rep||0) >= l.minRep;
      const canCash = totalHoldingCash() >= l.openCost;
      const repBonus = (idx===1 || idx===2 || idx===3) ? ' (+1 к росту репутации/день)' : '';
      locHtml += '<span class="small">'+(active?'✔ ':'')+'<b>'+l.n+'</b> — поток ×'+l.flow.toFixed(1)+', аренда '+fmt(l.rent)+' ₽, сегмент до '+segCapName(l.segCap)+', реп ≥ '+l.minRep+repBonus+
        (l.openCost?' , переезд '+fmt(l.openCost)+' ₽':'')+' '+
        (active?'':'<button onclick="moveLocation('+idx+')" '+(canRep&&canCash?'':'disabled')+'>Переехать</button>')+
        (!canRep?' <span class="minus">мало репутации</span>':'')+
        (!canCash?' <span class="minus">мало денег</span>':'')+
        '</span><br>';
    });
    h += locHtml + '<hr class="sep">';
        h += '<b>Продавец — 25 000 ₽</b><br><span class="small">+40 к обслуживаемым продажам. Нанято: '+e.sellers+' / '+maxSellers(e)+'</span><br>'+
      '<button onclick="hire(\'seller\')" '+(e.sellers>=maxSellers(e)||cash<25000?'disabled':'')+'>Нанять продавца</button>'+
      '<button class="warn" onclick="fireSeller()" '+(e.sellers<=0||cash<12500?'disabled':'')+'>Уволить продавца</button><hr class="sep">'+
      '<b>Кладовщик — 20 000 ₽</b><br><span class="small">+60 к вместимости. Нанято: '+e.keepers+' / '+maxKeepers(e)+'</span><br>'+
      '<button onclick="hire(\'keeper\')" '+(e.keepers>=maxKeepers(e)||cash<20000?'disabled':'')+'>Нанять кладовщика</button>'+
      '<button class="warn" onclick="fireKeeper()" '+(e.keepers<=0||cash<10000?'disabled':'')+'>Уволить кладовщика</button><hr class="sep">'+
      '<b>Снабженец — 30 000 ₽</b><br><span class="small">Открывает вкладку «Снабжение».</span><br>'+
      (e.suppliers?'<span class="plus">✔ Работает</span> <button class="warn" onclick="fireSupply()" '+(cash<15000?'disabled':'')+'>Уволить снабженца</button>':'<button onclick="hire(\'supply\')" '+(e.area<=6||cash<30000?'disabled':'')+'>Нанять снабженца</button>')+
      '<hr class="sep"><b>Расширение площади — 40 000 ₽</b><br><span class="small">+2 м², +40 вместимости, лимиты персонала.</span><br>'+
      '<button onclick="expand()" '+(cash<40000?'disabled':'')+'>🏗 Расширить</button><hr class="sep">'+
      '<b>Реклама на день</b><br><input type="number" min="0" step="500" value="'+e.ads+'" onchange="S.enterprises['+S.activeEnt+'].ads=this.valueAsNumber||0;save()"> ₽';
  } else if(e.type==='sawmill'){
    h += '<b>Лесоруб — 18 000 ₽</b><br><span class="small">Производит 5 м³ древесины в день. Нанято: '+e.workers+'</span><br>'+
      '<button onclick="hireWorker()" '+(cash<18000?'disabled':'')+'>Нанять лесоруба</button>'+
      '<button class="warn" onclick="fireWorker()" '+(e.workers<=0||cash<9000?'disabled':'')+'>Уволить лесоруба</button><hr class="sep">'+
      '<b>Спецтехника — 120 000 ₽</b><br><span class="small">Нужна для работы лесопилки. Куплено: '+e.equip.tech+'</span><br>'+
      '<button onclick="buyTech()" '+(cash<120000?'disabled':'')+'>Купить спецтехнику</button>';
  } else if(e.type==='wholesale'){
    h += '<b>Грузчик — 18 000 ₽</b><br><span class="small">Обслуживает отгрузки. Нанято: '+e.workers+'</span><br>'+
      '<button onclick="hireWorker()" '+(cash<18000?'disabled':'')+'>Нанять грузчика</button>'+
      '<button class="warn" onclick="fireWorker()" '+(e.workers<=0||cash<10000?'disabled':'')+'>Уволить грузчика</button><hr class="sep">'+
      '<b>Погрузчик — 120 000 ₽</b><br><span class="small">Ускоряет отгрузки. Куплено: '+e.equip.tech+'</span><br>'+
      '<button onclick="buyTech()" '+(cash<120000?'disabled':'')+'>Купить погрузчик</button>';
  } else {
    h += '<b>Автопродажа готовой продукции</b><br><span class="small">Если включено — вся произведённая продукция продаётся в конце дня по рыночной цене. Если выключено — копится на складе.</span><br>'+
      '<button onclick="toggleAutoSell()">'+(e.autoSell?'Выключить':'Включить')+'</button><hr class="sep">';
    h += '<b>Конвейер — 150 000 ₽</b><br><span class="small">1 конвейер = 200 партий продукции в день. Куплено: '+e.equip.conveyor+'</span><br>'+
      '<button onclick="buyConveyor()" '+(cash<150000?'disabled':'')+'>Купить конвейер</button><hr class="sep">'+
      '<b>Рабочий — 20 000 ₽</b><br><span class="small">Обслуживает оборудование. Нанято: '+e.workers+'</span><br>'+
      '<button onclick="hireWorker()" '+(cash<20000?'disabled':'')+'>Нанять рабочего</button>'+
      '<button class="warn" onclick="fireWorker()" '+(e.workers<=0||cash<10000?'disabled':'')+'>Уволить рабочего</button>';
  }
  document.getElementById('devbox').innerHTML = h;
}
function segOrder(k){
  return ['budget','middle','premium','lux'].indexOf(k);
}
function segCapName(k){
  return (SEGMENTS[k]&&SEGMENTS[k].n)||k;
}
function setSegment(k){
  const e = S.enterprises[S.activeEnt];
  if(!e || e.type!=='shop') return;
  const s = SEGMENTS[k]; if(!s) return;
  const loc = LOCATIONS[e.loc]||LOCATIONS[0];
  if((e.rep||0) < s.minRep){ log('⚠️ Не хватает репутации для сегмента «'+s.n+'».'); save(); render(); return; }
  if(segOrder(k) > segOrder(loc.segCap)){ log('⚠️ Локация «'+loc.n+'» не позволяет сегмент «'+s.n+'».'); save(); render(); return; }

  if(k==='premium' || k==='lux'){
    const expensive = e.cats.filter((c,i)=>ITEMS[i].m >= 3000 && c.stock > 0).length;
    if(expensive < 2){ log('⚠️ Для сегмента «'+s.n+'» нужно минимум 2 дорогих товара в наличии (≥ 3000 ₽).'); save(); render(); return; }
  }
  if(k==='lux'){
    // люкс требует консультантов — используем sellers как "консультанты" (или добавим отдельно)
    if(e.sellers < 2){ log('⚠️ Для люкса нужно минимум 2 продавца-консультанта.'); save(); render(); return; }
  }

  e.seg = k;
  log('🏷 Сегмент магазина: '+s.n+'.');
  save(); render();
}
function moveLocation(idx){
  const e = S.enterprises[S.activeEnt];
  if(!e || e.type!=='shop') return;
  const l = LOCATIONS[idx]; if(!l) return;
  if(e.loc===idx) return;
  if((e.rep||0) < l.minRep){ log('⚠️ Не хватает репутации для переезда в «'+l.n+'».'); save(); render(); return; }
  if(totalHoldingCash() < l.openCost){ log('⚠️ Не хватает денег на переезд (нужно '+fmt(l.openCost)+' ₽).'); save(); render(); return; }
  if(l.openCost>0) payFromHolding(e, l.openCost);
  e.loc = idx;
  // если текущий сегмент выше, чем позволяет новая локация — опускаем
  if(segOrder(e.seg) > segOrder(l.segCap)) e.seg = l.segCap;
    let note = '';
  const nextSeg = (l.segCap==='premium') ? SEGMENTS.premium : (l.segCap==='lux' ? SEGMENTS.lux : null);
  if(nextSeg && (e.rep||0) < nextSeg.minRep){
    note = ' Следующий сегмент «'+nextSeg.n+'» откроется при репутации '+nextSeg.minRep+' (сейчас '+(e.rep||0)+').';
  }
  log('🚚 Магазин переехал в «'+l.n+'».'+note);
  save(); render();
}
function hire(k){
  const e = S.enterprises[S.activeEnt];
  const cost = k==='seller'?25000 : k==='keeper'?20000 : k==='supply'?30000 : 0;
  if(!cost) return;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  if(k==='seller') e.sellers++;
  if(k==='keeper') e.keepers++;
  if(k==='supply') e.suppliers++;
  e.hireAcc += cost;
  save(); render();
}

function hireWorker(){
  const e = S.enterprises[S.activeEnt];
  const cost = e.type==='sawmill'?18000:20000;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.workers++;
  e.hireAcc += cost;
  save(); render();
}
function fireSeller(){
  const e = S.enterprises[S.activeEnt];
  if(!e || e.type!=='shop' || e.sellers<=0) return;
  const cost = 12500; // половина от 25 000
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег на выходное пособие.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.sellers--;
  log('🧑‍💼 Уволен продавец. Осталось: '+e.sellers+'. Выходное пособие '+fmt(cost)+' ₽.');
  save(); render();
}

function fireKeeper(){
  const e = S.enterprises[S.activeEnt];
  if(!e || e.type!=='shop' || e.keepers<=0) return;
  const cost = 10000;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег на выходное пособие.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.keepers--;
  log('📦 Уволен кладовщик. Осталось: '+e.keepers+'. Выходное пособие '+fmt(cost)+' ₽.');
  save(); render();
}

function fireSupply(){
  const e = S.enterprises[S.activeEnt];
  if(!e || e.type!=='shop' || e.suppliers<=0) return;
  const cost = 15000;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег на выходное пособие.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.suppliers--;
  log('🚚 Уволен снабженец. Выходное пособие '+fmt(cost)+' ₽.');
  save(); render();
}

function fireWorker(){
  const e = S.enterprises[S.activeEnt];
  if(!e || e.workers<=0) return;
  const cost = (e.type==='sawmill'?9000:10000);
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег на выходное пособие.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.workers--;
  log('👷 Уволен сотрудник. Осталось: '+e.workers+'. Выходное пособие '+fmt(cost)+' ₽.');
  save(); render();
}
function buyTech(){
  const e = S.enterprises[S.activeEnt];
  const cost = 120000;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.equip.tech++;
  e.expAcc += cost;
  save(); render();
}

function buyConveyor(){
  const e = S.enterprises[S.activeEnt];
  const cost = 150000;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.equip.conveyor++;
  e.expAcc += cost;
  save(); render();
}

function expand(){
  const e = S.enterprises[S.activeEnt];
  const cost = 40000;
  if(totalHoldingCash()<cost){ log('⚠️ Не хватает денег в холдинге.'); save(); render(); return; }
  payFromHolding(e, cost);
  e.area += 2;
  e.expAcc += cost;
  save(); render();
}

function applyPricePct(){
  const pct=Math.max(-50,Math.min(200,document.getElementById('pricePct').valueAsNumber||0));
  S.pricePct=pct;
  const e=S.enterprises[S.activeEnt];
  e.cats.forEach((c,i)=>c.price=Math.max(1,Math.round(ITEMS[i].m*(1+pct/100))));
  save(); render();
}

function renderRep(){
  const e = S.enterprises[S.activeEnt];
  if(!e){ document.getElementById('reptab').innerHTML='<tr><td>Выберите предприятие во вкладке «Холдинг».</td></tr>'; document.getElementById('repsum').innerHTML=''; return; }
  document.getElementById('repTitle').textContent = 'Отчёт: '+e.title+' — статьи × даты';
  const H = e.history||[];
  const days = H.slice(-7).reverse();

  let h='<tr><th style="text-align:left;">Статья</th>';
  days.forEach(r=>h+='<th>'+dstr(r.d)+'</th>');
  h+='</tr>';

  const rows=[
    ['Выручка','rev','+','plus'],
    ['Закупки','pur','−','minus'],
    ['Зарплаты','sal','−','minus'],
    ['Аренда','rent','−','minus'],
    ['Реклама','ads','−','minus'],
    ['Найм','hire','−','minus'],
    ['Расширение','exp','−','minus'],
    ['Налог','tax','−','minus'],
    ['Проценты','interest','−','minus']
  ];
  rows.forEach(([n,k,s,cls])=>{
    h+='<tr><td style="text-align:left;">'+n+'</td>';
    days.forEach(r=>{ const v=r[k]||0; h+='<td class="'+cls+'">'+(v>0?s+fmt(v):'·')+'</td>'; });
    h+='</tr>';
  });

  h+='<tr><td style="text-align:left;"><b>Прибыль</b></td>';
  days.forEach(r=>{ const v=r.profit||0; h+='<td class="'+(v>=0?'plus':'minus')+'"><b>'+(v>=0?'+':'−')+fmt(Math.abs(v))+'</b></td>'; });
  h+='</tr>';

  if(!H.length) h='<tr><td>Отчётных периодов пока нет — завершите первый день.</td></tr>';

  document.getElementById('reptab').innerHTML = h;

  const last7 = H.slice(-7);
  if(last7.length){
    const t = k => last7.reduce((s,r)=>s+(r[k]||0),0);
    document.getElementById('repsum').innerHTML =
      '<b>'+e.title+'</b> — сводка за последние '+last7.length+' дн.: '+
      'выручка <span class="plus">'+fmt(t('rev'))+' ₽</span>, '+
      'закупки <span class="minus">'+fmt(t('pur'))+' ₽</span>, '+
      'зарплаты '+fmt(t('sal'))+' ₽, аренда '+fmt(t('rent'))+' ₽, реклама '+fmt(t('ads'))+' ₽, '+
      'найм '+fmt(t('hire'))+' ₽, расширение '+fmt(t('exp'))+' ₽, налог '+fmt(t('tax'))+' ₽, проценты '+fmt(t('interest'))+' ₽. '+
      'Чистая прибыль: <b class="'+(t('profit')>=0?'plus':'minus')+'">'+(t('profit')>=0?'+':'−')+fmt(Math.abs(t('profit')))+' ₽</b>';
  } else {
    document.getElementById('repsum').innerHTML='';
  }
}

load(); render();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  });
}
