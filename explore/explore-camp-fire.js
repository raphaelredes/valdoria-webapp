/**
 * explore-camp-fire.js — Canvas 2D atmospheric campfire & camp diorama system
 *
 * Exports:
 *   window.CampFire   -> particle fire system (shared with Tavern hearth)
 *   window.CampScene  -> rich 6-cycle x biome x weather x shelter camp diorama
 */

(function () {
    'use strict';

    // ── Performance tier particle counts ─────────────────────────────────
    var TIER_COUNTS = { full: 78, medium: 50, lite: 30 };

    // ── CampFire internal state ──────────────────────────────────────────
    var _canvas = null;
    var _ctx = null;
    var _rafId = null;
    var _particles = [];
    var _W = 160;
    var _H = 160;
    var _baseSize = 0;
    var _fireOpts = { wind: 0, dampness: 0, rain: false, storm: false, snow: false };

    function _normalizeWeather(raw) {
        var s = String(raw || '').toLowerCase().trim();
        if (!s || s === 's' || s === 'clear' || s === 'sunny' || s === 'limpo') return 'clear';
        if (s === 'r' || s === 'rain' || s === 'chuva') return 'rain';
        if (s === 't' || s === 'storm' || s === 'tempestade') return 'storm';
        if (s === 'f' || s === 'fog' || s === 'neblina' || s === 'nevoa' || s === 'névoa') return 'fog';
        if (s === 'snow' || s === 'blizzard' || s === 'neve' || s === 'nevasca') return 'snow';
        return 'clear';
    }

    function _normalizePeriod(raw) {
        var s = String(raw || '').toLowerCase().trim();
        if (s === 'late_night' || s === 'dawn' || s === 'day' || s === 'afternoon' || s === 'dusk' || s === 'night') return s;
        if (s === 'morning') return 'day';
        if (s === 'evening') return 'dusk';
        return 'day';
    }

    function Particle(W, H, baseSize, init) {
        this.x = 0;
        this.y = 0;
        this.vx = 0;
        this.vy = 0;
        this.life = 0;
        this.maxLife = 0;
        this.size = 0;
        this.windX = 0;
        this.isSteam = false;
        this.reset(W, H, baseSize, init);
    }

    Particle.prototype.reset = function (W, H, baseSize, init) {
        var angle = Math.random() * Math.PI * 2;
        var rx = Math.random() * (W * 0.14);
        this.x = W * 0.5 + Math.cos(angle) * rx;
        this.y = H - (H * 0.14) + Math.random() * (H * 0.03);
        this.x0 = this.x;

        this.isSteam = !!((_fireOpts.rain || _fireOpts.storm) && Math.random() < 0.15);
        var dampScale = _fireOpts.dampness > 0 ? (1 - _fireOpts.dampness * 0.26) : 1;

        this.vx = (Math.random() - 0.5) * 0.14 + (_fireOpts.wind * 0.18);
        this.vy = -(Math.random() * 0.55 + 0.22) * (this.isSteam ? 0.9 : dampScale);

        this.life = init ? Math.random() * 110 : 0;
        this.maxLife = (108 + Math.random() * 58) * (this.isSteam ? 1.15 : dampScale);

        this.size = baseSize * (1.05 + Math.random() * 1.05) * (this.isSteam ? 1.15 : 1);
        this.windX = (Math.random() - 0.5) * 0.014 + (_fireOpts.wind * 0.016);

        this.swayAmp = (0.35 + Math.random() * 0.55) * (_fireOpts.storm ? 1.65 : 1);
        this.swayFreq = 0.04 + Math.random() * 0.03;
        this.swayPhase = Math.random() * Math.PI * 2;
    };

    var _spriteCore = null;
    var _spriteFlame = null;
    var _spriteEmber = null;
    var _spriteSteam = null;

    function _buildSprites() {
        var sz = 96;
        var half = sz * 0.5;

        var c1 = document.createElement('canvas');
        c1.width = sz; c1.height = sz;
        var ctx1 = c1.getContext('2d');
        var g1 = ctx1.createRadialGradient(half, half, 0, half, half, half);
        g1.addColorStop(0, 'rgba(255, 255, 250, 1.0)');
        g1.addColorStop(0.18, 'rgba(255, 245, 180, 0.95)');
        g1.addColorStop(0.38, 'rgba(255, 180, 40, 0.7)');
        g1.addColorStop(0.65, 'rgba(240, 90, 10, 0.25)');
        g1.addColorStop(0.85, 'rgba(180, 40, 0, 0.06)');
        g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx1.fillStyle = g1;
        ctx1.fillRect(0, 0, sz, sz);
        _spriteCore = c1;

        var c2 = document.createElement('canvas');
        c2.width = sz; c2.height = sz;
        var ctx2 = c2.getContext('2d');
        var g2 = ctx2.createRadialGradient(half, half, 0, half, half, half);
        g2.addColorStop(0, 'rgba(255, 220, 70, 0.98)');
        g2.addColorStop(0.22, 'rgba(255, 145, 25, 0.82)');
        g2.addColorStop(0.52, 'rgba(230, 65, 5, 0.45)');
        g2.addColorStop(0.78, 'rgba(160, 25, 0, 0.12)');
        g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx2.fillStyle = g2;
        ctx2.fillRect(0, 0, sz, sz);
        _spriteFlame = c2;

        var c3 = document.createElement('canvas');
        c3.width = sz; c3.height = sz;
        var ctx3 = c3.getContext('2d');
        var g3 = ctx3.createRadialGradient(half, half, 0, half, half, half);
        g3.addColorStop(0, 'rgba(255, 120, 25, 0.85)');
        g3.addColorStop(0.32, 'rgba(220, 45, 5, 0.55)');
        g3.addColorStop(0.68, 'rgba(120, 15, 0, 0.2)');
        g3.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx3.fillStyle = g3;
        ctx3.fillRect(0, 0, sz, sz);
        _spriteEmber = c3;

        var c4 = document.createElement('canvas');
        c4.width = sz; c4.height = sz;
        var ctx4 = c4.getContext('2d');
        var g4 = ctx4.createRadialGradient(half, half, 0, half, half, half);
        g4.addColorStop(0, 'rgba(195, 205, 215, 0.22)');
        g4.addColorStop(0.45, 'rgba(155, 168, 180, 0.10)');
        g4.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx4.fillStyle = g4;
        ctx4.fillRect(0, 0, sz, sz);
        _spriteSteam = c4;
    }

    Particle.prototype.update = function () {
        this.x += this.vx;
        this.y += this.vy;
        this.vx += this.windX + (Math.random() - 0.5) * (_fireOpts.storm ? 0.045 : 0.02);
        this.vy -= 0.003;
        this.x += Math.sin(this.life * this.swayFreq + this.swayPhase) * this.swayAmp * 0.15;
        this.life++;
        return this.life >= this.maxLife;
    };

    Particle.prototype.draw = function (ctx) {
        var t = this.life / this.maxLife;
        var sizeCurve;
        if (t < 0.1) sizeCurve = 0.9 + t * 2.0;
        else sizeCurve = 1.1 - Math.pow((t - 0.1) / 0.9, 1.5) * 0.85;
        var r = this.size * sizeCurve;
        if (r < 0.6) return;

        var alpha;
        if (t < 0.08) alpha = 0.4 + (t / 0.08) * 0.55;
        else if (t < 0.35) alpha = 0.95 - (t - 0.08) * 0.4;
        else {
            var fadeT = (t - 0.35) / 0.65;
            alpha = 0.84 * (1 - fadeT * fadeT);
        }
        if (alpha <= 0.005) return;

        var heatPos = (this.y / _H);
        var heatDx = Math.sin(this.life * 0.07 + this.swayPhase) * (1 - heatPos) * 1.1;
        var drawX = this.x + heatDx;
        var stretch = this.isSteam ? 1.25 : (1.85 + (1 - t) * 0.75);
        var taper = 1 - t * 0.45;
        var w = r * 1.38 * taper;
        var h = r * stretch * 1.48;

        var sprite;
        if (this.isSteam && t > 0.18) {
            sprite = _spriteSteam;
            alpha *= 0.65;
        } else if (t < 0.22) {
            sprite = _spriteCore;
        } else if (t < 0.65) {
            sprite = _spriteFlame;
        } else {
            sprite = _spriteEmber;
        }

        if (this.isSteam) ctx.globalCompositeOperation = 'source-over';
        else ctx.globalCompositeOperation = 'lighter';

        ctx.globalAlpha = Math.min(1, alpha * (_fireOpts.dampness > 0 ? (1 - _fireOpts.dampness * 0.14) : 1));
        ctx.drawImage(sprite, drawX - w * 0.5, this.y - h * 0.5, w, h);
    };

    function _frame() {
        if (!_ctx) return;
        _ctx.clearRect(0, 0, _W, _H);
        _ctx.globalCompositeOperation = 'lighter';

        var time = performance.now() * 0.0025;
        var baseCenterX = _W * 0.5 + (_fireOpts.wind * 4);
        var baseCenterY = _H - (_H * 0.13);
        var basePulse = 1.0 + Math.sin(time * (_fireOpts.storm ? 5.6 : 3.2)) * (_fireOpts.storm ? 0.13 : 0.08);
        var dampScale = _fireOpts.dampness > 0 ? (1 - _fireOpts.dampness * 0.18) : 1;

        if (_spriteCore) {
            _ctx.globalAlpha = 0.46 * basePulse * dampScale;
            var bW = Math.max(72, _W * 0.38) * basePulse * dampScale;
            var bH = Math.max(36, _H * 0.20) * basePulse * dampScale;
            _ctx.drawImage(_spriteFlame, baseCenterX - bW * 0.5, baseCenterY - bH * 0.5, bW, bH);
            _ctx.globalAlpha = 0.30 * basePulse * dampScale;
            var cW = bW * 0.58;
            var cH = bH * 0.64;
            _ctx.drawImage(_spriteCore, baseCenterX - cW * 0.5, baseCenterY - cH * 0.5, cW, cH);
        }

        for (var i = 0; i < _particles.length; i++) {
            var dead = _particles[i].update();
            if (dead) _particles[i].reset(_W, _H, _baseSize, false);
            _particles[i].draw(_ctx);
        }

        _ctx.globalAlpha = 1.0;
        _ctx.globalCompositeOperation = 'source-over';
        _rafId = requestAnimationFrame(_frame);
    }

    function _getParticleCount() {
        var tier = window._valdoriaPerformanceTier || 'full';
        var count = TIER_COUNTS[tier];
        return (typeof count === 'number') ? count : TIER_COUNTS.full;
    }

    function init(canvas, opts) {
        if (!canvas || !canvas.getContext) return;
        destroy();

        opts = opts || {};
        var wx = _normalizeWeather(opts.weather);
        var isConfined = !!opts.isConfined;
        _fireOpts = {
            wind: isConfined ? 0 : (wx === 'storm' ? 0.95 : (wx === 'snow' ? 0.45 : (wx === 'rain' ? 0.32 : 0.04))),
            dampness: isConfined ? 0 : (wx === 'storm' ? 0.72 : (wx === 'rain' ? 0.55 : (wx === 'snow' ? 0.28 : 0))),
            rain: !isConfined && wx === 'rain',
            storm: !isConfined && wx === 'storm',
            snow: !isConfined && wx === 'snow'
        };

        _canvas = canvas;
        _ctx = _canvas.getContext('2d');
        _W = _canvas.width || 160;
        _H = _canvas.height || 160;

        if (!_spriteCore) _buildSprites();
        _baseSize = Math.max(3.2, (_W / 180) * 5.8);

        var count = _getParticleCount();
        _particles = [];
        for (var i = 0; i < count; i++) {
            _particles.push(new Particle(_W, _H, _baseSize, true));
        }
        _rafId = requestAnimationFrame(_frame);
    }

    function destroy() {
        if (_rafId !== null) {
            cancelAnimationFrame(_rafId);
            _rafId = null;
        }
        _particles = [];
        _ctx = null;
        _canvas = null;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CampScene — Rich Atmospheric Canvas 2D Camp Diorama
    // ═══════════════════════════════════════════════════════════════════════

    var _scCanvas = null;
    var _scCtx = null;
    var _scRaf = null;
    var _scW = 390;
    var _scH = 260;
    var _scState = null;
    var _scDrops = [];
    var _scSplashes = [];
    var _scStars = [];
    var _scClouds = [];
    var _scWisps = [];
    var _scLastLightning = 0;
    var _scFlashAlpha = 0;
    var _scLightningX = 0.72;
    var _scLastFrameTs = 0;

    function _hexToRgb(hex) {
        var h = String(hex || '#000000').replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        var n = parseInt(h, 16) || 0;
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function _mixHex(hexA, hexB, t) {
        var a = _hexToRgb(hexA);
        var b = _hexToRgb(hexB);
        var k = Math.max(0, Math.min(1, t));
        var r = Math.round(a[0] + (b[0] - a[0]) * k);
        var g = Math.round(a[1] + (b[1] - a[1]) * k);
        var bl = Math.round(a[2] + (b[2] - a[2]) * k);
        return 'rgb(' + r + ',' + g + ',' + bl + ')';
    }

    function _rgba(hex, alpha) {
        var c = _hexToRgb(hex);
        return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
    }

    var PERIOD_PALETTES = {
        late_night: {
            skyTop: '#040812', skyMid: '#0b1529', skyHor: '#172742',
            celType: 'moon', celX: 0.78, celY: 0.34, celR: 12, celGlow: '#b8d0f8',
            starVis: 1.0, ambientDark: 0.52, hazeCol: '#1b2c4a', groundTint: '#0b1220'
        },
        dawn: {
            skyTop: '#161b36', skyMid: '#683b58', skyHor: '#e89d64',
            celType: 'sun', celX: 0.80, celY: 0.45, celR: 14, celGlow: '#ffcf88',
            starVis: 0.22, ambientDark: 0.18, hazeCol: '#f2ac72', groundTint: '#3b2c2a'
        },
        day: {
            skyTop: '#1a4980', skyMid: '#4c8fd1', skyHor: '#c4d8d2',
            celType: 'sun', celX: 0.76, celY: 0.31, celR: 14, celGlow: '#fff2b0',
            starVis: 0.0, ambientDark: 0.0, hazeCol: '#dde7d8', groundTint: '#4b5a34'
        },
        afternoon: {
            skyTop: '#1f4e84', skyMid: '#659bc2', skyHor: '#dfb278',
            celType: 'sun', celX: 0.24, celY: 0.33, celR: 15, celGlow: '#ffe094',
            starVis: 0.0, ambientDark: 0.04, hazeCol: '#ebbf86', groundTint: '#59502f'
        },
        dusk: {
            skyTop: '#16112e', skyMid: '#6f273c', skyHor: '#df6c2a',
            celType: 'sun', celX: 0.20, celY: 0.46, celR: 15, celGlow: '#ff9044',
            starVis: 0.28, ambientDark: 0.25, hazeCol: '#e87638', groundTint: '#362220'
        },
        night: {
            skyTop: '#070c1b', skyMid: '#121f38', skyHor: '#213352',
            celType: 'moon', celX: 0.76, celY: 0.32, celR: 13, celGlow: '#dceaff',
            starVis: 0.88, ambientDark: 0.44, hazeCol: '#24385c', groundTint: '#111a2c'
        }
    };

    var BIOME_PALETTES = {
        plains:    { far: '#283d2c', mid: '#1f361e', groundTop: '#2a4620', groundBot: '#0f1c0c', rim: '#486e33', accent: '#759648' },
        trail:     { far: '#2b3f2f', mid: '#213720', groundTop: '#314924', groundBot: '#121d0d', rim: '#516f38', accent: '#80764a' },
        camp:      { far: '#283d2c', mid: '#1f361e', groundTop: '#2a4620', groundBot: '#0f1c0c', rim: '#486e33', accent: '#759648' },
        forest:    { far: '#15291a', mid: '#0e2012', groundTop: '#182b15', groundBot: '#070e07', rim: '#2e4e26', accent: '#486e3a' },
        mountain:  { far: '#2a3345', mid: '#1e2636', groundTop: '#363b45', groundBot: '#13151a', rim: '#5b6578', accent: '#8c99ad' },
        rocks:     { far: '#342e28', mid: '#26211c', groundTop: '#3d352c', groundBot: '#14110e', rim: '#625647', accent: '#877663' },
        snow:      { far: '#586a82', mid: '#44566e', groundTop: '#95adc4', groundBot: '#33465c', rim: '#d9e8f5', accent: '#f2f7fc' },
        desert:    { far: '#6e4e2b', mid: '#56391b', groundTop: '#8c6128', groundBot: '#362109', rim: '#c48f45', accent: '#dfb169' },
        dunes:     { far: '#6e4e2b', mid: '#56391b', groundTop: '#8c6128', groundBot: '#362109', rim: '#c48f45', accent: '#dfb169' },
        swamp:     { far: '#1a2818', mid: '#121d10', groundTop: '#1c2b17', groundBot: '#070d06', rim: '#324a2a', accent: '#4a6e3e' },
        volcanic:  { far: '#2d1915', mid: '#1e100d', groundTop: '#261714', groundBot: '#0a0403', rim: '#59291a', accent: '#ea580c' },
        graveyard: { far: '#211d2a', mid: '#17141f', groundTop: '#221f29', groundBot: '#0b0a0e', rim: '#474057', accent: '#756e88' },
        ruins:     { far: '#332d28', mid: '#241f1b', groundTop: '#332f29', groundBot: '#12100d', rim: '#5c5549', accent: '#827866' },
        house:     { far: '#223320', mid: '#192616', groundTop: '#2d3921', groundBot: '#10160b', rim: '#50643a', accent: '#8a6b48' },
        bones:     { far: '#383028', mid: '#26201a', groundTop: '#362d24', groundBot: '#120f0b', rim: '#615243', accent: '#c9bca3' },
        crystals:  { far: '#191228', mid: '#120c1f', groundTop: '#211730', groundBot: '#08050d', rim: '#5b3982', accent: '#a855f7' },
        dungeon:        { far: '#1a1820', mid: '#131117', groundTop: '#211e26', groundBot: '#09080b', rim: '#474252', accent: '#f59e0b' },
        cave:           { far: '#16141e', mid: '#0f0d16', groundTop: '#1c1924', groundBot: '#07060a', rim: '#3f3a4f', accent: '#60a5fa' },
        ancient_forest: { far: '#102418', mid: '#0a1911', groundTop: '#13261a', groundBot: '#060c08', rim: '#28523a', accent: '#5fd48e' },
        badlands:       { far: '#4b2a1c', mid: '#381d13', groundTop: '#572f1d', groundBot: '#1f1009', rim: '#915035', accent: '#d97745' },
        coast:          { far: '#1c3b4c', mid: '#142c3a', groundTop: '#7a694c', groundBot: '#292217', rim: '#4f8da6', accent: '#e0c694' },
        dark_mountain:  { far: '#191a24', mid: '#11121a', groundTop: '#20212b', groundBot: '#0a0b10', rim: '#3e4157', accent: '#7c82a6' },
        eldritch_swamp: { far: '#182423', mid: '#101819', groundTop: '#1c2628', groundBot: '#070c0c', rim: '#3b5c58', accent: '#64d1a8' },
        frozen_abyss:   { far: '#152538', mid: '#0e1928', groundTop: '#243c54', groundBot: '#0b1420', rim: '#6ca6cc', accent: '#bce6ff' }
    };

    function _buildCampEnvPalette(opts) {
        var pKey = _normalizePeriod(opts.period);
        var wx = _normalizeWeather(opts.weather);
        var bKey = String(opts.hexCls || opts.biome || 'plains').toLowerCase();
        var isConfined = !!(opts.isConfined || bKey === 'dungeon' || bKey === 'cave' || bKey === 'crystals');
        var sky = Object.assign({}, PERIOD_PALETTES[pKey] || PERIOD_PALETTES.day);
        var bio = Object.assign({}, BIOME_PALETTES[bKey] || BIOME_PALETTES.plains);

        if (isConfined) {
            sky.skyTop = '#07060a';
            sky.skyMid = '#12101a';
            sky.skyHor = '#1f1a2b';
            sky.celType = 'none';
            sky.starVis = 0;
            sky.ambientDark = 0.62;
            sky.hazeCol = bKey === 'dungeon' ? '#5e3c20' : '#4a3a70';
            wx = 'clear';
        } else {
            var isNightish = (pKey === 'night' || pKey === 'late_night');
            if (wx === 'rain') {
                sky.skyTop = _mixHex(sky.skyTop, '#202b38', 0.68);
                sky.skyMid = _mixHex(sky.skyMid, '#354556', 0.66);
                sky.skyHor = _mixHex(sky.skyHor, '#4d5d6b', 0.64);
                sky.celType = 'none';
                sky.starVis = 0;
                sky.hazeCol = '#536475';
                sky.ambientDark = Math.max(sky.ambientDark, 0.28);
            } else if (wx === 'storm') {
                sky.skyTop = isNightish ? '#090d14' : '#141a24';
                sky.skyMid = isNightish ? '#121926' : '#1f2836';
                sky.skyHor = isNightish ? '#1c2536' : '#2d394a';
                sky.celType = 'none';
                sky.starVis = 0;
                sky.hazeCol = '#2c384a';
                sky.ambientDark = Math.max(sky.ambientDark, 0.45);
            } else if (wx === 'fog') {
                sky.skyTop = _mixHex(sky.skyTop, '#4f5a63', 0.62);
                sky.skyMid = _mixHex(sky.skyMid, '#69747d', 0.66);
                sky.skyHor = _mixHex(sky.skyHor, '#8a949c', 0.72);
                sky.starVis *= 0.25;
                sky.hazeCol = '#9aa4ad';
            } else if (wx === 'snow') {
                sky.skyTop = _mixHex(sky.skyTop, isNightish ? '#1b283b' : '#4d6075', 0.72);
                sky.skyMid = _mixHex(sky.skyMid, isNightish ? '#2c3e56' : '#73879c', 0.72);
                sky.skyHor = _mixHex(sky.skyHor, isNightish ? '#485d75' : '#a8bac9', 0.74);
                sky.celType = isNightish ? 'moon' : 'none';
                sky.starVis = 0;
                sky.hazeCol = isNightish ? '#6b829e' : '#bfd0de';
                bio.far = _mixHex(bio.far, isNightish ? '#33455e' : '#6c8096', 0.70);
                bio.mid = _mixHex(bio.mid, isNightish ? '#29394f' : '#586c82', 0.65);
                bio.groundTop = _mixHex(bio.groundTop, isNightish ? '#4f647d' : '#a9bdd1', 0.78);
                bio.groundBot = _mixHex(bio.groundBot, isNightish ? '#1e2c3d' : '#506478', 0.60);
                bio.rim = isNightish ? '#7d97b5' : '#dce8f5';
            }
        }

        // Shade far/mid terrain subtly toward time-of-day tone
        var tintAmt = isConfined ? 0.3 : (pKey === 'night' || pKey === 'late_night' ? 0.52 : (pKey === 'dusk' || pKey === 'dawn' ? 0.32 : 0.12));
        bio.far = _mixHex(bio.far, sky.groundTint, tintAmt);
        bio.mid = _mixHex(bio.mid, sky.groundTint, tintAmt * 0.8);
        if (wx !== 'snow') {
            bio.groundTop = _mixHex(bio.groundTop, sky.groundTint, tintAmt * 0.72);
            bio.groundBot = _mixHex(bio.groundBot, '#090807', tintAmt * 0.55);
        }

        return { period: pKey, weather: wx, biome: bKey, isConfined: isConfined, sky: sky, bio: bio };
    }

    function _seedSceneEntities(W, H, env) {
        var tier = window._valdoriaPerformanceTier || 'full';
        var mul = tier === 'lite' ? 0.45 : (tier === 'medium' ? 0.72 : 1.0);
        var i;

        _scStars = [];
        var starCount = Math.round(42 * mul);
        for (i = 0; i < starCount; i++) {
            _scStars.push({
                x: Math.random() * W,
                y: 8 + Math.random() * (H * 0.52),
                r: 0.7 + Math.random() * 1.25,
                phase: Math.random() * Math.PI * 2,
                speed: 0.015 + Math.random() * 0.025
            });
        }

        _scClouds = [];
        var cCount = env.weather === 'storm' || env.weather === 'rain' ? 7 : (env.weather === 'fog' ? 5 : 4);
        for (i = 0; i < cCount; i++) {
            _scClouds.push({
                x: (i / cCount) * W * 1.2 - W * 0.1,
                y: 18 + Math.random() * (H * 0.34),
                w: 75 + Math.random() * 95,
                h: 22 + Math.random() * 18,
                vx: (0.08 + Math.random() * 0.14) * (env.weather === 'storm' ? 3.2 : (env.weather === 'rain' ? 2.0 : 0.7)),
                op: env.weather === 'clear' ? (0.18 + Math.random() * 0.14) : (0.42 + Math.random() * 0.25)
            });
        }

        _scDrops = [];
        _scSplashes = [];
        var pCount = 0;
        if (env.weather === 'rain') pCount = Math.round(68 * mul);
        else if (env.weather === 'storm') pCount = Math.round(105 * mul);
        else if (env.weather === 'snow') pCount = Math.round(60 * mul);
        else if (!env.isConfined && (env.biome === 'forest' || env.biome === 'swamp') && (env.period === 'night' || env.period === 'late_night' || env.period === 'dusk' || env.period === 'dawn')) {
            pCount = Math.round(16 * mul); // fireflies
        } else if (env.biome === 'volcanic') {
            pCount = Math.round(22 * mul); // glowing ash
        }

        for (i = 0; i < pCount; i++) {
            _scDrops.push({
                x: Math.random() * (W + 80) - 40,
                y: Math.random() * H,
                z: 0.45 + Math.random() * 0.75,
                phase: Math.random() * Math.PI * 2,
                len: 9 + Math.random() * 11
            });
        }

        _scWisps = [];
        if (env.weather === 'fog' || env.biome === 'swamp' || env.biome === 'graveyard') {
            var wCount = env.weather === 'fog' ? 7 : 4;
            for (i = 0; i < wCount; i++) {
                _scWisps.push({
                    x: Math.random() * W,
                    y: H * (0.48 + Math.random() * 0.40),
                    rw: 110 + Math.random() * 130,
                    rh: 22 + Math.random() * 22,
                    vx: (Math.random() < 0.5 ? -1 : 1) * (0.09 + Math.random() * 0.14),
                    op: env.weather === 'fog' ? (0.20 + Math.random() * 0.14) : (0.10 + Math.random() * 0.08)
                });
            }
        }
    }

    function _drawPineTree(ctx, cx, baseY, h, w, fill, snowFill) {
        ctx.fillStyle = fill;
        ctx.fillRect(cx - w * 0.09, baseY - h * 0.22, w * 0.18, h * 0.24);
        var tiers = [
            { yTop: baseY - h, yBot: baseY - h * 0.56, halfW: w * 0.26 },
            { yTop: baseY - h * 0.76, yBot: baseY - h * 0.36, halfW: w * 0.39 },
            { yTop: baseY - h * 0.52, yBot: baseY - h * 0.14, halfW: w * 0.50 }
        ];
        for (var i = 0; i < tiers.length; i++) {
            var t = tiers[i];
            ctx.beginPath();
            ctx.moveTo(cx, t.yTop);
            ctx.lineTo(cx + t.halfW, t.yBot);
            ctx.quadraticCurveTo(cx, t.yBot - 4, cx - t.halfW, t.yBot);
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
            if (snowFill) {
                ctx.beginPath();
                ctx.moveTo(cx, t.yTop);
                ctx.lineTo(cx + t.halfW * 0.55, t.yTop + (t.yBot - t.yTop) * 0.44);
                ctx.quadraticCurveTo(cx, t.yTop + (t.yBot - t.yTop) * 0.32, cx - t.halfW * 0.55, t.yTop + (t.yBot - t.yTop) * 0.44);
                ctx.closePath();
                ctx.fillStyle = snowFill;
                ctx.fill();
            }
        }
    }

    function _drawBoulder(ctx, cx, cy, rx, ry, bodyCol, fireHighlight, snowCap) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - rx, cy + ry * 0.35);
        ctx.quadraticCurveTo(cx - rx * 0.9, cy - ry * 0.85, cx - rx * 0.1, cy - ry);
        ctx.quadraticCurveTo(cx + rx * 0.78, cy - ry * 0.82, cx + rx, cy + ry * 0.38);
        ctx.quadraticCurveTo(cx, cy + ry * 0.65, cx - rx, cy + ry * 0.35);
        ctx.closePath();
        ctx.fillStyle = bodyCol;
        ctx.fill();

        if (fireHighlight) {
            ctx.clip();
            var side = cx < _scW * 0.5 ? 1 : -1;
            var g = ctx.createRadialGradient(cx + side * rx * 0.55, cy - ry * 0.1, 1, cx + side * rx * 0.45, cy, rx * 1.15);
            g.addColorStop(0, fireHighlight);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 4);
        }
        ctx.restore();

        if (snowCap) {
            ctx.beginPath();
            ctx.moveTo(cx - rx * 0.72, cy - ry * 0.25);
            ctx.quadraticCurveTo(cx - rx * 0.1, cy - ry * 1.02, cx + rx * 0.68, cy - ry * 0.28);
            ctx.quadraticCurveTo(cx, cy - ry * 0.05, cx - rx * 0.72, cy - ry * 0.25);
            ctx.fillStyle = snowCap;
            ctx.fill();
        }
    }

    function _drawBackdropLayers(ctx, W, H, groundY, env, nowSec, flash) {
        var bKey = env.biome;
        var bio = env.bio;
        var isSnow = (env.weather === 'snow' || bKey === 'snow');
        var snowCap = isSnow ? 'rgba(225,238,252,0.82)' : null;
        var windSway = Math.sin(nowSec * (env.weather === 'storm' ? 4.4 : 1.7)) * (env.weather === 'storm' ? 4.5 : 1.3);

        if (env.isConfined) {
            // Subterranean rock vault framing ceiling & sides
            ctx.fillStyle = '#09080f';
            ctx.beginPath();
            ctx.moveTo(0, 0); ctx.lineTo(W, 0);
            ctx.lineTo(W, groundY + 10);
            ctx.quadraticCurveTo(W * 0.86, H * 0.28, W * 0.50, H * 0.20);
            ctx.quadraticCurveTo(W * 0.14, H * 0.28, 0, groundY + 10);
            ctx.closePath();
            ctx.fill();

            // Ceiling stalactites
            ctx.fillStyle = '#181524';
            var stXs = [0.10, 0.22, 0.36, 0.52, 0.68, 0.82, 0.92];
            for (var si = 0; si < stXs.length; si++) {
                var sx = W * stXs[si];
                var sh = 24 + ((si * 17) % 26);
                ctx.beginPath();
                ctx.moveTo(sx - 10, 0);
                ctx.lineTo(sx + 2, sh);
                ctx.lineTo(sx + 11, 0);
                ctx.closePath();
                ctx.fill();
            }

            if (bKey === 'dungeon') {
                // Masonry archway + iron gate
                ctx.fillStyle = '#1a1720';
                ctx.fillRect(W * 0.08, groundY - 82, 22, 84);
                ctx.fillRect(W * 0.92 - 22, groundY - 82, 22, 84);
                var torchGlow = 0.22 + Math.sin(nowSec * 6.5) * 0.05;
                var tgL = ctx.createRadialGradient(W * 0.14, groundY - 62, 2, W * 0.14, groundY - 62, 42);
                tgL.addColorStop(0, 'rgba(255,175,55,' + torchGlow + ')');
                tgL.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = tgL; ctx.fillRect(0, groundY - 110, 120, 110);
                ctx.fillStyle = '#ffbf49';
                ctx.beginPath(); ctx.ellipse(W * 0.14, groundY - 64, 3, 6, 0, 0, Math.PI * 2); ctx.fill();
            } else {
                // Glowing cave crystal clusters
                var cGlow = ctx.createRadialGradient(W * 0.14, groundY - 18, 2, W * 0.14, groundY - 18, 52);
                cGlow.addColorStop(0, 'rgba(130, 180, 255, 0.24)');
                cGlow.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = cGlow; ctx.fillRect(0, groundY - 70, 140, 80);

                ctx.fillStyle = '#6b4cb8';
                ctx.beginPath(); ctx.moveTo(W * 0.08, groundY + 4); ctx.lineTo(W * 0.12, groundY - 42); ctx.lineTo(W * 0.17, groundY + 4); ctx.fill();
                ctx.fillStyle = '#5bb8e8';
                ctx.beginPath(); ctx.moveTo(W * 0.14, groundY + 4); ctx.lineTo(W * 0.18, groundY - 28); ctx.lineTo(W * 0.22, groundY + 4); ctx.fill();
            }
            return;
        }

        // Far horizon mountain/hill silhouettes
        ctx.fillStyle = flash > 0 ? _mixHex(bio.far, '#9bb8e0', flash * 0.45) : bio.far;
        ctx.beginPath();
        ctx.moveTo(0, groundY + 4);
        if (bKey === 'mountain' || bKey === 'snow') {
            ctx.lineTo(0, groundY - 46);
            ctx.lineTo(W * 0.14, groundY - 82);
            ctx.lineTo(W * 0.28, groundY - 52);
            ctx.lineTo(W * 0.44, groundY - 96);
            ctx.lineTo(W * 0.62, groundY - 58);
            ctx.lineTo(W * 0.78, groundY - 88);
            ctx.lineTo(W * 0.92, groundY - 54);
            ctx.lineTo(W, groundY - 64);
        } else if (bKey === 'desert' || bKey === 'dunes') {
            ctx.lineTo(0, groundY - 34);
            ctx.quadraticCurveTo(W * 0.22, groundY - 68, W * 0.46, groundY - 38);
            ctx.quadraticCurveTo(W * 0.74, groundY - 16, W, groundY - 54);
        } else if (bKey === 'volcanic') {
            ctx.lineTo(0, groundY - 32);
            ctx.lineTo(W * 0.20, groundY - 60);
            ctx.lineTo(W * 0.34, groundY - 42);
            ctx.lineTo(W * 0.65, groundY - 76);
            ctx.lineTo(W * 0.75, groundY - 76); // flat smoking crater top
            ctx.lineTo(W, groundY - 38);
        } else {
            ctx.lineTo(0, groundY - 32);
            ctx.quadraticCurveTo(W * 0.20, groundY - 58, W * 0.42, groundY - 36);
            ctx.quadraticCurveTo(W * 0.66, groundY - 62, W, groundY - 34);
        }
        ctx.lineTo(W, groundY + 4);
        ctx.closePath();
        ctx.fill();

        if (bKey === 'volcanic') {
            // Distant crater caldera glow
            var vg = ctx.createRadialGradient(W * 0.70, groundY - 76, 2, W * 0.70, groundY - 76, 36);
            vg.addColorStop(0, 'rgba(255, 110, 30, 0.55)');
            vg.addColorStop(1, 'rgba(255, 50, 10, 0)');
            ctx.fillStyle = vg;
            ctx.fillRect(W * 0.55, groundY - 115, 110, 50);
        }

        // Atmospheric horizon mist band melting far ridge into midground
        var horGrad = ctx.createLinearGradient(0, groundY - 54, 0, groundY + 4);
        horGrad.addColorStop(0, 'rgba(0,0,0,0)');
        horGrad.addColorStop(0.65, _rgba(env.sky.hazeCol, env.weather === 'fog' ? 0.38 : 0.18));
        horGrad.addColorStop(1, _rgba(env.sky.hazeCol, env.weather === 'fog' ? 0.45 : 0.22));
        ctx.fillStyle = horGrad;
        ctx.fillRect(0, groundY - 54, W, 58);

        // Midground ridge + biome landmarks
        ctx.fillStyle = bio.mid;
        ctx.beginPath();
        ctx.moveTo(0, groundY + 4);
        ctx.lineTo(0, groundY - 18);
        ctx.quadraticCurveTo(W * 0.24, groundY - 34, W * 0.52, groundY - 16);
        ctx.quadraticCurveTo(W * 0.78, groundY - 32, W, groundY - 14);
        ctx.lineTo(W, groundY + 4);
        ctx.closePath();
        ctx.fill();

        // Biome-specific mid/far framing silhouettes
        var midTreeCol = bio.mid;
        var nearTreeCol = _mixHex(bio.mid, '#070a06', 0.38);
        if (bKey === 'forest' || bKey === 'snow' || bKey === 'house') {
            _drawPineTree(ctx, W * 0.06 + windSway * 0.2, groundY + 2, 86, 46, nearTreeCol, snowCap);
            _drawPineTree(ctx, W * 0.15 + windSway * 0.15, groundY - 2, 68, 36, midTreeCol, snowCap);
            _drawPineTree(ctx, W * 0.85 + windSway * 0.15, groundY - 2, 74, 40, midTreeCol, snowCap);
            _drawPineTree(ctx, W * 0.94 + windSway * 0.22, groundY + 3, 94, 52, nearTreeCol, snowCap);
        } else if (bKey === 'plains' || bKey === 'trail' || bKey === 'camp') {
            // Distant sheltered pine/oak grove on flanks
            _drawPineTree(ctx, W * 0.09 + windSway * 0.15, groundY - 2, 58, 32, midTreeCol, snowCap);
            _drawPineTree(ctx, W * 0.90 + windSway * 0.15, groundY - 2, 64, 34, midTreeCol, snowCap);

            if (env.isMidRoad) {
                // Shaded weathered wood trail signpost with warm hanging lantern (only mid-road)
                var sxp = W * 0.84;
                ctx.fillStyle = '#2d1e12';
                ctx.fillRect(sxp - 3, groundY - 58, 6, 62);
                ctx.beginPath();
                ctx.moveTo(sxp - 14, groundY - 50); ctx.lineTo(sxp + 22, groundY - 50);
                ctx.lineTo(sxp + 28, groundY - 44); ctx.lineTo(sxp + 22, groundY - 38); ctx.lineTo(sxp - 14, groundY - 38);
                ctx.closePath();
                ctx.fillStyle = '#3d2919';
                ctx.fill();
                // Tiny warm hanging lantern on signpost
                ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(sxp - 9, groundY - 38); ctx.lineTo(sxp - 9, groundY - 32); ctx.stroke();
                var lg = ctx.createRadialGradient(sxp - 9, groundY - 30, 1, sxp - 9, groundY - 30, 14);
                lg.addColorStop(0, 'rgba(255,190,70,0.85)');
                lg.addColorStop(1, 'rgba(255,120,20,0)');
                ctx.fillStyle = lg; ctx.fillRect(sxp - 23, groundY - 44, 28, 28);
                ctx.fillStyle = '#ffe588'; ctx.fillRect(sxp - 11, groundY - 32, 4, 5);
            } else {
                // Rustic stone boundary cairn on far right clearing
                ctx.fillStyle = _mixHex(bio.rim, '#2b241d', 0.55);
                ctx.beginPath(); ctx.ellipse(W * 0.88, groundY + 1, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.ellipse(W * 0.88, groundY - 4, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.ellipse(W * 0.88, groundY - 8, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
            }
        } else if (bKey === 'ruins') {
            ctx.fillStyle = midTreeCol;
            ctx.fillRect(W * 0.08, groundY - 68, 14, 70);
            ctx.fillRect(W * 0.14, groundY - 52, 12, 54);
            ctx.fillRect(W * 0.06, groundY - 72, 20, 6);
            ctx.fillRect(W * 0.82, groundY - 74, 16, 76);
            ctx.fillRect(W * 0.89, groundY - 46, 14, 48);
            ctx.fillRect(W * 0.80, groundY - 78, 22, 6);
        } else if (bKey === 'graveyard') {
            ctx.fillStyle = nearTreeCol;
            ctx.beginPath();
            ctx.moveTo(W * 0.12, groundY + 2); ctx.lineTo(W * 0.12, groundY - 24);
            ctx.quadraticCurveTo(W * 0.15, groundY - 32, W * 0.18, groundY - 24);
            ctx.lineTo(W * 0.18, groundY + 2); ctx.fill();
            ctx.fillRect(W * 0.84, groundY - 30, 5, 32);
            ctx.fillRect(W * 0.79, groundY - 22, 15, 4);
        } else if (bKey === 'swamp') {
            // Reflective marsh pools at far left/right
            ctx.fillStyle = _rgba(env.sky.skyHor, 0.25);
            ctx.beginPath(); ctx.ellipse(W * 0.12, groundY + 14, 52, 8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(W * 0.88, groundY + 16, 56, 9, 0, 0, Math.PI * 2); ctx.fill();
            // Reed tufts
            ctx.strokeStyle = '#25381d'; ctx.lineWidth = 1.6;
            for (var r = 0; r < 4; r++) {
                var rx = W * 0.08 + r * 7;
                ctx.beginPath(); ctx.moveTo(rx, groundY + 10); ctx.lineTo(rx + windSway * 0.5, groundY - 12 - (r % 2) * 5); ctx.stroke();
            }
        }
    }

    function _drawGroundAndCampProps(ctx, W, H, groundY, env, nowSec, opts) {
        var bio = env.bio;
        var gGrad = ctx.createLinearGradient(0, groundY, 0, H);
        gGrad.addColorStop(0, bio.groundTop);
        gGrad.addColorStop(0.45, _mixHex(bio.groundTop, bio.groundBot, 0.5));
        gGrad.addColorStop(1, bio.groundBot);
        ctx.fillStyle = gGrad;
        ctx.fillRect(0, groundY, W, H - groundY);

        // Soft top horizon rim curve (breaks rigid horizontal border)
        ctx.beginPath();
        ctx.moveTo(0, groundY + 6);
        ctx.quadraticCurveTo(W * 0.25, groundY - 3, W * 0.5, groundY + 2);
        ctx.quadraticCurveTo(W * 0.78, groundY - 4, W, groundY + 4);
        ctx.lineTo(W, groundY + 14); ctx.lineTo(0, groundY + 14);
        ctx.closePath();
        ctx.fillStyle = bio.groundTop;
        ctx.fill();

        // Warm melted earthen clearing oval in snow/wet ground around center firepit
        var pulse = 0.88 + Math.sin(nowSec * 5.2) * 0.12;
        var fireX = W * 0.50;
        var fireY = H - 20;

        if (env.weather === 'snow' || env.biome === 'snow') {
            var melt = ctx.createRadialGradient(fireX, fireY, 12, fireX, fireY, 92);
            melt.addColorStop(0, 'rgba(56, 38, 22, 0.92)');
            melt.addColorStop(0.55, 'rgba(48, 35, 24, 0.55)');
            melt.addColorStop(1, 'rgba(48, 35, 24, 0)');
            ctx.fillStyle = melt;
            ctx.beginPath(); ctx.ellipse(fireX, fireY, 96, 34, 0, 0, Math.PI * 2); ctx.fill();
        } else if (env.weather === 'rain' || env.weather === 'storm') {
            // Shimmering puddles reflecting warm firelight
            var pGlow = ctx.createRadialGradient(W * 0.70, fireY + 2, 4, W * 0.70, fireY + 2, 34);
            pGlow.addColorStop(0, 'rgba(255, 160, 60, ' + (0.20 * pulse) + ')');
            pGlow.addColorStop(0.6, 'rgba(130, 170, 210, 0.14)');
            pGlow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = pGlow;
            ctx.beginPath(); ctx.ellipse(W * 0.70, fireY + 3, 32, 8, 0, 0, Math.PI * 2); ctx.fill();
        }

        // Dynamic campfire ground bounce-light glow
        var floorGlow = ctx.createRadialGradient(fireX, fireY - 4, 8, fireX, fireY - 4, W * 0.42 * pulse);
        floorGlow.addColorStop(0, 'rgba(255, 185, 75, ' + (0.34 * pulse) + ')');
        floorGlow.addColorStop(0.35, 'rgba(245, 110, 25, ' + (0.18 * pulse) + ')');
        floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = floorGlow;
        ctx.fillRect(0, groundY - 25, W, H - groundY + 25);

        // Flanking mossy rocks / camp boulders catching firelight
        var fireSideRim = 'rgba(255, 155, 65, ' + (0.28 * pulse) + ')';
        var isSnow = (env.weather === 'snow' || env.biome === 'snow');
        var snowCap = isSnow ? 'rgba(225,238,252,0.85)' : null;
        _drawBoulder(ctx, W * 0.10, groundY + 18, 22, 11, '#26221e', fireSideRim, snowCap);
        _drawBoulder(ctx, W * 0.89, groundY + 16, 25, 13, '#221f1c', fireSideRim, snowCap);

        // Tent / Shelter prop (Left-Center beside campfire)
        var tentX = W * 0.23;
        var tentY = groundY + 24;
        var hasShelter = !!opts.hasShelter;
        if (hasShelter) {
            // Medieval pitched A-frame adventurer tent with guy ropes & inner lantern glow
            var tentW = 76;
            var tentH = 44;
            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath(); ctx.ellipse(tentX, tentY + 2, tentW * 0.56, 7, 0, 0, Math.PI * 2); ctx.fill();

            // Guy ropes & pegs
            ctx.strokeStyle = 'rgba(180,150,105,0.45)'; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(tentX - tentW * 0.42, tentY - tentH * 0.3); ctx.lineTo(tentX - tentW * 0.62, tentY + 3);
            ctx.moveTo(tentX + tentW * 0.42, tentY - tentH * 0.3); ctx.lineTo(tentX + tentW * 0.62, tentY + 2);
            ctx.stroke();

            // Outer roof slope (fire-facing side warmer)
            var roofCol = opts.hasKit ? '#5f4b32' : '#534433';
            ctx.beginPath();
            ctx.moveTo(tentX, tentY - tentH);
            ctx.lineTo(tentX + tentW * 0.52, tentY);
            ctx.lineTo(tentX + tentW * 0.12, tentY + 4);
            ctx.lineTo(tentX - tentW * 0.12, tentY - tentH + 4);
            ctx.closePath();
            ctx.fillStyle = _mixHex(roofCol, '#d47428', 0.26 * pulse);
            ctx.fill();

            // Shaded left face
            ctx.beginPath();
            ctx.moveTo(tentX, tentY - tentH);
            ctx.lineTo(tentX - tentW * 0.52, tentY);
            ctx.lineTo(tentX + tentW * 0.12, tentY + 4);
            ctx.closePath();
            ctx.fillStyle = _mixHex(roofCol, '#0c0a08', 0.38);
            ctx.fill();

            // Tent doorway opening with warm interior glow
            ctx.beginPath();
            ctx.moveTo(tentX + 2, tentY - tentH + 9);
            ctx.lineTo(tentX + 20, tentY + 3);
            ctx.lineTo(tentX - 6, tentY + 3);
            ctx.closePath();
            var innerG = ctx.createRadialGradient(tentX + 6, tentY - 6, 2, tentX + 6, tentY - 6, 22);
            innerG.addColorStop(0, 'rgba(255, 198, 95, 0.85)');
            innerG.addColorStop(1, 'rgba(30, 18, 10, 0.95)');
            ctx.fillStyle = innerG;
            ctx.fill();

            // Wooden ridge pole tip + frost dusting on snow
            ctx.fillStyle = '#3b2816';
            ctx.fillRect(tentX - 2, tentY - tentH - 3, 4, 8);
            if (snowCap) {
                ctx.beginPath();
                ctx.moveTo(tentX, tentY - tentH);
                ctx.lineTo(tentX + tentW * 0.36, tentY - tentH * 0.32);
                ctx.lineTo(tentX - tentW * 0.34, tentY - tentH * 0.32);
                ctx.closePath();
                ctx.fillStyle = 'rgba(230,242,255,0.68)';
                ctx.fill();
            }
        } else {
            // Improvised field bivouac: angled branch frame + tarp & bedroll
            ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.moveTo(tentX - 28, tentY + 2); ctx.lineTo(tentX + 6, tentY - 26); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(tentX + 22, tentY + 2); ctx.lineTo(tentX + 6, tentY - 26); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(tentX - 26, tentY); ctx.lineTo(tentX + 6, tentY - 24);
            ctx.lineTo(tentX + 18, tentY - 4); ctx.lineTo(tentX - 10, tentY + 2);
            ctx.closePath();
            ctx.fillStyle = '#473928';
            ctx.fill();
            // Rolled bedroll underneath
            ctx.fillStyle = '#6e4e30';
            ctx.beginPath(); ctx.ellipse(tentX + 2, tentY - 2, 14, 5, -0.1, 0, Math.PI * 2); ctx.fill();
        }

        // Right-of-fire camp props: wooden log seat, leather pack & tripod kettle silhouette
        var benchX = W * 0.74;
        var benchY = groundY + 28;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(benchX, benchY + 4, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
        // Fallen log bench
        ctx.fillStyle = '#332012';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(benchX - 20, benchY - 6, 40, 10, 4) : ctx.fillRect(benchX - 20, benchY - 6, 40, 10);
        ctx.fill();
        // Warm highlight rim facing fire
        ctx.fillStyle = 'rgba(255,155,60,' + (0.30 * pulse) + ')';
        ctx.fillRect(benchX - 19, benchY - 6, 9, 8);
        // Leather adventurer pack leaning against log
        ctx.fillStyle = '#4d331d';
        ctx.beginPath(); ctx.ellipse(benchX + 10, benchY - 9, 8, 10, 0.15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c4953a';
        ctx.fillRect(benchX + 8, benchY - 10, 4, 2); // brass buckle glint

        // Organic foreground grass & herb blades framing clearing flanks
        var gSway = Math.sin(nowSec * (env.weather === 'storm' ? 5.2 : 2.1)) * (env.weather === 'storm' ? 4.2 : 1.5);
        var tuftCol = isSnow ? 'rgba(185,205,225,0.68)' : _mixHex(bio.rim, '#10180a', 0.30);
        ctx.strokeStyle = tuftCol;
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.4;
        var tufts = [0.06, 0.14, 0.35, 0.66, 0.86, 0.94];
        for (var ti = 0; ti < tufts.length; ti++) {
            var tx = W * tufts[ti];
            var ty = groundY + 12 + (ti % 3) * 14;
            for (var b = -2; b <= 2; b++) {
                var bh = 6 + ((ti + Math.abs(b)) % 3) * 2.5;
                ctx.beginPath();
                ctx.moveTo(tx + b * 2.0, ty);
                ctx.quadraticCurveTo(tx + b * 2.6 + gSway * 0.5, ty - bh * 0.55, tx + b * 4.2 + gSway, ty - bh);
                ctx.stroke();
            }
        }

        // Iron cooking tripod behind embers + sculpted stone hearth ring around firepit
        ctx.strokeStyle = '#241a13';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(fireX - 24, fireY - 2); ctx.lineTo(fireX - 1, fireY - 40);
        ctx.moveTo(fireX + 24, fireY - 2); ctx.lineTo(fireX - 1, fireY - 40);
        ctx.moveTo(fireX - 3, fireY - 8); ctx.lineTo(fireX - 1, fireY - 40);
        ctx.stroke();

        var stones = [
            { dx: -44, dy: -2, rx: 10, ry: 6 },
            { dx: -29, dy: -8, rx: 9, ry: 5 },
            { dx: -10, dy: -11, rx: 9, ry: 4.5 },
            { dx: 11, dy: -11, rx: 9, ry: 4.5 },
            { dx: 30, dy: -8, rx: 9, ry: 5 },
            { dx: 44, dy: -2, rx: 10, ry: 6 },
            { dx: -36, dy: 6, rx: 11, ry: 6 },
            { dx: -14, dy: 10, rx: 11, ry: 6 },
            { dx: 14, dy: 10, rx: 11, ry: 6 },
            { dx: 36, dy: 6, rx: 11, ry: 6 }
        ];
        // Ash pit bed inside ring
        var ashG = ctx.createRadialGradient(fireX, fireY, 3, fireX, fireY, 44);
        ashG.addColorStop(0, 'rgba(255, 115, 20, ' + (0.68 * pulse) + ')');
        ashG.addColorStop(0.55, 'rgba(58, 20, 8, 0.90)');
        ashG.addColorStop(1, 'rgba(18, 12, 8, 0.95)');
        ctx.fillStyle = ashG;
        ctx.beginPath(); ctx.ellipse(fireX, fireY, 44, 13, 0, 0, Math.PI * 2); ctx.fill();

        for (var st = 0; st < 6; st++) {
            var s = stones[st];
            _drawBoulder(ctx, fireX + s.dx, fireY + s.dy, s.rx, s.ry, '#453e37', 'rgba(255,155,55,' + (0.55 * pulse) + ')', snowCap ? 'rgba(220,235,250,0.45)' : null);
        }
        for (var st2 = 6; st2 < stones.length; st2++) {
            var s2 = stones[st2];
            _drawBoulder(ctx, fireX + s2.dx, fireY + s2.dy, s2.rx, s2.ry, '#3a342e', 'rgba(255,140,45,' + (0.48 * pulse) + ')', snowCap ? 'rgba(220,235,250,0.45)' : null);
        }
    }

    function _drawWeatherParticles(ctx, W, H, groundY, env, nowSec, flash) {
        var wx = env.weather;
        var i, d;

        // Horizon mist wisps
        for (i = 0; i < _scWisps.length; i++) {
            var wisp = _scWisps[i];
            wisp.x += wisp.vx;
            if (wisp.x > W + wisp.rw) wisp.x = -wisp.rw;
            if (wisp.x < -wisp.rw) wisp.x = W + wisp.rw;
            var wg = ctx.createRadialGradient(wisp.x, wisp.y, 4, wisp.x, wisp.y, wisp.rw);
            var col = (env.biome === 'swamp' && wx !== 'fog') ? '130,175,120' : '215,225,235';
            wg.addColorStop(0, 'rgba(' + col + ',' + wisp.op + ')');
            wg.addColorStop(1, 'rgba(' + col + ',0)');
            ctx.fillStyle = wg;
            ctx.beginPath(); ctx.ellipse(wisp.x, wisp.y, wisp.rw, wisp.rh, 0, 0, Math.PI * 2); ctx.fill();
        }

        if (wx === 'rain' || wx === 'storm') {
            var isStorm = wx === 'storm';
            var dx = isStorm ? -6.5 : -2.6;
            var dy = isStorm ? 14 : 10;
            ctx.strokeStyle = isStorm ? 'rgba(185, 215, 250, 0.42)' : 'rgba(170, 205, 240, 0.34)';
            ctx.lineWidth = isStorm ? 1.25 : 1.0;
            ctx.beginPath();
            for (i = 0; i < _scDrops.length; i++) {
                d = _scDrops[i];
                d.x += dx * d.z;
                d.y += dy * d.z;
                if (d.y > H - 4) {
                    if (_scSplashes.length < 18 && Math.random() < 0.25) {
                        _scSplashes.push({ x: d.x, y: Math.max(groundY + 6, Math.min(H - 6, d.y)), r: 1, alpha: 0.5 });
                    }
                    d.y = -10;
                    d.x = Math.random() * (W + 100);
                }
                ctx.moveTo(d.x, d.y);
                ctx.lineTo(d.x + dx * 0.9, d.y + dy * 0.9);
            }
            ctx.stroke();

            // Rain splashes on wet ground
            for (i = _scSplashes.length - 1; i >= 0; i--) {
                var sp = _scSplashes[i];
                sp.r += 0.45;
                sp.alpha -= 0.045;
                if (sp.alpha <= 0.02) { _scSplashes.splice(i, 1); continue; }
                ctx.strokeStyle = 'rgba(200, 225, 250, ' + sp.alpha + ')';
                ctx.lineWidth = 0.9;
                ctx.beginPath(); ctx.ellipse(sp.x, sp.y, sp.r * 1.9, sp.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
            }
        } else if (wx === 'snow') {
            for (i = 0; i < _scDrops.length; i++) {
                d = _scDrops[i];
                d.y += 0.75 * d.z;
                d.x += (0.55 + Math.sin(nowSec * 1.8 + d.phase) * 0.45) * d.z;
                if (d.y > H) { d.y = -6; d.x = Math.random() * W; }
                if (d.x > W + 10) d.x = -8;
                ctx.fillStyle = 'rgba(240, 248, 255, ' + (0.45 + d.z * 0.35) + ')';
                ctx.beginPath();
                ctx.arc(d.x, d.y, 1.1 + d.z * 1.4, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (_scDrops.length > 0) {
            // Fireflies or volcanic ash embers
            var isVolc = env.biome === 'volcanic';
            for (i = 0; i < _scDrops.length; i++) {
                d = _scDrops[i];
                d.y += (isVolc ? -0.35 : Math.sin(nowSec + d.phase) * 0.25) * d.z;
                d.x += Math.cos(nowSec * 0.9 + d.phase) * 0.30;
                if (d.y < 10) d.y = H - 10;
                if (d.x < 0) d.x = W;
                if (d.x > W) d.x = 0;
                var blink = 0.35 + 0.65 * Math.abs(Math.sin(nowSec * 2.4 + d.phase));
                ctx.fillStyle = isVolc
                    ? ('rgba(255, 130, 45, ' + (blink * 0.72) + ')')
                    : ('rgba(195, 245, 120, ' + (blink * 0.75) + ')');
                ctx.beginPath();
                ctx.arc(d.x, d.y, 1.3 + d.z * 0.6, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Storm lightning flash & jagged sky bolt
        if (wx === 'storm' && !env.isConfined) {
            var ms = performance.now();
            if (ms - _scLastLightning > 5200 && Math.random() < 0.015) {
                _scLastLightning = ms;
                _scFlashAlpha = 0.78;
                _scLightningX = 0.16 + Math.random() * 0.68;
            }
            if (flash > 0.02) {
                if (flash > 0.48) {
                    var lx = W * _scLightningX;
                    ctx.save();
                    ctx.strokeStyle = 'rgba(225, 242, 255, ' + (flash * 0.95) + ')';
                    ctx.lineWidth = 2.0;
                    ctx.shadowColor = '#b0d8ff';
                    ctx.shadowBlur = 12;
                    ctx.beginPath();
                    ctx.moveTo(lx, 0);
                    ctx.lineTo(lx - 10, H * 0.14);
                    ctx.lineTo(lx + 6, H * 0.25);
                    ctx.lineTo(lx - 8, H * 0.42);
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.fillStyle = 'rgba(215, 232, 255, ' + (flash * 0.24) + ')';
                ctx.fillRect(0, 0, W, H);
            }
        }
    }

    function _renderCampSceneFrame(nowMs) {
        if (!_scCtx || !_scState) return;
        var tier = window._valdoriaPerformanceTier || 'full';
        if (tier === 'lite' && nowMs - _scLastFrameTs < 48) {
            _scRaf = requestAnimationFrame(_renderCampSceneFrame);
            return;
        }
        _scLastFrameTs = nowMs;

        var ctx = _scCtx;
        var W = _scW;
        var H = _scH;
        var groundY = Math.round(H * 0.60);
        var nowSec = nowMs * 0.001;
        var env = _scState;

        if (_scFlashAlpha > 0) _scFlashAlpha = Math.max(0, _scFlashAlpha - 0.065);
        var flash = _scFlashAlpha;

        ctx.clearRect(0, 0, W, H);

        // 1. Multi-stop Sky Backdrop
        var skyG = ctx.createLinearGradient(0, 0, 0, groundY + 12);
        skyG.addColorStop(0, flash > 0 ? _mixHex(env.sky.skyTop, '#8fb4dc', flash * 0.35) : env.sky.skyTop);
        skyG.addColorStop(0.55, flash > 0 ? _mixHex(env.sky.skyMid, '#adc9e6', flash * 0.35) : env.sky.skyMid);
        skyG.addColorStop(1, env.sky.skyHor);
        ctx.fillStyle = skyG;
        ctx.fillRect(0, 0, W, groundY + 12);

        // 2. Stars
        if (env.sky.starVis > 0.02) {
            for (var s = 0; s < _scStars.length; s++) {
                var st = _scStars[s];
                var tw = 0.45 + 0.55 * Math.sin(nowSec * st.speed * 60 + st.phase);
                ctx.fillStyle = 'rgba(244, 238, 212, ' + (env.sky.starVis * tw) + ')';
                ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
            }
        }

        // 3. Celestial Body (Sun or Moon) + atmospheric glow
        if (env.sky.celType !== 'none') {
            var cx = W * env.sky.celX;
            var cy = H * env.sky.celY;
            var cr = env.sky.celR;
            var halo = ctx.createRadialGradient(cx, cy, cr * 0.2, cx, cy, cr * 4.5);
            var hAlpha = env.weather === 'fog' ? 0.22 : 0.42;
            halo.addColorStop(0, _rgba(env.sky.celGlow, hAlpha));
            halo.addColorStop(0.5, _rgba(env.sky.celGlow, hAlpha * 0.3));
            halo.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(cx, cy, cr * 4.5, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = env.sky.celType === 'sun' ? '#fff7d6' : '#f0ead2';
            ctx.globalAlpha = env.weather === 'fog' ? 0.35 : 0.92;
            ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
        }

        // 4. Layered Clouds
        if (!env.isConfined) {
            for (var c = 0; c < _scClouds.length; c++) {
                var cl = _scClouds[c];
                cl.x += cl.vx;
                if (cl.x - cl.w > W + 40) cl.x = -cl.w;
                var clCol = (env.weather === 'storm' || env.weather === 'rain')
                    ? 'rgba(28, 36, 48, ' + cl.op + ')'
                    : (env.period === 'night' || env.period === 'late_night')
                        ? 'rgba(34, 48, 72, ' + (cl.op * 0.7) + ')'
                        : _rgba(env.sky.hazeCol, cl.op * 0.65);
                ctx.fillStyle = clCol;
                ctx.beginPath();
                ctx.ellipse(cl.x, cl.y, cl.w * 0.45, cl.h * 0.5, 0, 0, Math.PI * 2);
                ctx.ellipse(cl.x - cl.w * 0.26, cl.y + 4, cl.w * 0.30, cl.h * 0.40, 0, 0, Math.PI * 2);
                ctx.ellipse(cl.x + cl.w * 0.26, cl.y + 3, cl.w * 0.32, cl.h * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 5. Biome Silhouette & Ground Props
        _drawBackdropLayers(ctx, W, H, groundY, env, nowSec, flash);
        _drawGroundAndCampProps(ctx, W, H, groundY, env, nowSec, env.rawOpts);

        // 6. Weather Overlay (Mist, Rain, Snow, Lightning)
        _drawWeatherParticles(ctx, W, H, groundY, env, nowSec, flash);

        // 7. Subtle dark top vignette under HUD + warm bottom transition into card drawer
        var vig = ctx.createLinearGradient(0, 0, 0, H);
        vig.addColorStop(0, 'rgba(6, 5, 4, 0.34)');
        vig.addColorStop(0.24, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(0.84, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(10, 8, 6, 0.55)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);

        _scRaf = requestAnimationFrame(_renderCampSceneFrame);
    }

    function initScene(canvas, opts) {
        if (!canvas || !canvas.getContext) return;
        destroyScene();

        opts = opts || {};
        _scCanvas = canvas;
        _scCtx = canvas.getContext('2d');
        if (!_scCtx) return;

        var rect = (canvas.parentElement && canvas.parentElement.getBoundingClientRect)
            ? canvas.parentElement.getBoundingClientRect()
            : { width: 390, height: 260 };
        _scW = Math.max(260, Math.round(rect.width || 390));
        _scH = Math.max(180, Math.round(rect.height || 260));

        var tier = window._valdoriaPerformanceTier || 'full';
        var dpr = tier === 'lite' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(_scW * dpr);
        canvas.height = Math.round(_scH * dpr);
        _scCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        _scState = _buildCampEnvPalette(opts);
        _scState.isMidRoad = !!opts.isMidRoad;
        _scState.rawOpts = opts;
        _seedSceneEntities(_scW, _scH, _scState);
        _scLastFrameTs = 0;
        _scRaf = requestAnimationFrame(_renderCampSceneFrame);
    }

    function destroyScene() {
        if (_scRaf !== null) {
            cancelAnimationFrame(_scRaf);
            _scRaf = null;
        }
        _scDrops = [];
        _scSplashes = [];
        _scStars = [];
        _scClouds = [];
        _scWisps = [];
        _scFlashAlpha = 0;
        _scCtx = null;
        _scCanvas = null;
        _scState = null;
    }

    window.CampFire = {
        init: init,
        destroy: destroy
    };

    window.CampScene = {
        init: initScene,
        destroy: destroyScene
    };

})();
