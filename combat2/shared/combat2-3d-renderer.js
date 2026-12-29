/**
 * Motor 3D Instanciado para Combat2 (Lendas de Valdoria).
 *
 * Arquitetura orientada a 60 FPS em dispositivos móveis:
 *  - InstancedMesh para caps hexagonais, saias de relevo e anéis táticos (<25 draw calls)
 *  - Texturas procedurais cacheadas por bioma + ilustrações WebP em cache com fallback offline sem CORS
 *  - Iluminação ACES Filmic por bioma + luzes dinâmicas pré-alocadas (zero recompilação de shader)
 *  - Câmera esférica suave com amplo alcance de zoom-out panorâmico + pan/pinça responsivos
 *  - Anchors DOM projetados (.c2-3d-plate[data-unit-id]) preservando 100% do CombatVFX e HUD tático
 */
(function (global) {
    'use strict';

    var HEX_R = 1.0;
    var COL_STEP = 1.5 * HEX_R;
    var ROW_STEP = Math.sqrt(3) * HEX_R;
    var ELEV_STEP_Y = 0.56;
    var BASE_TOP_Y = 0.30;
    var FLY_STEP_Y = 0.42;

    var BIOME_CONFIGS = {
        forest: {
            bg: '#0c150e', fogColor: '#0e1911', fogDensity: 0.0115,
            hemiSky: '#a8d5a2', hemiGround: '#241a10', keyColor: '#ffe7b3', keyInt: 1.55,
            rimColor: '#4e8f6e', rimInt: 0.55, accentColor: '#ffad4c',
            baseColors: ['#2c3c20', '#384c25', '#423c26', '#2e3e22', '#392e1e', '#3e502a'],
            skirtColor: '#261e15', tableColor: '#141911',
            weatherDefault: 'fireflies', grain: 'organic'
        },
        plains: {
            bg: '#13170d', fogColor: '#171b10', fogDensity: 0.010,
            hemiSky: '#c6dda8', hemiGround: '#332919', keyColor: '#fff0c2', keyInt: 1.72,
            rimColor: '#7ca258', rimInt: 0.50, accentColor: '#ffd478',
            baseColors: ['#4a5b27', '#5a5828', '#56472c', '#415224', '#505e2b', '#5e5231'],
            skirtColor: '#362d1c', tableColor: '#171911',
            weatherDefault: 'pollen', grain: 'organic'
        },
        cave: {
            bg: '#08090d', fogColor: '#0a0b10', fogDensity: 0.016,
            hemiSky: '#687490', hemiGround: '#1a1614', keyColor: '#ffbf75', keyInt: 1.38,
            rimColor: '#48608a', rimInt: 0.72, accentColor: '#ff8a36',
            baseColors: ['#292726', '#332f2b', '#2d2926', '#242b2d', '#2e2b31', '#35312c'],
            skirtColor: '#1b1918', tableColor: '#0c0d11',
            weatherDefault: 'dust', grain: 'stone'
        },
        crypt: {
            bg: '#0a0810', fogColor: '#0d0b14', fogDensity: 0.0165,
            hemiSky: '#7d7398', hemiGround: '#191418', keyColor: '#ffc480', keyInt: 1.35,
            rimColor: '#6f5ca2', rimInt: 0.76, accentColor: '#f59e0b',
            baseColors: ['#2d2928', '#342f2b', '#26242a', '#2f2a26', '#36302c', '#222023'],
            skirtColor: '#1a1719', tableColor: '#0d0b10',
            weatherDefault: 'dust', grain: 'flagstone'
        },
        desert: {
            bg: '#1c150c', fogColor: '#21180d', fogDensity: 0.0105,
            hemiSky: '#f5dba8', hemiGround: '#4a3418', keyColor: '#fff1c9', keyInt: 1.82,
            rimColor: '#d48d46', rimInt: 0.56, accentColor: '#ffb74d',
            baseColors: ['#695027', '#74572a', '#5e4521', '#6b532b', '#56401f', '#775a2e'],
            skirtColor: '#453218', tableColor: '#1a130b',
            weatherDefault: 'sand', grain: 'sand'
        },
        mountain: {
            bg: '#0f131b', fogColor: '#121822', fogDensity: 0.0115,
            hemiSky: '#a8bdd9', hemiGround: '#242220', keyColor: '#f5f0e2', keyInt: 1.62,
            rimColor: '#6485b5', rimInt: 0.65, accentColor: '#93c5fd',
            baseColors: ['#3b3835', '#44413e', '#363432', '#323a30', '#403e3e', '#32302f'],
            skirtColor: '#242221', tableColor: '#11141b',
            weatherDefault: 'dust', grain: 'stone'
        },
        swamp: {
            bg: '#0a110b', fogColor: '#0d150f', fogDensity: 0.0155,
            hemiSky: '#6a8e6c', hemiGround: '#1a1b11', keyColor: '#c4df9b', keyInt: 1.32,
            rimColor: '#3f7662', rimInt: 0.68, accentColor: '#4ade80',
            baseColors: ['#252d1c', '#1f281f', '#2b2419', '#272c1b', '#212618', '#2c2217'],
            skirtColor: '#171c12', tableColor: '#0b100b',
            weatherDefault: 'spores', grain: 'organic'
        },
        snow: {
            bg: '#0c141f', fogColor: '#101a28', fogDensity: 0.012,
            hemiSky: '#bfe0ff', hemiGround: '#222b35', keyColor: '#eef7ff', keyInt: 1.68,
            rimColor: '#64a5e8', rimInt: 0.72, accentColor: '#7dd3fc',
            baseColors: ['#3c464f', '#35404a', '#45515c', '#31414e', '#2d3339', '#414d58'],
            skirtColor: '#1e2833', tableColor: '#0c131d',
            weatherDefault: 'snow', grain: 'sand'
        },
        volcanic: {
            bg: '#160907', fogColor: '#1c0b08', fogDensity: 0.0145,
            hemiSky: '#c4603a', hemiGround: '#2a120a', keyColor: '#ffad73', keyInt: 1.50,
            rimColor: '#ff521c', rimInt: 0.84, accentColor: '#ff6d24',
            baseColors: ['#2e1b17', '#371d18', '#241412', '#3a221c', '#401e18', '#311914'],
            skirtColor: '#1b0f0c', tableColor: '#120806',
            weatherDefault: 'embers', grain: 'basalt'
        },
        coast: {
            bg: '#09161d', fogColor: '#0c1d26', fogDensity: 0.011,
            hemiSky: '#98d8ef', hemiGround: '#243038', keyColor: '#fff2cc', keyInt: 1.66,
            rimColor: '#38bdf8', rimInt: 0.65, accentColor: '#7dd3fc',
            baseColors: ['#1e353f', '#4e4630', '#253d42', '#1a2f38', '#463f2c', '#213630'],
            skirtColor: '#182b33', tableColor: '#0a131a',
            weatherDefault: 'pollen', grain: 'sand'
        },
        urban: {
            bg: '#111014', fogColor: '#16141a', fogDensity: 0.013,
            hemiSky: '#b4acc2', hemiGround: '#211c18', keyColor: '#ffe0a3', keyInt: 1.48,
            rimColor: '#8c7a62', rimInt: 0.58, accentColor: '#f59e0b',
            baseColors: ['#2c2927', '#332f2c', '#262322', '#38322c', '#242224', '#2e2b27'],
            skirtColor: '#1e1b18', tableColor: '#100e12',
            weatherDefault: 'dust', grain: 'flagstone'
        }
    };

    function _normalizeBiome3D(biomeKey) {
        var b = String(biomeKey || 'forest').toLowerCase();
        if (BIOME_CONFIGS[b]) return b;
        if (b.indexOf('frozen') >= 0 || b.indexOf('ice') >= 0 || b.indexOf('gelo') >= 0 || b.indexOf('tundra') >= 0 || b.indexOf('snow') >= 0) return 'snow';
        if (b.indexOf('badlands') >= 0 || b.indexOf('hills') >= 0 || b.indexOf('montanha') >= 0 || b.indexOf('mountain') >= 0) return 'mountain';
        if (b.indexOf('graveyard') >= 0 || b.indexOf('cemiterio') >= 0 || b.indexOf('ruins') >= 0 || b.indexOf('crypt') >= 0 || b.indexOf('masmorra') >= 0) return 'crypt';
        if (b.indexOf('abyss') >= 0 || b.indexOf('abismo') >= 0 || b.indexOf('volcan') >= 0 || b.indexOf('vulc') >= 0) return 'volcanic';
        if (b.indexOf('coast') >= 0 || b.indexOf('costa') >= 0 || b.indexOf('underwater') >= 0 || b.indexOf('praia') >= 0) return 'coast';
        if (b.indexOf('urban') >= 0 || b.indexOf('city') >= 0 || b.indexOf('cidade') >= 0 || b.indexOf('tavern') >= 0) return 'urban';
        if (b.indexOf('swamp') >= 0 || b.indexOf('pantano') >= 0) return 'swamp';
        if (b.indexOf('desert') >= 0 || b.indexOf('deserto') >= 0) return 'desert';
        if (b.indexOf('cave') >= 0 || b.indexOf('caverna') >= 0) return 'cave';
        if (b.indexOf('plain') >= 0 || b.indexOf('planicie') >= 0) return 'plains';
        return 'forest';
    }

    var SURFACE_COLORS = {
        fire: { hex: '#ff5a1f', emissive: '#ff3b00', opacity: 0.62 },
        ice: { hex: '#7dd3fc', emissive: '#38bdf8', opacity: 0.56 },
        water: { hex: '#2563eb', emissive: '#0284c7', opacity: 0.58 },
        electrified_water: { hex: '#38bdf8', emissive: '#fde047', opacity: 0.66 },
        lightning: { hex: '#38bdf8', emissive: '#fde047', opacity: 0.66 },
        poison: { hex: '#22c55e', emissive: '#16a34a', opacity: 0.58 },
        oil: { hex: '#3b2812', emissive: '#784e12', opacity: 0.72 },
        steam: { hex: '#e2e8f0', emissive: '#94a3b8', opacity: 0.42 }
    };
    var SURFACE_ALIASES = {
        fogo: 'fire', chamas: 'fire',
        gelo: 'ice',
        agua: 'water', 'água': 'water', water_spill: 'water',
        eletrico: 'lightning', 'elétrico': 'lightning', relampago: 'lightning', 'relâmpago': 'lightning',
        veneno: 'poison', acido: 'poison', 'ácido': 'poison',
        oleo: 'oil', 'óleo': 'oil',
        vapor: 'steam'
    };

    function hexToWorld(col, row, cols, rows) {
        var x = (col - (cols - 1) * 0.5) * COL_STEP;
        var z = (row + (col & 1) * 0.5 - (rows - 1) * 0.5) * ROW_STEP;
        return { x: x, z: z };
    }

    function cellKey(col, row) {
        return col + ',' + row;
    }

    function seededNoise(col, row, salt) {
        var n = ((col + 13) * 73856093) ^ ((row + 29) * 19349663) ^ ((salt || 7) * 83492791);
        n = (n ^ (n >>> 13)) * 1274126177;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }

    function clampNum(val, minVal, maxVal) {
        return Math.max(minVal, Math.min(maxVal, val));
    }

    function isSameOriginUrl(url) {
        if (!url) return false;
        if (url.indexOf('data:') === 0) return true;
        if (typeof location === 'undefined') return false;
        if (location.protocol === 'file:') return false;
        if (url.indexOf('/') === 0 || url.indexOf('./') === 0 || url.indexOf('../') === 0) return true;
        try {
            var parsed = new URL(url, location.href);
            return parsed.origin === location.origin;
        } catch {
            return false;
        }
    }

    function pickFallbackEmblemGlyph(unit) {
        var raw = String((unit && (unit.cls || unit.hero_class || unit.species || unit.n)) || '').toLowerCase();
        if (unit && unit.isBoss) return '♛';
        if (/mago|feiticeir|bruxo|arca|necrom|lich/i.test(raw)) return '✦';
        if (/cleri|clérigo|paladin|sacerdot|anjo/i.test(raw)) return '✚';
        if (/ladino|assass|patrulh|arqueir|bandid/i.test(raw)) return '➳';
        if (/barbar|bárbar|guerreir|orc|goblin|troll|ogro/i.test(raw)) return '⚔';
        if (/lobo|urso|fera|drag|aranha|serpente|beast|besta/i.test(raw)) return '◈';
        if (/esquelet|zumbi|espectro|fantasm|vampir|morto/i.test(raw)) return '☠';
        if (/druid|ent|fada|dryad|elemental/i.test(raw)) return '✿';
        var ch = String((unit && unit.n) || 'A').trim().charAt(0).toUpperCase();
        return ch || '◆';
    }

    function ensureStylesInjected() {
        if (typeof document === 'undefined') return;
        if (document.getElementById('c2-3d-styles')) return;
        var st = document.createElement('style');
        st.id = 'c2-3d-styles';
        st.textContent = [
            '.bf-outer--3d .bf-pan-stage--3d-hidden{display:none!important;pointer-events:none!important;}',
            '#c2-3d-host{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;z-index:4;touch-action:none;user-select:none;-webkit-user-select:none;}',
            '#c2-3d-canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;touch-action:none;outline:none;}',
            '#c2-3d-hud{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:8;}',
            '.c2-3d-plate{position:absolute;left:0;top:0;width:80px;min-height:30px;padding:3px 5px 4px;border-radius:6px;background:linear-gradient(180deg,rgba(20,16,12,.90),rgba(11,9,7,.95));border:1px solid rgba(196,149,58,.62);box-shadow:0 2px 8px rgba(0,0,0,.78);pointer-events:auto;cursor:pointer;box-sizing:border-box;transform-origin:center center;will-change:transform;transition:border-color .15s,box-shadow .15s,opacity .18s;touch-action:none;}',
            '.c2-3d-plate.c2-plate--player{border-color:rgba(245,204,96,.9);}',
            '.c2-3d-plate.c2-plate--ally{border-color:rgba(74,222,128,.72);}',
            '.c2-3d-plate.c2-plate--enemy{border-color:rgba(239,68,68,.75);}',
            '.c2-3d-plate.c2-plate--boss{border-color:rgba(255,95,95,.95);box-shadow:0 0 12px rgba(239,68,68,.55),0 3px 10px rgba(0,0,0,.85);}',
            '.c2-3d-plate.active-turn,.c2-3d-plate.token--active{border-color:#ffd54f!important;box-shadow:0 0 13px rgba(255,213,79,.75),0 3px 10px rgba(0,0,0,.85)!important;}',
            '.c2-3d-plate.token--aim-preview,.c2-3d-plate.selectable,.c2-3d-plate.selectable-mm{border-color:#fbbf24;box-shadow:0 0 11px rgba(251,191,36,.68);}',
            '.c2-3d-plate.selectable-heal{border-color:#4ade80;box-shadow:0 0 11px rgba(74,222,128,.65);}',
            '.c2-3d-plate.token--aoe-targeted{border-color:#ff5722!important;box-shadow:0 0 12px rgba(255,87,34,.85)!important;}',
            '.c2-3d-plate.token--shrouded-fog{display:none!important;}',
            '.c2-3d-plate.token--dim-fog{opacity:.58;}',
            '.c2-3d-plate.c2-3d-plate--far{opacity:.92;}',
            '.c2-3d-plate.dead,.c2-3d-plate.cell--dead-perm{opacity:.42;border-color:rgba(120,113,108,.45);}',
            '.c2-3d-plate.c2-3d-plate--corpse-underlay{display:none!important;}',
            '.c2-3d-plate-top{display:flex;align-items:center;justify-content:space-between;gap:3px;font-family:Cinzel,serif;font-size:max(11px, calc(11px * var(--v-font-scale, 1)));font-weight:700;color:#f3e6c8;line-height:1.15;white-space:nowrap;overflow:hidden;}',
            '.c2-3d-plate-name{overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;text-align:left;}',
            '.c2-3d-plate-ac{flex:0 0 auto;background:rgba(30,41,59,.92);border:1px solid rgba(148,163,184,.55);color:#e2e8f0;border-radius:3px;padding:0 3px;font-size:max(11px, calc(11px * var(--v-font-scale, 1)));line-height:1.15;}',
            '.c2-3d-plate-bar{position:relative;width:100%;height:13px;margin-top:2px;background:rgba(0,0,0,.82);border-radius:3px;overflow:hidden;border:1px solid rgba(255,255,255,.14);}',
            '.c2-3d-plate-fill{height:100%;border-radius:2px;transition:width .24s ease;}',
            '.c2-3d-plate-fill.fill-hp-high{background:linear-gradient(90deg,#16a34a,#22c55e);}',
            '.c2-3d-plate-fill.fill-hp-mid{background:linear-gradient(90deg,#ca8a04,#eab308);}',
            '.c2-3d-plate-fill.fill-hp-low{background:linear-gradient(90deg,#b91c1c,#ef4444);}',
            '.c2-3d-plate-hp-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:max(11px, calc(11px * var(--v-font-scale, 1)));font-weight:800;color:#fff;text-shadow:0 1px 2px #000,0 0 2px #000;line-height:1;}',
            '.c2-3d-plate-tag{margin-top:2px;font-size:max(11px, calc(11px * var(--v-font-scale, 1)));color:#fbbf24;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;line-height:1.15;}',
            '.c2-3d-plate-dist{position:absolute;top:-18px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.92);border:1px solid rgba(251,191,36,.75);color:#fde68a;border-radius:4px;padding:1px 5px;font-size:max(11px, calc(11px * var(--v-font-scale, 1)));font-weight:700;white-space:nowrap;pointer-events:none;line-height:1.15;}',
            '.c2-3d-plate-dist--out{border-color:rgba(248,113,113,.75);color:#fca5a5;}',
            '.c2-3d-plate--object{width:auto;min-width:60px;max-width:116px;min-height:22px;padding:2px 7px;border-color:rgba(245,158,11,.78);background:rgba(38,20,6,.88);font-family:Cinzel,serif;font-size:max(11px, calc(11px * var(--v-font-scale, 1)));font-weight:700;color:#fde68a;white-space:nowrap;text-align:center;line-height:1.2;}',
            'body.perf-lite .c2-3d-plate{will-change:auto!important;box-shadow:0 1px 3px rgba(0,0,0,.72)!important;transition:none!important;}',
            'body.perf-lite .c2-3d-plate.active-turn,body.perf-lite .c2-3d-plate.token--active,body.perf-lite .c2-3d-plate.c2-3d-plate--boss,body.perf-lite .c2-3d-plate.token--aim-preview,body.perf-lite .c2-3d-plate.selectable,body.perf-lite .c2-3d-plate.selectable-mm,body.perf-lite .c2-3d-plate.selectable-heal,body.perf-lite .c2-3d-plate.token--aoe-targeted{box-shadow:none!important;border-width:2px!important;}'
        ].join('');
        document.head.appendChild(st);
    }

    function createBiomeTexture(biomeKey) {
        var cfg = BIOME_CONFIGS[biomeKey] || BIOME_CONFIGS.forest;
        var size = 256;
        var c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#c9c6bf';
        ctx.fillRect(0, 0, size, size);

        var seed = (biomeKey || 'forest').charCodeAt(0) * 197 + 31;
        function rand() {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        }

        // Base mottling so instanced per-hex tint keeps organic stone/earth contrast
        for (var i = 0; i < 420; i++) {
            var px = rand() * size;
            var py = rand() * size;
            var rx = 2 + rand() * 8;
            ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.12)';
            ctx.beginPath();
            ctx.arc(px, py, rx, 0, Math.PI * 2);
            ctx.fill();
        }

        if (cfg.grain === 'flagstone' || cfg.grain === 'stone' || cfg.grain === 'basalt') {
            ctx.strokeStyle = cfg.grain === 'basalt' ? 'rgba(255, 100, 32, 0.28)' : 'rgba(0, 0, 0, 0.25)';
            ctx.lineWidth = cfg.grain === 'basalt' ? 2.0 : 1.5;
            for (var s = 0; s < 14; s++) {
                var sx = rand() * size;
                var sy = rand() * size;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + (rand() - 0.5) * 70, sy + (rand() - 0.5) * 70);
                ctx.lineTo(sx + (rand() - 0.5) * 90, sy + (rand() - 0.5) * 90);
                ctx.stroke();
            }
            if (cfg.grain === 'flagstone') {
                ctx.strokeStyle = 'rgba(255,255,255,0.08)';
                ctx.lineWidth = 1;
                ctx.strokeRect(24, 24, 96, 96);
                ctx.strokeRect(132, 36, 96, 86);
                ctx.strokeRect(32, 134, 104, 90);
                ctx.strokeRect(146, 134, 84, 92);
            }
        } else if (cfg.grain === 'sand') {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 2;
            for (var w = 12; w < size; w += 20) {
                ctx.beginPath();
                ctx.moveTo(0, w);
                ctx.bezierCurveTo(size * 0.33, w - 8, size * 0.66, w + 8, size, w);
                ctx.stroke();
            }
        } else {
            // organic grass / roots / forest floor
            ctx.strokeStyle = 'rgba(255,255,255,0.11)';
            ctx.lineWidth = 1.4;
            for (var g = 0; g < 60; g++) {
                var gx = rand() * size;
                var gy = rand() * size;
                ctx.beginPath();
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx + (rand() - 0.5) * 14, gy - 5 - rand() * 8);
                ctx.stroke();
            }
        }

        // Soft inner hex vignette near borders
        var vg = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size * 0.68);
        vg.addColorStop(0, 'rgba(255,255,255,0.06)');
        vg.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, size, size);

        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    function createCliffStrataTexture() {
        var c = document.createElement('canvas');
        c.width = 64;
        c.height = 128;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#cfcac2';
        ctx.fillRect(0, 0, 64, 128);
        var bands = [
            [0, 12, 'rgba(255,255,255,0.12)'],
            [18, 10, 'rgba(0,0,0,0.16)'],
            [42, 16, 'rgba(0,0,0,0.10)'],
            [72, 14, 'rgba(0,0,0,0.22)'],
            [102, 26, 'rgba(0,0,0,0.30)']
        ];
        for (var i = 0; i < bands.length; i++) {
            ctx.fillStyle = bands[i][2];
            ctx.fillRect(0, bands[i][0], 64, bands[i][1]);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        for (var y = 12; y < 120; y += 22) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(32, y + 3);
            ctx.lineTo(64, y - 2);
            ctx.stroke();
        }
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    function drawStandeeCardCanvas(canvas, unit, utype, loadedImg) {
        var w = 192;
        var h = 256;
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);

        var pal = {
            player: { bg1: '#3a2b14', bg2: '#1a1207', rim: '#f5d068', glow: 'rgba(245, 208, 104, 0.45)' },
            ally: { bg1: '#173424', bg2: '#0b1911', rim: '#4ade80', glow: 'rgba(74, 222, 128, 0.40)' },
            enemy: { bg1: '#3c1515', bg2: '#180707', rim: '#f87171', glow: 'rgba(248, 113, 113, 0.42)' },
            boss: { bg1: '#49121a', bg2: '#1a0509', rim: '#fbbf24', glow: 'rgba(239, 68, 68, 0.62)' }
        }[(unit && unit.isBoss) ? 'boss' : (utype || 'enemy')] || {
            bg1: '#332b24', bg2: '#14100d', rim: '#c4953a', glow: 'rgba(196,149,58,0.4)'
        };

        // 3:4 Arch shield silhouette matching cardPlane geometry (1.06 x 1.42)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(14, 244);
        ctx.lineTo(14, 96);
        ctx.arc(96, 96, 82, Math.PI, 0, false);
        ctx.lineTo(178, 244);
        ctx.closePath();
        ctx.clip();

        var bgGrad = ctx.createRadialGradient(96, 100, 14, 96, 128, 122);
        bgGrad.addColorStop(0, pal.bg1);
        bgGrad.addColorStop(1, pal.bg2);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        if (loadedImg && loadedImg.width > 0 && loadedImg.height > 0) {
            var scale = Math.max(168 / loadedImg.width, 234 / loadedImg.height);
            var dw = loadedImg.width * scale;
            var dh = loadedImg.height * scale;
            ctx.drawImage(loadedImg, 96 - dw / 2, 126 - dh / 2, dw, dh);
            var imgFade = ctx.createLinearGradient(0, 178, 0, 248);
            imgFade.addColorStop(0, 'rgba(12, 9, 7, 0)');
            imgFade.addColorStop(1, 'rgba(12, 9, 7, 0.85)');
            ctx.fillStyle = imgFade;
            ctx.fillRect(0, 178, w, 72);
        } else {
            ctx.fillStyle = pal.glow;
            ctx.beginPath();
            ctx.arc(96, 92, 46, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.beginPath();
            ctx.ellipse(96, 226, 56, 86, 0, Math.PI, 0, false);
            ctx.fill();

            ctx.font = 'bold 74px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            var glyph = pickFallbackEmblemGlyph(unit);
            ctx.fillText(glyph, 98, 118);
            ctx.fillStyle = pal.rim;
            ctx.fillText(glyph, 96, 115);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.moveTo(14, 244);
        ctx.lineTo(14, 96);
        ctx.arc(96, 96, 82, Math.PI, 0, false);
        ctx.lineTo(178, 244);
        ctx.lineWidth = (unit && unit.isBoss) ? 9 : 7;
        ctx.strokeStyle = pal.rim;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(20, 240);
        ctx.lineTo(20, 96);
        ctx.arc(96, 96, 76, Math.PI, 0, false);
        ctx.lineTo(172, 240);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.stroke();
    }

    function Combat2Engine3D() {
        this._initialized = false;
        this._active = false;
        this._webglFailed = false;
        this._contextLost = false;
        this._hostEl = null;
        this._canvas = null;
        this._hudEl = null;
        this._renderer = null;
        this._scene = null;
        this._camera = null;
        this._raycaster = null;
        this._hemiLight = null;
        this._keyLight = null;
        this._rimLight = null;
        this._accentLight1 = null;
        this._accentLight2 = null;
        this._aoeFlashLight = null;

        this._terrainGroup = null;
        this._propsGroup = null;
        this._surfaceGroup = null;
        this._auraGroup = null;
        this._tetherGroup = null;
        this._pathGroup = null;
        this._aimGroup = null;
        this._aoeGroup = null;
        this._unitsGroup = null;
        this._fxGroup = null;
        this._weatherPoints = null;
        this._tableRimMesh = null;

        this._biomeTextures = {};
        this._cliffStrataTex = null;
        this._unitTexCache = {};
        this._unitTexOrder = [];
        this._sharedGeos = {};
        this._sharedMats = {};
        this._fxSharedMats = {};
        this._mmPool = [];
        this._windupNodes = null;
        this._shadersWarmed = false;
        this._rolePedMats = {};
        this._surfaceTypeMats = {};
        this._weatherSpriteTex = null;
        this._propInstances = [];
        this._interactiveMeta = [];
        this._interactiveColliders = [];
        this._objPlates = {};
        this._beaconInstMesh = null;
        this._zeroMatrix = null;
        this._ringDummy = null;

        this._surfPool = null;
        this._surfMeta = [];
        this._auraPool = [];
        this._tetherLines = [];
        this._pathLine = null;
        this._pathPips = [];
        this._pathDestRing = null;
        this._aimLine = null;
        this._aimFlkLine = null;
        this._aimBlkRing = null;
        this._aoeMeshSphere = null;
        this._aoeMeshBox = null;
        this._aoeMeshCone = null;
        this._aoeMeshLine = null;
        this._aoeOutlineRing = null;
        this._aoeHexRingInst = null;
        this._fxRingPool = [];

        this._hexTopMesh = null;
        this._hexSkirtMesh = null;
        this._hexRingMesh = null;
        this._hexMeta = [];
        this._hexByCoord = {};
        this._hexRingHashes = [];
        this._hexColorHashes = [];

        this._unitNodes = {};
        this._unitPlates = {};
        this._unitPlatePos = {};
        this._sparkPool = null;
        this._sparkData = [];
        this._sparkMax = 48;
        this._activeSparks = 0;
        this._animations = [];

        this._lastTerrainSig = '';
        this._lastSurfSig = '';
        this._lastAuraSig = '';
        this._lastTetherSig = '';
        this._lastState = null;
        this._lastCombatKey = '';
        this._hoveredHex = null;
        this._resizeObserver = null;
        this._roTarget = null;
        this._roRaf = 0;
        this._lastW = 0;
        this._lastH = 0;
        this._lastDpr = 0;
        this._canvasRect = null;
        this._canvasRectTs = 0;
        this._lastProjSig = '';
        this._platesDirty = true;
        this._shadowDirty = true;
        this._lastFrame = 0;
        this._rafId = 0;
        this._dirty = true;
        this._idleWaitFrames = 0;
        this._frameTick = 0;
        this._shakeIntensity = 0;
        this._shakeUntil = 0;

        this._cam = {
            theta: 0.04,
            phi: 0.72,
            radius: 17.5,
            target: null,
            desiredTheta: 0.04,
            desiredPhi: 0.72,
            desiredRadius: 17.5,
            desiredTarget: null,
            minRadius: 4.2,
            maxRadius: 62.0
        };

        this._boundLoop = this._loop.bind(this);
        this._boundVisibility = this._onVisibilityChange.bind(this);
    }

    Combat2Engine3D.prototype.isAvailable = function () {
        if (this._webglFailed) return false;
        if (typeof global === 'undefined' || typeof global.THREE === 'undefined') return false;
        if (typeof document === 'undefined') return false;
        return true;
    };

    Combat2Engine3D.prototype._perfTier = function () {
        var t = (typeof global !== 'undefined' && global._valdoriaPerformanceTier) || '';
        if (t === 'lite' || t === 'medium' || t === 'full') return t;
        var nav = typeof global !== 'undefined' ? global.navigator : null;
        var isTouch = typeof global !== 'undefined' && ('ontouchstart' in global || (nav && nav.maxTouchPoints > 0));
        var cores = (nav && typeof nav.hardwareConcurrency === 'number') ? nav.hardwareConcurrency : 8;
        var mem = (nav && typeof nav.deviceMemory === 'number') ? nav.deviceMemory : 8;
        if (cores <= 2 || mem <= 2 || (cores <= 4 && mem <= 4) || (isTouch && (cores <= 4 || mem <= 3))) return 'lite';
        if (!isTouch && cores >= 8) return 'full';
        return (isTouch || (cores <= 8 && mem <= 8)) ? 'medium' : 'full';
    };

    Combat2Engine3D.prototype.getLastError = function () {
        return this._lastInitError || '';
    };

    Combat2Engine3D.prototype.resetFailure = function () {
        this._webglFailed = false;
        this._lastInitError = '';
    };

    Combat2Engine3D.prototype._isReducedMotion = function () {
        var raw = !!(typeof global !== 'undefined' && global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
        return raw && (this._perfTier() === 'lite');
    };

    Combat2Engine3D.prototype._isRawReducedMotion = function () {
        return !!(typeof global !== 'undefined' && global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    };

    Combat2Engine3D.prototype._wake = function () {
        this._dirty = true;
        this._idleWaitFrames = 0;
        if (this._active && this._initialized && !this._rafId && typeof document !== 'undefined' && !document.hidden) {
            this._lastFrame = performance.now();
            this._rafId = requestAnimationFrame(this._boundLoop);
        }
    };

    Combat2Engine3D.prototype._ensureInit = function () {
        if (this._initialized) return true;
        if (!this.isAvailable()) return false;
        ensureStylesInjected();

        try {
            this._hostEl = document.createElement('div');
            this._hostEl.id = 'c2-3d-host';

            this._canvas = document.createElement('canvas');
            this._canvas.id = 'c2-3d-canvas';
            this._hostEl.appendChild(this._canvas);

            this._hudEl = document.createElement('div');
            this._hudEl.id = 'c2-3d-hud';
            this._hostEl.appendChild(this._hudEl);

            var tier = this._perfTier();
            var dprCap = tier === 'lite' ? 1.25 : (tier === 'medium' ? 1.5 : 2.0);
            var shadowsEnabled = (tier === 'full');

            var _primaryRendererOpts = {
                canvas: this._canvas,
                antialias: tier !== 'lite',
                alpha: false,
                powerPreference: tier === 'lite' ? 'default' : 'high-performance',
                failIfMajorPerformanceCaveat: false
            };
            try {
                this._renderer = new THREE.WebGLRenderer(_primaryRendererOpts);
            } catch (_ePrimary) {
                this._renderer = new THREE.WebGLRenderer({
                    canvas: this._canvas,
                    antialias: false,
                    alpha: false,
                    powerPreference: 'default',
                    failIfMajorPerformanceCaveat: false
                });
            }
            this._renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, dprCap));
            this._renderer.outputColorSpace = THREE.SRGBColorSpace;
            this._renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this._renderer.toneMappingExposure = 1.24;
            this._renderer.shadowMap.enabled = shadowsEnabled;
            if (shadowsEnabled) {
                this._renderer.shadowMap.type = THREE.PCFSoftShadowMap;
                this._renderer.shadowMap.autoUpdate = false;
                this._renderer.shadowMap.needsUpdate = true;
            }

            this._scene = new THREE.Scene();
            this._scene.background = new THREE.Color('#0c150e');
            this._scene.fog = new THREE.Fog('#0e1911', 28, 72);

            this._camera = new THREE.PerspectiveCamera(42, 1.4, 0.25, 260);
            this._raycaster = new THREE.Raycaster();
            this._projVec = new THREE.Vector3();
            this._panRightVec = new THREE.Vector3();
            this._panFwdVec = new THREE.Vector3();
            this._pickNdc = new THREE.Vector2();
            this._cam.target = new THREE.Vector3(0, 0.4, 0);
            this._cam.desiredTarget = new THREE.Vector3(0, 0.4, 0);

            this._hemiLight = new THREE.HemisphereLight('#a8d5a2', '#241a10', 1.25);
            this._scene.add(this._hemiLight);

            this._keyLight = new THREE.DirectionalLight('#ffe7b3', 1.75);
            this._keyLight.position.set(14, 24, 16);
            if (shadowsEnabled) {
                this._keyLight.castShadow = true;
                this._keyLight.shadow.mapSize.width = 1024;
                this._keyLight.shadow.mapSize.height = 1024;
                this._keyLight.shadow.camera.near = 2;
                this._keyLight.shadow.camera.far = 75;
                var d = 20;
                this._keyLight.shadow.camera.left = -d;
                this._keyLight.shadow.camera.right = d;
                this._keyLight.shadow.camera.top = d;
                this._keyLight.shadow.camera.bottom = -d;
                this._keyLight.shadow.bias = -0.0008;
            }
            this._scene.add(this._keyLight);

            this._rimLight = new THREE.DirectionalLight('#4e8f6e', 0.55);
            this._rimLight.position.set(-16, 12, -18);
            this._scene.add(this._rimLight);

            this._accentLight1 = new THREE.PointLight('#ffad4c', 0, 14, 1.7);
            this._accentLight2 = new THREE.PointLight('#ffad4c', 0, 14, 1.7);
            this._aoeFlashLight = new THREE.PointLight('#ff7b1c', 0, 18, 1.4);
            this._scene.add(this._accentLight1, this._accentLight2, this._aoeFlashLight);

            this._terrainGroup = new THREE.Group();
            this._propsGroup = new THREE.Group();
            this._surfaceGroup = new THREE.Group();
            this._auraGroup = new THREE.Group();
            this._tetherGroup = new THREE.Group();
            this._pathGroup = new THREE.Group();
            this._aimGroup = new THREE.Group();
            this._aoeGroup = new THREE.Group();
            this._unitsGroup = new THREE.Group();
            this._fxGroup = new THREE.Group();
            this._scene.add(
                this._terrainGroup,
                this._propsGroup,
                this._surfaceGroup,
                this._auraGroup,
                this._tetherGroup,
                this._pathGroup,
                this._aimGroup,
                this._aoeGroup,
                this._unitsGroup,
                this._fxGroup
            );

            this._buildSharedPrimitives();
            this._buildWeatherParticles(tier);
            this._buildSparkPool();
            this._bindContextEvents();
            this._bindPointerEvents();
            document.addEventListener('visibilitychange', this._boundVisibility);

            this._lastInitError = '';
            this._initialized = true;
            return true;
        } catch (errInit) {
            this._lastInitError = (errInit && errInit.message) ? String(errInit.message) : String(errInit || 'webgl_init_failed');
            if (typeof console !== 'undefined' && console.error) {
                console.error('[C2-3D] _ensureInit failed:', this._lastInitError);
            }
            this._webglFailed = true;
            return false;
        }
    };

    Combat2Engine3D.prototype._buildSharedPrimitives = function () {
        var topGeo = new THREE.CylinderGeometry(0.945, 0.962, 0.16, 6);
        topGeo.rotateY(Math.PI / 6);
        var skirtGeo = new THREE.CylinderGeometry(0.968, 0.996, 1.0, 6, 1, true);
        skirtGeo.rotateY(Math.PI / 6);
        var ringGeo = new THREE.RingGeometry(0.80, 0.915, 6);
        ringGeo.rotateX(-Math.PI / 2);

        this._sharedGeos = {
            hexTop: topGeo,
            hexSkirt: skirtGeo,
            hexRing: ringGeo,
            surfacePlate: (function () {
                var g = new THREE.CylinderGeometry(0.87, 0.87, 0.035, 6);
                g.rotateY(Math.PI / 6);
                return g;
            })(),
            trunk: new THREE.CylinderGeometry(0.16, 0.28, 0.95, 7),
            canopyLow: new THREE.DodecahedronGeometry(0.72, 0),
            canopyHigh: new THREE.ConeGeometry(0.58, 0.95, 7),
            pillar: new THREE.CylinderGeometry(0.32, 0.42, 1.85, 6),
            spire: new THREE.ConeGeometry(0.46, 1.95, 6),
            crystal: new THREE.OctahedronGeometry(0.24, 0),
            boulder: new THREE.DodecahedronGeometry(0.56, 0),
            sarcophagus: new THREE.BoxGeometry(0.95, 0.52, 1.45),
            barricade: new THREE.BoxGeometry(1.18, 0.42, 0.34),
            lowWall: new THREE.BoxGeometry(1.26, 0.48, 0.36),
            spike: new THREE.ConeGeometry(0.08, 0.36, 5),
            iceShard: new THREE.ConeGeometry(0.16, 0.24, 5),
            puddle: new THREE.CylinderGeometry(0.68, 0.72, 0.03, 12),
            pebble: new THREE.DodecahedronGeometry(0.15, 0),
            particle: new THREE.SphereGeometry(0.075, 5, 4),
            pedestal: new THREE.CylinderGeometry(0.42, 0.50, 0.16, 18),
            haloRing: new THREE.RingGeometry(0.52, 0.65, 24),
            shadowDisc: new THREE.CircleGeometry(0.46, 16),
            cardPlane: new THREE.PlaneGeometry(1.06, 1.42),
            hitCyl: new THREE.CylinderGeometry(0.56, 0.56, 1.62, 8),
            barrelBody: new THREE.CylinderGeometry(0.32, 0.30, 0.66, 12),
            barrelBand: new THREE.CylinderGeometry(0.334, 0.334, 0.11, 12),
            crateBox: new THREE.BoxGeometry(0.68, 0.56, 0.68),
            brazierBowl: new THREE.CylinderGeometry(0.38, 0.16, 0.42, 8),
            brazierCoal: new THREE.CylinderGeometry(0.30, 0.24, 0.08, 8),
            arcanePrism: new THREE.OctahedronGeometry(0.34, 0),
            projectileBolt: new THREE.SphereGeometry(0.14, 10, 8),
            fireballCore: new THREE.SphereGeometry(0.28, 12, 10),
            fireballHalo: new THREE.SphereGeometry(0.46, 12, 10),
            arrowShaft: (function () {
                var g = new THREE.CylinderGeometry(0.028, 0.038, 0.78, 6);
                g.rotateX(Math.PI / 2);
                return g;
            })(),
            arrowHead: (function () {
                var g = new THREE.ConeGeometry(0.09, 0.24, 6);
                g.rotateX(Math.PI / 2);
                g.translate(0, 0, 0.44);
                return g;
            })(),
            slashArc: new THREE.TorusGeometry(0.92, 0.055, 6, 18, Math.PI * 0.88),
            beamCyl: (function () {
                var g = new THREE.CylinderGeometry(0.065, 0.065, 1.0, 8, 1, true);
                g.rotateX(Math.PI / 2);
                return g;
            })(),
            pillarCyl: new THREE.CylinderGeometry(0.32, 0.56, 6.2, 12, 1, true),
            runeDisc: (function () {
                var g = new THREE.RingGeometry(0.68, 0.94, 24);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            aoeWaveRing: (function () {
                var g = new THREE.RingGeometry(0.75, 0.98, 28);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            unitRingGeo: (function () {
                var g = new THREE.RingGeometry(0.92, 1.0, 32);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            beaconDiamond: new THREE.OctahedronGeometry(0.16, 0),
            hexOutline6: (function () {
                var g = new THREE.RingGeometry(0.68, 0.80, 6);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            pathDestRing: (function () {
                var g = new THREE.RingGeometry(0.55, 0.72, 24);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            pathPip: new THREE.SphereGeometry(0.11, 8, 6),
            aoeUnitSphere: new THREE.SphereGeometry(1, 18, 12),
            aoeUnitBox: new THREE.BoxGeometry(1.4, 1.1, 1.4),
            aoeUnitBoxOutline: (function () {
                var g = new THREE.RingGeometry(0.92, 1.0, 4);
                g.rotateZ(Math.PI / 4);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            splinterGeo: new THREE.BoxGeometry(0.14, 0.05, 0.24),
            aoeUnitCone: (function () {
                var g = new THREE.ConeGeometry(Math.tan(Math.PI / 6), 1.0, 18, 1, true);
                g.translate(0, -0.5, 0);
                g.rotateX(-Math.PI / 2);
                return g;
            })(),
            aoeUnitLine: (function () {
                var g = new THREE.CylinderGeometry(0.45, 0.45, 1.0, 10);
                g.rotateX(Math.PI / 2);
                return g;
            })()
        };
        this._sharedGeos.haloRing.rotateX(-Math.PI / 2);
        this._sharedGeos.shadowDisc.rotateX(-Math.PI / 2);
        this._zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
        this._ringDummy = new THREE.Object3D();
        this._cliffStrataTex = createCliffStrataTexture();

        this._rolePedMats = {
            player: new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.45, roughness: 0.35 }),
            ally: new THREE.MeshStandardMaterial({ color: '#22c55e', metalness: 0.45, roughness: 0.35 }),
            enemy: new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.45, roughness: 0.35 }),
            boss: new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.5, roughness: 0.3 }),
            summon: new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.4, roughness: 0.35 })
        };
        for (var sfKey in SURFACE_COLORS) {
            var sc = SURFACE_COLORS[sfKey];
            this._surfaceTypeMats[sfKey] = new THREE.MeshStandardMaterial({
                color: sc.hex, emissive: sc.emissive, emissiveIntensity: 0.85,
                transparent: true, opacity: sc.opacity, roughness: 0.28, depthWrite: false
            });
        }

        this._sharedMats = {
            trunk: new THREE.MeshLambertMaterial({ color: '#56361b' }),
            canopy: new THREE.MeshLambertMaterial({ color: '#2b612a' }),
            pillar: new THREE.MeshLambertMaterial({ color: '#636b78' }),
            spire: new THREE.MeshLambertMaterial({ color: '#4c515c' }),
            iceWall: new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#0284c7', emissiveIntensity: 0.25, roughness: 0.16, transparent: true, opacity: 0.88 }),
            runeCrystal: new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 1.45, roughness: 0.25 }),
            boulder: new THREE.MeshLambertMaterial({ color: '#69645e' }),
            sarcophagus: new THREE.MeshLambertMaterial({ color: '#524b47' }),
            barricade: new THREE.MeshLambertMaterial({ color: '#754b27' }),
            lowWall: new THREE.MeshLambertMaterial({ color: '#68625d' }),
            thorns: new THREE.MeshLambertMaterial({ color: '#a52020', emissive: '#450a0a', emissiveIntensity: 0.35 }),
            iceHazard: new THREE.MeshStandardMaterial({ color: '#7dd3fc', emissive: '#0284c7', emissiveIntensity: 0.35, roughness: 0.12, transparent: true, opacity: 0.86 }),
            mud: new THREE.MeshLambertMaterial({ color: '#422d19' }),
            rubble: new THREE.MeshLambertMaterial({ color: '#827b75' }),
            oilWood: new THREE.MeshLambertMaterial({ color: '#6b3e1d' }),
            oilBand: new THREE.MeshLambertMaterial({ color: '#f59e0b', emissive: '#78350f', emissiveIntensity: 0.35 }),
            waterWood: new THREE.MeshLambertMaterial({ color: '#4a3728' }),
            waterBand: new THREE.MeshLambertMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.30 }),
            crateWood: new THREE.MeshLambertMaterial({ color: '#78502b' }),
            brazierIron: new THREE.MeshLambertMaterial({ color: '#374151' }),
            brazierEmber: new THREE.MeshStandardMaterial({ color: '#ff6d24', emissive: '#ff4500', emissiveIntensity: 1.4, roughness: 0.3 }),
            arcanePrism: new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#06b6d4', emissiveIntensity: 1.35, roughness: 0.18 }),
            damagedDebris: new THREE.MeshLambertMaterial({ color: '#5c5346' }),
            shadowDisc: new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.44, depthWrite: false }),
            hitInvisible: new THREE.MeshBasicMaterial({ visible: false })
        };

        // Pools e materiais FX compartilhados — eliminam compile/dispose stalls mid-animacao
        this._fxSharedMats = {
            mmHead: new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.98 }),
            mmTrailA: new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }),
            mmTrailB: new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }),
            mmGlow: new THREE.SpriteMaterial({ map: this._getWeatherSpriteTex(), color: '#c084fc', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
            windupRune: new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
            windupFlare: new THREE.SpriteMaterial({ map: this._getWeatherSpriteTex(), color: '#a855f7', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
            windupWarn: new THREE.MeshBasicMaterial({ color: '#ff6d24', transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        };
        this._mmPool = [];
        this._windupNodes = null;
        this._shadersWarmed = false;
        this._buildFxPools();
    };

    Combat2Engine3D.prototype._buildFxPools = function () {
        if (!this._fxGroup || !this._sharedGeos || !this._fxSharedMats) return;
        var tier = this._perfTier();
        var poolCap = tier === 'lite' ? 6 : 12;
        var maxTrails = tier === 'lite' ? 1 : 5;
        this._mmPool = [];
        for (var i = 0; i < poolCap; i++) {
            var grp = new THREE.Group();
            var head = new THREE.Mesh(this._sharedGeos.arrowHead, this._fxSharedMats.mmHead);
            head.scale.set(1.15, 1.15, 1.35);
            grp.add(head);
            var glow = new THREE.Sprite(this._fxSharedMats.mmGlow);
            glow.scale.set(1.05, 1.05, 1);
            grp.add(glow);
            grp.visible = false;
            this._fxGroup.add(grp);

            var trails = [];
            for (var ti = 0; ti < maxTrails; ti++) {
                var tm = new THREE.Mesh(this._sharedGeos.projectileBolt, (ti % 2 === 0) ? this._fxSharedMats.mmTrailA : this._fxSharedMats.mmTrailB);
                var dSc = Math.max(0.20, 0.65 - ti * 0.1);
                tm.scale.set(dSc, dSc, dSc);
                tm.visible = false;
                this._fxGroup.add(tm);
                trails.push(tm);
            }
            this._mmPool.push({ grp: grp, trails: trails, inUse: false });
        }

        // Pool fixo de aneis de impacto (evita alocar Material no 1o missil)
        if (!this._fxRingPool) this._fxRingPool = [];
        while (this._fxRingPool.length < (tier === 'lite' ? 3 : 6)) {
            var rMat = new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
            var rMesh = new THREE.Mesh(this._sharedGeos.aoeWaveRing, rMat);
            rMesh.userData = { ownGeo: false, ownMat: true };
            rMesh.visible = false;
            this._fxGroup.add(rMesh);
            this._fxRingPool.push(rMesh);
        }

        // Nos reutilizaveis de canalizacao (windup) — zero alloc/dispose por magia
        var runeMesh = new THREE.Mesh(this._sharedGeos.runeDisc, this._fxSharedMats.windupRune);
        runeMesh.visible = false;
        this._fxGroup.add(runeMesh);
        var handFlare = new THREE.Sprite(this._fxSharedMats.windupFlare);
        handFlare.visible = false;
        this._fxGroup.add(handFlare);
        var warnRing = new THREE.Mesh(this._sharedGeos.unitRingGeo, this._fxSharedMats.windupWarn);
        warnRing.visible = false;
        this._fxGroup.add(warnRing);
        this._windupNodes = { runeMesh: runeMesh, handFlare: handFlare, warnRing: warnRing, gen: 0 };
    };

    Combat2Engine3D.prototype._getWeatherSpriteTex = function () {
        if (this._weatherSpriteTex) return this._weatherSpriteTex;
        var c = document.createElement('canvas');
        c.width = 32;
        c.height = 32;
        var ctx = c.getContext('2d');
        var g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.45, 'rgba(255,255,255,0.72)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 32);
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this._weatherSpriteTex = tex;
        return tex;
    };

    Combat2Engine3D.prototype._buildWeatherParticles = function (tier) {
        var count = tier === 'lite' ? 40 : (tier === 'medium' ? 85 : 145);
        var pos = new Float32Array(count * 3);
        for (var i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 54;
            pos[i * 3 + 1] = 0.5 + Math.random() * 14;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 54;
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var mat = new THREE.PointsMaterial({
            color: '#ffe082',
            map: this._getWeatherSpriteTex(),
            size: 0.24,
            transparent: true,
            opacity: 0.72,
            depthWrite: false
        });
        this._weatherPoints = new THREE.Points(geo, mat);
        this._weatherPoints.userData = { mode: 'clear', count: count };
        this._weatherPoints.visible = false;
        this._scene.add(this._weatherPoints);
    };

    Combat2Engine3D.prototype._buildSparkPool = function () {
        var n = this._sparkMax;
        var pos = new Float32Array(n * 3);
        var cols = new Float32Array(n * 3);
        for (var i = 0; i < n; i++) {
            pos[i * 3 + 1] = -999;
            this._sparkData.push({ active: false, vx: 0, vy: 0, vz: 0, groundY: 0.05, age: 0, life: 0.35, r: 1, g: 0.8, b: 0.3 });
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        var mat = new THREE.PointsMaterial({
            size: 0.26,
            map: this._getWeatherSpriteTex(),
            vertexColors: true,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this._sparkPool = new THREE.Points(geo, mat);
        this._sparkPool.frustumCulled = false;
        this._fxGroup.add(this._sparkPool);
    };

    Combat2Engine3D.prototype._bindContextEvents = function () {
        var self = this;
        this._canvas.addEventListener('webglcontextlost', function (e) {
            e.preventDefault();
            self._contextLost = true;
            if (self._rafId) {
                cancelAnimationFrame(self._rafId);
                self._rafId = 0;
            }
        });
        this._canvas.addEventListener('webglcontextrestored', function () {
            self._contextLost = false;
            self._lastTerrainSig = '';
            self._lastSurfSig = '';
            self._lastAuraSig = '';
            self._lastTetherSig = '';
            if (self._hexRingHashes) { for (var rci = 0; rci < self._hexRingHashes.length; rci++) self._hexRingHashes[rci] = -1; }
            if (self._hexColorHashes) { for (var cci = 0; cci < self._hexColorHashes.length; cci++) self._hexColorHashes[cci] = -1; }
            self._shadowDirty = true;
            self._platesDirty = true;
            if (self._lastState) {
                self.syncState(self._lastState);
            }
            self._wake();
        });
    };

    Combat2Engine3D.prototype._onVisibilityChange = function () {
        if (typeof document === 'undefined') return;
        if (document.hidden) {
            if (this._rafId) {
                cancelAnimationFrame(this._rafId);
                this._rafId = 0;
            }
        } else if (this._active) {
            this._lastFrame = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            this._canvasRect = null;
            this._wake();
        }
    };

    Combat2Engine3D.prototype.mount = function (viewportEl, payload) {
        if (!viewportEl || !this._ensureInit()) return false;
        if (this._hostEl.parentNode !== viewportEl) {
            if (viewportEl.firstChild) {
                viewportEl.insertBefore(this._hostEl, viewportEl.firstChild);
            } else {
                viewportEl.appendChild(this._hostEl);
            }
        }
        this._active = true;
        this._callbacks = (payload && (payload.onTileTap || payload.onUnitTap || payload.onTileHover))
            ? {
                onTileTap: payload.onTileTap || null,
                onUnitTap: payload.onUnitTap || null,
                onTileHover: payload.onTileHover || null,
            }
            : null;
        this._observeResize(viewportEl);
        this.resize();
        this.syncState(payload);
        // Pre-compila shaders WebGL/ANGLE uma unica vez no mount (zero stutter no 1o feitiço)
        if (!this._shadersWarmed && this._renderer && typeof this._renderer.compile === 'function') {
            try {
                this._renderer.compile(this._scene, this._camera);
                this._shadersWarmed = true;
            } catch (_) {}
        }
        this._wake();
        return true;
    };

    Combat2Engine3D.prototype.dispose = function () {
        this.unmount();
        this._callbacks = null;
        try {
            if (this._renderer && this._renderer.domElement) {
                this._renderer.domElement.style.filter = '';
            }
        } catch (_) {}
        try {
            if (typeof document !== 'undefined' && this._boundVisibility) {
                document.removeEventListener('visibilitychange', this._boundVisibility);
            }
        } catch (_) {}
        var _groups = [
            this._terrainGroup, this._propsGroup, this._surfaceGroup,
            this._auraGroup, this._tetherGroup, this._pathGroup,
            this._aimGroup, this._aoeGroup, this._unitsGroup, this._fxGroup
        ];
        for (var gi = 0; gi < _groups.length; gi++) {
            try { this._disposeGroup(_groups[gi]); } catch (_) {}
        }
        try {
            var _dicts = [this._sharedGeos, this._sharedMats, this._fxSharedMats, this._rolePedMats, this._surfaceTypeMats, this._biomeTextures, this._unitTexCache];
            for (var di = 0; di < _dicts.length; di++) {
                var dObj = _dicts[di];
                if (!dObj) continue;
                for (var dk in dObj) {
                    if (dObj[dk] && typeof dObj[dk].dispose === 'function') {
                        dObj[dk].dispose();
                    }
                }
            }
            if (this._weatherSpriteTex && typeof this._weatherSpriteTex.dispose === 'function') {
                this._weatherSpriteTex.dispose();
            }
            if (this._cliffStrataTex && typeof this._cliffStrataTex.dispose === 'function') {
                this._cliffStrataTex.dispose();
            }
            if (this._weatherPoints) {
                if (this._weatherPoints.geometry && typeof this._weatherPoints.geometry.dispose === 'function') this._weatherPoints.geometry.dispose();
                if (this._weatherPoints.material && typeof this._weatherPoints.material.dispose === 'function') this._weatherPoints.material.dispose();
            }
            if (this._renderer && typeof this._renderer.dispose === 'function') {
                this._renderer.dispose();
            }
            if (this._renderer && !this._contextLost && typeof this._renderer.forceContextLoss === 'function') {
                this._renderer.forceContextLoss();
            }
        } catch (_) {}
        this._terrainGroup = null;
        this._propsGroup = null;
        this._surfaceGroup = null;
        this._auraGroup = null;
        this._tetherGroup = null;
        this._pathGroup = null;
        this._aimGroup = null;
        this._aoeGroup = null;
        this._unitsGroup = null;
        this._fxGroup = null;
        this._tableRimMesh = null;
        this._sharedGeos = {};
        this._sharedMats = {};
        this._fxSharedMats = {};
        this._mmPool = [];
        this._windupNodes = null;
        this._shadersWarmed = false;
        this._rolePedMats = {};
        this._surfaceTypeMats = {};
        this._biomeTextures = {};
        this._unitTexCache = {};
        this._unitTexOrder = [];
        this._propInstances = [];
        this._interactiveMeta = [];
        this._interactiveColliders = [];
        this._beaconInstMesh = null;
        this._surfPool = null;
        this._surfMeta = [];
        this._auraPool = [];
        this._tetherLines = [];
        this._pathLine = null;
        this._pathPips = [];
        this._pathDestRing = null;
        this._aimLine = null;
        this._aimFlkLine = null;
        this._aimBlkRing = null;
        this._aoeMeshSphere = null;
        this._aoeMeshBox = null;
        this._aoeMeshCone = null;
        this._aoeMeshLine = null;
        this._aoeOutlineRing = null;
        this._aoeHexRingInst = null;
        this._fxRingPool = [];
        this._hexTopMesh = null;
        this._hexSkirtMesh = null;
        this._hexRingMesh = null;
        this._hexMeta = [];
        this._hexByCoord = {};
        this._hexRingHashes = [];
        this._hexColorHashes = [];
        this._weatherSpriteTex = null;
        this._cliffStrataTex = null;
        this._weatherPoints = null;
        this._sparkPool = null;
        this._sparkData = [];
        this._unitNodes = {};
        this._unitPlates = {};
        this._unitPlatePos = {};
        this._objPlates = {};
        this._hostEl = null;
        this._canvas = null;
        this._hudEl = null;
        this._renderer = null;
        this._scene = null;
        this._camera = null;
        this._initialized = false;
        this._contextLost = false;
        this._lastW = 0;
        this._lastH = 0;
        this._lastDpr = 0;
        this._canvasRect = null;
        this._platesDirty = true;
        this._shadowDirty = true;
        this._idleWaitFrames = 0;
        this._frameTick = 0;
        this._shakeUntil = 0;
        this._hoveredHex = null;
        this._lastState = null;
        this._lastTerrainSig = '';
        this._lastSurfSig = '';
        this._lastAuraSig = '';
        this._lastTetherSig = '';
        this._lastProjSig = '';
        this._lastCombatKey = '';
    };

    Combat2Engine3D.prototype.unmount = function () {
        this._active = false;
        this._callbacks = null;
        try {
            if (this._renderer && this._renderer.domElement) {
                this._renderer.domElement.style.filter = '';
            }
        } catch (_) {}
        if (this._hostEl && this._hostEl.parentNode) {
            this._hostEl.parentNode.removeChild(this._hostEl);
        }
        if (this._rafId) {
            cancelAnimationFrame(this._rafId);
            this._rafId = 0;
        }
        if (this._roRaf) {
            cancelAnimationFrame(this._roRaf);
            this._roRaf = 0;
        }
        if (this._resizeObserver) {
            try { this._resizeObserver.disconnect(); } catch {}
            this._roTarget = null;
        }
        if (this._animations && this._animations.length) {
            var _flushNow = performance.now() + 1e7;
            for (var ai = this._animations.length - 1; ai >= 0; ai--) {
                try { this._animations[ai].update(_flushNow); } catch (_) {}
            }
            this._animations.length = 0;
        }
        this._activeSparks = 0;
        if (this._sparkPool) this._sparkPool.visible = false;
        if (this._aoeFlashLight) this._aoeFlashLight.intensity = 0;
        if (this._fxRingPool) {
            for (var ri = 0; ri < this._fxRingPool.length; ri++) {
                this._fxRingPool[ri].visible = false;
            }
        }
    };

    Combat2Engine3D.prototype._observeResize = function (viewportEl) {
        if (typeof ResizeObserver === 'undefined') return;
        if (!this._resizeObserver) {
            var self = this;
            this._resizeObserver = new ResizeObserver(function () {
                if (self._roRaf) return;
                self._roRaf = requestAnimationFrame(function () {
                    self._roRaf = 0;
                    self.resize();
                });
            });
        }
        if (this._roTarget !== viewportEl) {
            try { this._resizeObserver.disconnect(); } catch {}
            this._resizeObserver.observe(viewportEl);
            this._roTarget = viewportEl;
        }
    };

    Combat2Engine3D.prototype.resize = function () {
        if (!this._hostEl || !this._renderer || !this._camera) return;
        var w = this._hostEl.clientWidth || 384;
        var h = this._hostEl.clientHeight || 280;
        var dpr = Math.min(global.devicePixelRatio || 1, this._perfTier() === 'lite' ? 1.25 : (this._perfTier() === 'medium' ? 1.5 : 2.0));
        if (w < 16 || h < 16) return;
        if (w === this._lastW && h === this._lastH && dpr === this._lastDpr) return;
        this._lastW = w;
        this._lastH = h;
        this._lastDpr = dpr;
        this._canvasRect = null;
        this._platesDirty = true;
        this._renderer.setPixelRatio(dpr);
        this._renderer.setSize(w, h, false);
        this._camera.aspect = w / h;
        this._camera.updateProjectionMatrix();
        this._wake();
    };

    Combat2Engine3D.prototype._disposeGroup = function (grp) {
        if (!grp) return;
        while (grp.children.length > 0) {
            var child = grp.children[grp.children.length - 1];
            grp.remove(child);
            if (child.children && child.children.length > 0) {
                this._disposeGroup(child);
            }
            if (child.userData && child.userData.ownGeo && child.geometry) {
                child.geometry.dispose();
            }
            if (child.userData && child.userData.ownMat && child.material) {
                child.material.dispose();
            }
            if (typeof child.dispose === 'function') {
                child.dispose();
            }
        }
    };

    Combat2Engine3D.prototype._getBiomeTex = function (biomeKey) {
        if (!this._biomeTextures[biomeKey]) {
            this._biomeTextures[biomeKey] = createBiomeTexture(biomeKey);
        }
        return this._biomeTextures[biomeKey];
    };

    Combat2Engine3D.prototype._buildTerrain = function (payload) {
        var cols = payload.cols || 14;
        var rows = payload.rows || 12;
        var biomeKey = _normalizeBiome3D(payload.biome || 'forest');
        var cfg = BIOME_CONFIGS[biomeKey] || BIOME_CONFIGS.forest;
        var rawW = String(payload.weather || 'clear').toLowerCase().trim();

        this._disposeGroup(this._terrainGroup);
        this._disposeGroup(this._propsGroup);
        for (var oPk in this._objPlates) {
            var oPl = this._objPlates[oPk];
            if (oPl && oPl.parentNode) oPl.parentNode.removeChild(oPl);
        }
        this._objPlates = {};
        this._interactiveMeta = [];
        this._interactiveColliders = [];
        this._beaconInstMesh = null;
        this._lastSurfSig = '';
        this._lastAuraSig = '';
        this._lastTetherSig = '';

        // Atualiza atmosfera e iluminacao do bioma + modulacao sutil de clima
        this._scene.background.set(cfg.bg);
        this._scene.fog.color.set(cfg.fogColor);
        this._hemiLight.color.set(cfg.hemiSky);
        this._hemiLight.groundColor.set(cfg.hemiGround);
        this._hemiLight.intensity = 1.25;
        this._keyLight.color.set(cfg.keyColor);
        this._keyLight.intensity = cfg.keyInt + 0.18;
        this._rimLight.color.set(cfg.rimColor);
        this._rimLight.intensity = cfg.rimInt + 0.12;
        if (!this._tmpColor) this._tmpColor = new THREE.Color();
        if (rawW === 'storm' || rawW === 'rain') {
            this._scene.background.multiplyScalar(0.84);
            this._scene.fog.color.lerp(this._tmpColor.set('#182436'), 0.25);
            this._keyLight.intensity *= 0.84;
        } else if (rawW === 'fog') {
            this._scene.fog.color.lerp(this._tmpColor.set('#64748b'), 0.28);
            this._keyLight.intensity *= 0.88;
        } else if (rawW === 'snow') {
            this._scene.fog.color.lerp(this._tmpColor.set('#94a3b8'), 0.24);
            this._keyLight.intensity *= 0.90;
        } else if (rawW === 'sand') {
            this._scene.fog.color.lerp(this._tmpColor.set('#b45309'), 0.18);
        }
        // Ciclo diegetico de 6 periodos (late_night | dawn | day | afternoon | dusk | night)
        var dayPhase = payload.dayPhase ? String(payload.dayPhase).toLowerCase().trim() : '';
        var isIndoor = !!payload.indoor;
        if (dayPhase || isIndoor) {
            if (isIndoor) {
                // Mantem atmosfera subterranea com a mesma nitidez e leitura visual do tabuleiro Combat2
                this._scene.background.multiplyScalar(0.78);
                this._scene.fog.color.lerp(this._tmpColor.set('#141a28'), 0.28);
                this._keyLight.intensity *= 0.88;
                this._hemiLight.intensity = 1.05;
                this._rimLight.intensity = Math.max(this._rimLight.intensity, 1.05);
            } else if (dayPhase === 'afternoon') {
                this._keyLight.color.lerp(this._tmpColor.set('#ffe6b0'), 0.25);
                this._keyLight.intensity *= 1.04;
            } else if (dayPhase === 'dawn') {
                this._keyLight.color.lerp(this._tmpColor.set('#ffb068'), 0.45);
                this._keyLight.intensity *= 0.86;
                this._scene.fog.color.lerp(this._tmpColor.set('#3f2d24'), 0.26);
            } else if (dayPhase === 'dusk') {
                this._keyLight.color.lerp(this._tmpColor.set('#d96b34'), 0.55);
                this._keyLight.intensity *= 0.74;
                this._scene.background.multiplyScalar(0.76);
                this._scene.fog.color.lerp(this._tmpColor.set('#3b1f1c'), 0.34);
            } else if (dayPhase === 'night') {
                this._keyLight.color.lerp(this._tmpColor.set('#6e86ba'), 0.65);
                this._keyLight.intensity *= 0.48;
                this._hemiLight.intensity = 0.76;
                this._scene.background.multiplyScalar(0.46);
                this._scene.fog.color.lerp(this._tmpColor.set('#0f172a'), 0.46);
            } else if (dayPhase === 'late_night') {
                this._keyLight.color.lerp(this._tmpColor.set('#4c5f94'), 0.75);
                this._keyLight.intensity *= 0.38;
                this._hemiLight.intensity = 0.66;
                this._scene.background.multiplyScalar(0.36);
                this._scene.fog.color.lerp(this._tmpColor.set('#090d16'), 0.56);
            }
        }
        this._accentLight1.color.set(cfg.accentColor);
        this._accentLight2.color.set(cfg.accentColor);
        this._accentLight1.intensity = 0;
        this._accentLight2.intensity = 0;
        this._envAccentBoost = (isIndoor || dayPhase === 'night' || dayPhase === 'late_night') ? 1.75 : 1.0;

        // Zoom out amplo e proporcional ao tamanho real do tabuleiro
        this._cam.maxRadius = Math.max(54, Math.max(cols, rows) * 3.85);
        if (this._keyLight && this._keyLight.castShadow && this._keyLight.shadow && this._keyLight.shadow.camera) {
            var sHalf = Math.max(20, Math.max(cols * COL_STEP, rows * ROW_STEP) * 0.62);
            var scCam = this._keyLight.shadow.camera;
            scCam.left = -sHalf;
            scCam.right = sHalf;
            scCam.top = sHalf;
            scCam.bottom = -sHalf;
            scCam.updateProjectionMatrix();
        }

        // Diorama tabletop frame ao redor do mapa
        var tableW = cols * COL_STEP + 4.4;
        var tableD = rows * ROW_STEP + 4.4;
        var frameGeo = new THREE.BoxGeometry(tableW, 0.7, tableD);
        var frameMat = new THREE.MeshLambertMaterial({ color: cfg.tableColor });
        var tableMesh = new THREE.Mesh(frameGeo, frameMat);
        tableMesh.position.set(0, -1.35, 0);
        tableMesh.userData = { ownGeo: true, ownMat: true };
        var trimGeo = new THREE.EdgesGeometry(frameGeo);
        var trimMat = new THREE.LineBasicMaterial({ color: '#8a692c', transparent: true, opacity: 0.48 });
        var trimLines = new THREE.LineSegments(trimGeo, trimMat);
        trimLines.position.set(0, -1.345, 0);
        trimLines.userData = { ownGeo: true, ownMat: true };
        this._terrainGroup.add(tableMesh, trimLines);

        var count = cols * rows;
        var tex = this._getBiomeTex(biomeKey);
        var topMat = new THREE.MeshLambertMaterial({
            map: tex,
            flatShading: true
        });
        var skirtMat = new THREE.MeshLambertMaterial({
            color: '#ffffff',
            map: this._cliffStrataTex,
            flatShading: true
        });
        var ringMat = new THREE.MeshBasicMaterial({
            color: '#ffffff',
            transparent: true,
            opacity: 0.72,
            depthWrite: false
        });

        this._hexTopMesh = new THREE.InstancedMesh(this._sharedGeos.hexTop, topMat, count);
        this._hexSkirtMesh = new THREE.InstancedMesh(this._sharedGeos.hexSkirt, skirtMat, count);
        this._hexRingMesh = new THREE.InstancedMesh(this._sharedGeos.hexRing, ringMat, count);

        this._hexTopMesh.userData = { ownMat: true };
        this._hexSkirtMesh.userData = { ownMat: true };
        this._hexRingMesh.userData = { ownMat: true };

        if (this._renderer && this._renderer.shadowMap.enabled) {
            this._hexTopMesh.receiveShadow = true;
            this._hexSkirtMesh.receiveShadow = true;
        }

        this._hexMeta = new Array(count);
        this._hexRingHashes = new Array(count);
        this._hexColorHashes = new Array(count);
        for (var hi = 0; hi < count; hi++) { this._hexRingHashes[hi] = -1; this._hexColorHashes[hi] = -1; }
        this._hexByCoord = {};
        this._propInstances = [];

        var dummy = new THREE.Object3D();
        var skirtDummy = new THREE.Object3D();
        var propDummy = new THREE.Object3D();
        var colObj = new THREE.Color();
        var skirtColObj = new THREE.Color();
        var elevMap = payload.elevationMap || {};
        var obsMap = payload.obstacleMap || {};
        var dtMap = payload.difficultMap || {};

        var idx = 0;
        var accentSpots = [];
        var propBuckets = {};
        function pushProp(bucketKey, geo, mat, hexKey, px, py, pz, rx, ry, rz, sx, sy, sz, castShadow) {
            if (!propBuckets[bucketKey]) {
                propBuckets[bucketKey] = { geo: geo, mat: mat, castShadow: !!castShadow, items: [] };
            }
            propDummy.position.set(px, py, pz);
            propDummy.rotation.set(rx || 0, ry || 0, rz || 0);
            propDummy.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
            propDummy.updateMatrix();
            propBuckets[bucketKey].items.push({ hexKey: hexKey, matrix: propDummy.matrix.clone() });
        }

        for (var col = 0; col < cols; col++) {
            for (var row = 0; row < rows; row++) {
                var key = cellKey(col, row);
                var wPos = hexToWorld(col, row, cols, rows);
                var elevObj = elevMap[key];
                var elev = elevObj ? (elevObj.elevation | 0) : 0;
                var obs = obsMap[key] || null;
                var dt = dtMap[key] || null;

                var topY = BASE_TOP_Y + elev * ELEV_STEP_Y;
                if (topY < -0.5) topY = -0.5;

                // Top cap
                dummy.position.set(wPos.x, topY - 0.08, wPos.z);
                dummy.scale.set(1, 1, 1);
                dummy.rotation.set(0, 0, 0);
                dummy.updateMatrix();
                this._hexTopMesh.setMatrixAt(idx, dummy.matrix);

                // Skirt cliff extending cleanly down to table top (-1.0)
                var skirtHeight = Math.max(0.2, (topY - 0.16) - (-1.02));
                skirtDummy.position.set(wPos.x, -1.02 + skirtHeight * 0.5, wPos.z);
                skirtDummy.scale.set(1, skirtHeight, 1);
                skirtDummy.updateMatrix();
                this._hexSkirtMesh.setMatrixAt(idx, skirtDummy.matrix);

                var palIdx = Math.floor(seededNoise(col, row, 11) * cfg.baseColors.length);
                var baseColorHex = cfg.baseColors[palIdx] || cfg.baseColors[0];
                colObj.set(baseColorHex);
                if (elev > 0) colObj.offsetHSL(0, 0, 0.06 * Math.min(2, elev));
                else if (elev < 0) colObj.offsetHSL(0, 0, -0.05);

                this._hexTopMesh.setColorAt(idx, colObj);
                skirtColObj.set(cfg.skirtColor);
                skirtColObj.offsetHSL(0, 0, Math.min(0.08, Math.max(-0.06, elev * 0.03 + (seededNoise(col, row, 17) - 0.5) * 0.04)));
                this._hexSkirtMesh.setColorAt(idx, skirtColObj);

                var meta = {
                    idx: idx,
                    col: col,
                    row: row,
                    key: key,
                    worldX: wPos.x,
                    worldZ: wPos.z,
                    topY: topY,
                    elev: elev,
                    baseHex: baseColorHex,
                    obs: obs,
                    dt: dt
                };
                this._hexMeta[idx] = meta;
                this._hexByCoord[key] = meta;

                // Static 3D Props (obstacles & difficult terrain) batched into InstancedMeshes
                if (obs) {
                    var litPos = this._addObstacleProp(meta, obs, biomeKey, pushProp);
                    if (litPos) accentSpots.push(litPos);
                    var isBrokenObj = !!(obs.destroyed || (obs.hp != null && obs.hp <= 0));
                    if (obs.interactive && !isBrokenObj) {
                        this._interactiveMeta.push({
                            key: key,
                            col: col,
                            row: row,
                            worldX: wPos.x,
                            worldZ: wPos.z,
                            topY: topY,
                            name: obs.name || 'Objeto',
                            objKind: String(obs.obstacle_kind || obs.objKind || ''),
                            onBreak: String(obs.on_break || obs.onBreak || ''),
                            hp: obs.hp,
                            maxHp: obs.max_hp || obs.maxHp || obs.hp,
                            destroyed: false,
                            hidden: false,
                            beaconIdx: -1
                        });
                    }
                } else if (dt) {
                    this._addDifficultProp(meta, dt, pushProp);
                }

                idx++;
            }
        }

        var shadowsOn = !!(this._renderer && this._renderer.shadowMap.enabled);
        for (var bk in propBuckets) {
            var bData = propBuckets[bk];
            var bCount = bData.items.length;
            if (!bCount) continue;
            var iMesh = new THREE.InstancedMesh(bData.geo, bData.mat, bCount);
            iMesh.castShadow = shadowsOn && bData.castShadow;
            iMesh.receiveShadow = shadowsOn;
            iMesh.userData = { ownGeo: false, ownMat: false };
            for (var bi = 0; bi < bCount; bi++) {
                iMesh.setMatrixAt(bi, bData.items[bi].matrix);
                this._propInstances.push({
                    mesh: iMesh,
                    idx: bi,
                    hexKey: bData.items[bi].hexKey,
                    matrix: bData.items[bi].matrix,
                    hidden: false
                });
            }
            iMesh.instanceMatrix.needsUpdate = true;
            this._propsGroup.add(iMesh);
        }

        this._hexTopMesh.instanceMatrix.needsUpdate = true;
        if (this._hexTopMesh.instanceColor) this._hexTopMesh.instanceColor.needsUpdate = true;
        this._hexSkirtMesh.instanceMatrix.needsUpdate = true;
        if (this._hexSkirtMesh.instanceColor) this._hexSkirtMesh.instanceColor.needsUpdate = true;

        if (this._interactiveMeta.length > 0) {
            var bMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false });
            this._beaconInstMesh = new THREE.InstancedMesh(this._sharedGeos.beaconDiamond, bMat, this._interactiveMeta.length);
            this._beaconInstMesh.userData = { ownMat: true };
            var bDum = this._ringDummy;
            var bCol = this._tmpColor || (this._tmpColor = new THREE.Color());
            for (var ii = 0; ii < this._interactiveMeta.length; ii++) {
                var itMeta = this._interactiveMeta[ii];
                itMeta.beaconIdx = ii;
                itMeta.baseBeaconY = itMeta.topY + 1.18;
                bDum.position.set(itMeta.worldX, itMeta.baseBeaconY, itMeta.worldZ);
                bDum.rotation.set(0, ii * 0.7, 0);
                bDum.scale.set(1, 1, 1);
                bDum.updateMatrix();
                this._beaconInstMesh.setMatrixAt(ii, bDum.matrix);
                var bcHex = itMeta.objKind === 'oil_barrel' ? '#f59e0b'
                    : (itMeta.objKind === 'water_cask' ? '#38bdf8'
                    : (itMeta.objKind === 'brazier' ? '#ff6d24'
                    : (itMeta.objKind === 'arcane_crystal' ? '#67e8f9' : '#fde047')));
                bCol.set(bcHex);
                this._beaconInstMesh.setColorAt(ii, bCol);

                var cMesh = new THREE.Mesh(this._sharedGeos.hitCyl, this._sharedMats.hitInvisible);
                cMesh.position.set(itMeta.worldX, itMeta.topY + 0.45, itMeta.worldZ);
                cMesh.scale.set(0.84, 0.56, 0.84);
                cMesh.userData = { interactiveKey: itMeta.key, col: itMeta.col, row: itMeta.row };
                this._propsGroup.add(cMesh);
                this._interactiveColliders.push(cMesh);

                if (this._hudEl) {
                    var oPlate = document.createElement('div');
                    oPlate.className = 'c2-3d-plate c2-3d-plate--object';
                    if (payload.hideObjectHp) {
                        oPlate.textContent = '◆ ' + (itMeta.labelText || itMeta.name);
                    } else {
                        var iconTxt = itMeta.objKind === 'oil_barrel' ? '🔥 '
                            : (itMeta.objKind === 'water_cask' ? '💧 '
                            : (itMeta.objKind === 'brazier' ? '🕯️ '
                            : (itMeta.objKind === 'arcane_crystal' ? '💎 ' : '📦 ')));
                        var hpTxt = (itMeta.hp != null) ? (' ' + itMeta.hp + 'PV') : '';
                        oPlate.textContent = iconTxt + itMeta.name + hpTxt;
                    }
                    var _selfRef = this;
                    (function (colC, rowC) {
                        var dX = 0, dY = 0;
                        oPlate.addEventListener('pointerdown', function (ev) { dX = ev.clientX; dY = ev.clientY; });
                        oPlate.addEventListener('click', function (ev) {
                            if (Math.hypot(ev.clientX - dX, ev.clientY - dY) > 10) return;
                            ev.stopPropagation();
                            var _cb = (_selfRef._callbacks && _selfRef._callbacks.onTileTap) || global.__simOnCombat3DTileTap;
                            if (typeof _cb === 'function') _cb(colC, rowC, ev.pointerType || 'mouse');
                        });
                    })(itMeta.col, itMeta.row);
                    this._hudEl.appendChild(oPlate);
                    this._objPlates[itMeta.key] = oPlate;
                }
            }
            this._beaconInstMesh.instanceMatrix.needsUpdate = true;
            if (this._beaconInstMesh.instanceColor) this._beaconInstMesh.instanceColor.needsUpdate = true;
            this._propsGroup.add(this._beaconInstMesh);
        }

        this._terrainGroup.add(this._hexSkirtMesh, this._hexTopMesh, this._hexRingMesh);

        this._shadowDirty = true;
        this._platesDirty = true;

        // Posiciona ate 2 luzes de destaque pré-alocadas (monolitos/vulcao/masmorra)
        var _aBoost = this._envAccentBoost || 1.0;
        if (accentSpots.length > 0) {
            this._accentLight1.position.copy(accentSpots[0]);
            this._accentLight1.intensity = 2.6 * _aBoost;
        }
        if (accentSpots.length > 1) {
            this._accentLight2.position.copy(accentSpots[accentSpots.length - 1]);
            this._accentLight2.intensity = 2.2 * _aBoost;
        } else if (biomeKey === 'volcanic') {
            this._accentLight1.position.set(0, 1.5, 0);
            this._accentLight1.intensity = 2.8 * _aBoost;
        }
    };

    Combat2Engine3D.prototype._addObstacleProp = function (meta, obs, biomeKey, pushProp) {
        var wx = meta.worldX;
        var wy = meta.topY;
        var wz = meta.worldZ;
        var hk = meta.key;

        var cov = obs.cover || 'half';
        var objKind = String(obs.obstacle_kind || obs.objKind || '').toLowerCase();
        var nameLow = String(obs.name || '').toLowerCase();
        var isBroken = !!(obs.destroyed || (obs.hp != null && obs.hp <= 0));
        var accentSpot = null;

        if (isBroken) {
            pushProp('deb_rubble', this._sharedGeos.pebble, this._sharedMats.damagedDebris, hk, wx - 0.16, wy + 0.08, wz + 0.10, 0.3, 0.9, 0.2, 1.3, 0.55, 1.2, false);
            pushProp('deb_plank', this._sharedGeos.barricade, this._sharedMats.damagedDebris, hk, wx + 0.12, wy + 0.06, wz - 0.08, 0.08, 0.7, 0.1, 0.65, 0.28, 0.65, false);
            return null;
        }

        if (objKind === 'oil_barrel') {
            pushProp('oil_body', this._sharedGeos.barrelBody, this._sharedMats.oilWood, hk, wx, wy + 0.33, wz, 0, 0, 0, 1, 1, 1, true);
            pushProp('oil_band', this._sharedGeos.barrelBand, this._sharedMats.oilBand, hk, wx, wy + 0.36, wz, 0, 0, 0, 1, 1, 1, false);
            return null;
        }
        if (objKind === 'water_cask') {
            pushProp('water_body', this._sharedGeos.barrelBody, this._sharedMats.waterWood, hk, wx, wy + 0.33, wz, 0, 0, 0, 1.04, 0.96, 1.04, true);
            pushProp('water_band', this._sharedGeos.barrelBand, this._sharedMats.waterBand, hk, wx, wy + 0.35, wz, 0, 0, 0, 1.04, 1, 1.04, false);
            return null;
        }
        if (objKind === 'brazier') {
            pushProp('brazier_bowl', this._sharedGeos.brazierBowl, this._sharedMats.brazierIron, hk, wx, wy + 0.21, wz, 0, 0, 0, 1, 1, 1, true);
            pushProp('brazier_coal', this._sharedGeos.brazierCoal, this._sharedMats.brazierEmber, hk, wx, wy + 0.42, wz, 0, 0, 0, 1, 1, 1, false);
            return new THREE.Vector3(wx, wy + 0.9, wz);
        }
        if (objKind === 'arcane_crystal') {
            pushProp('boulder', this._sharedGeos.boulder, this._sharedMats.boulder, hk, wx, wy + 0.14, wz, 0, 0.5, 0, 0.85, 0.42, 0.85, true);
            pushProp('arcane_prism', this._sharedGeos.arcanePrism, this._sharedMats.arcanePrism, hk, wx, wy + 0.72, wz, 0.08, 0.6, -0.05, 0.85, 1.85, 0.85, false);
            return new THREE.Vector3(wx, wy + 1.25, wz);
        }
        if (objKind === 'crate') {
            pushProp('crate', this._sharedGeos.crateBox, this._sharedMats.crateWood, hk, wx, wy + 0.28, wz, 0, (seededNoise(meta.col, meta.row, 5) - 0.5) * 0.65, 0, 1, 1, 1, true);
            return null;
        }
        if (objKind === 'loot_chest') {
            pushProp('chest_base', this._sharedGeos.crateBox, this._sharedMats.oilWood, hk, wx, wy + 0.24, wz, 0, 0.2, 0, 1.08, 0.72, 0.76, true);
            pushProp('chest_trim', this._sharedGeos.barrelBand, this._sharedMats.brazierEmber, hk, wx, wy + 0.42, wz, 0, 0.2, 0, 0.42, 0.32, 0.42, false);
            return new THREE.Vector3(wx, wy + 0.85, wz);
        }
        if (objKind === 'looted_chest') {
            pushProp('chest_empty', this._sharedGeos.crateBox, this._sharedMats.damagedDebris, hk, wx, wy + 0.16, wz, 0, 0.2, 0, 0.96, 0.42, 0.68, false);
            return null;
        }
        if (objKind === 'shrine') {
            pushProp('shrine_base', this._sharedGeos.pillar, this._sharedMats.pillar, hk, wx, wy + 0.58, wz, 0, 0, 0, 0.76, 0.62, 0.76, true);
            pushProp('shrine_gem', this._sharedGeos.arcanePrism, this._sharedMats.arcanePrism, hk, wx, wy + 1.38, wz, 0, 0.5, 0, 0.62, 1.1, 0.62, false);
            return new THREE.Vector3(wx, wy + 1.5, wz);
        }
        if (objKind === 'trap_hazard') {
            pushProp('trap_ring', this._sharedGeos.barrelBand, this._sharedMats.brazierEmber, hk, wx, wy + 0.06, wz, 0, 0, 0, 1.18, 0.18, 1.18, false);
            pushProp('trap_core', this._sharedGeos.pebble, this._sharedMats.damagedDebris, hk, wx, wy + 0.08, wz, 0.1, 0.4, 0, 0.75, 0.32, 0.75, false);
            return null;
        }
        if (objKind === 'exit_portal') {
            pushProp('portal_ring', this._sharedGeos.barrelBand, this._sharedMats.runeCrystal, hk, wx, wy + 0.08, wz, 0, 0, 0, 1.45, 0.24, 1.45, false);
            pushProp('portal_core', this._sharedGeos.crystal, this._sharedMats.arcanePrism, hk, wx, wy + 1.02, wz, 0, 0.4, 0, 0.75, 1.55, 0.75, false);
            return new THREE.Vector3(wx, wy + 1.4, wz);
        }

        if (cov === 'total') {
            if (nameLow.indexOf('glacial') >= 0 || nameLow.indexOf('gelo') >= 0) {
                pushProp('ice_wall', this._sharedGeos.spire, this._sharedMats.iceWall, hk, wx, wy + 0.96, wz, 0, 0, 0, 1, 1, 1, true);
            } else if (nameLow.indexOf('estalagmite') >= 0 || nameLow.indexOf('pináculo') >= 0 || nameLow.indexOf('pinaculo') >= 0) {
                pushProp('spire', this._sharedGeos.spire, this._sharedMats.spire, hk, wx, wy + 0.96, wz, 0, 0, 0, 1, 1, 1, true);
            } else if (nameLow.indexOf('carvalho') >= 0 || nameLow.indexOf('cipreste') >= 0 || nameLow.indexOf('árvore') >= 0 || nameLow.indexOf('arvore') >= 0 || (biomeKey === 'forest' && nameLow.indexOf('pilar') < 0 && nameLow.indexOf('monólito') < 0 && nameLow.indexOf('monolito') < 0)) {
                pushProp('trunk', this._sharedGeos.trunk, this._sharedMats.trunk, hk, wx, wy + 0.46, wz, 0, 0, 0, 1, 1, 1, true);
                pushProp('canopy_low', this._sharedGeos.canopyLow, this._sharedMats.canopy, hk, wx, wy + 1.25, wz, 0, 0, 0, 1, 1, 1, true);
                pushProp('canopy_high', this._sharedGeos.canopyHigh, this._sharedMats.canopy, hk, wx, wy + 1.88, wz, 0, 0, 0, 1, 1, 1, false);
            } else {
                pushProp('pillar', this._sharedGeos.pillar, this._sharedMats.pillar, hk, wx, wy + 0.92, wz, 0, 0, 0, 1, 1, 1, true);
                pushProp('crystal', this._sharedGeos.crystal, this._sharedMats.runeCrystal, hk, wx, wy + 2.02, wz, 0, 0, 0, 1, 1, 1, false);
                accentSpot = new THREE.Vector3(wx, wy + 2.1, wz);
            }
        } else if (cov === 'three_quarters') {
            if (nameLow.indexOf('sarcófago') >= 0 || nameLow.indexOf('sarcofago') >= 0 || nameLow.indexOf('altar') >= 0) {
                var sRot = (seededNoise(meta.col, meta.row, 4) > 0.5) ? 0.2 : -0.2;
                pushProp('sarcophagus', this._sharedGeos.sarcophagus, this._sharedMats.sarcophagus, hk, wx, wy + 0.26, wz, 0, sRot, 0, 1, 1, 1, true);
            } else {
                pushProp('boulder', this._sharedGeos.boulder, this._sharedMats.boulder, hk, wx, wy + 0.34, wz, seededNoise(meta.col, meta.row, 2), seededNoise(meta.col, meta.row, 3) * 3, 0, 1.15, 0.85, 0.95, true);
            }
        } else if (nameLow.indexOf('mureta') >= 0 || nameLow.indexOf('parapeito') >= 0 || nameLow.indexOf('crista') >= 0 || nameLow.indexOf('altar') >= 0 || nameLow.indexOf('afloramento') >= 0 || objKind === 'wall' || objKind === 'rubble') {
            pushProp('low_wall', this._sharedGeos.lowWall, this._sharedMats.lowWall, hk, wx, wy + 0.24, wz, 0, (seededNoise(meta.col, meta.row, 5) - 0.5) * 0.9, 0, 1, 1, 1, true);
        } else {
            pushProp('barricade', this._sharedGeos.barricade, this._sharedMats.barricade, hk, wx, wy + 0.21, wz, 0, (seededNoise(meta.col, meta.row, 5) - 0.5) * 0.9, 0, 1, 1, 1, true);
        }

        return accentSpot;
    };

    Combat2Engine3D.prototype._addDifficultProp = function (meta, dt, pushProp) {
        var wx = meta.worldX;
        var wy = meta.topY;
        var wz = meta.worldZ;
        var hk = meta.key;

        if (dt.hazard_kind === 'damage') {
            for (var s = 0; s < 4; s++) {
                var ang = (s / 4) * Math.PI * 2 + 0.4;
                pushProp('dt_spike', this._sharedGeos.spike, this._sharedMats.thorns, hk, wx + Math.cos(ang) * 0.34, wy + 0.16, wz + Math.sin(ang) * 0.34, 0, 0, (seededNoise(meta.col, meta.row, s + 9) - 0.5) * 0.4, 1, 1, 1, false);
            }
        } else if (dt.hazard_kind === 'save_prone') {
            pushProp('dt_ice_puddle', this._sharedGeos.puddle, this._sharedMats.iceHazard, hk, wx, wy + 0.02, wz, 0, 0, 0, 1, 1, 1, false);
            pushProp('dt_ice_shard', this._sharedGeos.iceShard, this._sharedMats.iceHazard, hk, wx + 0.22, wy + 0.12, wz - 0.15, 0, 0, 0, 1, 1, 1, false);
        } else if (dt.kind === 'mud') {
            pushProp('dt_mud', this._sharedGeos.puddle, this._sharedMats.mud, hk, wx, wy + 0.018, wz, 0, 0, 0, 1, 1, 1, false);
        } else {
            for (var r = 0; r < 3; r++) {
                var a2 = r * 2.1;
                pushProp('dt_pebble', this._sharedGeos.pebble, this._sharedMats.rubble, hk, wx + Math.cos(a2) * 0.32, wy + 0.09, wz + Math.sin(a2) * 0.32, a2, a2 * 0.7, 0, 1, 1, 1, false);
            }
        }
    };

    Combat2Engine3D.prototype._markInteractiveBroken = function (hexKey) {
        if (!hexKey) return false;
        var brokenAny = false;
        if (this._propInstances && this._propInstances.length > 0) {
            var dirtyMeshes = {};
            for (var pi = 0; pi < this._propInstances.length; pi++) {
                var entry = this._propInstances[pi];
                if (entry.hexKey === hexKey && !entry.hidden) {
                    entry.hidden = true;
                    entry.mesh.setMatrixAt(entry.idx, this._zeroMatrix);
                    dirtyMeshes[entry.mesh.uuid] = entry.mesh;
                    brokenAny = true;
                }
            }
            for (var mk in dirtyMeshes) {
                dirtyMeshes[mk].instanceMatrix.needsUpdate = true;
            }
        }
        for (var ii = 0; ii < this._interactiveMeta.length; ii++) {
            var it = this._interactiveMeta[ii];
            if (it.key === hexKey && !it.destroyed) {
                it.destroyed = true;
                brokenAny = true;
                if (this._beaconInstMesh && it.beaconIdx >= 0) {
                    this._beaconInstMesh.setMatrixAt(it.beaconIdx, this._zeroMatrix);
                    this._beaconInstMesh.instanceMatrix.needsUpdate = true;
                }
                var pl = this._objPlates[it.key];
                if (pl) pl.style.display = 'none';
            }
        }
        if (this._interactiveColliders && this._interactiveColliders.length > 0) {
            for (var ici = this._interactiveColliders.length - 1; ici >= 0; ici--) {
                var ic = this._interactiveColliders[ici];
                if (ic && ic.userData && ic.userData.interactiveKey === hexKey) {
                    if (ic.parent) ic.parent.remove(ic);
                    this._interactiveColliders.splice(ici, 1);
                    brokenAny = true;
                }
            }
        }
        if (brokenAny) {
            this._shadowDirty = true;
            this._platesDirty = true;
        }
        return brokenAny;
    };

    Combat2Engine3D.prototype._syncTerrainState = function (payload) {
        if (!this._hexTopMesh || !this._hexRingMesh) return;
        var visionMap = payload.partyVisionMap || {};
        var reachMap = payload.reachableMap || {};
        var inReachMap = payload.inReachMap || {};
        var obsMap = payload.obstacleMap || {};
        var previewHex = payload.previewMoveHex || null;
        var showTac = !!payload.showTacticalLayer;
        var selecting = !!payload.selectingTarget;

        var ringDummy = this._ringDummy || (this._ringDummy = new THREE.Object3D());
        var tileColor = this._tmpColorA || (this._tmpColorA = new THREE.Color());
        var ringColor = this._tmpColorB || (this._tmpColorB = new THREE.Color());
        var anyRingDirty = false;
        var anyColorDirty = false;

        for (var i = 0; i < this._hexMeta.length; i++) {
            var meta = this._hexMeta[i];
            var vis = visionMap[meta.key];
            var isRevealed = !!(vis && vis.visible);
            var isDim = !!(vis && vis.dim);
            var isFogged = !isRevealed && !isDim;

            var _elevKey = Math.max(-2, Math.min(2, meta.elev || 0)) + 2;
            var cCode = isFogged ? 10 : (isDim ? 11 : _elevKey);
            if (!this._hexColorHashes || this._hexColorHashes[i] !== cCode) {
                if (!this._hexColorHashes) this._hexColorHashes = [];
                this._hexColorHashes[i] = cCode;
                anyColorDirty = true;
                tileColor.set(meta.baseHex);
                if (isFogged) {
                    tileColor.multiplyScalar(0.28);
                } else if (isDim) {
                    tileColor.multiplyScalar(0.62);
                } else if (meta.elev > 0) {
                    tileColor.offsetHSL(0, 0, 0.06 * Math.min(2, meta.elev));
                } else if (meta.elev < 0) {
                    tileColor.offsetHSL(0, 0, -0.05);
                }
                this._hexTopMesh.setColorAt(i, tileColor);
            }

            var isHovered = this._hoveredHex && this._hoveredHex.col === meta.col && this._hoveredHex.row === meta.row;
            var isPreviewDest = previewHex && previewHex.col === meta.col && previewHex.row === meta.row;
            var isReach = !isFogged && !selecting && reachMap[meta.key] != null;
            var isTargetReach = !isFogged && selecting && inReachMap[meta.key] != null;

            var rCode = 0;
            var ringScale = 0.96;
            if (isPreviewDest || isHovered) {
                ringColor.set('#ffd54f');
                rCode = 1;
                ringScale = 0.99;
            } else if (isReach) {
                ringColor.set(meta.dt ? '#f59e0b' : '#34d399');
                rCode = meta.dt ? 2 : 3;
            } else if (isTargetReach) {
                ringColor.set('#f87171');
                rCode = 4;
            } else if (!isFogged && vis && vis.isEdge) {
                ringColor.set('#b4893c');
                rCode = 5;
                ringScale = 0.92;
            } else if (showTac && !isFogged) {
                ringColor.set('#947338');
                rCode = 6;
                ringScale = 0.90;
            } else if (!isFogged && meta.elev > 0) {
                ringColor.set('#a88038');
                rCode = 7;
                ringScale = 0.93;
            } else if (!isFogged && meta.elev < 0) {
                ringColor.set('#475569');
                rCode = 8;
                ringScale = 0.93;
            }

            if (this._hexRingHashes[i] !== rCode) {
                this._hexRingHashes[i] = rCode;
                anyRingDirty = true;
                if (rCode > 0) {
                    ringDummy.position.set(meta.worldX, meta.topY + 0.016, meta.worldZ);
                    ringDummy.rotation.set(0, 0, 0);
                    ringDummy.scale.set(ringScale, 1, ringScale);
                } else {
                    ringDummy.position.set(0, -100, 0);
                    ringDummy.rotation.set(0, 0, 0);
                    ringDummy.scale.set(0.001, 0.001, 0.001);
                }
                ringDummy.updateMatrix();
                this._hexRingMesh.setMatrixAt(i, ringDummy.matrix);
                this._hexRingMesh.setColorAt(i, ringColor);
            }
        }

        if (anyColorDirty && this._hexTopMesh.instanceColor) this._hexTopMesh.instanceColor.needsUpdate = true;
        if (anyRingDirty) {
            this._hexRingMesh.instanceMatrix.needsUpdate = true;
            if (this._hexRingMesh.instanceColor) this._hexRingMesh.instanceColor.needsUpdate = true;
        }

        // Atualiza objetos interativos (nevoa, PV atualizado e destruicao sem rebuild)
        var brokenSet = {};
        if (this._interactiveMeta && this._interactiveMeta.length > 0) {
            var beaconDirty = false;
            for (var ii = 0; ii < this._interactiveMeta.length; ii++) {
                var it = this._interactiveMeta[ii];
                var liveObs = obsMap[it.key];
                if (!liveObs || liveObs.destroyed || (liveObs.hp != null && liveObs.hp <= 0)) {
                    if (!it.destroyed) this._markInteractiveBroken(it.key);
                    brokenSet[it.key] = true;
                    continue;
                }
                if (liveObs.hp != null && liveObs.hp !== it.hp) {
                    it.hp = liveObs.hp;
                    var oPl = this._objPlates[it.key];
                    if (oPl && !(this._lastState && this._lastState.hideObjectHp)) {
                        var iconTxt = it.objKind === 'oil_barrel' ? '🔥 '
                            : (it.objKind === 'water_cask' ? '💧 '
                            : (it.objKind === 'brazier' ? '🕯️ '
                            : (it.objKind === 'arcane_crystal' ? '💎 ' : '📦 ')));
                        oPl.textContent = iconTxt + it.name + ' ' + it.hp + 'PV';
                    }
                }
                var iv = visionMap[it.key];
                var shouldHideObj = !(iv && (iv.visible || iv.dim));
                if (shouldHideObj !== it.hidden) {
                    it.hidden = shouldHideObj;
                    this._platesDirty = true;
                    if (this._beaconInstMesh && it.beaconIdx >= 0) {
                        beaconDirty = true;
                        if (shouldHideObj) {
                            this._beaconInstMesh.setMatrixAt(it.beaconIdx, this._zeroMatrix);
                        } else {
                            ringDummy.position.set(it.worldX, it.baseBeaconY || (it.topY + 1.18), it.worldZ);
                            ringDummy.rotation.set(0, ii * 0.7, 0);
                            ringDummy.scale.set(1, 1, 1);
                            ringDummy.updateMatrix();
                            this._beaconInstMesh.setMatrixAt(it.beaconIdx, ringDummy.matrix);
                        }
                    }
                }
            }
            if (beaconDirty && this._beaconInstMesh) {
                this._beaconInstMesh.instanceMatrix.needsUpdate = true;
            }
        }

        // Oculta props em nevoa total (ou objetos ja quebrados) sem rebuild de malha
        if (this._propInstances && this._propInstances.length > 0) {
            var dirtyPropMeshes = {};
            var anyPropChanged = false;
            for (var pi = 0; pi < this._propInstances.length; pi++) {
                var entry = this._propInstances[pi];
                var pv = entry.hexKey ? visionMap[entry.hexKey] : null;
                var livePropObs = entry.hexKey ? obsMap[entry.hexKey] : null;
                var isBrokenProp = !!brokenSet[entry.hexKey] || (livePropObs && livePropObs.interactive && (livePropObs.destroyed || (livePropObs.hp != null && livePropObs.hp <= 0)));
                var shouldHide = isBrokenProp || !(pv && (pv.visible || pv.dim));
                if (shouldHide !== entry.hidden) {
                    entry.hidden = shouldHide;
                    entry.mesh.setMatrixAt(entry.idx, shouldHide ? this._zeroMatrix : entry.matrix);
                    dirtyPropMeshes[entry.mesh.uuid] = entry.mesh;
                    anyPropChanged = true;
                }
            }
            for (var mk in dirtyPropMeshes) {
                dirtyPropMeshes[mk].instanceMatrix.needsUpdate = true;
            }
            if (anyPropChanged) this._shadowDirty = true;
        }
    };

    Combat2Engine3D.prototype._syncSurfacesAndAuras = function (payload) {
        var visionMap = payload.partyVisionMap || {};
        var surfaces = (payload.surfaces && Array.isArray(payload.surfaces)) ? payload.surfaces : [];

        var visSurfs = [];
        var surfSigParts = [];
        for (var i = 0; i < surfaces.length; i++) {
            var sf = surfaces[i];
            if (!sf || sf.col == null || sf.row == null) continue;
            var sk = cellKey(sf.col, sf.row);
            var vis = visionMap[sk];
            if (!vis || (!vis.visible && !vis.dim)) continue;
            var meta = this._hexByCoord[sk];
            if (!meta) continue;
            var rawStype = String(sf.type || sf.surface_type || 'fire').toLowerCase().trim();
            var stype = SURFACE_ALIASES[rawStype] || rawStype;
            visSurfs.push({ meta: meta, stype: stype });
            surfSigParts.push(sk + ':' + stype);
        }
        var surfSig = surfSigParts.join('|');
        if (surfSig !== this._lastSurfSig) {
            this._lastSurfSig = surfSig;
            if (!this._surfPool) this._surfPool = [];
            for (var si = 0; si < visSurfs.length; si++) {
                var item = visSurfs[si];
                var sMat = this._surfaceTypeMats[item.stype] || this._surfaceTypeMats.fire;
                var sMesh = this._surfPool[si];
                if (!sMesh) {
                    sMesh = new THREE.Mesh(this._sharedGeos.surfacePlate, sMat);
                    sMesh.userData = { ownGeo: false, ownMat: false };
                    this._surfaceGroup.add(sMesh);
                    this._surfPool.push(sMesh);
                } else {
                    sMesh.material = sMat;
                }
                sMesh.position.set(item.meta.worldX, item.meta.topY + 0.025, item.meta.worldZ);
                sMesh.visible = true;
            }
            for (var sx = visSurfs.length; sx < this._surfPool.length; sx++) {
                this._surfPool[sx].visible = false;
            }
        }

        var units = payload.units || [];
        var visAuras = [];
        var auraSigParts = [];
        for (var ui = 0; ui < units.length; ui++) {
            var u = units[ui];
            if (!u || !u.alive || u.hp <= 0 || !u.auraRadius || !u.pos) continue;
            var uk = cellKey(u.pos.col, u.pos.row);
            if (u.utype === 'enemy') {
                var uVisA = visionMap[uk];
                if (!uVisA || (!uVisA.visible && !uVisA.dim)) continue;
            }
            var uMeta = this._hexByCoord[uk];
            if (!uMeta) continue;
            var rWorld = Math.max(1.2, u.auraRadius * COL_STEP * 0.85);
            var aColor = u.auraColor || '#fbbf24';
            visAuras.push({ uMeta: uMeta, rWorld: rWorld, color: aColor });
            auraSigParts.push(u.uid + ':' + uk + ':' + rWorld.toFixed(2) + ':' + aColor);
        }
        var auraSig = auraSigParts.join('|');
        if (auraSig !== this._lastAuraSig) {
            this._lastAuraSig = auraSig;
            for (var ai = 0; ai < visAuras.length; ai++) {
                var au = visAuras[ai];
                var aMesh = this._auraPool[ai];
                if (!aMesh) {
                    var aMat = new THREE.MeshBasicMaterial({
                        color: au.color,
                        transparent: true,
                        opacity: 0.62,
                        side: THREE.DoubleSide,
                        depthWrite: false
                    });
                    aMesh = new THREE.Mesh(this._sharedGeos.unitRingGeo, aMat);
                    aMesh.userData = { ownGeo: false, ownMat: true, rotateSpeed: 0.45 };
                    this._auraGroup.add(aMesh);
                    this._auraPool.push(aMesh);
                } else {
                    aMesh.material.color.set(au.color);
                }
                aMesh.position.set(au.uMeta.worldX, au.uMeta.topY + 0.04, au.uMeta.worldZ);
                aMesh.scale.set(au.rWorld, 1, au.rWorld);
                aMesh.visible = true;
            }
            for (var ax = visAuras.length; ax < this._auraPool.length; ax++) {
                this._auraPool[ax].visible = false;
            }
        }
    };

    Combat2Engine3D.prototype._syncTacticalTethers = function (payload) {
        var segs = [];
        var sigParts = [];
        var concTethers = payload.concTethers || [];
        for (var ci = 0; ci < concTethers.length; ci++) {
            var ct = concTethers[ci];
            if (!ct || ct.fromCol == null || ct.fromRow == null || ct.toCol == null || ct.toRow == null) continue;
            var mA = this._hexByCoord[cellKey(ct.fromCol, ct.fromRow)];
            var mB = this._hexByCoord[cellKey(ct.toCol, ct.toRow)];
            if (!mA || !mB) continue;
            segs.push({ ax: mA.worldX, ay: mA.topY + 0.85, az: mA.worldZ, bx: mB.worldX, by: mB.topY + 0.85, bz: mB.worldZ, lift: 0.7, color: '#c084fc', op: 0.78 });
            sigParts.push('c:' + mA.key + '-' + mB.key);
        }
        if (payload.showTacticalLayer && Array.isArray(payload.threatVectors)) {
            for (var ti = 0; ti < payload.threatVectors.length; ti++) {
                var tv = payload.threatVectors[ti];
                if (!tv || tv.fromCol == null || tv.fromRow == null || tv.toCol == null || tv.toRow == null) continue;
                var tA = this._hexByCoord[cellKey(tv.fromCol, tv.fromRow)];
                var tB = this._hexByCoord[cellKey(tv.toCol, tv.toRow)];
                if (!tA || !tB) continue;
                var tc = tv.isBoss ? '#fbbf24' : '#ef4444';
                segs.push({ ax: tA.worldX, ay: tA.topY + 0.45, az: tA.worldZ, bx: tB.worldX, by: tB.topY + 0.45, bz: tB.worldZ, lift: 0.55, color: tc, op: 0.65 });
                sigParts.push('t:' + tA.key + '-' + tB.key + ':' + tc);
            }
        }
        var tSig = sigParts.join('|');
        if (tSig === this._lastTetherSig) return;
        this._lastTetherSig = tSig;

        for (var si = 0; si < segs.length; si++) {
            var s = segs[si];
            var line = this._tetherLines[si];
            if (!line) {
                var arr = new Float32Array(17 * 3);
                var geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
                var mat = new THREE.LineBasicMaterial({ color: s.color, transparent: true, opacity: s.op });
                line = new THREE.Line(geo, mat);
                line.userData = { ownGeo: true, ownMat: true };
                this._tetherGroup.add(line);
                this._tetherLines.push(line);
            }
            var posAttr = line.geometry.getAttribute('position');
            var pa = posAttr.array;
            var midX = (s.ax + s.bx) * 0.5;
            var midY = (s.ay + s.by) * 0.5 + s.lift;
            var midZ = (s.az + s.bz) * 0.5;
            for (var k = 0; k <= 16; k++) {
                var u = k / 16;
                var inv = 1 - u;
                var inv2 = inv * inv;
                var c2 = 2 * inv * u;
                var u2 = u * u;
                pa[k * 3] = inv2 * s.ax + c2 * midX + u2 * s.bx;
                pa[k * 3 + 1] = inv2 * s.ay + c2 * midY + u2 * s.by;
                pa[k * 3 + 2] = inv2 * s.az + c2 * midZ + u2 * s.bz;
            }
            posAttr.needsUpdate = true;
            line.geometry.computeBoundingSphere();
            line.material.color.set(s.color);
            line.material.opacity = s.op;
            line.visible = true;
        }
        for (var tx = segs.length; tx < this._tetherLines.length; tx++) {
            this._tetherLines[tx].visible = false;
        }
    };

    Combat2Engine3D.prototype._getUnitStandeeTexture = function (unit, utype, portraitUrl, portraitFallbackUrl) {
        var cacheKey = (portraitUrl || 'fallback') + '|' + (portraitFallbackUrl || '') + '|' + utype + '|' + (unit.isBoss ? 'B' : 'N') + '|' + (unit.cls || unit.n || '');
        if (this._unitTexCache[cacheKey]) {
            var hitIdx = this._unitTexOrder.indexOf(cacheKey);
            if (hitIdx >= 0) {
                this._unitTexOrder.splice(hitIdx, 1);
                this._unitTexOrder.push(cacheKey);
            }
            return this._unitTexCache[cacheKey];
        }
        var c = document.createElement('canvas');
        drawStandeeCardCanvas(c, unit, utype, null);
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this._unitTexCache[cacheKey] = tex;
        this._unitTexOrder.push(cacheKey);

        // Limite LRU de 28 texturas de standee para evitar crescimento indefinido na GPU
        var guard = 0;
        while (this._unitTexOrder.length > 28 && guard < 12) {
            guard++;
            var oldKey = this._unitTexOrder.shift();
            var oldTex = this._unitTexCache[oldKey];
            if (!oldTex) continue;
            var inUse = false;
            for (var uid in this._unitNodes) {
                var un = this._unitNodes[uid];
                if (un && un.card && un.card.material && un.card.material.map === oldTex) {
                    inUse = true;
                    break;
                }
            }
            if (inUse) {
                this._unitTexOrder.push(oldKey);
            } else {
                try { oldTex.dispose(); } catch {}
                delete this._unitTexCache[oldKey];
            }
        }

        var self = this;
        if (portraitUrl && isSameOriginUrl(portraitUrl) && typeof global.Image !== 'undefined') {
            var triedFallback = false;
            var img = new global.Image();
            img.onload = function () {
                try {
                    drawStandeeCardCanvas(c, unit, utype, img);
                    tex.needsUpdate = true;
                    self._wake();
                } catch {}
            };
            img.onerror = function () {
                if (!triedFallback && portraitFallbackUrl && isSameOriginUrl(portraitFallbackUrl) && portraitFallbackUrl !== portraitUrl) {
                    triedFallback = true;
                    img.src = portraitFallbackUrl;
                }
            };
            img.src = portraitUrl;
        }
        return tex;
    };

    Combat2Engine3D.prototype._syncUnits = function (payload) {
        var units = payload.units || [];
        var seenIds = {};
        var visionMap = payload.partyVisionMap || {};
        var shadowsOn = !!(this._renderer && this._renderer.shadowMap.enabled);
        var unitsChanged = false;
        var standingHexOcc = {};
        for (var si0 = 0; si0 < units.length; si0++) {
            var su = units[si0];
            if (!su || !su.uid) continue;
            var suCorpse = !!(su.isDead || (su.utype === 'enemy' && (!su.alive || su.hp <= 0) && !su.dying && !su.stable));
            if ((su.isSummon && suCorpse) || (su.disintegrated && suCorpse)) continue;
            if (!suCorpse) {
                var suCol = (su.col != null) ? su.col : (su.pos ? su.pos.col : 0);
                var suRow = (su.row != null) ? su.row : (su.pos ? su.pos.row : 0);
                standingHexOcc[cellKey(suCol, suRow)] = true;
            }
        }

        for (var i = 0; i < units.length; i++) {
            var u = units[i];
            if (!u || !u.uid) continue;
            var isCorpse = !!(u.isDead || (u.utype === 'enemy' && (!u.alive || u.hp <= 0) && !u.dying && !u.stable));
            if ((u.isSummon && isCorpse) || (u.disintegrated && isCorpse)) continue;
            seenIds[u.uid] = true;

            var uCol = (u.col != null) ? u.col : (u.pos ? u.pos.col : 0);
            var uRow = (u.row != null) ? u.row : (u.pos ? u.pos.row : 0);
            var posKey = cellKey(uCol, uRow);
            var meta = this._hexByCoord[posKey];
            var tx = meta ? meta.worldX : 0;
            var tz = meta ? meta.worldZ : 0;
            var groundY = meta ? meta.topY : BASE_TOP_Y;
            var flyH = (u.flyMeters && u.flyMeters > 0) ? (u.flyMeters * FLY_STEP_Y) : 0;
            var hasStandingOccupant = isCorpse && !!standingHexOcc[posKey];
            var drawX = hasStandingOccupant ? (tx + 0.34) : tx;
            var drawZ = hasStandingOccupant ? (tz + 0.28) : tz;
            var ty = isCorpse ? groundY : (groundY + flyH);

            var node = this._unitNodes[u.uid];
            if (!node) {
                unitsChanged = true;
                var grp = new THREE.Group();
                var sc = u.isBoss ? 1.32 : (u.isLarge ? 1.24 : 1.0);
                var pedKey = u.isSummon ? 'summon' : (u.utype === 'player' ? 'player' : (u.utype === 'ally' ? 'ally' : (u.isBoss ? 'boss' : 'enemy')));
                var pedMat = this._rolePedMats[pedKey] || this._rolePedMats.enemy;
                var ped = new THREE.Mesh(this._sharedGeos.pedestal, pedMat);
                ped.position.y = 0.08 * sc;
                ped.scale.set(sc, sc, sc);
                ped.castShadow = shadowsOn;
                grp.add(ped);

                var tex = this._getUnitStandeeTexture(u, u.utype, u.portraitUrl, u.portraitFallbackUrl);
                var cardMat = new THREE.MeshStandardMaterial({
                    map: tex,
                    emissiveMap: tex,
                    emissive: new THREE.Color('#ffffff'),
                    emissiveIntensity: 0.38,
                    transparent: true,
                    alphaTest: 0.08,
                    side: THREE.DoubleSide,
                    roughness: 0.55
                });
                var card = new THREE.Mesh(this._sharedGeos.cardPlane, cardMat);
                card.position.y = 0.88 * sc;
                card.scale.set(sc, sc, sc);
                card.castShadow = shadowsOn;
                grp.add(card);

                var hitMesh = new THREE.Mesh(this._sharedGeos.hitCyl, this._sharedMats.hitInvisible);
                hitMesh.position.y = 0.85 * sc;
                hitMesh.scale.set(sc, sc, sc);
                hitMesh.userData = { unitId: u.uid };
                grp.add(hitMesh);

                // Sombra/halo no solo (sempre preso ao chao)
                var groundHolder = new THREE.Group();
                var shDisc = new THREE.Mesh(this._sharedGeos.shadowDisc, this._sharedMats.shadowDisc);
                shDisc.position.y = 0.015;
                shDisc.scale.set(sc, sc, 1);

                var haloMat = new THREE.MeshBasicMaterial({
                    color: '#ffd54f',
                    transparent: true,
                    opacity: 0,
                    depthWrite: false
                });
                var haloRing = new THREE.Mesh(this._sharedGeos.haloRing, haloMat);
                haloRing.position.y = 0.025;
                haloRing.scale.set(sc, sc, 1);

                var tetherGeo = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(0, 1, 0)
                ]);
                var tetherMat = new THREE.LineBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.55 });
                var tether = new THREE.Line(tetherGeo, tetherMat);
                tether.visible = false;

                groundHolder.add(shDisc, haloRing, tether);

                grp.position.set(drawX, ty, drawZ);
                groundHolder.position.set(drawX, groundY, drawZ);
                this._unitsGroup.add(grp, groundHolder);

                node = {
                    uid: u.uid,
                    group: grp,
                    groundHolder: groundHolder,
                    card: card,
                    ped: ped,
                    haloRing: haloRing,
                    tether: tether,
                    hitMesh: hitMesh,
                    targetPos: new THREE.Vector3(drawX, ty, drawZ),
                    targetGround: new THREE.Vector3(drawX, groundY, drawZ),
                    scale: sc,
                    flyHeight: flyH,
                    portraitUrl: u.portraitUrl || ''
                };
                this._unitNodes[u.uid] = node;
            } else {
                if (Math.abs(node.targetPos.x - drawX) > 0.01 || Math.abs(node.targetPos.z - drawZ) > 0.01 || Math.abs(node.targetPos.y - ty) > 0.01) {
                    unitsChanged = true;
                }
                node.targetPos.set(drawX, ty, drawZ);
                node.targetGround.set(drawX, groundY, drawZ);
                node.flyHeight = flyH;
                if (u.portraitUrl && u.portraitUrl !== node.portraitUrl) {
                    node.portraitUrl = u.portraitUrl;
                    var updatedTex = this._getUnitStandeeTexture(u, u.utype, u.portraitUrl, u.portraitFallbackUrl);
                    node.card.material.map = updatedTex;
                    node.card.material.emissiveMap = updatedTex;
                    node.card.material.needsUpdate = true;
                }
            }

            // Fog state + dead/prone/hidden visual state (sem recompilar material alpha)
            var uVis = visionMap[posKey];
            var shrouded = (u.utype === 'enemy') && (!uVis || (!uVis.visible && !uVis.dim));
            if (node.group.visible !== !shrouded) unitsChanged = true;
            node.group.visible = !shrouded;
            node.groundHolder.visible = !shrouded;

            var isActive = (u.uid === payload.activeUid && u.alive && u.hp > 0);
            node.haloRing.material.opacity = isActive ? 0.85 : (u.targeted ? 0.72 : 0);
            node.haloRing.material.color.set(u.targeted ? '#fbbf24' : '#ffd54f');

            if (isCorpse) {
                var corpseSc = hasStandingOccupant ? (node.scale * 0.68) : node.scale;
                node.ped.visible = false;
                node.card.scale.set(corpseSc, corpseSc, corpseSc);
                node.card.position.y = 0.04;
                node.card.rotation.x = -Math.PI * 0.48;
                node.card.material.opacity = hasStandingOccupant ? 0.34 : 0.42;
                node.card.material.depthWrite = false;
                node.hitMesh.userData.disabled = true;
            } else if (!u.alive || u.hp <= 0) {
                node.ped.visible = true;
                node.card.scale.set(node.scale, node.scale, node.scale);
                node.card.position.y = 0.48 * node.scale;
                node.card.rotation.x = -Math.PI * 0.40;
                node.card.material.opacity = 0.72;
                node.card.material.depthWrite = false;
                node.hitMesh.userData.disabled = false;
            } else if (u.prone) {
                node.ped.visible = true;
                node.card.scale.set(node.scale, node.scale, node.scale);
                node.card.position.y = 0.65 * node.scale;
                node.card.rotation.x = -Math.PI * 0.36;
                var pOp = u.hidden ? 0.65 : 1.0;
                node.card.material.opacity = pOp;
                node.card.material.depthWrite = (pOp >= 0.99);
                node.hitMesh.userData.disabled = false;
            } else {
                node.ped.visible = true;
                node.card.scale.set(node.scale, node.scale, node.scale);
                node.card.position.y = 0.88 * node.scale;
                node.card.rotation.x = 0;
                var sOp = u.hidden ? 0.62 : 1.0;
                node.card.material.opacity = sOp;
                node.card.material.depthWrite = (sOp >= 0.99);
                node.hitMesh.userData.disabled = false;
            }

            if (flyH > 0.08 && u.alive && u.hp > 0) {
                node.tether.visible = true;
                node.tether.scale.y = flyH;
            } else {
                node.tether.visible = false;
            }

            this._syncUnitHudPlate(u, shrouded, isActive, hasStandingOccupant);
        }

        // Remove unidades removidas da lista de combate
        for (var oldUid in this._unitNodes) {
            if (!seenIds[oldUid]) {
                unitsChanged = true;
                var oldNode = this._unitNodes[oldUid];
                this._unitsGroup.remove(oldNode.group);
                this._unitsGroup.remove(oldNode.groundHolder);
                if (oldNode.card.material) oldNode.card.material.dispose();
                if (oldNode.haloRing.material) oldNode.haloRing.material.dispose();
                if (oldNode.tether.geometry) oldNode.tether.geometry.dispose();
                if (oldNode.tether.material) oldNode.tether.material.dispose();
                delete this._unitNodes[oldUid];
            }
        }
        for (var pUid in this._unitPlates) {
            if (!seenIds[pUid]) {
                var pl = this._unitPlates[pUid];
                if (pl && pl.parentNode) pl.parentNode.removeChild(pl);
                delete this._unitPlates[pUid];
                delete this._unitPlatePos[pUid];
            }
        }
        if (unitsChanged) {
            this._shadowDirty = true;
            this._platesDirty = true;
        }
    };

    Combat2Engine3D.prototype._syncUnitHudPlate = function (u, shrouded, isActive, isCorpseUnderlay) {
        var plate = this._unitPlates[u.uid];
        if (!plate) {
            plate = document.createElement('div');
            plate.setAttribute('data-unit-id', u.uid);
            this._hudEl.appendChild(plate);
            this._unitPlates[u.uid] = plate;
            this._bindPlateClick(plate, u.uid);
        }

        var cls = 'c2-3d-plate c2-plate--' + (u.isBoss ? 'boss' : u.utype);
        if (isActive) cls += ' active-turn token--active';
        if (u.targeted) cls += ' token--aim-preview';
        if (u.selectable) cls += ' selectable';
        if (u.selectableHeal) cls += ' selectable-heal';
        if (u.selectableMm) cls += ' selectable-mm';
        if (u.aoeTargeted) cls += ' token--aoe-targeted';
        if (shrouded) cls += ' token--shrouded-fog';
        else if (u.dimFog) cls += ' token--dim-fog';
        if (!u.alive || u.isDead || u.hp <= 0) cls += ' dead';
        if (isCorpseUnderlay) cls += ' c2-3d-plate--corpse-underlay';
        if (plate.className !== cls) plate.className = cls;

        var hpPct = u.mhp > 0 ? clampNum(Math.round((Math.max(0, u.hp) / u.mhp) * 100), 0, 100) : 0;
        var fillCls = hpPct > 60 ? 'fill-hp-high' : (hpPct > 25 ? 'fill-hp-mid' : 'fill-hp-low');
        var shortTag = u.dying ? 'Morrendo'
            : (u.stable ? 'Estável'
                : ((u.isDead || (!u.alive && (u.hp | 0) <= 0)) ? 'Abatido'
                    : (u.prone ? 'Caído' : (u.flyMeters > 0 ? ('Voo ' + u.flyMeters + 'm') : (u.conc ? 'Conc.' : (u.condTag || ''))))));
        var distBadgeHtml = '';
        if (u.distBadgeText) {
            distBadgeHtml = '<div class="c2-3d-plate-dist' + (u.distOutOfReach ? ' c2-3d-plate-dist--out' : '') + '">' + this._esc(u.distBadgeText) + '</div>';
        }

        var sig = u.name + '|' + u.hp + '|' + u.mhp + '|' + (u.ac || '') + '|' + shortTag + '|' + (u.distBadgeText || '') + '|' + (u.distOutOfReach ? 'O' : 'I');
        if (plate.dataset.sig !== sig) {
            plate.dataset.sig = sig;
            plate.innerHTML = distBadgeHtml +
                '<div class="c2-3d-plate-top">' +
                    '<span class="c2-3d-plate-name">' + this._esc(u.name) + '</span>' +
                    (u.ac != null ? '<span class="c2-3d-plate-ac">' + u.ac + '</span>' : '') +
                '</div>' +
                '<div class="c2-3d-plate-bar"><div class="c2-3d-plate-fill ' + fillCls + '" style="width:' + hpPct + '%"></div><span class="c2-3d-plate-hp-ov">' + Math.max(0, u.hp) + '/' + (u.mhp || 1) + '</span></div>' +
                (shortTag ? '<div class="c2-3d-plate-tag">' + this._esc(shortTag) + '</div>' : '');
        }
    };

    Combat2Engine3D.prototype._bindPlateClick = function (plate, uid) {
        var self = this;
        var downX = 0;
        var downY = 0;
        var downTs = 0;
        plate.addEventListener('pointerdown', function (ev) {
            downX = ev.clientX;
            downY = ev.clientY;
            downTs = Date.now();
        });
        plate.addEventListener('click', function (ev) {
            if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 10) return;
            if (Date.now() - downTs > 700) return;
            ev.stopPropagation();
            var _ucb = (self._callbacks && self._callbacks.onUnitTap) || global.__simOnCombat3DUnitTap;
            if (typeof _ucb === 'function') {
                _ucb(uid, ev.pointerType || 'mouse');
            }
        });
    };

    Combat2Engine3D.prototype._esc = function (str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    };

    Combat2Engine3D.prototype.syncState = function (payload) {
        if (!payload || !this._initialized) return;
        this._lastState = payload;
        if (payload.onTileTap || payload.onUnitTap || payload.onTileHover) {
            this._callbacks = {
                onTileTap: payload.onTileTap || null,
                onUnitTap: payload.onUnitTap || null,
                onTileHover: payload.onTileHover || null,
            };
        }
        try {
            if (this._renderer && this._renderer.domElement) {
                var _nextFilter = (payload.visionMode === 'darkvision')
                    ? 'grayscale(0.86) contrast(1.08) brightness(0.92)'
                    : '';
                if (this._renderer.domElement.style.filter !== _nextFilter) {
                    this._renderer.domElement.style.filter = _nextFilter;
                }
            }
        } catch (_) {}

        var terrainSig = [
            payload.cols || 14,
            payload.rows || 12,
            payload.biome || 'forest',
            payload.terrainSig || '',
            payload.dayPhase ? (payload.dayPhase + '|' + (payload.indoor ? 'in' : 'out') + '|' + String(payload.weather || 'clear')) : ''
        ].join('|');

        var terrainChanged = (terrainSig !== this._lastTerrainSig);
        if (terrainChanged) {
            this._lastTerrainSig = terrainSig;
            this._buildTerrain(payload);
        }

        if (this._weatherPoints) {
            var rawW = String(payload.weather || 'clear').toLowerCase().trim();
            var noMotion = this._isReducedMotion();
            var wActive = !noMotion && rawW !== 'clear' && rawW !== 'none' && rawW !== '';
            var nextWMode = wActive ? rawW : 'clear';
            this._weatherPoints.visible = wActive;
            this._weatherPoints.userData.mode = nextWMode;
            if (wActive && this._lastWeatherMode !== nextWMode) {
                this._lastWeatherMode = nextWMode;
                if (rawW === 'snow') {
                    this._weatherPoints.material.color.set('#e2f3ff');
                    this._weatherPoints.material.size = 0.24;
                    this._weatherPoints.material.opacity = 0.78;
                } else if (rawW === 'rain' || rawW === 'storm') {
                    this._weatherPoints.material.color.set('#93c5fd');
                    this._weatherPoints.material.size = 0.20;
                    this._weatherPoints.material.opacity = 0.72;
                } else if (rawW === 'fog') {
                    this._weatherPoints.material.color.set('#cbd5e1');
                    this._weatherPoints.material.size = 0.72;
                    this._weatherPoints.material.opacity = 0.24;
                } else if (rawW === 'sand') {
                    this._weatherPoints.material.color.set('#fcd34d');
                    this._weatherPoints.material.size = 0.22;
                    this._weatherPoints.material.opacity = 0.56;
                } else if (rawW === 'embers') {
                    this._weatherPoints.material.color.set('#ff8a3d');
                    this._weatherPoints.material.size = 0.22;
                    this._weatherPoints.material.opacity = 0.78;
                } else {
                    this._weatherPoints.material.color.set('#ffe596');
                    this._weatherPoints.material.size = 0.20;
                    this._weatherPoints.material.opacity = 0.68;
                }
            } else if (!wActive) {
                this._lastWeatherMode = 'clear';
            }
        }

        this._syncTerrainState(payload);
        this._syncSurfacesAndAuras(payload);
        this._syncTacticalTethers(payload);
        this._syncUnits(payload);
        this._wake();

        var cKey = payload.combatKey || 'default';
        if (cKey !== this._lastCombatKey) {
            this._lastCombatKey = cKey;
            this.fitOverview(false);
        }
    };

    /* ── Rotas, Mira, Flanqueamento, Empurrao e AoE 3D ── */
    Combat2Engine3D.prototype.updateHoverPreviews = function (previewMoveHex, aoeCfg) {
        if (!this._initialized || !this._lastState) return;
        this._lastState.previewMoveHex = previewMoveHex || null;
        this._syncTerrainState(this._lastState);
        if (aoeCfg !== undefined) {
            this.setAoePreview(aoeCfg);
        }
        this._wake();
    };

    Combat2Engine3D.prototype.setMovementPathPreview = function (path, aooCoords) {
        if (!this._initialized) return;

        var hadPathVis = !!(this._pathLine && this._pathLine.visible) || !!(this._pathDestRing && this._pathDestRing.visible);
        if (this._pathLine) this._pathLine.visible = false;
        if (this._pathDestRing) this._pathDestRing.visible = false;
        for (var pi = 0; pi < this._pathPips.length; pi++) {
            if (this._pathPips[pi].visible) {
                this._pathPips[pi].visible = false;
                hadPathVis = true;
            }
        }
        if (!path || path.length < 2) {
            if (hadPathVis) this._wake();
            return;
        }
        this._wake();

        var aooSet = {};
        if (Array.isArray(aooCoords)) {
            for (var ai = 0; ai < aooCoords.length; ai++) {
                aooSet[cellKey(aooCoords[ai].col, aooCoords[ai].row)] = true;
            }
        }
        if (!this._pathSafeMat) this._pathSafeMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
        if (!this._pathHazMat) this._pathHazMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

        if (!this._pathLine) {
            var pMax = 64;
            var pArr = new Float32Array(pMax * 3);
            var pGeo = new THREE.BufferGeometry();
            pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
            var pMat = new THREE.LineBasicMaterial({ color: '#fbbf24' });
            this._pathLine = new THREE.Line(pGeo, pMat);
            this._pathLine.userData = { ownGeo: true, ownMat: true, maxPts: pMax };
            this._pathGroup.add(this._pathLine);
        }

        var maxPts = this._pathLine.userData.maxPts || 64;
        var posAttr = this._pathLine.geometry.getAttribute('position');
        var arr = posAttr.array;
        var ptCount = 0;
        var pipIdx = 0;
        var hasAnyHaz = Object.keys(aooSet).length > 0;

        for (var i = 0; i < path.length; i++) {
            var m = this._hexByCoord[cellKey(path[i].col, path[i].row)];
            if (!m) continue;
            if (ptCount < maxPts) {
                arr[ptCount * 3] = m.worldX;
                arr[ptCount * 3 + 1] = m.topY + 0.16;
                arr[ptCount * 3 + 2] = m.worldZ;
                ptCount++;
            }
            if (i > 0) {
                var prevM = this._hexByCoord[cellKey(path[i - 1].col, path[i - 1].row)];
                var isHaz = !!(prevM && aooSet[prevM.key]);
                var pip = this._pathPips[pipIdx];
                if (!pip) {
                    pip = new THREE.Mesh(this._sharedGeos.pathPip, isHaz ? this._pathHazMat : this._pathSafeMat);
                    pip.userData = { ownGeo: false, ownMat: false };
                    this._pathGroup.add(pip);
                    this._pathPips.push(pip);
                } else {
                    pip.material = isHaz ? this._pathHazMat : this._pathSafeMat;
                }
                pip.position.set(m.worldX, m.topY + 0.16, m.worldZ);
                var pSc = isHaz ? 1.28 : 0.92;
                pip.scale.set(pSc, pSc, pSc);
                pip.visible = true;
                pipIdx++;
            }
        }
        if (ptCount >= 2) {
            posAttr.needsUpdate = true;
            this._pathLine.geometry.setDrawRange(0, ptCount);
            this._pathLine.geometry.computeBoundingSphere();
            this._pathLine.material.color.set(hasAnyHaz ? '#ef4444' : '#fbbf24');
            this._pathLine.visible = true;
        }

        var destMeta = this._hexByCoord[cellKey(path[path.length - 1].col, path[path.length - 1].row)];
        if (destMeta) {
            if (!this._pathDestRing) {
                var dMat = new THREE.MeshBasicMaterial({ color: '#ffd54f', transparent: true, opacity: 0.9, depthWrite: false });
                this._pathDestRing = new THREE.Mesh(this._sharedGeos.pathDestRing, dMat);
                this._pathDestRing.userData = { ownGeo: false, ownMat: true };
                this._pathGroup.add(this._pathDestRing);
            }
            this._pathDestRing.material.color.set(hasAnyHaz ? '#ef4444' : '#ffd54f');
            this._pathDestRing.position.set(destMeta.worldX, destMeta.topY + 0.05, destMeta.worldZ);
            this._pathDestRing.visible = true;
        }
    };

    Combat2Engine3D.prototype.setAimPreview = function (aimCfg) {
        if (!this._initialized) return;

        var hadAimVis = !!(this._aimLine && this._aimLine.visible)
            || !!(this._aimBlkRing && this._aimBlkRing.visible)
            || !!(this._aimFlkLine && this._aimFlkLine.visible);
        if (this._aimLine) this._aimLine.visible = false;
        if (this._aimBlkRing) this._aimBlkRing.visible = false;
        if (this._aimFlkLine) this._aimFlkLine.visible = false;
        if (!aimCfg || !aimCfg.from || !aimCfg.to) {
            if (hadAimVis) this._wake();
            return;
        }
        this._wake();

        var mFrom = this._hexByCoord[cellKey(aimCfg.from.col, aimCfg.from.row)];
        var mTo = this._hexByCoord[cellKey(aimCfg.to.col, aimCfg.to.row)];
        if (!mFrom || !mTo) return;

        var sx = mFrom.worldX, sy = mFrom.topY + 0.9, sz = mFrom.worldZ;
        var ex = mTo.worldX, ey = mTo.topY + 0.75, ez = mTo.worldZ;
        var dist = Math.hypot(ex - sx, ey - sy, ez - sz);
        var mx = (sx + ex) * 0.5;
        var my = (sy + ey) * 0.5 + Math.min(2.6, Math.max(0.45, dist * 0.22));
        var mz = (sz + ez) * 0.5;
        var colorHex = aimCfg.blocked ? '#ef4444' : (aimCfg.advantage ? '#ffd54f' : (aimCfg.disadvantage ? '#f59e0b' : '#4ade80'));

        if (!this._aimLine) {
            var aArr = new Float32Array(23 * 3);
            var aGeo = new THREE.BufferGeometry();
            aGeo.setAttribute('position', new THREE.BufferAttribute(aArr, 3));
            this._aimLine = new THREE.Line(aGeo, new THREE.LineBasicMaterial({ color: colorHex }));
            this._aimLine.userData = { ownGeo: true, ownMat: true };
            this._aimGroup.add(this._aimLine);
        }
        var aAttr = this._aimLine.geometry.getAttribute('position');
        var aa = aAttr.array;
        for (var k = 0; k <= 22; k++) {
            var u = k / 22;
            var inv = 1 - u;
            var inv2 = inv * inv;
            var c2 = 2 * inv * u;
            var u2 = u * u;
            aa[k * 3] = inv2 * sx + c2 * mx + u2 * ex;
            aa[k * 3 + 1] = inv2 * sy + c2 * my + u2 * ey;
            aa[k * 3 + 2] = inv2 * sz + c2 * mz + u2 * ez;
        }
        aAttr.needsUpdate = true;
        this._aimLine.geometry.computeBoundingSphere();
        this._aimLine.material.color.set(colorHex);
        this._aimLine.visible = true;

        if (aimCfg.blocker) {
            var mBlk = this._hexByCoord[cellKey(aimCfg.blocker.col, aimCfg.blocker.row)];
            if (mBlk) {
                if (!this._aimBlkRing) {
                    var blkMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.9, depthWrite: false });
                    this._aimBlkRing = new THREE.Mesh(this._sharedGeos.hexOutline6, blkMat);
                    this._aimBlkRing.userData = { ownGeo: false, ownMat: true };
                    this._aimGroup.add(this._aimBlkRing);
                }
                this._aimBlkRing.material.color.set(aimCfg.blocked ? '#ef4444' : '#60a5fa');
                this._aimBlkRing.position.set(mBlk.worldX, mBlk.topY + 0.08, mBlk.worldZ);
                this._aimBlkRing.visible = true;
            }
        }

        if (aimCfg.flankPartner) {
            var mFlk = this._hexByCoord[cellKey(aimCfg.flankPartner.col, aimCfg.flankPartner.row)];
            if (mFlk) {
                if (!this._aimFlkLine) {
                    var fArr = new Float32Array(15 * 3);
                    var fGeo = new THREE.BufferGeometry();
                    fGeo.setAttribute('position', new THREE.BufferAttribute(fArr, 3));
                    this._aimFlkLine = new THREE.Line(fGeo, new THREE.LineBasicMaterial({ color: '#facc15' }));
                    this._aimFlkLine.userData = { ownGeo: true, ownMat: true };
                    this._aimGroup.add(this._aimFlkLine);
                }
                var fAttr = this._aimFlkLine.geometry.getAttribute('position');
                var fa = fAttr.array;
                var fx = mFlk.worldX, fy = mFlk.topY + 0.8, fz = mFlk.worldZ;
                var fmx = (fx + ex) * 0.5, fmy = (fy + ey) * 0.5 + 0.65, fmz = (fz + ez) * 0.5;
                for (var fk = 0; fk <= 14; fk++) {
                    var fu = fk / 14;
                    var finv = 1 - fu;
                    var finv2 = finv * finv;
                    var fc2 = 2 * finv * fu;
                    var fu2 = fu * fu;
                    fa[fk * 3] = finv2 * fx + fc2 * fmx + fu2 * ex;
                    fa[fk * 3 + 1] = finv2 * fy + fc2 * fmy + fu2 * ey;
                    fa[fk * 3 + 2] = finv2 * fz + fc2 * fmz + fu2 * ez;
                }
                fAttr.needsUpdate = true;
                this._aimFlkLine.geometry.computeBoundingSphere();
                this._aimFlkLine.visible = true;
            }
        }
    };

    Combat2Engine3D.prototype.setAoePreview = function (aoeCfg) {
        if (!this._initialized) return;

        var hadAoeVis = !!(this._aoeMeshSphere && this._aoeMeshSphere.visible)
            || !!(this._aoeMeshBox && this._aoeMeshBox.visible)
            || !!(this._aoeMeshCone && this._aoeMeshCone.visible)
            || !!(this._aoeMeshLine && this._aoeMeshLine.visible)
            || !!(this._aoeOutlineRing && this._aoeOutlineRing.visible)
            || !!(this._aoeOutlineBox && this._aoeOutlineBox.visible)
            || !!(this._aoeHexRingInst && this._aoeHexRingInst.visible);
        if (this._aoeMeshSphere) this._aoeMeshSphere.visible = false;
        if (this._aoeMeshBox) this._aoeMeshBox.visible = false;
        if (this._aoeMeshCone) this._aoeMeshCone.visible = false;
        if (this._aoeMeshLine) this._aoeMeshLine.visible = false;
        if (this._aoeOutlineRing) this._aoeOutlineRing.visible = false;
        if (this._aoeOutlineBox) this._aoeOutlineBox.visible = false;
        if (this._aoeHexRingInst) this._aoeHexRingInst.visible = false;
        if (!aoeCfg || !aoeCfg.center) {
            if (hadAoeVis) this._wake();
            return;
        }
        this._wake();

        var mCen = this._hexByCoord[cellKey(aoeCfg.center.col, aoeCfg.center.row)];
        if (!mCen) return;
        var shape = aoeCfg.shape || 'sphere';
        var radiusW = Math.max(1.2, (aoeCfg.radiusHex || 2) * COL_STEP * 0.88);
        var colorHex = aoeCfg.color || '#ff6d24';

        if (shape === 'cone' && aoeCfg.origin) {
            var mOrig = this._hexByCoord[cellKey(aoeCfg.origin.col, aoeCfg.origin.row)];
            if (mOrig) {
                var dx = mCen.worldX - mOrig.worldX;
                var dz = mCen.worldZ - mOrig.worldZ;
                var len = Math.max(radiusW, Math.min(radiusW * 1.15, Math.hypot(dx, dz) || radiusW));
                var yaw = Math.atan2(dx, dz);
                if (!this._aoeMeshCone) {
                    var cMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
                    this._aoeMeshCone = new THREE.Mesh(this._sharedGeos.aoeUnitCone, cMat);
                    this._aoeMeshCone.userData = { ownGeo: false, ownMat: true };
                    this._aoeGroup.add(this._aoeMeshCone);
                }
                this._aoeMeshCone.material.color.set(colorHex);
                this._aoeMeshCone.position.set(mOrig.worldX, mOrig.topY + Math.max(0.45, len * 0.22), mOrig.worldZ);
                this._aoeMeshCone.scale.set(len, len * 0.44, len);
                this._aoeMeshCone.rotation.y = yaw;
                this._aoeMeshCone.visible = true;
            }
        } else if (shape === 'line' && aoeCfg.origin) {
            var mOrigL = this._hexByCoord[cellKey(aoeCfg.origin.col, aoeCfg.origin.row)];
            if (mOrigL) {
                var ldx = mCen.worldX - mOrigL.worldX;
                var ldz = mCen.worldZ - mOrigL.worldZ;
                var lLen = Math.max(radiusW, Math.hypot(ldx, ldz) * 0.5 + radiusW * 0.6);
                lLen = Math.max(radiusW, Math.min(radiusW * 1.25, lLen));
                var lYaw = Math.atan2(ldx, ldz);
                if (!this._aoeMeshLine) {
                    var bMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.34, depthWrite: false });
                    this._aoeMeshLine = new THREE.Mesh(this._sharedGeos.aoeUnitLine, bMat);
                    this._aoeMeshLine.userData = { ownGeo: false, ownMat: true };
                    this._aoeGroup.add(this._aoeMeshLine);
                }
                this._aoeMeshLine.material.color.set(colorHex);
                this._aoeMeshLine.position.set(mOrigL.worldX + Math.sin(lYaw) * (lLen / 2), mOrigL.topY + 0.45, mOrigL.worldZ + Math.cos(lYaw) * (lLen / 2));
                this._aoeMeshLine.scale.set(1, 1, lLen);
                this._aoeMeshLine.rotation.y = lYaw;
                this._aoeMeshLine.visible = true;
            }
        } else {
            if (shape === 'cube') {
                if (!this._aoeMeshBox) {
                    var bxMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
                    this._aoeMeshBox = new THREE.Mesh(this._sharedGeos.aoeUnitBox, bxMat);
                    this._aoeMeshBox.userData = { ownGeo: false, ownMat: true };
                    this._aoeGroup.add(this._aoeMeshBox);
                }
                this._aoeMeshBox.material.color.set(colorHex);
                this._aoeMeshBox.position.set(mCen.worldX, mCen.topY + Math.max(0.42, radiusW * 0.85 * 0.55), mCen.worldZ);
                this._aoeMeshBox.scale.set(radiusW, radiusW * 0.85, radiusW);
                this._aoeMeshBox.visible = true;
                if (!this._aoeOutlineBox) {
                    var wbMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, depthWrite: false });
                    this._aoeOutlineBox = new THREE.Mesh(this._sharedGeos.aoeUnitBoxOutline, wbMat);
                    this._aoeOutlineBox.userData = { ownGeo: false, ownMat: true };
                    this._aoeGroup.add(this._aoeOutlineBox);
                }
                this._aoeOutlineBox.position.set(mCen.worldX, mCen.topY + 0.08, mCen.worldZ);
                this._aoeOutlineBox.scale.set(radiusW * 0.99, 1, radiusW * 0.99);
                this._aoeOutlineBox.visible = true;
            } else {
                if (this._aoeOutlineBox) this._aoeOutlineBox.visible = false;
                if (!this._aoeMeshSphere) {
                    var spMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
                    this._aoeMeshSphere = new THREE.Mesh(this._sharedGeos.aoeUnitSphere, spMat);
                    this._aoeMeshSphere.userData = { ownGeo: false, ownMat: true };
                    this._aoeGroup.add(this._aoeMeshSphere);
                }
                this._aoeMeshSphere.material.color.set(colorHex);
                this._aoeMeshSphere.position.set(mCen.worldX, mCen.topY + 0.35, mCen.worldZ);
                this._aoeMeshSphere.scale.set(radiusW, radiusW, radiusW);
                this._aoeMeshSphere.visible = true;
                if (!this._aoeOutlineRing) {
                    var wMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, depthWrite: false });
                    this._aoeOutlineRing = new THREE.Mesh(this._sharedGeos.unitRingGeo, wMat);
                    this._aoeOutlineRing.userData = { ownGeo: false, ownMat: true };
                    this._aoeGroup.add(this._aoeOutlineRing);
                }
                this._aoeOutlineRing.position.set(mCen.worldX, mCen.topY + 0.06, mCen.worldZ);
                this._aoeOutlineRing.scale.set(radiusW, 1, radiusW);
                this._aoeOutlineRing.visible = true;
            }
        }

        if (Array.isArray(aoeCfg.affectedHexes) && aoeCfg.affectedHexes.length > 0) {
            if (!this._aoeHexRingInst) {
                var rMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, depthWrite: false });
                this._aoeHexRingInst = new THREE.InstancedMesh(this._sharedGeos.hexOutline6, rMat, 128);
                this._aoeHexRingInst.userData = { ownGeo: false, ownMat: true };
                this._aoeGroup.add(this._aoeHexRingInst);
            }
            var rDum = this._ringDummy || (this._ringDummy = new THREE.Object3D());
            var ahCount = 0;
            for (var ah = 0; ah < aoeCfg.affectedHexes.length && ahCount < 128; ah++) {
                var _ahItem = aoeCfg.affectedHexes[ah];
                if (!_ahItem || _ahItem.col == null || _ahItem.row == null) continue;
                var hm = this._hexByCoord[cellKey(_ahItem.col, _ahItem.row)];
                if (!hm) continue;
                rDum.position.set(hm.worldX, hm.topY + 0.04, hm.worldZ);
                rDum.rotation.set(0, 0, 0);
                rDum.scale.set(1, 1, 1);
                rDum.updateMatrix();
                this._aoeHexRingInst.setMatrixAt(ahCount, rDum.matrix);
                ahCount++;
            }
            this._aoeHexRingInst.material.color.set(colorHex);
            this._aoeHexRingInst.count = ahCount;
            this._aoeHexRingInst.instanceMatrix.needsUpdate = true;
            this._aoeHexRingInst.visible = ahCount > 0;
        }
    };

    Combat2Engine3D.prototype.playTeleport = function (uid, toCol, toRow, theme) {
        if (!this._initialized || !this._unitNodes[uid]) return;
        var node = this._unitNodes[uid];
        var meta = this._hexByCoord[cellKey(toCol, toRow)];
        if (!meta) return;
        var spd = this._speedMult();
        var noMotion = this._isReducedMotion();
        var tier = this._perfTier();
        var endY = meta.topY + node.flyHeight;
        var portalCol = (theme === 'shadow') ? '#a855f7' : '#38bdf8';

        var origG = node.groundHolder.position;
        var _tpV = this._cueVec || (this._cueVec = new THREE.Vector3());
        if (!noMotion) {
            this._spawnWaveRing(origG.x, origG.y + 0.08, origG.z, portalCol, 1.55, Math.round(280 / spd));
            _tpV.set(node.group.position.x, node.group.position.y + 0.72, node.group.position.z);
            this._spawnSparks(_tpV, portalCol, tier === 'lite' ? 4 : 12);
        }

        var _tpFlashPeak = tier === 'lite' ? 2.4 : 4.2;
        if (this._aoeFlashLight) {
            this._aoeFlashLight.color.set(portalCol);
            this._aoeFlashLight.position.set(meta.worldX, endY + 0.9, meta.worldZ);
            this._aoeFlashLight.intensity = _tpFlashPeak;
        }
        node.group.position.set(meta.worldX, endY + (noMotion ? 0 : 0.48), meta.worldZ);
        node.groundHolder.position.set(meta.worldX, meta.topY, meta.worldZ);
        node.targetPos.set(meta.worldX, endY, meta.worldZ);
        node.targetGround.set(meta.worldX, meta.topY, meta.worldZ);
        if (!noMotion) {
            this._spawnWaveRing(meta.worldX, meta.topY + 0.08, meta.worldZ, portalCol, 1.75, Math.round(320 / spd));
            _tpV.set(meta.worldX, endY + 0.65, meta.worldZ);
            this._spawnSparks(_tpV, portalCol, tier === 'lite' ? 4 : 14);
        }

        var dur = noMotion ? 60 : clampNum(320 / spd, 120, 380);
        var t0 = performance.now();
        var self = this;
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - t0) / dur);
                if (p >= 1) {
                    node.group.position.y = endY;
                    if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                    return true;
                }
                node.group.position.y = endY + (noMotion ? 0 : (1 - p) * 0.48);
                if (self._aoeFlashLight) self._aoeFlashLight.intensity = _tpFlashPeak * (1 - p);
                return false;
            }
        });
        this._wake();
    };

    /* ── Acoes e VFX 3D ── */
    Combat2Engine3D.prototype.animateStep = function (uid, toCol, toRow, durationMs) {
        if (!this._initialized || !this._unitNodes[uid]) return;
        var node = this._unitNodes[uid];
        var meta = this._hexByCoord[cellKey(toCol, toRow)];
        if (!meta) return;

        var spd = this._speedMult();
        var startP = node.group.position.clone();
        var startG = node.groundHolder.position.clone();
        var endY = meta.topY + node.flyHeight;
        var dur = Math.max(70, Math.round((durationMs || 340) / spd));
        var noMotion = this._isReducedMotion();
        var t0 = performance.now();

        node.targetPos.set(meta.worldX, endY, meta.worldZ);
        node.targetGround.set(meta.worldX, meta.topY, meta.worldZ);

        this._animations.push({
            update: function (now) {
                var p = noMotion ? 1 : Math.min(1, (now - t0) / dur);
                if (p >= 1) {
                    node.group.position.set(meta.worldX, endY, meta.worldZ);
                    node.groundHolder.position.set(meta.worldX, meta.topY, meta.worldZ);
                    return true;
                }
                var e = 1 - Math.pow(1 - p, 2.2);
                var stride = noMotion ? 0 : Math.abs(Math.sin(p * Math.PI * 2)) * 0.06;
                node.group.position.set(
                    startP.x + (meta.worldX - startP.x) * e,
                    startP.y + (endY - startP.y) * e + stride,
                    startP.z + (meta.worldZ - startP.z) * e
                );
                node.groundHolder.position.set(
                    startG.x + (meta.worldX - startG.x) * e,
                    startG.y + (meta.topY - startG.y) * e,
                    startG.z + (meta.worldZ - startG.z) * e
                );
                return false;
            }
        });
        this._wake();
    };

    Combat2Engine3D.prototype._spawnSparks = function (origin, colorHex, count) {
        if (!this._sparkPool || this._isReducedMotion() || !count) return;
        var posAttr = this._sparkPool.geometry.getAttribute('position');
        var colAttr = this._sparkPool.geometry.getAttribute('color');
        var pArr = posAttr.array;
        var cArr = colAttr.array;
        var col = this._sparkTmpCol || (this._sparkTmpCol = new THREE.Color());
        col.set(colorHex || '#fbbf24');
        var spawned = 0;
        for (var i = 0; i < this._sparkMax && spawned < count; i++) {
            var sp = this._sparkData[i];
            if (sp.active) continue;
            var ang = Math.random() * Math.PI * 2;
            var spd = 1.6 + Math.random() * 2.6;
            sp.active = true;
            sp.age = 0;
            sp.life = 0.26 + Math.random() * 0.16;
            sp.vx = Math.cos(ang) * spd;
            sp.vy = 1.4 + Math.random() * 2.2;
            sp.vz = Math.sin(ang) * spd;
            sp.groundY = Math.max(0.05, origin.y - 0.72);
            pArr[i * 3] = origin.x;
            pArr[i * 3 + 1] = origin.y;
            pArr[i * 3 + 2] = origin.z;
            cArr[i * 3] = col.r;
            cArr[i * 3 + 1] = col.g;
            cArr[i * 3 + 2] = col.b;
            spawned++;
            this._activeSparks++;
        }
        if (spawned > 0) {
            posAttr.needsUpdate = true;
            colAttr.needsUpdate = true;
            this._sparkPool.visible = true;
        }
    };

    Combat2Engine3D.prototype.playHit = function (uid, crit, dmgType, opts) {
        if (!this._initialized || !this._active) return;
        opts = opts || {};
        var tNode = this._unitNodes[uid];
        var fNode = opts.fromUid ? this._unitNodes[opts.fromUid] : null;
        if (!tNode) return;

        var noMotion = this._isReducedMotion();
        var isMiss = !!opts.isMiss;
        var spd = this._speedMult();
        var self = this;
        if (opts.fromUid) this.frameSpellCorridor(opts.fromUid, uid);

        // Lunge fisico do atacante em melee (acerto ou erro)
        if (fNode && !opts.ranged && !noMotion) {
            var fOrig = fNode.targetPos.clone();
            var lDir = tNode.targetPos.clone().sub(fOrig);
            lDir.y = 0;
            if (lDir.lengthSq() > 0.001) {
                lDir.normalize().multiplyScalar(0.42);
                var lungeDur = Math.max(90, Math.round(220 / spd));
                var lungeStart = performance.now();
                this._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - lungeStart) / lungeDur);
                        if (p >= 1) {
                            fNode.group.position.x = fNode.targetPos.x;
                            fNode.group.position.z = fNode.targetPos.z;
                            return true;
                        }
                        var k = Math.sin(p * Math.PI);
                        fNode.group.position.x = fNode.targetPos.x + lDir.x * k;
                        fNode.group.position.z = fNode.targetPos.z + lDir.z * k;
                        return false;
                    }
                });
            }
        }

        // Erro (miss): esquiva lateral discreta sem explosao nem claroes
        if (isMiss) {
            if (!noMotion) {
                var dDir = fNode ? tNode.targetPos.clone().sub(fNode.targetPos) : new THREE.Vector3(1, 0, 0);
                dDir.y = 0;
                if (dDir.lengthSq() < 0.001) dDir.set(1, 0, 0);
                var lat = new THREE.Vector3(-dDir.z, 0, dDir.x).normalize().multiplyScalar(0.28);
                var dodgeDur = Math.max(100, Math.round(260 / spd));
                var dodgeStart = performance.now();
                this._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - dodgeStart) / dodgeDur);
                        if (p >= 1) {
                            tNode.group.position.x = tNode.targetPos.x;
                            tNode.group.position.z = tNode.targetPos.z;
                            return true;
                        }
                        var k = Math.sin(p * Math.PI);
                        tNode.group.position.x = tNode.targetPos.x + lat.x * k;
                        tNode.group.position.z = tNode.targetPos.z + lat.z * k;
                        return false;
                    }
                });
            }
            this._wake();
            return;
        }

        var tier = this._perfTier();
        var impactCol = dmgType ? this._resolveDmgColor(dmgType) : (crit ? '#fde047' : '#f87171');

        var tPos = tNode.group.position.clone().add(new THREE.Vector3(0, 0.72 * tNode.scale, 0));

        // Projetil 3D observavel para ataques a distancia / magia (quando playHit chamado direto)
        if (fNode && opts.ranged && !noMotion) {
            var fStart = fNode.group.position.clone().add(new THREE.Vector3(0, 0.76 * fNode.scale, 0));
            var boltMat = new THREE.MeshBasicMaterial({ color: impactCol });
            var boltMesh = new THREE.Mesh(this._sharedGeos.projectileBolt, boltMat);
            boltMesh.position.copy(fStart);
            boltMesh.userData = { ownGeo: false, ownMat: true };
            this._fxGroup.add(boltMesh);
            var boltDur = clampNum(Math.round(280 / spd), 120, 340);
            var bStart = performance.now();
            this._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - bStart) / boltDur);
                    boltMesh.position.lerpVectors(fStart, tPos, p);
                    boltMesh.position.y += Math.sin(p * Math.PI) * 0.42;
                    if (p >= 1) {
                        self._fxGroup.remove(boltMesh);
                        boltMat.dispose();
                        return true;
                    }
                    return false;
                }
            });
        }

        // Flash pontual contido + recuo do alvo ao impacto
        var _hitFlashPeak = tier === 'lite' ? (crit ? 2.8 : 1.8) : (crit ? 4.2 : 2.6);
        if (this._aoeFlashLight) {
            this._aoeFlashLight.color.set(impactCol);
            this._aoeFlashLight.position.copy(tPos);
            this._aoeFlashLight.intensity = _hitFlashPeak;
        }

        var lightDur = Math.max(90, Math.round(240 / spd));
        var lightStart = performance.now();
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - lightStart) / lightDur);
                if (self._aoeFlashLight) self._aoeFlashLight.intensity = _hitFlashPeak * (1 - p);
                return p >= 1;
            }
        });

        if (!noMotion) {
            var rDir = fNode ? tNode.targetPos.clone().sub(fNode.targetPos) : new THREE.Vector3(0, 0, -1);
            rDir.y = 0;
            if (rDir.lengthSq() < 0.001) rDir.set(0, 0, -1);
            rDir.normalize().multiplyScalar(crit ? 0.24 : 0.16);
            var recDur = Math.max(90, Math.round(200 / spd));
            var recStart = performance.now();
            this._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - recStart) / recDur);
                    if (p >= 1) {
                        tNode.group.position.x = tNode.targetPos.x;
                        tNode.group.position.z = tNode.targetPos.z;
                        return true;
                    }
                    var k = Math.sin(p * Math.PI);
                    tNode.group.position.x = tNode.targetPos.x + rDir.x * k;
                    tNode.group.position.z = tNode.targetPos.z + rDir.z * k;
                    return false;
                }
            });
        }

        if (opts.aoeRadius && !noMotion) {
            this._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.06, tNode.targetGround.z, impactCol, Math.max(1.2, opts.aoeRadius * 1.3), Math.round(300 / spd));
        }

        // Faiscas agrupadas em unico Points pool (zero alocacoes por hit)
        var sCount = tier === 'lite' ? (crit ? 6 : 4) : (crit ? 14 : 8);
        this._spawnSparks(tPos, impactCol, sCount);

        if (crit && !noMotion && tier !== 'lite') {
            this._shakeIntensity = 0.055;
            this._shakeUntil = performance.now() + Math.round(180 / spd);
        }
        this._wake();
    };

    Combat2Engine3D.prototype._speedMult = function () {
        try {
            if (typeof global._getCombatSpeedMultiplier === 'function') {
                var v = Number(global._getCombatSpeedMultiplier());
                if (v >= 1 && v <= 3) return v;
            }
        } catch (_) {}
        return 1;
    };

    var DMG_COLOR_PALETTE = {
        fire: '#ff6d24', fogo: '#ff6d24', chamas: '#ff6d24',
        cold: '#38bdf8', frio: '#38bdf8', gelo: '#38bdf8',
        lightning: '#facc15', eletrico: '#facc15', 'elétrico': '#facc15', relampago: '#facc15', 'relâmpago': '#facc15',
        force: '#c084fc', energia: '#c084fc', forca: '#c084fc', 'força': '#c084fc',
        radiant: '#fde047', radiante: '#fde047',
        necrotic: '#9333ea', necrotico: '#9333ea', 'necrótico': '#9333ea',
        poison: '#4ade80', veneno: '#4ade80',
        acid: '#a3e635', acido: '#a3e635', 'ácido': '#a3e635',
        psychic: '#ec4899', psiquico: '#ec4899', 'psíquico': '#ec4899',
        thunder: '#60a5fa', trovao: '#60a5fa', 'trovão': '#60a5fa', trovejante: '#60a5fa',
        piercing: '#e2e8f0', perfurante: '#e2e8f0',
        slashing: '#f8fafc', cortante: '#f8fafc',
        bludgeoning: '#fbbf24', concussao: '#fbbf24', 'concussão': '#fbbf24', contundente: '#fbbf24'
    };

    Combat2Engine3D.prototype._resolveDmgColor = function (dmgType) {
        return DMG_COLOR_PALETTE[String(dmgType || '').toLowerCase()] || '#fbbf24';
    };

    Combat2Engine3D.prototype._disposeFxNode = function (node) {
        if (!node) return;
        if (node.children && node.children.length) {
            for (var ci = node.children.length - 1; ci >= 0; ci--) {
                this._disposeFxNode(node.children[ci]);
            }
        }
        if (node.parent) {
            node.parent.remove(node);
        }
        if (node.material && node.userData && node.userData.ownMat && typeof node.material.dispose === 'function') {
            node.material.dispose();
        }
        if (node.geometry && node.userData && node.userData.ownGeo && typeof node.geometry.dispose === 'function') {
            node.geometry.dispose();
        }
    };

    Combat2Engine3D.prototype._makeGlowSprite = function (colorHex, opacity, scale) {
        var sMat = new THREE.SpriteMaterial({
            map: this._getWeatherSpriteTex(),
            color: colorHex || '#ff7b00',
            transparent: true,
            opacity: opacity != null ? opacity : 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        var sp = new THREE.Sprite(sMat);
        sp.userData = { ownMat: true };
        var sc = scale || 1.2;
        sp.scale.set(sc, sc, 1);
        return sp;
    };

    Combat2Engine3D.prototype.frameSpellCorridor = function (fromUid, toUid) {
        if (!this._initialized || !this._active) return;
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        var tNode = toUid ? this._unitNodes[toUid] : null;
        if (!tNode) return;
        if (fNode && fNode !== tNode) {
            var mx = (fNode.targetPos.x + tNode.targetPos.x) * 0.5;
            var mz = (fNode.targetPos.z + tNode.targetPos.z) * 0.5;
            var span = Math.hypot(fNode.targetPos.x - tNode.targetPos.x, fNode.targetPos.z - tNode.targetPos.z);
            this._cam.desiredTarget.set(mx, 0.35, mz);
            var minR = clampNum(span * 1.45 + 5.2, 13.5, Math.min(28.0, this._cam.maxRadius));
            if (this._cam.desiredRadius < minR) this._cam.desiredRadius = minR;
        } else {
            this._cam.desiredTarget.set(tNode.targetPos.x, 0.35, tNode.targetPos.z);
        }
        this._wake();
    };

    /**
     * Canalizacao D&D visivel no conjurador (anel runico giratorio + aura nas maos +
     * anel de aviso opcional no alvo). Resolve Promise ao atingir o apice do conjuro.
     */
    Combat2Engine3D.prototype.playSpellCastWindup = function (uid, opts) {
        opts = opts || {};
        if (!this._initialized || !this._active) return Promise.resolve();
        var node = this._unitNodes[uid];
        if (!node || this._isReducedMotion()) return Promise.resolve();

        var self = this;
        var spd = this._speedMult();
        var colHex = opts.color || this._resolveDmgColor(opts.dmgType || 'force');
        var dur = clampNum((opts.durMs || 240) / spd, 85, 520);
        var gp = node.targetGround || node.targetPos;
        var center = node.targetPos;

        if (!this._windupNodes && this._fxSharedMats) this._buildFxPools();
        var wn = this._windupNodes;
        if (!wn) return Promise.resolve();
        var myGen = ++wn.gen;
        var runeMesh = wn.runeMesh;
        var handFlare = wn.handFlare;
        var warnRing = wn.warnRing;

        runeMesh.material.color.set(colHex);
        runeMesh.material.opacity = 0.85;
        runeMesh.position.set(gp.x, gp.y + 0.055, gp.z);
        runeMesh.scale.set(0.58, 1, 0.58);
        runeMesh.visible = true;

        handFlare.material.color.set(colHex);
        handFlare.material.opacity = 0.92;
        handFlare.position.set(center.x, center.y + 0.72, center.z);
        handFlare.scale.set(0.95, 0.95, 1);
        handFlare.visible = true;

        var useWarn = !!(opts.targetUid && this._unitNodes[opts.targetUid] && opts.aoeRadius);
        if (useWarn) {
            var tg = this._unitNodes[opts.targetUid].targetGround || this._unitNodes[opts.targetUid].targetPos;
            warnRing.material.opacity = 0.45;
            warnRing.position.set(tg.x, tg.y + 0.06, tg.z);
            warnRing.scale.set(opts.aoeRadius, 1, opts.aoeRadius);
            warnRing.visible = true;
        } else {
            warnRing.visible = false;
        }

        var _wuV = this._cueVec || (this._cueVec = new THREE.Vector3());
        _wuV.set(center.x, center.y + 0.65, center.z);
        this._spawnSparks(_wuV, colHex, this._perfTier() === 'lite' ? 4 : 8);

        var baseY = node.targetPos.y;
        var t0 = performance.now();
        this._wake();

        return new Promise(function (resolve) {
            var resolved = false;
            self._animations.push({
                update: function (now) {
                    if (wn.gen !== myGen) {
                        node.group.position.y = baseY;
                        if (!resolved) { resolved = true; resolve(); }
                        return true;
                    }
                    var p = Math.min(1, (now - t0) / dur);
                    var rSc = 0.58 + p * 0.65;
                    runeMesh.scale.set(rSc, 1, rSc);
                    runeMesh.rotation.y = p * Math.PI * 1.4;
                    runeMesh.material.opacity = Math.sin(p * Math.PI) * 0.88;
                    var fSc = 0.75 + Math.sin(p * Math.PI) * 0.85;
                    handFlare.scale.set(fSc, fSc, 1);
                    handFlare.material.opacity = 0.95 * (1 - p * 0.35);
                    node.group.position.y = baseY + Math.sin(p * Math.PI) * 0.14;
                    if (useWarn) {
                        var wPulse = opts.aoeRadius * (0.88 + 0.12 * Math.sin(p * Math.PI * 2));
                        warnRing.scale.set(wPulse, 1, wPulse);
                        warnRing.material.opacity = 0.32 + Math.sin(p * Math.PI) * 0.45;
                    }
                    if (p >= 1) {
                        node.group.position.y = baseY;
                        runeMesh.visible = false;
                        handFlare.visible = false;
                        warnRing.visible = false;
                        if (!resolved) { resolved = true; resolve(); }
                        return true;
                    }
                    return false;
                }
            });
        });
    };

    /**
     * Bola de Fogo 3D cinematografica:
     *  1) Windup + anel AoE de advertencia nos hexagonos-alvo
     *  2) Orbe flamejante com nucleo branco-dourado + halo + rastro de brasas em arco parabolico real
     *  3) Detonacao na chegada disparando `opts.onImpact()` no instante exato da colisao
     */
    Combat2Engine3D.prototype.playFireballSequence = function (fromUid, toUid, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var tNode = this._unitNodes[toUid];
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        if (!tNode) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var aoeR = clampNum(Number(opts.aoeRadius) || 2.35, 1.5, 4.2);

        if (this._isReducedMotion()) {
            this._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.08, tNode.targetGround.z, '#ff6d24', aoeR, 280);
            try { onImpact(); } catch (_) {}
            this._wake();
            return Promise.resolve();
        }

        this.frameSpellCorridor(fromUid, toUid);
        var windupPromise = fNode
            ? this.playSpellCastWindup(fromUid, { color: '#ff7b00', dmgType: 'fire', durMs: 240, targetUid: toUid, aoeRadius: aoeR })
            : Promise.resolve();

        return windupPromise.then(function () {
            if (!self._initialized || !self._active) {
                try { onImpact(); } catch (_) {}
                return Promise.resolve();
            }
            var startPos = fNode
                ? new THREE.Vector3(fNode.targetPos.x, fNode.targetPos.y + 0.92, fNode.targetPos.z)
                : new THREE.Vector3(tNode.targetPos.x - 1.5, tNode.targetPos.y + 4.8, tNode.targetPos.z - 1.5);
            var endPos = new THREE.Vector3(tNode.targetPos.x, tNode.targetPos.y + 0.55, tNode.targetPos.z);
            var dist = startPos.distanceTo(endPos);
            var midPos = startPos.clone().add(endPos).multiplyScalar(0.5);
            midPos.y += clampNum(1.75 + dist * 0.25, 2.0, 4.6);
            var curve = new THREE.QuadraticBezierCurve3(startPos, midPos, endPos);

            var flightDur = clampNum((dist * 58 + 380) / spd, 560, 960);

            var orbGroup = new THREE.Group();
            var coreMat = new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.98 });
            var coreMesh = new THREE.Mesh(self._sharedGeos.fireballCore, coreMat);
            coreMesh.userData = { ownMat: true };
            orbGroup.add(coreMesh);

            var haloMat = new THREE.MeshBasicMaterial({
                color: '#ff5a1f', transparent: true, opacity: 0.68,
                blending: THREE.AdditiveBlending, depthWrite: false
            });
            var haloMesh = new THREE.Mesh(self._sharedGeos.fireballHalo, haloMat);
            haloMesh.userData = { ownMat: true };
            orbGroup.add(haloMesh);

            var glowSp = self._makeGlowSprite('#ff7b00', 0.94, 1.85);
            orbGroup.add(glowSp);
            orbGroup.position.copy(startPos);
            self._fxGroup.add(orbGroup);

            var trailCount = tier === 'lite' ? 4 : 7;
            var trails = [];
            for (var ti = 0; ti < trailCount; ti++) {
                var tMat = new THREE.MeshBasicMaterial({
                    color: ti % 2 === 0 ? '#fb923c' : '#fde047',
                    transparent: true,
                    opacity: Math.max(0.18, 0.78 - ti * 0.1),
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                var tm = new THREE.Mesh(self._sharedGeos.projectileBolt, tMat);
                tm.userData = { ownMat: true };
                var sc = Math.max(0.22, 1.05 - ti * 0.12);
                tm.scale.set(sc, sc, sc);
                tm.position.copy(startPos);
                self._fxGroup.add(tm);
                trails.push(tm);
            }

            // Alvo no chao pulsando durante o voo para dar legibilidade tatica AAA
            var ringMat = new THREE.MeshBasicMaterial({
                color: '#ff5a1f', transparent: true, opacity: 0.55,
                side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
            });
            var tgtRing = new THREE.Mesh(self._sharedGeos.unitRingGeo, ringMat);
            tgtRing.userData = { ownMat: true };
            tgtRing.position.set(tNode.targetGround.x, tNode.targetGround.y + 0.06, tNode.targetGround.z);
            tgtRing.scale.set(aoeR * 0.92, 1, aoeR * 0.92);
            self._fxGroup.add(tgtRing);

            var tmpPt = new THREE.Vector3();
            var startT = performance.now();
            var prevOrbT = startT;
            self._wake();

            return new Promise(function (resolve) {
                var finished = false;
                self._animations.push({
                    update: function (now) {
                        var _orbDtF = Math.min(3, Math.max(0.25, ((now - prevOrbT) || 16.6667) / 16.6667));
                        prevOrbT = now;
                        var p = Math.min(1, (now - startT) / flightDur);
                        curve.getPoint(p, tmpPt);
                        orbGroup.position.copy(tmpPt);
                        var pulse = 1 + 0.16 * Math.sin(now * 0.025);
                        orbGroup.scale.set(pulse, pulse, pulse);
                        orbGroup.rotation.y += 0.14 * _orbDtF;
                        orbGroup.rotation.x += 0.09 * _orbDtF;

                        if (self._aoeFlashLight) {
                            self._aoeFlashLight.color.set('#ff6d24');
                            self._aoeFlashLight.position.copy(tmpPt);
                            self._aoeFlashLight.intensity = tier === 'lite' ? 1.8 : 3.0;
                        }

                        for (var bi = 0; bi < trails.length; bi++) {
                            var tp = Math.max(0, p - (bi + 1) * 0.048);
                            curve.getPoint(tp, trails[bi].position);
                            trails[bi].visible = p > (bi * 0.02);
                        }

                        var ringSc = aoeR * (0.78 + 0.24 * Math.sin(p * Math.PI));
                        tgtRing.scale.set(ringSc, 1, ringSc);
                        ringMat.opacity = 0.35 + 0.45 * p;

                        if (p >= 1) {
                            self._disposeFxNode(orbGroup);
                            for (var di = 0; di < trails.length; di++) self._disposeFxNode(trails[di]);
                            self._disposeFxNode(tgtRing);

                            // Detonacao em camadas no ponto exato do impacto
                            self._triggerFireballExplosion(tNode, aoeR, spd, tier);
                            try { onImpact(); } catch (_) {}

                            setTimeout(function () {
                                if (!finished) { finished = true; resolve(); }
                            }, Math.round(230 / spd));
                            return true;
                        }
                        return false;
                    }
                });
            });
        });
    };

    Combat2Engine3D.prototype._triggerFireballExplosion = function (tNode, aoeR, spd, tier) {
        var self = this;
        var gp = tNode.targetGround || tNode.targetPos;
        var burstPos = new THREE.Vector3(gp.x, gp.y + 0.35, gp.z);

        var blastMat = new THREE.MeshBasicMaterial({
            color: '#fef08a', transparent: true, opacity: 0.92,
            blending: THREE.AdditiveBlending, depthWrite: false
        });
        var blastSphere = new THREE.Mesh(this._sharedGeos.aoeUnitSphere, blastMat);
        blastSphere.userData = { ownMat: true };
        blastSphere.position.copy(burstPos);
        blastSphere.scale.set(0.28, 0.22, 0.28);
        this._fxGroup.add(blastSphere);

        var smokeMat = new THREE.MeshBasicMaterial({
            color: '#991b1b', transparent: true, opacity: 0.55,
            side: THREE.DoubleSide, depthWrite: false
        });
        var scorchDisc = new THREE.Mesh(this._sharedGeos.shadowDisc, smokeMat);
        scorchDisc.userData = { ownMat: true };
        scorchDisc.position.set(gp.x, gp.y + 0.045, gp.z);
        scorchDisc.scale.set(aoeR * 1.45, 1, aoeR * 1.45);
        this._fxGroup.add(scorchDisc);

        this._spawnWaveRing(gp.x, gp.y + 0.08, gp.z, '#fef08a', aoeR * 1.15, Math.round(320 / spd));
        this._spawnWaveRing(gp.x, gp.y + 0.11, gp.z, '#ff6d24', aoeR * 1.45, Math.round(460 / spd));
        if (tier !== 'lite') {
            this._spawnWaveRing(gp.x, gp.y + 0.14, gp.z, '#dc2626', aoeR * 1.75, Math.round(600 / spd));
        }
        this._spawnSparks(burstPos, '#ff6d24', tier === 'lite' ? 8 : 22);
        this._spawnSparks(burstPos, '#fef08a', tier === 'lite' ? 4 : 12);

        if (this._aoeFlashLight) {
            this._aoeFlashLight.color.set('#ff6d24');
            this._aoeFlashLight.position.set(gp.x, gp.y + 1.5, gp.z);
            this._aoeFlashLight.intensity = tier === 'lite' ? 4.2 : 6.2;
        }
        if (tier !== 'lite') {
            this._shakeIntensity = 0.095;
            this._shakeUntil = performance.now() + Math.round(230 / spd);
        }

        var tExp = performance.now();
        var expDur = clampNum(680 / spd, 260, 760);
        var _blastPhase = 0;
        var _flashMax = tier === 'lite' ? 4.2 : 6.2;
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - tExp) / expDur);
                var ease = 1 - Math.pow(1 - p, 2.5);
                var scX = 0.35 + (aoeR * 1.08) * ease;
                var scY = 0.28 + (aoeR * 0.72) * ease;
                blastSphere.scale.set(scX, scY, scX);
                var wantPhase = p < 0.3 ? 1 : (p < 0.68 ? 2 : 3);
                if (wantPhase !== _blastPhase) {
                    _blastPhase = wantPhase;
                    blastMat.color.set(wantPhase === 1 ? '#fef08a' : (wantPhase === 2 ? '#ff5a1f' : '#7f1d1d'));
                }
                blastMat.opacity = Math.max(0, 0.90 * (1 - p));
                smokeMat.opacity = Math.max(0, 0.55 * (1 - p * 0.85));
                if (self._aoeFlashLight) self._aoeFlashLight.intensity = Math.max(0, _flashMax * (1 - p * 1.25));
                if (p >= 1) {
                    if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                    self._disposeFxNode(blastSphere);
                    self._disposeFxNode(scorchDisc);
                    return true;
                }
                return false;
            }
        });
        this._wake();
    };

    /**
     * Misseis Magicos 3D em salva escalonada (curvas parabolicas laterais distintas
     * com rastro luminoso + brilho no impacto disparado por dardo).
     */
    Combat2Engine3D.prototype.playMagicMissileSequence = function (fromUid, targetsList, opts) {
        opts = opts || {};
        var onDartImpact = (typeof opts.onDartImpact === 'function') ? opts.onDartImpact : function () {};
        var list = Array.isArray(targetsList)
            ? targetsList
            : (function () {
                var arr = [];
                var cnt = Math.max(1, Number(opts.count) || 3);
                for (var k = 0; k < cnt; k++) arr.push({ uid: targetsList });
                return arr;
            })();
        if (!list.length) return Promise.resolve();

        if (!this._initialized || !this._active || this._isReducedMotion()) {
            for (var li = 0; li < list.length; li++) {
                var itR = list[li];
                var uR = (itR && itR.uid) || itR;
                if (this._initialized && this._active && uR && this._unitNodes[uR]) {
                    var nR = this._unitNodes[uR];
                    this._spawnWaveRing(nR.targetGround.x, nR.targetGround.y + 0.08, nR.targetGround.z, '#a855f7', 1.35, 220);
                }
                try { onDartImpact(itR, li); } catch (_) {}
            }
            if (this._initialized && this._active) this._wake();
            return Promise.resolve();
        }

        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        var firstTargetUid = (list[0] && list[0].uid) || list[0];
        this.frameSpellCorridor(fromUid, firstTargetUid);
        var windupPromise = fNode
            ? this.playSpellCastWindup(fromUid, { color: '#a855f7', dmgType: 'force', durMs: 190 })
            : Promise.resolve();

        return windupPromise.then(function () {
            if (!self._initialized || !self._active) {
                for (var fi = 0; fi < list.length; fi++) {
                    try { onDartImpact(list[fi], fi); } catch (_) {}
                }
                return Promise.resolve();
            }
            if (!this._mmPool || !this._mmPool.length) this._buildFxPools();
            var staggerMs = clampNum(145 / spd, 55, 180);
            var tSeqStart = performance.now();
            var dartPromises = [];
            var mmSlotUsed = [];

            var _acquireDartSlot = function () {
                for (var pi = 0; pi < self._mmPool.length; pi++) {
                    if (!self._mmPool[pi].inUse) {
                        self._mmPool[pi].inUse = true;
                        mmSlotUsed.push(self._mmPool[pi]);
                        return self._mmPool[pi];
                    }
                }
                // Fallback seguro quando houver mais de poolCap dardos simultaneos
                return null;
            };

            list.forEach(function (item, idx) {
                var tUid = (item && item.uid) || item;
                var tNode = tUid ? self._unitNodes[tUid] : null;
                if (!tNode) {
                    try { onDartImpact(item, idx); } catch (_) {}
                    return;
                }
                var slot = _acquireDartSlot();
                if (!slot) {
                    try { onDartImpact(item, idx); } catch (_) {}
                    return;
                }
                var p0 = fNode
                    ? new THREE.Vector3(fNode.targetPos.x, fNode.targetPos.y + 0.85, fNode.targetPos.z)
                    : new THREE.Vector3(tNode.targetPos.x - 1.2, tNode.targetPos.y + 2.4, tNode.targetPos.z);
                var p2 = new THREE.Vector3(
                    tNode.targetPos.x + ((idx % 3) - 1) * 0.14,
                    tNode.targetPos.y + 0.65,
                    tNode.targetPos.z
                );
                var dir = new THREE.Vector3().subVectors(p2, p0);
                var dist = Math.max(0.8, dir.length());
                var perp = new THREE.Vector3(-dir.z, 0, dir.x);
                if (perp.lengthSq() > 0.0001) perp.normalize();
                else perp.set(1, 0, 0);
                var sideSign = (idx % 2 === 0) ? 1 : -1;
                var lateralMag = clampNum(0.9 + (idx % 3) * 0.55, 0.85, 2.2) * sideSign;
                var p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5).addScaledVector(perp, lateralMag);
                p1.y += clampNum(1.05 + (idx % 2) * 0.55, 0.9, 2.1);

                var curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
                var flightDur = clampNum((dist * 40 + 320) / spd, 380, 620);
                var launchAt = tSeqStart + Math.round(idx * staggerMs);
                var lookPt = new THREE.Vector3();
                var launched = false;

                dartPromises.push(new Promise(function (resolveDart) {
                    self._animations.push({
                        update: function (now) {
                            if (now < launchAt) return false;
                            if (!self._initialized || !self._active) {
                                slot.grp.visible = false;
                                for (var hbi = 0; hbi < slot.trails.length; hbi++) slot.trails[hbi].visible = false;
                                slot.inUse = false;
                                try { onDartImpact(item, idx); } catch (_) {}
                                resolveDart();
                                return true;
                            }
                            if (!launched) {
                                launched = true;
                                slot.grp.position.copy(p0);
                                slot.grp.visible = true;
                            }
                            var p = Math.min(1, (now - launchAt) / flightDur);
                            curve.getPoint(p, slot.grp.position);
                            curve.getPoint(Math.min(1, p + 0.03), lookPt);
                            slot.grp.lookAt(lookPt);

                            for (var bi = 0; bi < slot.trails.length; bi++) {
                                var tp = Math.max(0, p - (bi + 1) * 0.055);
                                curve.getPoint(tp, slot.trails[bi].position);
                                slot.trails[bi].visible = p > (bi * 0.02);
                            }

                            if (p >= 1) {
                                slot.grp.visible = false;
                                for (var rbi = 0; rbi < slot.trails.length; rbi++) slot.trails[rbi].visible = false;
                                slot.inUse = false;
                                self._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.09, tNode.targetGround.z, '#c084fc', 1.38, Math.round(230 / spd));
                                self._spawnSparks(p2, '#e0f2fe', tier === 'lite' ? 4 : 7);
                                if (self._aoeFlashLight) {
                                    self._aoeFlashLight.color.set('#a855f7');
                                    self._aoeFlashLight.position.copy(p2);
                                    self._aoeFlashLight.intensity = tier === 'lite' ? 1.4 : 2.1;
                                }
                                if (tier !== 'lite') {
                                    self._shakeIntensity = 0.026;
                                    self._shakeUntil = Math.max(self._shakeUntil || 0, now + Math.round(80 / spd));
                                }
                                try { onDartImpact(item, idx); } catch (_) {}
                                resolveDart();
                                return true;
                            }
                            return false;
                        }
                    });
                }));
            });

            self._wake();
            return Promise.all(dartPromises).then(function () {
                for (var si = 0; si < mmSlotUsed.length; si++) {
                    mmSlotUsed[si].grp.visible = false;
                    for (var ti2 = 0; ti2 < mmSlotUsed[si].trails.length; ti2++) mmSlotUsed[si].trails[ti2].visible = false;
                    mmSlotUsed[si].inUse = false;
                }
            });
        });
    };

    /**
     * Disparo 3D unificado de projeteis fisicos (flechas, virotes), raios/feixes e ataques celestes.
     * Chama `opts.onImpact()` no instante exato em que o projetil ou raio alcanca o alvo.
     */
    Combat2Engine3D.prototype.playProjectileSequence = function (fromUid, toUid, dmgType, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var tNode = this._unitNodes[toUid];
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        if (!tNode || this._isReducedMotion()) {
            if (tNode) {
                this._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.08, tNode.targetGround.z, this._resolveDmgColor(dmgType), 1.35, 220);
            }
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }

        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var colHex = opts.color || this._resolveDmgColor(dmgType);
        var style = String(opts.style || '').toLowerCase(); // 'beam' | 'sky' | 'arrow' | 'orb'
        var skillN = String(opts.skillName || '').toLowerCase();
        if (!style) {
            if (/raio|desintegrar|explosão arcana|disparo místico|dedo da morte|feixe|raios|relâmpago/i.test(skillN)) {
                style = /invocar raio|chama sagrada|feixe lunar|meteoro/i.test(skillN) ? 'sky' : 'beam';
            } else if (/chama sagrada|invocar raio|meteor|lunar/i.test(skillN)) {
                style = 'sky';
            } else if (String(dmgType || '').toLowerCase() === 'piercing' || /flech|arco|virote|besta|disparo/i.test(skillN)) {
                style = 'arrow';
            } else {
                style = 'orb';
            }
        }

        var p0 = fNode
            ? new THREE.Vector3(fNode.targetPos.x, fNode.targetPos.y + 0.85, fNode.targetPos.z)
            : new THREE.Vector3(tNode.targetPos.x - 1.5, tNode.targetPos.y + 2.8, tNode.targetPos.z);
        var p2 = new THREE.Vector3(tNode.targetPos.x, tNode.targetPos.y + 0.65, tNode.targetPos.z);
        var isMissProj = !!opts.isMiss;
        if (isMissProj && style !== 'sky') {
            var missDir = p2.clone().sub(p0);
            missDir.y = 0;
            if (missDir.lengthSq() < 0.001) missDir.set(1, 0, 0);
            missDir.normalize();
            var missSide = new THREE.Vector3(-missDir.z, 0, missDir.x).multiplyScalar((Math.random() < 0.5 ? -1 : 1) * 0.72);
            p2 = p2.clone().add(missDir.multiplyScalar(1.05)).add(missSide);
            p2.y = Math.max(0.25, p2.y - 0.12);
        }
        this.frameSpellCorridor(fromUid, toUid);

        // 1) PILAR CELESTE (Chama Sagrada, Invocar Raio, Feixe Lunar)
        if (style === 'sky') {
            var pMat = new THREE.MeshBasicMaterial({
                color: colHex, transparent: true, opacity: 0.85,
                blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
            });
            var pMesh = new THREE.Mesh(this._sharedGeos.pillarCyl, pMat);
            pMesh.userData = { ownMat: true };
            pMesh.position.set(tNode.targetGround.x, tNode.targetGround.y + 3.1, tNode.targetGround.z);
            this._fxGroup.add(pMesh);
            var strikeDur = clampNum(380 / spd, 150, 450);
            var tSky = performance.now();
            var impactedSky = false;
            this._wake();
            return new Promise(function (resolve) {
                self._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - tSky) / strikeDur);
                        var w = 0.25 + Math.sin(p * Math.PI) * 1.15;
                        pMesh.scale.set(w, 1, w);
                        pMat.opacity = Math.sin(p * Math.PI) * 0.88;
                        if (!impactedSky && p >= 0.35) {
                            impactedSky = true;
                            self._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.08, tNode.targetGround.z, colHex, 1.8, Math.round(300 / spd));
                            self._spawnSparks(p2, colHex, tier === 'lite' ? 5 : 14);
                            if (self._aoeFlashLight) {
                                self._aoeFlashLight.color.set(colHex);
                                self._aoeFlashLight.position.copy(p2);
                                self._aoeFlashLight.intensity = tier === 'lite' ? 2.4 : 3.6;
                            }
                            try { onImpact(); } catch (_) {}
                        }
                        if (p >= 1) {
                            if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                            self._disposeFxNode(pMesh);
                            resolve();
                            return true;
                        }
                        return false;
                    }
                });
            });
        }

        // 2) FEIXE / RAIO ELEMENTAL (Raio de Gelo, Explosao Arcana, Desintegrar, Raio Doentio)
        if (style === 'beam') {
            var span = Math.max(0.5, p0.distanceTo(p2));
            var midB = p0.clone().add(p2).multiplyScalar(0.5);
            var bMat = new THREE.MeshBasicMaterial({
                color: colHex, transparent: true, opacity: 0.90,
                blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
            });
            var beam = new THREE.Mesh(this._sharedGeos.beamCyl, bMat);
            beam.userData = { ownMat: true };
            beam.position.copy(midB);
            beam.lookAt(p2);
            beam.scale.set(1.1, 1.1, span);
            this._fxGroup.add(beam);

            var pulseGrp = new THREE.Group();
            var pCore = new THREE.Mesh(this._sharedGeos.projectileBolt, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
            pCore.userData = { ownMat: true };
            pulseGrp.add(pCore);
            pulseGrp.add(this._makeGlowSprite(colHex, 0.95, 1.25));
            pulseGrp.position.copy(p0);
            this._fxGroup.add(pulseGrp);

            var rayDur = clampNum(360 / spd, 150, 440);
            var tRay = performance.now();
            var beamImpacted = false;
            this._wake();
            return new Promise(function (resolve) {
                self._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - tRay) / rayDur);
                        var travelP = Math.min(1, p / 0.65);
                        pulseGrp.position.lerpVectors(p0, p2, travelP);
                        pulseGrp.visible = p <= 0.72;
                        var thickness = 1.35 * Math.sin(Math.min(1, p) * Math.PI);
                        beam.scale.set(Math.max(0.15, thickness), Math.max(0.15, thickness), span);
                        bMat.opacity = Math.max(0, 0.92 * (1 - Math.max(0, (p - 0.5) / 0.5)));

                        if (!beamImpacted && travelP >= 1) {
                            beamImpacted = true;
                            self._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.08, tNode.targetGround.z, colHex, 1.45, Math.round(260 / spd));
                            self._spawnSparks(p2, colHex, tier === 'lite' ? 4 : 12);
                            if (self._aoeFlashLight) {
                                self._aoeFlashLight.color.set(colHex);
                                self._aoeFlashLight.position.copy(p2);
                                self._aoeFlashLight.intensity = tier === 'lite' ? 2.0 : 3.0;
                            }
                            try { onImpact(); } catch (_) {}
                        }
                        if (p >= 1) {
                            if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                            self._disposeFxNode(beam);
                            self._disposeFxNode(pulseGrp);
                            resolve();
                            return true;
                        }
                        return false;
                    }
                });
            });
        }

        // 3) PROJETIL PARABOLICO OBSERVAVEL (Flecha/Virote esculpido OU Orbe Elemental com rastro)
        var dist = Math.max(0.8, p0.distanceTo(p2));
        var mid = p0.clone().add(p2).multiplyScalar(0.5);
        mid.y += (style === 'arrow') ? clampNum(0.85 + dist * 0.14, 0.9, 2.4) : clampNum(0.75 + dist * 0.16, 0.95, 2.6);
        var curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
        var flightMs = clampNum((dist * 54 + 360) / spd, 420, 680);
        if (fNode) {
            this._spawnSparks(p0, style === 'arrow' ? '#fde68a' : colHex, tier === 'lite' ? 3 : 6);
        }

        var projGrp = new THREE.Group();
        if (style === 'arrow') {
            var sMat = new THREE.MeshBasicMaterial({ color: '#fef3c7' });
            var hMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
            var shaftM = new THREE.Mesh(this._sharedGeos.arrowShaft, sMat);
            var headM = new THREE.Mesh(this._sharedGeos.arrowHead, hMat);
            shaftM.userData = { ownMat: true };
            headM.userData = { ownMat: true };
            shaftM.scale.set(1.2, 1.2, 1.15);
            headM.scale.set(1.25, 1.25, 1.25);
            projGrp.add(shaftM);
            projGrp.add(headM);
            projGrp.add(this._makeGlowSprite('#fde68a', 0.82, 0.92));
        } else {
            var oMat = new THREE.MeshBasicMaterial({ color: colHex });
            var oMesh = new THREE.Mesh(this._sharedGeos.projectileBolt, oMat);
            oMesh.userData = { ownMat: true };
            oMesh.scale.set(1.25, 1.25, 1.25);
            projGrp.add(oMesh);
            projGrp.add(this._makeGlowSprite(colHex, 0.92, 1.25));
        }
        projGrp.position.copy(p0);
        this._fxGroup.add(projGrp);

        var trailN = tier === 'lite' ? 1 : 4;
        var pTrails = [];
        for (var pti = 0; pti < trailN; pti++) {
            var ptMat = new THREE.MeshBasicMaterial({
                color: style === 'arrow' ? '#fef3c7' : colHex,
                transparent: true, opacity: Math.max(0.28, (style === 'arrow' ? 0.85 : 0.78) - pti * 0.14),
                blending: THREE.AdditiveBlending, depthWrite: false
            });
            var ptM = new THREE.Mesh(this._sharedGeos.projectileBolt, ptMat);
            ptM.userData = { ownMat: true };
            var scP = Math.max(0.22, (style === 'arrow' ? 0.44 : 0.68) - pti * 0.1);
            ptM.scale.set(scP, scP, scP);
            ptM.position.copy(p0);
            this._fxGroup.add(ptM);
            pTrails.push(ptM);
        }

        var lookNext = new THREE.Vector3();
        var tProj = performance.now();
        var dodgeTriggered = false;
        this._wake();
        return new Promise(function (resolve) {
            self._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - tProj) / flightMs);
                    curve.getPoint(p, projGrp.position);
                    curve.getPoint(Math.min(1, p + 0.03), lookNext);
                    projGrp.lookAt(lookNext);
                    for (var ti = 0; ti < pTrails.length; ti++) {
                        var tp = Math.max(0, p - (ti + 1) * 0.045);
                        curve.getPoint(tp, pTrails[ti].position);
                        pTrails[ti].visible = p > (ti * 0.02);
                    }
                    if (isMissProj && !dodgeTriggered && p >= 0.68) {
                        dodgeTriggered = true;
                        self.playHit(toUid, false, dmgType || 'physical', { isMiss: true, fromUid: fromUid, ranged: true });
                    }
                    if (p >= 1) {
                        self._disposeFxNode(projGrp);
                        for (var rti = 0; rti < pTrails.length; rti++) self._disposeFxNode(pTrails[rti]);
                        if (!isMissProj) {
                            self._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.08, tNode.targetGround.z, colHex, 1.35, Math.round(250 / spd));
                            self._spawnSparks(p2, colHex, tier === 'lite' ? 4 : 12);
                        } else {
                            self._spawnSparks(p2, '#cbd5e1', 3);
                        }
                        try { onImpact(); } catch (_) {}
                        resolve();
                        return true;
                    }
                    return false;
                }
            });
        });
    };

    /**
     * Feixe em Cone 3D expansivo (Maos Flamejantes, Cone de Frio, Sopro, Medo).
     */
    Combat2Engine3D.prototype.playConeSequence = function (fromUid, toTarget, dmgType, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        var tCoord = (toTarget && typeof toTarget === 'object' && toTarget.col != null) ? toTarget : (opts.toCoord || null);
        var tNode = (typeof toTarget === 'string') ? this._unitNodes[toTarget] : null;
        var tMeta = tCoord ? this._hexByCoord[cellKey(tCoord.col, tCoord.row)] : null;
        var tx = tNode ? tNode.targetPos.x : (tMeta ? tMeta.worldX : (fNode ? fNode.targetPos.x + 2 : 0));
        var tz = tNode ? tNode.targetPos.z : (tMeta ? tMeta.worldZ : (fNode ? fNode.targetPos.z : 0));
        var ty = tNode ? tNode.targetPos.y : (tMeta ? tMeta.topY : (fNode ? fNode.targetPos.y : 0));
        if (!fNode || this._isReducedMotion()) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }

        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var colHex = opts.color || this._resolveDmgColor(dmgType || 'fire');
        var radiusHex = Math.max(2, Math.min(8, opts.radiusHex || 3));
        var lenW = Math.max(2.2, radiusHex * COL_STEP * 0.92);
        var ox = fNode.targetPos.x, oz = fNode.targetPos.z, oy = fNode.targetGround.y + 0.55;
        var yaw = Math.atan2(tx - ox, tz - oz);
        this.frameSpellCorridor(fromUid, tNode ? toTarget : null);
        if (!tNode && this._cam) {
            this._cam.desiredTarget.set((ox + tx) * 0.5, 0.35, (oz + tz) * 0.5);
            this._cam.desiredRadius = Math.max(this._cam.desiredRadius, clampNum(lenW * 1.45 + 6, 15, 28));
            this._wake();
        }

        return this.playSpellCastWindup(fromUid, { color: colHex, dmgType: dmgType, durMs: 170 }).then(function () {
            var coneMat = new THREE.MeshBasicMaterial({
                color: colHex, transparent: true, opacity: 0.72,
                blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
            });
            var coneMesh = new THREE.Mesh(self._sharedGeos.aoeUnitCone, coneMat);
            coneMesh.userData = { ownMat: true };
            coneMesh.position.set(ox, oy, oz);
            coneMesh.rotation.y = yaw;
            coneMesh.scale.set(0.25, 0.25, 0.25);
            self._fxGroup.add(coneMesh);

            var blastDur = clampNum(460 / spd, 180, 540);
            var t0 = performance.now();
            var impacted = false;
            var _cnFlashPeak = tier === 'lite' ? 2.4 : 3.8;
            var midSpray = new THREE.Vector3(ox + Math.sin(yaw) * (lenW * 0.55), oy + 0.2, oz + Math.cos(yaw) * (lenW * 0.55));
            self._spawnSparks(midSpray, colHex, tier === 'lite' ? 6 : 18);
            if (self._aoeFlashLight) {
                self._aoeFlashLight.color.set(colHex);
                self._aoeFlashLight.position.copy(midSpray);
                self._aoeFlashLight.intensity = _cnFlashPeak;
            }
            self._wake();
            return new Promise(function (resolve) {
                self._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - t0) / blastDur);
                        var grow = Math.min(1, p / 0.45);
                        var curLen = 0.25 + (lenW - 0.25) * (1 - Math.pow(1 - grow, 2));
                        coneMesh.scale.set(curLen, curLen * 0.65, curLen);
                        coneMat.opacity = (p < 0.55) ? 0.72 : Math.max(0, 0.72 * (1 - (p - 0.55) / 0.45));
                        if (self._aoeFlashLight) self._aoeFlashLight.intensity = _cnFlashPeak * (1 - p);
                        if (!impacted && p >= 0.44) {
                            impacted = true;
                            if (Array.isArray(opts.affectedHexes)) {
                                for (var ah = 0; ah < Math.min(5, opts.affectedHexes.length); ah++) {
                                    var _ahC = opts.affectedHexes[ah];
                                    if (!_ahC || _ahC.col == null || _ahC.row == null) continue;
                                    var hm = self._hexByCoord[cellKey(_ahC.col, _ahC.row)];
                                    if (hm) self._spawnWaveRing(hm.worldX, hm.topY + 0.07, hm.worldZ, colHex, 1.35, Math.round(280 / spd));
                                }
                            } else {
                                self._spawnWaveRing(tx, ty + 0.08, tz, colHex, 1.9, Math.round(300 / spd));
                            }
                            try { onImpact(); } catch (_) {}
                        }
                        if (p >= 1) {
                            if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                            self._disposeFxNode(coneMesh);
                            resolve();
                            return true;
                        }
                        return false;
                    }
                });
            });
        });
    };

    /**
     * Raio Linear Crepitante em ziguezague 3D (Relampago, Raio Solar, Sopro em Linha).
     */
    Combat2Engine3D.prototype.playLineSequence = function (fromUid, toTarget, dmgType, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        var tCoord = (toTarget && typeof toTarget === 'object' && toTarget.col != null) ? toTarget : (opts.toCoord || null);
        var tNode = (typeof toTarget === 'string') ? this._unitNodes[toTarget] : null;
        var tMeta = tCoord ? this._hexByCoord[cellKey(tCoord.col, tCoord.row)] : null;
        var p0 = fNode ? new THREE.Vector3(fNode.targetPos.x, fNode.targetPos.y + 0.85, fNode.targetPos.z) : new THREE.Vector3(0, 0.85, 0);
        var tx = tNode ? tNode.targetPos.x : (tMeta ? tMeta.worldX : p0.x + 4);
        var tz = tNode ? tNode.targetPos.z : (tMeta ? tMeta.worldZ : p0.z);
        var ty = (tNode ? tNode.targetPos.y : (tMeta ? tMeta.topY : p0.y)) + 0.72;
        if (!fNode || this._isReducedMotion()) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }

        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var colHex = opts.color || this._resolveDmgColor(dmgType || 'lightning');
        var yaw = Math.atan2(tx - p0.x, tz - p0.z);
        var rawSpan = Math.hypot(tx - p0.x, tz - p0.z);
        var spanW = Math.max(rawSpan, Math.min(18, (opts.radiusHex || 6) * COL_STEP * 0.9));
        var pEnd = new THREE.Vector3(p0.x + Math.sin(yaw) * spanW, ty, p0.z + Math.cos(yaw) * spanW);
        this.frameSpellCorridor(fromUid, tNode ? toTarget : null);

        return this.playSpellCastWindup(fromUid, { color: colHex, dmgType: dmgType, durMs: 150 }).then(function () {
            var segCount = tier === 'lite' ? 5 : 7;
            var boltGrp = new THREE.Group();
            var segMeshes = [];
            var latAxis = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
            for (var si = 0; si < segCount; si++) {
                var sMat = new THREE.MeshBasicMaterial({
                    color: (si % 2 === 0) ? '#ffffff' : colHex, transparent: true, opacity: 0.95,
                    blending: THREE.AdditiveBlending, depthWrite: false
                });
                var segM = new THREE.Mesh(self._sharedGeos.beamCyl, sMat);
                segM.userData = { ownMat: true };
                boltGrp.add(segM);
                segMeshes.push(segM);
            }
            self._fxGroup.add(boltGrp);

            var _bPrev = new THREE.Vector3();
            var _bNext = new THREE.Vector3();
            var _bMid = new THREE.Vector3();
            function _rebuildJaggedBolt(thick) {
                _bPrev.copy(p0);
                for (var bi = 0; bi < segCount; bi++) {
                    var tNext = (bi + 1) / segCount;
                    _bNext.copy(p0).lerp(pEnd, tNext);
                    if (bi < segCount - 1) {
                        var jOff = (Math.random() - 0.5) * 0.72;
                        var jY = (Math.random() - 0.5) * 0.34;
                        _bNext.addScaledVector(latAxis, jOff);
                        _bNext.y = Math.max(0.25, _bNext.y + jY);
                    }
                    _bMid.copy(_bPrev).add(_bNext).multiplyScalar(0.5);
                    var segLen = Math.max(0.1, _bPrev.distanceTo(_bNext));
                    var sm = segMeshes[bi];
                    sm.position.copy(_bMid);
                    sm.lookAt(_bNext);
                    sm.scale.set(thick, thick, segLen);
                    _bPrev.copy(_bNext);
                }
            }
            _rebuildJaggedBolt(1.3);

            var dur = clampNum(440 / spd, 180, 520);
            var t0 = performance.now();
            var impacted = false;
            var jitterAcc = 0;
            var lastN = t0;
            var _lnFlashPeak = tier === 'lite' ? 2.8 : 4.6;
            if (self._aoeFlashLight) {
                self._aoeFlashLight.color.set(colHex);
                self._aoeFlashLight.position.copy(pEnd);
                self._aoeFlashLight.intensity = _lnFlashPeak;
            }
            self._wake();
            return new Promise(function (resolve) {
                self._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - t0) / dur);
                        jitterAcc += (now - lastN);
                        lastN = now;
                        if (jitterAcc >= 55) {
                            jitterAcc = 0;
                            _rebuildJaggedBolt(Math.max(0.35, 1.45 * (1 - p * 0.6)));
                        }
                        var op = p < 0.5 ? 0.96 : Math.max(0, 0.96 * (1 - (p - 0.5) / 0.5));
                        for (var mi = 0; mi < segMeshes.length; mi++) segMeshes[mi].material.opacity = op;
                        if (self._aoeFlashLight) self._aoeFlashLight.intensity = _lnFlashPeak * (1 - p);
                        if (!impacted && p >= 0.32) {
                            impacted = true;
                            if (tier !== 'lite') {
                                self._shakeIntensity = 0.065;
                                self._shakeUntil = performance.now() + Math.round(180 / spd);
                            }
                            self._spawnSparks(pEnd, colHex, tier === 'lite' ? 5 : 16);
                            if (Array.isArray(opts.affectedHexes)) {
                                for (var ah = 0; ah < Math.min(5, opts.affectedHexes.length); ah++) {
                                    var _ahL = opts.affectedHexes[ah];
                                    if (!_ahL || _ahL.col == null || _ahL.row == null) continue;
                                    var hm = self._hexByCoord[cellKey(_ahL.col, _ahL.row)];
                                    if (hm) self._spawnWaveRing(hm.worldX, hm.topY + 0.08, hm.worldZ, colHex, 1.4, Math.round(250 / spd));
                                }
                            } else {
                                self._spawnWaveRing(pEnd.x, ty - 0.64, pEnd.z, colHex, 1.8, Math.round(280 / spd));
                            }
                            try { onImpact(); } catch (_) {}
                        }
                        if (p >= 1) {
                            if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                            self._disposeFxNode(boltGrp);
                            resolve();
                            return true;
                        }
                        return false;
                    }
                });
            });
        });
    };

    /**
     * Onda de Choque / Cubo Explosivo 3D (Onda de Trovao, Despedacar, Teia/Shatter).
     */
    Combat2Engine3D.prototype.playShockwaveSequence = function (centerTarget, dmgType, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var tNode = (typeof centerTarget === 'string') ? this._unitNodes[centerTarget] : null;
        var tCoord = (centerTarget && typeof centerTarget === 'object' && centerTarget.col != null) ? centerTarget : opts.toCoord;
        var tMeta = tCoord ? this._hexByCoord[cellKey(tCoord.col, tCoord.row)] : null;
        var cx = tNode ? tNode.targetGround.x : (tMeta ? tMeta.worldX : 0);
        var cy = tNode ? tNode.targetGround.y : (tMeta ? tMeta.topY : 0);
        var cz = tNode ? tNode.targetGround.z : (tMeta ? tMeta.worldZ : 0);
        if ((!tNode && !tMeta) || this._isReducedMotion()) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }

        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var colHex = opts.color || this._resolveDmgColor(dmgType || 'thunder');
        var radW = Math.max(1.8, (opts.radiusHex || 2.5) * COL_STEP * 0.85);
        var geo = (opts.shape === 'cube') ? this._sharedGeos.aoeUnitBox : this._sharedGeos.aoeUnitSphere;
        var dMat = new THREE.MeshBasicMaterial({
            color: colHex, transparent: true, opacity: 0.56,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        var dome = new THREE.Mesh(geo, dMat);
        dome.userData = { ownMat: true };
        dome.position.set(cx, cy + 0.45, cz);
        dome.scale.set(0.2, 0.2, 0.2);
        this._fxGroup.add(dome);

        var _pdFlashPeak = tier === 'lite' ? 2.6 : 4.2;
        if (this._aoeFlashLight) {
            this._aoeFlashLight.color.set(colHex);
            this._aoeFlashLight.position.set(cx, cy + 1.2, cz);
            this._aoeFlashLight.intensity = _pdFlashPeak;
        }
        var dur = clampNum(440 / spd, 180, 520);
        var t0 = performance.now();
        var impacted = false;
        this._wake();
        return new Promise(function (resolve) {
            self._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - t0) / dur);
                    var s = 0.25 + (radW - 0.25) * (1 - Math.pow(1 - p, 2));
                    dome.scale.set(s, s * 0.68, s);
                    dMat.opacity = 0.58 * (1 - p);
                    if (self._aoeFlashLight) self._aoeFlashLight.intensity = _pdFlashPeak * (1 - p);
                    if (!impacted && p >= 0.34) {
                        impacted = true;
                        self._spawnWaveRing(cx, cy + 0.08, cz, colHex, radW * 1.15, Math.round(340 / spd));
                        self._spawnWaveRing(cx, cy + 0.09, cz, '#ffffff', radW * 0.72, Math.round(240 / spd));
                        var _pdV = self._cueVec || (self._cueVec = new THREE.Vector3());
                        _pdV.set(cx, cy + 0.8, cz);
                        self._spawnSparks(_pdV, colHex, tier === 'lite' ? 5 : 18);
                        if (tier !== 'lite') {
                            self._shakeIntensity = 0.075;
                            self._shakeUntil = performance.now() + Math.round(200 / spd);
                        }
                        try { onImpact(); } catch (_) {}
                    }
                    if (p >= 1) {
                        if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
                        self._disposeFxNode(dome);
                        resolve();
                        return true;
                    }
                    return false;
                }
            });
        });
    };

    /**
     * Saraivada Celeste / Chuva de Meteoros 3D (Chuva de Meteoros, Tempestade de Fogo).
     */
    Combat2Engine3D.prototype.playStormSequence = function (fromUid, toTarget, dmgType, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var tNode = (typeof toTarget === 'string') ? this._unitNodes[toTarget] : null;
        var tCoord = (toTarget && typeof toTarget === 'object' && toTarget.col != null) ? toTarget : opts.toCoord;
        var tMeta = tCoord ? this._hexByCoord[cellKey(tCoord.col, tCoord.row)] : null;
        var cx = tNode ? tNode.targetGround.x : (tMeta ? tMeta.worldX : 0);
        var cy = tNode ? tNode.targetGround.y : (tMeta ? tMeta.topY : 0);
        var cz = tNode ? tNode.targetGround.z : (tMeta ? tMeta.worldZ : 0);
        if ((!tNode && !tMeta) || this._isReducedMotion()) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }

        var self = this;
        var spd = this._speedMult();
        var tier = this._perfTier();
        var colHex = opts.color || this._resolveDmgColor(dmgType || 'fire');
        this.frameSpellCorridor(fromUid, tNode ? toTarget : null);

        return this.playSpellCastWindup(fromUid, { color: colHex, dmgType: dmgType, durMs: 180 }).then(function () {
            var count = tier === 'lite' ? 3 : 4;
            var impactDone = false;
            var meteorPromises = [];
            for (var mi = 0; mi < count; mi++) {
                (function (idx) {
                    var angle = (idx / count) * Math.PI * 2 + 0.4;
                    var offR = (idx === 0) ? 0 : 1.15;
                    var dx = cx + Math.cos(angle) * offR;
                    var dz = cz + Math.sin(angle) * offR;
                    var startPos = new THREE.Vector3(dx - 1.6, cy + 7.2, dz - 0.8);
                    var endPos = new THREE.Vector3(dx, cy + 0.3, dz);
                    var delay = Math.round((idx * 130) / spd);
                    var mGrp = new THREE.Group();
                    var mCore = new THREE.Mesh(self._sharedGeos.fireballCore, new THREE.MeshBasicMaterial({ color: '#fff7ed' }));
                    mCore.userData = { ownMat: true };
                    mGrp.add(mCore);
                    mGrp.add(self._makeGlowSprite(colHex, 0.95, 1.9));
                    mGrp.position.copy(startPos);
                    mGrp.visible = false;
                    self._fxGroup.add(mGrp);

                    var fallDur = clampNum(360 / spd, 140, 440);
                    var t0 = performance.now() + delay;
                    meteorPromises.push(new Promise(function (resM) {
                        self._animations.push({
                            update: function (now) {
                                if (now < t0) return false;
                                mGrp.visible = true;
                                var p = Math.min(1, (now - t0) / fallDur);
                                mGrp.position.lerpVectors(startPos, endPos, p * p);
                                if (p >= 1) {
                                    self._disposeFxNode(mGrp);
                                    self._spawnWaveRing(dx, cy + 0.08, dz, colHex, idx === 0 ? 2.6 : 1.7, Math.round(360 / spd));
                                    self._spawnSparks(endPos, colHex, tier === 'lite' ? 5 : 16);
                                    if (self._aoeFlashLight) {
                                        self._aoeFlashLight.color.set(colHex);
                                        self._aoeFlashLight.position.copy(endPos);
                                        self._aoeFlashLight.intensity = tier === 'lite' ? 3.2 : 5.2;
                                    }
                                    if (tier !== 'lite') {
                                        self._shakeIntensity = 0.085;
                                        self._shakeUntil = performance.now() + Math.round(220 / spd);
                                    }
                                    if (!impactDone) {
                                        impactDone = true;
                                        try { onImpact(); } catch (_) {}
                                    }
                                    resM();
                                    return true;
                                }
                                return false;
                            }
                        });
                    }));
                })(mi);
            }
            self._wake();
            return Promise.all(meteorPromises).then(function () {
                if (self._aoeFlashLight) self._aoeFlashLight.intensity = 0;
            });
        });
    };

    /**
     * Investida corpo-a-corpo D&D com arco luminoso 3D de golpe + recoil sincronizado.
     */
    Combat2Engine3D.prototype.playMeleeSequence = function (fromUid, toUid, dmgType, opts) {
        opts = opts || {};
        var onImpact = (typeof opts.onImpact === 'function') ? opts.onImpact : function () {};
        if (!this._initialized || !this._active) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var tNode = this._unitNodes[toUid];
        var fNode = fromUid ? this._unitNodes[fromUid] : null;
        if (!tNode || this._isReducedMotion()) {
            try { onImpact(); } catch (_) {}
            return Promise.resolve();
        }
        var self = this;
        var spd = this._speedMult();
        var colHex = this._resolveDmgColor(dmgType || 'slashing');
        var dur = clampNum(380 / spd, 160, 440);
        this.frameSpellCorridor(fromUid, toUid);
        var fOrig = fNode ? fNode.targetPos.clone() : null;
        var lVec = fOrig ? tNode.targetPos.clone().sub(fOrig) : new THREE.Vector3(0, 0, 1);
        if (lVec.lengthSq() > 0.001) lVec.normalize().multiplyScalar(0.72);

        var slashMat = new THREE.MeshBasicMaterial({
            color: opts.isOpportunityAttack ? '#fb7185' : (opts.crit ? '#fde047' : colHex),
            transparent: true, opacity: 0.92,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        var slashMesh = new THREE.Mesh(this._sharedGeos.slashArc, slashMat);
        slashMesh.userData = { ownMat: true };
        slashMesh.position.set(tNode.targetPos.x, tNode.targetPos.y + 0.78, tNode.targetPos.z);
        slashMesh.rotation.set(Math.PI * 0.38, Math.random() * 1.4, -0.55);
        slashMesh.visible = false;
        this._fxGroup.add(slashMesh);

        var t0 = performance.now();
        var impacted = false;
        this._wake();
        return new Promise(function (resolve) {
            self._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - t0) / dur);
                    if (fNode && fOrig) {
                        var k = (p < 0.45) ? (p / 0.45) : Math.max(0, 1 - (p - 0.45) / 0.55);
                        var e = Math.sin(k * Math.PI * 0.5);
                        fNode.group.position.x = fOrig.x + lVec.x * e;
                        fNode.group.position.z = fOrig.z + lVec.z * e;
                    }
                    if (p >= 0.42) {
                        if (!impacted) {
                            impacted = true;
                            slashMesh.visible = true;
                            var _mlTier = self._perfTier();
                            var _mlPos = self._mlTmpVec || (self._mlTmpVec = new THREE.Vector3());
                            _mlPos.set(tNode.targetPos.x, tNode.targetPos.y + 0.72, tNode.targetPos.z);
                            self._spawnSparks(_mlPos, colHex, _mlTier === 'lite' ? 5 : 13);
                            self._spawnWaveRing(tNode.targetGround.x, tNode.targetGround.y + 0.08, tNode.targetGround.z, opts.isOpportunityAttack ? '#fb7185' : colHex, opts.isOpportunityAttack ? 1.55 : 1.25, Math.round(220 / spd));
                            if (opts.crit && _mlTier !== 'lite') {
                                self._shakeIntensity = 0.075;
                                self._shakeUntil = performance.now() + Math.round(180 / spd);
                            }
                            try { onImpact(); } catch (_) {}
                        }
                        var sp = Math.min(1, (p - 0.42) / 0.58);
                        slashMesh.rotation.z = -0.55 + sp * 2.15;
                        slashMesh.scale.setScalar(0.8 + sp * 0.45);
                        slashMat.opacity = 0.92 * (1 - sp);
                    }
                    if (p >= 1) {
                        if (fNode && fOrig) {
                            fNode.group.position.x = fOrig.x;
                            fNode.group.position.z = fOrig.z;
                        }
                        self._disposeFxNode(slashMesh);
                        resolve();
                        return true;
                    }
                    return false;
                }
            });
        });
    };

    Combat2Engine3D.prototype._spawnWaveRing = function (wx, wy, wz, colorHex, maxScale, durMs) {
        if (!this._initialized || this._isReducedMotion()) return;
        var slot = null;
        for (var ri = 0; ri < this._fxRingPool.length; ri++) {
            if (!this._fxRingPool[ri].visible) {
                slot = this._fxRingPool[ri];
                break;
            }
        }
        if (!slot) {
            var _maxRings = (this._perfTier() === 'lite') ? 6 : 14;
            if (this._fxRingPool.length >= _maxRings) {
                slot = this._fxRingPool[0];
            } else {
                var rMat = new THREE.MeshBasicMaterial({ color: colorHex || '#fbbf24', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
                slot = new THREE.Mesh(this._sharedGeos.aoeWaveRing, rMat);
                slot.userData = { ownGeo: false, ownMat: true };
                this._fxGroup.add(slot);
                this._fxRingPool.push(slot);
            }
        }
        var myGen = (slot.userData._ringGen = (slot.userData._ringGen | 0) + 1);
        slot.material.color.set(colorHex || '#fbbf24');
        slot.material.opacity = 0.72;
        slot.position.set(wx, wy, wz);
        slot.scale.set(0.35, 1, 0.35);
        slot.visible = true;
        var wStart = performance.now();
        var dur = Math.max(120, durMs || 280);
        var mSc = Math.max(1.0, maxScale || 1.5);
        this._animations.push({
            update: function (now) {
                if (slot.userData._ringGen !== myGen) return true;
                var p = Math.min(1, (now - wStart) / dur);
                var s = 0.35 + (mSc - 0.35) * p;
                slot.scale.set(s, 1, s);
                slot.material.opacity = 0.72 * (1 - p);
                if (p >= 1) {
                    slot.visible = false;
                    return true;
                }
                return false;
            }
        });
    };

    Combat2Engine3D.prototype.playObjectBreak = function (col, row, onBreak, dmgType) {
        if (!this._initialized || !this._active) return;
        var hk = cellKey(col, row);
        var meta = this._hexByCoord[hk];
        if (!meta) return;
        this._markInteractiveBroken(hk);

        var obKey = String(onBreak || '').toLowerCase();
        var dKey = String(dmgType || '').toLowerCase();
        var isExp = (obKey === 'explosion' || obKey === 'oil_explosion' || obKey === 'fire_burst' || dKey === 'fire' || dKey === 'fogo' || dKey === 'chamas');
        var isArc = (obKey === 'arcane_blast' || obKey === 'arcane_pulse' || dKey === 'force' || dKey === 'energia' || dKey === 'forca' || dKey === 'força');
        var isWat = (obKey === 'splash_water' || obKey === 'water_spill' || obKey === 'extinguish' || obKey === 'steam' || dKey === 'cold' || dKey === 'frio' || dKey === 'gelo' || dKey === 'water' || dKey === 'agua' || dKey === 'água');
        var fxCol = isExp ? '#ff6d24' : (isArc ? '#67e8f9' : (isWat ? '#38bdf8' : '#d97706'));
        var bigBlast = isExp || isArc || isWat;
        var noMotion = this._isReducedMotion();
        var tier = this._perfTier();
        var spd = this._speedMult();
        this.focusCoord(col, row);

        var ox = meta.worldX, oy = meta.topY + 0.55, oz = meta.worldZ;
        var origin = this._cueVec || (this._cueVec = new THREE.Vector3());
        origin.set(ox, oy, oz);
        this._spawnSparks(origin, fxCol, tier === 'lite' ? 5 : (bigBlast ? 18 : 11));
        var peakInt = tier === 'lite' ? (bigBlast ? 2.8 : 1.6) : (bigBlast ? 4.2 : 2.2);
        if (this._aoeFlashLight) {
            this._aoeFlashLight.color.set(fxCol);
            this._aoeFlashLight.position.copy(origin);
            this._aoeFlashLight.intensity = peakInt;
        }
        var lightDur = Math.max(100, Math.round(280 / spd));
        var lStart = performance.now();
        var self = this;
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - lStart) / lightDur);
                if (self._aoeFlashLight) self._aoeFlashLight.intensity = peakInt * (1 - p);
                return p >= 1;
            }
        });
        if (!noMotion) {
            this._spawnWaveRing(meta.worldX, meta.topY + 0.06, meta.worldZ, fxCol, bigBlast ? 2.6 : 1.5, Math.round(320 / spd));
            if (tier !== 'lite' && (isExp || isArc)) {
                this._shakeIntensity = 0.065;
                this._shakeUntil = performance.now() + Math.round(200 / spd);
            }
            // Estilhacos 3D fisicos voando com gravidade
            var shardCount = tier === 'lite' ? 3 : 5;
            var shardCol = isArc ? '#a5f3fc' : (isWat ? '#7dd3fc' : (isExp ? '#fb923c' : '#a16207'));
            for (var shi = 0; shi < shardCount; shi++) {
                (function (ang) {
                    var shMat = new THREE.MeshBasicMaterial({ color: shardCol, transparent: true, opacity: 0.92 });
                    var shM = new THREE.Mesh(self._sharedGeos.splinterGeo, shMat);
                    shM.userData = { ownMat: true };
                    shM.position.set(ox, oy, oz);
                    self._fxGroup.add(shM);
                    var vx = Math.cos(ang) * (1.2 + Math.random() * 1.1);
                    var vz = Math.sin(ang) * (1.2 + Math.random() * 1.1);
                    var vy = 1.8 + Math.random() * 1.4;
                    var shDur = Math.max(180, Math.round(420 / spd));
                    var s0 = performance.now();
                    var prevShT = s0;
                    self._animations.push({
                        update: function (now) {
                            var _shDtF = Math.min(3, Math.max(0.25, ((now - prevShT) || 16.6667) / 16.6667));
                            prevShT = now;
                            var p = Math.min(1, (now - s0) / shDur);
                            var tSec = p * 0.42;
                            shM.position.set(ox + vx * tSec * 2.2, Math.max(meta.topY + 0.04, oy + vy * tSec - 4.9 * tSec * tSec * 2.2), oz + vz * tSec * 2.2);
                            shM.rotation.x += 0.16 * _shDtF;
                            shM.rotation.y += 0.21 * _shDtF;
                            shMat.opacity = 0.92 * (1 - p);
                            if (p >= 1) {
                                self._disposeFxNode(shM);
                                return true;
                            }
                            return false;
                        }
                    });
                })((shi / shardCount) * Math.PI * 2 + Math.random() * 0.5);
            }
        }
        this._wake();
    };

    Combat2Engine3D.prototype.playActionCue = function (uid, actionKind, opts) {
        if (!this._initialized || !this._active) return;
        opts = opts || {};
        var node = this._unitNodes[uid];
        if (!node || !node.group.visible) return;
        var kind = String(actionKind || '').toLowerCase();
        var noMotion = this._isReducedMotion();
        var tier = this._perfTier();
        var spd = this._speedMult();
        var gx = node.targetGround.x, gy = node.targetGround.y + 0.06, gz = node.targetGround.z;
        var px = node.group.position.x, py = node.group.position.y + 0.72 * node.scale, pz = node.group.position.z;

        var cueCol = '#fde047';
        var ringSc = 1.35;
        var sCount = tier === 'lite' ? 5 : 8;
        if (kind === 'heal' || kind === 'death_save_revive') {
            cueCol = (kind === 'death_save_revive') ? '#fef08a' : '#4ade80';
            ringSc = 1.55;
            sCount = tier === 'lite' ? 7 : 12;
        } else if (kind === 'shield_block' || kind === 'sanctuary_block') {
            cueCol = kind === 'sanctuary_block' ? '#fbbf24' : '#60a5fa';
            ringSc = 1.35;
        } else if (kind === 'dodge' || kind === 'dash' || kind === 'disengage') {
            cueCol = '#38bdf8';
            sCount = tier === 'lite' ? 4 : 6;
            ringSc = 1.30;
        } else if (kind === 'hide') {
            cueCol = '#94a3b8';
            sCount = tier === 'lite' ? 3 : 5;
            ringSc = 1.15;
        } else if (kind === 'summon') {
            cueCol = opts.color || '#38bdf8';
            ringSc = 1.75;
            sCount = tier === 'lite' ? 8 : 14;
        } else if (kind === 'concentration_lost') {
            cueCol = '#f59e0b';
            ringSc = 1.65;
            sCount = tier === 'lite' ? 8 : 14;
        } else if (kind === 'wildshape') {
            cueCol = '#22c55e';
            ringSc = 1.65;
            sCount = tier === 'lite' ? 7 : 13;
        } else if (kind === 'disintegrate') {
            cueCol = '#4ade80';
            ringSc = 1.9;
            sCount = tier === 'lite' ? 10 : 18;
        } else if (kind === 'buff') {
            cueCol = opts.color || '#fde047';
            ringSc = 1.45;
            sCount = tier === 'lite' ? 6 : 11;
        } else if (kind === 'shove' || kind === 'melee_slash' || kind === 'oa_warning') {
            cueCol = '#f87171';
            ringSc = 1.55;
        } else if (kind === 'sky_pillar' || kind === 'beam') {
            cueCol = opts.color || '#fde047';
            ringSc = 1.85;
            sCount = tier === 'lite' ? 6 : 12;
        }

        if (!noMotion) {
            this._spawnWaveRing(gx, gy, gz, cueCol, ringSc, Math.round(280 / spd));
            if ((kind === 'dash' || kind === 'dodge' || kind === 'disengage' || kind === 'summon') && node) {
                var hopDur = Math.max(90, Math.round(220 / spd));
                var hopStart = performance.now();
                this._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - hopStart) / hopDur);
                        node.group.position.y = (p >= 1) ? node.targetPos.y : (node.targetPos.y + Math.sin(p * Math.PI) * 0.24);
                        return p >= 1;
                    }
                });
            }
        }
        if (tier === 'lite') sCount = Math.max(3, Math.ceil(sCount * 0.65));
        var _cueV = this._cueVec || (this._cueVec = new THREE.Vector3());
        _cueV.set(px, py, pz);
        this._spawnSparks(_cueV, cueCol, sCount);
        var _cueFlashPeak = tier === 'lite' ? 1.4 : 2.2;
        if (this._aoeFlashLight) {
            this._aoeFlashLight.color.set(cueCol);
            this._aoeFlashLight.position.set(px, py + 0.3, pz);
            this._aoeFlashLight.intensity = _cueFlashPeak;
        }
        var cueLightDur = Math.max(90, Math.round(240 / spd));
        var aStart = performance.now();
        var self = this;
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - aStart) / cueLightDur);
                if (self._aoeFlashLight) self._aoeFlashLight.intensity = _cueFlashPeak * (1 - p);
                return p >= 1;
            }
        });
        this._wake();
    };

    /* ── Controles de Camera (Zoom Amplo + Foco + Orbita/Pan) ── */
    Combat2Engine3D.prototype.zoomIn = function () {
        this._cam.desiredRadius = clampNum(this._cam.desiredRadius * 0.74, this._cam.minRadius, this._cam.maxRadius);
        this._wake();
    };

    Combat2Engine3D.prototype.zoomOut = function () {
        this._cam.desiredRadius = clampNum(this._cam.desiredRadius * 1.38, this._cam.minRadius, this._cam.maxRadius);
        this._wake();
    };

    Combat2Engine3D.prototype.fitOverview = function (animate) {
        var cols = (this._lastState && this._lastState.cols) || 14;
        var rows = (this._lastState && this._lastState.rows) || 12;
        var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        var found = 0;

        for (var uid in this._unitNodes) {
            var n = this._unitNodes[uid];
            if (!n || !n.group.visible) continue;
            found++;
            if (n.targetPos.x < minX) minX = n.targetPos.x;
            if (n.targetPos.x > maxX) maxX = n.targetPos.x;
            if (n.targetPos.z < minZ) minZ = n.targetPos.z;
            if (n.targetPos.z > maxZ) maxZ = n.targetPos.z;
        }

        var cx = 0;
        var cz = 0;
        var fitR = Math.max(cols, rows) * 1.45;
        if (found > 0) {
            cx = (minX + maxX) * 0.5;
            cz = (minZ + maxZ) * 0.5;
            var span = Math.max(maxX - minX + 6, maxZ - minZ + 6);
            fitR = clampNum(span * 1.25, 11.5, this._cam.maxRadius);
        }

        this._cam.desiredTarget.set(cx, 0.35, cz);
        this._cam.desiredRadius = fitR;
        this._cam.desiredPhi = 0.72;
        this._cam.desiredTheta = 0.04;
        if (animate === false) {
            this._cam.target.copy(this._cam.desiredTarget);
            this._cam.radius = this._cam.desiredRadius;
            this._cam.phi = this._cam.desiredPhi;
            this._cam.theta = this._cam.desiredTheta;
        }
        this._wake();
    };

    Combat2Engine3D.prototype.focusCoord = function (col, row, zoomRadius) {
        var meta = this._hexByCoord[cellKey(col, row)];
        if (!meta) return;
        this._cam.desiredTarget.set(meta.worldX, meta.topY + 0.4, meta.worldZ);
        if (typeof zoomRadius === 'number') {
            this._cam.desiredRadius = clampNum(zoomRadius, this._cam.minRadius, this._cam.maxRadius);
        }
        this._wake();
    };

    Combat2Engine3D.prototype.focusPlayer = function () {
        var pUid = this._lastState && this._lastState.playerUid;
        var node = pUid ? this._unitNodes[pUid] : null;
        if (node) {
            this._cam.desiredTarget.set(node.targetPos.x, node.targetPos.y + 0.4, node.targetPos.z);
            this._cam.desiredRadius = clampNum(11.5, this._cam.minRadius, this._cam.maxRadius);
        } else {
            this.fitOverview(true);
        }
        this._wake();
    };

    Combat2Engine3D.prototype._bindPointerEvents = function () {
        var self = this;
        var pointers = {};
        var dragMoved = false;
        var downPos = { x: 0, y: 0 };
        var lastPos = { x: 0, y: 0 };
        var lastPinchDist = 0;
        var midPool = { x: 0, y: 0 };
        var lastMid = null;
        var lastHoverTs = 0;

        function ndcFromClient(cx, cy) {
            var nowTs = performance.now();
            if (!self._canvasRect || (nowTs - self._canvasRectTs) > 140) {
                self._canvasRect = self._canvas.getBoundingClientRect();
                self._canvasRectTs = nowTs;
            }
            var rect = self._canvasRect;
            var rw = rect.width || 1;
            var rh = rect.height || 1;
            if (!self._pickNdc) self._pickNdc = new THREE.Vector2();
            self._pickNdc.set(((cx - rect.left) / rw) * 2 - 1, -((cy - rect.top) / rh) * 2 + 1);
            return self._pickNdc;
        }

        var evTarget = this._hostEl;
        evTarget.addEventListener('pointerdown', function (e) {
            pointers[e.pointerId] = { x: e.clientX, y: e.clientY, button: e.button, type: e.pointerType || 'mouse' };
            dragMoved = false;
            downPos.x = e.clientX;
            downPos.y = e.clientY;
            lastPos.x = e.clientX;
            lastPos.y = e.clientY;
            var keys = Object.keys(pointers);
            if (keys.length === 2) {
                var a = pointers[keys[0]];
                var b = pointers[keys[1]];
                lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
                midPool.x = (a.x + b.x) * 0.5;
                midPool.y = (a.y + b.y) * 0.5;
                lastMid = midPool;
            }
        });

        evTarget.addEventListener('pointermove', function (e) {
            if (pointers[e.pointerId]) {
                pointers[e.pointerId].x = e.clientX;
                pointers[e.pointerId].y = e.clientY;
                var keys = Object.keys(pointers);

                if (keys.length === 2) {
                    var p1 = pointers[keys[0]];
                    var p2 = pointers[keys[1]];
                    var curDist = Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1;
                    var deltaRatio = lastPinchDist / curDist;
                    self._cam.desiredRadius = clampNum(
                        self._cam.desiredRadius * deltaRatio,
                        self._cam.minRadius,
                        self._cam.maxRadius
                    );
                    lastPinchDist = curDist;

                    var midX = (p1.x + p2.x) * 0.5;
                    var midY = (p1.y + p2.y) * 0.5;
                    if (lastMid) {
                        var pmx = midX - lastMid.x;
                        var pmy = midY - lastMid.y;
                        var panSpd = self._cam.desiredRadius * 0.0020;
                        self._panRightVec.set(Math.cos(self._cam.theta), 0, -Math.sin(self._cam.theta));
                        self._panFwdVec.set(-Math.sin(self._cam.theta), 0, -Math.cos(self._cam.theta));
                        self._cam.desiredTarget.addScaledVector(self._panRightVec, -pmx * panSpd);
                        self._cam.desiredTarget.addScaledVector(self._panFwdVec, pmy * panSpd);
                        self._cam.desiredTarget.x = clampNum(self._cam.desiredTarget.x, -22, 22);
                        self._cam.desiredTarget.z = clampNum(self._cam.desiredTarget.z, -22, 22);
                        lastMid.x = midX;
                        lastMid.y = midY;
                    } else {
                        midPool.x = midX;
                        midPool.y = midY;
                        lastMid = midPool;
                    }
                    dragMoved = true;
                    self._wake();
                    return;
                }

                var dx = e.clientX - lastPos.x;
                var dy = e.clientY - lastPos.y;
                if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 7) {
                    dragMoved = true;
                    if (!pointers[e.pointerId].captured) {
                        pointers[e.pointerId].captured = true;
                        try { evTarget.setPointerCapture(e.pointerId); } catch {}
                    }
                }
                lastPos.x = e.clientX;
                lastPos.y = e.clientY;

                if (e.buttons === 2 || e.shiftKey || e.ctrlKey) {
                    var panK = self._cam.desiredRadius * 0.0020;
                    self._panRightVec.set(Math.cos(self._cam.theta), 0, -Math.sin(self._cam.theta));
                    self._panFwdVec.set(-Math.sin(self._cam.theta), 0, -Math.cos(self._cam.theta));
                    self._cam.desiredTarget.addScaledVector(self._panRightVec, -dx * panK);
                    self._cam.desiredTarget.addScaledVector(self._panFwdVec, dy * panK);
                    self._cam.desiredTarget.x = clampNum(self._cam.desiredTarget.x, -22, 22);
                    self._cam.desiredTarget.z = clampNum(self._cam.desiredTarget.z, -22, 22);
                } else {
                    self._cam.desiredTheta -= dx * 0.0075;
                    self._cam.desiredPhi = clampNum(self._cam.desiredPhi - dy * 0.006, 0.22, 1.34);
                }
                self._wake();
                return;
            }

            if (e.pointerType === 'mouse' && self._lastState) {
                var _hNow = performance.now();
                var _hGap = (self._perfTier() === 'full') ? 40 : 65;
                if (_hNow - lastHoverTs < _hGap) return;
                lastHoverTs = _hNow;
                var hoverHit = self._pickFromNdc(ndcFromClient(e.clientX, e.clientY));
                var nextHover = (hoverHit && hoverHit.col != null && hoverHit.row != null) ? { col: hoverHit.col, row: hoverHit.row } : null;
                var changed = (!self._hoveredHex && nextHover) || (self._hoveredHex && !nextHover) ||
                    (self._hoveredHex && nextHover && (self._hoveredHex.col !== nextHover.col || self._hoveredHex.row !== nextHover.row));
                if (changed) {
                    self._hoveredHex = nextHover;
                    self._syncTerrainState(self._lastState);
                    var _hcb = (self._callbacks && self._callbacks.onTileHover) || global.__simOnCombat3DTileHover;
                    if (typeof _hcb === 'function') {
                        try { _hcb(nextHover); } catch (_) {}
                    }
                    self._wake();
                }
            }
        });

        evTarget.addEventListener('pointerup', function (e) {
            var pInfo = pointers[e.pointerId];
            if (pInfo && pInfo.captured) {
                try { evTarget.releasePointerCapture(e.pointerId); } catch {}
            }
            delete pointers[e.pointerId];
            var remUp = Object.keys(pointers);
            if (remUp.length < 2) {
                lastMid = null;
                lastPinchDist = 0;
                if (remUp.length === 1) {
                    lastPos.x = pointers[remUp[0]].x;
                    lastPos.y = pointers[remUp[0]].y;
                }
            }
            if (!dragMoved && e.button !== 2) {
                if (e.target && e.target.closest && e.target.closest('.c2-3d-plate')) return;
                var hit = self._pickFromNdc(ndcFromClient(e.clientX, e.clientY));
                if (hit) {
                    var _uTapCb = (self._callbacks && self._callbacks.onUnitTap) || global.__simOnCombat3DUnitTap;
                    var _tTapCb = (self._callbacks && self._callbacks.onTileTap) || global.__simOnCombat3DTileTap;
                    if (hit.uid && typeof _uTapCb === 'function') {
                        _uTapCb(hit.uid, e.pointerType || 'mouse');
                    } else if (hit.col != null && hit.row != null && typeof _tTapCb === 'function') {
                        _tTapCb(hit.col, hit.row, e.pointerType || 'mouse');
                    }
                }
            }
        });

        evTarget.addEventListener('pointercancel', function (e) {
            var pInfoC = pointers[e.pointerId];
            if (pInfoC && pInfoC.captured) {
                try { evTarget.releasePointerCapture(e.pointerId); } catch {}
            }
            delete pointers[e.pointerId];
            var remCan = Object.keys(pointers);
            if (remCan.length < 2) {
                lastMid = null;
                lastPinchDist = 0;
                if (remCan.length === 1) {
                    lastPos.x = pointers[remCan[0]].x;
                    lastPos.y = pointers[remCan[0]].y;
                }
            }
        });

        evTarget.addEventListener('contextmenu', function (e) {
            e.preventDefault();
        });

        evTarget.addEventListener('wheel', function (e) {
            e.preventDefault();
            var zoomMult = e.deltaY > 0 ? 1.13 : 0.88;
            self._cam.desiredRadius = clampNum(
                self._cam.desiredRadius * zoomMult,
                self._cam.minRadius,
                self._cam.maxRadius
            );
            self._wake();
        }, { passive: false });
    };

    Combat2Engine3D.prototype._pickFromNdc = function (ndc) {
        if (!this._raycaster || !this._camera) return null;
        this._raycaster.setFromCamera(ndc, this._camera);

        var unitColliders = this._unitPickBuf || (this._unitPickBuf = []);
        unitColliders.length = 0;
        for (var uid in this._unitNodes) {
            var n = this._unitNodes[uid];
            if (n && n.hitMesh && n.group && n.group.visible && !n.hitMesh.userData.disabled) {
                unitColliders.push(n.hitMesh);
            }
        }
        var uHits = this._raycaster.intersectObjects(unitColliders, false);
        if (uHits.length > 0) {
            var hitUid = uHits[0].object.userData.unitId;
            return { uid: hitUid, col: null, row: null };
        }

        if (this._interactiveColliders && this._interactiveColliders.length > 0) {
            var iHits = this._raycaster.intersectObjects(this._interactiveColliders, false);
            if (iHits.length > 0) {
                var ud = iHits[0].object.userData;
                if (ud && ud.col != null && ud.row != null) {
                    return { uid: null, col: ud.col, row: ud.row, isInteractive: true };
                }
            }
        }

        if (this._hexTopMesh) {
            var hHits = this._raycaster.intersectObject(this._hexTopMesh, false);
            if (hHits.length > 0 && hHits[0].instanceId != null) {
                var meta = this._hexMeta[hHits[0].instanceId];
                if (meta) {
                    return { uid: null, col: meta.col, row: meta.row };
                }
            }
        }
        return null;
    };

    Combat2Engine3D.prototype.getUnitScreenRect = function (uid) {
        if (!this._initialized || !this._camera || !this._hostEl) return null;
        var node = this._unitNodes[uid];
        if (!node || !node.group.visible) return null;
        var rect = this._hostEl.getBoundingClientRect();
        if (!rect || rect.width < 10 || rect.height < 10) return null;
        var proj = this._projVec || (this._projVec = new THREE.Vector3());
        proj.set(node.group.position.x, node.group.position.y + 0.72 * node.scale, node.group.position.z);
        proj.project(this._camera);
        if (proj.z > 1 || proj.z < -1) return null;
        var cx = rect.left + (proj.x * 0.5 + 0.5) * rect.width;
        var cy = rect.top + (-proj.y * 0.5 + 0.5) * rect.height;
        var halfW = Math.max(18, Math.round(24 * node.scale));
        var halfH = Math.max(24, Math.round(32 * node.scale));
        return {
            left: cx - halfW,
            top: cy - halfH,
            width: halfW * 2,
            height: halfH * 2,
            right: cx + halfW,
            bottom: cy + halfH
        };
    };

    Combat2Engine3D.prototype._projectUnitPlates = function () {
        if (!this._hudEl || !this._camera || !this._hostEl) return;
        var w = this._hostEl.clientWidth || 384;
        var h = this._hostEl.clientHeight || 280;
        var proj = this._projVec || (this._projVec = new THREE.Vector3());

        var isFarCam = this._cam && this._cam.radius > 42;
        for (var uid in this._unitNodes) {
            var node = this._unitNodes[uid];
            var plate = this._unitPlates[uid];
            if (!plate) continue;
            if (!node.group.visible) {
                if (plate.style.display !== 'none') plate.style.display = 'none';
                continue;
            }
            if (isFarCam && !plate.classList.contains('c2-3d-plate--far')) {
                plate.classList.add('c2-3d-plate--far');
            } else if (!isFarCam && plate.classList.contains('c2-3d-plate--far')) {
                plate.classList.remove('c2-3d-plate--far');
            }
            proj.set(node.group.position.x, node.group.position.y + 1.66 * node.scale, node.group.position.z);
            proj.project(this._camera);

            if (proj.z > 1 || proj.z < -1) {
                if (plate.style.display !== 'none') plate.style.display = 'none';
                continue;
            }
            var sx = Math.round((proj.x * 0.5 + 0.5) * w) - 40;
            var sy = Math.round((-proj.y * 0.5 + 0.5) * h) - 34;
            if (sx < -95 || sx > w + 15 || sy < -60 || sy > h + 15) {
                if (plate.style.display !== 'none') plate.style.display = 'none';
                continue;
            }
            if (plate.style.display === 'none') plate.style.display = '';

            var prev = this._unitPlatePos[uid];
            if (!prev || Math.abs(prev.x - sx) >= 1 || Math.abs(prev.y - sy) >= 1 || prev.far !== isFarCam) {
                plate.style.transform = 'translate3d(' + sx + 'px,' + sy + 'px,0)';
                if (prev) {
                    prev.x = sx; prev.y = sy; prev.far = isFarCam;
                } else {
                    this._unitPlatePos[uid] = { x: sx, y: sy, far: isFarCam };
                }
            }
        }

        if (this._interactiveMeta && this._interactiveMeta.length > 0) {
            for (var ii = 0; ii < this._interactiveMeta.length; ii++) {
                var it = this._interactiveMeta[ii];
                var oPl = this._objPlates[it.key];
                if (!oPl) continue;
                if (it.destroyed || it.hidden) {
                    if (oPl.style.display !== 'none') oPl.style.display = 'none';
                    continue;
                }
                proj.set(it.worldX, it.topY + 1.48, it.worldZ);
                proj.project(this._camera);
                if (proj.z > 1 || proj.z < -1) {
                    if (oPl.style.display !== 'none') oPl.style.display = 'none';
                    continue;
                }
                var osx = Math.round((proj.x * 0.5 + 0.5) * w) - 44;
                var osy = Math.round((-proj.y * 0.5 + 0.5) * h) - 16;
                if (osx < -100 || osx > w + 15 || osy < -40 || osy > h + 15) {
                    if (oPl.style.display !== 'none') oPl.style.display = 'none';
                    continue;
                }
                if (oPl.style.display === 'none') oPl.style.display = '';
                var oPosCache = this._objPlatePos || (this._objPlatePos = {});
                var oPrev = oPosCache[it.key];
                if (!oPrev || Math.abs(oPrev.x - osx) >= 1 || Math.abs(oPrev.y - osy) >= 1) {
                    oPl.style.transform = 'translate3d(' + osx + 'px,' + osy + 'px,0)';
                    if (oPrev) {
                        oPrev.x = osx; oPrev.y = osy;
                    } else {
                        oPosCache[it.key] = { x: osx, y: osy };
                    }
                }
            }
        }
    };

    Combat2Engine3D.prototype._loop = function (now) {
        if (!this._active || !this._initialized || this._contextLost || (typeof document !== 'undefined' && document.hidden)) {
            this._rafId = 0;
            return;
        }
        if (typeof document !== 'undefined' && document.querySelector('.dice-overlay:not([data-3d-flight-hidden="1"])')) {
            this._rafId = 0;
            return;
        }

        var dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
        this._lastFrame = now;
        var tier = this._perfTier();
        var rawReduced = this._isRawReducedMotion();
        var noMotion = rawReduced && (tier === 'lite');

        // Suavizacao esferica da camera com snap ao convergir
        var dTheta = Math.abs(this._cam.desiredTheta - this._cam.theta);
        var dPhi = Math.abs(this._cam.desiredPhi - this._cam.phi);
        var dRad = Math.abs(this._cam.desiredRadius - this._cam.radius);
        var dTgt = this._cam.desiredTarget.distanceToSquared(this._cam.target);
        var camMoving = (dTheta > 0.0005 || dPhi > 0.0005 || dRad > 0.01 || dTgt > 0.0001);
        if (camMoving && !noMotion) {
            var k = 1 - Math.exp(-10 * dt);
            this._cam.theta += (this._cam.desiredTheta - this._cam.theta) * k;
            this._cam.phi += (this._cam.desiredPhi - this._cam.phi) * k;
            this._cam.radius += (this._cam.desiredRadius - this._cam.radius) * k;
            this._cam.target.lerp(this._cam.desiredTarget, k);
        } else {
            this._cam.theta = this._cam.desiredTheta;
            this._cam.phi = this._cam.desiredPhi;
            this._cam.radius = this._cam.desiredRadius;
            this._cam.target.copy(this._cam.desiredTarget);
            camMoving = false;
        }

        var sinP = Math.sin(this._cam.phi);
        var cx = this._cam.target.x + this._cam.radius * sinP * Math.sin(this._cam.theta);
        var cy = this._cam.target.y + this._cam.radius * Math.cos(this._cam.phi);
        var cz = this._cam.target.z + this._cam.radius * sinP * Math.cos(this._cam.theta);

        var shaking = !rawReduced && (now < this._shakeUntil);
        if (shaking) {
            cx += (Math.random() - 0.5) * this._shakeIntensity;
            cy += (Math.random() - 0.5) * this._shakeIntensity;
        }

        this._camera.position.set(cx, cy, cz);
        this._camera.lookAt(this._cam.target);

        // Neblina linear proporcional ao zoom garante nitidez em zoom-out panoramico
        if (this._scene.fog && typeof this._scene.fog.near === 'number') {
            this._scene.fog.near = Math.max(26, this._cam.radius * 1.55);
            this._scene.fog.far = Math.max(58, this._cam.radius * 3.15);
        }

        // Standees sempre orientam verticalmente para camera + voo suave
        var hasFlying = false;
        for (var uid in this._unitNodes) {
            var n = this._unitNodes[uid];
            if (!n.group.visible) continue;
            n.card.rotation.y = this._cam.theta;
            if (n.flyHeight > 0.08 && n.hitMesh && !n.hitMesh.userData.disabled && !noMotion) {
                hasFlying = true;
                var bob = Math.sin(now * 0.003 + n.targetPos.x) * 0.08;
                n.group.position.y = n.targetPos.y + bob;
            }
        }

        var hasWeather = !!(this._weatherPoints && this._weatherPoints.visible && !noMotion);
        var hasVisSurf = false;
        if (this._surfPool) {
            for (var si = 0; si < this._surfPool.length; si++) {
                if (this._surfPool[si].visible) { hasVisSurf = true; break; }
            }
        }
        var hasVisAura = false;
        for (var ai = 0; ai < this._auraPool.length; ai++) {
            if (this._auraPool[ai].visible) { hasVisAura = true; break; }
        }
        var hasVisBeacons = false;
        if (!noMotion && tier === 'full' && this._beaconInstMesh && this._interactiveMeta && this._interactiveMeta.length > 0) {
            for (var bi = 0; bi < this._interactiveMeta.length; bi++) {
                var bm = this._interactiveMeta[bi];
                if (!bm.destroyed && !bm.hidden) { hasVisBeacons = true; break; }
            }
        }

        // Em modo lite puramente ocioso com clima/superficies/auras ativos, reduz para 30 FPS
        var isActivePlay = camMoving || this._animations.length > 0 || this._activeSparks > 0 || shaking || hasFlying || this._dirty;
        if (tier === 'lite' && !isActivePlay && (hasWeather || hasVisSurf || hasVisAura) && (++this._frameTick % 2 === 1)) {
            this._rafId = requestAnimationFrame(this._boundLoop);
            return;
        }

        if (!noMotion && hasVisAura) {
            for (var ai2 = 0; ai2 < this._auraPool.length; ai2++) {
                var am = this._auraPool[ai2];
                if (am.visible && am.userData.rotateSpeed) {
                    am.rotation.y += am.userData.rotateSpeed * dt;
                }
            }
        }

        // Pulso sutil de materiais de superficie (O(tipos) ao inves de O(hex); estatico em lite)
        if (!noMotion && tier !== 'lite' && hasVisSurf) {
            var _sfPulse = Math.sin(now * 0.004) * 0.08;
            for (var sfk in this._surfaceTypeMats) {
                var baseOp = (SURFACE_COLORS[sfk] && SURFACE_COLORS[sfk].opacity) || 0.5;
                this._surfaceTypeMats[sfk].opacity = baseOp + _sfPulse;
            }
        }

        // Flutuacao discreta dos marcos interativos apenas em tier full (economiza bateria no mobile)
        var spinBeacons = !noMotion && tier === 'full' && hasVisBeacons;
        if (spinBeacons) {
            var bDum = this._ringDummy || (this._ringDummy = new THREE.Object3D());
            for (var bi2 = 0; bi2 < this._interactiveMeta.length; bi2++) {
                var itB = this._interactiveMeta[bi2];
                if (itB.destroyed || itB.hidden || itB.beaconIdx < 0) continue;
                bDum.position.set(itB.worldX, (itB.baseBeaconY || (itB.topY + 1.18)) + Math.sin(now * 0.003 + bi2) * 0.08, itB.worldZ);
                bDum.rotation.set(0, now * 0.0014 + bi2 * 0.7, 0);
                bDum.scale.set(1, 1, 1);
                bDum.updateMatrix();
                this._beaconInstMesh.setMatrixAt(itB.beaconIdx, bDum.matrix);
            }
            this._beaconInstMesh.instanceMatrix.needsUpdate = true;
        }

        // Particulas climaticas (pausadas em 'clear' ou reduced-motion)
        if (hasWeather) {
            var posAttr = this._weatherPoints.geometry.getAttribute('position');
            var wArr = posAttr.array;
            var mode = this._weatherPoints.userData.mode;
            var pCnt = this._weatherPoints.userData.count;
            for (var wi = 0; wi < pCnt; wi++) {
                var ix = wi * 3;
                if (mode === 'rain' || mode === 'storm') {
                    wArr[ix + 1] -= dt * 11.5;
                    wArr[ix] -= dt * (mode === 'storm' ? 3.8 : 1.2);
                    if (wArr[ix + 1] < 0) wArr[ix + 1] = 14;
                } else if (mode === 'snow') {
                    wArr[ix + 1] -= dt * 1.9;
                    wArr[ix] += Math.sin(now * 0.001 + wi) * dt * 0.6;
                    if (wArr[ix + 1] < 0) wArr[ix + 1] = 14;
                } else if (mode === 'embers') {
                    wArr[ix + 1] += dt * 1.4;
                    wArr[ix] += Math.cos(now * 0.002 + wi) * dt * 0.5;
                    if (wArr[ix + 1] > 14) wArr[ix + 1] = 0.2;
                } else if (mode === 'fog') {
                    wArr[ix] += dt * 0.45;
                    wArr[ix + 2] += Math.sin(now * 0.0005 + wi) * dt * 0.2;
                    if (wArr[ix] > 27) wArr[ix] = -27;
                } else if (mode === 'sand') {
                    wArr[ix] += dt * 3.4;
                    wArr[ix + 1] += Math.sin(now * 0.002 + wi) * dt * 0.4;
                    if (wArr[ix] > 27) wArr[ix] = -27;
                } else {
                    wArr[ix + 1] += Math.sin(now * 0.0015 + wi) * dt * 0.35;
                    wArr[ix] += Math.cos(now * 0.0012 + wi * 0.5) * dt * 0.25;
                }
            }
            posAttr.needsUpdate = true;
        }

        // Animacoes ativas
        for (var ani = this._animations.length - 1; ani >= 0; ani--) {
            if (this._animations[ani].update(now)) {
                this._animations.splice(ani, 1);
            }
        }

        // Pool unico de faiscas de impacto com fisica dependente de dt
        if (this._sparkPool && this._activeSparks > 0) {
            var spAttr = this._sparkPool.geometry.getAttribute('position');
            var sArr = spAttr.array;
            var _spTarget = this._activeSparks;
            var _spSeen = 0;
            for (var spi = 0; spi < this._sparkMax; spi++) {
                var sp = this._sparkData[spi];
                if (!sp.active) continue;
                _spSeen++;
                sp.age += dt;
                if (sp.age >= sp.life) {
                    sp.active = false;
                    sArr[spi * 3 + 1] = -999;
                    this._activeSparks--;
                } else {
                    var six = spi * 3;
                    sArr[six] += sp.vx * dt;
                    sArr[six + 1] += sp.vy * dt;
                    sArr[six + 2] += sp.vz * dt;
                    sp.vy -= 8.8 * dt;
                    var _gY = sp.groundY != null ? sp.groundY : 0.05;
                    if (sArr[six + 1] < _gY && sp.vy < 0) {
                        sArr[six + 1] = _gY;
                        sp.vy = Math.abs(sp.vy) * 0.36;
                        sp.vx *= 0.62;
                        sp.vz *= 0.62;
                    }
                }
                if (_spSeen >= _spTarget) break;
            }
            spAttr.needsUpdate = true;
            if (this._activeSparks <= 0) {
                this._activeSparks = 0;
                this._sparkPool.visible = false;
            }
        }

        if (this._shadowDirty && this._renderer && this._renderer.shadowMap.enabled && !this._renderer.shadowMap.autoUpdate) {
            this._renderer.shadowMap.needsUpdate = true;
            this._shadowDirty = false;
        }

        // Decaimento suave do flash dinamico de impacto sem ligar/desligar abruptamente
        var flashActive = false;
        if (this._aoeFlashLight && this._aoeFlashLight.intensity > 0.02) {
            this._aoeFlashLight.intensity *= Math.pow(0.06, dt);
            if (this._aoeFlashLight.intensity <= 0.02) this._aoeFlashLight.intensity = 0;
            else flashActive = true;
        }

        this._renderer.render(this._scene, this._camera);
        if (camMoving || this._animations.length > 0 || hasFlying || this._platesDirty || this._dirty) {
            this._projectUnitPlates();
            this._platesDirty = false;
        }

        var hasAmbience = !noMotion && (tier === 'full' ? (hasVisSurf || hasVisAura || spinBeacons) : (tier === 'medium' && (hasVisSurf || hasVisAura)));
        var hasDynamic = camMoving || this._animations.length > 0 || this._activeSparks > 0 || shaking || hasFlying || hasWeather || hasAmbience || flashActive || this._dirty;
        this._dirty = false;
        if (hasDynamic) {
            this._idleWaitFrames = 0;
            this._rafId = requestAnimationFrame(this._boundLoop);
        } else if (this._idleWaitFrames < 2) {
            this._idleWaitFrames++;
            this._rafId = requestAnimationFrame(this._boundLoop);
        } else {
            this._rafId = 0;
        }
    };

    global.Combat2Scene3D = new Combat2Engine3D();
})(typeof window !== 'undefined' ? window : globalThis);
