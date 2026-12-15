/**
 * Cenarios taticos 3D D&D 5e para o prototipo em Three.js.
 * Grid Odd-R Pointy-Top (8x7 hexes; cada hex = 1,5m / 5 pes).
 */
(function (global) {
    'use strict';

    var COLS = 8;
    var ROWS = 7;

    function key(c, r) {
        return c + ',' + r;
    }

    function buildBaseGrid(defaultTile, defaultElev) {
        var cells = {};
        for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
                cells[key(c, r)] = {
                    col: c,
                    row: r,
                    tile: defaultTile || 'stone',
                    elev: defaultElev || 0,
                    obstacle: null, // 'pillar' | 'wall' | 'brazier' | 'rock'
                    cover: 0,       // 0 none, 2 half (+2 CA), 5 three-quarters (+5 CA), 99 total
                    blocksMove: false,
                    blocksLos: false,
                    difficult: false,
                    hazard: null    // 'lava' | null
                };
            }
        }
        return cells;
    }

    function applyCells(cells, patches) {
        for (var i = 0; i < patches.length; i++) {
            var p = patches[i];
            var k = key(p.col, p.row);
            if (!cells[k]) continue;
            var target = cells[k];
            for (var prop in p) {
                if (Object.prototype.hasOwnProperty.call(p, prop)) {
                    target[prop] = p[prop];
                }
            }
        }
        return cells;
    }

    function createCryptScenario() {
        var cells = buildBaseGrid('stone', 0);
        applyCells(cells, [
            // Plataformas elevadas ao norte e degraus
            { col: 0, row: 0, tile: 'marble', elev: 2 },
            { col: 1, row: 0, tile: 'marble', elev: 2 },
            { col: 0, row: 1, tile: 'marble', elev: 2 },
            { col: 1, row: 1, tile: 'marble', elev: 2 },
            { col: 2, row: 1, tile: 'stone', elev: 1 },
            { col: 1, row: 2, tile: 'stone', elev: 1 },

            { col: 5, row: 0, tile: 'marble', elev: 1 },
            { col: 6, row: 0, tile: 'marble', elev: 2 },
            { col: 7, row: 0, tile: 'marble', elev: 2 },
            { col: 5, row: 1, tile: 'marble', elev: 1 },
            { col: 6, row: 1, tile: 'marble', elev: 1 },

            // Pequena elevacao tatica no flanco sudoeste
            { col: 0, row: 5, tile: 'stone', elev: 1 },
            { col: 0, row: 6, tile: 'stone', elev: 1 },
            { col: 1, row: 6, tile: 'stone', elev: 1 },

            // Poca de agua rasa (terreno dificil)
            { col: 6, row: 3, tile: 'water', elev: 0, difficult: true },
            { col: 6, row: 4, tile: 'water', elev: 0, difficult: true },
            { col: 7, row: 3, tile: 'water', elev: 0, difficult: true },

            // Pilares macicos (Cobertura Total / 3/4)
            { col: 2, row: 3, tile: 'stone', elev: 0, obstacle: 'pillar', cover: 99, blocksMove: true, blocksLos: true },
            { col: 5, row: 3, tile: 'stone', elev: 0, obstacle: 'pillar', cover: 99, blocksMove: true, blocksLos: true },

            // Muretas baixas de marmore (Meia Cobertura +2 CA)
            { col: 3, row: 3, tile: 'stone', elev: 0, obstacle: 'wall', cover: 2, blocksMove: true, blocksLos: false },
            { col: 1, row: 2, tile: 'stone', elev: 1, obstacle: 'wall', cover: 2, blocksMove: true, blocksLos: false },
            { col: 4, row: 4, tile: 'stone', elev: 0, obstacle: 'wall', cover: 2, blocksMove: true, blocksLos: false },

            // Braseiros com luz dinamica de tocha
            { col: 2, row: 2, tile: 'stone', elev: 0, obstacle: 'brazier', cover: 2, blocksMove: true, blocksLos: false },
            { col: 5, row: 4, tile: 'stone', elev: 0, obstacle: 'brazier', cover: 2, blocksMove: true, blocksLos: false }
        ]);

        return {
            id: 'cripta',
            name: 'Ruínas da Cripta',
            subtitle: 'Tochas, cobertura real e platôs elevados',
            biome: 'crypt',
            defaultLighting: 'dark',
            cols: COLS,
            rows: ROWS,
            cells: cells,
            units: [
                {
                    id: 'u_guer', name: 'Thorin', role: 'Guerreiro', team: 'ally',
                    portraitKey: 'guerreiro', col: 3, row: 5, hp: 44, maxHp: 44, ac: 18,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 7, dmgLabel: '1d8+4 cortante',
                    rangeMeters: 1.5, spellLight: false, darkvision: false, prone: false,
                    accent: '#c4953a'
                },
                {
                    id: 'u_mago', name: 'Lyra', role: 'Maga', team: 'ally',
                    portraitKey: 'mago', col: 2, row: 6, hp: 28, maxHp: 28, ac: 13,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 7, dmgLabel: '2d10 fogo (Raio)',
                    rangeMeters: 18, spellLight: false, darkvision: false, prone: false,
                    canFly: true, accent: '#60a5fa'
                },
                {
                    id: 'u_cler', name: 'Aldric', role: 'Clérigo', team: 'ally',
                    portraitKey: 'clerigo', col: 5, row: 5, hp: 36, maxHp: 36, ac: 17,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 6, dmgLabel: '1d8+3 radiante',
                    rangeMeters: 9, spellLight: true, darkvision: false, prone: false,
                    accent: '#fbbf24'
                },
                {
                    id: 'e_esq', name: 'Esqueleto Guerreiro', role: 'Morto-Vivo', team: 'enemy',
                    portraitKey: 'esqueleto_guerreiro', col: 4, row: 2, hp: 32, maxHp: 32, ac: 15,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 5, dmgLabel: '1d8+3 cortante',
                    rangeMeters: 1.5, darkvision: true, prone: false, accent: '#ef4444'
                },
                {
                    id: 'e_gob', name: 'Goblin Arqueiro', role: 'Atirador', team: 'enemy',
                    portraitKey: 'goblin_arqueiro', col: 1, row: 1, hp: 18, maxHp: 18, ac: 14,
                    moveMax: 9, flyMeters: 0, size: 'small', atkBonus: 5, dmgLabel: '1d6+3 perfurante',
                    rangeMeters: 18, darkvision: true, prone: false, accent: '#ef4444'
                },
                {
                    id: 'e_tum', name: 'Criatura Tumular', role: 'Morto-Vivo', team: 'enemy',
                    portraitKey: 'criatura_tumular', col: 5, row: 1, hp: 42, maxHp: 42, ac: 14,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 6, dmgLabel: '1d8+3 necrótico',
                    rangeMeters: 1.5, darkvision: true, prone: false, accent: '#a855f7'
                }
            ]
        };
    }

    function createCanyonScenario() {
        // Desfiladeiro: penhasco norte (+2), penhasco sul (+2), ponte central (+2) e leito rochoso (0)
        var cells = buildBaseGrid('dirt', 0);
        var r, c;
        // Penhasco norte (rows 0..1)
        for (r = 0; r <= 1; r++) {
            for (c = 0; c < COLS; c++) {
                cells[key(c, r)].tile = 'rock';
                cells[key(c, r)].elev = 2;
            }
        }
        // Penhasco sul (rows 5..6)
        for (r = 5; r <= 6; r++) {
            for (c = 0; c < COLS; c++) {
                cells[key(c, r)].tile = 'rock';
                cells[key(c, r)].elev = 2;
            }
        }
        // Ponte de pedra ligando penhasco norte ao sul no centro (cols 3..4, rows 2..4)
        applyCells(cells, [
            { col: 3, row: 2, tile: 'marble', elev: 2 },
            { col: 4, row: 2, tile: 'marble', elev: 2 },
            { col: 3, row: 3, tile: 'marble', elev: 2 },
            { col: 4, row: 3, tile: 'marble', elev: 2 },
            { col: 3, row: 4, tile: 'marble', elev: 2 },
            { col: 4, row: 4, tile: 'marble', elev: 2 },

            // Rampa natural de pedra do leito (0 -> 1 -> 2) no flanco esquerdo
            { col: 0, row: 4, tile: 'stone', elev: 1 },
            { col: 1, row: 4, tile: 'stone', elev: 1 },
            { col: 0, row: 2, tile: 'stone', elev: 1 },

            // Riacho no fundo do desfiladeiro
            { col: 1, row: 3, tile: 'water', elev: 0, difficult: true },
            { col: 2, row: 3, tile: 'water', elev: 0, difficult: true },
            { col: 5, row: 3, tile: 'water', elev: 0, difficult: true },
            { col: 6, row: 3, tile: 'water', elev: 0, difficult: true },

            // Rochas altas e muretas nos penhascos
            { col: 1, row: 5, tile: 'rock', elev: 2, obstacle: 'wall', cover: 2, blocksMove: true, blocksLos: false },
            { col: 5, row: 1, tile: 'rock', elev: 2, obstacle: 'pillar', cover: 99, blocksMove: true, blocksLos: true },
            { col: 2, row: 1, tile: 'rock', elev: 2, obstacle: 'wall', cover: 2, blocksMove: true, blocksLos: false },

            // Braseiros de vigilia nas pontas da ponte
            { col: 2, row: 4, tile: 'marble', elev: 2, obstacle: 'brazier', cover: 2, blocksMove: true, blocksLos: false },
            { col: 4, row: 1, tile: 'marble', elev: 2, obstacle: 'brazier', cover: 2, blocksMove: true, blocksLos: false }
        ]);

        return {
            id: 'desfiladeiro',
            name: 'Desfiladeiro da Ponte',
            subtitle: 'Altitudes reais, queda da ponte e combate aéreo',
            biome: 'canyon',
            defaultLighting: 'dusk',
            cols: COLS,
            rows: ROWS,
            cells: cells,
            units: [
                {
                    id: 'u_guer', name: 'Thorin', role: 'Guerreiro', team: 'ally',
                    portraitKey: 'guerreiro', col: 3, row: 3, hp: 44, maxHp: 44, ac: 18,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 7, dmgLabel: '1d8+4 cortante',
                    rangeMeters: 1.5, spellLight: false, darkvision: false, prone: false,
                    accent: '#c4953a'
                },
                {
                    id: 'u_pat', name: 'Kaelen', role: 'Patrulheiro', team: 'ally',
                    portraitKey: 'patrulheiro', col: 1, row: 6, hp: 38, maxHp: 38, ac: 16,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 8, dmgLabel: '1d8+4 arco longo',
                    rangeMeters: 24, spellLight: false, darkvision: true, prone: false,
                    accent: '#34d399'
                },
                {
                    id: 'u_lad', name: 'Vex', role: 'Ladina', team: 'ally',
                    portraitKey: 'ladino', col: 5, row: 5, hp: 31, maxHp: 31, ac: 15,
                    moveMax: 10.5, flyMeters: 0, size: 'medium', atkBonus: 7, dmgLabel: '1d6+4+3d6 furtivo',
                    rangeMeters: 9, spellLight: false, darkvision: true, prone: false,
                    accent: '#f59e0b'
                },
                {
                    id: 'e_orc', name: 'Orc Guerreiro', role: 'Brutamontes', team: 'enemy',
                    portraitKey: 'orc_guerreiro', col: 4, row: 3, hp: 38, maxHp: 38, ac: 15,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 6, dmgLabel: '1d12+4 cortante',
                    rangeMeters: 1.5, darkvision: true, prone: false, accent: '#ef4444'
                },
                {
                    id: 'e_gar', name: 'Gárgula', role: 'Voadora', team: 'enemy',
                    portraitKey: 'gargula', col: 2, row: 2, hp: 45, maxHp: 45, ac: 15,
                    moveMax: 12, flyMeters: 4.5, size: 'medium', atkBonus: 6, dmgLabel: '1d8+3 garras',
                    rangeMeters: 1.5, darkvision: true, prone: false, canFly: true, accent: '#a855f7'
                },
                {
                    id: 'e_gob', name: 'Goblin Atirador', role: 'Atirador', team: 'enemy',
                    portraitKey: 'goblin_arqueiro', col: 6, row: 1, hp: 18, maxHp: 18, ac: 14,
                    moveMax: 9, flyMeters: 0, size: 'small', atkBonus: 5, dmgLabel: '1d6+3 perfurante',
                    rangeMeters: 18, darkvision: true, prone: false, accent: '#ef4444'
                }
            ]
        };
    }

    function createDragonScenario() {
        var cells = buildBaseGrid('basalt', 0);
        applyCells(cells, [
            // Rios e pocas de lava incandescente (dano ao pisar + brilho quente)
            { col: 0, row: 2, tile: 'lava', elev: 0, difficult: true, hazard: 'lava' },
            { col: 0, row: 3, tile: 'lava', elev: 0, difficult: true, hazard: 'lava' },
            { col: 1, row: 3, tile: 'lava', elev: 0, difficult: true, hazard: 'lava' },
            { col: 6, row: 3, tile: 'lava', elev: 0, difficult: true, hazard: 'lava' },
            { col: 7, row: 3, tile: 'lava', elev: 0, difficult: true, hazard: 'lava' },
            { col: 7, row: 4, tile: 'lava', elev: 0, difficult: true, hazard: 'lava' },

            // Altar elevado do Dragao (norte)
            { col: 3, row: 0, tile: 'marble', elev: 1 },
            { col: 4, row: 0, tile: 'marble', elev: 1 },
            { col: 5, row: 0, tile: 'marble', elev: 1 },
            { col: 3, row: 1, tile: 'marble', elev: 1 },
            { col: 4, row: 1, tile: 'marble', elev: 1 },
            { col: 5, row: 1, tile: 'marble', elev: 1 },

            // Degraus laterais sul
            { col: 1, row: 5, tile: 'stone', elev: 1 },
            { col: 6, row: 5, tile: 'stone', elev: 1 },

            // Pilares runicos para abrigo de sopro de fogo
            { col: 2, row: 3, tile: 'basalt', elev: 0, obstacle: 'pillar', cover: 99, blocksMove: true, blocksLos: true },
            { col: 5, row: 3, tile: 'basalt', elev: 0, obstacle: 'pillar', cover: 99, blocksMove: true, blocksLos: true },
            { col: 3, row: 4, tile: 'basalt', elev: 0, obstacle: 'wall', cover: 2, blocksMove: true, blocksLos: false },

            // Braseiros do salao
            { col: 2, row: 1, tile: 'basalt', elev: 0, obstacle: 'brazier', cover: 2, blocksMove: true, blocksLos: false },
            { col: 6, row: 1, tile: 'basalt', elev: 0, obstacle: 'brazier', cover: 2, blocksMove: true, blocksLos: false }
        ]);

        return {
            id: 'dragao',
            name: 'Forja do Dragão',
            subtitle: 'Chefe Grande, lava perigosa e proteção em colunas',
            biome: 'volcano',
            defaultLighting: 'dusk',
            cols: COLS,
            rows: ROWS,
            cells: cells,
            units: [
                {
                    id: 'u_guer', name: 'Thorin', role: 'Guerreiro', team: 'ally',
                    portraitKey: 'guerreiro', col: 3, row: 5, hp: 48, maxHp: 48, ac: 18,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 7, dmgLabel: '1d8+4 cortante',
                    rangeMeters: 1.5, spellLight: false, darkvision: false, prone: false,
                    accent: '#c4953a'
                },
                {
                    id: 'u_mago', name: 'Lyra', role: 'Maga', team: 'ally',
                    portraitKey: 'mago', col: 1, row: 5, hp: 30, maxHp: 30, ac: 14,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 7, dmgLabel: '2d10 fogo/gelo',
                    rangeMeters: 18, spellLight: false, darkvision: false, prone: false,
                    canFly: true, accent: '#60a5fa'
                },
                {
                    id: 'u_cler', name: 'Aldric', role: 'Clérigo', team: 'ally',
                    portraitKey: 'clerigo', col: 6, row: 5, hp: 38, maxHp: 38, ac: 17,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 6, dmgLabel: '1d8+3 radiante',
                    rangeMeters: 9, spellLight: true, darkvision: false, prone: false,
                    accent: '#fbbf24'
                },
                {
                    id: 'e_drag', name: 'Ignis, Dragão Vermelho', role: 'Chefe Grande', team: 'enemy',
                    portraitKey: 'dragao_vermelho', col: 4, row: 1, hp: 110, maxHp: 110, ac: 17,
                    moveMax: 12, flyMeters: 0, size: 'large', atkBonus: 8, dmgLabel: '2d10+5 mordida',
                    rangeMeters: 3.0, darkvision: true, prone: false, canFly: true, accent: '#f97316'
                },
                {
                    id: 'e_elem', name: 'Elemental do Fogo', role: 'Elemental', team: 'enemy',
                    portraitKey: 'elemental_fogo', col: 2, row: 2, hp: 48, maxHp: 48, ac: 14,
                    moveMax: 9, flyMeters: 0, size: 'medium', atkBonus: 6, dmgLabel: '2d6+3 ígneo',
                    rangeMeters: 1.5, darkvision: true, prone: false, accent: '#fb923c'
                },
                {
                    id: 'e_gob', name: 'Goblin Batedor', role: 'Atirador', team: 'enemy',
                    portraitKey: 'goblin_arqueiro', col: 6, row: 2, hp: 18, maxHp: 18, ac: 14,
                    moveMax: 9, flyMeters: 0, size: 'small', atkBonus: 5, dmgLabel: '1d6+3 perfurante',
                    rangeMeters: 18, darkvision: true, prone: false, accent: '#ef4444'
                }
            ]
        };
    }

    global.COMBAT3D_SCENARIOS = {
        cripta: createCryptScenario,
        desfiladeiro: createCanyonScenario,
        dragao: createDragonScenario
    };
})(typeof window !== 'undefined' ? window : this);
