/**
 * explore-scene3d-view.js — Visualizador 3D leve e sob demanda para Exploração,
 * Vasculhar a Área, Masmorras Fixas e Locais de Eventos.
 *
 * - Carrega `combat2-3d-renderer.js` APENAS no primeiro clique em "3D" / "Vasculhar em 3D".
 * - Consome o blueprint fixo server-side via GET /api/exploracao/scene3d (remote),
 *   com fallback determinístico local em file:// ou modo offline.
 * - Respeita os 6 ciclos do dia, 5 climas, visão no escuro (tons de cinza),
 *   ofuscamento, perigos e deltas persistentes (baús saqueados, inimigos caídos).
 * - Gerencia memória de WebGL com segurança para Telegram WebView:
 *   unmount() ao fechar (reaproveita contexto), dispose() em pagehide.
 */
(function (global) {
    'use strict';

    if (global.ExploreScene3DView) return;

    var _rendererLoadPromise = null;
    var _activeModal = null;
    var _activeHost = null;
    var _activeInfoEl = null;
    var _activeScene = null;
    var _activeOnInteract = null;
    var _escKeyHandler = null;
    var _mountSeq = 0;

    var _DARKVISION_RACES = [
        'elf', 'elfo', 'dwarf', 'anao', 'anão', 'drow', 'half-orc', 'meio-orc',
        'meio orc', 'tiefling', 'gnome', 'gnomo', 'duergar', 'deep_gnome', 'svirfneblin',
        'tabaxi', 'half-elf', 'meio-elfo', 'meio elfo',
    ];

    var _LIGHT_ITEM_TOKENS = [
        'tocha', 'torch', 'lanterna', 'lantern', 'lampião', 'lampiao',
        'vela', 'candle', 'cajado luminoso', 'glóbulos de luz',
    ];

    function _hasLightSource() {
        var inv = (typeof global.__EXPLORE_SERVER_INV !== 'undefined' && Array.isArray(global.__EXPLORE_SERVER_INV))
            ? global.__EXPLORE_SERVER_INV
            : ((global.S && global.S.player && Array.isArray(global.S.player.inventory)) ? global.S.player.inventory : []);
        for (var i = 0; i < inv.length; i++) {
            var it = inv[i];
            var nm = '';
            if (it && typeof it === 'object') {
                var rawQ = (it.quantity !== undefined) ? it.quantity
                    : ((it.q !== undefined) ? it.q
                    : ((it.qty !== undefined) ? it.qty
                    : it.count));
                if (rawQ !== undefined) {
                    var qVal = (typeof rawQ === 'boolean' || rawQ == null || !isFinite(Number(rawQ))) ? 0 : Math.floor(Number(rawQ));
                    if (qVal <= 0) continue;
                }
                nm = String(it.name || it.item || it.i || it.item_id || '').toLowerCase();
            } else {
                nm = String(it || '').toLowerCase();
            }
            for (var j = 0; j < _LIGHT_ITEM_TOKENS.length; j++) {
                if (nm.indexOf(_LIGHT_ITEM_TOKENS[j]) >= 0) return true;
            }
        }
        return false;
    }

    var _DAY_PHASE_PT = {
        late_night: 'Madrugada',
        dawn: 'Amanhecer',
        day: 'Dia',
        afternoon: 'Tarde',
        dusk: 'Entardecer',
        night: 'Noite',
    };

    var _WEATHER_PT = {
        clear: 'Limpo',
        rain: 'Chuva',
        fog: 'Névoa',
        snow: 'Neve',
        storm: 'Tempestade',
    };

    var _BIOME_TO_3D = {
        plains: 'plains', forest: 'forest', ancient_forest: 'forest',
        mountain: 'mountain', dark_mountain: 'mountain', badlands: 'desert',
        desert: 'desert', swamp: 'swamp', eldritch_swamp: 'swamp',
        snow: 'snow', frozen_abyss: 'snow', cave: 'cave', cavern: 'cave',
        dungeon: 'crypt', crypt: 'crypt', volcanic: 'volcanic',
        graveyard: 'crypt', coast: 'coast', urban: 'urban',
    };

    var _CLS_PORTRAIT_SLUG = {
        warrior: 'guerreiro', fighter: 'guerreiro', guerreiro: 'guerreiro', guerreira: 'guerreiro',
        barbarian: 'barbaro', barbaro: 'barbaro', bárbaro: 'barbaro', barbara: 'barbaro', bárbara: 'barbaro',
        paladin: 'paladino', paladino: 'paladino', paladina: 'paladino',
        cleric: 'clerigo', clerigo: 'clerigo', clérigo: 'clerigo', cleriga: 'clerigo', clériga: 'clerigo',
        rogue: 'ladino', ladino: 'ladino', ladina: 'ladino',
        wizard: 'mago', mage: 'mago', mago: 'mago', maga: 'mago',
        sorcerer: 'feiticeiro', feiticeiro: 'feiticeiro', feiticeira: 'feiticeiro',
        warlock: 'bruxo', bruxo: 'bruxo', bruxa: 'bruxo',
        bard: 'bardo', bardo: 'bardo', barda: 'bardo',
        druid: 'druida', druida: 'druida',
        monk: 'monge', monge: 'monge', monja: 'monge',
        ranger: 'patrulheiro', patrulheiro: 'patrulheiro', patrulheira: 'patrulheiro',
    };

    function _imgCombatBase() {
        var isFile = (typeof location !== 'undefined' && location.protocol === 'file:');
        return isFile ? '../valdoria-webapp/shared/img/combat/' : '/shared/img/combat/';
    }

    function _resolveClsPortrait(cls) {
        var base = _imgCombatBase();
        var key = String(cls || 'guerreiro').toLowerCase().trim();
        var slug = _CLS_PORTRAIT_SLUG[key];
        if (!slug) {
            for (var k in _CLS_PORTRAIT_SLUG) {
                if (Object.prototype.hasOwnProperty.call(_CLS_PORTRAIT_SLUG, k) && key.indexOf(k) >= 0) {
                    slug = _CLS_PORTRAIT_SLUG[k];
                    break;
                }
            }
        }
        return {
            url: base + (slug || 'guerreiro') + '.webp',
            fallback: base + 'guerreiro.webp',
        };
    }

    function _resolveEnemyPortrait(title, isBoss) {
        var base = _imgCombatBase();
        if (isBoss) return { url: base + 'boss.webp', fallback: base + 'inimigo.webp' };
        var low = String(title || '').toLowerCase();
        var slug = 'enemy-humanoid';
        if (/lobo|urso|aranha|fera|cobra|escorpi|rato|morcego|c[aã]o|javali|pantera|grifo|hidra/.test(low)) slug = 'enemy-beast';
        else if (/esqueleto|zumbi|fantasma|espectro|m[uú]mia|lich|vampiro|morto|carca|sombra|tumba/.test(low)) slug = 'enemy-undead';
        else if (/fada|duende|dr[ií]ade|ninfa|treant|silvestre/.test(low)) slug = 'enemy-fey';
        else if (/golem|elemental|aberra|olho|observador|quimera|basilisco|slime|limo|drag[aã]o|wyvern|dem[oô]nio|diabo|goblin|orc|kobold|troll|ogro|gigante/.test(low)) slug = 'enemy-monstrosity';
        return { url: base + slug + '.webp', fallback: base + 'inimigo.webp' };
    }

    function _hydrateSceneVisualParity(scene, opts) {
        if (!scene || !Array.isArray(scene.units)) return scene;
        var p = (global.S && global.S.player) || {};
        var selfUid = scene.playerUid || 'player_self';
        if (!scene.activeUid) scene.activeUid = selfUid;
        if (!scene.playerUid) scene.playerUid = selfUid;
        if (scene.showTacticalLayer === undefined) scene.showTacticalLayer = true;
        for (var ui = 0; ui < scene.units.length; ui++) {
            var u = scene.units[ui];
            if (!u) continue;
            if (!u.portraitUrl) {
                var pImgs = (u.utype === 'enemy')
                    ? _resolveEnemyPortrait(u.name || (opts && opts.title), !!u.isBoss)
                    : _resolveClsPortrait(u.cls || p.cls || p.char_class || 'Guerreiro');
                u.portraitUrl = pImgs.url;
                u.portraitFallbackUrl = pImgs.fallback;
            }
        }
        return scene;
    }

    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function _fnv1a(str) {
        var h = 2166136261;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0);
    }

    function _makeRng(seed) {
        var s = seed >>> 0;
        return function () {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            return s / 4294967296;
        };
    }

    function _hexDist(c1, r1, c2, r2) {
        var x1 = c1, z1 = r1 - ((c1 - (c1 & 1)) >> 1), y1 = -x1 - z1;
        var x2 = c2, z2 = r2 - ((c2 - (c2 & 1)) >> 1), y2 = -x2 - z2;
        return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
    }

    function _oddqToPixel(col, row) {
        return [col * 1.5, (row + ((col & 1) ? 0.5 : 0.0)) * Math.sqrt(3.0)];
    }

    function _hasLineOfSight(c1, r1, c2, r2, blockers) {
        var dist = _hexDist(c1, r1, c2, r2);
        if (dist <= 1) return true;
        var p1 = _oddqToPixel(c1, r1);
        var p2 = _oddqToPixel(c2, r2);
        var steps = Math.max(2, dist * 3);
        var sq3 = Math.sqrt(3.0);
        for (var i = 1; i < steps; i++) {
            var t = i / steps;
            var px = p1[0] + (p2[0] - p1[0]) * t;
            var py = p1[1] + (p2[1] - p1[1]) * t;
            var colEst = Math.round(px / 1.5);
            var rowEst = Math.round(py / sq3 - ((colEst & 1) ? 0.5 : 0.0));
            if (!(colEst === c1 && rowEst === r1) && !(colEst === c2 && rowEst === r2)) {
                if (blockers[colEst + ',' + rowEst]) return false;
            }
        }
        return true;
    }

    function _hasDarkvision() {
        var p = (global.S && global.S.player) || {};
        var hay = String((p.race || '') + ' ' + (p.subrace || '')).toLowerCase();
        for (var i = 0; i < _DARKVISION_RACES.length; i++) {
            if (hay.indexOf(_DARKVISION_RACES[i]) >= 0) return true;
        }
        return false;
    }

    function _loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = function () { resolve(true); };
            s.onerror = function () { reject(new Error('load_failed:' + src)); };
            document.head.appendChild(s);
        });
    }

    function _rendererBasePath() {
        var isFile = (typeof location !== 'undefined' && location.protocol === 'file:');
        return isFile ? '../valdoria-webapp/shared/' : '/shared/';
    }

    function _waitForThreeIfLoading(base) {
        if (global.THREE) return Promise.resolve(true);
        if (typeof document !== 'undefined') {
            var existing = document.querySelector('script[src*="three.min.js"]');
            if (existing) {
                return new Promise(function (resolve) {
                    var done = false;
                    var finish = function () {
                        if (done) return;
                        done = true;
                        if (global.THREE) resolve(true);
                        else _loadScript('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js').then(resolve, function () { resolve(false); });
                    };
                    existing.addEventListener('load', finish, { once: true });
                    existing.addEventListener('error', finish, { once: true });
                    setTimeout(finish, 4000);
                });
            }
        }
        return _loadScript(base + 'three.min.js').catch(function () {
            return _loadScript('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js');
        });
    }

    function ensureRendererLoaded() {
        if (global.Combat2Scene3D && typeof global.Combat2Scene3D.mount === 'function') {
            return Promise.resolve(true);
        }
        if (_rendererLoadPromise) return _rendererLoadPromise;
        var base = _rendererBasePath();
        var isFile = (typeof location !== 'undefined' && location.protocol === 'file:');
        var threePromise = _waitForThreeIfLoading(base);
        _rendererLoadPromise = threePromise.then(function () {
            if (!global.THREE) throw new Error('three_unavailable');
            var rSrc = isFile
                ? '../valdoria-webapp/combat2/shared/combat2-3d-renderer.js'
                : '/combat2/shared/combat2-3d-renderer.js';
            return _loadScript(rSrc);
        }).then(function () {
            return !!(global.Combat2Scene3D && global.Combat2Scene3D.isAvailable());
        }).catch(function (err) {
            if (typeof console !== 'undefined' && console.error) {
                console.error('[EXPLORE-3D] ensureRendererLoaded failed:', err && err.message ? err.message : err);
            }
            _rendererLoadPromise = null;
            return false;
        });
        return _rendererLoadPromise;
    }

    var _TILE_OBJECT_SCENE_MAP = {
        abandoned_camp: ['camp', 'Acampamento Abandonado'],
        bandit_camp: ['camp', 'Acampamento de Bandidos'],
        broken_tower: ['lore', 'Torre em Ruínas'],
        caravan_camp: ['camp', 'Acampamento de Caravana'],
        forgotten_chest: ['loot', 'Baú Esquecido'],
        fresh_tracks: ['lore', 'Rastros Recentes'],
        hunter_camp: ['camp', 'Acampamento de Caçadores'],
        orc_camp: ['camp', 'Acampamento Orc'],
        runestone: ['event', 'Pedra Rúnica'],
        sentinel_post: ['lore', 'Posto de Vigília'],
        tripwire_trap: ['trap', 'Armadilha de Fio'],
        war_drum: ['camp', 'Tambor de Guerra'],
    };

    function _resolveTileObjectPoi(targetId) {
        var low = String(targetId || '').toLowerCase();
        for (var k in _TILE_OBJECT_SCENE_MAP) {
            if (Object.prototype.hasOwnProperty.call(_TILE_OBJECT_SCENE_MAP, k) && low.indexOf(k) >= 0) {
                return _TILE_OBJECT_SCENE_MAP[k];
            }
        }
        return ['event', 'Local do Evento'];
    }

    function _classifyTile(ch, biomeKey, weatherKey) {
        if (ch === '#') {
            var nm = (biomeKey === 'forest' || biomeKey === 'ancient_forest') ? 'Árvore' : 'Parede';
            return [0, { name: nm, cover: 'total', obstacle_kind: 'wall', labelText: nm }, null, null];
        }
        if (ch === 'M') return [2, { name: 'Paredão', cover: 'total', obstacle_kind: 'rubble', labelText: 'Paredão' }, null, null];
        if (ch === 'W') return [-1, null, { kind: 'water' }, 'water'];
        if (ch === 'L') return [-1, null, { hazard_kind: 'damage', kind: 'lava' }, 'fire'];
        if (ch === 'T') return [0, { name: 'Árvore', cover: 'total', labelText: 'Árvore' }, null, null];
        if (ch === 'R') return [1, { name: 'Rocha', cover: 'three_quarters', labelText: 'Rocha' }, null, null];
        if (ch === '~') {
            var sf = (weatherKey === 'snow' || biomeKey === 'snow' || biomeKey === 'frozen_abyss') ? 'ice' : 'water';
            return [-1, null, { kind: 'mud' }, sf];
        }
        if (ch === 'F') return [0, { name: 'Fogueira', cover: 'half', obstacle_kind: 'brazier', labelText: 'Fogueira' }, null, 'fire'];
        if (ch === 'H') return [0, { name: 'Santuário', cover: 'half', obstacle_kind: 'shrine', labelText: 'Santuário' }, null, null];
        if (ch === 'b') return [0, { name: 'Braseiro', cover: 'half', obstacle_kind: 'brazier', labelText: 'Braseiro' }, null, null];
        if (ch === 'o') return [0, { name: 'Cristal', cover: 'half', obstacle_kind: 'arcane_crystal', labelText: 'Cristal' }, null, null];
        if (ch === 'p') return [1, null, null, null];
        return [0, null, null, null];
    }

    function _ensureWalkableSpawn(gridRows, cols, rows, sc, sr, occupied) {
        var occ = occupied || {};
        function blocked(c, r) {
            if (r < 0 || r >= gridRows.length || c < 0 || c >= gridRows[r].length) return true;
            if (occ[c + ',' + r]) return true;
            var ch = gridRows[r].charAt(c);
            return ch === '#' || ch === 'M' || ch === 'L';
        }
        if (!blocked(sc, sr)) return [sc, sr];
        var drs = [-1, -2];
        for (var i = 0; i < drs.length; i++) {
            if (!blocked(sc, sr + drs[i])) return [sc, sr + drs[i]];
        }
        for (var rad = 1; rad <= 4; rad++) {
            for (var dr = -rad; dr <= rad; dr++) {
                for (var dc = -rad; dc <= rad; dc++) {
                    var nc = sc + dc, nr = sr + dr;
                    if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !blocked(nc, nr)) return [nc, nr];
                }
            }
        }
        return [sc, sr];
    }

    function buildLocalScenePayload(opts) {
        opts = opts || {};
        var kind = opts.kind || 'area';
        var S = global.S || {};
        var p = S.player || {};
        var mapId = String(opts.mapId || S.mapId || 'plains_01');
        var targetId = String(opts.id || (kind === 'dungeon' ? mapId : ((S.playerCol || 0) + '_' + (S.playerRow || 0))));
        var dayPhase = String(opts.dayPhase || S.dayPhase || (global.__EXPLORE_DAY_PHASE) || 'day').toLowerCase();
        if (!_DAY_PHASE_PT[dayPhase]) dayPhase = 'day';
        var weatherKey = String(opts.weather || S.weather || 'clear').toLowerCase();
        if (!_WEATHER_PT[weatherKey]) weatherKey = 'clear';
        var darkvision = _hasDarkvision();
        var hasTorch = _hasLightSource();

        var fm = (global.FIXED_MAPS && global.FIXED_MAPS[targetId]) || null;
        var cols = 17, rows = 15, grid = [], biomeKey = String(opts.biome || S.biome || 'plains').toLowerCase();
        var indoor = (biomeKey === 'cave' || biomeKey === 'dungeon' || biomeKey === 'crypt');
        var title = kind === 'event' ? 'Local do Evento' : ('Vasculhando · ' + (opts.title || biomeKey));
        var spawnC = 8, spawnR = 13, encounters = [], restHex = null, boss = null;

        if (kind === 'dungeon' && fm && Array.isArray(fm.gridTemplate) && fm.gridTemplate.length) {
            cols = fm.cols || fm.gridTemplate[0].length;
            rows = fm.rows || fm.gridTemplate.length;
            grid = fm.gridTemplate.slice();
            biomeKey = String(fm.biome || 'dungeon').toLowerCase();
            indoor = (fm.indoor != null)
                ? !!fm.indoor
                : (!fm.weather_pool || (fm.weather_pool.length === 1 && fm.weather_pool[0] === 's'));
            title = fm.name || targetId;
            spawnC = (fm.spawnCol != null) ? fm.spawnCol : Math.floor(cols / 2);
            spawnR = (fm.spawnRow != null) ? fm.spawnRow : rows - 1;
            spawnC = Math.max(0, Math.min(cols - 1, Math.floor(Number(spawnC) || 0)));
            spawnR = Math.max(0, Math.min(rows - 1, Math.floor(Number(spawnR) || 0)));
            var _ws = _ensureWalkableSpawn(grid, cols, rows, spawnC, spawnR);
            spawnC = _ws[0];
            spawnR = _ws[1];
            encounters = Array.isArray(fm.dungeonEncounters) ? fm.dungeonEncounters : [];
            restHex = fm.restHex || null;
            boss = fm.boss || null;
        } else {
            var rng = _makeRng(_fnv1a(mapId + '|' + kind + '|' + targetId));
            var borderCh = (biomeKey === 'forest' || biomeKey === 'ancient_forest') ? 'T'
                : ((biomeKey === 'cave' || biomeKey === 'mountain' || biomeKey === 'dark_mountain') ? 'M' : 'R');
            var ctrC = Math.floor(cols / 2), ctrR = Math.floor(rows / 2);
            for (var rr = 0; rr < rows; rr++) {
                var rowArr = [];
                for (var cc = 0; cc < cols; cc++) {
                    var ch = '.';
                    if (cc === 0 || rr === 0 || cc === cols - 1 || rr === rows - 1) {
                        if (!(cc === ctrC && rr === rows - 1) && rng() < 0.28) ch = borderCh;
                    } else if (_hexDist(cc, rr, ctrC, ctrR) > 2 && _hexDist(cc, rr, spawnC, spawnR) > 2) {
                        var rl = rng();
                        if ((biomeKey === 'forest' || biomeKey === 'ancient_forest') && rl < 0.10) ch = 'T';
                        else if ((biomeKey === 'mountain' || biomeKey === 'dark_mountain' || biomeKey === 'badlands' || biomeKey === 'cave') && rl < 0.09) ch = 'R';
                        else if ((biomeKey === 'swamp' || biomeKey === 'eldritch_swamp' || biomeKey === 'coast') && rl < 0.11) ch = '~';
                        else if (biomeKey === 'volcanic' && rl < 0.07) ch = 'L';
                        else if (biomeKey === 'desert' && rl < 0.06) ch = 'R';
                        else if ((biomeKey === 'snow' || biomeKey === 'frozen_abyss') && rl < 0.08) ch = '~';
                        else if (biomeKey === 'graveyard' && rl < 0.08) ch = 'R';
                    }
                    rowArr.push(ch);
                }
                grid.push(rowArr.join(''));
            }
            for (var pathR = ctrR; pathR <= spawnR; pathR++) {
                var pRow = grid[pathR];
                if (pRow && pRow.charAt(ctrC) !== '.') {
                    grid[pathR] = pRow.slice(0, ctrC) + '.' + pRow.slice(ctrC + 1);
                }
            }
            if (kind === 'event') {
                var evPoi = _resolveTileObjectPoi(targetId);
                encounters = [
                    { id: targetId || 'event_focus', col: ctrC, row: ctrR, category: evPoi[0], title: evPoi[1] },
                ];
            } else {
                encounters = [
                    { id: 'cache_' + targetId, col: ctrC, row: ctrR, category: 'loot', title: 'Vestígio para Vasculhar' },
                    { id: 'shrine_' + targetId, col: Math.max(3, ctrC - 4), row: Math.max(2, ctrR - 3), category: 'lore', title: 'Marco Antigo', repeatable: true },
                    { id: 'hazard_' + targetId, col: Math.min(cols - 4, ctrC + 4), row: Math.max(2, ctrR - 2), category: 'hazard', title: 'Terreno Instável' },
                ];
            }
        }

        var biome3d = _BIOME_TO_3D[biomeKey] || 'plains';
        var weatherFx = indoor ? 'clear'
            : (weatherKey === 'storm' && (biomeKey === 'desert' || biomeKey === 'badlands') ? 'sand'
            : (weatherKey === 'storm' && biomeKey === 'volcanic' ? 'embers'
            : (biomeKey === 'volcanic' && weatherKey === 'clear' ? 'embers' : weatherKey)));

        var elevationMap = {}, obstacleMap = {}, difficultMap = {}, surfaces = [], lights = [], blockers = {};
        for (var r = 0; r < Math.min(rows, grid.length); r++) {
            var line = grid[r];
            for (var c = 0; c < Math.min(cols, line.length); c++) {
                var hk = c + ',' + r;
                var info = _classifyTile(line.charAt(c), biomeKey, weatherKey);
                if (info[0] !== 0) elevationMap[hk] = { elevation: info[0] };
                if (info[1]) {
                    obstacleMap[hk] = info[1];
                    if (info[1].cover === 'total') blockers[hk] = true;
                    if (info[1].obstacle_kind === 'brazier') lights.push([c, r, 3, 5]);
                    if (info[1].obstacle_kind === 'arcane_crystal') lights.push([c, r, 2, 4]);
                }
                if (info[2]) difficultMap[hk] = info[2];
                if (info[3]) surfaces.push({ col: c, row: r, type: info[3] });
                else if (!indoor && weatherKey === 'rain' && line.charAt(c) === '.' && ((c * 17 + r * 31) % 19 === 0)) {
                    difficultMap[hk] = { kind: 'mud' };
                }
            }
        }
        if (restHex && restHex.col != null && restHex.row != null
            && typeof restHex.col !== 'boolean' && typeof restHex.row !== 'boolean') {
            var _rrc = Number(restHex.col), _rrr = Number(restHex.row);
            if (isFinite(_rrc) && isFinite(_rrr)) {
                var rc = Math.floor(_rrc), rr = Math.floor(_rrr);
                if (rc >= 0 && rc < cols && rr >= 0 && rr < rows) {
                    obstacleMap[rc + ',' + rr] = { name: 'Fogueira Segura', cover: 'half', obstacle_kind: 'brazier', labelText: 'Descanso' };
                    lights.push([rc, rr, 3, 6]);
                }
            }
        }
        if (!obstacleMap[spawnC + ',' + spawnR]) {
            obstacleMap[spawnC + ',' + spawnR] = { name: 'Saída', cover: 'half', obstacle_kind: 'exit_portal', labelText: 'Saída' };
        }

        var cleared = (kind === 'dungeon' && typeof global._getDungeonClearedList === 'function')
            ? global._getDungeonClearedList(targetId) : [];
        var clearedSet = {};
        for (var ci = 0; ci < cleared.length; ci++) clearedSet[cleared[ci]] = true;
        var evMet = (S.eventsMet || S.events_met || {});
        for (var emk in evMet) {
            if (Object.prototype.hasOwnProperty.call(evMet, emk) && typeof evMet[emk] !== 'boolean' && Number(evMet[emk] || 0) > 0) {
                clearedSet[emk] = true;
            }
        }

        var _rawMhp = p.mhp != null ? p.mhp : p.hpMax;
        var _pMhp = (typeof _rawMhp !== 'boolean' && _rawMhp != null && isFinite(Number(_rawMhp)))
            ? Math.max(1, Math.floor(Number(_rawMhp))) : 20;
        var _rawHp = p.hp;
        var _pHp = (typeof _rawHp !== 'boolean' && _rawHp != null && isFinite(Number(_rawHp)))
            ? Math.max(0, Math.floor(Number(_rawHp))) : _pMhp;
        var _playerCls = String(p.cls || p.char_class || 'Guerreiro');
        var _pImgsSelf = _resolveClsPortrait(_playerCls);
        var units = [{
            uid: 'player_self', utype: 'player',
            name: String(p.name || 'Aventureiro').slice(0, 22),
            cls: _playerCls,
            col: spawnC, row: spawnR,
            hp: _pHp, mhp: _pMhp,
            alive: _pHp > 0, isDead: _pHp <= 0,
            portraitUrl: (p.portrait && String(p.portrait).trim()) ? String(p.portrait) : _pImgsSelf.url,
            portraitFallbackUrl: _pImgsSelf.fallback,
        }];
        // Exibe companheiros ativos da comitiva ao lado do personagem (igual ao Combat2)
        var _allies = Array.isArray(S.companions) ? S.companions
            : (Array.isArray(S.party) ? S.party : (Array.isArray(p.party) ? p.party : []));
        var _allyOffsets = [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [0, 1]];
        var _allyPlaced = 0;
        for (var ai = 0; ai < _allies.length && _allyPlaced < 3; ai++) {
            var al = _allies[ai];
            if (!al || typeof al !== 'object') continue;
            var alAlive = al.alive !== false && al.status !== 'dead' && !al.dead && (typeof al.hp !== 'number' || al.hp > 0);
            if (!alAlive) continue;
            var alCls = String(al.cls || al.char_class || al.character_class || al.class || 'Guerreiro');
            var alImgs = _resolveClsPortrait(alCls);
            var ac = spawnC, ar = spawnR;
            for (var oi = 0; oi < _allyOffsets.length; oi++) {
                var tc = spawnC + _allyOffsets[oi][0];
                var tr = spawnR + _allyOffsets[oi][1];
                if (tc < 0 || tc >= cols || tr < 0 || tr >= rows) continue;
                var trStr = grid[tr] || '';
                var tCh = trStr.charAt(tc);
                if (tCh === '#' || tCh === 'M' || tCh === 'L') continue;
                var tHk = tc + ',' + tr;
                if (obstacleMap[tHk] && obstacleMap[tHk].cover === 'total') continue;
                var taken = false;
                for (var tu = 0; tu < units.length; tu++) {
                    if (units[tu].col === tc && units[tu].row === tr) { taken = true; break; }
                }
                if (!taken) { ac = tc; ar = tr; break; }
            }
            if (ac === spawnC && ar === spawnR) continue;
            var alMhp = (typeof al.mhp === 'number' && al.mhp > 0) ? al.mhp : ((typeof al.max_hp === 'number' && al.max_hp > 0) ? al.max_hp : 20);
            var alHp = (typeof al.hp === 'number') ? Math.max(0, al.hp) : alMhp;
            units.push({
                uid: 'ally_' + String(al.id || al.npc_id || _allyPlaced),
                utype: 'ally',
                name: String(al.name || 'Aliado').slice(0, 22),
                cls: alCls,
                col: ac, row: ar,
                hp: alHp, mhp: alMhp,
                alive: alHp > 0, isDead: alHp <= 0,
                portraitUrl: (al.portrait && String(al.portrait).trim()) ? String(al.portrait) : alImgs.url,
                portraitFallbackUrl: alImgs.fallback,
            });
            _allyPlaced++;
        }
        var markers = [];
        var clearedCount = 0;
        var _occTiles = {};
        _occTiles[spawnC + ',' + spawnR] = true;
        if (kind === 'dungeon' && fm) {
            for (var oei = 0; oei < encounters.length; oei++) {
                var oe = encounters[oei];
                var _oec = oe.col != null ? oe.col : (oe._hex ? oe._hex[0] : Math.floor(cols / 2));
                var _oer = oe.row != null ? oe.row : (oe._hex ? oe._hex[1] : Math.floor(rows / 2));
                var _c0 = (typeof _oec !== 'boolean' && isFinite(Number(_oec))) ? Math.floor(Number(_oec)) : Math.floor(cols / 2);
                var _r0 = (typeof _oer !== 'boolean' && isFinite(Number(_oer))) ? Math.floor(Number(_oer)) : Math.floor(rows / 2);
                if (_r0 >= 0 && _r0 < grid.length && _c0 >= 0 && _c0 < grid[_r0].length) {
                    var _ch0 = grid[_r0].charAt(_c0);
                    if (_ch0 !== '#' && _ch0 !== 'M' && _ch0 !== 'L') _occTiles[_c0 + ',' + _r0] = true;
                }
            }
        }
        for (var ei = 0; ei < encounters.length; ei++) {
            var enc = encounters[ei];
            var _srcEc = enc.col != null ? enc.col : (enc._hex ? enc._hex[0] : 5);
            var _srcEr = enc.row != null ? enc.row : (enc._hex ? enc._hex[1] : 5);
            var rawEc = (typeof _srcEc === 'boolean') ? NaN : Number(_srcEc);
            var rawEr = (typeof _srcEr === 'boolean') ? NaN : Number(_srcEr);
            var ec = Math.max(0, Math.min(cols - 1, isFinite(rawEc) ? Math.floor(rawEc) : Math.floor(cols / 2)));
            var er = Math.max(0, Math.min(rows - 1, isFinite(rawEr) ? Math.floor(rawEr) : Math.floor(rows / 2)));
            if (kind === 'dungeon' && fm) {
                var _useOcc = _occTiles;
                var _ownOk = er >= 0 && er < grid.length && ec >= 0 && ec < grid[er].length
                    && grid[er].charAt(ec) !== '#' && grid[er].charAt(ec) !== 'M' && grid[er].charAt(ec) !== 'L'
                    && !(ec === spawnC && er === spawnR);
                if (_ownOk) {
                    _useOcc = {};
                    for (var _ok in _occTiles) {
                        if (Object.prototype.hasOwnProperty.call(_occTiles, _ok) && _ok !== (ec + ',' + er)) _useOcc[_ok] = true;
                    }
                }
                var _wenc = _ensureWalkableSpawn(grid, cols, rows, ec, er, _useOcc);
                ec = _wenc[0];
                er = _wenc[1];
                _occTiles[ec + ',' + er] = true;
            }
            var eid = String(enc.id || ('enc_' + ei));
            var cat = String(enc.category || 'event').toLowerCase();
            var isClr = !!clearedSet[eid];
            if (isClr && !enc.repeatable) clearedCount++;
            var ehk = ec + ',' + er;
            var eidLow = eid.toLowerCase();
            var tLow = String(enc.title || '').toLowerCase();
            var isCamp = (cat === 'camp' || cat === 'rest' || eidLow.indexOf('campfire') >= 0 || tLow.indexOf('fogueira') >= 0);
            var isBoss = (cat === 'boss' || eidLow.indexOf('throne') >= 0 || eidLow.indexOf('boss') >= 0);
            if (cat === 'combat' || cat === 'boss' || cat === 'ambush' || cat === 'danger') {
                var _eImgs = _resolveEnemyPortrait(enc.title || eid, isBoss);
                units.push({
                    uid: 'enc_' + eid, utype: 'enemy', name: String(enc.title || eid).slice(0, 22),
                    cls: isBoss ? 'Boss' : 'Inimigo', col: ec, row: er,
                    hp: isClr ? 0 : (isBoss ? 100 : 30), mhp: isBoss ? 100 : 30, alive: !isClr, isDead: isClr, isBoss: isBoss,
                    portraitUrl: _eImgs.url,
                    portraitFallbackUrl: _eImgs.fallback,
                });
            } else if (isCamp) {
                if (!(obstacleMap[ehk] && obstacleMap[ehk].labelText === 'Descanso')) {
                    obstacleMap[ehk] = {
                        name: enc.title || 'Fogueira', cover: 'half',
                        obstacle_kind: 'brazier', labelText: 'Fogueira',
                    };
                }
                var _dupL = false;
                for (var _li = 0; _li < lights.length; _li++) {
                    if (lights[_li][0] === ec && lights[_li][1] === er && lights[_li][2] === 3 && lights[_li][3] === 6) {
                        _dupL = true;
                        break;
                    }
                }
                if (!_dupL) lights.push([ec, er, 3, 6]);
            } else if (cat === 'loot' || cat === 'treasure' || cat === 'cache') {
                obstacleMap[ehk] = {
                    name: isClr ? 'Baú Saqueado' : (enc.title || 'Tesouro'), cover: 'half',
                    obstacle_kind: isClr ? 'looted_chest' : 'loot_chest', destroyed: isClr,
                    labelText: isClr ? 'Baú Saqueado' : 'Tesouro',
                };
            } else if (cat === 'trap' || cat === 'hazard') {
                obstacleMap[ehk] = {
                    name: isClr ? 'Perigo Contido' : (enc.title || 'Perigo'), cover: 'half',
                    obstacle_kind: isClr ? 'crate' : 'trap_hazard', destroyed: isClr,
                    labelText: isClr ? 'Contido' : 'Perigo',
                };
                if (!isClr) difficultMap[ehk] = { hazard_kind: 'damage', kind: 'trap' };
            } else if (cat === 'lore' || cat === 'shrine' || cat === 'puzzle' || cat === 'mystery' || cat === 'discovery') {
                obstacleMap[ehk] = {
                    name: enc.title || 'Marco', cover: 'half',
                    obstacle_kind: 'shrine', labelText: (cat === 'lore' || cat === 'discovery') ? 'Marco' : 'Santuário',
                };
            } else {
                obstacleMap[ehk] = {
                    name: isClr ? 'Local Vasculhado' : (enc.title || 'Evento'), cover: 'half',
                    obstacle_kind: isClr ? 'looted_chest' : 'arcane_crystal', destroyed: isClr,
                    labelText: isClr ? 'Resolvido' : 'Evento',
                };
            }
            markers.push({
                id: eid, col: ec, row: er, category: cat, title: enc.title || eid,
                cleared: isClr, repeatable: !!enc.repeatable, _raw: enc,
            });
        }

        var condsRaw = Array.isArray(S.conditions) ? S.conditions : (Array.isArray(p.conditions) ? p.conditions : []);
        var isBlinded = false;
        for (var cdi = 0; cdi < condsRaw.length; cdi++) {
            var cnm = String(condsRaw[cdi] || '').toLowerCase();
            if (cnm === 'blinded' || cnm === 'cego') { isBlinded = true; break; }
        }
        var ambientDark = indoor || dayPhase === 'night' || dayPhase === 'late_night';
        var ambientDim = !indoor && (dayPhase === 'dawn' || dayPhase === 'dusk');
        if (ambientDark && !isBlinded) {
            if (hasTorch) lights.push([spawnC, spawnR, darkvision ? 4 : 3, darkvision ? 8 : 6]);
            else if (!darkvision) lights.push([spawnC, spawnR, 2, 4]);
        }
        var _rawExh = S.exhaustion != null ? S.exhaustion : p.exhaustion;
        var exhLvl = (typeof _rawExh !== 'boolean' && _rawExh != null && isFinite(Number(_rawExh)))
            ? Math.max(0, Math.floor(Number(_rawExh))) : 0;
        var wxRad = indoor ? 99 : ((weatherKey === 'fog' || weatherKey === 'storm' || weatherKey === 'snow') ? 5 : 9);
        if (exhLvl >= 3) wxRad = Math.min(wxRad, 4);
        var visionMap = {};
        for (var vr = 0; vr < rows; vr++) {
            for (var vc = 0; vc < cols; vc++) {
                var vhk = vc + ',' + vr;
                var dp = _hexDist(spawnC, spawnR, vc, vr);
                var vis, dim;
                if (isBlinded) {
                    vis = dp <= 1;
                    dim = false;
                } else {
                    var hasLos = _hasLineOfSight(spawnC, spawnR, vc, vr, blockers);
                    var litB = false, litD = false;
                    for (var li = 0; li < lights.length; li++) {
                        var dl = _hexDist(lights[li][0], lights[li][1], vc, vr);
                        if (dl <= lights[li][2]) { litB = true; break; }
                        if (dl <= lights[li][3]) litD = true;
                    }
                    if (!ambientDark && !ambientDim) { vis = hasLos && dp <= wxRad; dim = hasLos && !vis && dp <= wxRad + 2; }
                    else if (ambientDim) { vis = hasLos && (litB || (darkvision && dp <= wxRad)); dim = hasLos && !vis && dp <= Math.max(wxRad, 7); }
                    else { vis = hasLos && litB && dp <= wxRad; dim = hasLos && !vis && (litD || (darkvision && dp <= Math.max(7, wxRad))); }
                }
                visionMap[vhk] = { visible: !!vis, dim: !!(dim && !vis), isEdge: !!(vis || dim) && dp >= Math.max(3, wxRad - 1) };
            }
        }

        var visionMode = (ambientDark && darkvision && !isBlinded) ? 'darkvision' : ((isBlinded || (!indoor && weatherKey === 'fog')) ? 'obscured' : 'normal');
        return {
            cols: cols, rows: rows, biome: biome3d, weather: weatherFx,
            dayPhase: dayPhase, indoor: indoor, visionMode: visionMode, hideObjectHp: true,
            activeUid: 'player_self', playerUid: 'player_self', showTacticalLayer: true,
            combatKey: 'scene3d:' + kind + ':' + mapId + ':' + targetId,
            terrainSig: 's3d-local:' + kind + ':' + mapId + ':' + targetId + ':' + dayPhase + ':' + weatherKey + ':' + clearedCount + ':' + (hasTorch ? 't' : 'n') + (isBlinded ? 'b' : 'v') + (darkvision ? 'd' : 's') + exhLvl,
            elevationMap: elevationMap, obstacleMap: obstacleMap, difficultMap: difficultMap,
            surfaces: surfaces, partyVisionMap: visionMap, units: units,
            meta: {
                kind: kind, map_id: mapId, target_id: targetId, title: title,
                day_phase: dayPhase, day_phase_label: _DAY_PHASE_PT[dayPhase] || 'Dia',
                weather: weatherKey, weather_label: _WEATHER_PT[weatherKey] || 'Limpo',
                light_label: ambientDark ? 'Escuridão' : (ambientDim ? 'Penumbra' : 'Luz Plena'),
                obscurement_label: isBlinded ? 'Visão Bloqueada'
                    : ((!indoor && weatherKey === 'fog') ? 'Levemente Ofuscado (Névoa)'
                    : ((ambientDark && darkvision && !hasTorch) ? 'Visão no Escuro (sem tocha · tons de cinza)'
                    : ((ambientDark && darkvision) ? 'Visão no Escuro (tons de cinza)'
                    : ((ambientDark && !hasTorch) ? 'Escuridão (sem fonte de luz)'
                    : (ambientDark || ambientDim ? 'Levemente Ofuscado' : 'Visibilidade Clara'))))),
                darkvision: darkvision, indoor: indoor, boss: boss,
                cleared_count: clearedCount, total_encounters: encounters.length, markers: markers,
            },
        };
    }

    function _fetchRemoteScene(opts) {
        if (global.__EXPLORE_MODE !== 'remote') return Promise.resolve(null);
        var tok = (typeof global._getExploreSessionToken === 'function' && global._getExploreSessionToken())
            || global.__EXPLORE_MOTOR_TOKEN || global.__EXPLORE_TOKEN || '';
        var base = String(global.__EXPLORE_API_BASE || '').replace(/\/$/, '');
        if (!tok || !base) return Promise.resolve(null);
        var authTok = global.__EXPLORE_TOKEN || tok;
        var headers = { 'Authorization': 'Bearer ' + authTok };
        if (global.Telegram && global.Telegram.WebApp && global.Telegram.WebApp.initData) {
            headers['X-Telegram-Init-Data'] = global.Telegram.WebApp.initData;
        }
        var url = base + '/api/exploracao/scene3d?token=' + encodeURIComponent(tok)
            + '&kind=' + encodeURIComponent(opts.kind || 'area')
            + '&id=' + encodeURIComponent(opts.id || '');
        return fetch(url, { headers: headers }).then(function (r) {
            return r.ok ? r.json() : null;
        }).then(function (d) {
            return (d && d.ok && d.scene) ? d.scene : null;
        }).catch(function () {
            return null;
        });
    }

    var _activeStripEl = null;
    var _exploredSet = {};
    var _turnState = null;
    var _isWalking = false;

    function _oddqNeighbors(c, r, cols, rows) {
        var dirs = (c & 1) === 1
            ? [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]]
            : [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
        var out = [];
        for (var i = 0; i < dirs.length; i++) {
            var nc = c + dirs[i][0], nr = r + dirs[i][1];
            if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) out.push([nc, nr]);
        }
        return out;
    }

    function _posStorageKey(scene) {
        var m = (scene && scene.meta) || {};
        if (m.kind !== 'dungeon' || !m.target_id) return '';
        var p = (global.S && global.S.player) || {};
        var cid = String(p.char_id || p.id || global.__EXPLORE_USER_ID || 'shared').replace(/[^a-zA-Z0-9_-]/g, '_');
        return 'vld_dg3d_pos_' + cid + '_' + String(m.target_id).replace(/[^a-zA-Z0-9_-]/g, '_');
    }

    function _savePos(scene, col, row) {
        var k = _posStorageKey(scene);
        if (!k) return;
        try { localStorage.setItem(k, JSON.stringify({ col: col, row: row })); } catch (_) {}
    }

    function _loadPos(scene) {
        var k = _posStorageKey(scene);
        if (!k) return null;
        try {
            var raw = localStorage.getItem(k);
            if (!raw) return null;
            var obj = JSON.parse(raw);
            if (obj && typeof obj.col === 'number' && typeof obj.row === 'number' && isFinite(obj.col) && isFinite(obj.row)) {
                return { col: Math.floor(obj.col), row: Math.floor(obj.row) };
            }
        } catch (_) {}
        return null;
    }

    function _getSelfUnit(scene) {
        var units = (scene && scene.units) || [];
        for (var i = 0; i < units.length; i++) {
            if (units[i] && units[i].uid === 'player_self') return units[i];
        }
        return null;
    }

    function _isWalkableTile(scene, c, r, ignoreUid) {
        if (!scene) return false;
        if (c < 0 || c >= scene.cols || r < 0 || r >= scene.rows) return false;
        var hk = c + ',' + r;
        var obs = scene.obstacleMap && scene.obstacleMap[hk];
        if (obs && !obs.destroyed && obs.cover === 'total') return false;
        var dif = scene.difficultMap && scene.difficultMap[hk];
        if (dif && dif.kind === 'lava') return false;
        var units = scene.units || [];
        for (var i = 0; i < units.length; i++) {
            var u = units[i];
            if (!u || !u.alive || u.isDead) continue;
            if (ignoreUid && u.uid === ignoreUid) continue;
            if (u.col === c && u.row === r) return false;
        }
        return true;
    }

    function _stepCost(scene, c, r) {
        var dif = scene.difficultMap && scene.difficultMap[c + ',' + r];
        if (dif && (dif.kind === 'mud' || dif.kind === 'water')) return 2;
        return 1;
    }

    function _computeReachableMap(scene, sc, sr, budget) {
        var reach = {};
        if (!scene || budget <= 0) return reach;
        var dist = {};
        var sk = sc + ',' + sr;
        dist[sk] = 0;
        var open = [{ c: sc, r: sr, g: 0 }];
        while (open.length > 0) {
            var bestIdx = 0;
            for (var oi = 1; oi < open.length; oi++) {
                if (open[oi].g < open[bestIdx].g) bestIdx = oi;
            }
            var cur = open.splice(bestIdx, 1)[0];
            if (cur.g > budget) continue;
            var nbs = _oddqNeighbors(cur.c, cur.r, scene.cols, scene.rows);
            for (var ni = 0; ni < nbs.length; ni++) {
                var nc = nbs[ni][0], nr = nbs[ni][1];
                if (!_isWalkableTile(scene, nc, nr, 'player_self')) continue;
                var ng = cur.g + _stepCost(scene, nc, nr);
                if (ng > budget) continue;
                var nk = nc + ',' + nr;
                if (dist[nk] === undefined || ng < dist[nk]) {
                    dist[nk] = ng;
                    reach[nk] = ng;
                    open.push({ c: nc, r: nr, g: ng });
                }
            }
        }
        return reach;
    }

    function _findHexPath(scene, sc, sr, tc, tr, maxCost, allowEndOccupied, moverUid) {
        if (!scene) return null;
        if (sc === tc && sr === tr) return [{ col: sc, row: sr, cost: 0 }];
        var sk = sc + ',' + sr;
        var tk = tc + ',' + tr;
        var dist = {};
        var prev = {};
        dist[sk] = 0;
        var open = [{ c: sc, r: sr, g: 0, f: _hexDist(sc, sr, tc, tr) }];
        var found = false;
        while (open.length > 0) {
            var bi = 0;
            for (var oi = 1; oi < open.length; oi++) {
                if (open[oi].f < open[bi].f) bi = oi;
            }
            var cur = open.splice(bi, 1)[0];
            var ck = cur.c + ',' + cur.r;
            if (ck === tk) { found = true; break; }
            var nbs = _oddqNeighbors(cur.c, cur.r, scene.cols, scene.rows);
            for (var ni = 0; ni < nbs.length; ni++) {
                var nc = nbs[ni][0], nr = nbs[ni][1];
                var nk = nc + ',' + nr;
                var isGoal = (nk === tk);
                if (!(isGoal && allowEndOccupied) && !_isWalkableTile(scene, nc, nr, moverUid)) continue;
                var ng = cur.g + _stepCost(scene, nc, nr);
                if (maxCost != null && ng > maxCost) continue;
                if (dist[nk] === undefined || ng < dist[nk]) {
                    dist[nk] = ng;
                    prev[nk] = cur.c + ',' + cur.r;
                    open.push({ c: nc, r: nr, g: ng, f: ng + _hexDist(nc, nr, tc, tr) });
                }
            }
        }
        if (!found) return null;
        var rev = [];
        var key = tk;
        while (key) {
            var pts = key.split(',');
            rev.push({ col: parseInt(pts[0], 10), row: parseInt(pts[1], 10), cost: dist[key] || 0 });
            key = prev[key];
        }
        rev.reverse();
        return rev;
    }

    function _recomputeLiveVision(scene, pc, pr) {
        if (!scene) return;
        var m = scene.meta || {};
        var blockers = {};
        var lights = [];
        var obsMap = scene.obstacleMap || {};
        for (var hk in obsMap) {
            if (!Object.prototype.hasOwnProperty.call(obsMap, hk)) continue;
            var ob = obsMap[hk];
            if (!ob || ob.destroyed) continue;
            var pts = hk.split(',');
            var oc = parseInt(pts[0], 10), or = parseInt(pts[1], 10);
            if (ob.cover === 'total') blockers[hk] = true;
            if (ob.obstacle_kind === 'brazier') lights.push([oc, or, 3, 6]);
            else if (ob.obstacle_kind === 'arcane_crystal') lights.push([oc, or, 2, 4]);
        }
        var darkvision = !!m.darkvision;
        var hasTorch = _hasLightSource();
        var indoor = !!scene.indoor;
        var dayPhase = String(scene.dayPhase || m.day_phase || 'day').toLowerCase();
        var weatherKey = String(m.weather || scene.weather || 'clear').toLowerCase();
        var ambientDark = indoor || dayPhase === 'night' || dayPhase === 'late_night';
        var ambientDim = !indoor && (dayPhase === 'dawn' || dayPhase === 'dusk');
        if (ambientDark) {
            if (hasTorch) lights.push([pc, pr, darkvision ? 4 : 3, darkvision ? 8 : 6]);
            else if (!darkvision) lights.push([pc, pr, 2, 4]);
        }
        var wxRad = indoor ? 99 : ((weatherKey === 'fog' || weatherKey === 'storm' || weatherKey === 'snow') ? 5 : 9);
        var vmap = {};
        for (var vr = 0; vr < scene.rows; vr++) {
            for (var vc = 0; vc < scene.cols; vc++) {
                var vhk = vc + ',' + vr;
                var dp = _hexDist(pc, pr, vc, vr);
                var hasLos = _hasLineOfSight(pc, pr, vc, vr, blockers);
                var litB = false, litD = false;
                for (var li = 0; li < lights.length; li++) {
                    var dl = _hexDist(lights[li][0], lights[li][1], vc, vr);
                    if (dl <= lights[li][2]) { litB = true; break; }
                    if (dl <= lights[li][3]) litD = true;
                }
                var vis = false, dim = false;
                if (!ambientDark && !ambientDim) { vis = hasLos && dp <= wxRad; dim = hasLos && !vis && dp <= wxRad + 2; }
                else if (ambientDim) { vis = hasLos && (litB || (darkvision && dp <= wxRad)); dim = hasLos && !vis && dp <= Math.max(wxRad, 7); }
                else { vis = hasLos && litB && dp <= wxRad; dim = hasLos && !vis && (litD || (darkvision && dp <= Math.max(7, wxRad))); }
                if (vis || dim) _exploredSet[vhk] = true;
                if (!vis && !dim && _exploredSet[vhk]) dim = true;
                vmap[vhk] = { visible: !!vis, dim: !!(dim && !vis), isEdge: !!(vis || dim) && dp >= Math.max(3, wxRad - 1) };
            }
        }
        scene.partyVisionMap = vmap;
    }

    function _visibleEnemies(scene) {
        var selfU = _getSelfUnit(scene);
        if (!selfU || !scene) return [];
        var vm = scene.partyVisionMap || {};
        var blockers = {};
        var obsMap = scene.obstacleMap || {};
        for (var hk in obsMap) {
            if (Object.prototype.hasOwnProperty.call(obsMap, hk) && obsMap[hk] && !obsMap[hk].destroyed && obsMap[hk].cover === 'total') {
                blockers[hk] = true;
            }
        }
        var out = [];
        var units = scene.units || [];
        for (var i = 0; i < units.length; i++) {
            var u = units[i];
            if (!u || u.utype !== 'enemy' || !u.alive || u.isDead) continue;
            var d = _hexDist(selfU.col, selfU.row, u.col, u.row);
            var seen = !!(vm[u.col + ',' + u.row] && vm[u.col + ',' + u.row].visible);
            if ((seen || d <= 5) && d <= 7 && _hasLineOfSight(selfU.col, selfU.row, u.col, u.row, blockers)) {
                out.push(u);
            }
        }
        return out;
    }

    function _markerForEnemy(scene, enemyUnit) {
        if (!scene || !enemyUnit) return null;
        var rawId = String(enemyUnit.uid || '').replace(/^enc_/, '');
        var markers = (scene.meta && scene.meta.markers) || [];
        for (var i = 0; i < markers.length; i++) {
            if (markers[i] && markers[i].id === rawId) return markers[i];
        }
        return null;
    }

    function _refreshEnvStripAndReach(scene) {
        if (!scene) return;
        var selfU = _getSelfUnit(scene);
        var enemies = _visibleEnemies(scene);
        if (enemies.length > 0) {
            if (!_turnState || !_turnState.active) {
                _turnState = { active: true, round: 1, moveLeft: 6, maxMove: 6 };
            }
        } else {
            _turnState = { active: false, round: 0, moveLeft: 10, maxMove: 10 };
        }
        var moveBudget = _turnState.active ? _turnState.moveLeft : 10;
        scene.reachableMap = (selfU && !_isWalking) ? _computeReachableMap(scene, selfU.col, selfU.row, moveBudget) : {};

        if (_activeStripEl) {
            var meta = scene.meta || {};
            var progChip = (meta.kind === 'dungeon' && Number(meta.total_encounters || 0) > 0)
                ? ('<span style="margin-left:auto;color:#ffd685;font-weight:700;">' + Number(meta.cleared_count || 0) + '/' + Number(meta.total_encounters || 0) + '</span>')
                : '';
            if (_turnState.active) {
                _activeStripEl.innerHTML = ''
                    + '<span style="color:#fca5a5;font-weight:700;">◆ TURNO ' + _turnState.round + ' · Mov: ' + _turnState.moveLeft + '/' + _turnState.maxMove + '</span>'
                    + '<button type="button" id="es3d-end-turn-btn" style="margin-left:auto;min-height:30px;padding:2px 10px;border-radius:4px;border:1px solid #c4953a;background:linear-gradient(180deg,#4a361a,#2a1e0e);color:#ffe89e;font-family:Cinzel,serif;font-size:11px;font-weight:700;cursor:pointer;touch-action:manipulation;">Encerrar Turno</button>';
                var etb = document.getElementById('es3d-end-turn-btn');
                if (etb) etb.onclick = function () { _runEnemyTurn(scene); };
            } else {
                _activeStripEl.innerHTML = '<span>◆ ' + _esc(meta.day_phase_label || 'Dia') + ' · ' + _esc(meta.weather_label || 'Limpo') + ' · ' + _esc(meta.light_label || 'Luz Plena') + '</span>' + progChip;
            }
        }
        if (global.Combat2Scene3D && typeof global.Combat2Scene3D.syncState === 'function') {
            global.Combat2Scene3D.syncState(scene);
        }
    }

    function _runEnemyTurn(scene) {
        if (_isWalking || !_turnState || !_turnState.active || !scene) return;
        var selfU = _getSelfUnit(scene);
        if (!selfU) return;
        var enemies = _visibleEnemies(scene);
        if (!enemies.length) {
            _refreshEnvStripAndReach(scene);
            return;
        }
        _isWalking = true;
        if (global.Combat2Scene3D && typeof global.Combat2Scene3D.setMovementPathPreview === 'function') {
            global.Combat2Scene3D.setMovementPathPreview(null);
        }
        var engagedEnemy = null;
        var idx = 0;

        function _nextEnemy() {
            if (!_activeScene || _activeScene !== scene) { _isWalking = false; return; }
            if (idx >= enemies.length || engagedEnemy) {
                _isWalking = false;
                if (engagedEnemy) {
                    var mkE = _markerForEnemy(scene, engagedEnemy);
                    if (mkE && typeof _activeOnInteract === 'function') {
                        _updateInfoBar(_activeInfoEl, '<strong>◆ ' + _esc(engagedEnemy.name) + ' avançou para combate!</strong>');
                        setTimeout(function () {
                            if (_activeScene === scene && typeof _activeOnInteract === 'function') _activeOnInteract(mkE);
                        }, 360);
                        return;
                    }
                }
                _turnState.round += 1;
                _turnState.moveLeft = _turnState.maxMove;
                _refreshEnvStripAndReach(scene);
                return;
            }
            var en = enemies[idx++];
            var dNow = _hexDist(en.col, en.row, selfU.col, selfU.row);
            if (dNow <= 1) { engagedEnemy = en; _nextEnemy(); return; }
            var ePath = _findHexPath(scene, en.col, en.row, selfU.col, selfU.row, 24, true, en.uid);
            if (!ePath || ePath.length < 2) { _nextEnemy(); return; }
            var steps = ePath.slice(1, Math.min(3, ePath.length));
            var sIdx = 0;
            function _stepEn() {
                if (!_activeScene || _activeScene !== scene) { _isWalking = false; return; }
                if (sIdx >= steps.length) {
                    if (_hexDist(en.col, en.row, selfU.col, selfU.row) <= 1) engagedEnemy = en;
                    _nextEnemy();
                    return;
                }
                var nxt = steps[sIdx++];
                if (nxt.col === selfU.col && nxt.row === selfU.row) {
                    engagedEnemy = en;
                    _nextEnemy();
                    return;
                }
                en.col = nxt.col;
                en.row = nxt.row;
                var mkStep = _markerForEnemy(scene, en);
                if (mkStep) { mkStep.col = nxt.col; mkStep.row = nxt.row; }
                if (global.Combat2Scene3D && typeof global.Combat2Scene3D.animateStep === 'function') {
                    global.Combat2Scene3D.animateStep(en.uid, nxt.col, nxt.row, 210);
                }
                setTimeout(_stepEn, 230);
            }
            _stepEn();
        }
        _nextEnemy();
    }

    function _walkPath(scene, path, onDone) {
        if (!scene || !path || path.length < 2 || _isWalking) {
            if (typeof onDone === 'function') onDone();
            return;
        }
        var selfU = _getSelfUnit(scene);
        if (!selfU) return;
        _isWalking = true;
        if (global.Combat2Scene3D && typeof global.Combat2Scene3D.setMovementPathPreview === 'function') {
            global.Combat2Scene3D.setMovementPathPreview(null);
        }
        var allies = (scene.units || []).filter(function (u) { return u && u.utype === 'ally' && u.alive && !u.isDead; });
        var stepIdx = 1;
        var stepDur = 195;

        function _advance() {
            if (!_activeScene || _activeScene !== scene) { _isWalking = false; return; }
            if (stepIdx >= path.length) {
                _isWalking = false;
                _savePos(scene, selfU.col, selfU.row);
                _refreshEnvStripAndReach(scene);
                if (typeof onDone === 'function') onDone();
                return;
            }
            var prevCol = selfU.col, prevRow = selfU.row;
            var nxt = path[stepIdx++];
            var stepCost = _stepCost(scene, nxt.col, nxt.row);
            selfU.col = nxt.col;
            selfU.row = nxt.row;
            if (_turnState && _turnState.active) {
                _turnState.moveLeft = Math.max(0, _turnState.moveLeft - stepCost);
            }
            if (global.Combat2Scene3D && typeof global.Combat2Scene3D.animateStep === 'function') {
                global.Combat2Scene3D.animateStep('player_self', nxt.col, nxt.row, stepDur);
            }
            // Move companheiros em fila logo atras do personagem
            var trailC = prevCol, trailR = prevRow;
            for (var ai = 0; ai < allies.length; ai++) {
                var al = allies[ai];
                var oldC = al.col, oldR = al.row;
                if (_isWalkableTile(scene, trailC, trailR, al.uid)) {
                    al.col = trailC;
                    al.row = trailR;
                    if (global.Combat2Scene3D && typeof global.Combat2Scene3D.animateStep === 'function') {
                        global.Combat2Scene3D.animateStep(al.uid, trailC, trailR, stepDur);
                    }
                    trailC = oldC;
                    trailR = oldR;
                }
            }
            _recomputeLiveVision(scene, selfU.col, selfU.row);
            if (global.Combat2Scene3D && typeof global.Combat2Scene3D.syncState === 'function') {
                global.Combat2Scene3D.syncState(scene);
            }
            if (global.Combat2Scene3D && typeof global.Combat2Scene3D.focusCoord === 'function') {
                global.Combat2Scene3D.focusCoord(selfU.col, selfU.row);
            }
            // Se um monstro entrar no campo de visao durante marcha livre, entra em modo tatico e para
            var wasInTurn = !!(_turnState && _turnState.active);
            var spotted = _visibleEnemies(scene);
            if (!wasInTurn && spotted.length > 0) {
                _turnState = { active: true, round: 1, moveLeft: 6, maxMove: 6 };
                _isWalking = false;
                _savePos(scene, selfU.col, selfU.row);
                _refreshEnvStripAndReach(scene);
                _updateInfoBar(_activeInfoEl, '<strong>◆ Ameaça à vista: ' + _esc(spotted[0].name) + '</strong><div style="font-size:11px;color:#fca5a5;margin-top:2px;">Modo tático ativado · Movimento por turnos (6 hexágonos)</div>');
                return;
            }
            setTimeout(_advance, stepDur + 20);
        }
        _advance();
    }

    function _updateInfoBar(infoEl, html) {
        if (!infoEl) return;
        infoEl.innerHTML = html;
    }

    function _handleSelection(col, row, uid) {
        if (!_activeScene || !_activeInfoEl || _isWalking) return;
        var m = _activeScene.meta || {};
        var selfU = _getSelfUnit(_activeScene);
        var markers = m.markers || [];
        var hitMarker = null;
        for (var i = 0; i < markers.length; i++) {
            var mk = markers[i];
            if ((uid && ('enc_' + mk.id) === uid) || (col != null && row != null && mk.col === col && mk.row === row)) {
                hitMarker = mk;
                break;
            }
        }
        var envLine = _esc((m.day_phase_label || 'Dia') + ' · ' + (m.weather_label || 'Limpo') + ' · ' + (m.obscurement_label || 'Visibilidade Clara'));
        if (hitMarker) {
            var distM = selfU ? _hexDist(selfU.col, selfU.row, hitMarker.col, hitMarker.row) : 0;
            var isEnemyMk = (hitMarker.category === 'combat' || hitMarker.category === 'boss' || hitMarker.category === 'ambush' || hitMarker.category === 'danger');
            var canAct = typeof _activeOnInteract === 'function' && (!hitMarker.cleared || hitMarker.repeatable);
            var showDirectBtn = canAct && (distM <= 1 || isEnemyMk);
            var btnHtml = showDirectBtn
                ? '<button type="button" id="es3d-act-btn" style="flex-shrink:0;min-height:44px;padding:6px 14px;border-radius:5px;border:1px solid #c4953a;background:linear-gradient(180deg,#3a2e22,#2a2218);color:#ffe89e;font-family:Cinzel,serif;font-size:12px;cursor:pointer;touch-action:manipulation;">' + (isEnemyMk ? 'Enfrentar' : 'Interagir') + '</button>'
                : '';
            var stTxt = hitMarker.cleared ? ' (Concluído)' : '';
            _updateInfoBar(_activeInfoEl, '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;"><div style="min-width:0;flex:1 1 160px;"><strong>◆ ' + _esc(hitMarker.title) + _esc(stTxt) + '</strong><div style="font-size:11px;color:#b8a78e;margin-top:2px;">' + (canAct && distM > 1 && !isEnemyMk ? 'Aproximando-se...' : envLine) + '</div></div>' + btnHtml + '</div>');
            var ab = document.getElementById('es3d-act-btn');
            if (ab) ab.onclick = function () { _activeOnInteract(hitMarker); };
            if (selfU && distM > 1 && !isEnemyMk) {
                var budgetM = (_turnState && _turnState.active) ? _turnState.moveLeft : 10;
                var mPath = _findHexPath(_activeScene, selfU.col, selfU.row, hitMarker.col, hitMarker.row, budgetM + 1, true, 'player_self');
                if (mPath && mPath.length > 2) {
                    mPath = mPath.slice(0, mPath.length - 1);
                    _walkPath(_activeScene, mPath, function () { _handleSelection(hitMarker.col, hitMarker.row, uid); });
                }
            }
            return;
        }
        if (col != null && row != null && selfU && !(col === selfU.col && row === selfU.row)) {
            var hkTap = col + ',' + row;
            var isReach = _activeScene.reachableMap && _activeScene.reachableMap[hkTap] != null;
            if (isReach) {
                var wBudget = (_turnState && _turnState.active) ? _turnState.moveLeft : 10;
                var wPath = _findHexPath(_activeScene, selfU.col, selfU.row, col, row, wBudget, false, 'player_self');
                if (wPath && wPath.length >= 2) {
                    _walkPath(_activeScene, wPath, function () {
                        var moved = wPath.length - 1;
                        _updateInfoBar(_activeInfoEl, '<strong>◆ Movimento concluído</strong><div style="font-size:11px;color:#b8a78e;margin-top:2px;">' + (moved === 1 ? '1 passo percorrido' : (moved + ' passos percorridos')) + ' · ' + envLine + '</div>');
                    });
                    return;
                }
            }
        }
        var hk = col + ',' + row;
        var obs = (_activeScene.obstacleMap && _activeScene.obstacleMap[hk]) || null;
        var dif = (_activeScene.difficultMap && _activeScene.difficultMap[hk]) || null;
        var lbl = obs ? (obs.labelText || obs.name || 'Obstáculo')
            : (dif ? (dif.kind === 'lava' ? 'Lava Ardente' : (dif.kind === 'trap' ? 'Terreno Perigoso' : 'Terreno Difícil'))
            : 'Terreno Livre');
        var hint = (_turnState && _turnState.active && _turnState.moveLeft <= 0)
            ? 'Sem movimento neste turno · Encerre o turno'
            : ((obs && obs.cover === 'total') ? 'Passagem bloqueada' : 'Toque em um hexágono iluminado para avançar');
        _updateInfoBar(_activeInfoEl, '<strong>◆ ' + _esc(lbl) + '</strong><div style="font-size:11px;color:#b8a78e;margin-top:2px;">' + _esc(hint) + ' · ' + envLine + '</div>');
    }

    function mountInto(hostEl, opts) {
        opts = opts || {};
        if (!hostEl) return Promise.resolve(false);
        hostEl.innerHTML = '<div style="flex:1;display:flex;align-items:center;justify-content:center;color:#d2be90;font-family:Cinzel,serif;font-size:13px;background:#100b08;">Carregando mapa 3D fixo...</div>';
        var mySeq = ++_mountSeq;
        _activeHost = hostEl;
        _activeOnInteract = opts.onInteract || null;

        return Promise.all([
            ensureRendererLoaded(),
            _fetchRemoteScene(opts),
        ]).then(function (results) {
            if (mySeq !== _mountSeq || _activeHost !== hostEl) return false;
            var ok = results[0];
            var scene = _hydrateSceneVisualParity(results[1] || buildLocalScenePayload(opts), opts);
            if (!ok || !global.Combat2Scene3D) {
                if (typeof console !== 'undefined' && console.error) {
                    console.error('[EXPLORE-3D] renderer unavailable after load');
                }
                hostEl.innerHTML = '<div style="flex:1;display:flex;align-items:center;justify-content:center;padding:16px;text-align:center;color:#c7b59d;font-size:13px;background:#100b08;">Tabuleiro 3D indisponível neste navegador. Ative a aceleração gráfica nas configurações e tente novamente.</div>';
                return false;
            }
            hostEl.innerHTML = ''
                + '<div id="es3d-viewport" style="position:relative;flex:1 1 auto;min-height:120px;width:100%;overflow:hidden;background:#0d0907;touch-action:none;"></div>'
                + '<div id="es3d-info" style="flex-shrink:0;padding:7px 10px;background:rgba(16,12,8,0.96);border-top:1px solid rgba(196,149,58,0.35);color:#f0e6d2;font-size:12px;text-align:left;min-height:42px;word-break:break-word;"></div>'
                + '<div style="flex-shrink:0;display:flex;flex-wrap:wrap;gap:8px;padding:6px 10px max(8px,env(safe-area-inset-bottom));background:#0d0907;border-top:1px solid rgba(196,149,58,0.2);justify-content:flex-end;">'
                + '  <button type="button" id="es3d-zoom-in" aria-label="Aproximar" style="min-width:44px;min-height:44px;padding:4px 12px;border-radius:4px;border:1px solid #4a3828;background:linear-gradient(180deg,#332a22,#2a2218);color:#ffe89e;font-family:Cinzel,serif;font-size:15px;cursor:pointer;touch-action:manipulation;">+</button>'
                + '  <button type="button" id="es3d-zoom-out" aria-label="Afastar" style="min-width:44px;min-height:44px;padding:4px 12px;border-radius:4px;border:1px solid #4a3828;background:linear-gradient(180deg,#332a22,#2a2218);color:#ffe89e;font-family:Cinzel,serif;font-size:15px;cursor:pointer;touch-action:manipulation;">−</button>'
                + '  <button type="button" id="es3d-fit" style="min-height:44px;padding:4px 14px;border-radius:4px;border:1px solid #4a3828;background:linear-gradient(180deg,#332a22,#2a2218);color:#ffe89e;font-family:Cinzel,serif;font-size:12px;cursor:pointer;touch-action:manipulation;">Visão Geral</button>'
                + '</div>';
            var vp = document.getElementById('es3d-viewport');
            _activeInfoEl = document.getElementById('es3d-info');
            _activeScene = scene;
            var meta = scene.meta || {};
            var progChip = (meta.kind === 'dungeon' && Number(meta.total_encounters || 0) > 0)
                ? ('<span style="margin-left:auto;color:#ffd685;font-weight:700;">' + Number(meta.cleared_count || 0) + '/' + Number(meta.total_encounters || 0) + '</span>')
                : '';
            var stripEl = document.createElement('div');
            stripEl.id = 'es3d-env-strip';
            stripEl.style.cssText = 'flex-shrink:0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:3px 10px;background:rgba(20,15,10,0.98);border-top:1px solid rgba(196,149,58,0.28);color:#d2be90;font-family:Cinzel,serif;font-size:11px;letter-spacing:0.3px;';
            stripEl.innerHTML = '<span>◆ ' + _esc(meta.day_phase_label || 'Dia') + ' · ' + _esc(meta.weather_label || 'Limpo') + ' · ' + _esc(meta.light_label || 'Luz Plena') + '</span>' + progChip;
            hostEl.insertBefore(stripEl, _activeInfoEl);
            _activeStripEl = stripEl;
            _exploredSet = {};
            _turnState = { active: false, round: 0, moveLeft: 10, maxMove: 10 };
            _isWalking = false;
            var _savedPos = _loadPos(scene);
            var _selfInit = _getSelfUnit(scene);
            if (_savedPos && _selfInit && _isWalkableTile(scene, _savedPos.col, _savedPos.row, 'player_self')) {
                _selfInit.col = _savedPos.col;
                _selfInit.row = _savedPos.row;
            }
            if (_selfInit) {
                _recomputeLiveVision(scene, _selfInit.col, _selfInit.row);
            }
            var _initEnemies = _visibleEnemies(scene);
            if (_initEnemies.length > 0) {
                _turnState = { active: true, round: 1, moveLeft: 6, maxMove: 6 };
            }
            scene.reachableMap = _selfInit ? _computeReachableMap(scene, _selfInit.col, _selfInit.row, _turnState.active ? _turnState.moveLeft : 10) : {};
            _updateInfoBar(
                _activeInfoEl,
                '<strong>◆ ' + _esc(meta.title || 'Mapa Fixo') + '</strong>'
                + '<div style="font-size:11px;color:#b8a78e;margin-top:2px;">'
                + _esc(meta.obscurement_label || 'Visibilidade Clara') + ' · Toque em um hexágono iluminado para andar'
                + '</div>'
            );
            scene.onTileTap = function (c, r) { _handleSelection(c, r, null); };
            scene.onUnitTap = function (uid) { _handleSelection(null, null, uid); };
            scene.onTileHover = function (c, r) {
                if (!_activeScene || _isWalking || !global.Combat2Scene3D || typeof global.Combat2Scene3D.setMovementPathPreview !== 'function') return;
                if (c == null || r == null) { global.Combat2Scene3D.setMovementPathPreview(null); return; }
                var su = _getSelfUnit(_activeScene);
                if (!su || !_activeScene.reachableMap || _activeScene.reachableMap[c + ',' + r] == null) {
                    global.Combat2Scene3D.setMovementPathPreview(null);
                    return;
                }
                var bud = (_turnState && _turnState.active) ? _turnState.moveLeft : 10;
                var hPath = _findHexPath(_activeScene, su.col, su.row, c, r, bud, false, 'player_self');
                global.Combat2Scene3D.setMovementPathPreview(hPath && hPath.length >= 2 ? hPath : null);
            };
            if (opts.retry && typeof global.Combat2Scene3D.resetFailure === 'function') {
                try { global.Combat2Scene3D.resetFailure(); } catch (_) {}
            }
            var mountedOk = global.Combat2Scene3D.mount(vp, scene);
            if (!mountedOk) {
                if (typeof console !== 'undefined' && console.error) {
                    var _mErr = (typeof global.Combat2Scene3D.getLastError === 'function') ? global.Combat2Scene3D.getLastError() : 'mount_failed';
                    console.error('[EXPLORE-3D] Combat2Scene3D.mount failed:', _mErr);
                }
                hostEl.innerHTML = '<div style="flex:1;display:flex;align-items:center;justify-content:center;padding:16px;text-align:center;color:#c7b59d;font-size:13px;background:#100b08;">Tabuleiro 3D indisponível neste navegador. Ative a aceleração gráfica nas configurações e tente novamente.</div>';
                return false;
            }
            _refreshEnvStripAndReach(scene);
            if (_selfInit && typeof global.Combat2Scene3D.focusCoord === 'function') {
                global.Combat2Scene3D.focusCoord(_selfInit.col, _selfInit.row, 13.5);
            }

            var zi = document.getElementById('es3d-zoom-in');
            var zo = document.getElementById('es3d-zoom-out');
            var ft = document.getElementById('es3d-fit');
            if (zi) zi.onclick = function () { global.Combat2Scene3D.zoomIn(); };
            if (zo) zo.onclick = function () { global.Combat2Scene3D.zoomOut(); };
            if (ft) ft.onclick = function () { global.Combat2Scene3D.fitOverview(true); };
            return true;
        });
    }

    function unmount() {
        _mountSeq++;
        try {
            if (global.Combat2Scene3D && typeof global.Combat2Scene3D.unmount === 'function') {
                global.Combat2Scene3D.unmount();
            }
        } catch (_) {}
        _activeScene = null;
        _activeInfoEl = null;
        _activeStripEl = null;
        _activeHost = null;
        _activeOnInteract = null;
        _turnState = null;
        _isWalking = false;
    }

    function closeModal() {
        unmount();
        if (_escKeyHandler && typeof document !== 'undefined') {
            document.removeEventListener('keydown', _escKeyHandler);
            _escKeyHandler = null;
        }
        if (_activeModal && _activeModal.parentNode) {
            _activeModal.parentNode.removeChild(_activeModal);
        }
        _activeModal = null;
    }

    function openAreaModal(opts) {
        closeModal();
        opts = opts || {};
        var modal = document.createElement('div');
        modal.id = 'explore-scene3d-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', opts.title || 'Vasculhar a Área (3D)');
        modal.style.cssText = 'position:fixed;inset:0;width:100%;max-width:480px;margin:0 auto;height:100vh;height:100dvh;box-sizing:border-box;background:rgba(0,0,0,0.92);display:flex;align-items:center;justify-content:center;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));z-index:100056;overscroll-behavior:contain;';
        modal.innerHTML = ''
            + '<div style="width:100%;max-width:452px;height:100%;max-height:min(680px,100%);display:flex;flex-direction:column;background:#120d09;border:1.5px solid #c4953a;border-radius:8px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,0.92);">'
            + '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;border-bottom:1px solid rgba(196,149,58,0.4);background:linear-gradient(180deg,#261c14,#16100b);">'
            + '    <div style="font-family:Cinzel,serif;font-size:13.5px;font-weight:700;color:#ffe89e;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">◆ ' + _esc(opts.title || 'Vasculhar a Área (3D)') + '</div>'
            + '    <button type="button" id="es3d-close-btn" aria-label="Fechar mapa 3D" style="width:44px;height:44px;flex-shrink:0;border-radius:50%;border:1px solid #c4953a;background:rgba(0,0,0,0.68);color:#f4d49a;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;touch-action:manipulation;">✕</button>'
            + '  </div>'
            + '  <div id="es3d-modal-host" style="flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden;"></div>'
            + '</div>';
        document.body.appendChild(modal);
        _activeModal = modal;
        var cb = document.getElementById('es3d-close-btn');
        if (cb) cb.onclick = closeModal;
        modal.onclick = function (ev) {
            if (ev && ev.target === modal) closeModal();
        };
        _escKeyHandler = function (ev) {
            if (ev && ev.key === 'Escape') closeModal();
        };
        document.addEventListener('keydown', _escKeyHandler);
        return mountInto(document.getElementById('es3d-modal-host'), opts);
    }

    if (typeof global.addEventListener === 'function') {
        global.addEventListener('pagehide', function () {
            try {
                if (global.Combat2Scene3D && typeof global.Combat2Scene3D.dispose === 'function') {
                    global.Combat2Scene3D.dispose();
                }
            } catch (_) {}
        });
    }

    global.ExploreScene3DView = {
        ensureRendererLoaded: ensureRendererLoaded,
        buildLocalScenePayload: buildLocalScenePayload,
        mountInto: mountInto,
        unmount: unmount,
        openAreaModal: openAreaModal,
        closeModal: closeModal,
    };
})(typeof window !== 'undefined' ? window : this);
