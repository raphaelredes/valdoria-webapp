/**
 * Motor 3D Tatico D&D 5e em Three.js para Lendas de Valdoria (Prototipo).
 *
 * Responsabilidades:
 *  - Terreno hexagonal procedural com elevacao real, agua, lava e obstaculos 3D
 *  - Iluminacao dinamica (Dia / Penumbra / Escuridao com tochas e Visao no Escuro)
 *  - Standees 2.5D ilustrados sobre bases 3D com voo real, sombra projetada e estado Caido
 *  - Camera tatica esferica (toque e mouse) com presets e suavizacao
 *  - Pathfinding A* hexagonal + Raycasting 3D real para Linha de Visao e Cobertura
 *  - Areas de Efeito 3D (Esfera e Cone), projeteis em arco, particulas e abalo de impacto
 */
(function (global) {
    'use strict';

    var HEX_R = 1.0;
    var HEX_W = Math.sqrt(3) * HEX_R;
    var ELEV_STEP_Y = 0.72; // cada nivel = 1,5m (5 pes)
    var FLY_UNIT_Y = ELEV_STEP_Y / 1.5;

    var EVEN_DIRS = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
    var ODD_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];

    function cellKey(c, r) {
        return c + ',' + r;
    }

    function offsetToCube(col, row) {
        var x = col - ((row - (row & 1)) >> 1);
        var z = row;
        var y = -x - z;
        return { x: x, y: y, z: z };
    }

    function hexDist(c1, r1, c2, r2) {
        var a = offsetToCube(c1, r1);
        var b = offsetToCube(c2, r2);
        return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
    }

    function getNeighbors(col, row, cols, rows) {
        var dirs = (row & 1) ? ODD_DIRS : EVEN_DIRS;
        var out = [];
        for (var i = 0; i < dirs.length; i++) {
            var nc = col + dirs[i][0];
            var nr = row + dirs[i][1];
            if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
                out.push({ col: nc, row: nr });
            }
        }
        return out;
    }

    function hexToWorld(col, row, cols, rows) {
        var x = (col + (row & 1) * 0.5 - (cols - 1) * 0.5) * HEX_W;
        var z = (row - (rows - 1) * 0.5) * 1.5 * HEX_R;
        return { x: x, z: z };
    }

    function getHexTopY(cell) {
        if (!cell) return 0;
        var base = 0.35;
        if (cell.tile === 'water' || cell.tile === 'lava') {
            return base + cell.elev * ELEV_STEP_Y - 0.08;
        }
        return base + cell.elev * ELEV_STEP_Y;
    }

    /* ── Gerador de texturas procedurais para pedra, marmore, basalto, agua e lava ── */
    function makeTerrainTexture(kind) {
        var size = 256;
        var c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        var ctx = c.getContext('2d');

        var palettes = {
            stone: { base: '#575049', dark: '#3c3631', light: '#736a60', vein: '#27221e' },
            marble: { base: '#787167', dark: '#59524a', light: '#9c9387', vein: '#c4953a' },
            rock: { base: '#5d4c3e', dark: '#3e3228', light: '#7d6856', vein: '#291f18' },
            dirt: { base: '#4a3a2b', dark: '#32261b', light: '#66513e', vein: '#241a12' },
            basalt: { base: '#2b282b', dark: '#1a171b', light: '#433e44', vein: '#64321c' },
            water: { base: '#1a4a6e', dark: '#0f2e47', light: '#3b82b6', vein: '#7dd3fc' },
            lava: { base: '#c2360c', dark: '#7c1805', light: '#fb923c', vein: '#fde047' }
        };
        var pal = palettes[kind] || palettes.stone;
        ctx.fillStyle = pal.base;
        ctx.fillRect(0, 0, size, size);

        // Textura granulada
        var seed = kind.charCodeAt(0) * 131 + 17;
        function rand() {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        }

        for (var i = 0; i < 450; i++) {
            var px = rand() * size;
            var py = rand() * size;
            var r = 1 + rand() * 5;
            ctx.fillStyle = rand() > 0.5 ? pal.dark : pal.light;
            ctx.globalAlpha = 0.14 + rand() * 0.16;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
        }

        // Lajes, rachaduras ou ondulacoes
        ctx.globalAlpha = kind === 'lava' ? 0.65 : 0.35;
        ctx.strokeStyle = pal.vein;
        ctx.lineWidth = kind === 'lava' ? 3 : 1.5;
        for (var k = 0; k < 10; k++) {
            var sx = rand() * size;
            var sy = rand() * size;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            for (var s = 0; s < 4; s++) {
                sx += (rand() - 0.5) * 70;
                sy += (rand() - 0.5) * 70;
                ctx.lineTo(sx, sy);
            }
            ctx.stroke();
        }

        if (kind === 'marble') {
            ctx.globalAlpha = 0.25;
            ctx.strokeStyle = '#c4953a';
            ctx.lineWidth = 2;
            ctx.strokeRect(18, 18, size - 36, size - 36);
        }

        ctx.globalAlpha = 1;
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    /* ── Standee 2.5D Texture (moldura heraldica + retrato WebP sem CORS) ── */
    function buildStandeeTexture(unit, onReady) {
        var W = 384;
        var H = 512;
        var c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        var ctx = c.getContext('2d');
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;

        function paintCard(img) {
            ctx.clearRect(0, 0, W, H);

            // Silhueta em arco gotico (topo arredondado + base chanfrada)
            function traceFrame(pad) {
                var x = pad;
                var y = pad;
                var w = W - pad * 2;
                var h = H - pad * 2;
                var archR = w * 0.44;
                ctx.beginPath();
                ctx.moveTo(x, y + h);
                ctx.lineTo(x, y + archR);
                ctx.quadraticCurveTo(x, y, x + w * 0.5, y);
                ctx.quadraticCurveTo(x + w, y, x + w, y + archR);
                ctx.lineTo(x + w, y + h);
                ctx.closePath();
            }

            ctx.save();
            traceFrame(10);
            ctx.clip();

            // Fundo graduado medieval
            var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
            bgGrad.addColorStop(0, unit.team === 'ally' ? '#251c14' : '#261214');
            bgGrad.addColorStop(1, '#0e0b09');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, W, H);

            if (img) {
                // Cobre todo o quadro mantendo proporcao e focando parte superior (rosto)
                var iw = img.width || 256;
                var ih = img.height || 256;
                var scale = Math.max((W - 20) / iw, (H - 42) / ih);
                var dw = iw * scale;
                var dh = ih * scale;
                var dx = (W - dw) * 0.5;
                var dy = Math.min(14, (H - 42 - dh) * 0.28);
                ctx.filter = 'brightness(1.24) contrast(1.08) saturate(1.08)';
                ctx.drawImage(img, dx, dy, dw, dh);
                ctx.filter = 'none';
            } else {
                // Fallback elegante caso imagem nao carregue
                ctx.fillStyle = unit.accent || '#c4953a';
                ctx.font = 'bold 120px Cinzel, serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(unit.name.charAt(0).toUpperCase(), W / 2, H * 0.45);
            }

            // Vinheta na base para destacar a moldura
            var vig = ctx.createLinearGradient(0, H * 0.65, 0, H);
            vig.addColorStop(0, 'rgba(10,8,6,0)');
            vig.addColorStop(1, 'rgba(10,8,6,0.92)');
            ctx.fillStyle = vig;
            ctx.fillRect(0, H * 0.65, W, H * 0.35);

            // Faixa de classe/papel discreta na base do standee
            ctx.fillStyle = unit.team === 'ally' ? '#ffe89e' : '#fca5a5';
            ctx.font = 'bold 26px Cinzel, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(unit.role.toUpperCase(), W / 2, H - 24);
            ctx.restore();

            // Moldura externa chanfrada dourada ou carmesim
            ctx.save();
            traceFrame(10);
            ctx.lineWidth = 14;
            ctx.strokeStyle = unit.team === 'ally' ? '#c4953a' : '#b91c1c';
            ctx.stroke();

            traceFrame(17);
            ctx.lineWidth = 3;
            ctx.strokeStyle = unit.team === 'ally' ? '#ffe89e' : '#fca5a5';
            ctx.stroke();

            traceFrame(5);
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#120d0a';
            ctx.stroke();
            ctx.restore();

            tex.needsUpdate = true;
            if (onReady) onReady(tex);
        }

        var portraits = global.COMBAT3D_PORTRAITS || {};
        var src = portraits[unit.portraitKey];
        if (src) {
            var im = new Image();
            im.onload = function () { paintCard(im); };
            im.onerror = function () { paintCard(null); };
            im.src = src;
        } else {
            paintCard(null);
        }
        return tex;
    }

    /* ── Classe principal do motor 3D ── */
    function Tactical3DEngine(opts) {
        this.canvas = opts.canvas;
        this.hudLayer = opts.hudLayer;
        this.onStateChange = opts.onStateChange || function () {};
        this.onLog = opts.onLog || function () {};
        this.onRollRequest = opts.onRollRequest || null;
        this.onInspectLos = opts.onInspectLos || function () {};
        this.onStatsTick = opts.onStatsTick || function () {};

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color('#120e0b');
        this.scene.fog = new THREE.FogExp2('#120e0b', 0.032);

        this.camera = new THREE.PerspectiveCamera(46, 1, 0.2, 95);

        // Estado da camera esferica
        this.cam = {
            target: new THREE.Vector3(0, 0.55, 0.15),
            desiredTarget: new THREE.Vector3(0, 0.55, 0.15),
            theta: 0.06,
            desiredTheta: 0.06,
            phi: 0.78, // ~45 graus da vertical (mostra todo o tabuleiro 8x7)
            desiredPhi: 0.78,
            radius: 17.0,
            desiredRadius: 17.0
        };

        this.textures = {
            stone: makeTerrainTexture('stone'),
            marble: makeTerrainTexture('marble'),
            rock: makeTerrainTexture('rock'),
            dirt: makeTerrainTexture('dirt'),
            basalt: makeTerrainTexture('basalt'),
            water: makeTerrainTexture('water'),
            lava: makeTerrainTexture('lava')
        };

        this.lightingMode = 'dark';
        this.darkvisionOn = false;
        this.activeTool = 'move'; // 'move' | 'attack' | 'fireball' | 'cone' | 'shove'

        this.scenario = null;
        this.units = [];
        this.activeUnitIdx = 0;
        this.roundNum = 1;
        this.selectedTargetId = null;
        this.aimedAoeHex = null;
        this.hoveredHex = null;
        this.reachableMap = {}; // key -> { cost, path }

        // Grupos Three.js
        this.worldGroup = new THREE.Group();
        this.scene.add(this.worldGroup);
        this.terrainGroup = new THREE.Group();
        this.propsGroup = new THREE.Group();
        this.unitsGroup = new THREE.Group();
        this.overlayGroup = new THREE.Group();
        this.fxGroup = new THREE.Group();
        this.worldGroup.add(this.terrainGroup, this.propsGroup, this.unitsGroup, this.overlayGroup, this.fxGroup);

        // Luzes globais
        this.hemiLight = new THREE.HemisphereLight(0xffe8c8, 0x2a1f18, 0.65);
        this.scene.add(this.hemiLight);

        this.dirLight = new THREE.DirectionalLight(0xfff0d6, 1.35);
        this.dirLight.position.set(8, 15, 7);
        this.dirLight.castShadow = true;
        this.dirLight.shadow.mapSize.width = 1024;
        this.dirLight.shadow.mapSize.height = 1024;
        this.dirLight.shadow.camera.near = 2;
        this.dirLight.shadow.camera.far = 36;
        var d = 11;
        this.dirLight.shadow.camera.left = -d;
        this.dirLight.shadow.camera.right = d;
        this.dirLight.shadow.camera.top = d;
        this.dirLight.shadow.camera.bottom = -d;
        this.dirLight.shadow.bias = -0.0008;
        this.scene.add(this.dirLight);

        // Luz de Visao no Escuro / Foco no personagem ativo
        this.darkvisionLight = new THREE.PointLight(0x93c5fd, 0, 12, 1.3);
        this.scene.add(this.darkvisionLight);

        // Luz reutilizavel para projeteis e explosoes (evita recompilar shaders em runtime)
        this.aoeFlashLight = new THREE.PointLight('#ff7b1c', 0, 14, 1.4);
        this.scene.add(this.aoeFlashLight);

        // Geometria compartilhada para particulas 3D (evita vazar GPU memory)
        this._particleGeo = new THREE.SphereGeometry(0.065, 6, 6);
        this._particleGeo.userData = { sharedParticleGeo: true };

        this.torchLights = [];
        this.flames = [];
        this.lavaTiles = [];
        this.waterTiles = [];
        this.losColliders = [];
        this.hexPickMeshes = [];
        this.hexVisuals = {}; // key -> { topMesh, ringMesh, cell }
        this.unitNodes = {};  // id -> { group, standeeMesh, baseMesh, haloRing, tetherLine, groundShadow, spellLight }
        this.unitHudEls = {}; // id -> DOM element
        this.animations = [];
        this.particles3D = [];
        this.aoePreviewGroup = new THREE.Group();
        this.losGroup = new THREE.Group();
        this.pathGroup = new THREE.Group();
        this.overlayGroup.add(this.pathGroup, this.losGroup, this.aoePreviewGroup);

        this.raycaster = new THREE.Raycaster();
        this.shakeTimer = 0;
        this.shakeIntensity = 0;
        this._fpsCount = 0;
        this._fpsTime = performance.now();
        this._lastFrame = performance.now();
        this._disposed = false;
        this._contextLost = false;

        var selfCtx = this;
        this.canvas.addEventListener('webglcontextlost', function (e) {
            e.preventDefault();
            selfCtx._contextLost = true;
        });
        this.canvas.addEventListener('webglcontextrestored', function () {
            selfCtx._contextLost = false;
            selfCtx.resize();
        });

        this._bindPointerEvents();
        this.resize();
        this._loop = this._loop.bind(this);
        requestAnimationFrame(this._loop);
    }

    Tactical3DEngine.prototype.resize = function () {
        var parent = this.canvas.parentElement;
        if (!parent) return;
        var w = Math.max(200, parent.clientWidth);
        var h = Math.max(200, parent.clientHeight);
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this._viewW = w;
        this._viewH = h;
    };

    Tactical3DEngine.prototype._disposeGroup = function (group) {
        while (group.children.length > 0) {
            var child = group.children[0];
            group.remove(child);
            if (child.traverse) {
                child.traverse(function (node) {
                    if (node.geometry && (!node.geometry.userData || !node.geometry.userData.sharedParticleGeo)) {
                        node.geometry.dispose();
                    }
                    if (node.material) {
                        var mats = Array.isArray(node.material) ? node.material : [node.material];
                        for (var i = 0; i < mats.length; i++) {
                            if (mats[i].map && mats[i].map.userData && mats[i].map.userData.ownedByUnit) {
                                mats[i].map.dispose();
                            }
                            mats[i].dispose();
                        }
                    }
                });
            }
        }
    };

    Tactical3DEngine.prototype.loadScenario = function (scenarioId) {
        var factory = global.COMBAT3D_SCENARIOS && global.COMBAT3D_SCENARIOS[scenarioId];
        if (!factory) return;
        var sc = factory();
        this.scenario = sc;
        this.units = JSON.parse(JSON.stringify(sc.units));
        for (var i = 0; i < this.units.length; i++) {
            this.units[i].moveLeft = this.units[i].moveMax;
            this.units[i].actionUsed = false;
            this.units[i].bonusUsed = false;
        }
        this.activeUnitIdx = 0;
        this.roundNum = 1;
        this.selectedTargetId = null;
        this.aimedAoeHex = null;
        this.hoveredHex = null;
        this.activeTool = 'move';
        this.lightingMode = sc.defaultLighting || 'dark';
        this.darkvisionOn = false;
        this.aoeFlashLight.intensity = 0;

        this._disposeGroup(this.terrainGroup);
        this._disposeGroup(this.propsGroup);
        this._disposeGroup(this.unitsGroup);
        this._disposeGroup(this.pathGroup);
        this._disposeGroup(this.losGroup);
        this._disposeGroup(this.aoePreviewGroup);
        this._disposeGroup(this.fxGroup);
        this.hudLayer.innerHTML = '';

        this.torchLights = [];
        this.flames = [];
        this.lavaTiles = [];
        this.waterTiles = [];
        this.losColliders = [];
        this.hexPickMeshes = [];
        this.hexVisuals = {};
        this.unitNodes = {};
        this.unitHudEls = {};
        this.animations = [];
        this.particles3D = [];

        this._buildTerrain();
        this._buildUnits();
        this.setLightingMode(this.lightingMode);
        this.setCameraPreset('tactical');
        this._recomputeReachable();
        this._syncActiveVisuals();
        this.onInspectLos(null);
        this.onLog('Cenário carregado: ' + sc.name + ' — ' + sc.subtitle + '.', 'info');
        this.onStateChange();
    };

    Tactical3DEngine.prototype._buildTerrain = function () {
        var sc = this.scenario;
        var cols = sc.cols;
        var rows = sc.rows;

        // Mesa/base escura abaixo do tabuleiro
        var baseGeo = new THREE.BoxGeometry(cols * HEX_W + 2.8, 0.8, rows * 1.5 * HEX_R + 2.6);
        var baseMat = new THREE.MeshStandardMaterial({ color: '#14100d', roughness: 0.92, metalness: 0.1 });
        var baseMesh = new THREE.Mesh(baseGeo, baseMat);
        baseMesh.position.set(0, -0.45, 0);
        baseMesh.receiveShadow = true;
        this.terrainGroup.add(baseMesh);

        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                var cell = sc.cells[cellKey(c, r)];
                var pos = hexToWorld(c, r, cols, rows);
                var topY = getHexTopY(cell);
                var colHeight = topY + 0.1;

                var sideColor = cell.elev >= 2 ? '#4d4137' : (cell.elev === 1 ? '#3f362e' : '#2d2620');
                if (cell.tile === 'basalt') sideColor = '#211d22';

                var sideMat = new THREE.MeshStandardMaterial({
                    color: sideColor,
                    roughness: 0.9,
                    metalness: 0.08
                });

                var topMatOpts = {
                    map: this.textures[cell.tile] || this.textures.stone,
                    roughness: cell.tile === 'water' ? 0.18 : (cell.tile === 'marble' ? 0.55 : 0.88),
                    metalness: cell.tile === 'water' ? 0.25 : 0.05
                };
                if (cell.tile === 'lava') {
                    topMatOpts.emissive = new THREE.Color('#ea580c');
                    topMatOpts.emissiveIntensity = 1.15;
                } else if (cell.tile === 'water') {
                    topMatOpts.emissive = new THREE.Color('#0c4a6e');
                    topMatOpts.emissiveIntensity = 0.25;
                }
                var topMat = new THREE.MeshStandardMaterial(topMatOpts);

                var hexGeo = new THREE.CylinderGeometry(HEX_R * 0.96, HEX_R * 0.985, colHeight, 6);
                var hexMesh = new THREE.Mesh(hexGeo, [sideMat, topMat, sideMat]);
                hexMesh.position.set(pos.x, colHeight * 0.5 - 0.1, pos.z);
                hexMesh.castShadow = cell.elev > 0;
                hexMesh.receiveShadow = true;
                hexMesh.userData = { col: c, row: r, type: 'hex' };
                this.terrainGroup.add(hexMesh);
                this.hexPickMeshes.push(hexMesh);

                if (cell.elev > 0 && !cell.blocksLos) {
                    // Coliders discretos apenas para degraus/penhascos altos em raycast de LoS
                    this.losColliders.push({
                        mesh: hexMesh,
                        col: c,
                        row: r,
                        cover: 99,
                        label: 'Penhasco',
                        isTerrain: true,
                        topY: topY
                    });
                }

                // Anel sutil de destaque do hex (alcance/selecao/hover)
                var ringGeo = new THREE.RingGeometry(HEX_R * 0.72, HEX_R * 0.91, 6);
                ringGeo.rotateX(-Math.PI / 2);
                ringGeo.rotateY(Math.PI / 6);
                var ringMat = new THREE.MeshBasicMaterial({
                    color: '#c4953a',
                    transparent: true,
                    opacity: 0.08,
                    side: THREE.DoubleSide,
                    depthWrite: false
                });
                var ringMesh = new THREE.Mesh(ringGeo, ringMat);
                ringMesh.position.set(pos.x, topY + 0.015, pos.z);
                this.terrainGroup.add(ringMesh);

                this.hexVisuals[cellKey(c, r)] = {
                    mesh: hexMesh,
                    ring: ringMesh,
                    cell: cell,
                    worldX: pos.x,
                    worldZ: pos.z,
                    topY: topY
                };

                if (cell.tile === 'lava') {
                    this.lavaTiles.push({ mat: topMat, phase: c * 0.9 + r * 1.3 });
                    // Pequena luz pontual em algumas celulas de lava para iluminar rochas
                    if ((c + r) % 2 === 0) {
                        var lavaLight = new THREE.PointLight('#f97316', 0.95, 5.2, 1.8);
                        lavaLight.position.set(pos.x, topY + 0.55, pos.z);
                        this.propsGroup.add(lavaLight);
                        this.torchLights.push({ light: lavaLight, baseIntensity: 0.95, phase: c + r, isLava: true });
                    }
                } else if (cell.tile === 'water') {
                    this.waterTiles.push({ mat: topMat, phase: c * 0.7 + r });
                }

                if (cell.obstacle) {
                    this._buildObstacle(cell, pos.x, topY, pos.z);
                }
            }
        }
    };

    Tactical3DEngine.prototype._buildObstacle = function (cell, wx, topY, wz) {
        var g = new THREE.Group();
        g.position.set(wx, topY, wz);
        var stoneMat = new THREE.MeshStandardMaterial({
            map: this.textures[this.scenario.biome === 'volcano' ? 'basalt' : 'stone'],
            color: '#9c9288',
            roughness: 0.85,
            metalness: 0.1
        });
        var trimMat = new THREE.MeshStandardMaterial({
            color: '#574a3c',
            roughness: 0.75,
            metalness: 0.25
        });

        if (cell.obstacle === 'pillar') {
            var plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.74, 0.26, 8), trimMat);
            plinth.position.y = 0.13;
            plinth.castShadow = true;
            plinth.receiveShadow = true;

            var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 2.15, 8), stoneMat);
            shaft.position.y = 1.32;
            shaft.castShadow = true;
            shaft.receiveShadow = true;

            var crown = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.28, 8), trimMat);
            crown.position.y = 2.42;
            crown.rotation.z = 0.08;
            crown.castShadow = true;
            crown.receiveShadow = true;

            g.add(plinth, shaft, crown);
            this.losColliders.push({
                mesh: shaft,
                col: cell.col,
                row: cell.row,
                cover: 99,
                label: 'Pilar de Pedra (Cobertura Total)'
            });
        } else if (cell.obstacle === 'wall') {
            var block = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.78, 0.46), stoneMat);
            block.position.y = 0.39;
            block.rotation.y = ((cell.col + cell.row) % 2 === 0) ? 0.12 : -0.12;
            block.castShadow = true;
            block.receiveShadow = true;

            var cap = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 0.54), trimMat);
            cap.position.y = 0.84;
            cap.rotation.y = block.rotation.y;
            cap.castShadow = true;
            cap.receiveShadow = true;

            g.add(block, cap);
            this.losColliders.push({
                mesh: block,
                col: cell.col,
                row: cell.row,
                cover: 2,
                label: 'Mureta Baixa (Meia Cobertura +2 CA)'
            });
        } else if (cell.obstacle === 'brazier') {
            var bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.35, 8), new THREE.MeshStandardMaterial({
                color: '#2b2420', roughness: 0.5, metalness: 0.7
            }));
            bowl.position.y = 0.52;
            bowl.castShadow = true;

            var legGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.52, 6);
            for (var li = 0; li < 3; li++) {
                var a = (li / 3) * Math.PI * 2;
                var leg = new THREE.Mesh(legGeo, trimMat);
                leg.position.set(Math.cos(a) * 0.28, 0.24, Math.sin(a) * 0.28);
                leg.castShadow = true;
                g.add(leg);
            }

            var ember = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({
                color: '#ff6b1a', emissive: '#ff4500', emissiveIntensity: 1.8
            }));
            ember.scale.y = 0.45;
            ember.position.y = 0.68;

            var flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 7), new THREE.MeshBasicMaterial({
                color: '#f97316', transparent: true, opacity: 0.78
            }));
            flameOuter.position.y = 0.96;

            var flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), new THREE.MeshBasicMaterial({
                color: '#fef08a', transparent: true, opacity: 0.9
            }));
            flameInner.position.y = 0.88;

            var pLight = new THREE.PointLight('#ff8c38', 2.4, 9.5, 1.5);
            pLight.position.set(0, 1.25, 0);
            pLight.castShadow = true;
            pLight.shadow.mapSize.width = 512;
            pLight.shadow.mapSize.height = 512;
            pLight.shadow.bias = -0.002;

            g.add(bowl, ember, flameOuter, flameInner, pLight);
            this.torchLights.push({ light: pLight, baseIntensity: 2.4, phase: cell.col * 2.1 + cell.row, isLava: false });
            this.flames.push({ outer: flameOuter, inner: flameInner, phase: cell.col + cell.row * 1.7 });
            this.losColliders.push({
                mesh: bowl,
                col: cell.col,
                row: cell.row,
                cover: 2,
                label: 'Braseiro (Meia Cobertura +2 CA)'
            });
        }

        this.propsGroup.add(g);
    };

    Tactical3DEngine.prototype._buildUnits = function () {
        var sc = this.scenario;

        for (var i = 0; i < sc.units.length; i++) {
            var u = this.units[i];
            var hv = this.hexVisuals[cellKey(u.col, u.row)];
            var baseRadius = u.size === 'large' ? 0.76 : (u.size === 'small' ? 0.40 : 0.50);
            var standW = u.size === 'large' ? 1.55 : (u.size === 'small' ? 0.95 : 1.14);
            var standH = u.size === 'large' ? 2.08 : (u.size === 'small' ? 1.32 : 1.54);

            var root = new THREE.Group();
            root.position.set(hv.worldX, hv.topY + u.flyMeters * FLY_UNIT_Y, hv.worldZ);

            // Base 3D metalica/pedra
            var baseGeo = new THREE.CylinderGeometry(baseRadius * 0.92, baseRadius, 0.16, 24);
            var baseMat = new THREE.MeshStandardMaterial({
                color: '#201914',
                roughness: 0.45,
                metalness: 0.65
            });
            var baseMesh = new THREE.Mesh(baseGeo, baseMat);
            baseMesh.position.y = 0.08;
            baseMesh.castShadow = true;
            baseMesh.receiveShadow = true;

            var rimGeo = new THREE.TorusGeometry(baseRadius * 0.95, 0.04, 8, 28);
            rimGeo.rotateX(Math.PI / 2);
            var rimMat = new THREE.MeshStandardMaterial({
                color: u.team === 'ally' ? '#c4953a' : '#dc2626',
                emissive: u.team === 'ally' ? '#7a5818' : '#7f1d1d',
                emissiveIntensity: 0.45,
                roughness: 0.3,
                metalness: 0.8
            });
            var rimMesh = new THREE.Mesh(rimGeo, rimMat);
            rimMesh.position.y = 0.16;

            // Standee 2.5D ilustrado
            var tex = buildStandeeTexture(u);
            tex.userData.ownedByUnit = true;
            var cardGeo = new THREE.PlaneGeometry(standW, standH);
            cardGeo.translate(0, standH * 0.5 + 0.14, 0);
            var cardMat = new THREE.MeshStandardMaterial({
                map: tex,
                emissive: new THREE.Color('#ffffff'),
                emissiveMap: tex,
                emissiveIntensity: 0.46,
                transparent: true,
                alphaTest: 0.35,
                side: THREE.DoubleSide,
                roughness: 0.55,
                metalness: 0.12
            });
            var cardMesh = new THREE.Mesh(cardGeo, cardMat);
            cardMesh.castShadow = true;
            cardMesh.receiveShadow = true;
            cardMesh.userData = { type: 'unit', unitId: u.id };

            // Anel luminoso de turno ativo
            var haloGeo = new THREE.RingGeometry(baseRadius * 1.06, baseRadius * 1.24, 24);
            haloGeo.rotateX(-Math.PI / 2);
            var haloMat = new THREE.MeshBasicMaterial({
                color: '#ffd680',
                transparent: true,
                opacity: 0,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            var haloRing = new THREE.Mesh(haloGeo, haloMat);
            haloRing.position.y = 0.03;

            root.add(baseMesh, rimMesh, cardMesh, haloRing);

            // Magia Luz do Clerigo
            var spellLight = null;
            if (u.spellLight) {
                spellLight = new THREE.PointLight('#fff3c4', 2.1, 8.5, 1.4);
                spellLight.position.set(0, 1.35, 0);
                root.add(spellLight);
            }

            // Marcador de solo + linha vertical quando voando
            var groundMarker = new THREE.Group();
            groundMarker.position.set(hv.worldX, hv.topY + 0.02, hv.worldZ);
            var gShadow = new THREE.Mesh(
                new THREE.CircleGeometry(baseRadius * 0.85, 20),
                new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.38, depthWrite: false })
            );
            gShadow.rotation.x = -Math.PI / 2;
            var gRing = new THREE.Mesh(
                new THREE.RingGeometry(baseRadius * 0.85, baseRadius * 1.0, 20),
                new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
            );
            gRing.rotation.x = -Math.PI / 2;
            var tetherGeo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(0, Math.max(0.01, u.flyMeters * FLY_UNIT_Y), 0)
            ]);
            var tetherLine = new THREE.Line(
                tetherGeo,
                new THREE.LineDashedMaterial({ color: '#38bdf8', dashSize: 0.16, gapSize: 0.12, transparent: true, opacity: 0.7 })
            );
            tetherLine.computeLineDistances();
            groundMarker.add(gShadow, gRing, tetherLine);
            groundMarker.visible = u.flyMeters > 0;

            this.unitsGroup.add(root, groundMarker);
            this.unitNodes[u.id] = {
                group: root,
                cardMesh: cardMesh,
                baseMesh: baseMesh,
                rimMesh: rimMesh,
                haloRing: haloRing,
                groundMarker: groundMarker,
                tetherLine: tetherLine,
                spellLight: spellLight,
                standH: standH,
                baseRadius: baseRadius
            };

            // HUD 2D projetado (barra de HP, nome, altitude)
            var el = document.createElement('div');
            el.className = 'unit-hud-tag ' + (u.team === 'ally' ? 'ally' : 'enemy');
            el.innerHTML =
                '<div class="uh-badges">' +
                '<span class="uh-ac" title="Classe de Armadura"></span>' +
                '<span class="uh-alt" style="display:none"></span>' +
                '</div>' +
                '<div class="uh-name"></div>' +
                '<div class="uh-hpbar"><div class="uh-hpfill"></div><span class="uh-hptxt"></span></div>';
            el.querySelector('.uh-ac').textContent = String(u.ac);
            el.querySelector('.uh-name').textContent = u.name;
            this.hudLayer.appendChild(el);
            this.unitHudEls[u.id] = el;
            this._refreshUnitHud(u);
        }
    };

    Tactical3DEngine.prototype._refreshUnitHud = function (u) {
        var el = this.unitHudEls[u.id];
        if (!el) return;
        var dead = u.hp <= 0;
        el.classList.toggle('dead', dead);
        var pct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
        var fill = el.querySelector('.uh-hpfill');
        var txt = el.querySelector('.uh-hptxt');
        var alt = el.querySelector('.uh-alt');
        if (fill) {
            fill.style.width = pct + '%';
            fill.style.background = pct > 50 ? '#34d399' : (pct > 25 ? '#fbbf24' : '#ef4444');
        }
        if (txt) txt.textContent = u.hp + '/' + u.maxHp;
        var cell = this.scenario.cells[cellKey(u.col, u.row)];
        var totalAlt = (cell ? cell.elev * 1.5 : 0) + (u.flyMeters || 0);
        if (alt) {
            if (u.flyMeters > 0) {
                alt.style.display = 'inline-block';
                alt.textContent = 'VOO +' + totalAlt.toFixed(1).replace('.0', '') + 'm';
                alt.className = 'uh-alt fly';
            } else if (cell && cell.elev > 0) {
                alt.style.display = 'inline-block';
                alt.textContent = '+' + (cell.elev * 1.5).toFixed(1).replace('.0', '') + 'm';
                alt.className = 'uh-alt elev';
            } else {
                alt.style.display = 'none';
            }
        }
    };

    Tactical3DEngine.prototype.getActiveUnit = function () {
        return this.units[this.activeUnitIdx] || null;
    };

    Tactical3DEngine.prototype.getUnitById = function (id) {
        for (var i = 0; i < this.units.length; i++) {
            if (this.units[i].id === id) return this.units[i];
        }
        return null;
    };

    Tactical3DEngine.prototype.getUnitAtHex = function (col, row, excludeId, includeCorpse) {
        for (var i = 0; i < this.units.length; i++) {
            var u = this.units[i];
            if (u.id === excludeId || u.col !== col || u.row !== row) continue;
            var isCorpse = !!(u.isDead || (u.team === 'enemy' && u.hp <= 0));
            if (includeCorpse || !isCorpse) return u;
        }
        return null;
    };

    Tactical3DEngine.prototype.setLightingMode = function (mode) {
        this.lightingMode = mode;
        var isVolcano = this.scenario && this.scenario.biome === 'volcano';
        if (mode === 'day') {
            this.scene.background.set('#222a33');
            this.scene.fog.color.set('#222a33');
            this.scene.fog.density = 0.015;
            this.hemiLight.color.set('#fff9ec');
            this.hemiLight.groundColor.set('#5c4b3c');
            this.hemiLight.intensity = 1.05;
            this.dirLight.color.set('#fff5e0');
            this.dirLight.intensity = 1.85;
        } else if (mode === 'dusk') {
            this.scene.background.set(isVolcano ? '#1b0f0c' : '#181824');
            this.scene.fog.color.set(isVolcano ? '#1b0f0c' : '#181824');
            this.scene.fog.density = 0.026;
            this.hemiLight.color.set(isVolcano ? '#fdba74' : '#a5b4fc');
            this.hemiLight.groundColor.set('#2a1d17');
            this.hemiLight.intensity = 0.58;
            this.dirLight.color.set(isVolcano ? '#fb923c' : '#f59e0b');
            this.dirLight.intensity = 0.85;
        } else {
            // dark (masmorra / noite com tochas)
            this.scene.background.set('#0b0908');
            this.scene.fog.color.set('#0b0908');
            this.scene.fog.density = 0.042;
            this.hemiLight.color.set('#64748b');
            this.hemiLight.groundColor.set('#14100d');
            this.hemiLight.intensity = 0.24;
            this.dirLight.color.set('#93c5fd');
            this.dirLight.intensity = 0.22;
        }
        this._syncDarkvision();
        this.onStateChange();
    };

    Tactical3DEngine.prototype.toggleDarkvision = function () {
        this.darkvisionOn = !this.darkvisionOn;
        this._syncDarkvision();
        this.onLog(
            this.darkvisionOn
                ? 'Visão no Escuro (18 m) ativada ao redor do personagem ativo.'
                : 'Visão no Escuro desativada — usando apenas fontes reais de luz.',
            'info'
        );
        this.onStateChange();
    };

    Tactical3DEngine.prototype._syncDarkvision = function () {
        var u = this.getActiveUnit();
        if (!u || !this.darkvisionOn) {
            this.darkvisionLight.intensity = 0;
            return;
        }
        var node = this.unitNodes[u.id];
        if (node) {
            this.darkvisionLight.position.set(
                node.group.position.x,
                node.group.position.y + 1.8,
                node.group.position.z
            );
        }
        this.darkvisionLight.intensity = this.lightingMode === 'dark' ? 2.1 : 0.75;
    };

    Tactical3DEngine.prototype.setCameraPreset = function (preset) {
        var narrow = (this.camera.aspect || 0.8) < 0.95;
        if (preset === 'tactical') {
            this.cam.desiredTheta = 0.06;
            this.cam.desiredPhi = 0.78;
            this.cam.desiredRadius = narrow ? 17.0 : 14.8;
            this.cam.desiredTarget.set(0, 0.55, 0.15);
        } else if (preset === 'low') {
            this.cam.desiredTheta = -0.25;
            this.cam.desiredPhi = 1.14;
            this.cam.desiredRadius = narrow ? 12.2 : 10.8;
            var u = this.getActiveUnit();
            if (u && this.unitNodes[u.id]) {
                var p = this.unitNodes[u.id].group.position;
                this.cam.desiredTarget.set(p.x, p.y + 0.85, p.z - 0.8);
            }
        } else if (preset === 'top') {
            this.cam.desiredTheta = 0.0;
            this.cam.desiredPhi = 0.34;
            this.cam.desiredRadius = narrow ? 17.5 : 15.2;
            this.cam.desiredTarget.set(0, 0.4, 0.0);
        } else if (preset === 'focus') {
            var au = this.getActiveUnit();
            if (au && this.unitNodes[au.id]) {
                var ap = this.unitNodes[au.id].group.position;
                this.cam.desiredTarget.set(ap.x, ap.y + 0.85, ap.z);
                this.cam.desiredRadius = 10.5;
            }
        }
    };

    Tactical3DEngine.prototype.zoomBy = function (delta) {
        this.cam.desiredRadius = Math.max(6.5, Math.min(22, this.cam.desiredRadius + delta));
    };

    Tactical3DEngine.prototype.setTool = function (tool) {
        this.activeTool = tool;
        this.aimedAoeHex = null;
        this._disposeGroup(this.pathGroup);
        this._disposeGroup(this.losGroup);
        this._disposeGroup(this.aoePreviewGroup);
        this._recomputeReachable();
        this._syncHexHighlights();
        if (tool === 'attack' || tool === 'shove') {
            var target = this._findBestAutoTarget();
            if (target) this.inspectTarget(target.id);
        } else if (tool === 'fireball' || tool === 'cone') {
            var autoTarget = this._findBestAutoTarget();
            if (autoTarget) {
                this.aimedAoeHex = { col: autoTarget.col, row: autoTarget.row };
                this._updateAoePreview(autoTarget.col, autoTarget.row);
            } else {
                this.onInspectLos(null);
            }
        } else {
            this.onInspectLos(null);
        }
        this.onStateChange();
    };

    Tactical3DEngine.prototype._findBestAutoTarget = function () {
        var u = this.getActiveUnit();
        if (!u) return null;
        var best = null;
        var bestD = 999;
        for (var i = 0; i < this.units.length; i++) {
            var cand = this.units[i];
            if (cand.hp <= 0 || cand.team === u.team) continue;
            var d = hexDist(u.col, u.row, cand.col, cand.row);
            if (d < bestD) {
                bestD = d;
                best = cand;
            }
        }
        return best;
    };

    /* ── Pathfinding A* / Dijkstra hexagonal com custo de altura e terreno dificil ── */
    Tactical3DEngine.prototype._recomputeReachable = function () {
        this.reachableMap = {};
        var u = this.getActiveUnit();
        if (!u || u.hp <= 0) return;

        var sc = this.scenario;
        var startKey = cellKey(u.col, u.row);
        var bestCost = {};
        bestCost[startKey] = 0;
        var prev = {};
        var queue = [{ col: u.col, row: u.row, cost: 0 }];

        while (queue.length > 0) {
            queue.sort(function (a, b) { return a.cost - b.cost; });
            var cur = queue.shift();
            var curKey = cellKey(cur.col, cur.row);
            if (cur.cost > bestCost[curKey]) continue;

            var curCell = sc.cells[curKey];
            var nbrs = getNeighbors(cur.col, cur.row, sc.cols, sc.rows);
            for (var i = 0; i < nbrs.length; i++) {
                var nb = nbrs[i];
                var nKey = cellKey(nb.col, nb.row);
                var nCell = sc.cells[nKey];
                if (!nCell || nCell.blocksMove) continue;
                var occU = this.getUnitAtHex(nb.col, nb.row, u.id, false);
                var isHostileAlive = occU && occU.team !== u.team && occU.hp > 0;
                if (isHostileAlive) continue;

                // Se nao estiver voando, nao escala degrau > 1 nivel de uma vez sem salto/rampa
                var elevDiff = nCell.elev - curCell.elev;
                if (u.flyMeters <= 0 && elevDiff > 1) continue;

                var hasCorpseHere = !!this.getUnitAtHex(nb.col, nb.row, u.id, true);
                var stepCost = 1.5;
                if (u.flyMeters <= 0) {
                    if (nCell.difficult || occU || hasCorpseHere) stepCost += 1.5;
                    if (elevDiff > 0) stepCost += 1.5;
                } else if (occU) {
                    stepCost += 1.5;
                }
                var nextCost = cur.cost + stepCost;
                if (nextCost > u.moveLeft + 0.01) continue;

                if (bestCost[nKey] === undefined || nextCost < bestCost[nKey]) {
                    bestCost[nKey] = nextCost;
                    prev[nKey] = curKey;
                    queue.push({ col: nb.col, row: nb.row, cost: nextCost });
                }
            }
        }

        for (var k in bestCost) {
            if (k === startKey) continue;
            var kParts = k.split(',');
            if (this.getUnitAtHex(parseInt(kParts[0], 10), parseInt(kParts[1], 10), u.id, false)) continue;
            var path = [];
            var trace = k;
            while (trace && trace !== startKey) {
                var parts = trace.split(',');
                path.unshift({ col: parseInt(parts[0], 10), row: parseInt(parts[1], 10) });
                trace = prev[trace];
            }
            this.reachableMap[k] = { cost: bestCost[k], path: path };
        }
    };

    Tactical3DEngine.prototype._syncHexHighlights = function () {
        var u = this.getActiveUnit();
        var showMove = this.activeTool === 'move' && u && u.hp > 0;
        for (var k in this.hexVisuals) {
            var hv = this.hexVisuals[k];
            var mat = hv.ring.material;
            if (this.hoveredHex && k === cellKey(this.hoveredHex.col, this.hoveredHex.row)) {
                mat.color.set('#ffe89e');
                mat.opacity = 0.72;
            } else if (u && k === cellKey(u.col, u.row)) {
                mat.color.set('#fbbf24');
                mat.opacity = 0.55;
            } else if (showMove && this.reachableMap[k]) {
                var moveCol = hv.cell.hazard === 'lava' ? '#f97316' : (u.team === 'enemy' ? '#f59e0b' : '#34d399');
                mat.color.set(moveCol);
                mat.opacity = 0.36;
            } else {
                mat.color.set('#c4953a');
                mat.opacity = 0.08;
            }
        }
    };

    Tactical3DEngine.prototype._syncActiveVisuals = function () {
        var au = this.getActiveUnit();
        for (var i = 0; i < this.units.length; i++) {
            var u = this.units[i];
            var node = this.unitNodes[u.id];
            var hud = this.unitHudEls[u.id];
            if (!node) continue;
            var isAct = au && au.id === u.id && u.hp > 0;
            node.haloRing.material.opacity = isAct ? 0.85 : 0;
            node.cardMesh.rotation.x = u.prone ? -Math.PI * 0.38 : 0;
            if (u.hp <= 0) {
                node.cardMesh.rotation.x = -Math.PI * 0.45;
                node.cardMesh.material.opacity = 0.45;
            } else {
                node.cardMesh.material.opacity = 1;
            }
            if (hud) hud.classList.toggle('active-turn', !!isAct);
        }
        this._syncDarkvision();
        this._syncHexHighlights();
    };

    /* ── Raycasting 3D real de Linha de Visao e Cobertura ── */
    Tactical3DEngine.prototype.evaluateLineOfSight = function (attacker, target) {
        var aNode = this.unitNodes[attacker.id];
        var tNode = this.unitNodes[target.id];
        if (!aNode || !tNode) return null;

        var aPos = aNode.group.position;
        var tPos = tNode.group.position;
        var eyeY = aPos.y + aNode.standH * 0.76;
        var origin = new THREE.Vector3(aPos.x, eyeY, aPos.z);

        var tOff = tNode.baseRadius * 0.42;
        var samplePoints = [
            new THREE.Vector3(tPos.x, tPos.y + tNode.standH * 0.56, tPos.z),
            new THREE.Vector3(tPos.x, tPos.y + tNode.standH * 0.84, tPos.z),
            new THREE.Vector3(tPos.x - tOff, tPos.y + tNode.standH * 0.52, tPos.z),
            new THREE.Vector3(tPos.x + tOff, tPos.y + tNode.standH * 0.52, tPos.z),
            new THREE.Vector3(tPos.x, tPos.y + tNode.standH * 0.30, tPos.z)
        ];

        var colliderMeshes = [];
        var meshToInfo = {};
        for (var i = 0; i < this.losColliders.length; i++) {
            var lc = this.losColliders[i];
            // Ignora a coluna propria em que o atacante ou alvo esta pisando
            if (lc.isTerrain && ((lc.col === attacker.col && lc.row === attacker.row) || (lc.col === target.col && lc.row === target.row))) {
                continue;
            }
            colliderMeshes.push(lc.mesh);
            meshToInfo[lc.mesh.uuid] = lc;
        }

        var blockedCount = 0;
        var maxCover = 0;
        var blockerLabel = null;
        var firstHitPoint = null;

        for (var s = 0; s < samplePoints.length; s++) {
            var tp = samplePoints[s];
            var dir = tp.clone().sub(origin);
            var dist = dir.length();
            dir.normalize();
            this.raycaster.set(origin, dir);
            this.raycaster.near = 0.05;
            this.raycaster.far = Math.max(0.1, dist - 0.12);
            var hits = this.raycaster.intersectObjects(colliderMeshes, false);
            if (hits.length > 0) {
                blockedCount++;
                var info = meshToInfo[hits[0].object.uuid];
                if (info) {
                    if (info.cover > maxCover) {
                        maxCover = info.cover;
                        blockerLabel = info.label;
                    }
                    if (!firstHitPoint) firstHitPoint = hits[0].point.clone();
                }
            }
        }

        var coverAc = 0;
        var status = 'clear';
        var label = 'Linha de Visão Livre';
        if (blockedCount >= 5) {
            coverAc = 99;
            status = 'blocked';
            label = 'Bloqueado (' + (blockerLabel || 'Obstáculo') + ')';
        } else if (blockedCount >= 3 || maxCover >= 5) {
            coverAc = 5;
            status = 'three_quarters';
            label = 'Cobertura 3/4 (+5 CA)';
        } else if (blockedCount >= 1) {
            coverAc = 2;
            status = 'half';
            label = 'Meia Cobertura (+2 CA)';
        }

        var hDist = hexDist(attacker.col, attacker.row, target.col, target.row) * 1.5;
        var aAlt = (this.scenario.cells[cellKey(attacker.col, attacker.row)].elev * 1.5) + (attacker.flyMeters || 0);
        var tAlt = (this.scenario.cells[cellKey(target.col, target.row)].elev * 1.5) + (target.flyMeters || 0);
        var dAlt = aAlt - tAlt;
        var dist3d = Math.max(hDist, Math.abs(dAlt));
        var highGround = dAlt >= 1.5;

        return {
            origin: origin,
            targetPoint: samplePoints[0],
            hitPoint: firstHitPoint,
            status: status,
            coverAc: coverAc,
            label: label,
            distMeters: dist3d,
            deltaAlt: dAlt,
            highGround: highGround,
            inRange: dist3d <= attacker.rangeMeters + 0.05
        };
    };

    Tactical3DEngine.prototype.inspectTarget = function (targetId) {
        var attacker = this.getActiveUnit();
        var target = this.getUnitById(targetId);
        this.selectedTargetId = targetId;
        this._disposeGroup(this.losGroup);
        if (!attacker || !target || target.hp <= 0) {
            this.onInspectLos(null);
            return;
        }
        var los = this.evaluateLineOfSight(attacker, target);
        if (!los) return;

        var color = los.status === 'blocked' ? '#ef4444' : (los.status === 'clear' ? '#34d399' : '#f59e0b');
        var endPt = los.status === 'blocked' && los.hitPoint ? los.hitPoint : los.targetPoint;

        var pts;
        if (attacker.rangeMeters > 2 && los.status !== 'blocked') {
            var mid = los.origin.clone().lerp(endPt, 0.5);
            mid.y += Math.min(2.2, los.origin.distanceTo(endPt) * 0.2);
            var curve = new THREE.QuadraticBezierCurve3(los.origin, mid, endPt);
            pts = curve.getPoints(20);
        } else {
            pts = [los.origin, endPt];
        }

        var lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        var lineMat = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.92 });
        this.losGroup.add(new THREE.Line(lineGeo, lineMat));

        var markerMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 10, 10),
            new THREE.MeshBasicMaterial({ color: color })
        );
        markerMesh.position.copy(endPt);
        this.losGroup.add(markerMesh);

        this.onInspectLos({ attacker: attacker, target: target, los: los });
    };

    /* ── Preview 3D de AoE (Esfera 3m ou Cone 4,5m) ── */
    Tactical3DEngine.prototype._updateAoePreview = function (col, row) {
        this._disposeGroup(this.aoePreviewGroup);
        if (this.activeTool !== 'fireball' && this.activeTool !== 'cone') return;
        var hv = this.hexVisuals[cellKey(col, row)];
        var u = this.getActiveUnit();
        if (!hv || !u) return;

        var affected = [];
        if (this.activeTool === 'fireball') {
            var radiusWorld = 3.15; // ~2 hexes (3m de raio na escala da arena)
            var sphere = new THREE.Mesh(
                new THREE.SphereGeometry(radiusWorld, 24, 18),
                new THREE.MeshBasicMaterial({
                    color: '#f97316', transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide
                })
            );
            sphere.position.set(hv.worldX, hv.topY + 0.2, hv.worldZ);
            var wire = new THREE.Mesh(
                new THREE.RingGeometry(radiusWorld - 0.08, radiusWorld, 36),
                new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
            );
            wire.rotation.x = -Math.PI / 2;
            wire.position.set(hv.worldX, hv.topY + 0.05, hv.worldZ);
            this.aoePreviewGroup.add(sphere, wire);

            for (var i = 0; i < this.units.length; i++) {
                var cand = this.units[i];
                if (cand.hp <= 0) continue;
                var cPos = this.unitNodes[cand.id].group.position;
                if (cPos.distanceTo(sphere.position) <= radiusWorld + 0.35) {
                    affected.push(cand);
                }
            }
        } else if (this.activeTool === 'cone') {
            var auPos = this.unitNodes[u.id].group.position;
            var dir = new THREE.Vector3(hv.worldX - auPos.x, 0, hv.worldZ - auPos.z);
            if (dir.lengthSq() < 0.01) dir.set(0, 0, -1);
            dir.normalize();
            var coneLen = 4.6;
            var coneRad = 2.2;
            var coneGeo = new THREE.ConeGeometry(coneRad, coneLen, 20, 1, true);
            coneGeo.translate(0, -coneLen * 0.5, 0);
            coneGeo.rotateX(Math.PI / 2);
            var coneMesh = new THREE.Mesh(
                coneGeo,
                new THREE.MeshBasicMaterial({
                    color: '#fb923c', transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false
                })
            );
            coneMesh.position.set(auPos.x, auPos.y + 0.9, auPos.z);
            coneMesh.lookAt(auPos.x + dir.x * 5, auPos.y + 0.9, auPos.z + dir.z * 5);
            this.aoePreviewGroup.add(coneMesh);

            for (var j = 0; j < this.units.length; j++) {
                var cu = this.units[j];
                if (cu.hp <= 0 || cu.id === u.id) continue;
                var toU = this.unitNodes[cu.id].group.position.clone().sub(auPos);
                toU.y = 0;
                var dLen = toU.length();
                if (dLen <= coneLen && dLen > 0.1) {
                    var cosAng = toU.normalize().dot(dir);
                    if (cosAng >= 0.72) affected.push(cu);
                }
            }
        }

        // Destaca no console/log quantos alvos estao dentro (e avisa fogo amigo!)
        this._lastAoeAffected = affected;
        this.onInspectLos({ aoe: true, tool: this.activeTool, affected: affected });
    };

    Tactical3DEngine.prototype._drawPathPreview = function (col, row) {
        this._disposeGroup(this.pathGroup);
        var entry = this.reachableMap[cellKey(col, row)];
        var u = this.getActiveUnit();
        if (!entry || !u) return;

        var pts = [];
        var startHv = this.hexVisuals[cellKey(u.col, u.row)];
        pts.push(new THREE.Vector3(startHv.worldX, startHv.topY + u.flyMeters * FLY_UNIT_Y + 0.12, startHv.worldZ));
        for (var i = 0; i < entry.path.length; i++) {
            var p = entry.path[i];
            var hv = this.hexVisuals[cellKey(p.col, p.row)];
            pts.push(new THREE.Vector3(hv.worldX, hv.topY + u.flyMeters * FLY_UNIT_Y + 0.12, hv.worldZ));
        }
        var geo = new THREE.BufferGeometry().setFromPoints(pts);
        var mat = new THREE.LineBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.9 });
        this.pathGroup.add(new THREE.Line(geo, mat));
    };

    /* ── Acoes interativas no tabuleiro ── */
    Tactical3DEngine.prototype.confirmCurrentTarget = function () {
        var u = this.getActiveUnit();
        if (!u || u.hp <= 0) return;
        if ((this.activeTool === 'fireball' || this.activeTool === 'cone') && this.aimedAoeHex) {
            this.executeAoeCast(u, this.aimedAoeHex.col, this.aimedAoeHex.row, this.activeTool);
            return;
        }
        if ((this.activeTool === 'attack' || this.activeTool === 'shove') && this.selectedTargetId) {
            var target = this.getUnitById(this.selectedTargetId);
            if (target && target.hp > 0 && target.team !== u.team) {
                if (this.activeTool === 'attack') this.executeAttack(u, target);
                else this.executeShove(u, target);
            }
        }
    };

    Tactical3DEngine.prototype.handleHexClick = function (col, row, pointerType) {
        var u = this.getActiveUnit();
        if (!u || u.hp <= 0) return;
        var isTouch = pointerType === 'touch';

        // Se clicou num inimigo ou unidade durante Ataque / Empurrao
        var unitOnHex = this.getUnitAtHex(col, row);
        if (this.activeTool === 'attack') {
            if (unitOnHex && unitOnHex.team !== u.team) {
                if (isTouch && this.selectedTargetId !== unitOnHex.id) {
                    this.inspectTarget(unitOnHex.id);
                    return;
                }
                this.inspectTarget(unitOnHex.id);
                this.executeAttack(u, unitOnHex);
            } else {
                this.onLog('Selecione um inimigo para atacar.', 'warn');
            }
            return;
        }

        if (this.activeTool === 'shove') {
            if (unitOnHex && unitOnHex.team !== u.team) {
                if (isTouch && this.selectedTargetId !== unitOnHex.id) {
                    this.inspectTarget(unitOnHex.id);
                    return;
                }
                this.inspectTarget(unitOnHex.id);
                this.executeShove(u, unitOnHex);
            } else {
                this.onLog('Empurrão exige um alvo adjacente (1,5 m).', 'warn');
            }
            return;
        }

        if (this.activeTool === 'fireball' || this.activeTool === 'cone') {
            var sameAoe = this.aimedAoeHex && this.aimedAoeHex.col === col && this.aimedAoeHex.row === row;
            if (isTouch && !sameAoe) {
                this.aimedAoeHex = { col: col, row: row };
                this._updateAoePreview(col, row);
                return;
            }
            this.aimedAoeHex = { col: col, row: row };
            this._updateAoePreview(col, row);
            this.executeAoeCast(u, col, row, this.activeTool);
            return;
        }

        // Modo movimento
        if (unitOnHex && unitOnHex.id !== u.id) {
            if (unitOnHex.team !== u.team) {
                this.inspectTarget(unitOnHex.id);
                this.onLog('Inspecionando ' + unitOnHex.name + ' (troque para Atacar para golpear).', 'info');
            }
            return;
        }

        var entry = this.reachableMap[cellKey(col, row)];
        if (!entry) {
            this.onLog('Hexágono fora do alcance de movimento (' + u.moveLeft.toFixed(1).replace('.0', '') + ' m restantes).', 'warn');
            return;
        }

        this._animateUnitMove(u, entry.path, entry.cost);
    };

    Tactical3DEngine.prototype._animateUnitMove = function (u, path, cost) {
        if (!path || path.length === 0) return;
        var self = this;
        var node = this.unitNodes[u.id];
        u.moveLeft = Math.max(0, u.moveLeft - cost);
        this._disposeGroup(this.pathGroup);

        var waypoints = [];
        for (var i = 0; i < path.length; i++) {
            var hv = this.hexVisuals[cellKey(path[i].col, path[i].row)];
            waypoints.push({
                col: path[i].col,
                row: path[i].row,
                x: hv.worldX,
                y: hv.topY + u.flyMeters * FLY_UNIT_Y,
                z: hv.worldZ,
                groundY: hv.topY,
                cell: hv.cell
            });
        }

        var stepIdx = 0;
        var stepStart = performance.now();
        var stepDur = 210;
        var fromPos = node.group.position.clone();

        this.animations.push({
            update: function (now) {
                var wp = waypoints[stepIdx];
                var t = Math.min(1, (now - stepStart) / stepDur);
                var ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                var cx = fromPos.x + (wp.x - fromPos.x) * ease;
                var cz = fromPos.z + (wp.z - fromPos.z) * ease;
                var cy = fromPos.y + (wp.y - fromPos.y) * ease + Math.sin(t * Math.PI) * 0.22;
                node.group.position.set(cx, cy, cz);
                node.groundMarker.position.set(cx, wp.groundY + 0.02, cz);

                if (t >= 1) {
                    u.col = wp.col;
                    u.row = wp.row;
                    fromPos.set(wp.x, wp.y, wp.z);
                    stepIdx++;
                    stepStart = now;

                    if (wp.cell && wp.cell.hazard === 'lava' && u.flyMeters <= 0) {
                        self._applyDamage(u, 7, 'fogo (lava)', '#fb923c');
                    }

                    if (u.hp <= 0 || stepIdx >= waypoints.length) {
                        self._refreshUnitHud(u);
                        self._recomputeReachable();
                        self._syncActiveVisuals();
                        self.onLog(
                            u.hp <= 0
                                ? u.name + ' tombou sobre a lava!'
                                : u.name + ' moveu ' + cost.toFixed(1).replace('.0', '') + ' m.',
                            u.hp <= 0 ? 'warn' : 'move'
                        );
                        self.onStateChange();
                        return true;
                    }
                }
                return false;
            }
        });
    };

    Tactical3DEngine.prototype.toggleFlightActive = function () {
        var u = this.getActiveUnit();
        if (!u) return;
        u.flyMeters = u.flyMeters > 0 ? 0 : 4.5;
        var hv = this.hexVisuals[cellKey(u.col, u.row)];
        var node = this.unitNodes[u.id];
        var targetY = hv.topY + u.flyMeters * FLY_UNIT_Y;
        var startY = node.group.position.y;
        var startT = performance.now();
        var self = this;

        node.groundMarker.visible = u.flyMeters > 0;
        var posArr = node.tetherLine.geometry.attributes.position.array;
        posArr[4] = Math.max(0.01, u.flyMeters * FLY_UNIT_Y);
        node.tetherLine.geometry.attributes.position.needsUpdate = true;
        node.tetherLine.computeLineDistances();

        this.animations.push({
            update: function (now) {
                var t = Math.min(1, (now - startT) / 420);
                var ease = 1 - Math.pow(1 - t, 3);
                node.group.position.y = startY + (targetY - startY) * ease;
                if (t >= 1) {
                    self._refreshUnitHud(u);
                    self._recomputeReachable();
                    self._syncActiveVisuals();
                    self.onLog(
                        u.flyMeters > 0
                            ? u.name + ' alçou voo a +4,5 m acima do terreno!'
                            : u.name + ' pousou no terreno.',
                        'info'
                    );
                    self.onStateChange();
                    return true;
                }
                return false;
            }
        });
    };

    Tactical3DEngine.prototype.toggleProneActive = function () {
        var u = this.getActiveUnit();
        if (!u) return;
        u.prone = !u.prone;
        this._syncActiveVisuals();
        this.onLog(u.name + (u.prone ? ' ficou Caído (ataques corpo a corpo têm vantagem).' : ' levantou-se.'), 'info');
        this.onStateChange();
    };

    Tactical3DEngine.prototype.executeAttack = function (attacker, target) {
        var los = this.evaluateLineOfSight(attacker, target);
        if (!los) return;
        if (los.status === 'blocked') {
            this.onLog('Ataque impedido: ' + los.label + ' bloqueia a linha de visão!', 'warn');
            return;
        }
        if (!los.inRange) {
            this.onLog('Alvo fora do alcance (' + los.distMeters.toFixed(1) + ' m > máx ' + attacker.rangeMeters + ' m).', 'warn');
            return;
        }

        var self = this;
        var d20 = 1 + Math.floor(Math.random() * 20);
        var highBonus = los.highGround ? 2 : 0;
        var total = d20 + attacker.atkBonus + highBonus;
        var effAc = target.ac + los.coverAc;
        var hit = (d20 === 20) || (d20 !== 1 && total >= effAc);

        var runResolution = function () {
            var aPos = self.unitNodes[attacker.id].group.position.clone();
            var tPos = self.unitNodes[target.id].group.position.clone();
            if (attacker.rangeMeters <= 2) {
                self._animateMeleeLunge(attacker, tPos, function () {
                    if (hit) {
                        var dmg = (d20 === 20 ? 14 : 7) + Math.floor(Math.random() * 6);
                        self._spawnImpactBurst(tPos, '#fbbf24', 18);
                        self.triggerShake(d20 === 20 ? 0.14 : 0.06, 220);
                        self._applyDamage(target, dmg, d20 === 20 ? 'CRÍTICO!' : 'acerto', d20 === 20 ? '#fde047' : '#f87171');
                    } else {
                        self._spawnFloatingText(target, 'ERROU (' + total + ' vs CA ' + effAc + ')', '#94a3b8');
                    }
                });
            } else {
                self._animateProjectile(aPos.clone().add(new THREE.Vector3(0, 1.1, 0)), tPos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#60a5fa', function () {
                    if (hit) {
                        var dmg = (d20 === 20 ? 15 : 8) + Math.floor(Math.random() * 7);
                        self._spawnImpactBurst(tPos, '#60a5fa', 22);
                        self.triggerShake(d20 === 20 ? 0.14 : 0.06, 220);
                        self._applyDamage(target, dmg, d20 === 20 ? 'CRÍTICO!' : 'acerto', d20 === 20 ? '#fde047' : '#60a5fa');
                    } else {
                        self._spawnFloatingText(target, 'ERROU (' + total + ' vs CA ' + effAc + ')', '#94a3b8');
                    }
                });
            }
            self.onLog(
                attacker.name + ' atacou ' + target.name + ': d20[' + d20 + '] + ' + (attacker.atkBonus + highBonus) +
                ' = ' + total + ' vs CA ' + effAc + (los.coverAc ? ' (inclui +' + los.coverAc + ' cobertura)' : '') +
                (hit ? ' — ACERTO!' : ' — ERROU!'),
                hit ? 'hit' : 'info'
            );
        };

        if (this.onRollRequest) {
            this.onRollRequest(d20, attacker.name + ' → ' + target.name + ' (CA ' + effAc + ')', runResolution);
        } else {
            runResolution();
        }
    };

    Tactical3DEngine.prototype.executeShove = function (attacker, target) {
        var d = hexDist(attacker.col, attacker.row, target.col, target.row);
        if (d > 1) {
            this.onLog('Empurrão exige estar adjacente (1,5 m) ao alvo.', 'warn');
            return;
        }
        var aPos = this.unitNodes[attacker.id].group.position;
        var tPos = this.unitNodes[target.id].group.position;
        var pushDir = tPos.clone().sub(aPos);
        pushDir.y = 0;
        pushDir.normalize();

        // Encontra o hex vizinho do alvo mais alinhado com pushDir
        var nbrs = getNeighbors(target.col, target.row, this.scenario.cols, this.scenario.rows);
        var bestHex = null;
        var bestDot = 0.35;
        for (var i = 0; i < nbrs.length; i++) {
            var nb = nbrs[i];
            var cell = this.scenario.cells[cellKey(nb.col, nb.row)];
            if (!cell || cell.blocksMove || this.getUnitAtHex(nb.col, nb.row)) continue;
            var hv = this.hexVisuals[cellKey(nb.col, nb.row)];
            var dirToNb = new THREE.Vector3(hv.worldX - tPos.x, 0, hv.worldZ - tPos.z).normalize();
            var dot = dirToNb.dot(pushDir);
            if (dot > bestDot) {
                bestDot = dot;
                bestHex = nb;
            }
        }

        if (!bestHex) {
            this.onLog('Não há espaço livre atrás de ' + target.name + ' para empurrá-lo!', 'warn');
            return;
        }

        var oldCell = this.scenario.cells[cellKey(target.col, target.row)];
        var newHv = this.hexVisuals[cellKey(bestHex.col, bestHex.row)];
        var dropLevels = Math.max(0, oldCell.elev - newHv.cell.elev);
        var self = this;

        this._animateMeleeLunge(attacker, tPos.clone(), function () {
            var node = self.unitNodes[target.id];
            var startP = node.group.position.clone();
            var endY = newHv.topY + target.flyMeters * FLY_UNIT_Y;
            var startT = performance.now();
            self.animations.push({
                update: function (now) {
                    var t = Math.min(1, (now - startT) / 360);
                    var ease = 1 - Math.pow(1 - t, 3);
                    node.group.position.set(
                        startP.x + (newHv.worldX - startP.x) * ease,
                        startP.y + (endY - startP.y) * Math.pow(t, 1.5),
                        startP.z + (newHv.worldZ - startP.z) * ease
                    );
                    node.groundMarker.position.set(
                        startP.x + (newHv.worldX - startP.x) * ease,
                        newHv.topY + 0.02,
                        startP.z + (newHv.worldZ - startP.z) * ease
                    );
                    if (t >= 1) {
                        target.col = bestHex.col;
                        target.row = bestHex.row;
                        if (dropLevels >= 2 && target.flyMeters <= 0) {
                            target.prone = true;
                            self.triggerShake(0.16, 280);
                            self._spawnImpactBurst(node.group.position, '#d4c8b0', 20);
                            self._applyDamage(target, 6, 'queda -3m + Caído', '#fbbf24');
                            self.onLog(attacker.name + ' empurrou ' + target.name + ' penhasco abaixo! Queda brutal (-6 PV, Caído).', 'hit');
                        } else {
                            self.onLog(attacker.name + ' empurrou ' + target.name + ' 1,5 m para trás.', 'hit');
                        }
                        self._refreshUnitHud(target);
                        self._syncActiveVisuals();
                        return true;
                    }
                    return false;
                }
            });
        });
    };

    Tactical3DEngine.prototype.executeAoeCast = function (caster, col, row, mode) {
        var hv = this.hexVisuals[cellKey(col, row)];
        if (!hv) return;
        var affected = (this._lastAoeAffected || []).slice();
        var self = this;
        var aPos = this.unitNodes[caster.id].group.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        var tPos = new THREE.Vector3(hv.worldX, hv.topY + 0.3, hv.worldZ);

        var finishExplosion = function () {
            // Reutiliza luz dinamica pre-alocada (mantem 60 FPS sem compilar shader)
            self.aoeFlashLight.color.set('#ff7b1c');
            self.aoeFlashLight.position.copy(tPos).add(new THREE.Vector3(0, 0.8, 0));
            self.aoeFlashLight.intensity = 7.5;

            var shockMesh = new THREE.Mesh(
                new THREE.SphereGeometry(mode === 'fireball' ? 3.15 : 2.2, 22, 16),
                new THREE.MeshBasicMaterial({ color: '#ff6020', transparent: true, opacity: 0.55, depthWrite: false })
            );
            shockMesh.position.copy(tPos);
            shockMesh.scale.setScalar(0.15);
            self.fxGroup.add(shockMesh);

            self._spawnImpactBurst(tPos, '#ff8830', 38);
            self.triggerShake(0.18, 360);

            var startT = performance.now();
            self.animations.push({
                update: function (now) {
                    var t = Math.min(1, (now - startT) / 620);
                    var scVal = 0.15 + Math.pow(t, 0.45) * 0.95;
                    shockMesh.scale.setScalar(scVal);
                    shockMesh.material.opacity = 0.55 * (1 - t);
                    self.aoeFlashLight.intensity = 7.5 * (1 - t);
                    if (t >= 1) {
                        self.aoeFlashLight.intensity = 0;
                        self.fxGroup.remove(shockMesh);
                        shockMesh.geometry.dispose();
                        shockMesh.material.dispose();
                        return true;
                    }
                    return false;
                }
            });

            if (affected.length === 0) {
                self.onLog(caster.name + ' lançou magia em área sem atingir alvos.', 'info');
            } else {
                for (var i = 0; i < affected.length; i++) {
                    var u = affected[i];
                    var dmg = 14 + Math.floor(Math.random() * 12);
                    self._applyDamage(u, dmg, 'fogo em área', '#fb923c');
                }
                self.onLog(
                    caster.name + ' atingiu ' + affected.length + ' criatura(s) com ' +
                    (mode === 'fireball' ? 'Bola de Fogo (Esfera)' : 'Mãos Flamejantes (Cone)') + '!',
                    'hit'
                );
            }
            self.setTool('move');
        };

        if (mode === 'fireball') {
            this._animateProjectile(aPos, tPos, '#ff7722', finishExplosion);
        } else {
            finishExplosion();
        }
    };

    Tactical3DEngine.prototype.nextTurn = function () {
        if (!this.units.length) return;
        for (var step = 1; step <= this.units.length; step++) {
            var idx = (this.activeUnitIdx + step) % this.units.length;
            if (idx <= this.activeUnitIdx) this.roundNum++;
            if (this.units[idx].hp > 0) {
                this.activeUnitIdx = idx;
                this.units[idx].moveLeft = this.units[idx].moveMax;
                break;
            }
        }
        this.setTool('move');
        this._syncActiveVisuals();
        var cur = this.getActiveUnit();
        if (cur) {
            this.onLog('Turno de ' + cur.name + ' (' + cur.role + ') — Rodada ' + this.roundNum + '.', 'info');
        }
        this.onStateChange();
    };

    Tactical3DEngine.prototype._applyDamage = function (unit, dmg, label, color) {
        unit.hp = Math.max(0, unit.hp - dmg);
        this._refreshUnitHud(unit);
        this._syncActiveVisuals();
        this._spawnFloatingText(unit, '-' + dmg + (label ? ' ' + label : ''), color || '#f87171');
    };

    Tactical3DEngine.prototype._spawnFloatingText = function (unit, text, color) {
        var el = document.createElement('div');
        el.className = 'floating-3d-dmg';
        el.style.color = color || '#ffe89e';
        el.textContent = text;
        var pos = this.unitNodes[unit.id] ? this.unitNodes[unit.id].group.position.clone() : new THREE.Vector3();
        pos.y += 1.9;
        this.hudLayer.appendChild(el);
        var startT = performance.now();
        var self = this;
        this.animations.push({
            update: function (now) {
                var t = (now - startT) / 1350;
                if (t >= 1) {
                    if (el.parentNode) el.parentNode.removeChild(el);
                    return true;
                }
                var proj = pos.clone();
                proj.y += t * 0.9;
                proj.project(self.camera);
                var sx = (proj.x * 0.5 + 0.5) * (self._viewW || 384);
                var sy = (-proj.y * 0.5 + 0.5) * (self._viewH || 500);
                el.style.transform = 'translate(-50%, -50%) translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
                el.style.opacity = t < 0.7 ? '1' : String(1 - (t - 0.7) / 0.3);
                return false;
            }
        });
    };

    Tactical3DEngine.prototype._animateMeleeLunge = function (attacker, targetPos, onImpact) {
        var node = this.unitNodes[attacker.id];
        var origin = node.group.position.clone();
        var peak = origin.clone().lerp(targetPos, 0.55);
        peak.y += 0.15;
        var hitFired = false;
        var startT = performance.now();
        this.animations.push({
            update: function (now) {
                var t = Math.min(1, (now - startT) / 340);
                if (t < 0.5) {
                    node.group.position.lerpVectors(origin, peak, t * 2);
                } else {
                    if (!hitFired) {
                        hitFired = true;
                        if (onImpact) onImpact();
                    }
                    node.group.position.lerpVectors(peak, origin, (t - 0.5) * 2);
                }
                if (t >= 1) {
                    node.group.position.copy(origin);
                    return true;
                }
                return false;
            }
        });
    };

    Tactical3DEngine.prototype._animateProjectile = function (fromPos, toPos, color, onImpact) {
        var orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 12, 10),
            new THREE.MeshBasicMaterial({ color: color })
        );
        orb.position.copy(fromPos);
        this.fxGroup.add(orb);
        this.aoeFlashLight.color.set(color);
        this.aoeFlashLight.position.copy(fromPos);
        this.aoeFlashLight.intensity = 3.2;

        var mid = fromPos.clone().lerp(toPos, 0.5);
        mid.y += Math.max(1.2, fromPos.distanceTo(toPos) * 0.28);
        var curve = new THREE.QuadraticBezierCurve3(fromPos, mid, toPos);
        var startT = performance.now();
        var self = this;
        this.animations.push({
            update: function (now) {
                var t = Math.min(1, (now - startT) / 380);
                var pt = curve.getPoint(t);
                orb.position.copy(pt);
                self.aoeFlashLight.position.copy(pt);
                if (Math.random() < 0.75) {
                    self._spawnImpactBurst(pt, color, 2);
                }
                if (t >= 1) {
                    self.aoeFlashLight.intensity = 0;
                    self.fxGroup.remove(orb);
                    orb.geometry.dispose();
                    orb.material.dispose();
                    if (onImpact) onImpact();
                    return true;
                }
                return false;
            }
        });
    };

    Tactical3DEngine.prototype._spawnImpactBurst = function (pos, color, count) {
        for (var i = 0; i < count; i++) {
            var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95 });
            var m = new THREE.Mesh(this._particleGeo, mat);
            m.position.copy(pos);
            var ang = Math.random() * Math.PI * 2;
            var spd = 0.03 + Math.random() * 0.09;
            this.fxGroup.add(m);
            this.particles3D.push({
                mesh: m,
                vx: Math.cos(ang) * spd,
                vy: 0.04 + Math.random() * 0.09,
                vz: Math.sin(ang) * spd,
                life: 480 + Math.random() * 280,
                born: performance.now()
            });
        }
    };

    Tactical3DEngine.prototype.triggerShake = function (intensity, ms) {
        this.shakeIntensity = intensity;
        this.shakeTimer = performance.now() + ms;
    };

    /* ── Pointer events: orbita, zoom, pan e clique preciso em hex/unidade ── */
    Tactical3DEngine.prototype._bindPointerEvents = function () {
        var self = this;
        var pointers = {};
        var dragMoved = false;
        var downPos = { x: 0, y: 0 };
        var lastPos = { x: 0, y: 0 };
        var lastPinchDist = 0;

        function ndcFromClient(cx, cy) {
            var rect = self.canvas.getBoundingClientRect();
            return new THREE.Vector2(
                ((cx - rect.left) / rect.width) * 2 - 1,
                -((cy - rect.top) / rect.height) * 2 + 1
            );
        }

        this.canvas.addEventListener('pointerdown', function (e) {
            self.canvas.setPointerCapture(e.pointerId);
            pointers[e.pointerId] = { x: e.clientX, y: e.clientY, button: e.button };
            dragMoved = false;
            downPos = { x: e.clientX, y: e.clientY };
            lastPos = { x: e.clientX, y: e.clientY };
            var keys = Object.keys(pointers);
            if (keys.length === 2) {
                var p1 = pointers[keys[0]];
                var p2 = pointers[keys[1]];
                lastPinchDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
            }
        });

        this.canvas.addEventListener('pointermove', function (e) {
            if (pointers[e.pointerId]) {
                pointers[e.pointerId].x = e.clientX;
                pointers[e.pointerId].y = e.clientY;
                var keys = Object.keys(pointers);
                if (keys.length === 2) {
                    var a = pointers[keys[0]];
                    var b = pointers[keys[1]];
                    var dist = Math.hypot(a.x - b.x, a.y - b.y);
                    var delta = dist - lastPinchDist;
                    self.cam.desiredRadius = Math.max(6.5, Math.min(20, self.cam.desiredRadius - delta * 0.035));
                    lastPinchDist = dist;
                    dragMoved = true;
                    return;
                }
                var dx = e.clientX - lastPos.x;
                var dy = e.clientY - lastPos.y;
                if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) dragMoved = true;
                lastPos = { x: e.clientX, y: e.clientY };

                if (e.buttons === 2 || e.shiftKey) {
                    // Pan no plano XZ
                    var right = new THREE.Vector3(Math.cos(self.cam.theta), 0, -Math.sin(self.cam.theta));
                    var fwd = new THREE.Vector3(-Math.sin(self.cam.theta), 0, -Math.cos(self.cam.theta));
                    self.cam.desiredTarget.addScaledVector(right, -dx * 0.016);
                    self.cam.desiredTarget.addScaledVector(fwd, dy * 0.016);
                } else {
                    self.cam.desiredTheta -= dx * 0.0085;
                    self.cam.desiredPhi = Math.max(0.32, Math.min(1.32, self.cam.desiredPhi - dy * 0.0065));
                }
                return;
            }

            // Hover preview no desktop sem clicar
            var ndc = ndcFromClient(e.clientX, e.clientY);
            self._handleHover(ndc);
        });

        this.canvas.addEventListener('pointerup', function (e) {
            delete pointers[e.pointerId];
            if (!dragMoved && e.button !== 2) {
                var ndc = ndcFromClient(e.clientX, e.clientY);
                self._handlePick(ndc, e.pointerType);
            }
        });

        this.canvas.addEventListener('pointercancel', function (e) {
            delete pointers[e.pointerId];
        });

        this.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        this.canvas.addEventListener('wheel', function (e) {
            e.preventDefault();
            self.cam.desiredRadius = Math.max(6.5, Math.min(20, self.cam.desiredRadius + e.deltaY * 0.008));
        }, { passive: false });
    };

    Tactical3DEngine.prototype._pickHexFromNdc = function (ndc) {
        this.raycaster.setFromCamera(ndc, this.camera);
        // Testa standees primeiro para facilitar clique em unidades voadoras/altas
        var unitMeshes = [];
        for (var id in this.unitNodes) {
            var u = this.getUnitById(id);
            if (u && u.hp > 0) unitMeshes.push(this.unitNodes[id].cardMesh);
        }
        var uHits = this.raycaster.intersectObjects(unitMeshes, false);
        if (uHits.length > 0) {
            var uid = uHits[0].object.userData.unitId;
            var hitUnit = this.getUnitById(uid);
            if (hitUnit) return { col: hitUnit.col, row: hitUnit.row, unit: hitUnit };
        }
        var hHits = this.raycaster.intersectObjects(this.hexPickMeshes, false);
        if (hHits.length > 0) {
            return { col: hHits[0].object.userData.col, row: hHits[0].object.userData.row, unit: null };
        }
        return null;
    };

    Tactical3DEngine.prototype._handleHover = function (ndc) {
        if (!this.scenario) return;
        var res = this._pickHexFromNdc(ndc);
        if (!res) {
            this.hoveredHex = null;
            this._disposeGroup(this.pathGroup);
            this._syncHexHighlights();
            return;
        }
        if (this.hoveredHex && this.hoveredHex.col === res.col && this.hoveredHex.row === res.row) return;
        this.hoveredHex = { col: res.col, row: res.row };
        this._syncHexHighlights();

        if (this.activeTool === 'move') {
            this._drawPathPreview(res.col, res.row);
        } else if (this.activeTool === 'fireball' || this.activeTool === 'cone') {
            this.aimedAoeHex = { col: res.col, row: res.row };
            this._updateAoePreview(res.col, res.row);
        } else if (this.activeTool === 'attack' || this.activeTool === 'shove') {
            var hoverUnit = res.unit || this.getUnitAtHex(res.col, res.row);
            var au = this.getActiveUnit();
            if (hoverUnit && au && hoverUnit.team !== au.team) {
                this.inspectTarget(hoverUnit.id);
            }
        }
    };

    Tactical3DEngine.prototype._handlePick = function (ndc, pointerType) {
        var res = this._pickHexFromNdc(ndc);
        if (!res) return;
        this.hoveredHex = { col: res.col, row: res.row };
        if (this.activeTool === 'fireball' || this.activeTool === 'cone') {
            this._updateAoePreview(res.col, res.row);
        }
        this.handleHexClick(res.col, res.row, pointerType);
    };

    /* ── Loop principal a 60 FPS ── */
    Tactical3DEngine.prototype._loop = function (now) {
        if (this._disposed) return;
        requestAnimationFrame(this._loop);
        if (this._contextLost) return;

        var dt = Math.min(0.05, (now - this._lastFrame) / 1000);
        this._lastFrame = now;

        // Suavizacao de camera
        var lerpFactor = 1 - Math.exp(-10 * dt);
        this.cam.theta += (this.cam.desiredTheta - this.cam.theta) * lerpFactor;
        this.cam.phi += (this.cam.desiredPhi - this.cam.phi) * lerpFactor;
        this.cam.radius += (this.cam.desiredRadius - this.cam.radius) * lerpFactor;
        this.cam.target.lerp(this.cam.desiredTarget, lerpFactor);

        var sinPhi = Math.sin(this.cam.phi);
        var cx = this.cam.target.x + this.cam.radius * sinPhi * Math.sin(this.cam.theta);
        var cy = this.cam.target.y + this.cam.radius * Math.cos(this.cam.phi);
        var cz = this.cam.target.z + this.cam.radius * sinPhi * Math.cos(this.cam.theta);
        this.camera.position.set(cx, cy, cz);

        if (now < this.shakeTimer) {
            this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
            this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
        }
        this.camera.lookAt(this.cam.target);

        // Chamas & Lava & Agua
        var tSec = now * 0.001;
        for (var ti = 0; ti < this.torchLights.length; ti++) {
            var tl = this.torchLights[ti];
            var flicker = 0.86 + Math.sin(tSec * 9.5 + tl.phase) * 0.09 + Math.sin(tSec * 23 + tl.phase) * 0.05;
            tl.light.intensity = tl.baseIntensity * flicker;
        }
        for (var fi = 0; fi < this.flames.length; fi++) {
            var fl = this.flames[fi];
            var scY = 0.88 + Math.sin(tSec * 12 + fl.phase) * 0.16;
            fl.outer.scale.set(1, scY, 1);
            fl.inner.scale.set(1, scY * 1.05, 1);
        }
        for (var li = 0; li < this.lavaTiles.length; li++) {
            this.lavaTiles[li].mat.emissiveIntensity = 0.95 + Math.sin(tSec * 2.4 + this.lavaTiles[li].phase) * 0.35;
        }
        for (var wi = 0; wi < this.waterTiles.length; wi++) {
            this.waterTiles[wi].mat.emissiveIntensity = 0.2 + Math.sin(tSec * 2.0 + this.waterTiles[wi].phase) * 0.08;
        }

        // Standees: billboard suave no eixo Y + flutuacao no voo + projecao HUD 2D
        var w = this._viewW || 384;
        var h = this._viewH || 500;
        for (var ui = 0; ui < this.units.length; ui++) {
            var u = this.units[ui];
            var node = this.unitNodes[u.id];
            if (!node) continue;

            // Rotacao apenas no eixo Y para encarar a camera em pe
            var dx = this.camera.position.x - node.group.position.x;
            var dz = this.camera.position.z - node.group.position.z;
            node.cardMesh.rotation.y = Math.atan2(dx, dz);

            // Flutuacao sutil se estiver voando (e sem animacao de movimento ativa)
            if (u.flyMeters > 0 && this.animations.length === 0) {
                var hv = this.hexVisuals[cellKey(u.col, u.row)];
                if (hv) {
                    node.group.position.y = hv.topY + u.flyMeters * FLY_UNIT_Y + Math.sin(tSec * 2.6 + ui) * 0.08;
                }
            }

            // Pulso do anel de turno ativo
            var au = this.getActiveUnit();
            if (au && au.id === u.id && u.hp > 0) {
                node.haloRing.scale.setScalar(1 + Math.sin(tSec * 4.2) * 0.06);
                if (this.darkvisionOn) {
                    this.darkvisionLight.position.set(
                        node.group.position.x,
                        node.group.position.y + 1.8,
                        node.group.position.z
                    );
                }
            }

            // Projeta ponto da cabeca do standee para o HUD 2D
            var hud = this.unitHudEls[u.id];
            if (hud) {
                var headPos = node.group.position.clone();
                headPos.y += node.standH + 0.36;
                headPos.project(this.camera);
                if (headPos.z > 1) {
                    hud.style.opacity = '0';
                } else {
                    var sx = (headPos.x * 0.5 + 0.5) * w;
                    var sy = (-headPos.y * 0.5 + 0.5) * h;
                    hud.style.opacity = u.hp <= 0 ? '0.45' : '1';
                    hud.style.transform = 'translate(-50%, -100%) translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
                }
            }
        }

        // Animacoes em fila
        for (var ai = this.animations.length - 1; ai >= 0; ai--) {
            if (this.animations[ai].update(now)) {
                this.animations.splice(ai, 1);
            }
        }

        // Particulas 3D
        for (var pi = this.particles3D.length - 1; pi >= 0; pi--) {
            var p = this.particles3D[pi];
            var age = now - p.born;
            if (age >= p.life) {
                this.fxGroup.remove(p.mesh);
                p.mesh.material.dispose();
                this.particles3D.splice(pi, 1);
                continue;
            }
            p.mesh.position.x += p.vx;
            p.mesh.position.y += p.vy;
            p.mesh.position.z += p.vz;
            p.vy -= 0.0025;
            p.mesh.material.opacity = 1 - (age / p.life);
        }

        this.renderer.render(this.scene, this.camera);

        // Telemetria de FPS a cada ~600ms
        this._fpsCount++;
        if (now - this._fpsTime >= 600) {
            var fps = Math.round((this._fpsCount * 1000) / (now - this._fpsTime));
            this._fpsCount = 0;
            this._fpsTime = now;
            var info = this.renderer.info;
            this.onStatsTick({
                fps: fps,
                calls: info.render.calls,
                triangles: info.render.triangles
            });
        }
    };

    Tactical3DEngine.prototype.dispose = function () {
        this._disposed = true;
        this._disposeGroup(this.terrainGroup);
        this._disposeGroup(this.propsGroup);
        this._disposeGroup(this.unitsGroup);
        this._disposeGroup(this.pathGroup);
        this._disposeGroup(this.losGroup);
        this._disposeGroup(this.aoePreviewGroup);
        this._disposeGroup(this.fxGroup);
        if (this._particleGeo) this._particleGeo.dispose();
        for (var k in this.textures) {
            if (this.textures[k]) this.textures[k].dispose();
        }
        this.renderer.dispose();
    };

    global.Tactical3DEngine = Tactical3DEngine;
})(typeof window !== 'undefined' ? window : this);
