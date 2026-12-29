/* ============================================================================
 * Lendas de Valdoria — Explorador Hexagonal de Masmorras (Canvas 2D leve)
 * Movimentacao fora de combate, neblina em 3 niveis, barreiras fisicas
 * sequenciais, inspecao de pistas, tocha expansivel e integracao total com
 * os eventos e o motor de combate do jogo. Zero WebGL / zero dependencias.
 * ============================================================================ */
(function (global) {
    'use strict';

    var SQRT3 = Math.sqrt(3);

    function isReducedMotion() {
        try {
            return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
        } catch (_e) {
            return false;
        }
    }

    function detectPerfTier() {
        var docEl = (typeof document !== 'undefined') ? document.documentElement : null;
        var body = (typeof document !== 'undefined') ? document.body : null;
        if ((docEl && docEl.classList.contains('perf-lite')) || (body && body.classList.contains('perf-lite'))) return 'lite';
        if ((docEl && docEl.classList.contains('perf-medium')) || (body && body.classList.contains('perf-medium'))) return 'medium';
        return 'full';
    }

    function hexNeighbors(c, r, cols, rows) {
        var dirs = (r & 1) === 1
            ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]]
            : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
        var out = [];
        for (var i = 0; i < dirs.length; i++) {
            var nc = c + dirs[i][0];
            var nr = r + dirs[i][1];
            if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) out.push([nc, nr]);
        }
        return out;
    }

    function hexKey(c, r) { return c + ',' + r; }

    function hexDistOddR(c1, r1, c2, r2) {
        var x1 = c1 - ((r1 - (r1 & 1)) >> 1);
        var z1 = r1;
        var y1 = -x1 - z1;
        var x2 = c2 - ((r2 - (r2 & 1)) >> 1);
        var z2 = r2;
        var y2 = -x2 - z2;
        return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
    }

    function parseGrid(dgMap) {
        var raw = (dgMap && Array.isArray(dgMap.gridTemplate)) ? dgMap.gridTemplate : [];
        var rows = raw.length || (dgMap && dgMap.rows) || 12;
        var cols = (raw[0] ? raw[0].length : 0) || (dgMap && dgMap.cols) || 12;
        var grid = [];
        for (var r = 0; r < rows; r++) {
            var line = raw[r] || '';
            var rowArr = [];
            for (var c = 0; c < cols; c++) {
                rowArr.push(c < line.length ? line.charAt(c) : '#');
            }
            grid.push(rowArr);
        }
        return { grid: grid, cols: cols, rows: rows };
    }

    function isWalkable(grid, c, r) {
        if (r < 0 || r >= grid.length) return false;
        if (c < 0 || c >= grid[r].length) return false;
        return grid[r][c] !== '#';
    }

    function computeBfsDistances(grid, cols, rows, sc, sr) {
        var dist = {};
        if (!isWalkable(grid, sc, sr)) return dist;
        var q = [[sc, sr]];
        var head = 0;
        dist[hexKey(sc, sr)] = 0;
        while (head < q.length) {
            var cur = q[head++];
            var d = dist[hexKey(cur[0], cur[1])];
            var nb = hexNeighbors(cur[0], cur[1], cols, rows);
            for (var i = 0; i < nb.length; i++) {
                var nc = nb[i][0], nr = nb[i][1];
                var k = hexKey(nc, nr);
                if (dist[k] !== undefined) continue;
                if (isWalkable(grid, nc, nr)) {
                    dist[k] = d + 1;
                    q.push([nc, nr]);
                }
            }
        }
        return dist;
    }

    function snapToWalkable(grid, cols, rows, c, r, distMap) {
        var cc = Math.max(0, Math.min(cols - 1, Math.round(c || 0)));
        var rr = Math.max(0, Math.min(rows - 1, Math.round(r || 0)));
        if (isWalkable(grid, cc, rr) && (!distMap || distMap[hexKey(cc, rr)] !== undefined)) {
            return { col: cc, row: rr };
        }
        var best = null;
        var bestScore = 1e9;
        for (var rad = 1; rad <= 6; rad++) {
            for (var r2 = Math.max(0, rr - rad); r2 <= Math.min(rows - 1, rr + rad); r2++) {
                for (var c2 = Math.max(0, cc - rad); c2 <= Math.min(cols - 1, cc + rad); c2++) {
                    if (!isWalkable(grid, c2, r2)) continue;
                    if (distMap && distMap[hexKey(c2, r2)] === undefined) continue;
                    var dd = hexDistOddR(cc, rr, c2, r2);
                    if (dd < bestScore) {
                        bestScore = dd;
                        best = { col: c2, row: r2 };
                    }
                }
            }
            if (best) return best;
        }
        // Fallback: qualquer piso transitavel proximo do spawn
        for (var r3 = rows - 1; r3 >= 0; r3--) {
            for (var c3 = 0; c3 < cols; c3++) {
                if (isWalkable(grid, c3, r3)) return { col: c3, row: r3 };
            }
        }
        return { col: cc, row: rr };
    }

    function isBossEncounter(enc) {
        if (!enc) return false;
        var cat = String(enc.category || '').toLowerCase();
        var eid = String(enc.id || '').toLowerCase();
        return cat === 'boss' || eid.indexOf('boss') >= 0 || eid === 'brakthar_throne';
    }

    function getOrderedEncounters(dgMap) {
        var encs = (dgMap && Array.isArray(dgMap.dungeonEncounters)) ? dgMap.dungeonEncounters : [];
        if (!encs.length) return [];
        var parsed = parseGrid(dgMap);
        var spawn = snapToWalkable(parsed.grid, parsed.cols, parsed.rows, dgMap.spawnCol, dgMap.spawnRow, null);
        var distMap = computeBfsDistances(parsed.grid, parsed.cols, parsed.rows, spawn.col, spawn.row);

        var useDistMap = Object.keys(distMap).length ? distMap : null;
        var regular = [];
        var camps = [];
        var bosses = [];
        for (var i = 0; i < encs.length; i++) {
            var e = encs[i];
            if (!e) continue;
            var snapped = snapToWalkable(parsed.grid, parsed.cols, parsed.rows, e.col, e.row, useDistMap);
            var d = distMap[hexKey(snapped.col, snapped.row)];
            if (d === undefined) d = hexDistOddR(spawn.col, spawn.row, snapped.col, snapped.row);
            var item = {
                enc: e,
                origIdx: i,
                col: snapped.col,
                row: snapped.row,
                bfs: d,
                isBoss: isBossEncounter(e),
                isCamp: !!e.repeatable
            };
            if (item.isBoss) bosses.push(item);
            else if (item.isCamp) camps.push(item);
            else regular.push(item);
        }

        regular.sort(function (a, b) {
            if (a.bfs !== b.bfs) return a.bfs - b.bfs;
            return a.origIdx - b.origIdx;
        });
        bosses.sort(function (a, b) {
            if (a.bfs !== b.bfs) return a.bfs - b.bfs;
            return a.origIdx - b.origIdx;
        });

        var insertAt = regular.length > 0 ? Math.min(regular.length, Math.max(2, Math.floor(regular.length / 2))) : 0;
        var ordered = regular.slice(0, insertAt).concat(camps).concat(regular.slice(insertAt)).concat(bosses);
        for (var k = 0; k < ordered.length; k++) {
            ordered[k].stageIdx = k;
        }
        return ordered;
    }

    function findPath(grid, cols, rows, sc, sr, tc, tr, blockedMap) {
        var sk = hexKey(sc, sr);
        var tk = hexKey(tc, tr);
        if (sk === tk) return [[sc, sr]];
        if (!isWalkable(grid, tc, tr)) return null;
        var prev = {};
        var q = [[sc, sr]];
        var head = 0;
        prev[sk] = null;
        var found = false;
        while (head < q.length) {
            var cur = q[head++];
            var nb = hexNeighbors(cur[0], cur[1], cols, rows);
            for (var i = 0; i < nb.length; i++) {
                var nc = nb[i][0], nr = nb[i][1];
                var nk = hexKey(nc, nr);
                if (prev[nk] !== undefined) continue;
                if (!isWalkable(grid, nc, nr)) continue;
                if (blockedMap && blockedMap[nk] && nk !== tk) continue;
                prev[nk] = cur;
                if (nk === tk) { found = true; break; }
                q.push([nc, nr]);
            }
            if (found) break;
        }
        if (!found) return null;
        var path = [];
        var step = [tc, tr];
        while (step) {
            path.push(step);
            step = prev[hexKey(step[0], step[1])];
        }
        path.reverse();
        return path;
    }

    function catVisual(enc) {
        if (isBossEncounter(enc)) return { label: 'Chefe', verb: 'Desafiar Chefe', color: '#ffd700', fill: '#5b1414', glyph: '♛', whisper: 'Uma presença dominante emana do fundo desta câmara.' };
        var cat = String((enc && enc.category) || '').toLowerCase();
        if (enc && enc.repeatable) return { label: 'Abrigo', verb: 'Acampar', color: '#86efac', fill: '#1f3a26', glyph: '▲', whisper: 'O calor das brasas cria um ponto seguro para recuperar o fôlego.' };
        if (cat === 'trap' || cat === 'hazard') return { label: 'Perigo', verb: 'Examinar Perigo', color: '#fdba74', fill: '#4c2810', glyph: '⚠', whisper: 'Ranhuras no chão e tensão no ar revelam uma armadilha adiante.' };
        if (cat === 'mystery') return { label: 'Enigma', verb: 'Investigar', color: '#d8b4fe', fill: '#2c1b47', glyph: '◆', whisper: 'Runas frias e mecanismos antigos aguardam inspeção.' };
        if (cat === 'discovery') return { label: 'Relíquia', verb: 'Explorar', color: '#93c5fd', fill: '#162b46', glyph: '✦', whisper: 'Algo esquecido repousa sob a poeira deste salão.' };
        if (cat === 'social') return { label: 'Encontro', verb: 'Aproximar', color: '#fde68a', fill: '#3f3014', glyph: '●', whisper: 'Vozes baixas ecoam além da próxima esquina.' };
        return { label: 'Guarnição', verb: 'Enfrentar', color: '#fca5a5', fill: '#4a1b1b', glyph: '⚔', whisper: 'Movimento hostil detectado adiante — prepare sua aproximação.' };
    }

    function buildClueText(dgMap, activeItem, nearTrap, cluesUsed) {
        var name = (dgMap && dgMap.name) ? dgMap.name : 'estas galerias';
        if (nearTrap) {
            return 'Você encontra marcas de desgaste e fios tensos rente às lajotas: avançar com cautela reduz o risco.';
        }
        var pool = [];
        if (activeItem) {
            var c = String(activeItem.enc.category || '').toLowerCase();
            if (activeItem.isBoss) {
                pool.push('Restos de escudos partidos cercam a antecâmara. ' + ((dgMap.boss && dgMap.boss.name) ? dgMap.boss.name : 'O senhor deste lugar') + ' está logo adiante.');
                pool.push('Você ouve passos firmes e respirações contidas através da pedra fria da câmara final.');
            } else if (activeItem.isCamp) {
                pool.push('Um fio tênue de fumaça de braseiro escapa pelas frestas — um refúgio seguro está perto.');
            } else if (c === 'trap' || c === 'hazard') {
                pool.push('Cicatrizes antigas e fuligem nos muros confirmam que o corredor à frente esconde um mecanismo perigoso.');
            } else if (c === 'mystery') {
                pool.push('Símbolos entalhados se repetem nas colunas de pedra, sugerindo uma combinação ou trava oculta.');
            } else if (c === 'combat' || c === 'danger') {
                pool.push('Pegadas recentes e restos de virotes revelam que a próxima guarnição mantém vigília constante.');
            } else {
                pool.push('Marcas de giz discretas nas pedras indicam uma passagem segura usada por exploradores anteriores.');
            }
        }
        pool.push('As paredes úmidas de ' + name + ' ecoam gotas distantes, mas nenhuma emboscada surge atrás de você.');
        pool.push('Poeira fina cobre o chão lateral — alguém passou apressado em direção ao coração da masmorra.');
        var idx = cluesUsed % pool.length;
        return pool[idx];
    }

    function getStorageKey(dgId, charId) {
        return 'vld_dg_prog_' + (charId || 'shared') + '_' + dgId;
    }

    function loadProgress(dgId, charId) {
        try {
            var raw = localStorage.getItem(getStorageKey(dgId, charId));
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') return parsed;
            }
        } catch (_e) {}
        return { cleared: [], visited: [], clues: [], col: null, row: null };
    }

    function saveProgress(dgId, charId, prog) {
        try {
            localStorage.setItem(getStorageKey(dgId, charId), JSON.stringify(prog));
        } catch (_e) {}
    }

    function ensureStyles() {
        if (typeof document === 'undefined' || document.getElementById('dhd-styles')) return;
        var st = document.createElement('style');
        st.id = 'dhd-styles';
        st.textContent = ''
            + '.dhd-root{position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:#0e0b08;color:#e6d8be;font-family:var(--v-font-ui,system-ui,sans-serif);}'
            + '.dhd-viewport{position:relative;flex:1 1 auto;min-height:240px;width:100%;overflow:hidden;touch-action:none;background:radial-gradient(circle at 50% 45%,#1b150f 0%,#0c0907 78%);}'
            + '.dhd-canvas{display:block;width:100%;height:100%;cursor:pointer;}'
            + '.dhd-zoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:5px;z-index:5;}'
            + '.dhd-zoom-btn{width:40px;height:40px;border-radius:6px;background:linear-gradient(180deg,#332a22,#241c14);border:1px solid rgba(196,149,58,.55);color:#ffe89e;font-size:15px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 2px 6px rgba(0,0,0,.6);touch-action:manipulation;}'
            + '.dhd-zoom-btn:active{transform:scale(.96);}'
            + '.dhd-dpad{position:absolute;left:8px;bottom:8px;display:grid;grid-template-columns:repeat(3,40px);grid-template-rows:repeat(2,40px);gap:4px;z-index:5;opacity:.88;}'
            + '.dhd-dp-btn{width:40px;height:40px;border-radius:6px;background:linear-gradient(180deg,rgba(45,35,25,.92),rgba(24,18,12,.92));border:1px solid rgba(196,149,58,.45);color:#ffe89e;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;touch-action:manipulation;}'
            + '.dhd-dp-btn:active{transform:scale(.94);}'
            + '.dhd-hud-pill{position:absolute;left:8px;top:8px;display:flex;gap:5px;align-items:center;z-index:5;pointer-events:auto;}'
            + '.dhd-pill{background:rgba(16,12,8,.88);border:1px solid rgba(196,149,58,.45);border-radius:999px;padding:4px 9px;font-family:Cinzel,serif;font-size:11.5px;font-weight:700;color:#f4d49a;letter-spacing:.3px;box-shadow:0 2px 6px rgba(0,0,0,.65);}'
            + '.dhd-pill-btn{min-height:40px;background:linear-gradient(180deg,#332a22,#241c14);border:1px solid rgba(196,149,58,.65);border-radius:999px;padding:4px 10px;font-family:Cinzel,serif;font-size:11.5px;font-weight:700;color:#ffe89e;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.65);touch-action:manipulation;}'
            + '.dhd-whisper{flex-shrink:0;padding:7px 12px;background:linear-gradient(180deg,rgba(24,18,12,.98),rgba(15,11,8,.98));border-top:1px solid rgba(196,149,58,.3);border-bottom:1px solid rgba(196,149,58,.2);font-size:12.5px;line-height:1.4;color:#e5d3b3;text-align:left;min-height:36px;display:flex;align-items:center;gap:6px;}'
            + '.dhd-whisper.is-alert{color:#fde68a;border-top-color:rgba(250,204,21,.5);}'
            + '.dhd-whisper.is-locked{color:#fca5a5;border-top-color:rgba(248,113,113,.5);}'
            + '.dhd-whisper.is-ok{color:#86efac;border-top-color:rgba(74,222,128,.45);}'
            + '.dhd-bar{flex-shrink:0;display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:6px;padding:8px 10px max(8px,env(safe-area-inset-bottom,8px)) 10px;background:rgba(12,9,6,.96);}'
            + '.dhd-act-btn{min-height:42px;padding:6px 8px;border-radius:6px;background:linear-gradient(180deg,#332a22,#241c14);border:1px solid #4a3828;box-shadow:0 2px 4px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.06);font-family:Cinzel,serif;font-size:12px;font-weight:700;color:#ffe89e;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;line-height:1.15;text-align:center;touch-action:manipulation;}'
            + '.dhd-act-btn:active{transform:scale(.97);}'
            + '.dhd-act-btn.is-primary{border-color:#c4953a;background:linear-gradient(180deg,#4a361a,#2a1e0e);color:#ffd700;box-shadow:0 2px 8px rgba(0,0,0,.55),0 0 8px rgba(196,149,58,.28);}'
            + '.dhd-act-btn.is-ready{border-color:#f5c542;background:linear-gradient(180deg,#5c4016,#33220a);color:#fff2b2;box-shadow:0 0 12px rgba(245,197,66,.45);}'
            + '.dhd-act-btn.is-flare{border-color:#38bdf8;color:#bae6fd;}'
            + '.dhd-drawer{position:absolute;inset:0;background:rgba(10,7,5,.94);z-index:20;display:none;flex-direction:column;padding:10px 12px;gap:6px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}'
            + '.dhd-drawer.is-open{display:flex;}'
            + '.dhd-stage-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:6px;border:1px solid rgba(196,149,58,.3);background:rgba(24,18,12,.92);text-align:left;}'
            + '.dhd-stage-row.is-locked{opacity:.58;border-color:rgba(120,100,80,.28);background:rgba(14,11,8,.88);}'
            + '.dhd-stage-row.is-done{border-color:rgba(74,222,128,.45);}'
            + '.dhd-stage-row.is-active{border-color:#ffd700;background:rgba(48,34,14,.92);}'
            + 'html.perf-lite .dhd-viewport,body.perf-lite .dhd-viewport{background:#0c0907;}'
            + 'html.perf-lite .dhd-dpad,body.perf-lite .dhd-dpad{opacity:1;}'
            + 'html.perf-lite .dhd-act-btn,html.perf-lite .dhd-act-btn.is-primary,html.perf-lite .dhd-act-btn.is-ready,body.perf-lite .dhd-act-btn,body.perf-lite .dhd-act-btn.is-primary,body.perf-lite .dhd-act-btn.is-ready{box-shadow:none;}'
            + 'html.perf-lite .dhd-zoom-btn,html.perf-lite .dhd-pill,html.perf-lite .dhd-pill-btn,body.perf-lite .dhd-zoom-btn,body.perf-lite .dhd-pill,body.perf-lite .dhd-pill-btn{box-shadow:none;}';
        document.head.appendChild(st);
    }

    function mount(container, opts) {
        ensureStyles();
        opts = opts || {};
        var dgMap = opts.dgMap || {};
        var dgId = opts.dgId || dgMap.id || 'dungeon';
        var charId = opts.charId || 'shared';
        var tier = detectPerfTier();
        var dpr = tier === 'lite' ? 1 : (tier === 'medium' ? Math.min(global.devicePixelRatio || 1, 1.35) : Math.min(global.devicePixelRatio || 1, 2));

        var parsed = parseGrid(dgMap);
        var grid = parsed.grid, cols = parsed.cols, rows = parsed.rows;
        var spawn = snapToWalkable(grid, cols, rows, dgMap.spawnCol, dgMap.spawnRow, null);
        var ordered = getOrderedEncounters(dgMap);

        var prog = loadProgress(dgId, charId);
        var clearedSet = {};
        (Array.isArray(prog.cleared) ? prog.cleared : []).forEach(function (id) { if (id) clearedSet[id] = true; });
        if (opts.clearedIds && Array.isArray(opts.clearedIds)) {
            opts.clearedIds.forEach(function (id) { if (id) clearedSet[id] = true; });
        }

        var visitedSet = {};
        (Array.isArray(prog.visited) ? prog.visited : []).forEach(function (k) { if (k) visitedSet[k] = true; });
        var cluesFound = {};
        (Array.isArray(prog.clues) ? prog.clues : []).forEach(function (k) { if (k) cluesFound[k] = true; });

        var hasSavedPos = (typeof prog.col === 'number' && typeof prog.row === 'number' && isFinite(prog.col) && isFinite(prog.row) && isWalkable(grid, prog.col, prog.row));
        var pCol = hasSavedPos ? prog.col : spawn.col;
        var pRow = hasSavedPos ? prog.row : spawn.row;

        var torchBonusSteps = 0;
        var cluesCount = Object.keys(cluesFound).length;
        var dust = [];
        var dustCap = (tier === 'lite' || isReducedMotion()) ? 0 : (tier === 'medium' ? 10 : 18);

        function getActiveIdx() {
            for (var i = 0; i < ordered.length; i++) {
                var it = ordered[i];
                if (it.isCamp) {
                    continue;
                }
                if (!clearedSet[it.enc.id]) return i;
            }
            return -1;
        }

        function isItemUnlocked(item) {
            if (!item) return false;
            var activeIdx = getActiveIdx();
            if (activeIdx === -1) return true;
            if (item.stageIdx < activeIdx) return true;
            if (item.stageIdx === activeIdx) return true;
            // Acampamento imediatamente apos uma etapa ja liberada (ou ja visitado)
            if (item.isCamp) {
                for (var j = 0; j < item.stageIdx; j++) {
                    if (!ordered[j].isCamp && !clearedSet[ordered[j].enc.id]) return false;
                }
                return true;
            }
            return false;
        }

        function isCampUnlocked(item) {
            return item && item.isCamp && isItemUnlocked(item);
        }

        function getBlockedHexMap() {
            var map = {};
            for (var i = 0; i < ordered.length; i++) {
                var it = ordered[i];
                if (!clearedSet[it.enc.id] && !it.isCamp && !isItemUnlocked(it)) {
                    map[hexKey(it.col, it.row)] = it;
                }
            }
            return map;
        }

        function getEncounterAt(c, r) {
            for (var i = 0; i < ordered.length; i++) {
                if (ordered[i].col === c && ordered[i].row === r) return ordered[i];
            }
            return null;
        }

        function getAdjacentActionable() {
            var activeIdx = getActiveIdx();
            var candidates = [];
            if (activeIdx >= 0 && ordered[activeIdx]) candidates.push(ordered[activeIdx]);
            for (var i = 0; i < ordered.length; i++) {
                var it = ordered[i];
                if (it.isCamp && isCampUnlocked(it) && candidates.indexOf(it) === -1) candidates.push(it);
            }
            for (var c = 0; c < candidates.length; c++) {
                var item = candidates[c];
                if (hexDistOddR(pCol, pRow, item.col, item.row) <= 1) return item;
            }
            return null;
        }

        function visionRadius() { return torchBonusSteps > 0 ? 5 : 3; }

        function revealFrom(c, r) {
            var vr = visionRadius();
            for (var rr = Math.max(0, r - vr); rr <= Math.min(rows - 1, r + vr); rr++) {
                for (var cc = Math.max(0, c - vr); cc <= Math.min(cols - 1, c + vr); cc++) {
                    if (hexDistOddR(c, r, cc, rr) <= vr) visitedSet[hexKey(cc, rr)] = true;
                }
            }
        }
        revealFrom(pCol, pRow);

        function persist() {
            prog.cleared = Object.keys(clearedSet);
            prog.visited = Object.keys(visitedSet);
            prog.clues = Object.keys(cluesFound);
            prog.col = pCol;
            prog.row = pRow;
            saveProgress(dgId, charId, prog);
        }

        // DOM
        container.innerHTML = '';
        var root = document.createElement('div');
        root.className = 'dhd-root';

        var viewport = document.createElement('div');
        viewport.className = 'dhd-viewport';

        var canvas = document.createElement('canvas');
        canvas.className = 'dhd-canvas';
        viewport.appendChild(canvas);

        var hudPill = document.createElement('div');
        hudPill.className = 'dhd-hud-pill';
        var progPill = document.createElement('span');
        progPill.className = 'dhd-pill';
        var stageBtn = document.createElement('button');
        stageBtn.type = 'button';
        stageBtn.className = 'dhd-pill-btn';
        stageBtn.textContent = 'Etapas';
        stageBtn.title = 'Etapas da incursão (E)';
        hudPill.appendChild(progPill);
        hudPill.appendChild(stageBtn);
        viewport.appendChild(hudPill);

        var zoomBox = document.createElement('div');
        zoomBox.className = 'dhd-zoom';
        var btnZIn = document.createElement('button'); btnZIn.type = 'button'; btnZIn.className = 'dhd-zoom-btn'; btnZIn.textContent = '+'; btnZIn.title = 'Aproximar'; btnZIn.setAttribute('aria-label', 'Aproximar mapa');
        var btnZOut = document.createElement('button'); btnZOut.type = 'button'; btnZOut.className = 'dhd-zoom-btn'; btnZOut.textContent = '−'; btnZOut.title = 'Afastar'; btnZOut.setAttribute('aria-label', 'Afastar mapa');
        var btnCenter = document.createElement('button'); btnCenter.type = 'button'; btnCenter.className = 'dhd-zoom-btn'; btnCenter.textContent = '◎'; btnCenter.title = 'Centralizar'; btnCenter.setAttribute('aria-label', 'Centralizar mapa na comitiva');
        zoomBox.appendChild(btnZIn);
        zoomBox.appendChild(btnZOut);
        zoomBox.appendChild(btnCenter);
        viewport.appendChild(zoomBox);

        var dpad = document.createElement('div');
        dpad.className = 'dhd-dpad';
        var dpSpec = [
            ['', 0, 0, true, ''], ['▲', 0, -1, false, 'Mover para cima'], ['', 0, 0, true, ''],
            ['◀', -1, 0, false, 'Mover para esquerda'], ['▼', 0, 1, false, 'Mover para baixo'], ['▶', 1, 0, false, 'Mover para direita']
        ];
        dpSpec.forEach(function (sp) {
            if (sp[3]) {
                var empty = document.createElement('div');
                dpad.appendChild(empty);
            } else {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'dhd-dp-btn';
                b.textContent = sp[0];
                b.setAttribute('aria-label', sp[4]);
                b.setAttribute('data-dx', String(sp[1]));
                b.setAttribute('data-dy', String(sp[2]));
                b.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    stepDir(parseInt(b.getAttribute('data-dx'), 10), parseInt(b.getAttribute('data-dy'), 10));
                });
                dpad.appendChild(b);
            }
        });
        viewport.appendChild(dpad);

        var drawer = document.createElement('div');
        drawer.className = 'dhd-drawer';
        viewport.appendChild(drawer);

        var whisper = document.createElement('div');
        whisper.className = 'dhd-whisper';

        var bar = document.createElement('div');
        bar.className = 'dhd-bar';
        var btnPrimary = document.createElement('button'); btnPrimary.type = 'button'; btnPrimary.className = 'dhd-act-btn is-primary';
        var btnInspect = document.createElement('button'); btnInspect.type = 'button'; btnInspect.className = 'dhd-act-btn'; btnInspect.textContent = 'Inspecionar'; btnInspect.title = 'Inspecionar arredores (I)';
        var btnTorch = document.createElement('button'); btnTorch.type = 'button'; btnTorch.className = 'dhd-act-btn'; btnTorch.textContent = 'Tocha'; btnTorch.title = 'Erguer tocha (T)';
        bar.appendChild(btnPrimary);
        bar.appendChild(btnInspect);
        bar.appendChild(btnTorch);

        root.appendChild(viewport);
        root.appendChild(whisper);
        root.appendChild(bar);
        container.appendChild(root);

        var ctx = canvas.getContext('2d');
        var hexSize = 24;
        var zoom = 1.05;
        var panX = 0, panY = 0;
        var viewW = 360, viewH = 300;
        var camX = 0, camY = 0;

        var walkQueue = [];
        var walkAnim = null;
        var tokenX = 0, tokenY = 0;
        var previewPath = null;
        var shakeT = 0;
        var rafId = null;
        var disposed = false;
        var lastDraw = 0;

        function hexCenter(c, r) {
            var x = hexSize * SQRT3 * (c + 0.5 * (r & 1));
            var y = hexSize * 1.5 * r;
            return { x: x, y: y };
        }

        function setTokenImmediate() {
            var p = hexCenter(pCol, pRow);
            tokenX = p.x;
            tokenY = p.y;
            camX = p.x;
            camY = p.y;
        }
        setTokenImmediate();

        function screenToWorld(sx, sy) {
            return {
                x: (sx - viewW * 0.5 - panX) / zoom + camX,
                y: (sy - viewH * 0.5 - panY) / zoom + camY
            };
        }

        function pickHex(sx, sy) {
            var w = screenToWorld(sx, sy);
            var best = null;
            var bestD2 = (hexSize * 1.08) * (hexSize * 1.08);
            var estR = Math.round(w.y / (hexSize * 1.5));
            for (var r = Math.max(0, estR - 2); r <= Math.min(rows - 1, estR + 2); r++) {
                var estC = Math.round(w.x / (hexSize * SQRT3) - 0.5 * (r & 1));
                for (var c = Math.max(0, estC - 2); c <= Math.min(cols - 1, estC + 2); c++) {
                    var ctr = hexCenter(c, r);
                    var dx = w.x - ctr.x, dy = w.y - ctr.y;
                    var d2 = dx * dx + dy * dy;
                    if (d2 < bestD2) {
                        bestD2 = d2;
                        best = { col: c, row: r };
                    }
                }
            }
            return best;
        }

        function setWhisper(txt, tone) {
            var _wt = txt || '';
            var _wc = 'dhd-whisper' + (tone ? ' is-' + tone : '');
            if (whisper.textContent !== _wt) whisper.textContent = _wt;
            if (whisper.className !== _wc) whisper.className = _wc;
        }

        function updateUi() {
            var reqTotal = 0, reqDone = 0;
            for (var i = 0; i < ordered.length; i++) {
                if (!ordered[i].isCamp) {
                    reqTotal++;
                    if (clearedSet[ordered[i].enc.id]) reqDone++;
                }
            }
            progPill.textContent = 'Câmaras: ' + reqDone + '/' + reqTotal;
            btnTorch.textContent = torchBonusSteps > 0 ? ('Tocha (' + torchBonusSteps + ')') : 'Tocha';
            btnTorch.className = 'dhd-act-btn' + (torchBonusSteps > 0 ? ' is-flare' : '');

            var adj = getAdjacentActionable();
            var activeIdx = getActiveIdx();
            var activeItem = activeIdx >= 0 ? ordered[activeIdx] : null;
            if (adj) {
                var cv = catVisual(adj.enc);
                btnPrimary.textContent = cv.verb;
                btnPrimary.className = 'dhd-act-btn is-ready';
            } else if (activeItem) {
                btnPrimary.textContent = 'Avançar';
                btnPrimary.className = 'dhd-act-btn is-primary';
            } else {
                btnPrimary.textContent = 'Masmorra Limpa';
                btnPrimary.className = 'dhd-act-btn';
            }
            if (drawer.classList.contains('is-open')) renderDrawer();
        }

        function renderDrawer() {
            drawer.innerHTML = '';
            var head = document.createElement('div');
            head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;';
            var ht = document.createElement('div');
            ht.style.cssText = 'font-family:Cinzel,serif;font-size:13px;font-weight:700;color:#ffd700;letter-spacing:.6px;';
            ht.textContent = 'Progressão da Incursão';
            var hc = document.createElement('button');
            hc.type = 'button';
            hc.className = 'dhd-pill-btn';
            hc.textContent = 'Fechar';
            hc.onclick = function () { drawer.classList.remove('is-open'); };
            head.appendChild(ht);
            head.appendChild(hc);
            drawer.appendChild(head);

            var activeIdx = getActiveIdx();
            for (var i = 0; i < ordered.length; i++) {
                var it = ordered[i];
                var done = !!clearedSet[it.enc.id];
                var unlocked = isItemUnlocked(it);
                var isAct = (i === activeIdx);
                var cv = catVisual(it.enc);
                var row = document.createElement('div');
                row.className = 'dhd-stage-row' + (done ? ' is-done' : (!unlocked ? ' is-locked' : (isAct ? ' is-active' : '')));

                var left = document.createElement('div');
                left.style.cssText = 'flex:1;min-width:0;';
                var t1 = document.createElement('div');
                t1.style.cssText = 'font-family:Cinzel,serif;font-size:11.5px;font-weight:700;color:' + (done ? '#86efac' : (unlocked ? cv.color : '#8b7e6d')) + ';';
                t1.textContent = 'ETAPA ' + (i + 1) + ' · ' + (done ? 'CONCLUÍDA' : (unlocked ? cv.label.toUpperCase() : 'SELADA'));
                var t2 = document.createElement('div');
                t2.style.cssText = 'font-family:Cinzel,serif;font-size:13px;font-weight:700;color:' + (unlocked || done ? '#f4d49a' : '#7b6f60') + ';margin-top:2px;';
                t2.textContent = (unlocked || done) ? it.enc.title : 'Câmara Lacrada';
                left.appendChild(t1);
                left.appendChild(t2);
                row.appendChild(left);

                if (it.isCamp && isCampUnlocked(it)) {
                    var cb = document.createElement('button');
                    cb.type = 'button';
                    cb.className = 'dhd-pill-btn';
                    cb.textContent = 'Acampar';
                    (function (campItem) {
                        cb.onclick = function () {
                            drawer.classList.remove('is-open');
                            walkTowardEncounter(campItem, true);
                        };
                    })(it);
                    row.appendChild(cb);
                } else if (isAct && !done) {
                    var ab = document.createElement('button');
                    ab.type = 'button';
                    ab.className = 'dhd-pill-btn';
                    ab.textContent = hexDistOddR(pCol, pRow, it.col, it.row) <= 1 ? cv.verb : 'Ir';
                    (function (actItem) {
                        ab.onclick = function () {
                            drawer.classList.remove('is-open');
                            if (hexDistOddR(pCol, pRow, actItem.col, actItem.row) <= 1) triggerEncounter(actItem);
                            else walkTowardEncounter(actItem, true);
                        };
                    })(it);
                    row.appendChild(ab);
                } else {
                    var tag = document.createElement('span');
                    tag.style.cssText = 'font-size:12px;color:' + (done ? '#86efac' : '#7b6f60') + ';font-weight:700;';
                    tag.textContent = done ? '✓' : '■';
                    row.appendChild(tag);
                }
                drawer.appendChild(row);
            }
        }

        function triggerEncounter(item) {
            if (!item || !item.enc) return;
            if (!isItemUnlocked(item)) {
                shakeT = 1;
                setWhisper('Uma grade de ferro tranca o avanço — conclua a etapa atual primeiro.', 'locked');
                scheduleFrame();
                return;
            }
            if (walkAnim) {
                walkAnim = null;
                walkQueue = [];
                previewPath = null;
            }
            persist();
            if (typeof opts.onTriggerEncounter === 'function') {
                opts.onTriggerEncounter(item.enc, item.stageIdx, item);
            }
        }

        function startWalkPath(path, onArrive) {
            if (!path || path.length < 2) {
                if (onArrive) onArrive();
                return;
            }
            walkQueue = path.slice(1);
            previewPath = path.slice();
            walkAnim = {
                fromX: tokenX,
                fromY: tokenY,
                target: walkQueue.shift(),
                t: 0,
                dur: tier === 'lite' ? 120 : 165,
                onArrive: onArrive || null
            };
            var nextC = hexCenter(walkAnim.target[0], walkAnim.target[1]);
            walkAnim.toX = nextC.x;
            walkAnim.toY = nextC.y;
            scheduleFrame();
        }

        function walkTowardEncounter(item, openOnArrive) {
            if (!item || walkAnim) return;
            if (!isItemUnlocked(item)) {
                shakeT = 1;
                setWhisper('Uma grade de ferro sela este corredor — conclua a etapa atual antes de avançar.', 'locked');
                scheduleFrame();
                return;
            }
            if (hexDistOddR(pCol, pRow, item.col, item.row) <= 1) {
                setWhisper(catVisual(item.enc).whisper, 'alert');
                if (openOnArrive) triggerEncounter(item);
                return;
            }
            var blocked = getBlockedHexMap();
            delete blocked[hexKey(item.col, item.row)];
            var path = findPath(grid, cols, rows, pCol, pRow, item.col, item.row, blocked);
            if (!path || path.length < 2) {
                setWhisper('Passagem bloqueada até concluir a câmara anterior.', 'locked');
                return;
            }
            // Para no hex adjacente a camara para manter tensao e acao deliberada
            if (path.length > 2) path = path.slice(0, path.length - 1);
            startWalkPath(path, function () {
                updateUi();
                setWhisper(catVisual(item.enc).whisper, 'alert');
                if (openOnArrive) triggerEncounter(item);
            });
        }

        function tryMoveTo(tc, tr) {
            if (walkAnim) return;
            if (!isWalkable(grid, tc, tr)) {
                setWhisper('Muralha maciça de pedra — tente outro corredor.', '');
                return;
            }
            var encAt = getEncounterAt(tc, tr);
            if (encAt && !isItemUnlocked(encAt)) {
                shakeT = 1;
                setWhisper('Uma grade de ferro sela esta câmara — supere a etapa anterior primeiro.', 'locked');
                scheduleFrame();
                return;
            }
            if (encAt && !clearedSet[encAt.enc.id]) {
                walkTowardEncounter(encAt, hexDistOddR(pCol, pRow, tc, tr) <= 1);
                return;
            }
            if (encAt && encAt.isCamp && isCampUnlocked(encAt) && hexDistOddR(pCol, pRow, tc, tr) <= 1) {
                triggerEncounter(encAt);
                return;
            }
            var blocked = getBlockedHexMap();
            var path = findPath(grid, cols, rows, pCol, pRow, tc, tr, blocked);
            if (!path) {
                shakeT = 1;
                setWhisper('Caminho selado pela etapa atual.', 'locked');
                scheduleFrame();
                return;
            }
            panX *= 0.25;
            panY *= 0.25;
            startWalkPath(path, function () {
                updateUi();
                var adj = getAdjacentActionable();
                if (adj) {
                    setWhisper(catVisual(adj.enc).whisper, 'alert');
                }
            });
        }

        function stepDir(dx, dy) {
            if (walkAnim) return;
            var nc = pCol + dx;
            var nr = pRow + dy;
            if (!isWalkable(grid, nc, nr)) {
                // Em hex odd-r, tentar diagonal adjacente mais proxima no eixo pedido
                var nb = hexNeighbors(pCol, pRow, cols, rows);
                var best = null;
                var bestDot = -1;
                for (var i = 0; i < nb.length; i++) {
                    if (!isWalkable(grid, nb[i][0], nb[i][1])) continue;
                    var dot = (nb[i][0] - pCol) * dx + (nb[i][1] - pRow) * dy;
                    if (dot > bestDot) { bestDot = dot; best = nb[i]; }
                }
                if (best && bestDot > 0) { nc = best[0]; nr = best[1]; }
                else return;
            }
            tryMoveTo(nc, nr);
        }

        function resize() {
            var rect = viewport.getBoundingClientRect();
            viewW = Math.max(240, Math.floor(rect.width || 360));
            viewH = Math.max(220, Math.floor(rect.height || 300));
            var cw = Math.floor(viewW * dpr);
            var ch = Math.floor(viewH * dpr);
            if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw;
                canvas.height = ch;
                canvas.style.width = viewW + 'px';
                canvas.style.height = viewH + 'px';
                draw(performance.now());
            } else {
                scheduleDraw();
            }
        }

        var HEX_COS = [], HEX_SIN = [];
        for (var _hi = 0; _hi < 6; _hi++) {
            var _ha = (Math.PI / 180) * (60 * _hi - 30);
            HEX_COS.push(Math.cos(_ha));
            HEX_SIN.push(Math.sin(_ha));
        }
        function drawHexPoly(cx, cy, radius) {
            ctx.beginPath();
            for (var i = 0; i < 6; i++) {
                var px = cx + radius * HEX_COS[i];
                var py = cy + radius * HEX_SIN[i];
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
        }

        function draw(now) {
            if (disposed || !ctx || (typeof document !== 'undefined' && document.hidden)) return;
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = '#0c0907';
            ctx.fillRect(0, 0, viewW, viewH);

            var shX = 0, shY = 0;
            if (shakeT > 0.01) {
                shX = (Math.random() - 0.5) * 6 * shakeT;
                shY = (Math.random() - 0.5) * 4 * shakeT;
            }
            ctx.translate(viewW * 0.5 + panX + shX, viewH * 0.5 + panY + shY);
            ctx.scale(zoom, zoom);
            ctx.translate(-camX, -camY);

            var vr = visionRadius();
            var halfW = (viewW * 0.5) / zoom + hexSize * 1.45;
            var halfH = (viewH * 0.5) / zoom + hexSize * 1.45;
            var centerWX = camX - (panX + shX) / zoom;
            var centerWY = camY - (panY + shY) / zoom;
            var minWX = centerWX - halfW, maxWX = centerWX + halfW;
            var minWY = centerWY - halfH, maxWY = centerWY + halfH;
            // 1. Tiles
            for (var r = 0; r < rows; r++) {
                for (var c = 0; c < cols; c++) {
                    var ctr = hexCenter(c, r);
                    if (ctr.x < minWX || ctr.x > maxWX || ctr.y < minWY || ctr.y > maxWY) continue;
                    var k = hexKey(c, r);
                    var seen = !!visitedSet[k];
                    var d = hexDistOddR(pCol, pRow, c, r);
                    var inSight = d <= vr;
                    var ch = grid[r][c];
                    drawHexPoly(ctr.x, ctr.y, hexSize - 0.6);
                    if (!seen && !inSight) {
                        ctx.fillStyle = '#0d0a08';
                        ctx.fill();
                        continue;
                    }
                    if (ch === '#') {
                        ctx.fillStyle = inSight ? '#261f19' : '#181410';
                        ctx.fill();
                        ctx.strokeStyle = inSight ? 'rgba(92,76,58,0.45)' : 'rgba(55,45,35,0.35)';
                        ctx.lineWidth = 1;
                        ctx.stroke();
                        if (inSight) {
                            drawHexPoly(ctr.x, ctr.y - 3, hexSize - 3.5);
                            ctx.fillStyle = '#332920';
                            ctx.fill();
                        }
                    } else {
                        var base = '#2a221a';
                        if (ch === 'o') base = '#33291e';
                        else if (ch === 'i') base = '#3a241f';
                        else if (ch === 'E') base = '#2e3824';
                        ctx.fillStyle = base;
                        ctx.fill();
                        ctx.strokeStyle = inSight ? 'rgba(196,149,58,0.22)' : 'rgba(90,74,56,0.16)';
                        ctx.lineWidth = 0.85;
                        ctx.stroke();
                        if (!inSight) {
                            ctx.fillStyle = 'rgba(12,9,7,0.52)';
                            ctx.fill();
                        } else if (d <= 2) {
                            ctx.fillStyle = 'rgba(255,196,105,0.06)';
                            ctx.fill();
                        }
                        if (ch === 'E') {
                            ctx.save();
                            ctx.strokeStyle = 'rgba(134,239,172,0.85)';
                            ctx.lineWidth = 1.6;
                            ctx.beginPath();
                            ctx.arc(ctr.x, ctr.y + 1, hexSize * 0.32, Math.PI, 0, false);
                            ctx.moveTo(ctr.x - hexSize * 0.32, ctr.y + 1);
                            ctx.lineTo(ctr.x - hexSize * 0.32, ctr.y + 7);
                            ctx.moveTo(ctr.x + hexSize * 0.32, ctr.y + 1);
                            ctx.lineTo(ctr.x + hexSize * 0.32, ctr.y + 7);
                            ctx.stroke();
                            ctx.restore();
                        }
                    }
                }
            }

            // 2. Zonas atmosfericas (leves — gradientes radiais simples)
            var zones = Array.isArray(dgMap.atmosphereZones) ? dgMap.atmosphereZones : [];
            for (var zi = 0; zi < zones.length; zi++) {
                var z = zones[zi];
                if (!visitedSet[hexKey(z.col, z.row)] && hexDistOddR(pCol, pRow, z.col, z.row) > vr + 1) continue;
                var zc = hexCenter(z.col, z.row);
                var zRad = (z.radius || 3.5) * hexSize * 1.1;
                if (zc.x + zRad < minWX || zc.x - zRad > maxWX || zc.y + zRad < minWY || zc.y - zRad > maxWY) continue;
                if (tier === 'lite') {
                    ctx.fillStyle = z.type === 'warm'
                        ? 'rgba(255,172,72,0.12)'
                        : (z.type === 'cold' ? 'rgba(105,190,255,0.11)' : 'rgba(220,56,56,0.11)');
                } else {
                    var grad = ctx.createRadialGradient(zc.x, zc.y, 4, zc.x, zc.y, zRad);
                    if (z.type === 'warm') {
                        grad.addColorStop(0, 'rgba(255,172,72,0.24)');
                        grad.addColorStop(1, 'rgba(255,172,72,0)');
                    } else if (z.type === 'cold') {
                        grad.addColorStop(0, 'rgba(105,190,255,0.20)');
                        grad.addColorStop(1, 'rgba(105,190,255,0)');
                    } else {
                        grad.addColorStop(0, 'rgba(220,56,56,0.22)');
                        grad.addColorStop(1, 'rgba(220,56,56,0)');
                    }
                    ctx.fillStyle = grad;
                }
                ctx.beginPath();
                ctx.arc(zc.x, zc.y, zRad, 0, Math.PI * 2);
                ctx.fill();
            }

            // 3. Marcos visuais
            var lms = Array.isArray(dgMap.landmarks) ? dgMap.landmarks : [];
            for (var li = 0; li < lms.length; li++) {
                var lm = lms[li];
                if (!visitedSet[hexKey(lm.col, lm.row)]) continue;
                var lc = hexCenter(lm.col, lm.row);
                if (lc.x < minWX || lc.x > maxWX || lc.y < minWY || lc.y > maxWY) continue;
                ctx.save();
                ctx.font = '700 12px serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                if (lm.type === 'bonfire') {
                    ctx.fillStyle = '#fb923c';
                    ctx.beginPath();
                    ctx.arc(lc.x, lc.y, 6, 0, Math.PI * 2);
                    ctx.fill();
                } else if (lm.type === 'throne') {
                    ctx.fillStyle = '#d4af37';
                    ctx.fillText('♛', lc.x, lc.y);
                } else if (lm.type === 'banner') {
                    ctx.fillStyle = '#b91c1c';
                    ctx.fillRect(lc.x - 2, lc.y - 7, 4, 14);
                } else if (lm.type === 'armorpile') {
                    ctx.fillStyle = '#93c5fd';
                    ctx.fillRect(lc.x - 5, lc.y - 4, 10, 8);
                } else if (lm.type === 'bonepile') {
                    ctx.strokeStyle = '#d6cfc2';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.moveTo(lc.x - 5, lc.y - 4); ctx.lineTo(lc.x + 5, lc.y + 4);
                    ctx.moveTo(lc.x + 5, lc.y - 4); ctx.lineTo(lc.x - 5, lc.y + 4);
                    ctx.stroke();
                }
                ctx.restore();
            }

            // 4. Previa do caminho dourado tracejado
            if (previewPath && previewPath.length >= 2) {
                ctx.save();
                ctx.setLineDash([4, 4]);
                ctx.strokeStyle = 'rgba(255,215,0,0.72)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                var p0 = hexCenter(previewPath[0][0], previewPath[0][1]);
                ctx.moveTo(p0.x, p0.y);
                for (var pi = 1; pi < previewPath.length; pi++) {
                    var pp = hexCenter(previewPath[pi][0], previewPath[pi][1]);
                    ctx.lineTo(pp.x, pp.y);
                }
                ctx.stroke();
                ctx.restore();
            }

            // 5. Marcadores de camaras / barreiras / selos
            var activeIdx = getActiveIdx();
            for (var ei = 0; ei < ordered.length; ei++) {
                var item = ordered[ei];
                var ec = hexCenter(item.col, item.row);
                if (ec.x < minWX || ec.x > maxWX || ec.y < minWY || ec.y > maxWY) continue;
                var ek = hexKey(item.col, item.row);
                var eSeen = !!visitedSet[ek] || ei === activeIdx;
                if (!eSeen && !clearedSet[item.enc.id]) continue;
                var done = !!clearedSet[item.enc.id];
                var unlocked = isItemUnlocked(item);
                var cv = catVisual(item.enc);

                ctx.save();
                if (!done && unlocked) {
                    if (ei === activeIdx && tier !== 'lite') {
                        ctx.beginPath();
                        ctx.arc(ec.x, ec.y, hexSize * 0.78, 0, Math.PI * 2);
                        ctx.strokeStyle = 'rgba(255,215,0,0.42)';
                        ctx.lineWidth = 1.6;
                        ctx.stroke();
                    }
                    ctx.beginPath();
                    ctx.arc(ec.x, ec.y, hexSize * 0.62, 0, Math.PI * 2);
                    ctx.fillStyle = cv.fill;
                    ctx.fill();
                    ctx.lineWidth = (ei === activeIdx) ? 2.4 : 1.5;
                    ctx.strokeStyle = cv.color;
                    ctx.stroke();
                    ctx.fillStyle = cv.color;
                    ctx.font = '700 13px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(cv.glyph, ec.x, ec.y + 0.5);
                } else if (done) {
                    ctx.beginPath();
                    ctx.arc(ec.x, ec.y, hexSize * 0.44, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(20,46,28,0.92)';
                    ctx.fill();
                    ctx.strokeStyle = '#4ade80';
                    ctx.lineWidth = 1.6;
                    ctx.stroke();
                    ctx.fillStyle = '#86efac';
                    ctx.font = '700 11px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('✓', ec.x, ec.y + 0.5);
                } else {
                    // Grade de ferro selando etapas futuras
                    ctx.beginPath();
                    ctx.arc(ec.x, ec.y, hexSize * 0.48, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(22,18,16,0.9)';
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(156,163,175,0.55)';
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                    ctx.strokeStyle = 'rgba(156,163,175,0.75)';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(ec.x - 4, ec.y - 5); ctx.lineTo(ec.x - 4, ec.y + 5);
                    ctx.moveTo(ec.x, ec.y - 6); ctx.lineTo(ec.x, ec.y + 6);
                    ctx.moveTo(ec.x + 4, ec.y - 5); ctx.lineTo(ec.x + 4, ec.y + 5);
                    ctx.stroke();
                }
                ctx.restore();
            }

            // 6. Poeira de passos
            for (var di = 0; di < dust.length; di++) {
                var dp = dust[di];
                ctx.fillStyle = 'rgba(214,190,150,' + (dp.a * 0.45).toFixed(2) + ')';
                ctx.beginPath();
                ctx.arc(dp.x, dp.y, dp.r, 0, Math.PI * 2);
                ctx.fill();
            }

            // 7. Token da comitiva (estilo standee circular dourado de combate)
            ctx.save();
            if (torchBonusSteps > 0) {
                ctx.beginPath();
                ctx.arc(tokenX, tokenY, hexSize * 0.84, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(251,191,36,0.42)';
                ctx.lineWidth = tier === 'lite' ? 1.6 : 2.2;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(tokenX, tokenY, hexSize * 0.56, 0, Math.PI * 2);
            ctx.fillStyle = '#1b140d';
            ctx.fill();
            ctx.lineWidth = 2.6;
            ctx.strokeStyle = '#ffd700';
            ctx.stroke();
            ctx.fillStyle = '#ffe89e';
            ctx.font = '700 12px Cinzel,serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            var initChar = (opts.playerName || 'A').charAt(0).toUpperCase();
            ctx.fillText(initChar, tokenX, tokenY + 0.5);
            ctx.restore();

            ctx.restore();
            lastDraw = now;
        }

        function tick(now) {
            rafId = null;
            if (disposed || (typeof document !== 'undefined' && document.hidden)) return;
            var dt = Math.min(48, Math.max(8, now - (lastDraw || now)));
            var keepGoing = false;

            if (shakeT > 0.01) {
                shakeT = Math.max(0, shakeT - dt * 0.0045);
                if (shakeT > 0.01) keepGoing = true;
                else shakeT = 0;
            }

            var camK = 1 - Math.pow(0.76, dt / 16.6667);
            if (walkAnim) {
                walkAnim.t += dt;
                var frac = Math.min(1, walkAnim.t / walkAnim.dur);
                var ease = 1 - Math.pow(1 - frac, 3);
                tokenX = walkAnim.fromX + (walkAnim.toX - walkAnim.fromX) * ease;
                tokenY = walkAnim.fromY + (walkAnim.toY - walkAnim.fromY) * ease;
                camX += (tokenX - camX) * camK;
                camY += (tokenY - camY) * camK;
                if (frac >= 1) {
                    pCol = walkAnim.target[0];
                    pRow = walkAnim.target[1];
                    if (dustCap > 0 && dust.length < dustCap) {
                        dust.push({ x: tokenX, y: tokenY + 6, r: 3.5, a: 1 });
                    }
                    if (torchBonusSteps > 0) torchBonusSteps--;
                    revealFrom(pCol, pRow);
                    persist();
                    if (walkQueue.length > 0) {
                        var nextStep = walkQueue.shift();
                        var nxtC = hexCenter(nextStep[0], nextStep[1]);
                        walkAnim.fromX = tokenX;
                        walkAnim.fromY = tokenY;
                        walkAnim.target = nextStep;
                        walkAnim.toX = nxtC.x;
                        walkAnim.toY = nxtC.y;
                        walkAnim.t = 0;
                    } else {
                        var cb = walkAnim.onArrive;
                        walkAnim = null;
                        previewPath = null;
                        updateUi();
                        if (cb) cb();
                        else if (grid[pRow] && grid[pRow][pCol] === 'E') {
                            setWhisper('Você está diante do portão de saída — use Retornar ao Mapa Regional se quiser recuar.', '');
                        }
                    }
                }
                keepGoing = true;
            } else {
                var targetP = hexCenter(pCol, pRow);
                if (Math.abs(camX - targetP.x) > 0.5 || Math.abs(camY - targetP.y) > 0.5) {
                    camX += (targetP.x - camX) * camK;
                    camY += (targetP.y - camY) * camK;
                    keepGoing = true;
                }
            }

            if (dust.length > 0) {
                for (var di = dust.length - 1; di >= 0; di--) {
                    dust[di].a -= dt * 0.0022;
                    dust[di].r += dt * 0.005;
                    if (dust[di].a <= 0) dust.splice(di, 1);
                }
                if (dust.length > 0) keepGoing = true;
            }

            draw(now);
            if (keepGoing) scheduleFrame();
        }

        function scheduleFrame() {
            if (disposed || rafId !== null) return;
            rafId = requestAnimationFrame(tick);
        }

        // Botoes de acao
        btnPrimary.onclick = function () {
            if (walkAnim) return;
            var adj = getAdjacentActionable();
            if (adj) {
                triggerEncounter(adj);
                return;
            }
            var act = getActiveIdx();
            if (act >= 0 && ordered[act]) {
                walkTowardEncounter(ordered[act], true);
            } else if (typeof opts.onAllCleared === 'function') {
                opts.onAllCleared();
            }
        };

        btnInspect.onclick = function () {
            var actIdx = getActiveIdx();
            var act = actIdx >= 0 ? ordered[actIdx] : null;
            var nearTrap = false;
            var _actCat = (act && act.enc) ? String(act.enc.category || '').toLowerCase() : '';
            if ((_actCat === 'trap' || _actCat === 'hazard') && hexDistOddR(pCol, pRow, act.col, act.row) <= 4) {
                nearTrap = true;
            }
            var cKey = 'c_' + Math.floor(pCol / 3) + '_' + Math.floor(pRow / 3);
            if (!cluesFound[cKey]) {
                cluesFound[cKey] = true;
                cluesCount++;
                persist();
            }
            setWhisper(buildClueText(dgMap, act, nearTrap, cluesCount), nearTrap ? 'alert' : 'ok');
            scheduleDraw();
        };

        btnTorch.onclick = function () {
            if (torchBonusSteps >= 4) {
                setWhisper('A tocha já arde no brilho máximo — avance pelos corredores para revelar mais trechos.', 'alert');
                return;
            }
            torchBonusSteps = 4;
            revealFrom(pCol, pRow);
            persist();
            updateUi();
            setWhisper('Você ergue a tocha bem alto: as sombras recuam revelando novos trechos da masmorra.', 'alert');
            scheduleDraw();
        };

        stageBtn.onclick = function () {
            if (!drawer.classList.contains('is-open')) {
                renderDrawer();
                drawer.classList.add('is-open');
            } else {
                drawer.classList.remove('is-open');
            }
        };

        btnZIn.onclick = function () { var nz = Math.min(2.0, zoom + 0.2); if (nz !== zoom) { zoom = nz; scheduleDraw(); } };
        btnZOut.onclick = function () { var nz = Math.max(0.65, zoom - 0.2); if (nz !== zoom) { zoom = nz; scheduleDraw(); } };
        btnCenter.onclick = function () { panX = 0; panY = 0; setTokenImmediate(); scheduleDraw(); };

        // Pan / Pinch-Zoom / Wheel / Clique
        var drag = null;
        var pointers = {};
        var pinch = null;
        function _ptDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
        function onPointerDown(e) {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
            var ids = Object.keys(pointers);
            if (ids.length === 2) {
                var a = pointers[ids[0]], b = pointers[ids[1]];
                pinch = { d0: Math.max(10, _ptDist(a, b)), z0: zoom, px0: panX, py0: panY };
                drag = null;
            } else if (ids.length === 1) {
                drag = { x: e.clientX, y: e.clientY, px: panX, py: panY, moved: false };
            }
            try { canvas.setPointerCapture(e.pointerId); } catch (_c) {}
        }
        function onPointerMove(e) {
            var _mp = pointers[e.pointerId];
            if (!_mp) return;
            _mp.x = e.clientX;
            _mp.y = e.clientY;
            var ids = Object.keys(pointers);
            if (ids.length === 2 && pinch) {
                var a = pointers[ids[0]], b = pointers[ids[1]];
                var nextZ = Math.max(0.65, Math.min(2.0, pinch.z0 * (_ptDist(a, b) / pinch.d0)));
                var k = nextZ / pinch.z0;
                panX = Math.max(-240, Math.min(240, pinch.px0 * k));
                panY = Math.max(-240, Math.min(240, pinch.py0 * k));
                zoom = nextZ;
                scheduleDraw();
                return;
            }
            if (!drag) return;
            var dx = e.clientX - drag.x;
            var dy = e.clientY - drag.y;
            if (Math.abs(dx) > 6 || Math.abs(dy) > 6) drag.moved = true;
            if (drag.moved) {
                panX = Math.max(-240, Math.min(240, drag.px + dx));
                panY = Math.max(-240, Math.min(240, drag.py + dy));
                scheduleDraw();
            }
        }
        function onPointerUp(e) {
            try { canvas.releasePointerCapture(e.pointerId); } catch (_c) {}
            delete pointers[e.pointerId];
            var rem = Object.keys(pointers);
            if (rem.length < 2 && pinch) {
                pinch = null;
                if (rem.length === 1) {
                    var rp = pointers[rem[0]];
                    drag = { x: rp.x, y: rp.y, px: panX, py: panY, moved: true };
                }
                return;
            }
            if (!drag) return;
            var wasMoved = drag.moved;
            drag = null;
            if (wasMoved) return;
            var rect = canvas.getBoundingClientRect();
            var h = pickHex(e.clientX - rect.left, e.clientY - rect.top);
            if (!h) return;
            if (!visitedSet[hexKey(h.col, h.row)] && hexDistOddR(pCol, pRow, h.col, h.row) > visionRadius()) {
                setWhisper('Trecho coberto pela escuridão — avance passo a passo ou erga a tocha.', '');
                return;
            }
            tryMoveTo(h.col, h.row);
        }
        function onPointerCancel(e) {
            try { canvas.releasePointerCapture(e.pointerId); } catch (_c) {}
            delete pointers[e.pointerId];
            var remC = Object.keys(pointers);
            if (remC.length < 2) {
                pinch = null;
                if (remC.length === 1) {
                    var rc = pointers[remC[0]];
                    drag = { x: rc.x, y: rc.y, px: panX, py: panY, moved: true };
                    return;
                }
            }
            drag = null;
        }
        function onWheel(e) {
            e.preventDefault();
            var factor = e.deltaY < 0 ? 1.12 : 0.89;
            var nextZ = Math.max(0.65, Math.min(2.0, zoom * factor));
            if (nextZ !== zoom) { zoom = nextZ; scheduleDraw(); }
        }
        function onKeyDown(e) {
            if (disposed || !document.getElementById('pointcrawl-dungeon-modal')) return;
            if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName || '')) return;
            var k = e.key;
            if (drawer.classList.contains('is-open')) {
                if (k === 'Escape' || k === 'e' || k === 'E') { e.preventDefault(); drawer.classList.remove('is-open'); }
                return;
            }
            if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); stepDir(0, -1); }
            else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); stepDir(0, 1); }
            else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); stepDir(-1, 0); }
            else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); stepDir(1, 0); }
            else if (k === '+' || k === '=') { e.preventDefault(); var nzi = Math.min(2.0, zoom + 0.2); if (nzi !== zoom) { zoom = nzi; scheduleDraw(); } }
            else if (k === '-' || k === '_') { e.preventDefault(); var nzo = Math.max(0.65, zoom - 0.2); if (nzo !== zoom) { zoom = nzo; scheduleDraw(); } }
            else if (k === 'c' || k === 'C') { e.preventDefault(); panX = 0; panY = 0; setTokenImmediate(); scheduleDraw(); }
            else if (k === 'i' || k === 'I') { e.preventDefault(); btnInspect.click(); }
            else if (k === 't' || k === 'T') { e.preventDefault(); btnTorch.click(); }
            else if (k === 'e' || k === 'E') { e.preventDefault(); stageBtn.click(); }
        }

        var drawRaf = null;
        function scheduleDraw() {
            if (disposed || drawRaf !== null) return;
            drawRaf = requestAnimationFrame(function (now) {
                drawRaf = null;
                if (!disposed) draw(now);
            });
        }
        var resizeRaf = null;
        function scheduleResize() {
            if (disposed || resizeRaf !== null) return;
            resizeRaf = requestAnimationFrame(function () {
                resizeRaf = null;
                if (!disposed) resize();
            });
        }
        function onVisChange() {
            if (!disposed && typeof document !== 'undefined' && !document.hidden && (walkAnim || dust.length > 0)) {
                scheduleFrame();
            }
        }
        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('pointermove', onPointerMove);
        canvas.addEventListener('pointerup', onPointerUp);
        canvas.addEventListener('pointercancel', onPointerCancel);
        canvas.addEventListener('wheel', onWheel, { passive: false });
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('resize', scheduleResize);
        document.addEventListener('visibilitychange', onVisChange);

        var initAct = getActiveIdx();
        if (initAct >= 0 && ordered[initAct]) {
            setWhisper('Toque no piso iluminado para explorar ou pressione Avançar rumo à próxima câmara.', '');
        } else {
            setWhisper('Todas as câmaras principais foram superadas. Você pode acampar ou retornar ao mapa.', 'ok');
        }
        updateUi();
        resize();

        return {
            getOrdered: function () { return ordered; },
            refresh: function (newClearedIds) {
                if (Array.isArray(newClearedIds)) {
                    clearedSet = {};
                    newClearedIds.forEach(function (id) { if (id) clearedSet[id] = true; });
                }
                persist();
                updateUi();
                scheduleDraw();
            },
            destroy: function () {
                disposed = true;
                if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
                if (drawRaf !== null) { cancelAnimationFrame(drawRaf); drawRaf = null; }
                if (resizeRaf !== null) { cancelAnimationFrame(resizeRaf); resizeRaf = null; }
                canvas.removeEventListener('pointerdown', onPointerDown);
                canvas.removeEventListener('pointermove', onPointerMove);
                canvas.removeEventListener('pointerup', onPointerUp);
                canvas.removeEventListener('pointercancel', onPointerCancel);
                canvas.removeEventListener('wheel', onWheel);
                window.removeEventListener('keydown', onKeyDown);
                window.removeEventListener('resize', scheduleResize);
                document.removeEventListener('visibilitychange', onVisChange);
            }
        };
    }

    global.DungeonHexDelver = {
        mount: mount,
        getOrderedEncounters: getOrderedEncounters,
        snapToWalkable: snapToWalkable,
        computeBfsDistances: computeBfsDistances,
        findPath: findPath
    };
})(typeof window !== 'undefined' ? window : globalThis);
