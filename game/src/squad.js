// The sixteen nations of the cup and the men who play for them.
//
// A nation is a kit, a flag and a pool of names; a squad is eighteen players
// whose six ratings (pace, power, control, passing, handling, fitness) are the
// only thing the match reads.  Everything here is deterministic: the same seed
// builds the same eighteen men, so a screenshot rebuilds byte for byte.

// Flag: three bands, stacked ('h') or side by side ('v'), in these colours.
export const NATIONS = [
  { id: 'BRA', name: 'Brasil', region: 'South America', star: 5,
    kit: { shirt: 0xf4d02a, shirtDark: 0xb8951a, shorts: 0x1b3fa0, sock: 0xf4d02a, keeper: 0x2ad07a, trim: 0x0f9d58 },
    flag: ['h', 0x0f9d58, 0xf4d02a, 0x1b3fa0], pool: 'latin' },
  { id: 'ARG', name: 'Argentina', region: 'South America', star: 5,
    kit: { shirt: 0x9ed4f2, shirtDark: 0x6aa8cc, shorts: 0x0b1a33, sock: 0xf2f5f8, keeper: 0xf2c94c, trim: 0xf2f5f8 },
    flag: ['h', 0x9ed4f2, 0xf2f5f8, 0x9ed4f2], pool: 'latin' },
  { id: 'FRA', name: 'France', region: 'Europe', star: 5,
    kit: { shirt: 0x1b2a8c, shirtDark: 0x101a5c, shorts: 0xf2f5f8, sock: 0xd93a2b, keeper: 0x2ad07a, trim: 0xd93a2b },
    flag: ['v', 0x1b3fa0, 0xf2f5f8, 0xd93a2b], pool: 'westeu' },
  { id: 'ESP', name: 'España', region: 'Europe', star: 5,
    kit: { shirt: 0xc8102e, shirtDark: 0x8a0a1e, shorts: 0x13265c, sock: 0xc8102e, keeper: 0xf2c94c, trim: 0xf2c94c },
    flag: ['h', 0xc8102e, 0xf2c94c, 0xc8102e], pool: 'latin' },
  { id: 'ENG', name: 'England', region: 'Europe', star: 4,
    kit: { shirt: 0xf4f4f2, shirtDark: 0xc9c9c6, shorts: 0x1a2a6c, sock: 0xf4f4f2, keeper: 0x2ad07a, trim: 0xc8102e },
    flag: ['h', 0xf4f4f2, 0xc8102e, 0xf4f4f2], pool: 'anglo' },
  { id: 'GER', name: 'Deutschland', region: 'Europe', star: 4,
    kit: { shirt: 0xf4f4f2, shirtDark: 0xc9c9c6, shorts: 0x15161a, sock: 0xf4f4f2, keeper: 0xe0453f, trim: 0xd4af37 },
    flag: ['h', 0x15161a, 0xd93a2b, 0xf2c94c], pool: 'westeu' },
  { id: 'POR', name: 'Portugal', region: 'Europe', star: 4,
    kit: { shirt: 0xb31217, shirtDark: 0x780a0f, shorts: 0x0b6b3a, sock: 0xb31217, keeper: 0xf2c94c, trim: 0xf2c94c },
    flag: ['v', 0x0b6b3a, 0xb31217, 0xb31217], pool: 'latin' },
  { id: 'NED', name: 'Nederland', region: 'Europe', star: 4,
    kit: { shirt: 0xff7a1a, shirtDark: 0xc25508, shorts: 0x15161a, sock: 0xff7a1a, keeper: 0x9b7bff, trim: 0xf4f4f2 },
    flag: ['h', 0xd93a2b, 0xf4f4f2, 0x1b3fa0], pool: 'westeu' },
  { id: 'ITA', name: 'Italia', region: 'Europe', star: 4,
    kit: { shirt: 0x1a3fa0, shirtDark: 0x102a6e, shorts: 0xf4f4f2, sock: 0x1a3fa0, keeper: 0xf2c94c, trim: 0xf2c94c },
    flag: ['v', 0x0f8a4a, 0xf4f4f2, 0xc8102e], pool: 'latin' },
  { id: 'JPN', name: 'Japan', region: 'Asia', star: 4,
    kit: { shirt: 0x1b2f6b, shirtDark: 0x101d45, shorts: 0x1b2f6b, sock: 0xf4f4f2, keeper: 0xf2c94c, trim: 0xe0453f },
    flag: ['h', 0xf4f4f2, 0xe0453f, 0xf4f4f2], pool: 'eastasia' },
  { id: 'KOR', name: 'Korea', region: 'Asia', star: 3,
    kit: { shirt: 0xd63b3b, shirtDark: 0x9c2525, shorts: 0x1b2f6b, sock: 0xd63b3b, keeper: 0x2ad07a, trim: 0xf4f4f2 },
    flag: ['h', 0xf4f4f2, 0x1b2f6b, 0xf4f4f2], pool: 'eastasia' },
  { id: 'MAR', name: 'Maroc', region: 'Africa', star: 4,
    kit: { shirt: 0xc1272d, shirtDark: 0x8a181c, shorts: 0x0f6b3f, sock: 0xc1272d, keeper: 0xf2c94c, trim: 0x0f6b3f },
    flag: ['h', 0xc1272d, 0xc1272d, 0x0f6b3f], pool: 'northafrica' },
  { id: 'NGA', name: 'Nigeria', region: 'Africa', star: 3,
    kit: { shirt: 0x0f8a4a, shirtDark: 0x0a6033, shorts: 0xf4f4f2, sock: 0x0f8a4a, keeper: 0xff7a1a, trim: 0xf4f4f2 },
    flag: ['v', 0x0f8a4a, 0xf4f4f2, 0x0f8a4a], pool: 'westafrica' },
  { id: 'MEX', name: 'México', region: 'North America', star: 3,
    kit: { shirt: 0x0f6b3a, shirtDark: 0x0a4a28, shorts: 0xf4f4f2, sock: 0xc1272d, keeper: 0xf2c94c, trim: 0xc1272d },
    flag: ['v', 0x0f6b3a, 0xf4f4f2, 0xc1272d], pool: 'latin' },
  { id: 'USA', name: 'USA', region: 'North America', star: 3,
    kit: { shirt: 0xf4f4f2, shirtDark: 0xc9c9c6, shorts: 0x1b3fa0, sock: 0xf4f4f2, keeper: 0x2ad07a, trim: 0xc1272d },
    flag: ['h', 0x1b3fa0, 0xf4f4f2, 0xc1272d], pool: 'anglo' },
  { id: 'IDN', name: 'Indonesia', region: 'Asia', star: 3,
    kit: { shirt: 0xd7141b, shirtDark: 0x9c0d13, shorts: 0xf4f4f2, sock: 0xd7141b, keeper: 0x2ad07a, trim: 0xf4f4f2 },
    flag: ['h', 0xd7141b, 0xf4f4f2, 0xf4f4f2], pool: 'southeastasia' },
];

export const nation = (id) => NATIONS.find((n) => n.id === id) ?? NATIONS[0];

// Name pools by region: invented footballers, never a real player's name.
const FIRST = {
  latin: ['Ivo', 'Rafa', 'Nico', 'Diego', 'Tavo', 'Lucho', 'Bruno', 'Caco', 'Emi', 'Juli'],
  westeu: ['Lars', 'Matteo', 'Yann', 'Timo', 'Rémi', 'Kian', 'Bastien', 'Nils', 'Enzo', 'Theo'],
  anglo: ['Cole', 'Dean', 'Rhys', 'Owen', 'Jude', 'Miles', 'Ellis', 'Kade', 'Toby', 'Rueben'],
  eastasia: ['Haru', 'Riku', 'Sora', 'Jae', 'Min', 'Dae', 'Kai', 'Yuto', 'Seo', 'Ren'],
  northafrica: ['Ayman', 'Ziyad', 'Riad', 'Sami', 'Yassine', 'Anas', 'Karim', 'Ilyas', 'Nouri', 'Bilal'],
  westafrica: ['Chidi', 'Emeka', 'Tunde', 'Kobi', 'Sefu', 'Ade', 'Bode', 'Nnamdi', 'Femi', 'Obi'],
  southeastasia: ['Bima', 'Rangga', 'Adit', 'Ilham', 'Sandi', 'Reza', 'Dimas', 'Fajar', 'Yoga', 'Nanda'],
};
const LAST = {
  latin: ['Alvera', 'Cardoso', 'Vidal', 'Moretti', 'Salgado', 'Ferrán', 'Duarte', 'Pizano', 'Lemos', 'Aranda', 'Bianchi', 'Cortez'],
  westeu: ['Vandermeer', 'Kessler', 'Roussel', 'Brandt', 'Delacroix', 'Weiss', 'Ferrand', 'Hoekstra', 'Marchand', 'Kruger', 'Lefèvre', 'Bakker'],
  anglo: ['Harrow', 'Kingsley', 'Bramley', 'Coulter', 'Ashdown', 'Pemberton', 'Vance', 'Tolland', 'Whitlow', 'Garrick', 'Sutcliffe', 'Rowntree'],
  eastasia: ['Watanabe', 'Nakano', 'Ishida', 'Kwan', 'Park', 'Hojo', 'Miyata', 'Sakuma', 'Baek', 'Ono', 'Tanabe', 'Ryu'],
  northafrica: ['Benali', 'El Amri', 'Marzouk', 'Tazi', 'Haddad', 'Bouzid', 'Rahmani', 'Saïdi', 'Chafik', 'Bennani', 'Ouali', 'Zeroual'],
  westafrica: ['Okonkwo', 'Adeyemi', 'Balogun', 'Mensah', 'Ezenwa', 'Oyelaran', 'Dike', 'Afolabi', 'Kamara', 'Nwachukwu', 'Osei', 'Ibe'],
  southeastasia: ['Pratama', 'Saputra', 'Hidayat', 'Kusuma', 'Nugroho', 'Wibowo', 'Siregar', 'Halim', 'Ramadhan', 'Setiawan', 'Gunawan', 'Surya'],
};

// A tiny seeded generator: the squad is stable across reloads and machines.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROLE_BIAS = {
  GK:  { pace: -14, power: 4, control: -6, passing: 2, handling: 26, fitness: -4 },
  DEF: { pace: 2, power: 12, control: -2, passing: 0, handling: -22, fitness: 12 },
  MID: { pace: 4, power: -2, control: 10, passing: 12, handling: -20, fitness: 6 },
  FWD: { pace: 12, power: 10, control: 6, passing: -4, handling: -20, fitness: -2 },
};

const WEIGHT = {
  GK:  { handling: 0.5, control: 0.14, passing: 0.16, fitness: 0.1, pace: 0.1 },
  DEF: { power: 0.26, fitness: 0.26, pace: 0.16, control: 0.14, passing: 0.18 },
  MID: { passing: 0.28, control: 0.26, fitness: 0.16, pace: 0.16, power: 0.14 },
  FWD: { pace: 0.28, power: 0.26, control: 0.2, passing: 0.1, fitness: 0.16 },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

// Eighteen men: two keepers, six defenders, six midfielders, four forwards.
export function makeSquad(nationId) {
  const nat = nation(nationId);
  const rand = rng([...nat.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + nat.star * 977);
  const firsts = FIRST[nat.pool] ?? FIRST.latin;
  const lasts = LAST[nat.pool] ?? LAST.latin;
  const used = new Set();
  const plan = ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD', 'FWD'];
  const squad = plan.map((role, i) => {
    const bias = ROLE_BIAS[role];
    const base = 58 + nat.star * 4;              // a five-star nation is a step quicker
    const attr = {};
    for (const k of ['pace', 'power', 'control', 'passing', 'handling', 'fitness']) {
      attr[k] = clamp(base + bias[k] + (rand() - 0.5) * 18, 42, 96);
    }
    const w = WEIGHT[role];
    const overall = clamp(Object.entries(w).reduce((s, [k, f]) => s + attr[k] * f, 0), 40, 99);
    // eighteen different men: walk the pools so no two shirts share a name
    let a = (i * 3 + 1) % firsts.length;
    let b = (i * 7 + 2) % lasts.length;
    let name = `${firsts[a]} ${lasts[b]}`;
    for (let guard = 0; used.has(name) && guard < 40; guard++) {
      a = (a + 1) % firsts.length;
      b = (b + 1) % lasts.length;
      name = `${firsts[a]} ${lasts[b]}`;
    }
    used.add(name);
    return {
      id: `${nat.id}-${i + 1}`,
      name,
      number: [1, 12, 2, 3, 4, 5, 6, 13, 7, 8, 10, 14, 15, 16, 9, 11, 17, 18][i],
      role, attr, overall,
      form: 0.94 + rand() * 0.12,                 // a bad week is a slow man
    };
  });
  return { nation: nat, players: squad };
}

// The seven who start.  Role need is fixed (1-2-2-2), the men filling it are the
// best available at their job, so picking a different formation changes who
// plays without changing the shape on the pitch.
export const FORMATIONS = {
  'BALANCED':   ['DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD'],
  'DEFENSIVE':  ['DEF', 'DEF', 'DEF', 'MID', 'MID', 'FWD'],
  'ATTACKING':  ['DEF', 'MID', 'MID', 'FWD', 'FWD', 'FWD'],
};

export function startingSeven(squad, formation = 'BALANCED') {
  const want = FORMATIONS[formation] ?? FORMATIONS.BALANCED;
  const pool = squad.players.slice().sort((a, b) => b.overall - a.overall);
  const gk = pool.find((p) => p.role === 'GK');
  const picked = [gk];
  want.forEach((role) => {
    const next = pool.find((p) => p.role === role && !picked.includes(p));
    if (next) picked.push(next);
  });
  while (picked.length < 7) picked.push(pool.find((p) => !picked.includes(p)));
  return picked;
}

export const squadRating = (squad) => clamp(squad.players.slice(0, 11).reduce((s, p) => s + p.overall, 0) / 11, 40, 99);

export const benchOf = (squad, starters) => squad.players.filter((p) => !starters.includes(p));
