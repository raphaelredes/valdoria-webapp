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
        }
    };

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
            '.c2-3d-plate{position:absolute;left:0;top:0;width:60px;min-height:24px;padding:2px 4px 3px;border-radius:6px;background:linear-gradient(180deg,rgba(20,16,12,.90),rgba(11,9,7,.95));border:1px solid rgba(196,149,58,.62);box-shadow:0 2px 8px rgba(0,0,0,.78);pointer-events:auto;cursor:pointer;box-sizing:border-box;transform-origin:center center;will-change:transform;transition:border-color .15s,box-shadow .15s,opacity .18s;touch-action:none;}',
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
            '.c2-3d-plate-top{display:flex;align-items:center;justify-content:space-between;gap:2px;font-family:Cinzel,serif;font-size:7.5px;font-weight:700;color:#f3e6c8;line-height:1.1;white-space:nowrap;overflow:hidden;}',
            '.c2-3d-plate-name{overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;text-align:left;}',
            '.c2-3d-plate-ac{flex:0 0 auto;background:rgba(30,41,59,.92);border:1px solid rgba(148,163,184,.55);color:#e2e8f0;border-radius:3px;padding:0 2px;font-size:6.8px;line-height:1.2;}',
            '.c2-3d-plate-bar{position:relative;width:100%;height:8px;margin-top:2px;background:rgba(0,0,0,.82);border-radius:3px;overflow:hidden;border:1px solid rgba(255,255,255,.14);}',
            '.c2-3d-plate-fill{height:100%;border-radius:2px;transition:width .24s ease;}',
            '.c2-3d-plate-fill.fill-hp-high{background:linear-gradient(90deg,#16a34a,#22c55e);}',
            '.c2-3d-plate-fill.fill-hp-mid{background:linear-gradient(90deg,#ca8a04,#eab308);}',
            '.c2-3d-plate-fill.fill-hp-low{background:linear-gradient(90deg,#b91c1c,#ef4444);}',
            '.c2-3d-plate-hp-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:6.8px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000,0 0 2px #000;line-height:1;}',
            '.c2-3d-plate-tag{margin-top:1px;font-size:6.5px;color:#fbbf24;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;line-height:1.1;}',
            '.c2-3d-plate-dist{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.92);border:1px solid rgba(251,191,36,.75);color:#fde68a;border-radius:4px;padding:0 4px;font-size:7.5px;font-weight:700;white-space:nowrap;pointer-events:none;}',
            '.c2-3d-plate-dist--out{border-color:rgba(248,113,113,.75);color:#fca5a5;}'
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

    function drawStandeeCardCanvas(canvas, unit, utype, loadedImg) {
        var w = 256;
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

        // Arch shield silhouette path
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(22, 242);
        ctx.lineTo(22, 108);
        ctx.arc(128, 108, 106, Math.PI, 0, false);
        ctx.lineTo(234, 242);
        ctx.closePath();
        ctx.clip();

        var bgGrad = ctx.createRadialGradient(128, 104, 18, 128, 128, 136);
        bgGrad.addColorStop(0, pal.bg1);
        bgGrad.addColorStop(1, pal.bg2);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        if (loadedImg && loadedImg.width > 0 && loadedImg.height > 0) {
            var scale = Math.max(216 / loadedImg.width, 232 / loadedImg.height);
            var dw = loadedImg.width * scale;
            var dh = loadedImg.height * scale;
            ctx.drawImage(loadedImg, 128 - dw / 2, 128 - dh / 2, dw, dh);
            // Rich atmospheric vignette so illustration merges smoothly with base
            var imgFade = ctx.createLinearGradient(0, 175, 0, 248);
            imgFade.addColorStop(0, 'rgba(12, 9, 7, 0)');
            imgFade.addColorStop(1, 'rgba(12, 9, 7, 0.85)');
            ctx.fillStyle = imgFade;
            ctx.fillRect(0, 175, w, 75);
        } else {
            // Illustrated geometric crest & silhouette token fallback (CORS-safe on file://)
            ctx.fillStyle = pal.glow;
            ctx.beginPath();
            ctx.arc(128, 92, 54, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.beginPath();
            ctx.ellipse(128, 224, 72, 92, 0, Math.PI, 0, false);
            ctx.fill();

            ctx.font = 'bold 88px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            var glyph = pickFallbackEmblemGlyph(unit);
            ctx.fillText(glyph, 130, 118);
            ctx.fillStyle = pal.rim;
            ctx.fillText(glyph, 128, 115);
        }
        ctx.restore();

        // Ornate medieval bevel border along arch silhouette
        ctx.beginPath();
        ctx.moveTo(22, 242);
        ctx.lineTo(22, 108);
        ctx.arc(128, 108, 106, Math.PI, 0, false);
        ctx.lineTo(234, 242);
        ctx.lineWidth = (unit && unit.isBoss) ? 10 : 8;
        ctx.strokeStyle = pal.rim;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(28, 238);
        ctx.lineTo(28, 108);
        ctx.arc(128, 108, 100, Math.PI, 0, false);
        ctx.lineTo(228, 238);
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
        this._unitTexCache = {};
        this._sharedGeos = {};
        this._sharedMats = {};
        this._weatherSpriteTex = null;
        this._propInstances = [];
        this._zeroMatrix = null;

        this._hexTopMesh = null;
        this._hexSkirtMesh = null;
        this._hexRingMesh = null;
        this._hexMeta = [];
        this._hexByCoord = {};

        this._unitNodes = {};
        this._unitPlates = {};
        this._unitPlatePos = {};
        this._sparkPool = null;
        this._sparkData = [];
        this._sparkMax = 48;
        this._activeSparks = 0;
        this._animations = [];

        this._lastTerrainSig = '';
        this._lastState = null;
        this._lastCombatKey = '';
        this._hoveredHex = null;
        this._resizeObserver = null;
        this._roTarget = null;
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
        if ((isTouch && (cores <= 4 || mem <= 3)) || cores <= 2) return 'lite';
        return isTouch ? 'medium' : 'full';
    };

    Combat2Engine3D.prototype._isReducedMotion = function () {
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
            var dprCap = tier === 'lite' ? 1.0 : (tier === 'medium' ? 1.3 : 1.65);
            var shadowsEnabled = (tier === 'full');

            this._renderer = new THREE.WebGLRenderer({
                canvas: this._canvas,
                antialias: tier === 'full',
                alpha: false,
                powerPreference: 'high-performance'
            });
            this._renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, dprCap));
            this._renderer.outputColorSpace = THREE.SRGBColorSpace;
            this._renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this._renderer.toneMappingExposure = 1.24;
            this._renderer.shadowMap.enabled = shadowsEnabled;
            if (shadowsEnabled) {
                this._renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
                this._keyLight.shadow.mapSize.width = 512;
                this._keyLight.shadow.mapSize.height = 512;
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

            this._initialized = true;
            return true;
        } catch {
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
            projectileBolt: new THREE.SphereGeometry(0.11, 8, 6),
            aoeWaveRing: (function () {
                var g = new THREE.RingGeometry(0.75, 0.98, 28);
                g.rotateX(-Math.PI / 2);
                return g;
            })()
        };
        this._sharedGeos.haloRing.rotateX(-Math.PI / 2);
        this._sharedGeos.shadowDisc.rotateX(-Math.PI / 2);
        this._zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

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
        var count = tier === 'lite' ? 75 : 145;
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
            this._sparkData.push({ active: false, vx: 0, vy: 0, vz: 0, age: 0, life: 0.35, r: 1, g: 0.8, b: 0.3 });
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
        });
        this._canvas.addEventListener('webglcontextrestored', function () {
            self._contextLost = false;
            self._lastTerrainSig = '';
            if (self._lastState) {
                self.syncState(self._lastState);
            }
        });
    };

    Combat2Engine3D.prototype._onVisibilityChange = function () {
        if (typeof document !== 'undefined' && !document.hidden && this._active) {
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
        this._observeResize(viewportEl);
        this.resize();
        this.syncState(payload);
        this._wake();
        return true;
    };

    Combat2Engine3D.prototype.unmount = function () {
        this._active = false;
        if (this._hostEl && this._hostEl.parentNode) {
            this._hostEl.parentNode.removeChild(this._hostEl);
        }
        if (this._rafId) {
            cancelAnimationFrame(this._rafId);
            this._rafId = 0;
        }
        if (this._resizeObserver) {
            try { this._resizeObserver.disconnect(); } catch {}
            this._roTarget = null;
        }
    };

    Combat2Engine3D.prototype._observeResize = function (viewportEl) {
        if (typeof ResizeObserver === 'undefined') return;
        if (!this._resizeObserver) {
            var self = this;
            this._resizeObserver = new ResizeObserver(function () {
                self.resize();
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
        if (w < 16 || h < 16) return;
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
            if (child.userData && child.userData.ownGeo && child.geometry) {
                child.geometry.dispose();
            }
            if (child.userData && child.userData.ownMat && child.material) {
                child.material.dispose();
            }
            if (typeof child.dispose === 'function') {
                child.dispose();
            }
            if (child.children && child.children.length > 0) {
                this._disposeGroup(child);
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
        var biomeKey = payload.biome || 'forest';
        var cfg = BIOME_CONFIGS[biomeKey] || BIOME_CONFIGS.forest;

        this._disposeGroup(this._terrainGroup);
        this._disposeGroup(this._propsGroup);

        // Atualiza atmosfera e iluminacao do bioma
        this._scene.background.set(cfg.bg);
        this._scene.fog.color.set(cfg.fogColor);
        this._hemiLight.color.set(cfg.hemiSky);
        this._hemiLight.groundColor.set(cfg.hemiGround);
        this._keyLight.color.set(cfg.keyColor);
        this._keyLight.intensity = cfg.keyInt + 0.18;
        this._rimLight.color.set(cfg.rimColor);
        this._rimLight.intensity = cfg.rimInt + 0.12;
        this._accentLight1.color.set(cfg.accentColor);
        this._accentLight2.color.set(cfg.accentColor);
        this._accentLight1.intensity = 0;
        this._accentLight2.intensity = 0;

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
            map: tex
        });
        var skirtMat = new THREE.MeshLambertMaterial({
            color: '#ffffff'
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

        this._terrainGroup.add(this._hexSkirtMesh, this._hexTopMesh, this._hexRingMesh);

        // Posiciona ate 2 luzes de destaque pré-alocadas (monolitos/vulcao/masmorra)
        if (accentSpots.length > 0) {
            this._accentLight1.position.copy(accentSpots[0]);
            this._accentLight1.intensity = 2.6;
        }
        if (accentSpots.length > 1) {
            this._accentLight2.position.copy(accentSpots[accentSpots.length - 1]);
            this._accentLight2.intensity = 2.2;
        } else if (biomeKey === 'volcanic') {
            this._accentLight1.position.set(0, 1.5, 0);
            this._accentLight1.intensity = 2.8;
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
        var isBroken = obs.hp != null && obs.hp <= 0;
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

    Combat2Engine3D.prototype._syncTerrainState = function (payload) {
        if (!this._hexTopMesh || !this._hexRingMesh) return;
        var visionMap = payload.partyVisionMap || {};
        var reachMap = payload.reachableMap || {};
        var inReachMap = payload.inReachMap || {};
        var previewHex = payload.previewMoveHex || null;
        var showTac = !!payload.showTacticalLayer;
        var selecting = !!payload.selectingTarget;

        var ringDummy = new THREE.Object3D();
        var tileColor = new THREE.Color();
        var ringColor = new THREE.Color();

        for (var i = 0; i < this._hexMeta.length; i++) {
            var meta = this._hexMeta[i];
            var vis = visionMap[meta.key];
            var isRevealed = !!(vis && vis.visible);
            var isDim = !!(vis && vis.dim);
            var isFogged = !isRevealed && !isDim;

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

            var isHovered = this._hoveredHex && this._hoveredHex.col === meta.col && this._hoveredHex.row === meta.row;
            var isPreviewDest = previewHex && previewHex.col === meta.col && previewHex.row === meta.row;
            var isReach = !isFogged && !selecting && reachMap[meta.key] != null;
            var isTargetReach = !isFogged && selecting && inReachMap[meta.key] != null;

            var showRing = false;
            var ringScale = 0.96;
            if (isPreviewDest || isHovered) {
                ringColor.set('#ffd54f');
                showRing = true;
                ringScale = 0.99;
            } else if (isReach) {
                ringColor.set(meta.dt ? '#f59e0b' : '#34d399');
                showRing = true;
            } else if (isTargetReach) {
                ringColor.set('#f87171');
                showRing = true;
            } else if (!isFogged && vis && vis.isEdge) {
                ringColor.set('#b4893c');
                showRing = true;
                ringScale = 0.92;
            } else if (showTac && !isFogged) {
                ringColor.set('#947338');
                showRing = true;
                ringScale = 0.90;
            }

            if (showRing) {
                ringDummy.position.set(meta.worldX, meta.topY + 0.016, meta.worldZ);
                ringDummy.scale.set(ringScale, 1, ringScale);
            } else {
                ringDummy.position.set(0, -100, 0);
                ringDummy.scale.set(0.001, 0.001, 0.001);
            }
            ringDummy.updateMatrix();
            this._hexRingMesh.setMatrixAt(i, ringDummy.matrix);
            this._hexRingMesh.setColorAt(i, ringColor);
        }

        if (this._hexTopMesh.instanceColor) this._hexTopMesh.instanceColor.needsUpdate = true;
        this._hexRingMesh.instanceMatrix.needsUpdate = true;
        if (this._hexRingMesh.instanceColor) this._hexRingMesh.instanceColor.needsUpdate = true;

        // Oculta props em nevoa total sem rebuild de malha
        if (this._propInstances && this._propInstances.length > 0) {
            var dirtyPropMeshes = {};
            for (var pi = 0; pi < this._propInstances.length; pi++) {
                var entry = this._propInstances[pi];
                var pv = entry.hexKey ? visionMap[entry.hexKey] : null;
                var shouldHide = !(pv && (pv.visible || pv.dim));
                if (shouldHide !== entry.hidden) {
                    entry.hidden = shouldHide;
                    entry.mesh.setMatrixAt(entry.idx, shouldHide ? this._zeroMatrix : entry.matrix);
                    dirtyPropMeshes[entry.mesh.uuid] = entry.mesh;
                }
            }
            for (var mk in dirtyPropMeshes) {
                dirtyPropMeshes[mk].instanceMatrix.needsUpdate = true;
            }
        }
    };

    Combat2Engine3D.prototype._syncSurfacesAndAuras = function (payload) {
        this._disposeGroup(this._surfaceGroup);
        this._disposeGroup(this._auraGroup);
        var visionMap = payload.partyVisionMap || {};
        var surfaces = (payload.surfaces && Array.isArray(payload.surfaces)) ? payload.surfaces : [];

        for (var i = 0; i < surfaces.length; i++) {
            var sf = surfaces[i];
            if (!sf || sf.col == null || sf.row == null) continue;
            var sk = cellKey(sf.col, sf.row);
            var vis = visionMap[sk];
            if (!vis || (!vis.visible && !vis.dim)) continue;
            var meta = this._hexByCoord[sk];
            if (!meta) continue;
            var stype = String(sf.type || sf.surface_type || 'fire').toLowerCase();
            var scol = SURFACE_COLORS[stype] || SURFACE_COLORS.fire;
            var sMat = new THREE.MeshStandardMaterial({
                color: scol.hex,
                emissive: scol.emissive,
                emissiveIntensity: 0.9,
                transparent: true,
                opacity: scol.opacity,
                roughness: 0.25,
                depthWrite: false
            });
            var sMesh = new THREE.Mesh(this._sharedGeos.surfacePlate, sMat);
            sMesh.position.set(meta.worldX, meta.topY + 0.025, meta.worldZ);
            sMesh.userData = { ownMat: true, pulseBase: scol.opacity, phase: i * 0.9 };
            this._surfaceGroup.add(sMesh);
        }

        var units = payload.units || [];
        for (var ui = 0; ui < units.length; ui++) {
            var u = units[ui];
            if (!u || !u.alive || u.hp <= 0 || !u.auraRadius || !u.pos) continue;
            var uk = cellKey(u.pos.col, u.pos.row);
            var uMeta = this._hexByCoord[uk];
            if (!uMeta) continue;
            var rWorld = Math.max(1.2, u.auraRadius * COL_STEP * 0.85);
            var aRingGeo = new THREE.RingGeometry(rWorld - 0.10, rWorld, 36);
            aRingGeo.rotateX(-Math.PI / 2);
            var aColor = u.auraColor || '#fbbf24';
            var aMat = new THREE.MeshBasicMaterial({
                color: aColor,
                transparent: true,
                opacity: 0.62,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            var aMesh = new THREE.Mesh(aRingGeo, aMat);
            aMesh.position.set(uMeta.worldX, uMeta.topY + 0.04, uMeta.worldZ);
            aMesh.userData = { ownGeo: true, ownMat: true, rotateSpeed: 0.45 };
            this._auraGroup.add(aMesh);
        }
    };

    Combat2Engine3D.prototype._syncTacticalTethers = function (payload) {
        this._disposeGroup(this._tetherGroup);
        var concTethers = payload.concTethers || [];
        for (var ci = 0; ci < concTethers.length; ci++) {
            var ct = concTethers[ci];
            var mA = this._hexByCoord[cellKey(ct.fromCol, ct.fromRow)];
            var mB = this._hexByCoord[cellKey(ct.toCol, ct.toRow)];
            if (!mA || !mB) continue;
            var pA = new THREE.Vector3(mA.worldX, mA.topY + 0.85, mA.worldZ);
            var pB = new THREE.Vector3(mB.worldX, mB.topY + 0.85, mB.worldZ);
            var pMid = pA.clone().lerp(pB, 0.5);
            pMid.y += 0.7;
            var cGeo = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(pA, pMid, pB).getPoints(16));
            var cMat = new THREE.LineBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.78 });
            var cLine = new THREE.Line(cGeo, cMat);
            cLine.userData = { ownGeo: true, ownMat: true };
            this._tetherGroup.add(cLine);
        }
        if (payload.showTacticalLayer && Array.isArray(payload.threatVectors)) {
            for (var ti = 0; ti < payload.threatVectors.length; ti++) {
                var tv = payload.threatVectors[ti];
                var tA = this._hexByCoord[cellKey(tv.fromCol, tv.fromRow)];
                var tB = this._hexByCoord[cellKey(tv.toCol, tv.toRow)];
                if (!tA || !tB) continue;
                var tpA = new THREE.Vector3(tA.worldX, tA.topY + 0.45, tA.worldZ);
                var tpB = new THREE.Vector3(tB.worldX, tB.topY + 0.45, tB.worldZ);
                var tMid = tpA.clone().lerp(tpB, 0.5);
                tMid.y += 0.55;
                var tGeo = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(tpA, tMid, tpB).getPoints(14));
                var tMat = new THREE.LineBasicMaterial({ color: tv.isBoss ? '#fbbf24' : '#ef4444', transparent: true, opacity: 0.65 });
                var tLine = new THREE.Line(tGeo, tMat);
                tLine.userData = { ownGeo: true, ownMat: true };
                this._tetherGroup.add(tLine);
            }
        }
    };

    Combat2Engine3D.prototype._getUnitStandeeTexture = function (unit, utype, portraitUrl, portraitFallbackUrl) {
        var cacheKey = (portraitUrl || 'fallback') + '|' + (portraitFallbackUrl || '') + '|' + utype + '|' + (unit.isBoss ? 'B' : 'N') + '|' + (unit.cls || unit.n || '');
        if (this._unitTexCache[cacheKey]) {
            return this._unitTexCache[cacheKey];
        }
        var c = document.createElement('canvas');
        drawStandeeCardCanvas(c, unit, utype, null);
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this._unitTexCache[cacheKey] = tex;

        if (portraitUrl && isSameOriginUrl(portraitUrl) && typeof global.Image !== 'undefined') {
            var triedFallback = false;
            var img = new global.Image();
            img.onload = function () {
                try {
                    drawStandeeCardCanvas(c, unit, utype, img);
                    tex.needsUpdate = true;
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
        var standingHexOcc = {};
        for (var si0 = 0; si0 < units.length; si0++) {
            var su = units[si0];
            if (!su || !su.uid) continue;
            var suCorpse = !!(su.isDead || (su.utype === 'enemy' && (!su.alive || su.hp <= 0) && !su.dying && !su.stable));
            if ((su.isSummon && suCorpse) || (su.disintegrated && suCorpse)) continue;
            if (!suCorpse) {
                standingHexOcc[cellKey(su.col, su.row)] = true;
            }
        }

        for (var i = 0; i < units.length; i++) {
            var u = units[i];
            if (!u || !u.uid) continue;
            var isCorpse = !!(u.isDead || (u.utype === 'enemy' && (!u.alive || u.hp <= 0) && !u.dying && !u.stable));
            if ((u.isSummon && isCorpse) || (u.disintegrated && isCorpse)) continue;
            seenIds[u.uid] = true;

            var posKey = cellKey(u.col, u.row);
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
                var grp = new THREE.Group();
                var sc = u.isBoss ? 1.32 : (u.isLarge ? 1.24 : 1.0);
                var baseColor = u.utype === 'player' ? '#d4af37' : (u.utype === 'ally' ? '#22c55e' : (u.isBoss ? '#f59e0b' : '#dc2626'));
                if (u.isSummon) baseColor = '#38bdf8';

                var pedMat = new THREE.MeshStandardMaterial({
                    color: baseColor,
                    metalness: 0.45,
                    roughness: 0.35
                });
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
                    transparent: false,
                    alphaTest: 0.12,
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

            // Fog state + dead/prone/hidden visual state
            var uVis = visionMap[posKey];
            var shrouded = (u.utype === 'enemy') && (!uVis || (!uVis.visible && !uVis.dim));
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
                if (!node.card.material.transparent) {
                    node.card.material.transparent = true;
                    node.card.material.needsUpdate = true;
                }
                node.hitMesh.userData.disabled = true;
            } else if (!u.alive || u.hp <= 0) {
                node.ped.visible = true;
                node.card.scale.set(node.scale, node.scale, node.scale);
                node.card.position.y = 0.48 * node.scale;
                node.card.rotation.x = -Math.PI * 0.40;
                node.card.material.opacity = 0.72;
                if (!node.card.material.transparent) {
                    node.card.material.transparent = true;
                    node.card.material.needsUpdate = true;
                }
                node.hitMesh.userData.disabled = false;
            } else if (u.prone) {
                node.ped.visible = true;
                node.card.scale.set(node.scale, node.scale, node.scale);
                node.card.position.y = 0.65 * node.scale;
                node.card.rotation.x = -Math.PI * 0.36;
                var pOp = u.hidden ? 0.65 : 1.0;
                var wantPTrans = pOp < 0.99;
                node.card.material.opacity = pOp;
                if (node.card.material.transparent !== wantPTrans) {
                    node.card.material.transparent = wantPTrans;
                    node.card.material.needsUpdate = true;
                }
                node.hitMesh.userData.disabled = false;
            } else {
                node.ped.visible = true;
                node.card.scale.set(node.scale, node.scale, node.scale);
                node.card.position.y = 0.88 * node.scale;
                node.card.rotation.x = 0;
                var sOp = u.hidden ? 0.62 : 1.0;
                var wantSTrans = sOp < 0.99;
                node.card.material.opacity = sOp;
                if (node.card.material.transparent !== wantSTrans) {
                    node.card.material.transparent = wantSTrans;
                    node.card.material.needsUpdate = true;
                }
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
                var oldNode = this._unitNodes[oldUid];
                this._unitsGroup.remove(oldNode.group);
                this._unitsGroup.remove(oldNode.groundHolder);
                if (oldNode.ped.material) oldNode.ped.material.dispose();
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
            distBadgeHtml = '<div class="c2-3d-plate-dist' + (u.distOutOfReach ? ' c2-3d-plate-dist--out' : '') + '">' + u.distBadgeText + '</div>';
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
            if (typeof global.__simOnCombat3DUnitTap === 'function') {
                global.__simOnCombat3DUnitTap(uid, ev.pointerType || 'mouse');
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

        var terrainSig = [
            payload.cols || 14,
            payload.rows || 12,
            payload.biome || 'forest',
            payload.terrainSig || ''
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
            this._weatherPoints.visible = wActive;
            this._weatherPoints.userData.mode = wActive ? rawW : 'clear';
            if (wActive) {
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
        this._disposeGroup(this._pathGroup);
        this._wake();
        if (!path || path.length < 2) return;

        var aooSet = {};
        if (Array.isArray(aooCoords)) {
            for (var ai = 0; ai < aooCoords.length; ai++) {
                aooSet[cellKey(aooCoords[ai].col, aooCoords[ai].row)] = true;
            }
        }

        for (var i = 0; i < path.length - 1; i++) {
            var a = this._hexByCoord[cellKey(path[i].col, path[i].row)];
            var b = this._hexByCoord[cellKey(path[i + 1].col, path[i + 1].row)];
            if (!a || !b) continue;
            var isHaz = !!aooSet[a.key];
            var colHex = isHaz ? '#ef4444' : '#fbbf24';
            var pA = new THREE.Vector3(a.worldX, a.topY + 0.16, a.worldZ);
            var pB = new THREE.Vector3(b.worldX, b.topY + 0.16, b.worldZ);
            var lineGeo = new THREE.BufferGeometry().setFromPoints([pA, pB]);
            var lineMat = new THREE.LineBasicMaterial({ color: colHex });
            var line = new THREE.Line(lineGeo, lineMat);
            line.userData = { ownGeo: true, ownMat: true };
            this._pathGroup.add(line);

            var pipGeo = new THREE.SphereGeometry(isHaz ? 0.14 : 0.10, 8, 8);
            var pipMat = new THREE.MeshBasicMaterial({ color: colHex });
            var pip = new THREE.Mesh(pipGeo, pipMat);
            pip.position.copy(pB);
            pip.userData = { ownGeo: true, ownMat: true };
            this._pathGroup.add(pip);
        }

        var destMeta = this._hexByCoord[cellKey(path[path.length - 1].col, path[path.length - 1].row)];
        if (destMeta) {
            var dGeo = new THREE.RingGeometry(0.55, 0.72, 24);
            dGeo.rotateX(-Math.PI / 2);
            var dMat = new THREE.MeshBasicMaterial({
                color: Object.keys(aooSet).length > 0 ? '#ef4444' : '#ffd54f',
                transparent: true,
                opacity: 0.9,
                depthWrite: false
            });
            var dMesh = new THREE.Mesh(dGeo, dMat);
            dMesh.position.set(destMeta.worldX, destMeta.topY + 0.05, destMeta.worldZ);
            dMesh.userData = { ownGeo: true, ownMat: true };
            this._pathGroup.add(dMesh);
        }
    };

    Combat2Engine3D.prototype.setAimPreview = function (aimCfg) {
        if (!this._initialized) return;
        this._disposeGroup(this._aimGroup);
        this._wake();
        if (!aimCfg || !aimCfg.from || !aimCfg.to) return;

        var mFrom = this._hexByCoord[cellKey(aimCfg.from.col, aimCfg.from.row)];
        var mTo = this._hexByCoord[cellKey(aimCfg.to.col, aimCfg.to.row)];
        if (!mFrom || !mTo) return;

        var startP = new THREE.Vector3(mFrom.worldX, mFrom.topY + 0.9, mFrom.worldZ);
        var endP = new THREE.Vector3(mTo.worldX, mTo.topY + 0.75, mTo.worldZ);
        var midP = startP.clone().lerp(endP, 0.5);
        midP.y += Math.min(2.6, Math.max(0.45, startP.distanceTo(endP) * 0.22));

        var curve = new THREE.QuadraticBezierCurve3(startP, midP, endP);
        var pts = curve.getPoints(22);
        var colorHex = aimCfg.blocked ? '#ef4444' : (aimCfg.advantage ? '#ffd54f' : (aimCfg.disadvantage ? '#f59e0b' : '#4ade80'));

        var geo = new THREE.BufferGeometry().setFromPoints(pts);
        var mat = new THREE.LineBasicMaterial({ color: colorHex });
        var line = new THREE.Line(geo, mat);
        line.userData = { ownGeo: true, ownMat: true };
        this._aimGroup.add(line);

        if (aimCfg.blocker) {
            var mBlk = this._hexByCoord[cellKey(aimCfg.blocker.col, aimCfg.blocker.row)];
            if (mBlk) {
                var blkGeo = new THREE.RingGeometry(0.68, 0.85, 6);
                blkGeo.rotateX(-Math.PI / 2);
                var blkMat = new THREE.MeshBasicMaterial({ color: aimCfg.blocked ? '#ef4444' : '#60a5fa', transparent: true, opacity: 0.9, depthWrite: false });
                var blkRing = new THREE.Mesh(blkGeo, blkMat);
                blkRing.position.set(mBlk.worldX, mBlk.topY + 0.08, mBlk.worldZ);
                blkRing.userData = { ownGeo: true, ownMat: true };
                this._aimGroup.add(blkRing);
            }
        }

        if (aimCfg.flankPartner) {
            var mFlk = this._hexByCoord[cellKey(aimCfg.flankPartner.col, aimCfg.flankPartner.row)];
            if (mFlk) {
                var flkStart = new THREE.Vector3(mFlk.worldX, mFlk.topY + 0.8, mFlk.worldZ);
                var flkMid = flkStart.clone().lerp(endP, 0.5);
                flkMid.y += 0.65;
                var flkGeo = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(flkStart, flkMid, endP).getPoints(14));
                var flkMat = new THREE.LineBasicMaterial({ color: '#facc15' });
                var flkLine = new THREE.Line(flkGeo, flkMat);
                flkLine.userData = { ownGeo: true, ownMat: true };
                this._aimGroup.add(flkLine);
            }
        }
    };

    Combat2Engine3D.prototype.setAoePreview = function (aoeCfg) {
        if (!this._initialized) return;
        this._disposeGroup(this._aoeGroup);
        this._wake();
        if (!aoeCfg || !aoeCfg.center) return;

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
                var len = Math.max(radiusW, Math.hypot(dx, dz));
                var yaw = Math.atan2(dx, dz);
                var coneR = len * Math.tan(Math.PI / 6);
                var cGeo = new THREE.ConeGeometry(coneR, len, 18, 1, true);
                cGeo.translate(0, -len / 2, 0);
                cGeo.rotateX(-Math.PI / 2);
                var cMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
                var cMesh = new THREE.Mesh(cGeo, cMat);
                cMesh.position.set(mOrig.worldX, mOrig.topY + 0.5, mOrig.worldZ);
                cMesh.rotation.y = yaw;
                cMesh.userData = { ownGeo: true, ownMat: true };
                this._aoeGroup.add(cMesh);
            }
        } else if (shape === 'line' && aoeCfg.origin) {
            var mOrigL = this._hexByCoord[cellKey(aoeCfg.origin.col, aoeCfg.origin.row)];
            if (mOrigL) {
                var ldx = mCen.worldX - mOrigL.worldX;
                var ldz = mCen.worldZ - mOrigL.worldZ;
                var lLen = Math.max(radiusW, Math.hypot(ldx, ldz));
                var lYaw = Math.atan2(ldx, ldz);
                var bGeo = new THREE.CylinderGeometry(0.45, 0.45, lLen, 10);
                bGeo.rotateX(Math.PI / 2);
                var bMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.34, depthWrite: false });
                var bMesh = new THREE.Mesh(bGeo, bMat);
                bMesh.position.set(mOrigL.worldX + Math.sin(lYaw) * (lLen / 2), mOrigL.topY + 0.45, mOrigL.worldZ + Math.cos(lYaw) * (lLen / 2));
                bMesh.rotation.y = lYaw;
                bMesh.userData = { ownGeo: true, ownMat: true };
                this._aoeGroup.add(bMesh);
            }
        } else {
            var sGeo = shape === 'cube'
                ? new THREE.BoxGeometry(radiusW * 1.4, radiusW * 1.1, radiusW * 1.4)
                : new THREE.SphereGeometry(radiusW, 20, 14);
            var sMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
            var sMesh = new THREE.Mesh(sGeo, sMat);
            sMesh.position.set(mCen.worldX, mCen.topY + 0.35, mCen.worldZ);
            sMesh.userData = { ownGeo: true, ownMat: true };

            var wGeo = new THREE.RingGeometry(radiusW - 0.08, radiusW, 32);
            wGeo.rotateX(-Math.PI / 2);
            var wMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, depthWrite: false });
            var wMesh = new THREE.Mesh(wGeo, wMat);
            wMesh.position.set(mCen.worldX, mCen.topY + 0.06, mCen.worldZ);
            wMesh.userData = { ownGeo: true, ownMat: true };
            this._aoeGroup.add(sMesh, wMesh);
        }

        if (Array.isArray(aoeCfg.affectedHexes)) {
            for (var ah = 0; ah < aoeCfg.affectedHexes.length; ah++) {
                var hm = this._hexByCoord[cellKey(aoeCfg.affectedHexes[ah].col, aoeCfg.affectedHexes[ah].row)];
                if (!hm) continue;
                var rGeo = new THREE.RingGeometry(0.68, 0.80, 6);
                rGeo.rotateX(-Math.PI / 2);
                var rMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72, depthWrite: false });
                var rMesh = new THREE.Mesh(rGeo, rMat);
                rMesh.position.set(hm.worldX, hm.topY + 0.04, hm.worldZ);
                rMesh.userData = { ownGeo: true, ownMat: true };
                this._aoeGroup.add(rMesh);
            }
        }
    };

    Combat2Engine3D.prototype.playTeleport = function (uid, toCol, toRow, theme) {
        if (!this._initialized || !this._unitNodes[uid]) return;
        var node = this._unitNodes[uid];
        var meta = this._hexByCoord[cellKey(toCol, toRow)];
        if (!meta) return;
        var endY = meta.topY + node.flyHeight;
        var portalCol = (theme === 'shadow') ? '#a855f7' : '#38bdf8';

        this._aoeFlashLight.color.set(portalCol);
        this._aoeFlashLight.position.set(meta.worldX, endY + 0.9, meta.worldZ);
        this._aoeFlashLight.intensity = 4.2;
        node.group.position.set(meta.worldX, endY + 0.42, meta.worldZ);
        node.groundHolder.position.set(meta.worldX, meta.topY, meta.worldZ);
        node.targetPos.set(meta.worldX, endY, meta.worldZ);
        node.targetGround.set(meta.worldX, meta.topY, meta.worldZ);

        var t0 = performance.now();
        var self = this;
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - t0) / 300);
                node.group.position.y = endY + (1 - p) * 0.42;
                self._aoeFlashLight.intensity = 4.2 * (1 - p);
                return p >= 1;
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

        var startP = node.group.position.clone();
        var startG = node.groundHolder.position.clone();
        var endY = meta.topY + node.flyHeight;
        var dur = Math.max(80, durationMs || 340);
        var noMotion = this._isReducedMotion();
        var t0 = performance.now();

        node.targetPos.set(meta.worldX, endY, meta.worldZ);
        node.targetGround.set(meta.worldX, meta.topY, meta.worldZ);

        this._animations.push({
            update: function (now) {
                var p = noMotion ? 1 : Math.min(1, (now - t0) / dur);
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
                return p >= 1;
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
        var col = new THREE.Color(colorHex || '#fbbf24');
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
        var self = this;

        // Lunge fisico do atacante em melee (acerto ou erro)
        if (fNode && !opts.ranged && !noMotion) {
            var fOrig = fNode.targetPos.clone();
            var lDir = tNode.targetPos.clone().sub(fOrig);
            lDir.y = 0;
            if (lDir.lengthSq() > 0.001) {
                lDir.normalize().multiplyScalar(0.42);
                var lungeStart = performance.now();
                this._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - lungeStart) / 220);
                        var k = Math.sin(p * Math.PI);
                        fNode.group.position.x = fNode.targetPos.x + lDir.x * k;
                        fNode.group.position.z = fNode.targetPos.z + lDir.z * k;
                        return p >= 1;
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
                var lat = new THREE.Vector3(-dDir.z, 0, dDir.x).normalize().multiplyScalar(0.24);
                var dodgeStart = performance.now();
                this._animations.push({
                    update: function (now) {
                        var p = Math.min(1, (now - dodgeStart) / 240);
                        var k = Math.sin(p * Math.PI);
                        tNode.group.position.x = tNode.targetPos.x + lat.x * k;
                        tNode.group.position.z = tNode.targetPos.z + lat.z * k;
                        return p >= 1;
                    }
                });
            }
            this._wake();
            return;
        }

        var impactCol = ({
            fire: '#ff6d24',
            cold: '#7dd3fc',
            lightning: '#fde047',
            radiant: '#fef08a',
            necrotic: '#a855f7',
            poison: '#4ade80',
            acid: '#a3e635',
            force: '#38bdf8'
        })[String(dmgType || '').toLowerCase()] || (crit ? '#fde047' : '#f87171');

        var tPos = tNode.group.position.clone().add(new THREE.Vector3(0, 0.72 * tNode.scale, 0));

        // Projetil 3D realista para ataques a distancia / magia
        if (fNode && opts.ranged && !noMotion) {
            var fStart = fNode.group.position.clone().add(new THREE.Vector3(0, 0.76 * fNode.scale, 0));
            var boltMat = new THREE.MeshBasicMaterial({ color: impactCol });
            var boltMesh = new THREE.Mesh(this._sharedGeos.projectileBolt, boltMat);
            boltMesh.position.copy(fStart);
            boltMesh.userData = { ownGeo: false, ownMat: true };
            this._fxGroup.add(boltMesh);
            var bStart = performance.now();
            this._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - bStart) / 150);
                    boltMesh.position.lerpVectors(fStart, tPos, p);
                    boltMesh.position.y += Math.sin(p * Math.PI) * 0.35;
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
        this._aoeFlashLight.color.set(impactCol);
        this._aoeFlashLight.position.copy(tPos);
        this._aoeFlashLight.intensity = crit ? 4.2 : 2.6;

        var lightStart = performance.now();
        this._animations.push({
            update: function (now) {
                var p = Math.min(1, (now - lightStart) / 240);
                self._aoeFlashLight.intensity = (crit ? 4.2 : 2.6) * (1 - p);
                return p >= 1;
            }
        });

        if (!noMotion) {
            var rDir = fNode ? tNode.targetPos.clone().sub(fNode.targetPos) : new THREE.Vector3(0, 0, -1);
            rDir.y = 0;
            if (rDir.lengthSq() < 0.001) rDir.set(0, 0, -1);
            rDir.normalize().multiplyScalar(crit ? 0.24 : 0.16);
            var recStart = performance.now();
            this._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - recStart) / 200);
                    var k = Math.sin(p * Math.PI);
                    tNode.group.position.x = tNode.targetPos.x + rDir.x * k;
                    tNode.group.position.z = tNode.targetPos.z + rDir.z * k;
                    return p >= 1;
                }
            });
        }

        if (opts.aoeRadius && !noMotion) {
            var wMat = new THREE.MeshBasicMaterial({ color: impactCol, transparent: true, opacity: 0.70, side: THREE.DoubleSide, depthWrite: false });
            var wMesh = new THREE.Mesh(this._sharedGeos.aoeWaveRing, wMat);
            wMesh.position.set(tNode.targetGround.x, tNode.targetGround.y + 0.06, tNode.targetGround.z);
            var maxScale = Math.max(1.2, opts.aoeRadius * 1.3);
            var wStart = performance.now();
            this._fxGroup.add(wMesh);
            this._animations.push({
                update: function (now) {
                    var p = Math.min(1, (now - wStart) / 300);
                    var s = 0.35 + (maxScale - 0.35) * p;
                    wMesh.scale.set(s, 1, s);
                    wMat.opacity = 0.70 * (1 - p);
                    if (p >= 1) {
                        self._fxGroup.remove(wMesh);
                        wMat.dispose();
                        return true;
                    }
                    return false;
                }
            });
        }

        // Faiscas agrupadas em unico Points pool (zero alocacoes por hit)
        var tier = this._perfTier();
        var sCount = tier === 'lite' ? 6 : (crit ? 14 : 8);
        this._spawnSparks(tPos, impactCol, sCount);

        if (crit && !noMotion) {
            this._shakeIntensity = 0.055;
            this._shakeUntil = performance.now() + 180;
        }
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
            this._cam.desiredTarget.copy(node.targetPos).add(new THREE.Vector3(0, 0.4, 0));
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
        var lastMid = null;

        function ndcFromClient(cx, cy) {
            var rect = self._canvas.getBoundingClientRect();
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
            downPos = { x: e.clientX, y: e.clientY };
            lastPos = { x: e.clientX, y: e.clientY };
            var keys = Object.keys(pointers);
            if (keys.length === 2) {
                var a = pointers[keys[0]];
                var b = pointers[keys[1]];
                lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
                lastMid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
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
                    }
                    lastMid = { x: midX, y: midY };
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
                lastPos = { x: e.clientX, y: e.clientY };

                if (e.buttons === 2 || e.shiftKey || e.ctrlKey) {
                    var panK = self._cam.desiredRadius * 0.0020;
                    self._panRightVec.set(Math.cos(self._cam.theta), 0, -Math.sin(self._cam.theta));
                    self._panFwdVec.set(-Math.sin(self._cam.theta), 0, -Math.cos(self._cam.theta));
                    self._cam.desiredTarget.addScaledVector(self._panRightVec, -dx * panK);
                    self._cam.desiredTarget.addScaledVector(self._panFwdVec, dy * panK);
                } else {
                    self._cam.desiredTheta -= dx * 0.0075;
                    self._cam.desiredPhi = clampNum(self._cam.desiredPhi - dy * 0.006, 0.22, 1.34);
                }
                self._wake();
                return;
            }

            if (e.pointerType === 'mouse' && self._lastState) {
                var hoverHit = self._pickFromNdc(ndcFromClient(e.clientX, e.clientY));
                var nextHover = hoverHit ? { col: hoverHit.col, row: hoverHit.row } : null;
                var changed = (!self._hoveredHex && nextHover) || (self._hoveredHex && !nextHover) ||
                    (self._hoveredHex && nextHover && (self._hoveredHex.col !== nextHover.col || self._hoveredHex.row !== nextHover.row));
                if (changed) {
                    self._hoveredHex = nextHover;
                    self._syncTerrainState(self._lastState);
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
            if (Object.keys(pointers).length < 2) lastMid = null;
            if (!dragMoved && e.button !== 2) {
                if (e.target && e.target.closest && e.target.closest('.c2-3d-plate')) return;
                var hit = self._pickFromNdc(ndcFromClient(e.clientX, e.clientY));
                if (hit) {
                    if (hit.uid && typeof global.__simOnCombat3DUnitTap === 'function') {
                        global.__simOnCombat3DUnitTap(hit.uid, e.pointerType || 'mouse');
                    } else if (hit.col != null && hit.row != null && typeof global.__simOnCombat3DTileTap === 'function') {
                        global.__simOnCombat3DTileTap(hit.col, hit.row, e.pointerType || 'mouse');
                    }
                }
            }
        });

        evTarget.addEventListener('pointercancel', function (e) {
            delete pointers[e.pointerId];
            if (Object.keys(pointers).length < 2) lastMid = null;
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

        var unitColliders = [];
        for (var uid in this._unitNodes) {
            var n = this._unitNodes[uid];
            if (n && n.group.visible && !n.hitMesh.userData.disabled) {
                unitColliders.push(n.hitMesh);
            }
        }
        var uHits = this._raycaster.intersectObjects(unitColliders, false);
        if (uHits.length > 0) {
            var hitUid = uHits[0].object.userData.unitId;
            return { uid: hitUid, col: null, row: null };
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
                plate.style.display = 'none';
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
                plate.style.display = 'none';
                continue;
            }
            var sx = Math.round((proj.x * 0.5 + 0.5) * w) - 30;
            var sy = Math.round((-proj.y * 0.5 + 0.5) * h) - 28;
            if (sx < -80 || sx > w + 10 || sy < -60 || sy > h + 10) {
                plate.style.display = 'none';
                continue;
            }
            if (plate.style.display === 'none') plate.style.display = '';

            var prev = this._unitPlatePos[uid];
            if (!prev || Math.abs(prev.x - sx) >= 1 || Math.abs(prev.y - sy) >= 1 || prev.far !== isFarCam) {
                plate.style.transform = 'translate3d(' + sx + 'px,' + sy + 'px,0)' + (isFarCam ? ' scale(0.76)' : '');
                this._unitPlatePos[uid] = { x: sx, y: sy, far: isFarCam };
            }
        }
    };

    Combat2Engine3D.prototype._loop = function (now) {
        if (!this._active || !this._initialized || this._contextLost || (typeof document !== 'undefined' && document.hidden)) {
            this._rafId = 0;
            return;
        }

        var dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
        this._lastFrame = now;
        var tier = this._perfTier();
        var noMotion = this._isReducedMotion();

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

        var shaking = !noMotion && (now < this._shakeUntil);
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
            if (n.flyHeight > 0.08 && !n.hitMesh.userData.disabled && !noMotion) {
                hasFlying = true;
                var bob = Math.sin(now * 0.003 + n.targetPos.x) * 0.08;
                n.group.position.y = n.targetPos.y + bob;
            }
        }

        // Em modo lite puramente ocioso (sem acoes/camera/faiscas), reduz para 30 FPS
        var isActivePlay = camMoving || this._animations.length > 0 || this._activeSparks > 0 || shaking || this._dirty;
        if (tier === 'lite' && !isActivePlay && (++this._frameTick % 2 === 1)) {
            this._rafId = requestAnimationFrame(this._boundLoop);
            return;
        }

        // Pulso leve de superficies e rotacao de auras
        if (!noMotion) {
            for (var si = 0; si < this._surfaceGroup.children.length; si++) {
                var sm = this._surfaceGroup.children[si];
                if (sm.material && sm.userData.pulseBase) {
                    sm.material.opacity = sm.userData.pulseBase + Math.sin(now * 0.004 + sm.userData.phase) * 0.12;
                }
            }
            for (var ai = 0; ai < this._auraGroup.children.length; ai++) {
                var am = this._auraGroup.children[ai];
                if (am.userData.rotateSpeed) {
                    am.rotation.y += am.userData.rotateSpeed * dt;
                }
            }
        }

        // Particulas climaticas (pausadas em 'clear' ou reduced-motion)
        var hasWeather = !!(this._weatherPoints && this._weatherPoints.visible && !noMotion);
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
            for (var spi = 0; spi < this._sparkMax; spi++) {
                var sp = this._sparkData[spi];
                if (!sp.active) continue;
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
                }
            }
            spAttr.needsUpdate = true;
            if (this._activeSparks <= 0) {
                this._activeSparks = 0;
                this._sparkPool.visible = false;
            }
        }

        this._renderer.render(this._scene, this._camera);
        this._projectUnitPlates();

        var hasAmbience = !noMotion && ((this._surfaceGroup && this._surfaceGroup.children.length > 0) || (this._auraGroup && this._auraGroup.children.length > 0));
        var hasDynamic = camMoving || this._animations.length > 0 || this._activeSparks > 0 || shaking || hasFlying || hasWeather || hasAmbience || this._dirty;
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
