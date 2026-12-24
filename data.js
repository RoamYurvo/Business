const ITEMS = [
  { n:'Масляный фильтр',            b:170,  m:400,  v:0.1,  d:9,   c:'care' },
  { n:'Воздушный фильтр',           b:220,  m:480,  v:0.3,  d:6,   c:'care' },
  { n:'Салонный фильтр',            b:270,  m:600,  v:0.3,  d:4,   c:'care' },
  { n:'Колодки передние (компл.)',  b:810,  m:1500, v:0.7,  d:5,   c:'susp' },
  { n:'Тормозные диски (пара)',     b:2040, m:3600, v:2.2,  d:2.5, c:'susp' },
  { n:'Амортизатор',                b:1620, m:3000, v:1.5,  d:3,   c:'susp' },
  { n:'Шаровая опора',              b:410,  m:850,  v:0.5,  d:4,   c:'susp' },
  { n:'Свечи зажигания (×4)',       b:640,  m:1250, v:0.3,  d:5,   c:'care' },
  { n:'Ремень ГРМ',                 b:720,  m:1350, v:0.3,  d:3,   c:'care' },
  { n:'Масло в ДВС',                b:1950, m:2950, v:1.2,  d:6,   c:'oil'  },
  { n:'Масло трансмиссионное, 1 л', b:360,  m:620,  v:0.4,  d:3,   c:'oil'  },
  { n:'Антифриз, 5 кг',             b:470,  m:900,  v:1.5,  d:4,   c:'anti' },
  { n:'АКБ 60 А·ч',                 b:5780, m:9200, v:4,    d:2,   c:'akb'  },
  { n:'Лампы H4 (2 шт)',            b:240,  m:550,  v:0.1,  d:4,   c:'care' },
  { n:'Дворники (пара)',            b:320,  m:700,  v:0.4,  d:3,   c:'wip'  },
  { n:'Метизы и крепёж',            b:25,   m:80,   v:0.05, d:12,  c:'care' },
  { n:'Аксессуары (коврики и др.)', b:320,  m:800,  v:1,    d:5,   c:'care' }
];

const SUP = [
  { n:'Оптовик (−10%, 3 дня)',   k:0.9,  d:3, min:50000 },
  { n:'База (стандарт, 2 дня)',  k:1,    d:2, min:0 },
  { n:'Экспресс (+18%, завтра)', k:1.18, d:1, min:0 }
];

const ENT_TYPES = {
  shop: {
    title:'Магазин автозапчастей', icon:'🏪', baseCost:0,
    land:0, building:0, permits:0, area:6,
    desc:'Розничная продажа запчастей. Доход от потока покупателей, наценка и репутация.'
  },
  wholesale: {
    title:'Оптовый склад', icon:'📦', baseCost:9600000,
    land:1800000, building:7200000, permits:600000, area:1200,
    desc:'Земля 6 соток + здание 1 200 м² + подключение и пожарные согласования. Оборудование и стеллажи — уже внутри.'
  },
  oilfilter: {
    title:'Завод масляных фильтров', icon:'🏭', baseCost:17500000,
    land:2500000, building:13500000, permits:1500000, area:1500,
    desc:'Земля 10 соток + цех 1 500 м² + СЗЗ, вентиляция, электрические мощности.'
  },
  paper: {
    title:'Завод фильтровальной бумаги', icon:'📄', baseCost:21000000,
    land:3000000, building:16000000, permits:2000000, area:2000,
    desc:'Земля 12 соток + цех 2 000 м² + водоотведение и экологические согласования.'
  },
  steel: {
    title:'Завод стали', icon:'⚙️', baseCost:30000000,
    land:4000000, building:22500000, permits:3500000, area:2500,
    desc:'Земля 15 соток + цех 2 500 м² + промышленные мощности и экология.'
  },
  rubber: {
    title:'Завод резины', icon:'🧪', baseCost:19400000,
    land:2800000, building:14400000, permits:2200000, area:1800,
    desc:'Земля 10 соток + цех 1 800 м² + химбезопасность и вентиляция.'
  },
  sawmill: {
    title:'Лесопилка', icon:'🌲', baseCost:7000000,
    land:1200000, building:3200000, permits:2600000, area:800,
    desc:'Участок с делянкой + цех 800 м² + разрешительная документация, лесфонд, пожарные требования.'
  }
};

const RAW = {
  paper:  { n:'Фильтровальная бумага', unit:'рулон',  b:1200, m:2200 },
  steel:  { n:'Сталь',                 unit:'т',     b:8000, m:14000 },
  rubber: { n:'Резина',                unit:'кг',    b:900,  m:1700 },
  wood:   { n:'Древесина',             unit:'м³',    b:1500, m:2800 }
};

const RECIPES = {
  oilfilter: { out:'oilfilter', q:1, need:{ paper:0.2, steel:0.1, rubber:0.05 }, eq:'conveyor' },
  paper:     { out:'paper',     q:1, need:{ wood:0.4 },                         eq:'conveyor' },
  steel:     { out:'steel',     q:1, need:{ ore:0.5 },                         eq:'conveyor' },
  rubber:    { out:'rubber',    q:1, need:{ latex:0.3 },                       eq:'conveyor' }
};
const LOCATIONS = [
  { n:'Спальный район', flow:1.4, segCap:'middle', rent:250,  openCost:0,      minRep:0  },
  { n:'Торговый центр', flow:1.15, segCap:'premium', rent:600,  openCost:150000, minRep:30 },
  { n:'Центр города',   flow:0.9, segCap:'lux',     rent:1200, openCost:400000, minRep:55 },
  { n:'Закрытый клуб',  flow:0.6, segCap:'lux',     rent:2000, openCost:800000, minRep:80 }
];

const SEGMENTS = {
  budget:  { n:'Бюджет',  minRep:0,  flowK:1.5, marginK:0.8, priceCap:1.1, suppliers:[0,1] },
  middle:  { n:'Средний', minRep:20, flowK:1.0, marginK:1.0, priceCap:1.4, suppliers:[0,1,2] },
  premium: { n:'Премиум', minRep:35, flowK:0.6, marginK:1.3, priceCap:1.8, suppliers:[1,2] },
  lux:     { n:'Люкс',    minRep:60, flowK:0.3, marginK:1.6, priceCap:2.5, suppliers:[2] }
};