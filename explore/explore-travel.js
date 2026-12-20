var TRAVEL_CONFIG = {
  forest: { bg: ['#103318', '#22582c'], ground: '#2a3d1e', midColor: '#1a3b20', farColor: '#0e2815', silhouette: 'conifers', icon: '', horizonGlow: '196,149,58', stars: false, celestial: 'sun', cloud: 'thin', sway: true, ff: false, lt: false, fa: 'bird', sh: false, au: false, lv: false, wr: false, gr: true, dm: true, gv: true, ds: false, sky2: ['#1c3e16', '#2f622a'], rl: true, lb: false, fb: false, sc: false, fl: 'leaf', cr: false, rn: false, cs: true, cn: false, tn: true, cp: true, ms: true, ws: false, tg: false, rt: 'boot', ap: null, wl: 'rabbit' },
  plains: { bg: ['#2c444e', '#6f8760'], ground: '#594b33', midColor: '#3f5932', farColor: '#2d4530', silhouette: 'hills', icon: '', horizonGlow: '218,176,94', stars: false, celestial: 'sun', cloud: 'thin', sway: false, ff: false, lt: false, fa: 'bird', sh: false, au: false, lv: false, wr: false, gr: true, dm: true, gv: true, ds: false, sky2: ['#3d5762', '#8ca06b'], rl: true, lb: false, fb: false, sc: false, fl: null, cr: false, rn: false, cs: true, cn: false, tn: false, cp: true, ms: true, ws: true, tg: false, rt: 'cart', ap: null, wl: 'rabbit' },
  swamp: { bg: ['#1a2a1a', '#2a3a2a'], ground: '#3a3a2a', midColor: '#2a3a25', farColor: '#1a2a18', silhouette: 'deadTrees', icon: '', horizonGlow: '100,140,80', stars: true, celestial: 'moon', cloud: 'fog', sway: false, ff: true, lt: false, fa: null, sh: false, au: false, lv: false, wr: true, gr: false, dm: false, gv: false, ds: false, sky2: null, rl: true, lb: false, fb: true, sc: false, fl: 'dead', cr: true, rn: false, cs: false, cn: true, tn: true, cp: true, ms: false, ws: false, tg: true, rt: null, ap: '80,120,60', wl: null },
  cave: { bg: ['#0a0a14', '#1a1a2a'], ground: '#1a1a2a', midColor: '#15152a', farColor: '#0a0a18', silhouette: 'rocks', icon: '', horizonGlow: '100,100,160', stars: true, celestial: null, cloud: null, sway: false, ff: false, lt: false, fa: 'bat', sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: true, sky2: null, rl: false, lb: false, fb: true, sc: false, fl: null, cr: false, rn: false, cs: false, cn: true, tn: true, cp: false, ms: false, ws: false, tg: true, rt: null, ap: '100,100,180', wl: 'rat' },
  desert: { bg: ['#6a5a30', '#967e4a'], ground: '#8a7444', midColor: '#755f36', farColor: '#584426', silhouette: 'dunes', icon: '', horizonGlow: '220,180,80', stars: false, celestial: 'sun', cloud: null, sway: false, ff: false, lt: false, fa: null, sh: true, au: false, lv: false, wr: false, gr: false, dm: true, gv: false, ds: true, sky2: ['#7a5a20', '#9a7a38'], rl: true, lb: false, fb: false, sc: false, fl: null, cr: false, rn: false, cs: false, cn: false, tn: true, cp: true, ms: true, ws: true, tg: false, rt: 'hoof', ap: null, wl: 'lizard' },
  mountain: { bg: ['#333b4d', '#586478'], ground: '#53473c', midColor: '#3f4959', farColor: '#272f3d', silhouette: 'peaks', icon: '', horizonGlow: '160,160,200', stars: true, celestial: 'moon', cloud: 'thin', sway: false, ff: false, lt: false, fa: 'bird', sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: true, sky2: ['#2a2a3a', '#4a4a5a'], rl: true, lb: false, fb: true, sc: true, fl: null, cr: false, rn: true, cs: false, cn: true, tn: true, cp: true, ms: true, ws: true, tg: true, rt: 'boot', ap: null, wl: null },
  snow: { bg: ['#5e6e84', '#9aa9bd'], ground: '#aab7c7', midColor: '#7c8a9e', farColor: '#58667a', silhouette: 'peaks', icon: '', horizonGlow: '165,200,235', stars: false, celestial: null, cloud: 'heavy', sway: false, ff: false, lt: false, fa: null, sh: false, au: true, lv: false, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: ['#526175', '#8796ab'], rl: false, lb: false, fb: true, sc: true, fl: null, cr: false, rn: false, cs: true, cn: false, tn: false, cp: true, ms: true, ws: true, tg: false, rt: 'boot', ap: null, wl: null },
  volcanic: { bg: ['#2a1a0a', '#3a2a1a'], ground: '#3a2a1a', midColor: '#3a2010', farColor: '#1a0a00', silhouette: 'rocks', icon: '', horizonGlow: '255,100,30', stars: true, celestial: 'moon', cloud: 'smoke', sway: false, ff: false, lt: false, fa: null, sh: true, au: false, lv: true, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: ['#3a1500', '#4a2a0a'], rl: true, lb: false, fb: false, sc: false, fl: null, cr: false, rn: false, cs: false, cn: false, tn: true, cp: true, ms: false, ws: false, tg: true, rt: null, ap: '255,80,20', wl: null },
  graveyard: { bg: ['#1a1a20', '#2a2a30'], ground: '#3a3a3a', midColor: '#252530', farColor: '#15151a', silhouette: 'tombstones', icon: '', horizonGlow: '120,120,160', stars: true, celestial: 'moon', cloud: 'dark', sway: false, ff: false, lt: true, fa: 'bat', sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: ['#10101a', '#1a1a28'], rl: true, lb: true, fb: false, sc: false, fl: null, cr: false, rn: true, cs: false, cn: true, tn: false, cp: true, ms: false, ws: false, tg: true, rt: null, ap: '120,100,180', wl: 'spider' },
  dungeon_cave: { bg: ['#050510', '#0a0a18'], ground: '#0f0f1a', midColor: '#0a0a15', farColor: '#050508', silhouette: 'rocks', icon: '', horizonGlow: '80,80,140', stars: true, celestial: null, cloud: null, sway: false, ff: false, lt: false, fa: 'bat', sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: true, sky2: null, rl: false, lb: false, fb: true, sc: false, fl: null, cr: false, rn: false, cs: false, cn: true, tn: true, cp: false, ms: false, ws: false, tg: true, rt: null, ap: '80,80,160', wl: 'rat' },
  dungeon_graveyard: { bg: ['#0a0a10', '#15151a'], ground: '#1a1a20', midColor: '#101018', farColor: '#08080c', silhouette: 'tombstones', icon: '', horizonGlow: '100,80,140', stars: true, celestial: 'moon', cloud: 'dark', sway: false, ff: false, lt: true, fa: 'bat', sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: null, rl: true, lb: true, fb: false, sc: false, fl: null, cr: false, rn: true, cs: false, cn: true, tn: false, cp: false, ms: false, ws: false, tg: true, rt: null, ap: '100,70,160', wl: 'spider' },
  dungeon_volcanic: { bg: ['#1a0a00', '#2a1508'], ground: '#2a1a0a', midColor: '#200a00', farColor: '#100500', silhouette: 'rocks', icon: '', horizonGlow: '255,60,0', stars: true, celestial: null, cloud: 'smoke', sway: false, ff: false, lt: false, fa: null, sh: true, au: false, lv: true, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: null, rl: true, lb: false, fb: false, sc: false, fl: null, cr: false, rn: false, cs: false, cn: false, tn: true, cp: false, ms: false, ws: false, tg: true, rt: null, ap: '255,60,0', wl: null },
  dungeon_forest: { bg: ['#050a05', '#0a150a'], ground: '#0a1a0a', midColor: '#081208', farColor: '#040a04', silhouette: 'conifers', icon: '', horizonGlow: '60,100,60', stars: true, celestial: 'moon', cloud: 'fog', sway: true, ff: true, lt: false, fa: null, sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: null, rl: true, lb: false, fb: true, sc: false, fl: 'leaf', cr: false, rn: false, cs: false, cn: false, tn: true, cp: false, ms: false, ws: false, tg: true, rt: null, ap: '60,100,60', wl: null },
  dungeon_swamp: { bg: ['#0a100a', '#151a15'], ground: '#1a1a15', midColor: '#121812', farColor: '#080a08', silhouette: 'deadTrees', icon: '', horizonGlow: '80,100,60', stars: true, celestial: null, cloud: 'fog', sway: false, ff: true, lt: false, fa: null, sh: false, au: false, lv: false, wr: true, gr: false, dm: false, gv: false, ds: false, sky2: null, rl: false, lb: false, fb: true, sc: false, fl: 'dead', cr: false, rn: false, cs: false, cn: true, tn: true, cp: false, ms: false, ws: false, tg: true, rt: null, ap: '80,100,50', wl: null },
  dungeon_mountain: { bg: ['#1a1a20', '#2a2a35'], ground: '#2a2020', midColor: '#202030', farColor: '#151520', silhouette: 'peaks', icon: '', horizonGlow: '120,100,160', stars: true, celestial: 'moon', cloud: 'thin', sway: false, ff: false, lt: false, fa: null, sh: false, au: false, lv: false, wr: false, gr: false, dm: false, gv: false, ds: true, sky2: null, rl: true, lb: false, fb: true, sc: true, fl: null, cr: false, rn: true, cs: false, cn: true, tn: true, cp: false, ms: false, ws: true, tg: true, rt: null, ap: null, wl: null },
  dungeon_snow: { bg: ['#4a4a55', '#6a6a75'], ground: '#5a5a65', midColor: '#555560', farColor: '#404048', silhouette: 'peaks', icon: '', horizonGlow: '140,150,180', stars: true, celestial: null, cloud: 'heavy', sway: false, ff: false, lt: false, fa: null, sh: false, au: true, lv: false, wr: false, gr: false, dm: false, gv: false, ds: false, sky2: null, rl: false, lb: false, fb: false, sc: true, fl: null, cr: false, rn: false, cs: true, cn: false, tn: false, cp: false, ms: false, ws: true, tg: false, rt: 'boot', ap: null, wl: null }
};

var TRAVEL_PARTICLES = {
  forest: { type: 'leaf', n: 8, color: 'rgba(80,140,40,0.6)' },
  plains: { type: 'leaf', n: 5, color: 'rgba(175,155,75,0.45)' },
  swamp: { type: 'mist', n: 6, color: 'rgba(150,170,140,0.12)' },
  cave: { type: 'mist', n: 4, color: 'rgba(100,100,140,0.08)' },
  desert: { type: 'wisp', n: 6, color: 'rgba(180,160,100,0.3)' },
  mountain: { type: 'mist', n: 4, color: 'rgba(180,180,200,0.1)' },
  snow: { type: 'snow', n: 18, color: 'rgba(225,235,255,0.75)' },
  volcanic: { type: 'ember', n: 8, color: 'rgba(255,100,0,0.8)' },
  graveyard: { type: 'mist', n: 5, color: 'rgba(140,140,160,0.1)' },
  dungeon_cave: { type: 'mist', n: 5, color: 'rgba(60,60,80,0.1)' },
  dungeon_graveyard: { type: 'mist', n: 6, color: 'rgba(80,80,100,0.08)' },
  dungeon_volcanic: { type: 'ember', n: 10, color: 'rgba(255,60,0,0.9)' },
  dungeon_forest: { type: 'mist', n: 4, color: 'rgba(40,60,40,0.1)' },
  dungeon_swamp: { type: 'mist', n: 7, color: 'rgba(80,100,70,0.1)' },
  dungeon_mountain: { type: 'mist', n: 4, color: 'rgba(100,100,120,0.08)' },
  dungeon_snow: { type: 'snow', n: 14, color: 'rgba(195,205,220,0.6)' }
};

var _TRAVEL_PERIOD_LABELS = {
  late_night: 'Madrugada',
  dawn: 'Amanhecer',
  day: 'Dia',
  afternoon: 'Tarde',
  dusk: 'Entardecer',
  night: 'Noite'
};

var _TRAVEL_WEATHER_LABELS = {
  clear: 'Céu Limpo',
  rain: 'Chuva',
  storm: 'Tempestade',
  fog: 'Neblina',
  snow: 'Nevasca'
};

var _travelRaf = 0;
var _activeTravelCancel = null;
var _travelDetail = (function () {
  var t = (typeof window !== 'undefined' && window._valdoriaPerformanceTier) || 'full';
  return t === 'lite' ? 0 : (t === 'medium' ? 1 : 2);
})();

function _normalizeTravelWeather(raw) {
  var s = String(raw || '').toLowerCase().trim();
  if (!s) return 'clear';
  if (s === 'r' || s === 'rain' || s === 'chuva') return 'rain';
  if (s === 't' || s === 'storm' || s === 'tempestade') return 'storm';
  if (s === 'f' || s === 'fog' || s === 'neblina' || s === 'mist') return 'fog';
  if (s === 'snow' || s === 'blizzard' || s === 'neve' || s === 'nevasca') return 'snow';
  return 'clear';
}

function _normalizeTravelPeriod(raw) {
  var s = String(raw || '').toLowerCase().trim();
  if (_TRAVEL_PERIOD_LABELS[s]) return s;
  if (s === 'morning') return 'day';
  if (s === 'evening') return 'dusk';
  return 'day';
}

function _resolveTravelEnvironment(biome, opts) {
  opts = opts || {};
  var period = opts.period ? _normalizeTravelPeriod(opts.period) : '';
  var weather = opts.weather ? _normalizeTravelWeather(opts.weather) : '';
  var isUnderground = biome.indexOf('cave') >= 0 || biome.indexOf('dungeon_') === 0;

  if (!period && typeof window !== 'undefined') {
    if (window.CartShared && typeof window.CartShared.getWorldClockTime === 'function') {
      try {
        var clk = window.CartShared.getWorldClockTime();
        if (clk && clk.period) period = _normalizeTravelPeriod(clk.period);
      } catch (_) {}
    }
    if (!period && window.S && window.S.dayPhase) period = _normalizeTravelPeriod(window.S.dayPhase);
  }
  if (!period) period = 'day';

  if (!weather && typeof window !== 'undefined') {
    if (window.CartShared && typeof window.CartShared.getGlobalWorldWeather === 'function') {
      try {
        weather = _normalizeTravelWeather(window.CartShared.getGlobalWorldWeather(opts.provinceKey || biome));
      } catch (_) {}
    }
    if (!weather && window.S && (window.S.worldWeather || window.S.weather)) {
      weather = _normalizeTravelWeather(window.S.worldWeather || window.S.weather);
    }
  }
  if (!weather) weather = 'clear';

  var base = Object.assign({}, TRAVEL_CONFIG[biome] || TRAVEL_CONFIG.forest);
  var pcfg = Object.assign({}, TRAVEL_PARTICLES[biome] || TRAVEL_PARTICLES.forest);

  if (isUnderground) {
    return { cfg: base, pcfg: pcfg, period: period, weather: 'clear', labelText: '' };
  }

  // Adapta luz do periodo do dia (Madrugada -> Noite)
  if (period === 'night' || period === 'late_night') {
    base.bg = period === 'late_night' ? ['#090f1d', '#141e33'] : ['#0f1628', '#1f2b42'];
    base.sky2 = period === 'late_night' ? ['#0d1527', '#1a2740'] : ['#141d34', '#263552'];
    base.stars = weather === 'clear' || weather === 'fog';
    base.celestial = weather === 'storm' ? null : 'moon';
    base.horizonGlow = '130,155,210';
    base.farColor = _blendColor(base.farColor, '#10182b', 0.65);
    base.midColor = _blendColor(base.midColor, '#18243b', 0.60);
    base.ground = _blendColor(base.ground, '#1a202c', 0.58);
    base.tg = true;
    base.ff = base.ff || biome === 'swamp' || biome === 'forest';
  } else if (period === 'dawn') {
    base.bg = ['#2f2642', '#8f5d47'];
    base.sky2 = ['#3e3457', '#ab7152'];
    base.stars = weather === 'clear';
    base.celestial = 'sun';
    base.horizonGlow = '238,162,92';
    base.farColor = _blendColor(base.farColor, '#3f2e3a', 0.42);
    base.midColor = _blendColor(base.midColor, '#4e3c36', 0.35);
    base.ground = _blendColor(base.ground, '#4f4034', 0.25);
  } else if (period === 'dusk') {
    base.bg = ['#271c36', '#824034'];
    base.sky2 = ['#1b162b', '#63332e'];
    base.stars = weather === 'clear';
    base.celestial = 'sun';
    base.horizonGlow = '232,118,74';
    base.farColor = _blendColor(base.farColor, '#362332', 0.48);
    base.midColor = _blendColor(base.midColor, '#452c2b', 0.42);
    base.ground = _blendColor(base.ground, '#3c2b23', 0.35);
    base.tg = true;
  }

  // Adapta clima global sincronizado
  if (weather === 'snow') {
    var nightSnow = period === 'night' || period === 'late_night';
    base.bg = nightSnow ? ['#162030', '#2b3a4f'] : ['#5b6c80', '#8fa1b5'];
    base.sky2 = nightSnow ? ['#1b283b', '#32445c'] : ['#62748a', '#99abbf'];
    base.farColor = _blendColor(base.farColor, nightSnow ? '#263447' : '#5e6f84', 0.72);
    base.midColor = _blendColor(base.midColor, nightSnow ? '#304157' : '#73859c', 0.68);
    base.ground = _blendColor(base.ground, nightSnow ? '#495a6e' : '#adbcd0', 0.72);
    base.horizonGlow = nightSnow ? '145,175,215' : '195,215,235';
    base.cloud = 'heavy';
    base.celestial = nightSnow ? 'moon' : null;
    base.stars = false;
    base.gr = false;
    base.fb = true;
    base.ws = true;
    base.tg = nightSnow || base.tg;
    pcfg = { type: 'snow', n: _travelDetail === 2 ? 42 : 24, color: 'rgba(235,244,255,0.82)' };
  } else if (weather === 'rain') {
    base.bg = [
      _blendColor(base.bg[0], '#253140', 0.62),
      _blendColor(base.bg[1], '#415266', 0.58)
    ];
    base.sky2 = null;
    base.cloud = 'dark';
    base.rn = true;
    base.gr = false;
    base.stars = false;
    base.celestial = null;
    base.ws = true;
  } else if (weather === 'storm') {
    base.bg = ['#131a26', '#263242'];
    base.sky2 = ['#0e141f', '#1f2938'];
    base.cloud = 'dark';
    base.rn = true;
    base.lt = true;
    base.lb = true;
    base.gr = false;
    base.stars = false;
    base.celestial = null;
    base.ws = true;
    base.tg = true;
  } else if (weather === 'fog') {
    base.bg = [
      _blendColor(base.bg[0], '#4e585a', 0.55),
      _blendColor(base.bg[1], '#7f8a88', 0.58)
    ];
    base.farColor = _blendColor(base.farColor, '#6e7978', 0.65);
    base.midColor = _blendColor(base.midColor, '#5d6866', 0.50);
    base.cloud = 'fog';
    base.fb = true;
    base.gr = false;
    base.stars = false;
    base.celestial = null;
  }

  var pLbl = _TRAVEL_PERIOD_LABELS[period] || 'Dia';
  var wLbl = weather === 'fog' ? 'Neblina' : weather === 'clear' ? 'Céu Limpo' : (_TRAVEL_WEATHER_LABELS[weather] || 'Céu Limpo');
  return {
    cfg: base,
    pcfg: pcfg,
    period: period,
    weather: weather,
    labelText: pLbl + ' · ' + wLbl
  };
}

function playTravelAnimation(biome, regionName, onComplete, opts) {
  opts = opts || {};
  if (window._dbg) {
    console.debug('[EXPLORE] playTravelAnimation start', {
      biome: biome,
      region: regionName,
      duration: opts.duration || 4500,
      reducedMotion: !!window.vReducedMotion
    });
  }
  if (window.vReducedMotion) {
    onComplete();
    return;
  }

  var _RESOLVED_BIOMES = {
    misty_marshes: 'swamp', deep_swamp: 'swamp', swamp: 'swamp', valkrest: 'swamp',
    eldritch_mire: 'swamp', eldritch_swamp: 'swamp',
    whispering_woods: 'forest', forest: 'forest', goblin_nest: 'forest', elven_ruins: 'forest',
    elder_woods: 'forest', ancient_forest: 'forest',
    city_gates: 'plains', plains: 'plains', green_fields: 'plains', orc_tribe: 'plains', bandit_fortress: 'plains',
    salty_coast: 'plains', coast: 'plains',
    underground_passage: 'cave', cave: 'cave', troll_cave: 'cave', crystal_depths: 'cave', underground_caverns: 'cave',
    stone_peaks: 'mountain', mountain: 'mountain', dragon_pass: 'mountain', korthag: 'mountain',
    black_peaks: 'mountain', dark_mountain: 'mountain',
    golden_sands: 'desert', desert: 'desert', ashen_badlands: 'desert', badlands: 'desert',
    ancient_cemetery: 'graveyard', graveyard: 'graveyard', ancestral_graveyard: 'graveyard',
    frozen_waste: 'snow', snow: 'snow', glacial_rift: 'snow', frozen_abyss: 'snow',
    burning_crater: 'volcanic', volcanic: 'volcanic'
  };

  var _bKey = String(biome || '').toLowerCase();
  var _rKey = String(regionName || '').toLowerCase();
  var _targetBiome = TRAVEL_CONFIG[_bKey] ? _bKey : (_RESOLVED_BIOMES[_bKey] || null);
  if (!_targetBiome) {
    if (_rKey.indexOf('pântan') >= 0 || _rKey.indexOf('pantan') >= 0 || _rKey.indexOf('brejo') >= 0 || _rKey.indexOf('charco') >= 0 || _rKey.indexOf('swamp') >= 0 || _rKey.indexOf('marsh') >= 0) {
      _targetBiome = 'swamp';
    } else if (_rKey.indexOf('florest') >= 0 || _rKey.indexOf('bosque') >= 0 || _rKey.indexOf('mata') >= 0 || _rKey.indexOf('forest') >= 0 || _rKey.indexOf('woods') >= 0) {
      _targetBiome = 'forest';
    } else if (_rKey.indexOf('cavern') >= 0 || _rKey.indexOf('subterrân') >= 0 || _rKey.indexOf('subterran') >= 0 || _rKey.indexOf('gruta') >= 0 || _rKey.indexOf('cave') >= 0) {
      _targetBiome = 'cave';
    } else if (_rKey.indexOf('montanh') >= 0 || _rKey.indexOf('pico') >= 0 || _rKey.indexOf('mountain') >= 0 || _rKey.indexOf('peaks') >= 0) {
      _targetBiome = 'mountain';
    } else if (_rKey.indexOf('desert') >= 0 || _rKey.indexOf('areia') >= 0 || _rKey.indexOf('sands') >= 0) {
      _targetBiome = 'desert';
    } else if (_rKey.indexOf('cemitéri') >= 0 || _rKey.indexOf('cemiteri') >= 0 || _rKey.indexOf('tumba') >= 0 || _rKey.indexOf('graveyard') >= 0) {
      _targetBiome = 'graveyard';
    } else if (_rKey.indexOf('neve') >= 0 || _rKey.indexOf('gelo') >= 0 || _rKey.indexOf('snow') >= 0) {
      _targetBiome = 'snow';
    } else if (_rKey.indexOf('vulcã') >= 0 || _rKey.indexOf('vulcan') >= 0 || _rKey.indexOf('crater') >= 0 || _rKey.indexOf('lava') >= 0) {
      _targetBiome = 'volcanic';
    } else if (_rKey.indexOf('planíci') >= 0 || _rKey.indexOf('planici') >= 0 || _rKey.indexOf('campo') >= 0 || _rKey.indexOf('plains') >= 0) {
      _targetBiome = 'plains';
    } else {
      _targetBiome = 'forest';
    }
  }
  biome = _targetBiome;

  var overlay = document.getElementById('travel-overlay');
  var canvas = document.getElementById('travel-canvas');
  var skipBtn = document.getElementById('travel-skip-btn');
  if (!canvas || !overlay) {
    console.warn('[EXPLORE] travel-canvas/overlay not found, skipping animation');
    onComplete();
    return;
  }

  if (typeof _activeTravelCancel === 'function') {
    try { _activeTravelCancel(); } catch (_eTc) {}
    _activeTravelCancel = null;
  }
  var ctx = canvas.getContext('2d');
  if (!ctx) { onComplete(); return; }
  var dpr = (_travelDetail === 0) ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
  var w = Math.min(window.innerWidth, 430);
  var h = Math.min(window.innerHeight, 932);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.scale(dpr, dpr);

  var env = _resolveTravelEnvironment(biome, opts);
  var cfg = env.cfg;
  var pcfg = env.pcfg;

  var particles = [];
  var pCount = (_travelDetail === 0) ? Math.ceil(pcfg.n * 0.5) : pcfg.n;
  for (var i = 0; i < pCount; i++) {
    var pt = _createTravelParticle(pcfg, w, h);
    pt.depth = 0.4 + Math.random() * 0.6;
    particles.push(pt);
  }

  var farFeatures = _generateFeatures(cfg.silhouette, w, 14);
  var midFeatures = _generateFeatures(cfg.silhouette, w, 10);
  var nearFeatures = _generateFeatures(cfg.silhouette, w, 7);
  var stars = cfg.stars ? _generateStars(w, h) : [];
  var shootingStars = cfg.stars ? _generateShootingStars(w, h) : [];
  var clouds = cfg.cloud ? _generateClouds(w, h, cfg.cloud) : [];
  var fireflies = cfg.ff ? _generateFireflies(w, h) : [];
  var lightning = cfg.lt ? _generateLightning() : [];
  var fauna = cfg.fa ? _generateFauna(w, h, cfg.fa) : [];
  var vegetation = cfg.gv ? _generateVegetation(w, h, biome) : [];
  var dustMotes = cfg.dm ? _generateDustMotes(w, h) : [];
  var fallingLeaves = cfg.fl ? _generateFallingLeaves(w, h, cfg.fl) : [];
  var fogBands = cfg.fb ? _generateFogBands(w, h) : [];
  var rainDrops = cfg.rn ? _generateRain(w, h, env.weather === 'storm' ? 95 : 58) : [];
  var constellations = (cfg.cn && stars.length > 0) ? _generateConstellations(stars) : [];
  var milestones = cfg.ms ? _generateMilestones(w, h) : [];
  var windStreaks = cfg.ws ? _generateWindStreaks(w, h) : [];
  var wildlife = cfg.wl ? _generateWildlife(w, h, cfg.wl) : [];

  overlay.classList.add('active');
  var _done = false;
  var _lastFrameTs = 0;
  var _minFrameInterval = (_travelDetail === 0) ? 32 : (_travelDetail === 1 ? 22 : 0);
  var startTime = performance.now();
  var DURATION = opts.duration || 4500;

  var _skipTimer = null;
  var _endTimer = null;
  var _cancelTravel = function () {
    if (_done) return;
    _done = true;
    if (_skipTimer) { clearTimeout(_skipTimer); _skipTimer = null; }
    if (_endTimer) { clearTimeout(_endTimer); _endTimer = null; }
    if (_travelRaf) { cancelAnimationFrame(_travelRaf); _travelRaf = 0; }
    if (skipBtn) {
      skipBtn.classList.remove('visible');
      skipBtn.onclick = null;
    }
    overlay.classList.remove('active');
  };
  _activeTravelCancel = _cancelTravel;
  var finish = function () {
    if (_done) return;
    _cancelTravel();
    if (_activeTravelCancel === _cancelTravel) _activeTravelCancel = null;
    if (window._dbg) console.debug('[EXPLORE] travel arrival', { biome: biome, region: regionName });
    onComplete();
  };

  _skipTimer = setTimeout(function () {
    if (!_done && skipBtn) {
      skipBtn.classList.add('visible');
      skipBtn.onclick = finish;
    }
  }, 450);
  _endTimer = setTimeout(finish, DURATION);

  function frame(timestamp) {
    if (_done) return;
    if (_minFrameInterval > 0 && (timestamp - _lastFrameTs) < _minFrameInterval) {
      _travelRaf = requestAnimationFrame(frame);
      return;
    }
    _lastFrameTs = timestamp;

    var elapsed = Math.max(0, timestamp - startTime);
    var progress = Math.min(1, elapsed / DURATION);
    var zoom = 1.0 + progress * 0.03;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);
    ctx.clearRect(-12, -12, w + 24, h + 24);

    // 1. Sky gradient
    var grad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    if (cfg.sky2) {
      var skyT = progress * 0.4;
      grad.addColorStop(0, _blendColor(cfg.bg[0], cfg.sky2[0], skyT));
      grad.addColorStop(0.55, _blendColor(cfg.bg[1], cfg.sky2[1], skyT));
    } else {
      grad.addColorStop(0, cfg.bg[0]);
      grad.addColorStop(0.55, cfg.bg[1]);
    }
    grad.addColorStop(1, cfg.ground);
    ctx.fillStyle = grad;
    ctx.fillRect(-10, -10, w + 20, h + 20);

    // 2. Sky bodies, stars, god rays, clouds
    if (stars.length > 0) {
      _drawStars(ctx, stars, elapsed);
      if (constellations.length > 0) _drawConstellations(ctx, constellations, stars, elapsed);
      _drawShootingStars(ctx, shootingStars, elapsed);
    }
    if (cfg.celestial) _drawCelestial(ctx, w, h, elapsed, cfg.celestial, env.period);
    if (cfg.gr) _drawGodRays(ctx, w, h, elapsed, cfg.celestial);
    if (cfg.au) _drawAurora(ctx, w, h, elapsed);
    if (clouds.length > 0) _drawClouds(ctx, clouds, w, elapsed, env.period);
    if (cfg.cs && clouds.length > 0 && cfg.celestial === 'sun') _drawCloudShadows(ctx, clouds, w, h, elapsed);

    // 3. Layered parallax horizon ridges (com preenchimento continuo ate o solo — ZERO fendas vazias)
    var farOffset = elapsed * 0.012;
    _drawTerrainLayer(ctx, farFeatures, w, h, 0.44, cfg.farColor, cfg.midColor, farOffset, cfg.silhouette);
    if (cfg.sc) _drawSnowCaps(ctx, farFeatures, w, h, 0.44, farOffset, cfg.silhouette, 0.45);
    if (cfg.rl) _drawTerrainRimLight(ctx, farFeatures, w, h, 0.44, farOffset, cfg.silhouette, cfg.celestial || 'moon', 0.28);
    if (cfg.ds || env.weather === 'fog' || env.weather === 'snow') {
      _drawAtmosphericHaze(ctx, w, h, 0.44, cfg.bg[1], env.weather === 'fog' ? 0.32 : 0.20);
    }
    if (fogBands.length > 0) _drawFogBands(ctx, fogBands, w, h, elapsed, 0);

    _drawHorizonGlow(ctx, w, h, elapsed, cfg.horizonGlow);

    var midOffset = elapsed * 0.032;
    var nearColor = _blendColor(cfg.midColor, cfg.ground, 0.46);
    _drawTerrainLayer(ctx, midFeatures, w, h, 0.57, cfg.midColor, nearColor, midOffset, cfg.silhouette, cfg.sway ? elapsed : 0);
    if (cfg.sc) _drawSnowCaps(ctx, midFeatures, w, h, 0.57, midOffset, cfg.silhouette, 0.68);
    if (cfg.rl) _drawTerrainRimLight(ctx, midFeatures, w, h, 0.57, midOffset, cfg.silhouette, cfg.celestial || 'moon', 0.45);
    if (cfg.ds || env.weather === 'fog') _drawAtmosphericHaze(ctx, w, h, 0.57, cfg.bg[1], env.weather === 'fog' ? 0.22 : 0.12);
    if (fogBands.length > 0) _drawFogBands(ctx, fogBands, w, h, elapsed, 1);

    var nearOffset = elapsed * 0.064;
    _drawTerrainLayer(ctx, nearFeatures, w, h, 0.67, nearColor, cfg.ground, nearOffset, cfg.silhouette, cfg.sway ? elapsed : 0);
    if (cfg.sc) _drawSnowCaps(ctx, nearFeatures, w, h, 0.67, nearOffset, cfg.silhouette, 0.92);
    if (cfg.rl) _drawTerrainRimLight(ctx, nearFeatures, w, h, 0.67, nearOffset, cfg.silhouette, cfg.celestial || 'moon', 0.65);

    // 4. Ground plane, road & ambient tracks
    var groundY = h * 0.72;
    var gGrad = ctx.createLinearGradient(0, groundY, 0, h);
    gGrad.addColorStop(0, cfg.ground);
    gGrad.addColorStop(1, _blendColor(cfg.ground, '#0b0907', 0.45));
    ctx.fillStyle = gGrad;
    ctx.fillRect(-10, groundY, w + 20, h - groundY + 10);

    if (cfg.tn) _drawTerrainNoise(ctx, w, h, groundY, elapsed, cfg.ground);
    _drawGroundDetails(ctx, biome, w, h, groundY, elapsed, env.weather);
    if (vegetation.length > 0) _drawVegetation(ctx, vegetation, w, groundY, elapsed, env.weather);
    _drawRoadPath(ctx, w, h, groundY, elapsed, biome, env.weather);
    if (cfg.rt) _drawRoadTracks(ctx, w, groundY, elapsed, cfg.rt);
    if (milestones.length > 0) _drawMilestones(ctx, milestones, w, groundY, elapsed);
    if (cfg.wr) _drawWaterReflections(ctx, w, h, groundY, elapsed);
    if (cfg.cr && cfg.celestial) _drawCelestialReflection(ctx, w, groundY, elapsed, cfg.celestial);

    // 5. Traveler silhouette + warm lantern glow when dark/storm/snow
    _drawTraveler(ctx, w, h, groundY, elapsed, cfg.celestial || 'moon');
    if (wildlife.length > 0) _drawWildlife(ctx, wildlife, w, groundY, elapsed);
    if (cfg.tg) _drawTorchGlow(ctx, w, groundY, elapsed);

    if (cfg.sh) _drawHeatShimmer(ctx, w, groundY, elapsed);
    if (cfg.lv) _drawLavaGlow(ctx, w, groundY, elapsed);

    // 6. Weather & atmospheric foreground particles
    _updateTravelParticles(ctx, particles, pcfg, w, h, elapsed);
    if (rainDrops.length > 0) _drawRain(ctx, rainDrops, w, h, elapsed);
    if (dustMotes.length > 0 && env.weather === 'clear') _drawDustMotes(ctx, dustMotes, w, h, elapsed);
    if (fireflies.length > 0) _drawFireflies(ctx, fireflies, elapsed);
    if (fauna.length > 0 && env.weather === 'clear') _drawFauna(ctx, fauna, w, elapsed);
    if (fallingLeaves.length > 0 && env.weather !== 'snow') _drawFallingLeaves(ctx, fallingLeaves, w, h, elapsed);
    if (lightning.length > 0) {
      _drawLightning(ctx, lightning, w, h, elapsed);
      if (cfg.lb) _drawLightningBolts(ctx, lightning, w, h, elapsed);
    }
    if (windStreaks.length > 0) _drawWindStreaks(ctx, windStreaks, w, h, elapsed, env.weather === 'snow');
    if (cfg.cp) _drawCompassRose(ctx, w, h, elapsed, progress);
    if (cfg.ap) _drawAmbientPulse(ctx, w, h, elapsed, cfg.ap);

    var textAlpha = Math.min(1, elapsed / 400);
    var textDrift = progress * 14;
    _drawTravelText(ctx, regionName, env.labelText, w, h, textAlpha, textDrift);
    var barProgress = Math.min(1, progress / 0.88);
    _drawProgressBar(ctx, w, h, barProgress);
    _drawVignette(ctx, w, h);
    ctx.restore();

    if (progress < 0.09) {
      var fadeIn = 1 - (progress / 0.09);
      ctx.fillStyle = 'rgba(18, 15, 12, ' + fadeIn + ')';
      ctx.fillRect(0, 0, w, h);
    }
    if (progress > 0.89) {
      var fadeOut = (progress - 0.89) / 0.11;
      ctx.fillStyle = 'rgba(18, 15, 12, ' + fadeOut + ')';
      ctx.fillRect(0, 0, w, h);
    }
    _travelRaf = requestAnimationFrame(frame);
  }
  _travelRaf = requestAnimationFrame(frame);
}

function _generateStars(w, h) {
  var stars = [];
  var skyH = h * 0.44;
  var count = 42 + Math.floor(Math.random() * 18);
  for (var i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * w,
      y: Math.random() * skyH,
      size: 0.5 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 2.0,
      brightness: 0.4 + Math.random() * 0.6
    });
  }
  return stars;
}

function _drawStars(ctx, stars, elapsed) {
  for (var i = 0; i < stars.length; i++) {
    var s = stars[i];
    var twinkle = s.brightness * (0.5 + 0.5 * Math.sin(elapsed * 0.001 * s.speed + s.phase));
    if (twinkle < 0.1) continue;
    ctx.fillStyle = 'rgba(255,255,240,' + twinkle + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function _drawHorizonGlow(ctx, w, h, elapsed, glowRGB) {
  if (_travelDetail < 1 || !glowRGB) return;
  var cy = h * 0.50;
  var pulse = 0.07 + Math.sin(elapsed * 0.0015) * 0.025;
  var grad = ctx.createRadialGradient(w * 0.5, cy, 0, w * 0.5, cy, w * 0.65);
  grad.addColorStop(0, 'rgba(' + glowRGB + ',' + pulse + ')');
  grad.addColorStop(0.55, 'rgba(' + glowRGB + ',' + (pulse * 0.35) + ')');
  grad.addColorStop(1, 'rgba(' + glowRGB + ',0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, cy - h * 0.2, w, h * 0.4);
}

function _generateFeatures(type, canvasW, count) {
  var features = [];
  var spacing = (canvasW * 2) / count;
  for (var i = 0; i < count; i++) {
    features.push({
      x: i * spacing + (Math.random() - 0.5) * spacing * 0.4,
      height: 0.42 + Math.random() * 0.55,
      width: 0.75 + Math.random() * 0.55,
      variant: Math.floor(Math.random() * 3)
    });
  }
  return features;
}

function _drawTerrainLayer(ctx, features, w, h, yRatio, color, groundBlendColor, offset, silhouetteType, swayTime) {
  var baseY = h * yRatio;
  var span = w * 2;
  ctx.save();

  // Preenchimento continuo abaixo do horizonte: elimina qualquer recorte flutuante
  var layerGrad = ctx.createLinearGradient(0, baseY - 2, 0, h * 0.74);
  layerGrad.addColorStop(0, color);
  layerGrad.addColorStop(1, groundBlendColor || color);
  ctx.fillStyle = layerGrad;
  ctx.fillRect(-14, baseY - 1, w + 28, Math.max(4, h * 0.75 - baseY + 6));

  // Ordena feicoes por X visivel antes de tracar contornos individuais fechados na base
  var visible = [];
  for (var i = 0; i < features.length; i++) {
    var f = features[i];
    var x = ((f.x - offset) % span + span) % span - w * 0.35;
    if (x < -w * 0.55 || x > w * 1.55) continue;
    visible.push({ x: x, f: f });
  }
  visible.sort(function (a, b) { return a.x - b.x; });

  ctx.fillStyle = color;
  for (var j = 0; j < visible.length; j++) {
    var item = visible[j];
    var fx = item.x;
    var ff = item.f;
    var fh = ff.height * h * 0.16;
    var fw = ff.width * 42;
    if (swayTime && (silhouetteType === 'conifers' || silhouetteType === 'deadTrees')) {
      var lean = Math.sin(swayTime * 0.0015 + ff.x * 0.01) * 3 * ff.height;
      ctx.save();
      ctx.translate(fx, baseY);
      ctx.transform(1, 0, lean / (fh || 1), 1, 0, 0);
      ctx.beginPath();
      ctx.moveTo(-fw, 2);
      _drawSilhouette(ctx, silhouetteType, 0, 0, fh, fw, ff.variant);
      ctx.lineTo(fw, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(fx - fw, baseY + 2);
      _drawSilhouette(ctx, silhouetteType, fx, baseY, fh, fw, ff.variant);
      ctx.lineTo(fx + fw, baseY + 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function _drawSilhouette(ctx, type, x, baseY, fh, fw, variant) {
  switch (type) {
    case 'conifers':
      ctx.lineTo(x - fw * 0.5, baseY);
      ctx.lineTo(x - fw * 0.4, baseY - fh * 0.3);
      ctx.lineTo(x - fw * 0.5, baseY - fh * 0.28);
      ctx.lineTo(x - fw * 0.3, baseY - fh * 0.6);
      ctx.lineTo(x - fw * 0.4, baseY - fh * 0.58);
      ctx.lineTo(x, baseY - fh);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.58);
      ctx.lineTo(x + fw * 0.3, baseY - fh * 0.6);
      ctx.lineTo(x + fw * 0.5, baseY - fh * 0.28);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.3);
      ctx.lineTo(x + fw * 0.5, baseY);
      break;
    case 'deadTrees':
      ctx.lineTo(x - fw * 0.1, baseY);
      ctx.lineTo(x - fw * 0.08, baseY - fh * 0.5);
      ctx.lineTo(x - fw * 0.5, baseY - fh * 0.8);
      ctx.lineTo(x - fw * 0.35, baseY - fh * 0.65);
      ctx.lineTo(x - fw * 0.15, baseY - fh * 0.7);
      ctx.lineTo(x - fw * 0.3, baseY - fh * 0.95);
      ctx.lineTo(x - fw * 0.1, baseY - fh * 0.75);
      ctx.lineTo(x, baseY - fh);
      ctx.lineTo(x + fw * 0.1, baseY - fh * 0.75);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.9);
      ctx.lineTo(x + fw * 0.2, baseY - fh * 0.65);
      ctx.lineTo(x + fw * 0.45, baseY - fh * 0.7);
      ctx.lineTo(x + fw * 0.08, baseY - fh * 0.5);
      ctx.lineTo(x + fw * 0.1, baseY);
      break;
    case 'rocks':
      if (variant === 0) {
        ctx.lineTo(x - fw * 0.6, baseY);
        ctx.lineTo(x - fw * 0.5, baseY - fh * 0.3);
        ctx.lineTo(x - fw * 0.3, baseY - fh * 0.7);
        ctx.lineTo(x - fw * 0.1, baseY - fh);
        ctx.lineTo(x + fw * 0.15, baseY - fh * 0.6);
        ctx.lineTo(x + fw * 0.3, baseY - fh * 0.8);
        ctx.lineTo(x + fw * 0.5, baseY - fh * 0.35);
        ctx.lineTo(x + fw * 0.6, baseY);
      } else if (variant === 1) {
        ctx.lineTo(x - fw * 0.5, baseY);
        ctx.lineTo(x - fw * 0.45, baseY - fh * 0.5);
        ctx.lineTo(x - fw * 0.2, baseY - fh * 0.4);
        ctx.lineTo(x - fw * 0.1, baseY - fh * 0.9);
        ctx.lineTo(x + fw * 0.1, baseY - fh);
        ctx.lineTo(x + fw * 0.25, baseY - fh * 0.5);
        ctx.lineTo(x + fw * 0.4, baseY - fh * 0.6);
        ctx.lineTo(x + fw * 0.5, baseY);
      } else {
        ctx.lineTo(x - fw * 0.4, baseY);
        ctx.lineTo(x - fw * 0.35, baseY - fh * 0.6);
        ctx.lineTo(x - fw * 0.05, baseY - fh * 0.85);
        ctx.lineTo(x + fw * 0.2, baseY - fh);
        ctx.lineTo(x + fw * 0.35, baseY - fh * 0.55);
        ctx.lineTo(x + fw * 0.4, baseY);
      }
      break;
    case 'dunes':
      ctx.lineTo(x - fw * 0.9, baseY);
      ctx.quadraticCurveTo(x - fw * 0.45, baseY - fh * 0.72, x, baseY - fh * 0.52);
      ctx.quadraticCurveTo(x + fw * 0.35, baseY - fh * 0.38, x + fw * 0.6, baseY - fh * 0.62);
      ctx.quadraticCurveTo(x + fw * 0.8, baseY - fh * 0.35, x + fw * 0.95, baseY);
      break;
    case 'peaks':
      ctx.lineTo(x - fw * 0.7, baseY);
      ctx.lineTo(x - fw * 0.5, baseY - fh * 0.4);
      ctx.lineTo(x - fw * 0.35, baseY - fh * 0.35);
      ctx.lineTo(x - fw * 0.2, baseY - fh * 0.85);
      ctx.lineTo(x - fw * 0.05, baseY - fh * 0.7);
      ctx.lineTo(x + fw * 0.1, baseY - fh);
      ctx.lineTo(x + fw * 0.25, baseY - fh * 0.6);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.75);
      ctx.lineTo(x + fw * 0.55, baseY - fh * 0.3);
      ctx.lineTo(x + fw * 0.7, baseY);
      break;
    case 'tombstones':
      if (variant === 0) {
        ctx.lineTo(x - fw * 0.2, baseY);
        ctx.lineTo(x - fw * 0.2, baseY - fh * 0.7);
        ctx.arc(x, baseY - fh * 0.7, fw * 0.2, Math.PI, 0);
        ctx.lineTo(x + fw * 0.2, baseY);
      } else if (variant === 1) {
        ctx.lineTo(x - fw * 0.06, baseY);
        ctx.lineTo(x - fw * 0.06, baseY - fh * 0.55);
        ctx.lineTo(x - fw * 0.25, baseY - fh * 0.55);
        ctx.lineTo(x - fw * 0.25, baseY - fh * 0.7);
        ctx.lineTo(x - fw * 0.06, baseY - fh * 0.7);
        ctx.lineTo(x - fw * 0.06, baseY - fh);
        ctx.lineTo(x + fw * 0.06, baseY - fh);
        ctx.lineTo(x + fw * 0.06, baseY - fh * 0.7);
        ctx.lineTo(x + fw * 0.25, baseY - fh * 0.7);
        ctx.lineTo(x + fw * 0.25, baseY - fh * 0.55);
        ctx.lineTo(x + fw * 0.06, baseY - fh * 0.55);
        ctx.lineTo(x + fw * 0.06, baseY);
      } else {
        ctx.lineTo(x - fw * 0.15, baseY);
        ctx.lineTo(x - fw * 0.15, baseY - fh * 0.75);
        ctx.lineTo(x, baseY - fh);
        ctx.lineTo(x + fw * 0.15, baseY - fh * 0.75);
        ctx.lineTo(x + fw * 0.15, baseY);
      }
      break;
    case 'hills':
      ctx.lineTo(x - fw * 0.98, baseY);
      ctx.quadraticCurveTo(x - fw * 0.45, baseY - fh * 0.58, x, baseY - fh * 0.46);
      ctx.quadraticCurveTo(x + fw * 0.45, baseY - fh * 0.34, x + fw * 0.98, baseY);
      break;
    default:
      ctx.lineTo(x - fw, baseY);
      ctx.lineTo(x - fw * 0.6, baseY - fh * 0.4);
      ctx.lineTo(x - fw * 0.2, baseY - fh);
      ctx.lineTo(x + fw * 0.1, baseY - fh * 0.85);
      ctx.lineTo(x + fw * 0.5, baseY - fh * 0.3);
      ctx.lineTo(x + fw, baseY);
      break;
  }
}

function _drawTerrainRimLight(ctx, features, w, h, yRatio, offset, silhouetteType, celestialType, intensity) {
  var baseY = h * yRatio;
  var isSun = celestialType === 'sun';
  var rimColor = isSun ? '255,220,145' : '180,200,235';
  var alpha = (isSun ? 0.16 : 0.10) * intensity;
  var span = w * 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(' + rimColor + ',' + alpha + ')';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (var i = 0; i < features.length; i++) {
    var f = features[i];
    var x = ((f.x - offset) % span + span) % span - w * 0.35;
    if (x < -w * 0.55 || x > w * 1.55) continue;
    var fh = f.height * h * 0.16;
    var fw = f.width * 42;
    if (silhouetteType === 'conifers') {
      ctx.moveTo(x, baseY - fh);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.58);
      ctx.lineTo(x + fw * 0.5, baseY);
    } else if (silhouetteType === 'peaks') {
      ctx.moveTo(x + fw * 0.1, baseY - fh);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.75);
      ctx.lineTo(x + fw * 0.7, baseY);
    } else if (silhouetteType === 'deadTrees') {
      ctx.moveTo(x, baseY - fh);
      ctx.lineTo(x + fw * 0.4, baseY - fh * 0.9);
    } else if (silhouetteType === 'hills') {
      // Segue o contorno exato da curva da colina sem linhas soltas no ceu
      ctx.moveTo(x - fw * 0.98, baseY);
      ctx.quadraticCurveTo(x - fw * 0.45, baseY - fh * 0.58, x, baseY - fh * 0.46);
      ctx.quadraticCurveTo(x + fw * 0.45, baseY - fh * 0.34, x + fw * 0.98, baseY);
    } else if (silhouetteType === 'dunes') {
      ctx.moveTo(x - fw * 0.9, baseY);
      ctx.quadraticCurveTo(x - fw * 0.45, baseY - fh * 0.72, x, baseY - fh * 0.52);
      ctx.quadraticCurveTo(x + fw * 0.35, baseY - fh * 0.38, x + fw * 0.6, baseY - fh * 0.62);
    } else if (silhouetteType === 'rocks') {
      ctx.moveTo(x - fw * 0.1, baseY - fh);
      ctx.lineTo(x + fw * 0.3, baseY - fh * 0.8);
      ctx.lineTo(x + fw * 0.5, baseY - fh * 0.35);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function _drawGroundDetails(ctx, biome, w, h, groundY, elapsed, weather) {
  var scrollX = elapsed * 0.08;
  var baseBiome = biome.indexOf('dungeon_') === 0 ? biome.slice(8) : biome;
  var span = w + 60;
  if (weather === 'snow') {
    ctx.fillStyle = 'rgba(220,232,245,0.22)';
    for (var si = 0; si < 7; si++) {
      var sx = ((si * 82 + 24 - scrollX * 0.7) % span + span) % span - 30;
      ctx.beginPath();
      ctx.ellipse(sx, groundY + 14 + (si % 3) * 14, 34, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (baseBiome === 'swamp') {
    ctx.fillStyle = 'rgba(40,60,50,0.3)';
    for (var i = 0; i < 6; i++) {
      var px = ((i * 80 + 20 - scrollX) % span + span) % span - 30;
      ctx.beginPath();
      ctx.ellipse(px, groundY + 20 + i * 8, 25, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (baseBiome === 'desert') {
    ctx.strokeStyle = 'rgba(200,180,120,0.18)';
    ctx.lineWidth = 0.8;
    for (var di = 0; di < 10; di++) {
      var rx = ((di * 50 - scrollX * 0.7) % span + span) % span - 30;
      ctx.beginPath();
      ctx.moveTo(rx, groundY + 10);
      ctx.quadraticCurveTo(rx + 15, groundY + 6, rx + 30, groundY + 10);
      ctx.stroke();
    }
  } else if (baseBiome === 'snow') {
    ctx.fillStyle = 'rgba(200,210,230,0.15)';
    for (var sbi = 0; sbi < 5; sbi++) {
      var sbx = ((sbi * 90 + 30 - scrollX * 0.5) % (w + 80) + (w + 80)) % (w + 80) - 40;
      ctx.beginPath();
      ctx.ellipse(sbx, groundY + 15, 35, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (baseBiome === 'volcanic') {
    ctx.strokeStyle = 'rgba(255,80,0,0.3)';
    ctx.lineWidth = 2;
    for (var vi = 0; vi < 4; vi++) {
      var lx = ((vi * 110 - scrollX * 0.6) % (w + 100) + (w + 100)) % (w + 100) - 50;
      ctx.beginPath();
      ctx.moveTo(lx, groundY + 8);
      ctx.lineTo(lx + 15, groundY + 18);
      ctx.lineTo(lx + 30, groundY + 12);
      ctx.stroke();
    }
  } else if (baseBiome === 'cave') {
    ctx.fillStyle = 'rgba(80,80,100,0.2)';
    for (var ci = 0; ci < 6; ci++) {
      var crx = ((ci * 70 + 15 - scrollX * 0.4) % span + span) % span - 30;
      ctx.beginPath();
      ctx.moveTo(crx, groundY + 5);
      ctx.lineTo(crx + 5, groundY + 2);
      ctx.lineTo(crx + 10, groundY + 4);
      ctx.lineTo(crx + 8, groundY + 8);
      ctx.lineTo(crx + 2, groundY + 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (baseBiome === 'graveyard') {
    ctx.strokeStyle = 'rgba(100,100,80,0.2)';
    ctx.lineWidth = 1;
    for (var gi = 0; gi < 6; gi++) {
      var gx = ((gi * 65 + 10 - scrollX * 0.5) % (w + 50) + (w + 50)) % (w + 50) - 25;
      ctx.beginPath();
      ctx.moveTo(gx, groundY + 3);
      ctx.lineTo(gx - 2, groundY - 5);
      ctx.moveTo(gx + 4, groundY + 3);
      ctx.lineTo(gx + 6, groundY - 4);
      ctx.stroke();
    }
  } else if (baseBiome === 'mountain') {
    ctx.fillStyle = 'rgba(120,110,100,0.2)';
    for (var mi = 0; mi < 8; mi++) {
      var mx = ((mi * 50 + 8 - scrollX * 0.6) % (w + 40) + (w + 40)) % (w + 40) - 20;
      ctx.beginPath();
      ctx.arc(mx, groundY + 6 + (mi % 3) * 4, 2 + (mi % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function _createTravelParticle(cfg, w, h) {
  return {
    x: Math.random() * w * 1.2 - w * 0.1,
    y: Math.random() * h,
    size: 2 + Math.random() * 3,
    speed: 10 + Math.random() * 20,
    phase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI * 2,
    type: cfg.type,
    color: cfg.color,
    depth: 0.4 + Math.random() * 0.6
  };
}

function _updateTravelParticles(ctx, particles, cfg, w, h, elapsed) {
  var dt = 0.016;
  for (var i = 0; i < particles.length; i++) {
    var p = particles[i];
    var depthFactor = p.depth;
    var depthAlpha = 0.3 + depthFactor * 0.7;
    var depthSize = 0.5 + depthFactor * 0.5;
    switch (p.type) {
      case 'leaf':
        p.x -= p.speed * dt * 2 * depthFactor;
        p.y += p.speed * dt * depthFactor;
        p.rotation += dt * 2;
        if (p.y > h || p.x < -20) {
          p.x = w + 20;
          p.y = Math.random() * h * 0.6;
        }
        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * depthSize, p.size * 0.4 * depthSize, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'snow':
        p.x += (Math.sin(elapsed * 0.002 + p.phase) * 0.7 - 0.65) * depthFactor;
        p.y += (p.speed * 1.45) * dt * depthFactor;
        if (p.y > h) { p.y = -5; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 8;
        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.62 * depthSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'ember':
        p.x += (Math.random() - 0.5) * 2 * depthFactor;
        p.y -= p.speed * dt * 0.8 * depthFactor;
        if (p.y < 0) {
          p.y = h * 0.8 + Math.random() * h * 0.2;
          p.x = Math.random() * w;
        }
        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.5 * depthSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'wisp':
        p.x -= p.speed * dt * 1.5 * depthFactor;
        p.y += Math.sin(elapsed * 0.001 + p.phase) * 0.3;
        if (p.x < -30) {
          p.x = w + 30;
          p.y = h * 0.5 + Math.random() * h * 0.3;
        }
        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 3 * depthSize, p.size * depthSize, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      default:
        p.x -= p.speed * dt * 0.3 * depthFactor;
        if (p.x < -60) {
          p.x = w + 60;
          p.y = Math.random() * h;
        }
        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 8 * depthSize, p.size * 4 * depthSize, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
    }
  }
}

function _drawTravelText(ctx, regionName, envLabel, w, h, alpha, drift) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, -drift);
  ctx.font = "700 22px 'Cinzel', 'Marcellus', serif";
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5bd6c';
  ctx.shadowColor = 'rgba(0,0,0,0.92)';
  ctx.shadowBlur = 12;
  ctx.fillText(regionName, w / 2, h * 0.21);
  ctx.shadowBlur = 0;

  var dw = Math.min(200, ctx.measureText(regionName).width + 44);
  var dy = h * 0.242;
  ctx.strokeStyle = 'rgba(196,149,58,0.48)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2 - dw / 2, dy);
  ctx.lineTo(w / 2 - 8, dy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 + 8, dy);
  ctx.lineTo(w / 2 + dw / 2, dy);
  ctx.stroke();
  ctx.fillStyle = 'rgba(218,176,94,0.68)';
  ctx.beginPath();
  ctx.moveTo(w / 2, dy - 3);
  ctx.lineTo(w / 2 + 4, dy);
  ctx.lineTo(w / 2, dy + 3);
  ctx.lineTo(w / 2 - 4, dy);
  ctx.closePath();
  ctx.fill();

  var subLine = envLabel ? ('Viajando · ' + envLabel) : 'Viajando...';
  ctx.font = "italic 13px 'Marcellus', 'Cinzel', serif";
  ctx.fillStyle = 'rgba(228,218,196,0.78)';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 5;
  ctx.fillText(subLine, w / 2, h * 0.285);
  ctx.restore();
}

function _drawCelestial(ctx, w, h, elapsed, type, period) {
  ctx.save();
  var drift = elapsed * 0.003;
  var isLowSun = period === 'dawn' || period === 'dusk';
  var sunY = isLowSun ? h * 0.32 : h * 0.12;
  if (_travelDetail < 1) {
    if (type === 'moon') {
      var mx = w * 0.78 + drift, my = h * 0.11;
      ctx.fillStyle = 'rgba(220,225,240,0.9)';
      ctx.beginPath();
      ctx.arc(mx, my, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15,20,36,0.92)';
      ctx.beginPath();
      ctx.arc(mx + 7, my - 3, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'sun') {
      var sx = w * 0.8 + drift;
      ctx.fillStyle = isLowSun ? 'rgba(255,180,105,0.85)' : 'rgba(255,230,150,0.85)';
      ctx.beginPath();
      ctx.arc(sx, sunY, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (type === 'moon') {
    var mx2 = w * 0.78 + drift, my2 = h * 0.11, mr = 17;
    var mg = ctx.createRadialGradient(mx2, my2, mr * 0.5, mx2, my2, mr * 4.2);
    mg.addColorStop(0, 'rgba(200,215,240,0.16)');
    mg.addColorStop(0.5, 'rgba(170,190,225,0.05)');
    mg.addColorStop(1, 'rgba(170,190,225,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx2 - mr * 4.2, my2 - mr * 4.2, mr * 8.4, mr * 8.4);
    ctx.fillStyle = 'rgba(228,234,248,0.92)';
    ctx.beginPath();
    ctx.arc(mx2, my2, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = period === 'late_night' ? 'rgba(11,16,32,0.95)' : 'rgba(16,22,40,0.92)';
    ctx.beginPath();
    ctx.arc(mx2 + mr * 0.44, my2 - mr * 0.14, mr * 0.84, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'sun') {
    var sx2 = w * 0.8 + drift, sr = isLowSun ? 18 : 15;
    var sg = ctx.createRadialGradient(sx2, sunY, sr * 0.3, sx2, sunY, sr * 5);
    sg.addColorStop(0, isLowSun ? 'rgba(255,175,90,0.28)' : 'rgba(255,225,135,0.20)');
    sg.addColorStop(0.35, isLowSun ? 'rgba(245,140,70,0.12)' : 'rgba(255,200,90,0.08)');
    sg.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx2 - sr * 5, sunY - sr * 5, sr * 10, sr * 10);
    ctx.fillStyle = isLowSun ? 'rgba(255,195,120,0.88)' : 'rgba(255,232,158,0.86)';
    ctx.beginPath();
    ctx.arc(sx2, sunY, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,215,0.52)';
    ctx.beginPath();
    ctx.arc(sx2, sunY, sr * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _generateShootingStars(w, h) {
  var count = 1 + Math.floor(Math.random() * 2);
  var stars = [];
  for (var i = 0; i < count; i++) {
    stars.push({
      startX: w * 0.2 + Math.random() * w * 0.6,
      startY: Math.random() * h * 0.25,
      angle: 0.4 + Math.random() * 0.4,
      speed: 280 + Math.random() * 120,
      length: 40 + Math.random() * 30,
      triggerTime: 800 + Math.random() * 2200,
      duration: 350 + Math.random() * 200
    });
  }
  return stars;
}

function _drawShootingStars(ctx, shootingStars, elapsed) {
  if (_travelDetail < 1) return;
  for (var i = 0; i < shootingStars.length; i++) {
    var s = shootingStars[i];
    var t = elapsed - s.triggerTime;
    if (t < 0 || t > s.duration) continue;
    var progress = t / s.duration;
    var alpha = progress < 0.3 ? progress / 0.3 : 1 - ((progress - 0.3) / 0.7);
    var dist = progress * s.speed;
    var headX = s.startX + Math.cos(s.angle) * dist;
    var headY = s.startY + Math.sin(s.angle) * dist;
    var tailX = headX - Math.cos(s.angle) * s.length;
    var tailY = headY - Math.sin(s.angle) * s.length;
    var grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
    grad.addColorStop(0, 'rgba(255,255,240,0)');
    grad.addColorStop(0.7, 'rgba(255,255,240,' + (alpha * 0.4) + ')');
    grad.addColorStop(1, 'rgba(255,255,255,' + (alpha * 0.9) + ')');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(headX, headY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,' + (alpha * 0.8) + ')';
    ctx.beginPath();
    ctx.arc(headX, headY, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function _generateClouds(w, h, type) {
  var clouds = [];
  var count = 3, yRange = [0.05, 0.2], alphaBase = 0.06, sizeBase = 64;
  switch (type) {
    case 'heavy': count = 6; yRange = [0.03, 0.24]; alphaBase = 0.14; sizeBase = 92; break;
    case 'dark': count = 5; yRange = [0.04, 0.22]; alphaBase = 0.15; sizeBase = 84; break;
    case 'fog': count = 5; yRange = [0.18, 0.42]; alphaBase = 0.08; sizeBase = 104; break;
    case 'smoke': count = 4; yRange = [0.10, 0.35]; alphaBase = 0.11; sizeBase = 74; break;
    default: count = 4; yRange = [0.05, 0.22]; alphaBase = 0.07; sizeBase = 72; break;
  }
  for (var i = 0; i < count; i++) {
    clouds.push({
      x: Math.random() * w * 1.5 - w * 0.25,
      y: h * (yRange[0] + Math.random() * (yRange[1] - yRange[0])),
      w: sizeBase + Math.random() * sizeBase * 0.7,
      h: 7 + Math.random() * 10,
      alpha: alphaBase + Math.random() * alphaBase * 0.4,
      depth: 0.35 + Math.random() * 0.65,
      type: type
    });
  }
  return clouds;
}

function _drawClouds(ctx, clouds, canvasW, elapsed, period) {
  ctx.save();
  var isNight = period === 'night' || period === 'late_night';
  for (var i = 0; i < clouds.length; i++) {
    var c = clouds[i];
    var speed = 0.008 * c.depth;
    var span = canvasW + c.w * 2;
    var cx = ((c.x - elapsed * speed) % span + span) % span - c.w;
    var rgb = c.type === 'smoke' ? '80,40,20'
      : c.type === 'dark' ? (isNight ? '18,22,34' : '40,46,58')
      : c.type === 'fog' ? '155,165,160'
      : (isNight ? '95,112,145' : '225,228,235');
    var grad = ctx.createRadialGradient(cx, c.y, 2, cx, c.y, c.w * 0.58);
    grad.addColorStop(0, 'rgba(' + rgb + ',' + c.alpha + ')');
    grad.addColorStop(0.6, 'rgba(' + rgb + ',' + (c.alpha * 0.45) + ')');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.w * 0.58, c.h * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _drawVignette(ctx, w, h) {
  if (_travelDetail < 1) return;
  var cx = w / 2, cy = h / 2;
  var outerR = Math.sqrt(cx * cx + cy * cy);
  var grad = ctx.createRadialGradient(cx, cy, outerR * 0.46, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function _generateFireflies(w, h) {
  var flies = [];
  var groundY = h * 0.72;
  for (var i = 0; i < 12; i++) {
    var bx = Math.random() * w;
    var by = groundY - 30 - Math.random() * 190;
    flies.push({ x: bx, y: by, baseX: bx, baseY: by, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random(), size: 1.5 + Math.random() * 1.5, glowPhase: Math.random() * Math.PI * 2 });
  }
  return flies;
}

function _drawFireflies(ctx, flies, elapsed) {
  if (_travelDetail < 1) return;
  for (var i = 0; i < flies.length; i++) {
    var f = flies[i];
    f.x = f.baseX + Math.sin(elapsed * 0.0008 * f.speed + f.phase) * 40;
    f.y = f.baseY + Math.cos(elapsed * 0.0006 * f.speed + f.phase * 1.5) * 25;
    var glow = Math.max(0, Math.sin(elapsed * 0.003 * f.speed + f.glowPhase));
    if (glow < 0.15) continue;
    var alpha = glow * 0.8;
    var grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size * 6);
    grad.addColorStop(0, 'rgba(180,200,60,' + (alpha * 0.4) + ')');
    grad.addColorStop(0.5, 'rgba(150,180,40,' + (alpha * 0.15) + ')');
    grad.addColorStop(1, 'rgba(150,180,40,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(f.x - f.size * 6, f.y - f.size * 6, f.size * 12, f.size * 12);
    ctx.fillStyle = 'rgba(220,240,100,' + alpha + ')';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function _generateLightning() {
  var flashes = [];
  var count = 1 + Math.floor(Math.random() * 2);
  for (var i = 0; i < count; i++) flashes.push({ triggerTime: 900 + Math.random() * 2200, duration: 300 });
  return flashes;
}

function _drawLightning(ctx, flashes, w, h, elapsed) {
  for (var i = 0; i < flashes.length; i++) {
    var f = flashes[i];
    var t = elapsed - f.triggerTime;
    if (t < 0 || t > f.duration) continue;
    var alpha = t < 40 ? 0.25 : t < 80 ? 0.08 : t < 120 ? 0.18 : 0.18 * Math.max(0, 1 - (t - 120) / 180);
    ctx.fillStyle = 'rgba(200,210,245,' + alpha + ')';
    ctx.fillRect(0, 0, w, h);
  }
}

function _generateFauna(w, h, type) {
  var group = [];
  var count = type === 'bat' ? 4 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 3);
  var baseX = -40 - Math.random() * 60;
  var baseY = h * 0.08 + Math.random() * h * 0.18;
  var triggerTime = 500 + Math.random() * 2000;
  for (var i = 0; i < count; i++) {
    group.push({
      offsetX: i * (12 + Math.random() * 8),
      offsetY: (Math.random() - 0.5) * 20,
      wingPhase: Math.random() * Math.PI * 2,
      wingSpeed: type === 'bat' ? 12 + Math.random() * 4 : 5 + Math.random() * 2,
      size: type === 'bat' ? 3 + Math.random() * 2 : 2.5 + Math.random() * 1.5,
      type: type
    });
  }
  return [{ members: group, baseX: baseX, baseY: baseY, speed: type === 'bat' ? 80 : 50, triggerTime: triggerTime }];
}

function _drawFauna(ctx, faunaGroups, canvasW, elapsed) {
  for (var gi = 0; gi < faunaGroups.length; gi++) {
    var g = faunaGroups[gi];
    var t = elapsed - g.triggerTime;
    if (t < 0) continue;
    var groupX = g.baseX + t * g.speed * 0.001;
    if (groupX > canvasW + 100) continue;
    for (var mi = 0; mi < g.members.length; mi++) {
      var m = g.members[mi];
      var x = groupX + m.offsetX;
      var y = g.baseY + m.offsetY + Math.sin(t * 0.002 + m.wingPhase) * 5;
      var wingAngle = Math.sin(t * 0.001 * m.wingSpeed + m.wingPhase);
      var s = m.size;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = m.type === 'bat' ? 'rgba(20,15,25,0.7)' : 'rgba(35,32,28,0.55)';
      if (m.type === 'bat') {
        var ws = s * 2.5, wy = wingAngle * s * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-ws, wy);
        ctx.lineTo(-ws * 0.6, wy * 0.3);
        ctx.lineTo(-ws * 0.3, wy * 0.7);
        ctx.lineTo(0, 0);
        ctx.lineTo(ws * 0.3, wy * 0.7);
        ctx.lineTo(ws * 0.6, wy * 0.3);
        ctx.lineTo(ws, wy);
        ctx.closePath();
        ctx.fill();
      } else {
        var bw = s * 2, by = wingAngle * s * 0.6;
        ctx.beginPath();
        ctx.moveTo(-bw, by);
        ctx.quadraticCurveTo(-bw * 0.3, by * 0.2, 0, s * 0.3);
        ctx.quadraticCurveTo(bw * 0.3, by * 0.2, bw, by);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function _drawHeatShimmer(ctx, w, groundY, elapsed) {
  var bandH = 30, bandY = groundY - bandH;
  ctx.save();
  ctx.globalAlpha = 0.04;
  for (var i = 0; i < 5; i++) {
    var waveOffset = Math.sin(elapsed * 0.002 + i * 1.2) * 8;
    var y = bandY + i * 6 + waveOffset;
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (var x = 0; x <= w; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.03 + elapsed * 0.003 + i) * 3);
    ctx.lineTo(w, y + 4);
    ctx.lineTo(0, y + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function _drawAurora(ctx, w, h, elapsed) {
  if (_travelDetail < 1) return;
  ctx.save();
  var skyH = h * 0.35;
  var bands = [
    { color: [80, 200, 120], yBase: 0.12, amplitude: 15, freq: 0.008, speed: 0.0004, alpha: 0.06 },
    { color: [100, 140, 220], yBase: 0.18, amplitude: 20, freq: 0.006, speed: 0.0005, alpha: 0.04 },
    { color: [160, 80, 200], yBase: 0.08, amplitude: 12, freq: 0.01, speed: 0.0003, alpha: 0.035 }
  ];
  for (var bi = 0; bi < bands.length; bi++) {
    var b = bands[bi];
    var baseY = skyH * b.yBase;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x = 0; x <= w; x += 6) {
      var y = baseY + Math.sin(x * b.freq + elapsed * b.speed) * b.amplitude + Math.sin(x * b.freq * 2.3 + elapsed * b.speed * 1.5) * b.amplitude * 0.4;
      ctx.lineTo(x, y);
    }
    for (var xr = w; xr >= 0; xr -= 6) {
      var yr = baseY + 40 + Math.sin(xr * b.freq * 0.8 + elapsed * b.speed * 0.7) * b.amplitude * 0.6;
      ctx.lineTo(xr, yr);
    }
    ctx.closePath();
    var grad = ctx.createLinearGradient(0, baseY, 0, baseY + 50);
    grad.addColorStop(0, 'rgba(' + b.color.join(',') + ',' + b.alpha + ')');
    grad.addColorStop(0.5, 'rgba(' + b.color.join(',') + ',' + (b.alpha * 0.5) + ')');
    grad.addColorStop(1, 'rgba(' + b.color.join(',') + ',0)');
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}

function _drawLavaGlow(ctx, w, groundY, elapsed) {
  if (_travelDetail < 1) return;
  var pulse = 0.5 + 0.5 * Math.sin(elapsed * 0.002);
  var alpha = 0.04 + pulse * 0.04;
  var glowH = 60;
  var grad = ctx.createLinearGradient(0, groundY + 10, 0, groundY - glowH);
  grad.addColorStop(0, 'rgba(255,60,0,' + alpha + ')');
  grad.addColorStop(0.4, 'rgba(255,40,0,' + (alpha * 0.5) + ')');
  grad.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, groundY - glowH, w, glowH + 10);
  var scrollX = elapsed * 0.08;
  ctx.save();
  for (var i = 0; i < 4; i++) {
    var lx = ((i * 110 - scrollX * 0.6) % (w + 100) + (w + 100)) % (w + 100) - 50;
    var spotAlpha = 0.08 + pulse * 0.06;
    var spot = ctx.createRadialGradient(lx + 15, groundY + 5, 0, lx + 15, groundY + 5, 25);
    spot.addColorStop(0, 'rgba(255,80,0,' + spotAlpha + ')');
    spot.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(lx - 10, groundY - 20, 50, 40);
  }
  ctx.restore();
}

function _drawWaterReflections(ctx, w, _h, groundY, elapsed) {
  var scrollX = elapsed * 0.08;
  var span = w + 140;
  ctx.save();
  for (var i = 0; i < 4; i++) {
    var px = ((i * 120 + 40 - scrollX * 0.6) % span + span) % span - 70;
    var py = groundY + 12 + i * 14;
    var pw = 50 + (i % 2) * 20;
    var ph = 6 + (i % 2) * 2;
    ctx.fillStyle = 'rgba(20,40,35,0.3)';
    ctx.beginPath();
    ctx.ellipse(px, py, pw, ph, 0, 0, Math.PI * 2);
    ctx.fill();
    for (var r = 0; r < 3; r++) {
      var ripplePhase = elapsed * 0.003 + r * 2.1 + i;
      var rippleX = px + Math.sin(ripplePhase) * pw * 0.4;
      var rippleAlpha = 0.08 + 0.06 * Math.sin(ripplePhase * 1.5);
      ctx.strokeStyle = 'rgba(140,180,160,' + rippleAlpha + ')';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.ellipse(rippleX, py, 8 + r * 4, 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function _drawGodRays(ctx, w, h, elapsed, celestialType) {
  if (_travelDetail < 1 || !celestialType) return;
  var isSun = celestialType === 'sun';
  var drift = elapsed * 0.003;
  var srcX = w * 0.78 + drift;
  var srcY = isSun ? h * 0.12 : h * 0.1;
  var rayColor = isSun ? [255, 220, 125] : [180, 195, 230];
  var baseAlpha = isSun ? 0.025 : 0.014;
  ctx.save();
  for (var i = 0; i < 5; i++) {
    var angle = -0.3 + (i / 4) * 0.9 + Math.sin(elapsed * 0.0005 + i * 1.7) * 0.08;
    var rayLen = h * 0.8;
    var endX = srcX + Math.sin(angle) * rayLen;
    var endY = srcY + Math.cos(angle * 0.3 + 0.7) * rayLen;
    var alpha = baseAlpha * (0.6 + 0.4 * Math.sin(elapsed * 0.001 + i * 2.3));
    var grad = ctx.createLinearGradient(srcX, srcY, endX, endY);
    grad.addColorStop(0, 'rgba(' + rayColor.join(',') + ',' + (alpha * 1.5) + ')');
    grad.addColorStop(0.3, 'rgba(' + rayColor.join(',') + ',' + alpha + ')');
    grad.addColorStop(1, 'rgba(' + rayColor.join(',') + ',0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    var spread = 3 + i * 2, endSpread = 30 + i * 15;
    ctx.moveTo(srcX - spread, srcY);
    ctx.lineTo(endX - endSpread, endY);
    ctx.lineTo(endX + endSpread, endY);
    ctx.lineTo(srcX + spread, srcY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function _generateDustMotes(w, h) {
  var motes = [];
  for (var i = 0; i < 20; i++) {
    motes.push({ x: Math.random() * w, y: Math.random() * h * 0.7, size: 0.5 + Math.random() * 1.2, driftX: (Math.random() - 0.3) * 0.3, driftY: (Math.random() - 0.5) * 0.15, phase: Math.random() * Math.PI * 2, brightness: 0.3 + Math.random() * 0.7, twinkleSpeed: 1.5 + Math.random() * 2.5 });
  }
  return motes;
}

function _drawDustMotes(ctx, motes, w, h, elapsed) {
  if (_travelDetail < 1) return;
  ctx.save();
  for (var i = 0; i < motes.length; i++) {
    var m = motes[i];
    m.x += m.driftX;
    m.y += m.driftY + Math.sin(elapsed * 0.001 + m.phase) * 0.08;
    if (m.x > w + 5) m.x = -5;
    if (m.x < -5) m.x = w + 5;
    if (m.y > h * 0.72) { m.y = -2; m.x = Math.random() * w; }
    if (m.y < -5) m.y = h * 0.7;
    var twinkle = m.brightness * (0.3 + 0.7 * Math.max(0, Math.sin(elapsed * 0.001 * m.twinkleSpeed + m.phase)));
    if (twinkle < 0.1) continue;
    var grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.size * 3);
    grad.addColorStop(0, 'rgba(255,240,180,' + (twinkle * 0.5) + ')');
    grad.addColorStop(0.5, 'rgba(255,220,140,' + (twinkle * 0.15) + ')');
    grad.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(m.x - m.size * 3, m.y - m.size * 3, m.size * 6, m.size * 6);
    ctx.fillStyle = 'rgba(255,250,200,' + (twinkle * 0.7) + ')';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _drawAtmosphericHaze(ctx, w, h, yRatio, skyColor, alpha) {
  if (_travelDetail < 1) return;
  var baseY = h * yRatio;
  var hazeH = h * 0.18;
  var rgb = _parseRgbColor(skyColor);
  var grad = ctx.createLinearGradient(0, baseY - hazeH * 0.3, 0, baseY + hazeH);
  grad.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (alpha * 0.45) + ')');
  grad.addColorStop(0.4, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha + ')');
  grad.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (alpha * 0.25) + ')');
  ctx.fillStyle = grad;
  ctx.fillRect(0, baseY - hazeH * 0.3, w, hazeH * 1.3);
}

function _generateVegetation(w, _h, biome) {
  var veg = [];
  var baseBiome = biome.indexOf('dungeon_') === 0 ? biome.slice(8) : biome;
  var count = 16 + Math.floor(Math.random() * 6);
  for (var i = 0; i < count; i++) {
    var type = baseBiome === 'swamp' ? (Math.random() < 0.4 ? 'cattail' : 'reed')
      : baseBiome === 'plains' ? (Math.random() < 0.25 ? 'flower' : 'grass')
      : (Math.random() < 0.15 ? 'fern' : 'grass');
    veg.push({
      x: Math.random() * w * 2,
      height: 5 + Math.random() * 7,
      type: type,
      phase: Math.random() * Math.PI * 2,
      swaySpeed: 0.8 + Math.random() * 1.2,
      color: baseBiome === 'plains'
        ? 'rgba(' + (92 + Math.floor(Math.random() * 35)) + ',' + (120 + Math.floor(Math.random() * 30)) + ',48,0.48)'
        : 'rgba(' + (50 + Math.floor(Math.random() * 30)) + ',' + (85 + Math.floor(Math.random() * 30)) + ',35,0.42)'
    });
  }
  return veg;
}

function _drawVegetation(ctx, veg, w, groundY, elapsed, weather) {
  var scrollX = elapsed * 0.08;
  var span = w * 2;
  ctx.save();
  for (var i = 0; i < veg.length; i++) {
    var v = veg[i];
    var x = ((v.x - scrollX) % span + span) % span - w * 0.1;
    if (x < -20 || x > w + 20) continue;
    var sway = Math.sin(elapsed * 0.002 * v.swaySpeed + v.phase) * 3;
    // Posiciona vegetacao ligeiramente atras da margem da trilha para nao cruzar as pernas do viajante
    var baseY = groundY;
    ctx.strokeStyle = weather === 'snow' ? 'rgba(170,185,205,0.38)' : v.color;
    ctx.lineWidth = 1.1;
    if (v.type === 'grass') {
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.5, baseY - v.height * 0.5, x + sway, baseY - v.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 2, baseY);
      ctx.quadraticCurveTo(x + 2 + sway * 0.3, baseY - v.height * 0.4, x + 3 + sway * 0.7, baseY - v.height * 0.8);
      ctx.stroke();
    } else if (v.type === 'cattail') {
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.3, baseY - v.height * 0.6, x + sway * 0.5, baseY - v.height * 1.25);
      ctx.stroke();
      ctx.fillStyle = 'rgba(80,50,20,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.5, baseY - v.height * 1.25, 1.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.type === 'reed') {
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x + sway, baseY - v.height);
      ctx.stroke();
    } else if (v.type === 'flower') {
      ctx.strokeStyle = weather === 'snow' ? 'rgba(170,185,205,0.35)' : 'rgba(65,105,36,0.45)';
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.4, baseY - v.height * 0.5, x + sway * 0.6, baseY - v.height);
      ctx.stroke();
      if (weather !== 'snow') {
        var colors = ['rgba(200,85,80,0.6)', 'rgba(225,180,65,0.6)', 'rgba(180,100,200,0.6)', 'rgba(240,240,115,0.6)'];
        ctx.fillStyle = colors[Math.floor(v.phase) % colors.length];
        ctx.beginPath();
        ctx.arc(x + sway * 0.6, baseY - v.height, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (v.type === 'fern') {
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway, baseY - v.height * 0.6, x + sway * 1.5, baseY - v.height * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x - sway * 0.5, baseY - v.height * 0.5, x - sway, baseY - v.height * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function _drawLightningBolts(ctx, flashes, w, h, elapsed) {
  for (var i = 0; i < flashes.length; i++) {
    var f = flashes[i];
    var t = elapsed - f.triggerTime;
    if (t < 0 || t > f.duration * 0.6) continue;
    var alpha = t < 40 ? 0.7 : t < 80 ? 0.15 : t < 120 ? 0.5 : 0.5 * Math.max(0, 1 - (t - 120) / 80);
    if (alpha < 0.05) continue;
    var seed = f.triggerTime;
    var boltX = w * 0.3 + ((seed % 100) / 100) * w * 0.4;
    ctx.save();
    ctx.strokeStyle = 'rgba(205,215,255,' + alpha + ')';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(150,165,255,' + (alpha * 0.8) + ')';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    var bx = boltX, by = 0;
    ctx.moveTo(bx, by);
    var segments = 8 + ((seed * 7) % 5);
    var endY = h * 0.45 + (seed % 50);
    var segH = endY / segments;
    for (var si = 0; si < segments; si++) {
      bx += ((seed * (si + 3) * 13) % 40) - 20;
      by += segH;
      ctx.lineTo(bx, by);
      if (si === Math.floor(segments * 0.3) || si === Math.floor(segments * 0.6)) {
        var bDir = (si % 2 === 0) ? 1 : -1;
        var bLen = 20 + (seed % 30);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + bLen * bDir, by + bLen * 0.6);
        ctx.moveTo(bx, by);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}

function _generateFogBands(w, _h) {
  var bands = [];
  for (var group = 0; group < 2; group++) {
    var count = 2 + Math.floor(Math.random() * 2);
    for (var i = 0; i < count; i++) {
      bands.push({
        group: group,
        x: Math.random() * w * 2 - w * 0.5,
        yOffset: (Math.random() - 0.5) * 15,
        width: 110 + Math.random() * 120,
        height: 4 + Math.random() * 6,
        alpha: 0.045 + Math.random() * 0.045,
        speed: 0.005 + Math.random() * 0.008,
        phase: Math.random() * Math.PI * 2
      });
    }
  }
  return bands;
}

function _drawFogBands(ctx, bands, w, h, elapsed, group) {
  var baseY = group === 0 ? h * 0.47 : h * 0.62;
  ctx.save();
  for (var i = 0; i < bands.length; i++) {
    var b = bands[i];
    if (b.group !== group) continue;
    var span = w + b.width * 2;
    var bx = ((b.x - elapsed * b.speed) % span + span) % span - b.width;
    var by = baseY + b.yOffset + Math.sin(elapsed * 0.001 + b.phase) * 4;
    ctx.fillStyle = 'rgba(185,195,185,' + b.alpha + ')';
    ctx.beginPath();
    ctx.ellipse(bx, by, b.width * 0.5, b.height, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _drawSnowCaps(ctx, features, w, h, yRatio, offset, silhouetteType, intensity) {
  if (silhouetteType !== 'peaks') return;
  var baseY = h * yRatio;
  var span = w * 2;
  ctx.save();
  ctx.fillStyle = 'rgba(230,235,245,' + (0.32 * intensity) + ')';
  for (var i = 0; i < features.length; i++) {
    var f = features[i];
    var x = ((f.x - offset) % span + span) % span - w * 0.35;
    if (x < -w * 0.55 || x > w * 1.55) continue;
    var fh = f.height * h * 0.16;
    var fw = f.width * 42;
    var capH = fh * 0.2;
    ctx.beginPath();
    ctx.moveTo(x + fw * 0.1, baseY - fh);
    ctx.lineTo(x + fw * 0.1 - fw * 0.12, baseY - fh + capH);
    ctx.lineTo(x + fw * 0.1 + fw * 0.15, baseY - fh + capH);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + fw * 0.4, baseY - fh * 0.75);
    ctx.lineTo(x + fw * 0.4 - fw * 0.08, baseY - fh * 0.75 + capH * 0.7);
    ctx.lineTo(x + fw * 0.4 + fw * 0.1, baseY - fh * 0.75 + capH * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function _generateFallingLeaves(w, _h, type) {
  var leaves = [];
  var count = type === 'dead' ? 6 : 7;
  for (var i = 0; i < count; i++) {
    leaves.push({
      x: Math.random() * w,
      y: -10 - Math.random() * 200,
      size: 2 + Math.random() * 2.5,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: 2 + Math.random() * 3,
      fallSpeed: 15 + Math.random() * 20,
      swayAmp: 20 + Math.random() * 30,
      swayFreq: 1 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      type: type,
      spawnTime: Math.random() * 2500
    });
  }
  return leaves;
}

function _drawFallingLeaves(ctx, leaves, w, h, elapsed) {
  var groundY = h * 0.72;
  for (var i = 0; i < leaves.length; i++) {
    var l = leaves[i];
    if (elapsed < l.spawnTime) continue;
    var t = (elapsed - l.spawnTime) * 0.001;
    l.y = -10 + t * l.fallSpeed;
    l.x += Math.sin(t * l.swayFreq + l.phase) * l.swayAmp * 0.01;
    l.rotation += l.rotSpeed * 0.016;
    if (l.y > groundY + 10) {
      l.y = -10;
      l.x = Math.random() * w;
      l.spawnTime = elapsed + Math.random() * 500;
    }
    if (l.y < -15) continue;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.rotation);
    if (l.type === 'dead') {
      ctx.fillStyle = 'rgba(' + (120 + Math.floor(l.phase * 20)) + ',' + (70 + Math.floor(l.phase * 10)) + ',20,0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 0, l.size, l.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(' + (60 + Math.floor(l.phase * 15)) + ',' + (120 + Math.floor(l.phase * 10)) + ',30,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, -l.size);
      ctx.quadraticCurveTo(l.size * 0.8, -l.size * 0.2, 0, l.size);
      ctx.quadraticCurveTo(-l.size * 0.8, -l.size * 0.2, 0, -l.size);
      ctx.fill();
    }
    ctx.restore();
  }
}

function _drawCelestialReflection(ctx, w, groundY, elapsed, celestialType) {
  if (_travelDetail < 1) return;
  var isSun = celestialType === 'sun';
  var drift = elapsed * 0.003;
  var reflX = Math.min(w * 0.7, Math.max(w * 0.2, w * 0.78 + drift - w * 0.1));
  var reflY = groundY + 25;
  var alpha = (isSun ? 0.12 : 0.06) * (0.7 + 0.3 * Math.sin(elapsed * 0.003));
  var color = isSun ? '255,220,120' : '180,200,240';
  ctx.save();
  for (var i = 0; i < 3; i++) {
    var rippleX = reflX + Math.sin(elapsed * 0.005 + i * 2) * 4;
    var rippleAlpha = alpha * (1 - i * 0.25);
    var grad = ctx.createRadialGradient(rippleX, reflY + i * 6, 0, rippleX, reflY + i * 6, (isSun ? 12 : 8) + i * 5);
    grad.addColorStop(0, 'rgba(' + color + ',' + rippleAlpha + ')');
    grad.addColorStop(0.6, 'rgba(' + color + ',' + (rippleAlpha * 0.3) + ')');
    grad.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(rippleX, reflY + i * 6, (isSun ? 12 : 8) + i * 3, 7 - i, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _generateRain(w, h, count) {
  var drops = [];
  var total = count || 60;
  for (var i = 0; i < total; i++) {
    drops.push({ x: Math.random() * w * 1.3 - w * 0.15, y: Math.random() * h, speed: 420 + Math.random() * 200, length: 9 + Math.random() * 12, alpha: 0.16 + Math.random() * 0.22 });
  }
  return drops;
}

function _drawRain(ctx, drops, w, h) {
  var groundY = h * 0.72, dt = 0.016, windAngle = 0.18;
  ctx.save();
  ctx.strokeStyle = 'rgba(185,200,225,0.28)';
  ctx.lineWidth = 0.85;
  for (var i = 0; i < drops.length; i++) {
    var d = drops[i];
    d.y += d.speed * dt;
    d.x -= d.speed * dt * windAngle;
    if (d.y > groundY) {
      ctx.fillStyle = 'rgba(185,200,225,0.22)';
      ctx.beginPath();
      ctx.ellipse(d.x, groundY + 1, 2, 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      d.y = -d.length - Math.random() * 40;
      d.x = Math.random() * w * 1.3 - w * 0.15;
    }
    ctx.globalAlpha = d.alpha;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.length * windAngle, d.y + d.length);
    ctx.stroke();
  }
  ctx.restore();
}

function _drawCloudShadows(ctx, clouds, w, h, elapsed) {
  var groundY = h * 0.72;
  ctx.save();
  for (var i = 0; i < clouds.length; i++) {
    var c = clouds[i];
    var speed = 0.008 * c.depth;
    var span = w + c.w * 2;
    var cx = ((c.x - elapsed * speed) % span + span) % span - c.w;
    ctx.fillStyle = 'rgba(0,0,0,' + (0.05 * c.depth) + ')';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 14, c.w * 0.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _generateConstellations(stars) {
  var consts = [];
  var used = new Set();
  var groupCount = 2 + Math.floor(Math.random() * 2);
  for (var g = 0; g < groupCount; g++) {
    var seed = -1;
    for (var i = 0; i < stars.length; i++) {
      if (!used.has(i) && stars[i].brightness > 0.5) { seed = i; break; }
    }
    if (seed === -1) break;
    var group = [seed];
    used.add(seed);
    var neighbors = [];
    for (var j = 0; j < stars.length; j++) {
      if (used.has(j)) continue;
      var dx = stars[j].x - stars[seed].x, dy = stars[j].y - stars[seed].y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120) neighbors.push({ idx: j, dist: dist });
    }
    neighbors.sort(function (a, b) { return a.dist - b.dist; });
    var take = Math.min(2 + Math.floor(Math.random() * 3), neighbors.length);
    for (var k = 0; k < take; k++) {
      group.push(neighbors[k].idx);
      used.add(neighbors[k].idx);
    }
    if (group.length >= 3) {
      var edges = [];
      for (var e = 0; e < group.length - 1; e++) edges.push([group[e], group[e + 1]]);
      consts.push({ edges: edges, phase: Math.random() * Math.PI * 2 });
    }
  }
  return consts;
}

function _drawConstellations(ctx, consts, stars, elapsed) {
  ctx.save();
  for (var i = 0; i < consts.length; i++) {
    var c = consts[i];
    var pulse = 0.3 + 0.2 * Math.sin(elapsed * 0.0008 + c.phase);
    ctx.strokeStyle = 'rgba(180,200,255,' + (pulse * 0.12) + ')';
    ctx.lineWidth = 0.6;
    for (var e = 0; e < c.edges.length; e++) {
      var pair = c.edges[e];
      ctx.beginPath();
      ctx.moveTo(stars[pair[0]].x, stars[pair[0]].y);
      ctx.lineTo(stars[pair[1]].x, stars[pair[1]].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function _drawTerrainNoise(ctx, w, h, groundY, elapsed, groundColor) {
  var scrollX = elapsed * 0.08;
  ctx.save();
  ctx.globalAlpha = 0.08;
  var gc = _parseRgbColor(groundColor);
  var lighter = 'rgb(' + Math.min(255, gc[0] + 30) + ',' + Math.min(255, gc[1] + 25) + ',' + Math.min(255, gc[2] + 20) + ')';
  var darker = 'rgb(' + Math.max(0, gc[0] - 20) + ',' + Math.max(0, gc[1] - 20) + ',' + Math.max(0, gc[2] - 15) + ')';
  var span = w + 20;
  for (var i = 0; i < 40; i++) {
    var px = ((i * 37 + 13 - scrollX * 0.3) % span + span) % span - 10;
    var py = groundY + 5 + ((i * 53) % 60) + ((i * 19) % 30);
    var sz = 0.5 + ((i * 7) % 3) * 0.5;
    ctx.fillStyle = (i % 3 === 0) ? lighter : darker;
    ctx.beginPath();
    ctx.arc(px, py, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _drawCompassRose(ctx, w, h, elapsed, progress) {
  var cx = 36, cy = h - 166, r = 14;
  var rot = elapsed * 0.0002 + progress * 0.3;
  var alpha = Math.min(0.55, progress * 0.9);
  if (alpha < 0.05) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(14,11,9,0.45)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(rot);
  ctx.strokeStyle = 'rgba(218,176,94,0.55)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  var points = [
    { angle: 0, len: r * 0.95, color: 'rgba(225,85,70,0.85)' },
    { angle: Math.PI, len: r * 0.7, color: 'rgba(218,176,94,0.62)' },
    { angle: Math.PI / 2, len: r * 0.7, color: 'rgba(218,176,94,0.62)' },
    { angle: -Math.PI / 2, len: r * 0.7, color: 'rgba(218,176,94,0.62)' }
  ];
  for (var i = 0; i < points.length; i++) {
    var p = points[i];
    var tipX = Math.sin(p.angle) * p.len, tipY = -Math.cos(p.angle) * p.len, baseL = 3;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(Math.sin(p.angle + 0.4) * baseL, -Math.cos(p.angle + 0.4) * baseL);
    ctx.lineTo(Math.sin(p.angle - 0.4) * baseL, -Math.cos(p.angle - 0.4) * baseL);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(225,185,105,0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(-rot);
  ctx.font = "bold 11px 'Cinzel', serif";
  ctx.fillStyle = 'rgba(235,95,80,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 5);
  ctx.restore();
}

function _generateMilestones(w, _h) {
  var stones = [];
  for (var i = 0; i < 3; i++) stones.push({ x: w * 0.3 + i * w * 0.8 + Math.random() * w * 0.3, height: 8 + Math.random() * 5, width: 4 + Math.random() * 2 });
  return stones;
}

function _drawMilestones(ctx, stones, w, groundY, elapsed) {
  var scrollX = elapsed * 0.08;
  var span = w * 2.4 + 60;
  ctx.save();
  for (var i = 0; i < stones.length; i++) {
    var s = stones[i];
    var x = ((s.x - scrollX) % span + span) % span - 30;
    if (x < -20 || x > w + 20) continue;
    var baseY = groundY + 4;
    ctx.fillStyle = 'rgba(130,120,105,0.55)';
    ctx.beginPath();
    ctx.moveTo(x - s.width * 0.4, baseY);
    ctx.lineTo(x - s.width * 0.3, baseY - s.height);
    ctx.lineTo(x + s.width * 0.3, baseY - s.height);
    ctx.lineTo(x + s.width * 0.4, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, baseY - s.height, s.width * 0.3, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
}

function _drawTraveler(ctx, w, h, groundY, elapsed, celestialType) {
  var cx = w * 0.42;
  var baseY = groundY + 7;
  var walkCycle = (elapsed * 0.002) % 1;
  var stepPhase = Math.sin(walkCycle * Math.PI * 2);
  var bob = Math.abs(stepPhase) * 2.2;
  var sway = Math.sin(elapsed * 0.0008) * 0.6;
  ctx.save();
  ctx.translate(cx + sway, baseY - bob);

  var shadowDir = celestialType === 'sun' ? 1 : -1;
  var shadowLen = celestialType === 'sun' ? 28 : 22;
  var shadowAlpha = celestialType === 'sun' ? 0.16 : 0.10;
  ctx.save();
  ctx.transform(1, 0, shadowDir * 0.7, 0.15, 0, 0);
  ctx.globalAlpha = shadowAlpha;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(shadowDir * shadowLen * 0.3, 0, shadowLen, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  var bodyColor = 'rgba(15,12,10,0.90)';
  var cloakColor = 'rgba(26,21,19,0.86)';
  var highlightColor = celestialType === 'sun' ? 'rgba(218,176,94,0.20)' : 'rgba(155,175,215,0.18)';
  var legSwing = stepPhase * 5;

  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, -6);
  ctx.lineTo(-1 - legSwing * 0.6, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1, -6);
  ctx.lineTo(1 + legSwing * 0.6, 0);
  ctx.stroke();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, -11, 3.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  var cloakWave = Math.sin(elapsed * 0.003) * 2;
  ctx.fillStyle = cloakColor;
  ctx.beginPath();
  ctx.moveTo(-2, -16);
  ctx.quadraticCurveTo(-5 - cloakWave, -10, -4 - cloakWave * 1.3, -4);
  ctx.quadraticCurveTo(-3, -8, -2, -6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, -18, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cloakColor;
  ctx.beginPath();
  ctx.moveTo(-3, -18);
  ctx.quadraticCurveTo(-1, -24, 1, -20.5);
  ctx.quadraticCurveTo(2, -17, 3, -16);
  ctx.lineTo(-3, -16);
  ctx.closePath();
  ctx.fill();

  var staffTilt = stepPhase * 2;
  ctx.strokeStyle = 'rgba(72,54,36,0.85)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4 + staffTilt, -20);
  ctx.lineTo(6 - staffTilt * 0.5, 1);
  ctx.stroke();

  ctx.fillStyle = 'rgba(105,84,56,0.78)';
  ctx.beginPath();
  ctx.arc(4 + staffTilt, -20.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  var rimSide = celestialType === 'sun' ? 1 : -1;
  ctx.strokeStyle = highlightColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rimSide * 3, -16);
  ctx.quadraticCurveTo(rimSide * 4, -11, rimSide * 3.5, -6);
  ctx.stroke();

  ctx.fillStyle = cloakColor;
  ctx.beginPath();
  ctx.ellipse(-3, -12, 2.5, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function _generateWindStreaks(w, h) {
  var streaks = [];
  for (var i = 0; i < 12; i++) {
    streaks.push({ x: Math.random() * w * 1.5, y: h * 0.15 + Math.random() * h * 0.65, len: 30 + Math.random() * 60, speed: 180 + Math.random() * 120, alpha: 0.03 + Math.random() * 0.06, thickness: 0.5 + Math.random(), phase: Math.random() * Math.PI * 2 });
  }
  return streaks;
}

function _drawWindStreaks(ctx, streaks, w, h, elapsed, strongWind) {
  ctx.save();
  ctx.lineCap = 'round';
  for (var i = 0; i < streaks.length; i++) {
    var s = streaks[i];
    var gust = Math.sin(elapsed * 0.001 + s.phase) * 0.5 + 0.5;
    if (gust < (strongWind ? 0.18 : 0.32)) continue;
    var span = w + s.len * 2;
    var x = ((s.x - elapsed * s.speed * 0.001) % span + span) % span - s.len;
    var alpha = s.alpha * gust * (strongWind ? 1.4 : 1);
    ctx.strokeStyle = 'rgba(235,244,255,' + alpha + ')';
    ctx.lineWidth = s.thickness;
    ctx.beginPath();
    ctx.moveTo(x, s.y);
    ctx.lineTo(x + s.len, s.y - 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function _drawTorchGlow(ctx, w, groundY, elapsed) {
  if (_travelDetail < 1) return;
  var cx = w * 0.42, cy = groundY - 8;
  var intensity = 0.14 + Math.sin(elapsed * 0.007) * 0.05 + Math.sin(elapsed * 0.013 + 1.7) * 0.03;
  var innerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 52);
  innerGrad.addColorStop(0, 'rgba(255,180,65,' + (intensity * 1.2) + ')');
  innerGrad.addColorStop(0.4, 'rgba(255,140,35,' + (intensity * 0.55) + ')');
  innerGrad.addColorStop(1, 'rgba(255,100,10,0)');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(cx - 52, cy - 52, 104, 104);
}

function _drawRoadTracks(ctx, w, groundY, elapsed, trackType) {
  var scrollX = elapsed * 0.08;
  var pathY = groundY + 10;
  var span = w + 60;
  ctx.save();
  ctx.globalAlpha = 0.12;
  if (trackType === 'boot') {
    ctx.fillStyle = 'rgba(55,45,32,1)';
    for (var i = 0; i < 12; i++) {
      var bx = ((i * 34 - scrollX) % span + span) % span - 30;
      var side = (i % 2 === 0) ? -3 : 3;
      ctx.beginPath();
      ctx.ellipse(bx, pathY + side, 3.2, 1.8, (i % 2 === 0) ? -0.15 : 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (trackType === 'cart') {
    ctx.strokeStyle = 'rgba(72,58,36,1)';
    ctx.lineWidth = 1.4;
    for (var rut = -1; rut <= 1; rut += 2) {
      ctx.beginPath();
      for (var rx = 0; rx <= w + 20; rx += 6) {
        var ry = pathY + rut * 4 + Math.sin((rx + scrollX) * 0.06) * 0.5;
        if (rx === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
  } else if (trackType === 'hoof') {
    ctx.fillStyle = 'rgba(110,92,55,1)';
    for (var hi = 0; hi < 10; hi++) {
      var hx = ((hi * 40 - scrollX) % span + span) % span - 30;
      var hside = (hi % 2 === 0) ? -2 : 2;
      ctx.beginPath();
      ctx.ellipse(hx, pathY + hside, 2.5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function _drawAmbientPulse(ctx, w, h, elapsed, colorRGB) {
  if (_travelDetail < 1) return;
  var alpha = (0.4 + 0.6 * (Math.sin(elapsed * 0.0012) * 0.5 + 0.5)) * 0.03;
  ctx.save();
  var grad = ctx.createRadialGradient(w * 0.5, h * 0.75, 0, w * 0.5, h * 0.5, h * 0.7);
  grad.addColorStop(0, 'rgba(' + colorRGB + ',' + (alpha * 1.5) + ')');
  grad.addColorStop(0.6, 'rgba(' + colorRGB + ',' + (alpha * 0.5) + ')');
  grad.addColorStop(1, 'rgba(' + colorRGB + ',0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function _generateWildlife(w, _h, type) {
  var animals = [];
  var count = type === 'rabbit' ? 1 : (2 + Math.floor(Math.random() * 2));
  for (var i = 0; i < count; i++) {
    animals.push({
      type: type,
      triggerTime: 700 + Math.random() * 2400,
      startX: Math.random() > 0.5 ? -20 : w + 20,
      speed: (type === 'lizard' ? 220 : type === 'spider' ? 120 : 190) + Math.random() * 60,
      yOffset: 10 + Math.random() * 14,
      size: type === 'spider' ? 3 : type === 'lizard' ? 5 : 4.2
    });
  }
  return animals;
}

function _drawWildlife(ctx, animals, w, groundY, elapsed) {
  ctx.save();
  for (var i = 0; i < animals.length; i++) {
    var a = animals[i];
    if (elapsed < a.triggerTime) continue;
    var timeSince = elapsed - a.triggerTime;
    var dir = a.startX < 0 ? 1 : -1;
    a.x = a.startX + dir * a.speed * timeSince * 0.001;
    if ((dir > 0 && a.x > w + 30) || (dir < 0 && a.x < -30)) continue;
    var baseY = groundY + 12 + a.yOffset;
    var sz = a.size;
    ctx.fillStyle = 'rgba(28,24,20,0.62)';
    if (a.type === 'rabbit') {
      var hop = Math.abs(Math.sin(timeSince * 0.015)) * 4;
      var bx = a.x, by = baseY - hop;
      ctx.beginPath();
      ctx.ellipse(bx, by, sz * 1.15, sz * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx + dir * sz * 0.95, by - sz * 0.4, sz * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(28,24,20,0.62)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx + dir * sz * 0.75, by - sz * 0.8);
      ctx.lineTo(bx + dir * sz * 0.4, by - sz * 1.8);
      ctx.moveTo(bx + dir * sz * 1.1, by - sz * 0.75);
      ctx.lineTo(bx + dir * sz * 1.25, by - sz * 1.7);
      ctx.stroke();
    } else if (a.type === 'lizard') {
      var scurry = Math.sin(timeSince * 0.02) * 2;
      var lx = a.x, ly = baseY + scurry * 0.3;
      ctx.beginPath();
      ctx.ellipse(lx, ly, sz * 1.3, sz * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,25,20,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx - dir * sz * 1.3, ly);
      ctx.quadraticCurveTo(lx - dir * sz * 2.5, ly + scurry, lx - dir * sz * 3.5, ly + scurry * 0.5);
      ctx.stroke();
    } else if (a.type === 'rat') {
      var rx = a.x, ry = baseY - Math.abs(Math.sin(timeSince * 0.018) * 1.5) * 0.5;
      ctx.beginPath();
      ctx.ellipse(rx, ry, sz * 0.9, sz * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.type === 'spider') {
      var sx = a.x, sy = baseY;
      ctx.beginPath();
      ctx.arc(sx, sy, sz * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function _parseRgbColor(c) {
  var s = String(c || '#000000').trim();
  if (s.charAt(0) === '#') {
    if (s.length === 4) {
      return [
        parseInt(s.charAt(1) + s.charAt(1), 16) || 0,
        parseInt(s.charAt(2) + s.charAt(2), 16) || 0,
        parseInt(s.charAt(3) + s.charAt(3), 16) || 0
      ];
    }
    return [
      parseInt(s.slice(1, 3), 16) || 0,
      parseInt(s.slice(3, 5), 16) || 0,
      parseInt(s.slice(5, 7), 16) || 0
    ];
  }
  var m = s.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [parseInt(m[1], 10) || 0, parseInt(m[2], 10) || 0, parseInt(m[3], 10) || 0];
  return [20, 20, 20];
}

function _blendColor(c1, c2, factor) {
  var a = _parseRgbColor(c1);
  var b = _parseRgbColor(c2);
  var r = Math.round(a[0] + (b[0] - a[0]) * factor);
  var g = Math.round(a[1] + (b[1] - a[1]) * factor);
  var bl = Math.round(a[2] + (b[2] - a[2]) * factor);
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

function _drawRoadPath(ctx, w, h, groundY, elapsed, biome, weather) {
  var baseBiome = biome.indexOf('dungeon_') === 0 ? biome.slice(8) : biome;
  var scrollX = elapsed * 0.08;
  var pathY = groundY + 4;
  var span = w + 60;
  ctx.save();
  if (weather === 'snow' || baseBiome === 'snow') {
    ctx.fillStyle = 'rgba(200,214,230,0.12)';
    ctx.fillRect(0, pathY - 1, w, 16);
  } else if (baseBiome === 'desert') {
    ctx.fillStyle = 'rgba(180,160,100,0.12)';
    ctx.fillRect(0, pathY - 2, w, 18);
  } else if (baseBiome === 'volcanic') {
    ctx.fillStyle = 'rgba(60,30,10,0.2)';
    ctx.fillRect(0, pathY - 1, w, 14);
  } else if (baseBiome === 'cave') {
    ctx.fillStyle = 'rgba(60,60,80,0.15)';
    ctx.fillRect(0, pathY - 1, w, 14);
  } else {
    ctx.fillStyle = 'rgba(92,74,48,0.20)';
    ctx.fillRect(0, pathY - 1, w, 18);
    ctx.fillStyle = 'rgba(80,70,50,0.14)';
    for (var i = 0; i < 10; i++) {
      var sx = ((i * 45 + 10 - scrollX * 0.6) % span + span) % span - 25;
      ctx.beginPath();
      ctx.arc(sx, pathY - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + 8, pathY + 17, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function _drawProgressBar(ctx, w, h, progress) {
  var barW = w * 0.54;
  var barH = 3.5;
  var barX = (w - barW) / 2;
  var barY = h - 122;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 2);
  ctx.fill();
  var fillW = barW * progress;
  if (fillW > 0) {
    var grad = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
    grad.addColorStop(0, 'rgba(196,149,58,0.55)');
    grad.addColorStop(1, 'rgba(235,192,102,0.92)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(barX, barY, fillW, barH, 2);
    ctx.fill();
  }
  if (fillW > 2) {
    ctx.fillStyle = 'rgba(255,245,215,0.85)';
    ctx.beginPath();
    ctx.arc(barX + fillW, barY + barH / 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
