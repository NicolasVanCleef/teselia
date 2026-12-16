/* TESELIA — datos del juego */
'use strict';
const G = (typeof window !== 'undefined' ? window : globalThis);
G.TS = G.TS || {};
const TS = G.TS;

TS.VERSION = '1.0.0';

/* ---------- Tribus ---------- */
TS.TRIBES = [
  { id: 'valdor',  name: 'Valdor',  color: '#3d7be0', dark: '#23519e', light: '#8fb6f5', tech: 'climbing',
    perk: 'canteros', perkName: 'Canteros', perkDesc: 'Minas y forjas cuestan 2★ menos.',
    lore: 'Pueblo de las cumbres heladas. Tallan la piedra como otros tallan madera.',
    bias: { mountain: 1.6, forest: 0.9, field: 1, water: 0.8 }, climate: 0,
    cityNames: ['Altavela','Pico Gris','Cumbrehonda','Roca Azul','Vallerno','Escarcha','Torrealba','Nevaris','Glaciar','Brumapiedra','Cresta','Ventisca'] },
  { id: 'ixtali',  name: 'Ixtali',  color: '#f0b22c', dark: '#b07812', light: '#ffd877', tech: 'organization',
    perk: 'festin', perkName: 'Festín', perkDesc: 'Recolectar frutas da +1 población extra.',
    lore: 'Agricultores del sol dorado. Sus graneros nunca están vacíos.',
    bias: { mountain: 0.7, forest: 0.8, field: 1.5, water: 0.9 }, climate: 1,
    cityNames: ['Tlaxoro','Solmaíz','Ixmeca','Oroviento','Tenaxal','Quetzalia','Itzamba','Cholula','Amaranto','Teocal','Xalapan','Copalli'] },
  { id: 'norrak',  name: 'Nórrak',  color: '#d8443a', dark: '#97261f', light: '#ff8c82', tech: 'hunting',
    perk: 'furia', perkName: 'Furia del Norte', perkDesc: 'Los guerreros tienen +0,5 de ataque.',
    lore: 'Cazadores de la tundra. Para ellos, el invierno es un aliado.',
    bias: { mountain: 1, forest: 1.5, field: 0.8, water: 1 }, climate: 2,
    cityNames: ['Hrimfell','Ulfgard','Skaldheim','Brakvik','Jarnholm','Torvik','Frostmar','Grimstad','Kaldbrek','Vargheim','Ormsund','Hjalmvik'] },
  { id: 'kethari', name: 'Kethari', color: '#9b59d6', dark: '#6a3199', light: '#cda2f5', tech: 'riding',
    perk: 'estepa', perkName: 'Hijos de la Estepa', perkDesc: 'Los jinetes cuestan 1★ menos.',
    lore: 'Nómades de la estepa púrpura. Nacen sobre el lomo de un caballo.',
    bias: { mountain: 0.8, forest: 0.6, field: 1.7, water: 0.7 }, climate: 3,
    cityNames: ['Kaz Tamur','Orduhan','Saryk','Bekdar','Altun Yol','Kymis','Turgai','Ilkhar','Sengir','Bayankol','Uzbal','Temirtau'] },
  { id: 'marenai', name: 'Marenai', color: '#1fb5a8', dark: '#0f7a71', light: '#7ae6dc', tech: 'fishing',
    perk: 'mareas', perkName: 'Hijos de las Mareas', perkDesc: 'Los barcos tienen +1 de movimiento.',
    lore: 'Isleños de arrecifes turquesa. El mar es su camino y su despensa.',
    bias: { mountain: 0.7, forest: 1, field: 1, water: 1.6 }, climate: 4,
    cityNames: ['Moana Lei','Coralia','Aukai','Nalu','Pualani','Kaimana','Hoku','Lagunae','Makani','Arrecife','Opalu','Kahiko'] },
  { id: 'selvari', name: 'Selvari', color: '#4caf3f', dark: '#2b7322', light: '#9be38f', tech: 'archery',
    perk: 'raices', perkName: 'Raíces Antiguas', perkDesc: 'Las unidades se curan +2 extra en bosques.',
    lore: 'Guardianes de la selva profunda. Sus flechas salen de entre las hojas.',
    bias: { mountain: 0.8, forest: 1.8, field: 0.8, water: 1 }, climate: 5,
    cityNames: ['Yawari','Mbarete','Kaaguy','Tupãsy','Ñandutí','Yvyrá','Aguaí','Ka\'aru','Pyahu','Jasy','Ybytu','Guyra'] },
];

/* Paletas de clima por tribu (terreno) */
TS.CLIMATES = [
  // valdor — praderas frías azuladas
  { field: ['#a7c98a','#98bd7b','#8bb06e'], fieldSide: '#6e8c52', forest: '#5d8f6a', tree: ['#3f7457','#4f8a66','#2f5e45'], trunk: '#6b5444',
    mountain: ['#9aa7b8','#b9c4d2','#7d8a9c'], snow: '#f4f8fc', treeStyle: 'pine', dirt: '#8a7a68' },
  // ixtali — sabana dorada
  { field: ['#d9c873','#cdbb62','#c2ae55'], fieldSide: '#9c8a3c', forest: '#a6b55a', tree: ['#6f9a3a','#86ad45','#5a8030'], trunk: '#7a5a3a',
    mountain: ['#c99a6a','#dcb184','#a97d52'], snow: '#f3e3c3', treeStyle: 'round', dirt: '#a7834f' },
  // nórrak — tundra helada
  { field: ['#cfe0d8','#c0d5cc','#b3cabf'], fieldSide: '#8ea89b', forest: '#a9c4b8', tree: ['#2f5c55','#3c6e66','#244943'], trunk: '#5c4a3e',
    mountain: ['#8796a3','#a9b6c2','#6c7a88'], snow: '#ffffff', treeStyle: 'pine', dirt: '#7d8b8a' },
  // kethari — estepa púrpura
  { field: ['#b9b47e','#ada770','#a19b64'], fieldSide: '#7e7849', forest: '#9aa06a', tree: ['#7a5a8f','#8d6aa3','#644a77'], trunk: '#5a4636',
    mountain: ['#9b8aa6','#b8a8c2','#7c6c88'], snow: '#f1e9f7', treeStyle: 'tall', dirt: '#8a7a5a' },
  // marenai — trópico de arena
  { field: ['#9fd67a','#8fcb6b','#81bf5e'], fieldSide: '#d9c48e', forest: '#7fc46a', tree: ['#2f9a5a','#3db06a','#23804a'], trunk: '#8a6a44',
    mountain: ['#b9a88a','#d2c4a6','#9a8a6c'], snow: '#fff6e0', treeStyle: 'palm', dirt: '#e2cf98' },
  // selvari — selva profunda
  { field: ['#7fb85a','#71ab4d','#649e42'], fieldSide: '#4f7a34', forest: '#4f8f3c', tree: ['#1f6a2c','#2a7d36','#175423'], trunk: '#5a4030',
    mountain: ['#7f9a78','#9ab394','#637c5d'], snow: '#e8f5e2', treeStyle: 'jungle', dirt: '#6e5a3a' },
];

/* ---------- Terreno y recursos ---------- */
TS.TERRAIN = {
  field:    { name: 'Llanura',  land: true },
  forest:   { name: 'Bosque',   land: true },
  mountain: { name: 'Montaña',  land: true },
  water:    { name: 'Agua poco profunda', land: false },
  ocean:    { name: 'Océano',   land: false },
};

TS.RESOURCES = {
  fruit:  { name: 'Frutas',    terrain: ['field'] },
  crop:   { name: 'Cultivos',  terrain: ['field'] },
  animal: { name: 'Animales',  terrain: ['forest'] },
  ore:    { name: 'Mineral',   terrain: ['mountain'] },
  fish:   { name: 'Peces',     terrain: ['water'] },
  whale:  { name: 'Ballenas',  terrain: ['ocean'] },
};

/* ---------- Tecnologías ---------- */
// tier 1: 5 ramas; cada una con 2 hijos (tier 2) y cada hijo con 1 nieto (tier 3)
TS.TECHS = {
  riding:       { name: 'Equitación',     tier: 1, parent: null,         icon: 'u:rider',     desc: 'Entrená jinetes rápidos.' },
  roads:        { name: 'Caminos',        tier: 2, parent: 'riding',     icon: 'b:road',      desc: 'Construí caminos: mover por ellos cuesta la mitad.' },
  trade:        { name: 'Comercio',       tier: 3, parent: 'roads',      icon: 'b:market',    desc: 'Mercados que dan ★ por talleres vecinos.' },
  freespirit:   { name: 'Espíritu Libre', tier: 2, parent: 'riding',     icon: 'b:temple',    desc: 'Templos y disolver unidades.' },
  chivalry:     { name: 'Caballería',     tier: 3, parent: 'freespirit', icon: 'u:knight',    desc: 'Caballeros que encadenan victorias.' },

  organization: { name: 'Organización',   tier: 1, parent: null,         icon: 'r:fruit',     desc: 'Recolectá frutas.' },
  farming:      { name: 'Agricultura',    tier: 2, parent: 'organization', icon: 'b:farm',    desc: 'Granjas sobre cultivos.' },
  construction: { name: 'Construcción',   tier: 3, parent: 'farming',    icon: 'b:windmill',  desc: 'Molinos, quemar bosques y demoler.' },
  strategy:     { name: 'Estrategia',     tier: 2, parent: 'organization', icon: 'u:defender', desc: 'Defensores resistentes.' },
  diplomacy:    { name: 'Diplomacia',     tier: 3, parent: 'strategy',   icon: 'u:cloak',     desc: 'Encapuchados invisibles que se infiltran.' },

  climbing:     { name: 'Montañismo',     tier: 1, parent: null,         icon: 'r:ore',       desc: 'Mover por montañas y defensa en ellas.' },
  mining:       { name: 'Minería',        tier: 2, parent: 'climbing',   icon: 'b:mine',      desc: 'Minas sobre mineral.' },
  smithery:     { name: 'Herrería',       tier: 3, parent: 'mining',     icon: 'u:swordsman', desc: 'Espadachines y forjas.' },
  meditation:   { name: 'Meditación',     tier: 2, parent: 'climbing',   icon: 'b:mtemple',   desc: 'Templos de montaña.' },
  philosophy:   { name: 'Filosofía',      tier: 3, parent: 'meditation', icon: 'u:mindbender', desc: 'Místicos y tecnologías 33% más baratas.' },

  fishing:      { name: 'Pesca',          tier: 1, parent: null,         icon: 'r:fish',      desc: 'Pescar, puertos y botes.' },
  sailing:      { name: 'Vela', tier: 2, parent: 'fishing', icon: 'u:ship',      desc: 'Cruzar el océano y mejorar a velero.' },
  navigation:   { name: 'Navegación',     tier: 3, parent: 'sailing',    icon: 'u:battleship', desc: 'Acorazados.' },
  ramming:      { name: 'Espolón',        tier: 2, parent: 'fishing',    icon: 'u:rammer',    desc: 'Mejorar botes a arietes.' },
  aquatism:     { name: 'Acuatismo',      tier: 3, parent: 'ramming',    icon: 'b:wtemple',   desc: 'Templos del agua, ballenas y defensa en agua.' },

  hunting:      { name: 'Caza',           tier: 1, parent: null,         icon: 'r:animal',    desc: 'Cazar animales.' },
  archery:      { name: 'Arquería',       tier: 2, parent: 'hunting',    icon: 'u:archer',    desc: 'Arqueros y defensa en bosques.' },
  spiritualism: { name: 'Espiritualismo', tier: 3, parent: 'archery',    icon: 'b:ftemple',   desc: 'Templos del bosque y plantar bosques.' },
  forestry:     { name: 'Silvicultura',   tier: 2, parent: 'hunting',    icon: 'b:lumber',    desc: 'Cabañas de leñador y talar bosques.' },
  mathematics:  { name: 'Matemáticas',    tier: 3, parent: 'forestry',   icon: 'u:catapult',  desc: 'Catapultas y aserraderos.' },
};
TS.TECH_ROOTS = ['riding', 'organization', 'climbing', 'fishing', 'hunting'];

/* ---------- Unidades ---------- */
// sk: habilidades — dash (ataca tras mover), escape (mueve tras atacar), persist (ataca de nuevo si mata),
// fortify (bonus defensivo), convert, heal, hide, infiltrate, sneak (ignora zona de control), carry (barco)
TS.UNITS = {
  warrior:    { name: 'Guerrero',    cost: 2, hp: 10, atk: 2,   def: 2,   mov: 1, rng: 1, tech: null,         sk: ['dash','fortify'] },
  rider:      { name: 'Jinete',      cost: 3, hp: 10, atk: 2,   def: 1,   mov: 2, rng: 1, tech: 'riding',     sk: ['dash','escape','fortify'] },
  archer:     { name: 'Arquero',     cost: 3, hp: 10, atk: 2,   def: 1,   mov: 1, rng: 2, tech: 'archery',    sk: ['dash','fortify'] },
  defender:   { name: 'Defensor',    cost: 3, hp: 15, atk: 1,   def: 3,   mov: 1, rng: 1, tech: 'strategy',   sk: ['fortify'] },
  swordsman:  { name: 'Espadachín',  cost: 5, hp: 15, atk: 3,   def: 3,   mov: 1, rng: 1, tech: 'smithery',   sk: ['dash'] },
  catapult:   { name: 'Catapulta',   cost: 8, hp: 10, atk: 4,   def: 0,   mov: 1, rng: 3, tech: 'mathematics', sk: [] },
  knight:     { name: 'Caballero',   cost: 8, hp: 10, atk: 3.5, def: 1,   mov: 3, rng: 1, tech: 'chivalry',   sk: ['dash','persist','fortify'] },
  mindbender: { name: 'Místico',     cost: 5, hp: 10, atk: 0,   def: 1,   mov: 1, rng: 1, tech: 'philosophy', sk: ['convert','heal'] },
  cloak:      { name: 'Encapuchado', cost: 8, hp: 5,  atk: 0,   def: 0.5, mov: 2, rng: 1, tech: 'diplomacy',  sk: ['hide','infiltrate','sneak'] },
  giant:      { name: 'Gigante',     cost: 20, hp: 40, atk: 5,  def: 4,   mov: 1, rng: 1, tech: null, special: true, sk: ['dash'] },
  explorer:   { name: 'Explorador',  cost: 0, hp: 10, atk: 0,   def: 1,   mov: 1, rng: 1, tech: null, special: true, sk: [] },
  // navales (se embarca la unidad terrestre)
  boat:       { name: 'Bote',        cost: 0, hp: 0, atk: 1,   def: 1,   mov: 2, rng: 2, naval: true, sk: ['dash','carry'] },
  ship:       { name: 'Velero',      cost: 5, hp: 0, atk: 2,   def: 2,   mov: 3, rng: 2, naval: true, tech: 'sailing', from: 'boat', sk: ['dash','carry'] },
  rammer:     { name: 'Ariete',      cost: 5, hp: 0, atk: 3,   def: 3,   mov: 3, rng: 1, naval: true, tech: 'ramming', from: 'boat', sk: ['dash','carry'] },
  battleship: { name: 'Acorazado',   cost: 15, hp: 0, atk: 4,  def: 3,   mov: 3, rng: 2, naval: true, tech: 'navigation', from: 'ship', sk: ['dash','carry'] },
};
TS.TRAINABLE = ['warrior','rider','archer','defender','swordsman','catapult','knight','mindbender','cloak'];

/* ---------- Acciones de casilla / edificios ---------- */
// kind: harvest (consume recurso, da pop), build (edificio), terra (cambia terreno), road
TS.ACTIONS = {
  fruit:     { name: 'Recolectar frutas', cost: 2, tech: 'organization', kind: 'harvest', res: 'fruit', pop: 1, icon: 'r:fruit' },
  hunt:      { name: 'Cazar',             cost: 2, tech: 'hunting',      kind: 'harvest', res: 'animal', pop: 1, icon: 'r:animal' },
  fish:      { name: 'Pescar',            cost: 2, tech: 'fishing',      kind: 'harvest', res: 'fish', pop: 1, icon: 'r:fish' },
  whale:     { name: 'Cazar ballenas',    cost: 2, tech: 'aquatism',     kind: 'harvest', res: 'whale', pop: 0, stars: 10, icon: 'r:whale' },
  farm:      { name: 'Granja',            cost: 5, tech: 'farming',      kind: 'build', res: 'crop', terrain: 'field', pop: 2, icon: 'b:farm' },
  mine:      { name: 'Mina',              cost: 5, tech: 'mining',       kind: 'build', res: 'ore', terrain: 'mountain', pop: 2, icon: 'b:mine' },
  lumber:    { name: 'Cabaña de leñador', cost: 3, tech: 'forestry',     kind: 'build', terrain: 'forest', pop: 1, icon: 'b:lumber' },
  port:      { name: 'Puerto',            cost: 7, tech: 'fishing',      kind: 'build', terrain: 'water', pop: 1, icon: 'b:port' },
  windmill:  { name: 'Molino',            cost: 5, tech: 'construction', kind: 'build', terrain: 'field', unique: true, adj: 'farm', per: 1, icon: 'b:windmill' },
  forge:     { name: 'Forja',             cost: 5, tech: 'smithery',     kind: 'build', terrain: 'field', unique: true, adj: 'mine', per: 2, icon: 'b:forge' },
  sawmill:   { name: 'Aserradero',        cost: 5, tech: 'mathematics',  kind: 'build', terrain: 'field', unique: true, adj: 'lumber', per: 1, icon: 'b:sawmill' },
  market:    { name: 'Mercado',           cost: 5, tech: 'trade',        kind: 'build', terrain: 'field', unique: true, market: true, icon: 'b:market' },
  temple:    { name: 'Templo',            cost: 10, tech: 'freespirit',  kind: 'build', terrain: 'field', pop: 1, temple: true, icon: 'b:temple' },
  mtemple:   { name: 'Templo de montaña', cost: 10, tech: 'meditation',  kind: 'build', terrain: 'mountain', pop: 1, temple: true, icon: 'b:mtemple' },
  ftemple:   { name: 'Templo del bosque', cost: 15, tech: 'spiritualism', kind: 'build', terrain: 'forest', pop: 1, temple: true, icon: 'b:ftemple' },
  wtemple:   { name: 'Templo del agua',   cost: 20, tech: 'aquatism',    kind: 'build', terrain: 'water', pop: 1, temple: true, icon: 'b:wtemple' },
  burn:      { name: 'Quemar bosque',     cost: 5, tech: 'construction', kind: 'terra', terrain: 'forest', to: 'field', addRes: 'crop', icon: 'a:burn' },
  clear:     { name: 'Talar bosque',      cost: 0, tech: 'forestry',     kind: 'terra', terrain: 'forest', to: 'field', stars: 2, icon: 'a:clear' },
  grow:      { name: 'Plantar bosque',    cost: 5, tech: 'spiritualism', kind: 'terra', terrain: 'field', to: 'forest', icon: 'a:grow' },
  road:      { name: 'Camino',            cost: 3, tech: 'roads',        kind: 'road', icon: 'b:road' },
  destroy:   { name: 'Demoler',           cost: 0, tech: 'construction', kind: 'destroy', icon: 'a:destroy' },
};

TS.BUILDINGS = {
  farm: 'Granja', mine: 'Mina', lumber: 'Cabaña de leñador', port: 'Puerto', windmill: 'Molino', forge: 'Forja',
  sawmill: 'Aserradero', market: 'Mercado', temple: 'Templo', mtemple: 'Templo de montaña', ftemple: 'Templo del bosque',
  wtemple: 'Templo del agua',
};

/* ---------- Monumentos (logros) ---------- */
TS.MONUMENTS = {
  m_wisdom:  { name: 'Torre de la Sabiduría', desc: 'Investigá todas las tecnologías.' },
  m_eye:     { name: 'Ojo del Mundo',         desc: 'Explorá todo el mapa.' },
  m_power:   { name: 'Puerta del Poder',      desc: 'Derrotá 10 unidades enemigas.' },
  m_tomb:    { name: 'Tumba del Emperador',   desc: 'Acumulá 100★.' },
  m_peace:   { name: 'Altar de la Paz',       desc: 'Pasá 5 turnos seguidos sin atacar (desde el turno 10).' },
  m_bazaar:  { name: 'Gran Bazar',            desc: 'Gobernás 6 ciudades al mismo tiempo.' },
  m_garden:  { name: 'Jardín de la Fortuna',  desc: 'Llevá una ciudad a nivel 6.' },
};

/* ---------- Reliquias (mecánica nueva, inspirada en roguelikes de cartas) ---------- */
TS.RELICS = {
  horn:     { name: 'Cuerno de Guerra',     icon: 'horn',    desc: 'Tus unidades hacen +15% de daño al atacar.' },
  crown:    { name: 'Corona de Ceniza',     icon: 'crown',   desc: '+1★ por ciudad en cada turno.' },
  scroll:   { name: 'Pergamino Infinito',   icon: 'scroll',  desc: 'Las tecnologías cuestan 20% menos.' },
  boots:    { name: 'Botas del Viento',     icon: 'boots',   desc: 'Guerreros, defensores y espadachines +1 de movimiento.' },
  idol:     { name: 'Ídolo Feroz',          icon: 'idol',    desc: 'Al derrotar a un enemigo, la unidad recupera 4 de vida.' },
  oak:      { name: 'Escudo de Roble',      icon: 'shield',  desc: '+0,5 de defensa a tus unidades en tu territorio.' },
  seed:     { name: 'Semilla Dorada',       icon: 'seed',    desc: 'Recolectar y construir da +1 población extra.' },
  hawk:     { name: 'Ojo del Halcón',       icon: 'eye',     desc: 'Tus unidades ven una casilla más lejos.' },
  drum:     { name: 'Tambor de Sangre',     icon: 'drum',    desc: 'Cuando cae una unidad tuya, ganás 3★.' },
  compass:  { name: 'Brújula de Ámbar',     icon: 'compass', desc: 'Tus barcos +1 de movimiento y +1 de defensa.' },
  chalice:  { name: 'Cáliz de la Vida',     icon: 'chalice', desc: 'Curarse recupera el doble de vida.' },
  anvil:    { name: 'Yunque Rúnico',        icon: 'anvil',   desc: 'Entrenar unidades cuesta 1★ menos (mínimo 1).' },
};

/* ---------- Recompensas de nivel de ciudad ---------- */
TS.LEVEL_REWARDS = {
  2: [ { id: 'workshop', name: 'Taller', desc: '+1★ por turno' }, { id: 'explorer', name: 'Explorador', desc: 'Revela tierras cercanas' } ],
  3: [ { id: 'wall', name: 'Muralla', desc: 'Defensa ×4 en la ciudad' }, { id: 'stars', name: 'Tesoro', desc: '+5★ ahora' } ],
  4: [ { id: 'growth', name: 'Crecimiento', desc: '+3 de población' }, { id: 'border', name: 'Fronteras', desc: 'Expande el territorio' } ],
  5: [ { id: 'park', name: 'Parque', desc: '+1★ por turno y +250 puntos' }, { id: 'giant', name: 'Gigante', desc: 'Una unidad colosal' } ],
};

/* ---------- Mapas y dificultad ---------- */
TS.MAP_SIZES = { small: { n: 11, name: 'Pequeño' }, normal: { n: 14, name: 'Normal' }, large: { n: 18, name: 'Grande' }, huge: { n: 22, name: 'Enorme' } };
TS.MAP_TYPES = {
  pangea:      { name: 'Pangea',       water: 0.28 },
  continents:  { name: 'Continentes',  water: 0.45 },
  archipelago: { name: 'Archipiélago', water: 0.6 },
  lakes:       { name: 'Lagos',        water: 0.18 },
};
TS.DIFFICULTY = {
  easy:   { name: 'Fácil',   bonus: 0, aggro: 0.5, think: 0.6 },
  normal: { name: 'Normal',  bonus: 1, aggro: 0.8, think: 0.85 },
  hard:   { name: 'Difícil', bonus: 3, aggro: 1.0, think: 1 },
  crazy:  { name: 'Brutal',  bonus: 5, aggro: 1.25, think: 1 },
};
TS.MAX_TURNS = 30;
