/**
 * party-client.js — Cliente Frontend para Comitiva Multiplayer D&D 5e
 * Lendas de Valdoria — Design System Canônico
 * Regra Soberana Zero: Tolerância zero. Nomenclatura estrita de aventureiros, personagens e comitiva.
 */
(function (global) {
    'use strict';

    if (global.vPartyClient) return;

    var _cfg = {
        apiBase: '',
        uid: null,
        charId: '',
        name: 'Aventureiro',
        cls: 'Guerreiro',
        icon: '◆',
        level: 1,
        hp: 20,
        maxHp: 20,
        mp: 10,
        maxMp: 10,
        armorClass: 14,
        pollIntervalMs: 2500,
    };

    var _partyState = null;
    var _pollTimer = null;
    var _isPolling = false;
    var _activeLootTimer = null;
    var _activeReactionTimer = null;
    var _activeGhostingPromptMemberId = null;
    var _lastSeenCombatSummaryId = null;

    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function _partyToast(msg, type, dur) {
        if (typeof window.__V_PARTY_RAW_TOAST_FN === 'function') window.__V_PARTY_RAW_TOAST_FN(_esc(msg), type, dur);
        else if (typeof window.vToast === 'function') window.vToast(_esc(msg), type, dur);
    }


    // Elementos DOM cacheados
    var _hudEl = null;
    var _modalOverlayEl = null;

    // Classes canônicas que podem declarar Necessidade por tipo de equipamento
    var PROFICIENCY_MAP = {
        martial_weapons: ['Guerreiro', 'Paladino', 'Bárbaro', 'Patrulheiro'],
        simple_weapons: ['Guerreiro', 'Paladino', 'Bárbaro', 'Patrulheiro', 'Ladino', 'Clérigo', 'Druida', 'Bardo', 'Monge', 'Bruxo'],
        heavy_armor: ['Guerreiro', 'Paladino'],
        medium_armor: ['Guerreiro', 'Paladino', 'Bárbaro', 'Patrulheiro', 'Clérigo', 'Druida'],
        light_armor: ['Guerreiro', 'Paladino', 'Bárbaro', 'Patrulheiro', 'Clérigo', 'Druida', 'Ladino', 'Bardo', 'Bruxo'],
        arcane_focus: ['Mago', 'Feiticeiro', 'Bruxo', 'Bardo'],
        divine_focus: ['Clérigo', 'Paladino'],
        nature_focus: ['Druida', 'Patrulheiro'],
    };

    function _getApiBase() {
        if (_cfg.apiBase) return _cfg.apiBase.replace(/\/$/, '');
        if (global.ApiDiscovery && global.ApiDiscovery.getBase) {
            var b = global.ApiDiscovery.getBase();
            if (b) return b.replace(/\/$/, '');
        }
        return '';
    }

    async function _request(endpoint, body, method) {
        var base = _getApiBase();
        var url = base + endpoint;
        var m = method || (body ? 'POST' : 'GET');
        var headers = { 'Content-Type': 'application/json' };

        var token = null;
        try {
            token = localStorage.getItem('v_auth_token') || sessionStorage.getItem('v_auth_token');
        } catch (e) {}
        if (token) {
            headers['Authorization'] = 'Bearer ' + token;
        }

        var opts = {
            method: m,
            headers: headers,
        };
        if (body && m !== 'GET') {
            opts.body = JSON.stringify(body);
        }

        try {
            var res = await fetch(url, opts);
            if (!res.ok) {
                var errJson = {};
                try { errJson = await res.json(); } catch (_) {}
                throw new Error(errJson.error || ('Erro HTTP ' + res.status));
            }
            return await res.json();
        } catch (err) {
            console.warn('[PartyClient] Falha na rota ' + endpoint + ':', err.message);
            throw err;
        }
    }

    function _hpClass(current, max) {
        if (!max || max <= 0) return 'hp-mid';
        var pct = Math.round((current / max) * 100);
        if (global.vBarHpClass) return global.vBarHpClass(pct);
        if (pct > 60) return 'hp-high';
        if (pct > 25) return 'hp-mid';
        return 'hp-low';
    }

    function _isClassEligibleForNeed(itemType, itemTags, charClass) {
        if (!charClass) return false;
        var tags = Array.isArray(itemTags) ? itemTags : [];

        // Focos e catalisadores
        if (tags.indexOf('arcane_focus') !== -1 || tags.indexOf('wand') !== -1 || tags.indexOf('staff') !== -1) {
            return (PROFICIENCY_MAP.arcane_focus || []).indexOf(charClass) !== -1;
        }
        if (tags.indexOf('divine_focus') !== -1 || tags.indexOf('holy_symbol') !== -1) {
            return (PROFICIENCY_MAP.divine_focus || []).indexOf(charClass) !== -1;
        }
        if (tags.indexOf('nature_focus') !== -1) {
            return (PROFICIENCY_MAP.nature_focus || []).indexOf(charClass) !== -1;
        }

        // Armaduras
        if (itemType === 'heavy_armor') return (PROFICIENCY_MAP.heavy_armor || []).indexOf(charClass) !== -1;
        if (itemType === 'medium_armor') return (PROFICIENCY_MAP.medium_armor || []).indexOf(charClass) !== -1;
        if (itemType === 'light_armor') return (PROFICIENCY_MAP.light_armor || []).indexOf(charClass) !== -1;

        // Armas
        if (itemType === 'martial_weapon' || tags.indexOf('martial') !== -1) {
            return (PROFICIENCY_MAP.martial_weapons || []).indexOf(charClass) !== -1;
        }
        if (itemType === 'weapon' || itemType === 'simple_weapon') {
            return (PROFICIENCY_MAP.simple_weapons || []).indexOf(charClass) !== -1;
        }

        // Consumíveis e pergaminhos: utilizáveis por todos
        if (itemType === 'potion' || itemType === 'scroll' || itemType === 'consumable' || itemType === 'ring' || itemType === 'amulet') return true;
        if (tags.indexOf('consumable') !== -1 || tags.indexOf('potion') !== -1 || tags.indexOf('scroll') !== -1 || tags.indexOf('ring') !== -1 || tags.indexOf('amulet') !== -1 || tags.indexOf('clothing') !== -1) return true;

        return false;
    }

    // ── HUD da Comitiva ──────────────────────────────────────────────────────────

    function _ensureHud() {
        if (_hudEl && _hudEl.isConnected) return _hudEl;
        _hudEl = document.getElementById('v-party-hud');
        if (!_hudEl) {
            _hudEl = document.createElement('div');
            _hudEl.id = 'v-party-hud';
            _hudEl.className = 'v-party-hud';
            _hudEl.style.display = 'none';
            document.body.appendChild(_hudEl);
        }
        return _hudEl;
    }

    function _renderHud() {
        var hud = _ensureHud();
        if (!_partyState || !_partyState.session_id) {
            hud.style.display = 'none';
            return;
        }

        hud.style.display = 'flex';
        var members = _partyState.members || [];
        var sid = _partyState.session_id;

        var html = '';
        var inspiration = typeof _partyState.party_inspiration === 'number' ? _partyState.party_inspiration : 0;

        html += '<div class="v-party-hud-bar">';
        html += '  <div class="v-party-hud-title">';
        html += '    <span>◆ Comitiva</span>';
        html += '    <span class="v-party-code-badge" id="v-party-copy-code" title="Toque para copiar código da sala">#' + _esc(sid) + '</span>';
        if (_partyState.dungeon_threat) {
            var dt = _partyState.dungeon_threat;
            html += '    <span class="v-party-threat-badge threat-' + _esc(dt.stage_id || 'silent') + '" title="' + _esc(dt.stage_desc || '') + '">◆ ' + _esc(dt.stage_name || 'Silencioso') + ' (' + Number(dt.alert_level || 0) + '%)</span>';
        }
        html += '  </div>';
        html += '  <div class="v-party-hud-controls">';
        html += '    <button type="button" class="v-party-icon-btn" id="v-party-btn-reactions" title="Configurar Matriz de Reações Automáticas">◆ Reações</button>';
        html += '    <button type="button" class="v-party-icon-btn" id="v-party-btn-stash">Baú</button>';
        html += '    <button type="button" class="v-party-icon-btn" id="v-party-btn-camp">Acampamento</button>';
        html += '    <button type="button" class="v-party-icon-btn" id="v-party-btn-lore">Diário</button>';
        html += '    <button type="button" class="v-party-icon-btn" id="v-party-btn-pings">Sinais</button>';
        html += '    <button type="button" class="v-party-icon-btn" id="v-party-btn-lobby">Sala</button>';
        html += '  </div>';
        html += '</div>';

        // Alerta de Corda / Turn Timer Combat2
        if (_partyState.combat && _partyState.combat.rope_active) {
            html += '<div class="v-party-rope-badge">';
            html += '  <span>◆ Turno esgotando: ' + Number(_partyState.combat.turn_time_left || 0) + 's (Esquiva Automática iminente)</span>';
            html += '</div>';
        }

        // Bônus de Ímpeto Tático & Ritmo do Bloco (Pilar 5 — D&D 5e / BG3 Chess-Clock)
        if (_partyState.combat) {
            var cState = _partyState.combat;
            var tStart = cState.turn_started_at || 0;
            var tMax = cState.turn_timeout_seconds || 30.0;
            var nowSec = Date.now() / 1000;
            var tElapsed = tStart > 0 ? Math.max(0, nowSec - tStart) : 0;
            var tRemaining = Math.max(0, Math.ceil(tMax - tElapsed));
            var isMomentum = (tStart > 0 && tElapsed <= 15.0);

            if (isMomentum) {
                html += '<div class="v-party-momentum-banner" title="Ímpeto Tático: Conclua as ações do bloco cooperativo em menos de 15s para ganhar +5 de Inspiração de Comitiva!">';
                html += '  <span class="v-party-momentum-tag">◆ ÍMPETO TÁTICO ATIVO</span>';
                html += '  <span class="v-party-momentum-clock">▸ ' + Number(tRemaining || 0) + 's (+5s por ação)</span>';
                html += '</div>';
            }
        }

        // Alerta de Fogo Amigo & Intenções Compartilhadas (Shared Intent Ghosts & Friendly Fire)
        if (_partyState.combat && _partyState.combat.active_intents) {
            var cIntents = _partyState.combat.active_intents;
            var cKeys = Object.keys(cIntents);
            if (cKeys.length > 0) {
                var hasFfAlert = false;
                var ffNames = [];
                for (var fIdx = 0; fIdx < cKeys.length; fIdx++) {
                    var itmObj = cIntents[cKeys[fIdx]];
                    if (itmObj && itmObj.friendly_fire_warning) {
                        hasFfAlert = true;
                        ffNames.push(itmObj.actor_name || ('Aventureiro #' + cKeys[fIdx]));
                    }
                }
                if (hasFfAlert) {
                    html += '<div class="v-party-friendly-fire-alert">';
                    html += '  <span>◇ ALERTA DE FOGO AMIGO: Área de dispersão sob risco disparada por ' + _esc(ffNames.join(', ')) + '!</span>';
                    html += '</div>';
                }
                html += '<div class="v-party-intents-wrap">';
                html += '  <div style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1))); font-weight:700; color:#ffd700; text-transform:uppercase;">◆ Intenções da Comitiva:</div>';
                for (var ik = 0; ik < cKeys.length; ik++) {
                    var intData = cIntents[cKeys[ik]];
                    var aName = intData.actor_name || ('Membro #' + cKeys[ik]);
                    var aDesc = intData.desc || intData.type || 'Ação em preparo';
                    html += '  <div class="v-party-intent-row">';
                    html += '    <span><strong>' + _esc(aName) + ':</strong> ' + _esc(aDesc) + '</span>';
                    if (intData.target_idx != null) {
                        html += '    <span style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1))); color:#ffb74d;">◆ Alvo #' + _esc(intData.target_idx) + '</span>';
                    }
                    html += '  </div>';
                }
                html += '</div>';
            }
        }

        // Barra de Inspiração da Comitiva D&D 5e (0 a 100)
        html += '<div class="v-party-inspiration-wrap">';
        html += '  <div class="v-party-inspiration-header">';
        html += '    <span>✦ Inspiração da Comitiva</span>';
        html += '    <span>' + Number(inspiration || 0) + '/100</span>';
        html += '  </div>';
        html += '  <div class="v-party-inspiration-track">';
        html += '    <div class="v-party-inspiration-fill" style="width:' + Number(inspiration || 0) + '%;"></div>';
        html += '  </div>';
        if (inspiration >= 100) {
            html += '  <button type="button" class="v-party-feat-btn" id="v-party-btn-feat">◆ Conclamar Proeza de Comitiva</button>';
        }
        html += '</div>';

        html += '<div class="v-party-members-grid">';
        for (var i = 0; i < members.length; i++) {
            var m = members[i];
            var isLeader = (m.uid === _partyState.leader_uid);
            var isMe = (m.uid === _cfg.uid);
            var hpPct = m.max_hp > 0 ? Math.min(100, Math.max(0, Math.round((m.hp / m.max_hp) * 100))) : 0;
            var mpPct = m.max_mp > 0 ? Math.min(100, Math.max(0, Math.round((m.mp / m.max_mp) * 100))) : 0;
            var hpTier = _hpClass(m.hp, m.max_hp);

            var cardClass = 'v-party-member-card';
            if (m.is_current_turn) cardClass += ' is-active-turn';
            if (m.is_connected === false || m.is_online === false) cardClass += ' is-offline';

            html += '<div class="' + cardClass + '" data-uid="' + _esc(m.uid) + '">';
            html += '  <div class="v-party-member-header">';
            html += '    <div class="v-party-avatar">';
            html += '      <span>' + _esc(m.icon || '◆') + '</span>';
            if (isLeader) {
                html += '      <span class="v-party-leader-crown" title="Líder da Comitiva">◆</span>';
            }
            html += '    </div>';
            html += '    <div class="v-party-info">';
            html += '      <div class="v-party-name">' + _esc(m.name || 'Aventureiro') + (isMe ? ' (Você)' : '') + '</div>';
            html += '      <div class="v-party-subtext">';
            html += '        <span>Nv.' + Number(m.level || 1) + ' ' + _esc(m.character_class || '') + '</span>';
            html += '        <span>◆ ' + Number(m.armor_class || 14) + '</span>';
            html += '      </div>';
            html += '    </div>';
            html += '  </div>';

            // Badges de Ausência e Controle Temporário
            if (m.controller_uid && m.controller_uid !== m.uid) {
                var isMeControlling = (m.controller_uid === _cfg.uid);
                html += '<div class="v-party-badge-controller">' + (isMeControlling ? '◆ Você está controlando' : '◆ Sob controle de aliado') + '</div>';
            } else if (m.is_ai_controlled) {
                html += '<div class="v-party-badge-ai">◇ IA Tática Ativa</div>';
            }

            // Badges de Ação Preparada (PHB p. 193)
            if (m.ready_action) {
                html += '<div class="v-party-ready-badge">◆ Ação Preparada</div>';
            }

            // Barras de PV e MP
            html += '  <div class="v-party-bars">';
            html += '    <div class="v-party-bar-label">';
            html += '      <span>PV</span><span>' + Number(m.hp || 0) + '/' + Number(m.max_hp || 0) + '</span>';
            html += '    </div>';
            html += '    <div class="v-party-bar-wrap v-party-bar-hp">';
            html += '      <div class="v-party-bar-fill ' + hpTier + '" style="width:' + hpPct + '%;"></div>';
            html += '    </div>';
            html += '    <div class="v-party-bar-label">';
            html += '      <span>PM</span><span>' + Number(m.mp || 0) + '/' + Number(m.max_mp || 0) + '</span>';
            html += '    </div>';
            html += '    <div class="v-party-bar-wrap v-party-bar-mp">';
            html += '      <div class="v-party-bar-fill" style="width:' + mpPct + '%;"></div>';
            html += '    </div>';
            html += '  </div>';

            html += '</div>';
        }
        html += '</div>';

        hud.innerHTML = html;

        // Listeners de controles
        var reactionsBtn = document.getElementById('v-party-btn-reactions');
        if (reactionsBtn) {
            reactionsBtn.onclick = function () {
                _openReactionMatrixModal();
            };
        }

        var copyBtn = document.getElementById('v-party-copy-code');
        if (copyBtn) {
            copyBtn.onclick = function () {
                var code = (_partyState && _partyState.session_id) || sid;
                if (!code) {
                    if (global.vToast) _partyToast('Nenhuma comitiva ativa no momento.', 'warn');
                    return;
                }
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(code).then(function () {
                        if (global.vToast) _partyToast('Código da comitiva copiado: #' + code, 'ok');
                    }).catch(function (err) {
                        console.warn('[PartyClient] Falha ao copiar código da comitiva:', err);
                        if (global.vToast) _partyToast('Não foi possível copiar automaticamente. Código: #' + code, 'warn');
                    });
                } else if (global.vToast) {
                    _partyToast('Código da comitiva: #' + code, 'info');
                }
            };
        }

        var pingsBtn = document.getElementById('v-party-btn-pings');
        if (pingsBtn) {
            pingsBtn.onclick = function () {
                _openPingPicker();
            };
        }

        var stashBtn = document.getElementById('v-party-btn-stash');
        if (stashBtn) {
            stashBtn.onclick = function () {
                _openSharedStashModal();
            };
        }

        var campBtn = document.getElementById('v-party-btn-camp');
        if (campBtn) {
            campBtn.onclick = function () {
                _openCampRestModal();
            };
        }

        var loreBtn = document.getElementById('v-party-btn-lore');
        if (loreBtn) {
            loreBtn.onclick = function () {
                _openLoreJournalModal();
            };
        }

        var featBtn = document.getElementById('v-party-btn-feat');
        if (featBtn) {
            featBtn.onclick = function () {
                _openPartyFeatModal();
            };
        }

        var lobbyBtn = document.getElementById('v-party-btn-lobby');
        if (lobbyBtn) {
            lobbyBtn.onclick = function () {
                _openLobbyModal();
            };
        }
    }

    // ── Polling & Sincronização Delta (Valve Source Protocol / Glenn Fiedler) ────

    function _applyStateDelta(delta, newVersion) {
        if (!_partyState) return;
        _partyState.turn_version = newVersion;
        if (typeof delta.party_inspiration === 'number') {
            _partyState.party_inspiration = delta.party_inspiration;
        }
        if (delta.shared_stash) {
            _partyState.shared_stash = delta.shared_stash;
        }
        if (delta.dialogue_helpers) {
            _partyState.dialogue_helpers = delta.dialogue_helpers;
        }
        if (delta.new_ping) {
            _renderPingWave(delta.new_ping);
        }
        if (delta.leader_migrated) {
            if (_partyState) _partyState.leader_uid = delta.leader_migrated.new_leader_uid;
            if (global.vToast) _partyToast('◆ Liderança transferida para ' + delta.leader_migrated.new_leader_name + ' (ausência do líder anterior)', 'info');
        }
        if (delta.auto_dodge) {
            if (global.vToast) _partyToast('◇ Turno esgotou: ' + delta.auto_dodge.actor_name + ' assumiu Esquiva automática!', 'warning');
        }
        if (delta.camp_rest_proposal) {
            _partyState.camp_rest_proposal = delta.camp_rest_proposal;
        }
        if (delta.camp_rest_resolved) {
            _partyState.camp_rest_proposal = null;
            if (delta.camp_rest_resolved.accepted && delta.camp_rest_resolved.outcome) {
                _showCampSummaryModal(delta.camp_rest_resolved.outcome);
            } else if (global.vToast) {
                _partyToast('◆ ' + (delta.camp_rest_resolved.reason || 'Descanso cancelado.'), 'err');
            }
        }
        if (delta.trade_requested) {
            _partyState.active_trade = delta.trade_requested;
            if (delta.trade_requested.p2_uid === _cfg.uid) {
                _showTradeInviteModal(delta.trade_requested);
            }
        }
        if (delta.trade_started || delta.trade_staged || delta.trade_locked || delta.trade_confirmed) {
            var tradeData = delta.trade_started || delta.trade_staged || delta.trade_locked || delta.trade_confirmed;
            _partyState.active_trade = tradeData;
            _refreshTradeModal(tradeData);
        }
        if (delta.trade_completed) {
            _partyState.active_trade = null;
            _closeTradeModal();
            if (global.vToast) {
                _partyToast('◆ Troca concluída com sucesso entre ' + delta.trade_completed.p1_name + ' e ' + delta.trade_completed.p2_name + '!', 'ok');
            }
        }
        if (delta.trade_cancelled) {
            _partyState.active_trade = null;
            _closeTradeModal();
            if (global.vToast) {
                _partyToast('◆ ' + (delta.trade_cancelled.reason || 'Negociação cancelada.'), 'warning');
            }
        }
        if (delta.death_save_broadcast) {
            var dsb = delta.death_save_broadcast;
            if (dsb.crit_success) {
                if (global.vToast) _partyToast('✦ MILAGRE EM CAMPO! ' + dsb.actorName + ' rolou Natural 20, recuperou 1 PV e se levantou!', 'ok');
            } else if (dsb.is_dead) {
                if (global.vToast) _partyToast('✕ Tragédia! ' + dsb.actorName + ' sucumbiu às salvaguardas contra a morte...', 'err');
            } else if (dsb.is_stable) {
                if (global.vToast) _partyToast('◆ ' + dsb.actorName + ' foi estabilizado a 0 PV e respira com alívio.', 'ok');
            } else {
                var sLabel = dsb.success ? 'Sucesso' : 'Falha';
                if (global.vToast) _partyToast('◆ Salvaguarda (' + dsb.actorName + '): d20=' + dsb.d20 + ' [' + sLabel + ' ' + dsb.total_successes + '/3 S, ' + dsb.total_failures + '/3 F]', dsb.success ? 'ok' : 'warning');
            }
        }
        if (delta.challenge_started || delta.challenge_update) {
            var chData = delta.challenge_started || delta.challenge_update;
            _partyState.active_challenge = chData;
            _showSkillChallengeModal(chData);
        }
        if (delta.hp_change) {
            var mems = _partyState.members || [];
            for (var uid in delta.hp_change) {
                for (var i = 0; i < mems.length; i++) {
                    if (mems[i].uid === parseInt(uid, 10)) {
                        mems[i].hp = delta.hp_change[uid];
                    }
                }
            }
        }
        if (delta.mp_change) {
            var memsMp = _partyState.members || [];
            for (var uidMp in delta.mp_change) {
                for (var iMp = 0; iMp < memsMp.length; iMp++) {
                    if (memsMp[iMp].uid === parseInt(uidMp, 10)) {
                        memsMp[iMp].mp = delta.mp_change[uidMp];
                    }
                }
            }
        }
        if (delta.connection_change) {
            var memsConn = _partyState.members || [];
            for (var uidC in delta.connection_change) {
                for (var iC = 0; iC < memsConn.length; iC++) {
                    if (memsConn[iC].uid === parseInt(uidC, 10)) {
                        memsConn[iC].is_connected = !!delta.connection_change[uidC];
                    }
                }
            }
        }
        if (delta.marching_formation) _partyState.marching_formation = delta.marching_formation;
        if (delta.dungeon_threat) _partyState.dungeon_threat = delta.dungeon_threat;
        if (delta.synergy) _partyState.synergy = delta.synergy;
        if (delta.loot_roll_resolved) {
            var lr = delta.loot_roll_resolved;
            if (Array.isArray(_partyState.active_loot_rolls)) {
                _partyState.active_loot_rolls = _partyState.active_loot_rolls.filter(function (x) { return x && x.roll_id !== lr.roll_id; });
            }
            if (global.vToast && lr.winner_name) {
                _partyToast('◆ ' + lr.winner_name + ' conquistou ' + (lr.item_name || 'o item') + '!', 'ok');
            }
        }
        if (delta.lore_discovery) {
            if (!_partyState.lore_journal) _partyState.lore_journal = { total_entries: 0, entries: {} };
            var disc = delta.lore_discovery;
            _partyState.lore_journal.entries[disc.entry_id] = disc;
            _partyState.lore_journal.total_entries = Object.keys(_partyState.lore_journal.entries).length;
            if (global.vToast) _partyToast('◆ Novo conhecimento registrado: ' + (disc.title || 'Fraqueza identificada!'), 'ok');
        }
        if (delta.combat_revivify) {
            var cr = delta.combat_revivify;
            if (global.vToast) _partyToast('✦ ' + cr.actorName + ' canalizou Reviver sobre ' + cr.targetName + '!', 'ok');
        }
    }

    async function _pollState() {
        if (!_partyState || !_partyState.session_id) return;
        try {
            var curVer = _partyState.turn_version || 0;
            var url = '/api/party/state?session_id=' + encodeURIComponent(_partyState.session_id) + '&uid=' + encodeURIComponent(_cfg.uid);
            if (curVer > 0) {
                url += '&ack_version=' + encodeURIComponent(curVer);
            }
            var data = await _request(url, null, 'GET');
            if (data && data.ok) {
                if (data.is_delta && data.delta) {
                    _applyStateDelta(data.delta, data.turn_version);
                } else if (data.state) {
                    _partyState = data.state;
                }
                _renderHud();
                _checkStateTriggers(_partyState);
            }
        } catch (e) {
            // Falha silenciosa de polling
        }
    }

    function _startPolling() {
        if (_isPolling) return;
        _isPolling = true;
        _pollTimer = setInterval(_pollState, _cfg.pollIntervalMs);
    }

    function _stopPolling() {
        _isPolling = false;
        if (_pollTimer) {
            clearInterval(_pollTimer);
            _pollTimer = null;
        }
    }

    // ── Streaming em Tempo Real (Server-Sent Events / SSE — D&D 5e Multiplayer) ──
    var _eventSource = null;

    function _startRealtimeStream() {
        if (typeof EventSource === 'undefined') {
            _startPolling();
            return;
        }
        if (_eventSource) return;

        var sid = _partyState && _partyState.session_id;
        if (!sid) return;

        var base = _getApiBase();
        var url = base + '/api/party/stream?session_id=' + encodeURIComponent(sid) + '&user_id=' + encodeURIComponent(_cfg.uid);

        try {
            _eventSource = new EventSource(url);

            _eventSource.addEventListener('initial_state', function (e) {
                try {
                    var data = JSON.parse(e.data);
                    if (data && data.state) {
                        _partyState = data.state;
                        _renderHud();
                        _checkStateTriggers(_partyState);
                    }
                } catch (err) {
                    console.warn('[PartyClient] SSE initial_state inválido:', err && err.message || err);
                }
            });

            _eventSource.addEventListener('state_update', function (e) {
                try {
                    var data = JSON.parse(e.data);
                    if (data.delta) {
                        _applyStateDelta(data.delta, data.turn_version);
                    } else if (data.state) {
                        _partyState = data.state;
                    }
                    _renderHud();
                    _checkStateTriggers(_partyState);
                } catch (err) {
                    console.warn('[PartyClient] SSE state_update inválido:', err && err.message || err);
                }
            });

            _eventSource.addEventListener('ping', function (e) {
                try {
                    var pingData = JSON.parse(e.data);
                    _renderPingWave(pingData);
                } catch (err) {
                    console.warn('[PartyClient] SSE ping inválido:', err && err.message || err);
                }
            });

            _eventSource.addEventListener('intent_update', function (e) {
                try {
                    var it = JSON.parse(e.data);
                    if (_partyState && _partyState.combat) {
                        _partyState.combat.active_intents = _partyState.combat.active_intents || {};
                        _partyState.combat.active_intents[String(it.actorUid)] = it.intent;
                        _renderHud();
                    }
                } catch (err) {
                    console.warn('[PartyClient] SSE intent_update inválido:', err && err.message || err);
                }
            });

            _eventSource.onerror = function () {
                // Em caso de instabilidade da conexão SSE, aciona o polling de contingência
                _stopRealtimeStream();
                _startPolling();
            };

            // Com o streaming SSE ativo, o polling opera apenas como heartbeat de segurança a cada 15s
            _cfg.pollIntervalMs = 15000;
            _startPolling();

        } catch (err) {
            _startPolling();
        }
    }

    function _stopRealtimeStream() {
        if (_eventSource) {
            try {
                _eventSource.close();
            } catch (_) {}
            _eventSource = null;
        }
        _cfg.pollIntervalMs = 2500;
    }

    function _checkStateTriggers(state) {
        // 1. Verifica sorteio de saque coletivo ativo (lista ou singular)
        var _activeLoot = state.active_loot_roll || (Array.isArray(state.active_loot_rolls) && state.active_loot_rolls.find(function (r) { return r && !r.resolved; }));
        if (_activeLoot && !_activeLootTimer) {
            _showLootModal(_activeLoot);
        }

        // 2. Proteção contra Ausência (Ghosting Protection — 1º Timeout de 30s)
        var members = state.members || [];
        for (var i = 0; i < members.length; i++) {
            var m = members[i];
            // Se o aliado está sem responder há >30s no combate, abre consulta aos aliados ativos
            if (m.uid !== _cfg.uid && m.needs_ghosting_decision && _activeGhostingPromptMemberId !== m.uid) {
                _showGhostingModal(m);
                break;
            }
        }

        // 3. Proposta de Acampamento e Descanso Consensual (Short / Long Rest)
        if (state.camp_rest_proposal && !document.getElementById('v-party-camp-vote-modal')) {
            var myV = state.camp_rest_proposal.votes && state.camp_rest_proposal.votes[_cfg.uid];
            if (!myV) {
                _showCampRestVoteModal(state.camp_rest_proposal);
            }
        }

        // 4. Negociação bilateral ativa
        if (state.active_trade) {
            if (state.active_trade.status === 'pending_accept' && state.active_trade.p2_uid === _cfg.uid && !document.getElementById('v-party-trade-invite-modal')) {
                _showTradeInviteModal(state.active_trade);
            } else if ((state.active_trade.status === 'staged' || state.active_trade.status === 'locked') && document.getElementById('v-party-trade-modal')) {
                _refreshTradeModal(state.active_trade);
            }
        }

        // 5. Modo Espectador e Salvaguardas Contra a Morte no combate
        if (state.combat && state.combat.is_spectator && state.combat.spectator_meta) {
            if (state.combat.spectator_meta.dying && !document.getElementById('v-party-death-save-modal')) {
                _showDeathSaveModal(state.combat);
            }
        }

        // 6. Desafios de Perícias Coletivas (Skill Challenges D&D 4e/5e)
        if (state.active_challenge) {
            if (state.active_challenge.status === 'active' && !document.getElementById('v-party-challenge-modal')) {
                _showSkillChallengeModal(state.active_challenge);
            } else if (document.getElementById('v-party-challenge-modal')) {
                _refreshSkillChallengeModal(state.active_challenge);
            }
        }

        // 7. Resumo Tático Pós-Combate & MVP Honors
        var _sumId = state.last_combat_summary && (state.last_combat_summary.compiled_at || state.last_combat_summary.summary_id || 'shown');
        if (state.last_combat_summary && _lastSeenCombatSummaryId !== _sumId) {
            if (!document.getElementById('v-party-summary-modal') && state.status !== 'combat' && state.status !== 'combat2') {
                _lastSeenCombatSummaryId = _sumId;
                _showTacticalSummaryModal(state.last_combat_summary);
            }
        }
    }

    // ── Modal de Proteção contra Ausência (1º Timeout de 30s) ───────────────────

    function _showGhostingModal(absentMember) {
        _activeGhostingPromptMemberId = absentMember.uid;
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-ghosting-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Alerta de Inatividade');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◇ Ausência de Aventureiro</div>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p><strong>' + _esc(absentMember.name || 'O companheiro') + '</strong> (' + _esc(absentMember.character_class || 'Aventureiro') + ') não respondeu à rodada nos últimos 30 segundos.</p>';
        html += '  <p style="color:#beb09b; font-size:13.5px; line-height:1.5;">Como a comitiva deseja prosseguir para manter o ritmo da batalha?</p>';
        html += '  <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-ghost-ai" style="min-height:44px; padding:10px; touch-action:manipulation;">';
        html += '      <span>◇ Ativar Controle por IA Tática</span>';
        html += '      <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); opacity:0.85;">Adota postura defensiva e ações seguras</span>';
        html += '    </button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-greed" id="v-ghost-takeover" style="min-height:44px; padding:10px; touch-action:manipulation;">';
        html += '      <span>◆ Assumir Controle Temporário</span>';
        html += '      <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); opacity:0.85;">Você comanda as ações até o aliado reconectar</span>';
        html += '    </button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var btnAi = document.getElementById('v-ghost-ai');
        if (btnAi) {
            btnAi.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/combat/action', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        action: { type: 'ghosting_delegate_ai', target_uid: absentMember.uid },
                    });
                    if (global.vToast) _partyToast('IA tática assumiu o turno de ' + absentMember.name, 'ok');
                } catch (e) {
                    if (global.vToast) _partyToast('Falha ao delegar para IA: ' + e.message, 'err');
                }
            };
        }

        var btnTakeover = document.getElementById('v-ghost-takeover');
        if (btnTakeover) {
            btnTakeover.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/combat/action', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        action: { type: 'ghosting_takeover', target_uid: absentMember.uid },
                    });
                    if (global.vToast) _partyToast('Você assumiu temporariamente o controle de ' + absentMember.name, 'ok');
                } catch (e) {
                    if (global.vToast) _partyToast('Falha ao assumir controle: ' + e.message, 'err');
                }
            };
        }
    }

    // ── Modal de Saque Coletivo (Need before Greed) ──────────────────────────────

    function _showLootModal(lootData) {
        if (!lootData) return;
        _closeModal();

        var rollId = lootData.roll_id || 'roll_' + Date.now();
        var itemName = lootData.item_name || 'Tesouro Encontrado';
        var itemType = lootData.item_type || 'weapon';
        var itemTags = lootData.tags || [];
        var icon = lootData.icon || '◆';
        var desc = lootData.description || 'Um valioso item encontrado pela comitiva.';

        var isEligibleNeed = _isClassEligibleForNeed(itemType, itemTags, _cfg.cls);

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-loot-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Sorteio de Espólios');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Distribuição de Saque</div>';
        html += '</div>';
        html += '<div class="v-party-timer-bar">';
        html += '  <div class="v-party-timer-bar-fill" id="v-loot-timer-fill" style="width:100%;"></div>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <div class="v-party-loot-item-preview">';
        html += '    <div class="v-party-loot-item-icon">' + _esc(icon) + '</div>';
        html += '    <div class="v-party-loot-item-info">';
        html += '      <div class="v-party-loot-item-name">' + _esc(itemName) + '</div>';
        html += '      <div class="v-party-loot-item-type">' + _esc(desc) + '</div>';
        html += '    </div>';
        html += '  </div>';

        html += '  <div class="v-party-loot-actions">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-loot-btn-need"' + (isEligibleNeed ? '' : ' disabled title="Sua classe (' + _esc(_cfg.cls) + ') não tem proficiência para Necessidade"') + '>';
        html += '      <span>◆ Necessidade</span>';
        html += '      <span style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1)));">' + (isEligibleNeed ? 'Prioridade de Uso' : 'Incompatível') + '</span>';
        html += '    </button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-greed" id="v-loot-btn-greed">';
        html += '      <span>◆ Ganância</span>';
        html += '      <span style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1)));">Sorteio Aberto</span>';
        html += '    </button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-loot-btn-pass">';
        html += '      <span>✖ Passar</span>';
        html += '      <span style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1)));">Abrir Mão</span>';
        html += '    </button>';
        html += '  </div>';

        html += '  <div class="v-party-loot-tally" id="v-loot-tally">◇ Aguardando votos dos membros da comitiva...</div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var fillEl = document.getElementById('v-loot-timer-fill');
        var startTime = Date.now();
        var durationMs = 15000;

        function updateTimer() {
            var elapsed = Date.now() - startTime;
            var remaining = Math.max(0, durationMs - elapsed);
            var pct = (remaining / durationMs) * 100;
            if (fillEl) fillEl.style.width = pct + '%';
            if (remaining <= 0) {
                _sendLootVote(rollId, 'pass');
            } else {
                _activeLootTimer = requestAnimationFrame(updateTimer);
            }
        }
        _activeLootTimer = requestAnimationFrame(updateTimer);

        function _sendLootVote(rId, choice) {
            if (_activeLootTimer) {
                cancelAnimationFrame(_activeLootTimer);
                _activeLootTimer = null;
            }
            var sid = _partyState && _partyState.session_id;
            _closeModal();
            if (!sid) return;
            _request('/api/party/loot/vote', {
                session_id: sid,
                user_id: _cfg.uid,
                roll_id: rId,
                choice: choice,
            }).then(function (res) {
                if (res && res.winner_name) {
                    if (global.vToast) _partyToast('◆ ' + res.winner_name + ' conquistou ' + itemName + '!', 'ok');
                }
            }).catch(function (e) {
                console.warn('[PartyClient] Falha no voto de saque:', e.message);
            });
        }

        var btnNeed = document.getElementById('v-loot-btn-need');
        if (btnNeed && isEligibleNeed) {
            btnNeed.onclick = function () { _sendLootVote(rollId, 'need'); };
        }
        var btnGreed = document.getElementById('v-loot-btn-greed');
        if (btnGreed) {
            btnGreed.onclick = function () { _sendLootVote(rollId, 'greed'); };
        }
        var btnPass = document.getElementById('v-loot-btn-pass');
        if (btnPass) {
            btnPass.onclick = function () { _sendLootVote(rollId, 'pass'); };
        }
    }

    // ── Prompt de Reação Imediata (6 Segundos Combat2) ──────────────────────────

    function _showReactionPrompt(reactionData, onResolve) {
        if (!reactionData) return;
        _closeModal();

        var triggerName = reactionData.attacker_name || 'Inimigo';
        var triggerDamage = reactionData.potential_damage || 0;
        var options = reactionData.options || [
            { id: 'shield', name: 'Escudo Arcano', icon: '◆', cost: '1 Slot Nv.1', desc: '+5 CA até próximo turno' },
            { id: 'parry', name: 'Aparar', icon: '◆', cost: 'Reação', desc: 'Soma bônus de maestria à CA' },
        ];

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-reaction-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Reação Tática');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-reaction-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Janela de Reação</div>';
        html += '</div>';
        html += '<div class="v-party-timer-bar">';
        html += '  <div class="v-party-timer-bar-fill" id="v-reaction-timer-fill" style="width:100%; background:linear-gradient(90deg, #ff5722, #ff9800);"></div>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="margin:0;"><strong>' + _esc(triggerName) + '</strong> desferiu um ataque iminente contra você! (Dano estimado: <strong>' + _esc(triggerDamage) + '</strong>).</p>';
        html += '  <div class="v-party-reaction-list">';

        for (var i = 0; i < options.length; i++) {
            var opt = options[i];
            html += '  <button type="button" class="v-party-reaction-opt" data-opt-id="' + _esc(opt.id) + '">';
            html += '    <div style="display:flex; align-items:center; gap:8px;">';
            html += '      <span style="font-size:18px;">' + _esc(opt.icon || '◆') + '</span>';
            html += '      <div>';
            html += '        <div style="font-weight:700; font-size:13px;">' + _esc(opt.name) + '</div>';
            html += '        <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#c7b59d;">' + _esc(opt.desc) + '</div>';
            html += '      </div>';
            html += '    </div>';
            html += '    <span class="v-party-reaction-cost">' + _esc(opt.cost || 'Reação') + '</span>';
            html += '  </button>';
        }

        html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-reaction-pass" style="min-height:44px; padding:10px; margin-top:4px; touch-action:manipulation;">';
        html += '    ✖ Não Reagir / Poupar Reação';
        html += '  </button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var fillEl = document.getElementById('v-reaction-timer-fill');
        var startTime = Date.now();
        var durationMs = 6000;

        function finishReaction(choiceId) {
            if (_activeReactionTimer) {
                cancelAnimationFrame(_activeReactionTimer);
                _activeReactionTimer = null;
            }
            _closeModal();
            if (typeof onResolve === 'function') {
                onResolve(choiceId);
            }
            _request('/api/party/combat/reaction', {
                session_id: _partyState ? _partyState.session_id : '',
                user_id: _cfg.uid,
                choice: choiceId,
            }).catch(function (e) {
                console.warn('[PartyClient] Falha ao despachar reação:', e.message);
            });
        }

        function updateTimer() {
            var elapsed = Date.now() - startTime;
            var remaining = Math.max(0, durationMs - elapsed);
            var pct = (remaining / durationMs) * 100;
            if (fillEl) fillEl.style.width = pct + '%';
            if (remaining <= 0) {
                finishReaction('pass');
            } else {
                _activeReactionTimer = requestAnimationFrame(updateTimer);
            }
        }
        _activeReactionTimer = requestAnimationFrame(updateTimer);

        var optBtns = card.querySelectorAll('.v-party-reaction-opt');
        for (var j = 0; j < optBtns.length; j++) {
            optBtns[j].onclick = function (ev) {
                var btn = ev.currentTarget;
                var oId = btn.getAttribute('data-opt-id');
                finishReaction(oId);
            };
        }

        var btnPass = document.getElementById('v-reaction-pass');
        if (btnPass) {
            btnPass.onclick = function () { finishReaction('pass'); };
        }
    }

    // ── Menu de Pings Táticos ────────────────────────────────────────────────────

    function _openPingPicker(hex_q, hex_r) {
        var existing = document.getElementById('v-party-ping-radial');
        if (existing) {
            existing.remove();
            return;
        }

        var menu = document.createElement('div');
        menu.id = 'v-party-ping-radial';
        menu.className = 'v-party-ping-radial';
        menu.style.top = '60px';
        menu.style.right = '12px';

        var pings = [
            { type: 'focus', icon: '◆', label: 'Foco no Alvo' },
            { type: 'danger', icon: '◇', label: 'Alerta de Perigo' },
            { type: 'march', icon: '▸', label: 'Ponto de Marcha' },
            { type: 'assist', icon: '◆', label: 'Socorro / Auxílio' },
            { type: 'loot', icon: '◆', label: 'Espólio Valioso' },
        ];

        var html = '<div style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1))); font-weight:700; color:var(--v-gold,#c4953a); margin-bottom:4px; text-transform:uppercase;">Pings Táticos</div>';
        for (var i = 0; i < pings.length; i++) {
            var p = pings[i];
            html += '<button type="button" class="v-party-ping-btn" data-type="' + p.type + '">';
            html += '  <span>' + _esc(p.icon) + '</span><span>' + _esc(p.label) + '</span>';
            html += '</button>';
        }
        menu.innerHTML = html;
        document.body.appendChild(menu);

        var btns = menu.querySelectorAll('.v-party-ping-btn');
        for (var j = 0; j < btns.length; j++) {
            btns[j].onclick = function (ev) {
                var pType = ev.currentTarget.getAttribute('data-type');
                menu.remove();
                _sendPing(pType, hex_q || 0, hex_r || 0);
            };
        }

        function onOutside(ev) {
            if (!menu.contains(ev.target) && ev.target.id !== 'v-party-btn-pings') {
                menu.remove();
                document.removeEventListener('click', onOutside);
            }
        }
        setTimeout(function () { document.addEventListener('click', onOutside); }, 50);
    }

    async function _sendPing(pingType, q, r, note) {
        if (!_partyState || !_partyState.session_id) return;
        try {
            var res = await _request('/api/party/ping', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                ping_type: pingType,
                hex_q: q,
                hex_r: r,
                note: note || '',
            });
            if (res && res.ping) {
                _renderPingWave(res.ping);
            }
        } catch (e) {
            var msg = (e && e.message && e.message.indexOf('429') !== -1)
                ? 'Você está sinalizando rápido demais. Aguarde alguns instantes.'
                : ('Erro ao enviar ping: ' + e.message);
            if (global.vToast) _partyToast(msg, 'warn');
        }
    }

    function _renderPingWave(ping) {
        var el = document.createElement('div');
        var _pt = String(ping.ping_type || 'focus').replace(/[^a-z_]/gi, ''); el.className = 'v-party-map-ping ping-' + (_pt || 'focus');
        var ico = '◆';
        if (ping.ping_type === 'danger') ico = '◇';
        else if (ping.ping_type === 'march') ico = '▸';
        else if (ping.ping_type === 'assist') ico = '◆';
        else if (ping.ping_type === 'loot') ico = '◆';
        el.innerHTML = ico;

        // Centraliza na tela ou busca elemento do hexágono se disponível
        var targetHex = document.querySelector('[data-q="' + ping.hex_q + '"][data-r="' + ping.hex_r + '"]');
        if (targetHex) {
            var rect = targetHex.getBoundingClientRect();
            el.style.left = (rect.left + rect.width / 2) + 'px';
            el.style.top = (rect.top + rect.height / 2) + 'px';
        } else if (typeof window.hexToScreen === 'function') {
            try {
                var pt = window.hexToScreen(ping.hex_q, ping.hex_r);
                if (pt && typeof pt.x === 'number') {
                    var cv = document.getElementById('main-canvas') || document.querySelector('canvas');
                    var cRect = cv ? cv.getBoundingClientRect() : { left: 0, top: 0 };
                    el.style.left = (cRect.left + pt.x) + 'px';
                    el.style.top = (cRect.top + pt.y) + 'px';
                } else {
                    el.style.left = '50%';
                    el.style.top = '50%';
                }
            } catch (_) {
                el.style.left = '50%';
                el.style.top = '50%';
            }
        } else {
            el.style.left = '50%';
            el.style.top = '50%';
        }

        document.body.appendChild(el);
        setTimeout(function () { el.remove(); }, 3500);
    }

    // ── Modal de Proezas de Comitiva (Regra Soberana #24) ────────────────────────

    function _openPartyFeatModal() {
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-feat-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Habilidade Cooperativa');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var feats = [
            {
                id: 'alento_coletivo',
                title: 'Alento Coletivo',
                subtitle: 'Proeza de Comitiva • Cura Coordenada',
                icon: '◆',
                explanation: 'A comitiva canaliza a inspiração mútua para reerguer as forças de todos os companheiros vivos.',
                consequences: 'Cura instantânea de 2d6 + 3 PV para cada aventureiro vivo do grupo e estabiliza companheiros caídos. Consome 100 pontos de Inspiração.',
            },
            {
                id: 'investida_coordenada',
                title: 'Investida Coordenada',
                subtitle: 'Proeza de Comitiva • Mobilidade Tática Coletiva',
                icon: '◆',
                explanation: 'O grupo sincroniza sua marcha em formação de assalto unificada.',
                consequences: 'Concede +3 metros (2 hexágonos) de deslocamento adicional para todos os membros na rodada e ignora terreno difícil. Consome 100 pontos de Inspiração.',
            },
            {
                id: 'vontade_inabalavel',
                title: 'Vontade Inabalável',
                subtitle: 'Proeza de Comitiva • Blindagem Moral e Espiritual',
                icon: '◆',
                explanation: 'A comitiva cerra fileiras e une suas vontades em determinação de ferro.',
                consequences: 'Concede Vantagem em todas as jogadas de proteção e salvaguarda por 1 rodada inteira. Consome 100 pontos de Inspiração.',
            },
        ];

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">✦ Conclamar Proeza de Comitiva</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-feat-close" aria-label="Fechar">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#d5c7b3; font-size:13.5px; line-height:1.55;">A sinergia e cooperação da equipe atingiram o ápice (100/100). Selecione a Proeza a ser conclamada:</p>';

        for (var i = 0; i < feats.length; i++) {
            var f = feats[i];
            html += '<div class="v-party-feat-card" style="background:rgba(30,22,16,0.85); border:1px solid rgba(196,149,58,0.3); border-radius:6px; padding:10px; margin-bottom:8px;">';
            html += '  <div style="font-size:14px; font-weight:700; color:#f3dfa2;">' + _esc(f.icon) + ' ' + _esc(f.title) + '</div>';
            html += '  <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#a09078; text-transform:uppercase;">' + _esc(f.subtitle) + '</div>';
            html += '  <div style="margin-top:6px; font-size:13px; line-height:1.5; color:#e0d2c0;"><strong>O Que Está Sendo Escolhido:</strong> ' + _esc(f.explanation) + '</div>';
            html += '  <div style="margin-top:4px; font-size:13px; line-height:1.5; color:#c4953a;"><strong>Benefícios & Consequências:</strong> ' + _esc(f.consequences) + '</div>';
            html += '  <div style="display:flex; gap:8px; margin-top:8px;">';
            html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need v-btn-trigger-feat" data-feat-id="' + _esc(f.id) + '" style="flex:1; min-height:44px; padding:10px; touch-action:manipulation;">✔ Conclamar ' + _esc(f.title) + '</button>';
            html += '  </div>';
            html += '</div>';
        }

        html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-feat-back" style="width:100%; min-height:40px; padding:8px; margin-top:4px; touch-action:manipulation;">← Voltar ao Jogo</button>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var closeBtn = document.getElementById('v-feat-close');
        if (closeBtn) closeBtn.onclick = _closeModal;
        var backBtn = document.getElementById('v-feat-back');
        if (backBtn) backBtn.onclick = _closeModal;

        var triggerBtns = card.querySelectorAll('.v-btn-trigger-feat');
        for (var k = 0; k < triggerBtns.length; k++) {
            triggerBtns[k].onclick = async function (ev) {
                var sid = _partyState && _partyState.session_id;
                var fId = ev.currentTarget.getAttribute('data-feat-id');
                _closeModal();
                if (!sid) return;
                try {
                    var res = await _request('/api/party/feat/trigger', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        feat_id: fId,
                    });
                    if (global.vToast) _partyToast('Proeza conclamada com sucesso!', 'ok');
                    await _pollState();
                } catch (err) {
                    if (global.vToast) _partyToast('Falha ao conclamar proeza: ' + err.message, 'err');
                }
            };
        }
    }

    // ── Modal de Mochila Compartilhada da Comitiva (Shared Stash) ───────────────

    function _openSharedStashModal() {
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-stash-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Baú da Comitiva');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var stash = (_partyState && _partyState.shared_stash) ? _partyState.shared_stash : [];

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Baú Compartilhado da Comitiva</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-stash-close" aria-label="Fechar">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#d5c7b3; font-size:13.5px; line-height:1.55;">Recursos comuns (poções, tochas, pergaminhos) partilhados livremente entre os aventureiros da comitiva.</p>';

        if (stash.length === 0) {
            html += '  <div style="text-align:center; padding:16px; color:#888; font-size:13.5px; line-height:1.5;">O baú compartilhado está vazio no momento.</div>';
        } else {
            html += '  <div style="display:flex; flex-direction:column; gap:6px; max-height:220px; overflow-y:auto;">';
            for (var i = 0; i < stash.length; i++) {
                var it = stash[i];
                html += '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:rgba(30,22,16,0.8); border:1px solid rgba(196,149,58,0.25); border-radius:5px; padding:6px 10px;">';
                html += '  <div style="min-width:0; flex:1;">';
                html += '    <div style="font-size:13px; font-weight:700; color:#f3dfa2; overflow-wrap:anywhere;">' + _esc(it.name) + ' <span style="color:#aaa;">(x' + _esc(it.quantity) + ')</span></div>';
                html += '    <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#888;">' + _esc(it.item_type) + '</div>';
                html += '  </div>';
                html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-need v-btn-take-stash" data-item-id="' + _esc(it.item_id) + '" style="flex-shrink:0; min-height:40px; padding:6px 14px; touch-action:manipulation; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1)));">Pegar 1</button>';
                html += '</div>';
            }
            html += '  </div>';
        }

        html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-stash-back" style="width:100%; min-height:40px; padding:8px; margin-top:8px; touch-action:manipulation;">← Voltar</button>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var closeBtn = document.getElementById('v-stash-close');
        if (closeBtn) closeBtn.onclick = _closeModal;
        var backBtn = document.getElementById('v-stash-back');
        if (backBtn) backBtn.onclick = _closeModal;

        var takeBtns = card.querySelectorAll('.v-btn-take-stash');
        for (var k = 0; k < takeBtns.length; k++) {
            takeBtns[k].onclick = async function (ev) {
                var btn = ev.currentTarget;
                var sid = _partyState && _partyState.session_id;
                if (!sid || btn.disabled) return;
                btn.disabled = true;
                var itId = btn.getAttribute('data-item-id');
                try {
                    await _request('/api/party/stash/transfer', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        item_id: itId,
                        quantity: 1,
                        action_mode: 'stash_to_player',
                    });
                    if (global.vToast) _partyToast('Item retirado para sua mochila!', 'ok');
                    await _pollState();
                    _openSharedStashModal();
                } catch (e) {
                    btn.disabled = false;
                    if (global.vToast) _partyToast('Erro ao pegar item: ' + e.message, 'err');
                }
            };
        }
    }

    // ── Modal de Diário de Bordo & Bestiário da Comitiva (CRDTs / BioWare) ─────

    function _openLoreJournalModal() {
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-lore-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Diário de Bestiário');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var journal = (_partyState && _partyState.lore_journal) ? _partyState.lore_journal : { total_entries: 0, entries: {} };
        var entries = Object.values(journal.entries || {});

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Diário de Bordo & Bestiário Coletivo</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-lore-close" aria-label="Fechar">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#d5c7b3; font-size:13.5px; line-height:1.55; margin-top:0;">';
        html += '    Conhecimentos anatômicos e fraquezas de criaturas catalogados pelos aventureiros da comitiva e compartilhados com todo o grupo.';
        html += '  </p>';

        if (entries.length === 0) {
            html += '  <div style="text-align:center; padding:18px 12px; background:rgba(20,16,12,0.6); border:1px dashed rgba(196,149,58,0.3); border-radius:6px; color:#a09078; font-size:13.5px; line-height:1.55; margin-bottom:10px;">';
            html += '    <div style="font-size:22px; margin-bottom:6px;">◇</div>';
            html += '    O diário da comitiva ainda não possui registros ancestrais.<br>Examine criaturas ou ruínas com testes de perícia (Arcanismo, Religião, Natureza) para desvendar fraquezas!';
            html += '  </div>';
        } else {
            html += '  <div style="display:flex; flex-direction:column; gap:8px; max-height:280px; overflow-y:auto; padding-right:4px;">';
            for (var i = 0; i < entries.length; i++) {
                var e = entries[i];
                var wClass = e.weakness_type ? ('weakness-' + e.weakness_type.toLowerCase()) : '';
                html += '<div class="v-party-lore-card">';
                html += '  <div class="v-party-lore-header">';
                html += '    <span class="v-party-lore-title">' + _esc(e.title || 'Fraqueza de Criatura') + '</span>';
                if (e.weakness_type) {
                    html += '    <span class="v-party-weakness-tag ' + wClass + '">Fraqueza: ' + _esc(e.weakness_type) + ' (+' + _esc(e.damage_bonus || 2) + ')</span>';
                }
                html += '  </div>';
                if (e.tactical_note) {
                    html += '  <div class="v-party-lore-tactical"><strong>Efeito Tático:</strong> ' + _esc(e.tactical_note) + '</div>';
                }
                if (e.lore_description) {
                    html += '  <div class="v-party-lore-desc">' + _esc(e.lore_description) + '</div>';
                }
                html += '  <div class="v-party-lore-footer">';
                html += '    <span>Descrito por: ' + _esc(e.discovered_by_name || 'Aventureiro') + '</span>';
                html += '    <span>' + _esc((e.category || 'bestiário').toUpperCase()) + '</span>';
                html += '  </div>';
                html += '</div>';
            }
            html += '  </div>';
        }

        html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-lore-back" style="width:100%; min-height:40px; padding:8px; margin-top:8px; touch-action:manipulation;">← Voltar</button>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var closeBtn = document.getElementById('v-lore-close');
        if (closeBtn) closeBtn.onclick = _closeModal;
        var backBtn = document.getElementById('v-lore-back');
        if (backBtn) backBtn.onclick = _closeModal;
    }

    // ── Painel de Acampamento & Descanso da Comitiva (PHB p. 186 & Regra #24) ───

    function _openCampRestModal() {
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-camp-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Acampamento da Comitiva');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-camp-card';

        var selectedProposeRole = 'sentinel';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">Acampamento & Gestão de Vigília</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-camp-close" aria-label="Fechar">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="font-size:13.5px; line-height:1.55; color:#c7b59d; margin-top:0;">';
        html += '    Acampar restaura a vitalidade física e mental da comitiva através de descanso consensual e escala tática de tarefas noturnas.';
        html += '  </p>';

        // O Que Está Sendo Escolhido (Regra #24)
        html += '  <div class="v-party-camp-explainer">';
        html += '    <div class="v-party-camp-block">';
        html += '      <div class="v-party-camp-block-title">◆ Opção 1: Descanso Curto</div>';
        html += '      <div class="v-party-camp-block-desc"><strong>O Que Está Sendo Escolhido:</strong> Uma pausa tática breve para recuperar o fôlego. Permite gastar Dados de Vida individuais (1 DV + CON) para estancar ferimentos e recuperar habilidades breves de classe (Bruxo, Monge, Guerreiro).</div>';
        html += '      <div class="v-party-camp-block-benefit">✔ <strong>Benefícios:</strong> Recuperação rápida de PV sem mudar o ciclo do dia.</div>';
        html += '      <div class="v-party-camp-block-risk">◇ <strong>Limitação:</strong> Consome os Dados de Vida finitos do aventureiro.</div>';
        html += '      <button type="button" class="v-party-loot-btn v-party-loot-btn-greed" id="v-camp-propose-short" style="margin-top:8px; min-height:44px; padding:10px; width:100%; touch-action:manipulation;">';
        html += '        ✔ Propor Descanso Curto';
        html += '      </button>';
        html += '    </div>';

        html += '    <div class="v-party-camp-block" style="margin-top:10px;">';
        html += '      <div class="v-party-camp-block-title">◆ Opção 2: Descanso Longo</div>';
        html += '      <div class="v-party-camp-block-desc"><strong>O Que Está Sendo Escolhido:</strong> Repouso solene e prolongado até a próxima alvorada. Restaura 100% de PV e PM, recupera metade dos Dados de Vida totais, reduz 1 nível de exaustão e define a escala de vigília e tarefas de fogueira.</div>';
        html += '      <div class="v-party-camp-block-benefit">✔ <strong>Benefícios:</strong> Vitalidade plena, bônus de refeição (+5 PV temp) e redução do alerta da masmorra (-15 pontos) se o camuflador tiver sucesso.</div>';
        html += '      <div class="v-party-camp-block-risk">◆ <strong>Atenção:</strong> Risco de emboscada se as sentinelas cochilarem durante a noite.</div>';

        // Seletor de Papel do Proponente
        html += '      <div style="margin-top:8px;">';
        html += '        <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#c4953a; text-transform:uppercase; margin-bottom:4px;">Sua Função no Acampamento:</div>';
        html += '        <div class="v-party-camp-roles-grid" id="v-camp-propose-roles">';
        html += '          <div class="v-party-camp-role-card is-selected" role="button" tabindex="0" aria-pressed="true" data-role="sentinel"><span class="r-icon">◇</span><strong>Sentinela</strong><small>Vigília noturna</small></div>';
        html += '          <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="cook"><span class="r-icon">◇</span><strong>Cozinheiro</strong><small>+5 PV temp</small></div>';
        html += '          <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="camo"><span class="r-icon">◇</span><strong>Camuflador</strong><small>-15 Alerta</small></div>';
        html += '          <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="medic"><span class="r-icon">◇</span><strong>Curandeiro</strong><small>Bálsamos extras</small></div>';
        html += '          <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="scholar"><span class="r-icon">◇</span><strong>Cronista</strong><small>+15 Cumplicidade</small></div>';
        html += '        </div>';
        html += '      </div>';

        html += '      <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-camp-propose-long" style="margin-top:10px; min-height:44px; padding:10px; width:100%; touch-action:manipulation;">';
        html += '        ✔ Propor Descanso Longo';
        html += '      </button>';
        html += '    </div>';
        html += '  </div>';

        html += '  <div style="margin-top:12px; display:flex; justify-content:flex-end;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-camp-back" style="min-height:40px; padding:8px 16px; touch-action:manipulation;">';
        html += '      ← Voltar à Exploração';
        html += '    </button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var closeBtn = document.getElementById('v-camp-close');
        if (closeBtn) closeBtn.onclick = _closeModal;
        var backBtn = document.getElementById('v-camp-back');
        if (backBtn) backBtn.onclick = _closeModal;

        var roleCards = card.querySelectorAll('#v-camp-propose-roles .v-party-camp-role-card');
        var _selectProposeRole = function (el) {
            for (var j = 0; j < roleCards.length; j++) {
                roleCards[j].classList.remove('is-selected');
                roleCards[j].setAttribute('aria-pressed', 'false');
            }
            el.classList.add('is-selected');
            el.setAttribute('aria-pressed', 'true');
            selectedProposeRole = el.getAttribute('data-role');
        };
        for (var rc = 0; rc < roleCards.length; rc++) {
            roleCards[rc].onclick = function (ev) { _selectProposeRole(ev.currentTarget); };
            roleCards[rc].onkeydown = function (ev) {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    _selectProposeRole(ev.currentTarget);
                }
            };
        }

        var btnShort = document.getElementById('v-camp-propose-short');
        if (btnShort) {
            btnShort.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/camp/propose', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        rest_type: 'short',
                        hit_dice: 1,
                    });
                    if (global.vToast) _partyToast('Proposta de Descanso Curto enviada à comitiva!', 'ok');
                } catch (e) {
                    if (global.vToast) _partyToast('Erro ao propor descanso: ' + e.message, 'err');
                }
            };
        }

        var btnLong = document.getElementById('v-camp-propose-long');
        if (btnLong) {
            btnLong.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/camp/propose', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        rest_type: 'long',
                        role_id: selectedProposeRole,
                    });
                    if (global.vToast) _partyToast('Proposta de Descanso Longo enviada com sua função escolhida!', 'ok');
                } catch (e) {
                    if (global.vToast) _partyToast('Erro ao propor descanso: ' + e.message, 'err');
                }
            };
        }
    }

    // ── Modal de Votação de Descanso da Comitiva (Consenso D&D 5e & Vigília) ─────

    function _showCampRestVoteModal(proposal) {
        if (!proposal) return;
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-camp-vote-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Votação de Acampamento');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var isLong = (proposal.rest_type === 'long');
        var proposer = proposal.proposer_name || 'Um companheiro';
        var selectedVoteRole = 'sentinel';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Proposta de ' + (isLong ? 'Descanso Longo' : 'Descanso Curto') + '</div>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p><strong>' + _esc(proposer) + '</strong> propôs um <strong>' + (isLong ? 'Descanso Longo' : 'Descanso Curto') + '</strong> para a comitiva.</p>';
        html += '  <div class="v-party-camp-explainer">';
        if (isLong) {
            html += '    <p style="font-size:13.5px; line-height:1.55; color:#e0d0b8;">✔ <strong>Efeito:</strong> Recuperação de 100% dos PV e PM para todos, remoção de exaustão e resolução de tarefas de vigília.</p>';
            html += '    <div style="margin-top:8px;">';
            html += '      <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#c4953a; text-transform:uppercase; margin-bottom:4px;">Escolha sua Tarefa na Noite:</div>';
            html += '      <div class="v-party-camp-roles-grid" id="v-camp-vote-roles">';
            html += '        <div class="v-party-camp-role-card is-selected" role="button" tabindex="0" aria-pressed="true" data-role="sentinel"><span class="r-icon">◇</span><strong>Sentinela</strong><small>Vigília noturna</small></div>';
            html += '        <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="cook"><span class="r-icon">◇</span><strong>Cozinheiro</strong><small>+5 PV temp</small></div>';
            html += '        <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="camo"><span class="r-icon">◇</span><strong>Camuflador</strong><small>-15 Alerta</small></div>';
            html += '        <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="medic"><span class="r-icon">◇</span><strong>Curandeiro</strong><small>Bálsamos</small></div>';
            html += '        <div class="v-party-camp-role-card" role="button" tabindex="0" aria-pressed="false" data-role="scholar"><span class="r-icon">◇</span><strong>Cronista</strong><small>+15 Cumplicidade</small></div>';
            html += '      </div>';
            html += '    </div>';
        } else {
            html += '    <p style="font-size:13.5px; line-height:1.55; color:#e0d0b8;">✔ <strong>Efeito:</strong> Recuperação de PV gastando Dados de Vida (1 DV + CON) e recuperação rápida de recursos.</p>';
            html += '    <div style="margin:8px 0; font-size:13px;">';
            html += '      <label>Dados de Vida a gastar: </label>';
            html += '      <select id="v-camp-dice-select" style="min-height:40px; font-size:16px; background:#1b1510; color:#e0d0b8; border:1px solid #c4953a; border-radius:4px; padding:6px 10px; touch-action:manipulation;">';
            var maxDice = Math.max(1, _cfg.level || 1);
            for (var d = 1; d <= maxDice; d++) {
                html += '        <option value="' + d + '">' + d + (d === 1 ? ' Dado de Vida' : ' Dados de Vida') + '</option>';
            }
            html += '      </select>';
            html += '    </div>';
        }
        html += '  </div>';

        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-camp-vote-accept" style="flex:1 1 130px; min-height:44px; padding:10px; touch-action:manipulation;">';
        html += '      ✔ Aceitar Descanso';
        html += '    </button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-camp-vote-decline" style="flex:1 1 130px; min-height:44px; padding:10px; touch-action:manipulation;">';
        html += '      ✖ Recusar / Continuar';
        html += '    </button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var vRoleCards = card.querySelectorAll('#v-camp-vote-roles .v-party-camp-role-card');
        var _selectVoteRole = function (el) {
            for (var j = 0; j < vRoleCards.length; j++) {
                vRoleCards[j].classList.remove('is-selected');
                vRoleCards[j].setAttribute('aria-pressed', 'false');
            }
            el.classList.add('is-selected');
            el.setAttribute('aria-pressed', 'true');
            selectedVoteRole = el.getAttribute('data-role');
        };
        for (var vr = 0; vr < vRoleCards.length; vr++) {
            vRoleCards[vr].onclick = function (ev) { _selectVoteRole(ev.currentTarget); };
            vRoleCards[vr].onkeydown = function (ev) {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    _selectVoteRole(ev.currentTarget);
                }
            };
        }

        var btnAccept = document.getElementById('v-camp-vote-accept');
        if (btnAccept) {
            btnAccept.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                var diceInp = document.getElementById('v-camp-dice-select');
                var _rawD = diceInp ? parseInt(diceInp.value, 10) : 1;
                var dVal = isFinite(_rawD) ? Math.max(0, Math.min(20, _rawD)) : 1;
                _closeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/camp/vote', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        proposal_id: proposal.proposal_id,
                        choice: 'accept',
                        hit_dice: dVal,
                        role_id: selectedVoteRole,
                    });
                    if (global.vToast) _partyToast('Voto de descanso e tarefa registrados!', 'ok');
                } catch (e) {
                    if (global.vToast) _partyToast('Falha no voto de descanso: ' + e.message, 'err');
                }
            };
        }

        var btnDecline = document.getElementById('v-camp-vote-decline');
        if (btnDecline) {
            btnDecline.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/camp/vote', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        proposal_id: proposal.proposal_id,
                        choice: 'decline',
                    });
                    if (global.vToast) _partyToast('Você recusou a proposta de descanso.', 'warn');
                } catch (e) {
                    if (global.vToast) _partyToast('Falha ao recusar: ' + e.message, 'err');
                }
            };
        }
    }

    // ── Modal de Resumo de Acampamento & Relato de Fogueira (Owlcat / BioWare) ──

    function _showCampSummaryModal(outcome) {
        if (!outcome) return;
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-camp-summary-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Resumo do Acampamento');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-camp-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Relato da Fogueira & Desfecho do Descanso</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-camp-sum-close" aria-label="Fechar">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';

        if (outcome.campfire_scene) {
            html += '<div class="v-party-camp-scene-box">' + _esc(outcome.campfire_scene) + '</div>';
        }

        if (outcome.ambush_triggered) {
            var ambushAlert = outcome.ambush_surprised
                ? '◇ EMBOSCADA NOTURNA! A comitiva foi surpreendida durante o sono!'
                : '◆ ALERTA DE EMBOSCADA! As sentinelas ouviram passos nas sombras e acordaram o bando a tempo!';
            html += '<div class="v-party-camp-ambush-alert ' + (outcome.ambush_surprised ? 'is-surprised' : 'is-alert') + '">' + _esc(ambushAlert) + '</div>';
        } else {
            html += '<div class="v-party-camp-peaceful-badge">◇ Noite pacífica sob a proteção das sentinelas. Vitalidade plena recuperada!</div>';
        }

        var results = outcome.role_results || [];
        if (results.length > 0) {
            html += '<div style="margin-top:10px; font-size:max(11.5px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#c4953a; text-transform:uppercase;">Tarefas de Acampamento:</div>';
            html += '<div class="v-party-camp-results-list">';
            for (var i = 0; i < results.length; i++) {
                var r = results[i];
                var statusIcon = r.success ? '✦' : '◇';
                html += '<div class="v-party-camp-result-row ' + (r.success ? 'is-success' : 'is-failure') + '">';
                html += '  <div class="result-role">' + _esc(r.role_icon) + ' ' + _esc(r.role_name) + '</div>';
                html += '  <div class="result-actor">' + _esc(r.member_name) + ' (' + _esc(r.stat_used) + ' ' + _esc(r.total) + ' vs CD ' + _esc(r.dc) + ')</div>';
                html += '  <div class="result-summary">' + statusIcon + ' ' + _esc(r.summary) + '</div>';
                html += '</div>';
            }
            html += '</div>';
        }

        html += '<div class="v-party-camp-rewards-strip">';
        if (outcome.temp_hp_granted > 0) {
            html += '<span class="camp-reward-tag">◇ +' + _esc(outcome.temp_hp_granted) + ' PV Temporários</span>';
        }
        if (outcome.threat_delta < 0) {
            html += '<span class="camp-reward-tag">◇ ' + _esc(outcome.threat_delta) + ' Alerta da Masmorra</span>';
        }
        if (outcome.synergy_points_granted > 0) {
            html += '<span class="camp-reward-tag">◇ +' + _esc(outcome.synergy_points_granted) + ' Cumplicidade</span>';
        }
        html += '</div>';

        html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-camp-sum-back" style="width:100%; min-height:44px; padding:10px; margin-top:12px; touch-action:manipulation;">← Levantar Acampamento e Avançar</button>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var closeBtn = document.getElementById('v-camp-sum-close');
        if (closeBtn) closeBtn.onclick = _closeModal;
        var backBtn = document.getElementById('v-camp-sum-back');
        if (backBtn) backBtn.onclick = _closeModal;
    }

    // ── Painel de Lobby / Sala da Comitiva ───────────────────────────────────────

    function _openLobbyModal() {
        _closeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-lobby-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Sala da Comitiva');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var hasParty = (_partyState && _partyState.session_id);

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Comitiva Multiplayer</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-lobby-close" aria-label="Fechar">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';

        if (!hasParty) {
            html += '  <p style="color:#d5c7b3; font-size:13px;">Reúna até 4 aventureiros para desbravar masmorras e combater lado a lado.</p>';
            html += '  <div style="display:flex; flex-direction:column; gap:10px; margin-top:8px;">';
            html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-party-create-btn" style="min-height:48px; padding:12px; touch-action:manipulation;">';
            html += '      <span>◆ Criar Nova Comitiva</span>';
            html += '      <span style="font-size:max(11.5px, calc(12px * var(--v-font-scale, 1))); opacity:0.85;">Você será o líder da sala</span>';
            html += '    </button>';
            html += '    <div style="text-align:center; color:#888; font-size:max(11px, calc(11.5px * var(--v-font-scale, 1)));">— OU —</div>';
            html += '    <div style="display:flex; gap:8px;">';
            html += '      <input type="text" id="v-party-join-input" placeholder="Código da sala (ex: a1b2c3d4)" style="flex:1; min-width:0; min-height:40px; font-size:16px; background:#18120d; border:1px solid rgba(196,149,58,0.4); border-radius:5px; color:#fff; padding:8px 10px; font-family:monospace; text-transform:lowercase;" />';
            html += '      <button type="button" class="v-party-loot-btn v-party-loot-btn-greed" id="v-party-join-btn" style="flex-shrink:0; min-height:40px; padding:8px 14px; touch-action:manipulation;">Ingressar</button>';
            html += '    </div>';
            html += '  </div>';
        } else {
            var members = _partyState.members || [];
            var myMember = null;
            for (var mIdx = 0; mIdx < members.length; mIdx++) {
                if (members[mIdx].uid === _cfg.uid) { myMember = members[mIdx]; break; }
            }
            var isReady = myMember ? myMember.ready : false;

            html += '  <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.3); border-radius:6px; padding:8px 10px;">';
            html += '    <div>';
            html += '      <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#a89880;">Código da Comitiva:</div>';
            html += '      <div style="font-family:monospace; font-size:15px; font-weight:700; color:var(--v-gold,#c4953a);">#' + _esc(_partyState.session_id) + '</div>';
            html += '    </div>';
            html += '    <button type="button" class="v-party-icon-btn" id="v-lobby-share">◇ Compartilhar</button>';
            html += '  </div>';

            html += '  <div style="font-size:13px; font-weight:700; color:#d8cbb8; margin-top:8px;">Aventureiros na Comitiva (' + members.length + '/4):</div>';
            html += '  <div style="display:flex; flex-direction:column; gap:6px;">';
            for (var i = 0; i < members.length; i++) {
                var mem = members[i];
                html += '  <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; background:rgba(30,22,16,0.8); border:1px solid rgba(196,149,58,0.25); border-radius:5px; padding:6px 10px;">';
                html += '    <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">';
                html += '      <span>' + _esc(mem.icon || '◆') + '</span>';
                html += '      <div style="min-width:0;">';
                html += '        <div style="font-size:13px; font-weight:700; color:#f0e6d2; overflow-wrap:anywhere;">' + _esc(mem.name) + (mem.uid === _partyState.leader_uid ? ' ◆' : '') + '</div>';
                html += '        <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#a09078;">Nv.' + _esc(mem.level) + ' ' + _esc(mem.character_class) + '</div>';
                html += '      </div>';
                html += '    </div>';
                html += '    <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">';
                if (mem.uid !== _cfg.uid) {
                    html += '      <button type="button" class="v-party-trade-init-btn" data-trade-uid="' + _esc(mem.uid) + '" title="Trocar Itens e Moedas">◆ Negociar</button>';
                }
                html += '      <span style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1))); color:' + (mem.ready ? '#4caf50' : '#ffa000') + ';">' + (mem.ready ? '✓ Pronto' : '◇ Aguardando') + '</span>';
                html += '    </div>';
                html += '  </div>';
            }
            html += '  </div>';

            // Formação Tática de Marcha (Baldur's Gate / Pillars of Eternity)
            var currentFormation = _partyState.marching_formation || 'line';
            var isLeader = (_partyState.leader_uid === _cfg.uid || _partyState.is_leader);

            var FORMATIONS_DICT = {
                line: { name: 'Linha Padrão', icon: '◆', benefit: 'Retaguarda ganha +2 CA de cobertura contra ataques à distância.' },
                wedge: { name: 'Cunha de Assalto', icon: '◆', benefit: 'Toda a comitiva recebe +1 de bônus no ataque na 1ª rodada de combate.' },
                protect: { name: 'Proteção ao Núcleo', icon: '◇', benefit: 'Conjuradores no centro ganham Vantagem em salvaguardas de Concentração.' },
                scattered: { name: 'Marcha Dispersa', icon: '◇', benefit: 'Espaçamento aberto: Vantagem em DES contra magias ou armadilhas de área.' }
            };

            html += '  <div class="v-party-formation-box">';
            html += '    <div class="v-party-formation-title">';
            html += '      <span>◆ Formação Tática de Marcha</span>';
            html += '      <span class="v-party-formation-badge">' + (FORMATIONS_DICT[currentFormation] ? FORMATIONS_DICT[currentFormation].name : _esc(currentFormation)) + '</span>';
            html += '    </div>';

            if (isLeader) {
                html += '    <div class="v-party-formation-grid">';
                var fKeys = ['line', 'wedge', 'protect', 'scattered'];
                for (var fI = 0; fI < fKeys.length; fI++) {
                    var fKey = fKeys[fI];
                    var fData = FORMATIONS_DICT[fKey];
                    var isAct = (fKey === currentFormation);
                    html += '      <button type="button" class="v-party-formation-btn ' + (isAct ? 'active' : '') + '" data-formation-key="' + fKey + '">';
                    html += '        <strong>' + _esc(fData.icon) + ' ' + _esc(fData.name) + '</strong>';
                    html += '        <span class="v-party-formation-benefit">' + fData.benefit + '</span>';
                    html += '      </button>';
                }
                html += '    </div>';
            } else {
                var curData = FORMATIONS_DICT[currentFormation] || FORMATIONS_DICT.line;
                html += '    <div style="font-size:13px; line-height:1.45; color:#c7b59d; margin-top:2px;">';
                html += '      <strong>' + _esc(curData.icon) + ' ' + _esc(curData.name) + ':</strong> ' + curData.benefit;
                html += '      <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#888; margin-top:2px;">(Definido pelo líder da comitiva)</div>';
                html += '    </div>';
            }
            html += '  </div>';

            // Cumplicidade e Entrosamento da Comitiva
            var syn = _partyState.synergy;
            if (syn) {
                var _synPts = syn.camaraderie_points != null ? syn.camaraderie_points : (syn.points || 0);
                var _synNext = syn.next_tier_points != null ? syn.next_tier_points : syn.next_threshold;
                var _synBenefit = syn.tier_benefit || syn.benefit || 'Laços de camaradagem fortalecidos.';
                html += '  <div class="v-party-synergy-box">';
                html += '    <div style="display:flex; justify-content:space-between; align-items:center;">';
                html += '      <span style="font-size:13px; font-weight:700; color:#f0e6d2;">◆ Cumplicidade & Entrosamento</span>';
                html += '      <span class="v-party-synergy-tier-badge">' + _esc(syn.tier_name || 'Companheiros') + '</span>';
                html += '    </div>';
                html += '    <div style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); color:#c7b59d; margin-top:4px;">';
                html += '      <strong>Vínculo:</strong> ' + _esc(_synPts) + ' pts ' + (_synNext ? '(Próximo grau em ' + _esc(_synNext) + ' pts)' : '(Grau Máximo)');
                html += '    </div>';
                html += '    <div style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); line-height:1.45; color:#ffd54f; margin-top:2px;">';
                html += '      <strong>Efeito Ativo:</strong> ' + _esc(_synBenefit);
                html += '    </div>';
                html += '  </div>';
            }

            html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">';
            html += '    <button type="button" class="v-party-loot-btn ' + (isReady ? 'v-party-loot-btn-pass' : 'v-party-loot-btn-need') + '" id="v-lobby-ready-btn" style="flex:1 1 150px; min-height:44px; padding:10px; touch-action:manipulation;">';
            html += '      <span>' + (isReady ? '◇ Desmarcar Prontidão' : '✔ Estou Pronto') + '</span>';
            html += '    </button>';
            html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-lobby-leave-btn" style="flex:0 0 auto; min-height:44px; padding:10px 14px; touch-action:manipulation;">';
            html += '      <span>← Sair</span>';
            html += '    </button>';
            html += '  </div>';
        }

        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var closeBtn = document.getElementById('v-lobby-close');
        if (closeBtn) closeBtn.onclick = _closeModal;

        if (!hasParty) {
            var btnCreate = document.getElementById('v-party-create-btn');
            if (btnCreate) {
                btnCreate.onclick = async function () {
                    try {
                        await _createParty();
                        _openLobbyModal();
                    } catch (e) {
                        if (global.vToast) _partyToast('Erro ao criar comitiva: ' + e.message, 'err');
                    }
                };
            }
            var btnJoin = document.getElementById('v-party-join-btn');
            if (btnJoin) {
                btnJoin.onclick = async function () {
                    var inp = document.getElementById('v-party-join-input');
                    var code = inp ? inp.value.trim().replace(/^#/, '') : '';
                    if (!code) {
                        if (global.vToast) _partyToast('Digite o código da comitiva.', 'warn');
                        return;
                    }
                    try {
                        await _joinParty(code);
                        _openLobbyModal();
                    } catch (e) {
                        if (global.vToast) _partyToast('Erro ao entrar na comitiva: ' + e.message, 'err');
                    }
                };
            }
        } else {
            var btnShare = document.getElementById('v-lobby-share');
            if (btnShare) {
                btnShare.onclick = function () {
                    var sid = _partyState && _partyState.session_id;
                    if (!sid) {
                        if (global.vToast) _partyToast('Nenhuma comitiva ativa no momento.', 'warn');
                        return;
                    }
                    var text = 'Entre na minha comitiva em Lendas de Valdoria! Código: #' + sid;
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(text).then(function () {
                            if (global.vToast) _partyToast('Convite copiado para área de transferência!', 'ok');
                        }).catch(function (err) {
                            console.warn('[PartyClient] Falha ao copiar convite:', err);
                            if (global.vToast) _partyToast('Não foi possível copiar automaticamente. Código: #' + sid, 'warn');
                        });
                    } else if (global.vToast) {
                        _partyToast('Compartilhe o código da comitiva: #' + sid, 'info');
                    }
                };
            }
            var tradeBtns = card.querySelectorAll('.v-party-trade-init-btn');
            for (var tIdx = 0; tIdx < tradeBtns.length; tIdx++) {
                tradeBtns[tIdx].onclick = async function (ev) {
                    var sid = _partyState && _partyState.session_id;
                    var targetUid = parseInt(ev.currentTarget.getAttribute('data-trade-uid'), 10);
                    if (!sid || !isFinite(targetUid) || targetUid <= 0) return;
                    _closeModal();
                    try {
                        var res = await _request('/api/party/trade/request', {
                            session_id: sid,
                            user_id: _cfg.uid,
                            target_uid: targetUid,
                        });
                        if (res && res.ok && res.trade) {
                            _partyState.active_trade = res.trade;
                            _openTradeModal(res.trade);
                            if (global.vToast) _partyToast('Convite de negociação enviado!', 'info');
                        }
                    } catch (err) {
                        if (global.vToast) _partyToast('Falha ao negociar: ' + err.message, 'err');
                    }
                };
            }
            var btnReady = document.getElementById('v-lobby-ready-btn');
            if (btnReady) {
                btnReady.onclick = async function () {
                    var sid = _partyState && _partyState.session_id;
                    if (!sid || btnReady.disabled) return;
                    btnReady.disabled = true;
                    var nextState = !isReady;
                    try {
                        await _request('/api/party/ready', {
                            session_id: sid,
                            user_id: _cfg.uid,
                            ready: nextState,
                        });
                        await _pollState();
                        _openLobbyModal();
                    } catch (e) {
                        btnReady.disabled = false;
                        if (global.vToast) _partyToast('Erro ao alternar prontidão: ' + e.message, 'err');
                    }
                };
            }
            var btnLeave = document.getElementById('v-lobby-leave-btn');
            if (btnLeave) {
                btnLeave.onclick = async function () {
                    _closeModal();
                    try {
                        await _leaveParty();
                        if (global.vToast) _partyToast('Você deixou a comitiva.', 'ok');
                    } catch (e) {
                        if (global.vToast) _partyToast('Erro ao sair da comitiva: ' + e.message, 'err');
                    }
                };
            }

            if (isLeader) {
                var formBtns = card.querySelectorAll('.v-party-formation-btn');
                for (var fbI = 0; fbI < formBtns.length; fbI++) {
                    formBtns[fbI].onclick = async function (ev) {
                        var sid = _partyState && _partyState.session_id;
                        var targetF = ev.currentTarget.getAttribute('data-formation-key');
                        if (!sid || !targetF || targetF === currentFormation) return;
                        try {
                            var fRes = await _request('/api/party/formation/set', {
                                session_id: sid,
                                user_id: _cfg.uid,
                                formation: targetF,
                            });
                            if (fRes && fRes.ok) {
                                _partyState.marching_formation = targetF;
                                if (global.vToast) _partyToast('Formação tática alterada para ' + (FORMATIONS_DICT[targetF] ? FORMATIONS_DICT[targetF].name : targetF) + '!', 'ok');
                                _openLobbyModal();
                            }
                        } catch (err) {
                            if (global.vToast) _partyToast('Erro ao alterar formação: ' + err.message, 'warn');
                        }
                    };
                }
            }
        }
    }

    function _closeModal() {
        if (_activeLootTimer) {
            cancelAnimationFrame(_activeLootTimer);
            _activeLootTimer = null;
        }
        if (_activeReactionTimer) {
            cancelAnimationFrame(_activeReactionTimer);
            _activeReactionTimer = null;
        }
        var modals = document.querySelectorAll('.v-party-modal-overlay');
        for (var i = 0; i < modals.length; i++) {
            modals[i].remove();
        }
    }

    // ── API Pública do vPartyClient ──────────────────────────────────────────────

    async function _createParty(dungeonName) {
        var res = await _request('/api/party/create', {
            user_id: _cfg.uid,
            name: _cfg.name,
            character_class: _cfg.cls,
            icon: _cfg.icon,
            level: _cfg.level,
            hp: _cfg.hp,
            max_hp: _cfg.maxHp,
            mp: _cfg.mp,
            max_mp: _cfg.maxMp,
            armor_class: _cfg.armorClass,
            dungeon_name: dungeonName || null,
        });
        if (res && res.ok && res.state) {
            _partyState = res.state;
            _renderHud();
            _startRealtimeStream();
            if (global.vToast) _partyToast('Comitiva criada com sucesso! Código: #' + res.session_id, 'ok');
            return res.state;
        }
        throw new Error((res && res.error) || 'Falha ao criar comitiva');
    }

    async function _joinParty(sessionId) {
        var res = await _request('/api/party/join', {
            session_id: sessionId,
            user_id: _cfg.uid,
            name: _cfg.name,
            character_class: _cfg.cls,
            icon: _cfg.icon,
            level: _cfg.level,
            hp: _cfg.hp,
            max_hp: _cfg.maxHp,
            mp: _cfg.mp,
            max_mp: _cfg.maxMp,
            armor_class: _cfg.armorClass,
        });
        if (res && res.ok && res.state) {
            _partyState = res.state;
            _renderHud();
            _startRealtimeStream();
            if (global.vToast) _partyToast('Você entrou na comitiva #' + sessionId + '!', 'ok');
            return res.state;
        }
        throw new Error((res && res.error) || 'Falha ao ingressar na comitiva');
    }

    async function _leaveParty() {
        if (!_partyState || !_partyState.session_id) return;
        var sid = _partyState.session_id;
        _stopRealtimeStream();
        _stopPolling();
        _partyState = null;
        _renderHud();
        try {
            await _request('/api/party/leave', {
                session_id: sid,
                user_id: _cfg.uid,
            });
        } catch (err) {
            console.warn('[PartyClient] Falha ao avisar saída no servidor:', err && err.message || err);
        }
    }

    // ── Negociação Bilateral Segura em Duas Etapas (Two-Phase Commit Protocol) ─

    function _closeTradeModal() {
        var el = document.getElementById('v-party-trade-modal');
        if (el) el.remove();
        var invEl = document.getElementById('v-party-trade-invite-modal');
        if (invEl) invEl.remove();
    }

    function _showTradeInviteModal(trade) {
        _closeTradeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-trade-invite-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Convite de Troca');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">Proposta de Negociação Direta</div>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#f0e6d2; font-size:13px;">O companheiro <strong>' + _esc(trade.p1_name || 'Aventureiro') + '</strong> convidou você para negociar itens e Valdoritas diretamente.</p>';
        html += '  <p style="font-size:max(12px, calc(12.5px * var(--v-font-scale, 1))); line-height:1.45; color:#c7b59d;">As ofertas são bloqueadas em duas fases protegidas antes da confirmação mútua, prevenindo perdas ou trocas desonestas.</p>';
        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-trade-inv-accept" style="flex:1 1 130px; min-height:44px; padding:10px; touch-action:manipulation;">✔ Aceitar Negociação</button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-trade-inv-decline" style="flex:1 1 110px; min-height:44px; padding:10px; touch-action:manipulation;">✖ Recusar</button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        var btnAcc = document.getElementById('v-trade-inv-accept');
        if (btnAcc) {
            btnAcc.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeTradeModal();
                if (!sid) return;
                try {
                    var res = await _request('/api/party/trade/respond', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: trade.trade_id,
                        accept: true,
                    });
                    if (res && res.ok && res.trade) {
                        _partyState.active_trade = res.trade;
                        _openTradeModal(res.trade);
                    }
                } catch (err) {
                    if (global.vToast) _partyToast('Erro ao aceitar negociação: ' + err.message, 'err');
                }
            };
        }

        var btnDec = document.getElementById('v-trade-inv-decline');
        if (btnDec) {
            btnDec.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                _closeTradeModal();
                if (!sid) return;
                try {
                    await _request('/api/party/trade/respond', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: trade.trade_id,
                        accept: false,
                    });
                } catch (err) {
                    console.warn('[PartyClient] Falha ao recusar negociação:', err && err.message || err);
                    if (global.vToast) _partyToast('Não foi possível avisar a recusa da negociação agora.', 'err');
                }
            };
        }
    }

    function _openTradeModal(trade) {
        _closeModal();
        _closeTradeModal();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-trade-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Negociação Bilateral');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-trade-card';
        card.id = 'v-party-trade-card-inner';

        card.innerHTML = _buildTradeModalHtml(trade);
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        _bindTradeModalEvents(card, trade);
    }

    function _refreshTradeModal(trade) {
        var card = document.getElementById('v-party-trade-card-inner');
        if (!card) return;
        card.innerHTML = _buildTradeModalHtml(trade);
        _bindTradeModalEvents(card, trade);
    }

    function _buildTradeModalHtml(trade) {
        var isP1 = (_cfg.uid === trade.p1_uid);
        var myItems = isP1 ? (trade.p1_items || []) : (trade.p2_items || []);
        var myGold = isP1 ? (trade.p1_gold || 0) : (trade.p2_gold || 0);
        var myLocked = isP1 ? trade.p1_locked : trade.p2_locked;
        var myConfirmed = isP1 ? trade.p1_confirmed : trade.p2_confirmed;

        var partnerName = isP1 ? trade.p2_name : trade.p1_name;
        var partnerItems = isP1 ? (trade.p2_items || []) : (trade.p1_items || []);
        var partnerGold = isP1 ? (trade.p2_gold || 0) : (trade.p1_gold || 0);
        var partnerLocked = isP1 ? trade.p2_locked : trade.p1_locked;

        var bothLocked = (myLocked && partnerLocked);

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">Negociação Segura</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-trade-cancel-x" aria-label="Fechar">✖</button>';
        html += '</div>';

        html += '<div class="v-party-modal-body">';
        html += '  <div class="v-party-trade-grid">';

        // Coluna da Esquerda: Sua Oferta
        html += '    <div class="v-party-trade-col">';
        html += '      <div class="v-party-trade-col-header">';
        html += '        <span>Sua Oferta</span>';
        html += '        <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#beb09b;">(' + _esc(_cfg.name) + ')</span>';
        html += '      </div>';
        html += '      <div class="v-party-trade-lock-badge ' + (myLocked ? 'locked' : 'unlocked') + '">';
        html += '        ' + (myLocked ? '◆ OFERTA TRAVADA' : '◇ AJUSTANDO OFERTA');
        html += '      </div>';
        html += '      <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#a09078; font-weight:700;">Itens Ofertados:</div>';
        html += '      <div class="v-party-trade-items" id="v-trade-my-items">';
        if (myItems.length === 0) {
            html += '      <div style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); color:#777; text-align:center; padding:10px;">Nenhum item ofertado</div>';
        } else {
            for (var i = 0; i < myItems.length; i++) {
                var itm = myItems[i];
                html += '    <div class="v-party-trade-item-pill">';
                var _rawMyQty = itm.quantity;
                var _myQty = (typeof _rawMyQty === 'boolean' || _rawMyQty == null || !isFinite(Number(_rawMyQty))) ? 1 : Math.max(0, Math.floor(Number(_rawMyQty)));
                html += '      <span>' + _esc(itm.name || itm.item_id) + ' x' + _myQty + '</span>';
                if (!myLocked) {
                    html += '  <button type="button" class="v-party-icon-btn v-trade-remove-item" data-idx="' + i + '" aria-label="Remover item" style="min-width:40px; min-height:40px; font-size:max(12px, calc(12px * var(--v-font-scale, 1))); padding:4px 8px; touch-action:manipulation;">✕</button>';
                }
                html += '    </div>';
            }
        }
        html += '      </div>';

        html += '      <div class="v-party-trade-gold-box">';
        html += '        <span>◆ Valdoritas:</span>';
        if (!myLocked) {
            html += '    <input type="number" id="v-trade-gold-inp" inputmode="numeric" min="0" value="' + _esc(myGold) + '" style="width:72px; min-height:40px; font-size:16px; background:#18120d; border:1px solid #ffd700; color:#ffd700; text-align:right; border-radius:4px; padding:4px 6px;" />';
        } else {
            html += '    <strong style="color:#ffd700;">' + Number(myGold || 0) + (Number(myGold || 0) === 1 ? ' Valdorita' : ' Valdoritas') + '</strong>';
        }
        html += '      </div>';

        if (!myLocked) {
            html += '    <div style="display:flex; flex-wrap:wrap; gap:6px;">';
            html += '      <button type="button" class="v-party-loot-btn" id="v-trade-add-item-btn" style="flex:1 1 120px; min-height:40px; padding:8px 10px; touch-action:manipulation; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1)));">+ Item da Mochila</button>';
            html += '      <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-trade-lock-btn" style="flex:1 1 120px; min-height:40px; padding:8px 10px; touch-action:manipulation; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1)));">◆ Travar Oferta</button>';
            html += '    </div>';
        } else {
            html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-trade-unlock-btn" style="min-height:40px; padding:8px 10px; touch-action:manipulation; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1)));">◇ Destravar e Modificar</button>';
        }
        html += '    </div>';

        // Coluna da Direita: Oferta do Parceiro
        html += '    <div class="v-party-trade-col">';
        html += '      <div class="v-party-trade-col-header">';
        html += '        <span>Oferta do Companheiro</span>';
        html += '        <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#beb09b;">(' + _esc(partnerName) + ')</span>';
        html += '      </div>';
        html += '      <div class="v-party-trade-lock-badge ' + (partnerLocked ? 'locked' : 'unlocked') + '">';
        html += '        ' + (partnerLocked ? '◆ OFERTA TRAVADA' : '◇ AJUSTANDO OFERTA');
        html += '      </div>';
        html += '      <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#a09078; font-weight:700;">Itens Ofertados:</div>';
        html += '      <div class="v-party-trade-items">';
        if (partnerItems.length === 0) {
            html += '      <div style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); color:#777; text-align:center; padding:10px;">Nenhum item ofertado</div>';
        } else {
            for (var j = 0; j < partnerItems.length; j++) {
                var pItm = partnerItems[j];
                html += '    <div class="v-party-trade-item-pill">';
                var _rawPQty = pItm.quantity;
                var _pQty = (typeof _rawPQty === 'boolean' || _rawPQty == null || !isFinite(Number(_rawPQty))) ? 1 : Math.max(0, Math.floor(Number(_rawPQty)));
                html += '      <span>' + _esc(pItm.name || pItm.item_id) + ' x' + _pQty + '</span>';
                html += '    </div>';
            }
        }
        html += '      </div>';

        html += '      <div class="v-party-trade-gold-box">';
        html += '        <span>◆ Valdoritas:</span>';
        html += '        <strong style="color:#ffd700;">' + Number(partnerGold || 0) + (Number(partnerGold || 0) === 1 ? ' Valdorita' : ' Valdoritas') + '</strong>';
        html += '      </div>';

        html += '      <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#888; text-align:center; margin-top:auto; padding:4px;">';
        html += '        ' + (partnerLocked ? '✔ Parceiro pronto para confirmar' : 'Aguardando o parceiro travar');
        html += '      </div>';
        html += '    </div>';

        html += '  </div>';

        // Barra Inferior de Ação Mútua
        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">';
        if (bothLocked) {
            html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-trade-confirm-btn" style="flex:2 1 160px; min-height:44px; padding:10px 12px; touch-action:manipulation; font-size:13.5px;" ' + (myConfirmed ? 'disabled' : '') + '>';
            html += '    ' + (myConfirmed ? '◇ Aguardando confirmação de ' + _esc(partnerName) : '✔ Confirmar Troca Bilateral');
            html += '  </button>';
        } else {
            html += '  <div style="flex:2 1 160px; background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.1); border-radius:6px; font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); line-height:1.45; color:#a09078; display:flex; align-items:center; justify-content:center; text-align:center; padding:8px;">';
            html += '    Ambos os aventureiros devem travar suas ofertas antes de confirmar a troca.';
            html += '  </div>';
        }
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-trade-cancel-btn" style="flex:1 1 100px; min-height:44px; padding:10px; touch-action:manipulation;">';
        html += '      ✖ Cancelar';
        html += '    </button>';
        html += '  </div>';

        html += '</div>';
        return html;
    }

    function _bindTradeModalEvents(card, trade) {
        var tid = trade.trade_id;
        var isP1 = (_cfg.uid === trade.p1_uid);
        var myItems = isP1 ? (trade.p1_items || []) : (trade.p2_items || []);

        var btnCancel = card.querySelector('#v-trade-cancel-btn');
        var btnCancelX = card.querySelector('#v-trade-cancel-x');
        var cancelHandler = async function () {
            var sid = _partyState && _partyState.session_id;
            _closeTradeModal();
            if (!sid) return;
            try {
                await _request('/api/party/trade/cancel', {
                    session_id: sid,
                    user_id: _cfg.uid,
                    trade_id: tid,
                });
            } catch (err) {
                console.warn('[PartyClient] Falha ao cancelar negociação:', err && err.message || err);
                if (global.vToast) _partyToast('Não foi possível confirmar o cancelamento da troca agora.', 'err');
            }
        };
        if (btnCancel) btnCancel.onclick = cancelHandler;
        if (btnCancelX) btnCancelX.onclick = cancelHandler;

        var btnLock = card.querySelector('#v-trade-lock-btn');
        if (btnLock) {
            btnLock.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                if (!sid || btnLock.disabled) return;
                btnLock.disabled = true;
                var gInp = card.querySelector('#v-trade-gold-inp');
                var gVal = gInp ? Math.max(0, parseInt(gInp.value, 10) || 0) : 0;
                try {
                    await _request('/api/party/trade/stage', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: tid,
                        items: myItems,
                        gold: gVal,
                    });
                    var res = await _request('/api/party/trade/lock', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: tid,
                        locked: true,
                    });
                    if (res && res.trade) {
                        _partyState.active_trade = res.trade;
                        _refreshTradeModal(res.trade);
                    } else {
                        btnLock.disabled = false;
                    }
                } catch (err) {
                    btnLock.disabled = false;
                    if (global.vToast) _partyToast('Erro ao travar oferta: ' + err.message, 'err');
                }
            };
        }

        var btnUnlock = card.querySelector('#v-trade-unlock-btn');
        if (btnUnlock) {
            btnUnlock.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                if (!sid || btnUnlock.disabled) return;
                btnUnlock.disabled = true;
                try {
                    var res = await _request('/api/party/trade/lock', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: tid,
                        locked: false,
                    });
                    if (res && res.trade) {
                        _partyState.active_trade = res.trade;
                        _refreshTradeModal(res.trade);
                    } else {
                        btnUnlock.disabled = false;
                    }
                } catch (err) {
                    btnUnlock.disabled = false;
                    if (global.vToast) _partyToast('Erro ao destravar: ' + err.message, 'err');
                }
            };
        }

        var btnConfirm = card.querySelector('#v-trade-confirm-btn');
        if (btnConfirm) {
            btnConfirm.onclick = function () {
                _showTradeConfirmDecision(trade);
            };
        }

        var btnAddItem = card.querySelector('#v-trade-add-item-btn');
        if (btnAddItem) {
            btnAddItem.onclick = function () {
                _promptTradeItemSelector(trade);
            };
        }

        var rmBtns = card.querySelectorAll('.v-trade-remove-item');
        for (var r = 0; r < rmBtns.length; r++) {
            rmBtns[r].onclick = async function (ev) {
                var btn = ev.currentTarget;
                var sid = _partyState && _partyState.session_id;
                if (!sid || btn.disabled) return;
                var idx = parseInt(btn.getAttribute('data-idx'), 10);
                if (!isFinite(idx) || idx < 0 || idx >= myItems.length) return;
                btn.disabled = true;
                var nextItems = myItems.slice();
                nextItems.splice(idx, 1);
                var gInp = card.querySelector('#v-trade-gold-inp');
                var gVal = gInp ? Math.max(0, parseInt(gInp.value, 10) || 0) : 0;
                try {
                    var res = await _request('/api/party/trade/stage', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: tid,
                        items: nextItems,
                        gold: gVal,
                    });
                    if (res && res.trade) {
                        _partyState.active_trade = res.trade;
                        _refreshTradeModal(res.trade);
                    } else {
                        btn.disabled = false;
                    }
                } catch (err) {
                    btn.disabled = false;
                    if (global.vToast) _partyToast('Erro ao remover item: ' + err.message, 'err');
                }
            };
        }
    }

    function _showTradeConfirmDecision(trade) {
        var isP1 = (_cfg.uid === trade.p1_uid);
        var partnerName = isP1 ? trade.p2_name : trade.p1_name;
        var myItems = isP1 ? (trade.p1_items || []) : (trade.p2_items || []);
        var myGold = Number(isP1 ? (trade.p1_gold || 0) : (trade.p2_gold || 0)) || 0;
        var partnerItems = isP1 ? (trade.p2_items || []) : (trade.p1_items || []);
        var partnerGold = Number(isP1 ? (trade.p2_gold || 0) : (trade.p1_gold || 0)) || 0;

        var modal = document.createElement('div');
        modal.className = 'v-party-modal-overlay';
        modal.id = 'v-trade-confirm-dialog';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', 'Confirmar Negociação Bilateral');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">✔ Confirmar Negociação Bilateral</div>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <div class="v-party-camp-block">';
        html += '    <div class="v-party-camp-block-title">O Que Está Sendo Escolhido:</div>';
        html += '    <div class="v-party-camp-block-desc">Você está prestes a concluir a troca definitiva com <strong>' + _esc(partnerName) + '</strong>.</div>';
        html += '    <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); line-height:1.45; color:#e0d0b8; margin:6px 0;">';
        html += '      <div>◆ <strong>Você Entrega:</strong> ' + myItems.length + (myItems.length === 1 ? ' item' : ' itens') + ' e ' + myGold + (myGold === 1 ? ' Valdorita' : ' Valdoritas') + '.</div>';
        html += '      <div>◆ <strong>Você Recebe:</strong> ' + partnerItems.length + (partnerItems.length === 1 ? ' item' : ' itens') + ' e ' + partnerGold + (partnerGold === 1 ? ' Valdorita' : ' Valdoritas') + '.</div>';
        html += '    </div>';
        html += '    <div class="v-party-camp-block-benefit">✔ Troca protegida: itens e Valdoritas só mudam de mãos após confirmação mútua.</div>';
        html += '  </div>';

        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-trade-decision-confirm" style="flex:1 1 130px; min-height:44px; padding:10px; touch-action:manipulation;">✔ Concluir Troca</button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-trade-decision-back" style="flex:1 1 130px; min-height:44px; padding:10px; touch-action:manipulation;">← Voltar às Opções</button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        modal.appendChild(card);
        document.body.appendChild(modal);

        card.querySelector('#v-trade-decision-back').onclick = function () {
            modal.remove();
        };

        card.querySelector('#v-trade-decision-confirm').onclick = async function () {
            var sid = _partyState && _partyState.session_id;
            modal.remove();
            if (!sid) return;
            try {
                var res = await _request('/api/party/trade/confirm', {
                    session_id: sid,
                    user_id: _cfg.uid,
                    trade_id: trade.trade_id,
                });
                if (res && res.trade) {
                    _partyState.active_trade = res.trade;
                    _refreshTradeModal(res.trade);
                }
            } catch (err) {
                if (global.vToast) _partyToast('Erro ao confirmar: ' + err.message, 'err');
            }
        };
    }

    function _promptTradeItemSelector(trade) {
        var myMember = null;
        var members = (_partyState && _partyState.members) || [];
        for (var i = 0; i < members.length; i++) {
            if (members[i].uid === _cfg.uid) { myMember = members[i]; break; }
        }
        var inv = (myMember && myMember.inventory) || [];
        if (inv.length === 0) {
            if (global.vToast) _partyToast('Sua mochila na comitiva está vazia.', 'info');
            return;
        }

        var modal = document.createElement('div');
        modal.className = 'v-party-modal-overlay';
        modal.id = 'v-trade-item-picker';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', 'Selecionar Item para Troca');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';

        var html = '<div class="v-party-modal-header"><div class="v-party-modal-title">◆ Selecionar Item para Troca</div><button type="button" class="v-party-icon-btn" id="v-picker-close" aria-label="Fechar" style="min-width:40px; min-height:40px; touch-action:manipulation;">✖</button></div>';
        html += '<div class="v-party-modal-body"><div style="display:flex; flex-direction:column; gap:6px; max-height:200px; overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch;">';
        for (var j = 0; j < inv.length; j++) {
            var itm = inv[j];
            var _rawQty = itm.quantity;
            var _dispQty = (typeof _rawQty === 'boolean' || _rawQty == null || !isFinite(Number(_rawQty))) ? 1 : Math.max(0, Math.floor(Number(_rawQty)));
            if (_dispQty <= 0) continue;
            html += '<button type="button" class="v-party-loot-btn v-trade-pick-btn" data-id="' + _esc(itm.item_id) + '" data-name="' + _esc(itm.name || itm.item_id) + '" style="min-height:44px; padding:8px 10px; text-align:left; align-items:flex-start; touch-action:manipulation;">';
            html += '  <div style="font-weight:700;">' + _esc(itm.name || itm.item_id) + '</div>';
            html += '  <div style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1))); color:#c7b59d;">Quantidade disponível: ' + _dispQty + '</div>';
            html += '</button>';
        }
        html += '</div></div>';

        card.innerHTML = html;
        modal.appendChild(card);
        document.body.appendChild(modal);

        card.querySelector('#v-picker-close').onclick = function () { modal.remove(); };

        var pickBtns = card.querySelectorAll('.v-trade-pick-btn');
        for (var p = 0; p < pickBtns.length; p++) {
            pickBtns[p].onclick = async function (ev) {
                var itmId = ev.currentTarget.getAttribute('data-id');
                var itmName = ev.currentTarget.getAttribute('data-name');
                modal.remove();

                var isP1 = (_cfg.uid === trade.p1_uid);
                var myItems = (isP1 ? (trade.p1_items || []) : (trade.p2_items || [])).slice();
                myItems.push({ item_id: itmId, name: itmName, quantity: 1 });

                var sid = _partyState && _partyState.session_id;
                if (!sid) return;
                var gInp = document.querySelector('#v-trade-gold-inp');
                var gVal = gInp ? Math.max(0, parseInt(gInp.value, 10) || 0) : 0;
                try {
                    var res = await _request('/api/party/trade/stage', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        trade_id: trade.trade_id,
                        items: myItems,
                        gold: gVal,
                    });
                    if (res && res.trade) {
                        _partyState.active_trade = res.trade;
                        _refreshTradeModal(res.trade);
                    }
                } catch (err) {
                    if (global.vToast) _partyToast('Erro ao ofertar item: ' + err.message, 'err');
                }
            };
        }
    }

    // ── Salvaguardas Contra a Morte e Modo Espectador (D&D 5e PHB p.197) ────────

    function _showDeathSaveModal(combatData) {
        var existing = document.getElementById('v-party-death-save-modal');
        if (existing) existing.remove();

        var meta = combatData.spectator_meta || {};
        var ds = meta.death_saves || { s: 0, f: 0 };
        var canRoll = meta.can_roll_death_save;

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-death-save-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Salvaguarda contra a Morte');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-death-save-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">Salvaguarda Contra a Morte</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-ds-close" aria-label="Fechar">✖</button>';
        html += '</div>';

        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#f0dcd0; font-size:13.5px; line-height:1.55; margin:0 0 8px 0;">Seu aventureiro está inconsciente a 0 PV. Três sucessos estabilizam sua respiração; três falhas resultam em morte permanente.</p>';

        html += '  <div class="v-ds-track">';
        html += '    <span style="font-size:13px; font-weight:700; color:#81c784;">Sucessos (' + _esc(ds.s) + '/3):</span>';
        html += '    <div class="v-ds-pips-row">';
        for (var s = 1; s <= 3; s++) {
            html += '  <div class="v-ds-pip v-ds-pip-s ' + (s <= ds.s ? 'active' : '') + '"></div>';
        }
        html += '    </div>';
        html += '  </div>';

        html += '  <div class="v-ds-track">';
        html += '    <span style="font-size:13px; font-weight:700; color:#e57373;">Falhas (' + _esc(ds.f) + '/3):</span>';
        html += '    <div class="v-ds-pips-row">';
        for (var f = 1; f <= 3; f++) {
            html += '  <div class="v-ds-pip v-ds-pip-f ' + (f <= ds.f ? 'active' : '') + '"></div>';
        }
        html += '    </div>';
        html += '  </div>';

        if (canRoll) {
            html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-ds-roll-btn" style="width:100%; min-height:48px; padding:12px; margin-top:10px; font-size:13.5px; touch-action:manipulation;">';
            html += '    ◆ Rolar Salvaguarda Contra a Morte (1d20)';
            html += '  </button>';
        } else {
            html += '  <div style="font-size:13px; line-height:1.5; color:#beb09b; text-align:center; padding:8px; background:rgba(0,0,0,0.3); border-radius:4px; margin-top:8px;">';
            html += '    Aguardando a sua vez na ordem de iniciativa para rolar o d20.';
            html += '  </div>';
        }

        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-greed" id="v-ds-ping-help" style="flex:1 1 130px; min-height:44px; padding:10px; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1))); touch-action:manipulation;">◆ Sinalizar Socorro</button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-ds-spectate-btn" style="flex:1 1 110px; min-height:44px; padding:10px; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1))); touch-action:manipulation;">◇ Ver Campo</button>';
        html += '  </div>';

        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        card.querySelector('#v-ds-close').onclick = function () { overlay.remove(); };
        card.querySelector('#v-ds-spectate-btn').onclick = function () { overlay.remove(); };

        var btnHelp = card.querySelector('#v-ds-ping-help');
        if (btnHelp) {
            btnHelp.onclick = function () {
                _sendPing('assist', 0, 0, 'Companheiro caído a 0 PV precisa de cura!');
                if (global.vToast) _partyToast('Alerta de socorro transmitido para a comitiva!', 'ok');
            };
        }

        var btnRoll = card.querySelector('#v-ds-roll-btn');
        if (btnRoll) {
            btnRoll.onclick = async function () {
                var sid = _partyState && _partyState.session_id;
                if (!sid || btnRoll.disabled) return;
                btnRoll.disabled = true;
                try {
                    await _request('/api/party/combat/death-save', {
                        session_id: sid,
                        user_id: _cfg.uid,
                    });
                    overlay.remove();
                    await _pollState();
                } catch (err) {
                    btnRoll.disabled = false;
                    if (global.vToast) _partyToast('Erro ao rolar salvaguarda: ' + err.message, 'err');
                }
            };
        }
    }

    // ── Desafios de Perícias Coletivas (D&D 4e/5e Skill Challenges) ─────────────

    function _showSkillChallengeModal(challenge) {
        var existing = document.getElementById('v-party-challenge-modal');
        if (existing) {
            _refreshSkillChallengeModal(challenge);
            return;
        }

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-challenge-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Desafio de Perícias Coletivas');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-challenge-card';

        card.innerHTML = _buildSkillChallengeHtml(challenge);
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        _bindSkillChallengeEvents(card, challenge);
    }

    function _refreshSkillChallengeModal(challenge) {
        var overlay = document.getElementById('v-party-challenge-modal');
        if (!overlay) return;
        var card = overlay.querySelector('.v-party-challenge-card');
        if (!card) return;
        card.innerHTML = _buildSkillChallengeHtml(challenge);
        _bindSkillChallengeEvents(card, challenge);
    }

    function _buildSkillChallengeHtml(challenge) {
        var sReq = challenge.required_successes || 4;
        var fMax = challenge.max_failures || 3;
        var sCur = challenge.current_successes || 0;
        var fCur = challenge.current_failures || 0;
        var timeLeft = challenge.time_left_sec != null ? challenge.time_left_sec : (challenge.time_limit_sec || 60);
        var isDone = challenge.status !== 'active';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ ' + _esc(challenge.title || 'Desafio de Perícias Coletivas') + '</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-ch-close-x" aria-label="Fechar">✖</button>';
        html += '</div>';

        html += '<div class="v-party-modal-body">';
        if (challenge.description) {
            html += '  <p style="color:#f0dcd0; font-size:13.5px; line-height:1.55; margin:0 0 8px 0;">' + _esc(challenge.description) + '</p>';
        }

        // Relógio de Progresso da Comitiva (Progress Clocks)
        html += '  <div class="v-challenge-clock-banner">';
        html += '    <div class="v-challenge-track">';
        html += '      <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#81c784;">Sucessos:</span>';
        for (var s = 1; s <= sReq; s++) {
            html += '    <div class="v-ch-pip-s ' + (s <= sCur ? 'active' : '') + '"></div>';
        }
        html += '    </div>';

        html += '    <div class="v-challenge-track">';
        html += '      <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#e57373;">Falhas:</span>';
        for (var f = 1; f <= fMax; f++) {
            html += '    <div class="v-ch-pip-f ' + (f <= fCur ? 'active' : '') + '"></div>';
        }
        html += '    </div>';

        html += '    <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#ffe082;">▸ ' + _esc(timeLeft) + 's</div>';
        html += '  </div>';

        // Desfechos do Desafio
        if (challenge.status === 'victory') {
            html += '  <div style="background:rgba(46,125,50,0.25); border:1px solid #4caf50; border-radius:6px; padding:10px; text-align:center; margin:8px 0;">';
            html += '    <div style="font-size:14px; font-weight:700; color:#81c784;">◆ Vitória da Comitiva!</div>';
            html += '    <div style="font-size:13px; line-height:1.5; color:#c8e6c9; margin-top:2px;">O obstáculo coletivo foi superado com maestria pela comitiva.</div>';
            html += '  </div>';
        } else if (challenge.status === 'partial_victory') {
            html += '  <div style="background:rgba(239,108,0,0.25); border:1px solid #ff9800; border-radius:6px; padding:10px; text-align:center; margin:8px 0;">';
            html += '    <div style="font-size:14px; font-weight:700; color:#ffb74d;">◇ Vitória Parcial (Sucesso com Custo)</div>';
            html += '    <div style="font-size:13px; line-height:1.5; color:#ffe0b2; margin-top:2px;">A comitiva conseguiu escapar a tempo, sofrendo apenas desgaste leve de recursos.</div>';
            html += '  </div>';
        } else if (challenge.status === 'defeat') {
            html += '  <div style="background:rgba(198,40,40,0.25); border:1px solid #f44336; border-radius:6px; padding:10px; text-align:center; margin:8px 0;">';
            html += '    <div style="font-size:14px; font-weight:700; color:#e57373;">✕ Fracasso Crítico da Comitiva</div>';
            html += '    <div style="font-size:13px; line-height:1.5; color:#ffcdd2; margin-top:2px;">O perigo ambiental cobrou seu preço, ativando armadilhas ou emboscada na câmara!</div>';
            html += '  </div>';
        }

        // Grade de Perícias Aplicáveis
        if (!isDone) {
            html += '  <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:var(--v-gold,#c4953a); margin-top:6px; text-transform:uppercase;">Escolha sua Perícia:</div>';
            html += '  <div class="v-challenge-skills-grid">';
            var skills = challenge.skills || [];
            for (var i = 0; i < skills.length; i++) {
                var sk = skills[i];
                html += '    <button type="button" class="v-challenge-skill-btn" data-key="' + _esc(sk.skill_key) + '">';
                html += '      <div style="display:flex; flex-direction:column; gap:2px;">';
                html += '        <div style="font-weight:700; font-size:13px; color:#ffe082;">◆ ' + _esc(sk.skill_name) + ' <span style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); color:#a1887f;">(CD ' + _esc(sk.dc) + ' | ' + _esc(String(sk.attr || '').toUpperCase()) + ')</span></div>';
                html += '        <div style="font-size:13px; line-height:1.45; color:#ded1be;">' + _esc(sk.description) + '</div>';
                html += '      </div>';
                html += '      <div style="font-size:16px;">▸</div>';
                html += '    </button>';
            }
            html += '  </div>';

            html += '  <div style="display:flex; gap:8px; margin-top:8px;">';
            html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-greed" id="v-ch-assist-btn" style="flex:1; min-height:44px; padding:10px; font-size:max(12px, calc(12.5px * var(--v-font-scale, 1))); touch-action:manipulation;">◆ Ajudar Companheiro (Conceder Vantagem)</button>';
            html += '  </div>';
        }

        // Histórico de Ações da Comitiva
        var contribs = challenge.contributions || [];
        if (contribs.length > 0) {
            html += '  <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:#a1887f; margin:8px 0 4px 0; text-transform:uppercase;">Últimas Ações da Comitiva:</div>';
            html += '  <div class="v-challenge-log-box">';
            for (var c = contribs.length - 1; c >= 0; c--) {
                var ev = contribs[c];
                if (ev.type === 'skill_check') {
                    var sCol = ev.success ? '#81c784' : '#e57373';
                    var sTxt = ev.success ? '✔ Sucesso' : '✖ Falha';
                    var advNote = ev.has_advantage ? ' (Vantagem)' : '';
                    html += '<div><strong>' + _esc(ev.member_name) + '</strong> usou ' + _esc(ev.skill_name) + advNote + ': d20=' + _esc(ev.roll) + ' (Total ' + _esc(ev.total) + ' vs CD ' + _esc(ev.dc) + ') → <span style="color:' + sCol + '; font-weight:700;">' + sTxt + '</span></div>';
                } else if (ev.type === 'assist') {
                    html += '<div style="color:#ffd54f;">◆ <strong>' + _esc(ev.member_name) + '</strong> concedeu auxílio tático a ' + _esc(ev.target_name) + '.</div>';
                } else if (ev.message) {
                    html += '<div style="color:#beb09b;">' + _esc(ev.message) + '</div>';
                }
            }
            html += '  </div>';
        }

        if (isDone) {
            html += '  <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-ch-done-btn" style="width:100%; min-height:44px; padding:10px; margin-top:10px; font-size:13px; touch-action:manipulation;">← Continuar Exploração</button>';
        }

        html += '</div>';
        return html;
    }

    function _bindSkillChallengeEvents(card, challenge) {
        var overlay = document.getElementById('v-party-challenge-modal');

        var btnCloseX = card.querySelector('#v-ch-close-x');
        if (btnCloseX) {
            btnCloseX.onclick = function () { if (overlay) overlay.remove(); };
        }

        var btnDone = card.querySelector('#v-ch-done-btn');
        if (btnDone) {
            btnDone.onclick = function () { if (overlay) overlay.remove(); };
        }

        var skillBtns = card.querySelectorAll('.v-challenge-skill-btn');
        for (var i = 0; i < skillBtns.length; i++) {
            skillBtns[i].onclick = async function (ev) {
                var btn = ev.currentTarget;
                var sid = _partyState && _partyState.session_id;
                if (!sid || btn.disabled) return;
                var skKey = btn.getAttribute('data-key');
                btn.disabled = true;
                try {
                    var res = await _request('/api/party/challenge/contribute', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        skill_key: skKey,
                    });
                    if (res && res.challenge_state) {
                        _partyState.active_challenge = res.challenge_state;
                        _refreshSkillChallengeModal(res.challenge_state);
                    }
                    await _pollState();
                } catch (err) {
                    ev.currentTarget.disabled = false;
                    if (global.vToast) _partyToast(err.message, 'warn');
                }
            };
        }

        var btnAssist = card.querySelector('#v-ch-assist-btn');
        if (btnAssist) {
            btnAssist.onclick = function () {
                _promptChallengeAssistTarget(challenge);
            };
        }
    }

    function _promptChallengeAssistTarget(challenge) {
        var existing = document.getElementById('v-ch-assist-dialog');
        if (existing) existing.remove();

        var members = (_partyState && _partyState.members) ? _partyState.members : [];
        var eligible = [];
        for (var i = 0; i < members.length; i++) {
            if (members[i].uid !== _cfg.uid) eligible.push(members[i]);
        }

        if (eligible.length === 0) {
            if (global.vToast) _partyToast('Não há outros companheiros na comitiva para auxiliar.', 'warn');
            return;
        }

        var modal = document.createElement('div');
        modal.className = 'v-party-modal-overlay';
        modal.id = 'v-ch-assist-dialog';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', 'Ação de Ajuda');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card';
        card.style.maxWidth = '360px';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">Ação de Ajuda</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-ast-close" aria-label="Fechar" style="min-width:40px; min-height:40px; touch-action:manipulation;">✖</button>';
        html += '</div>';
        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#ded1be; font-size:13.5px; line-height:1.5;">Selecione qual companheiro da comitiva receberá Vantagem no próximo teste do desafio:</p>';
        html += '  <div style="display:flex; flex-direction:column; gap:6px; margin:8px 0;">';
        for (var j = 0; j < eligible.length; j++) {
            var m = eligible[j];
            html += '    <button type="button" class="v-party-loot-btn v-ast-target-btn" data-uid="' + _esc(m.uid) + '" data-name="' + _esc(m.name || 'Companheiro') + '" style="min-height:44px; padding:8px 10px; text-align:left; touch-action:manipulation;">';
            html += '      <span>' + _esc(m.icon || '◆') + ' ' + _esc(m.name || 'Companheiro') + ' (' + _esc(m.character_class || 'Aventureiro') + ')</span>';
            html += '    </button>';
        }
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        modal.appendChild(card);
        document.body.appendChild(modal);

        card.querySelector('#v-ast-close').onclick = function () { modal.remove(); };

        var tBtns = card.querySelectorAll('.v-ast-target-btn');
        for (var k = 0; k < tBtns.length; k++) {
            tBtns[k].onclick = async function (ev) {
                var targetUid = parseInt(ev.currentTarget.getAttribute('data-uid'), 10);
                if (!isFinite(targetUid) || targetUid <= 0) return;
                var sid = _partyState && _partyState.session_id;
                var targetName = ev.currentTarget.getAttribute('data-name');
                modal.remove();
                if (!sid) return;
                try {
                    var res = await _request('/api/party/challenge/assist', {
                        session_id: sid,
                        user_id: _cfg.uid,
                        target_uid: targetUid,
                        assist_type: 'advantage',
                        note: _cfg.name + ' orienta e apoia ' + targetName + '.',
                    });
                    if (res && res.challenge_state) {
                        _partyState.active_challenge = res.challenge_state;
                        _refreshSkillChallengeModal(res.challenge_state);
                    }
                    if (global.vToast) _partyToast('Auxílio concedido a ' + targetName + ' (Vantagem no próximo teste)!', 'ok');
                    await _pollState();
                } catch (err) {
                    if (global.vToast) _partyToast('Erro ao auxiliar companheiro: ' + err.message, 'err');
                }
            };
        }
    }

    // ── Resumo Tático Pós-Combate & MVP Honors (Blizzard / Valve / Riot) ─────────

    function _showTacticalSummaryModal(summary) {
        if (!summary) return;
        var existing = document.getElementById('v-party-summary-modal');
        if (existing) existing.remove();

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-summary-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Resumo da Expedição');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-summary-card';

        var phaseLabel = summary.phase === 'victory' ? '◆ VITÓRIA ESMAGADORA' : '✕ DERROTA DRAMÁTICA';
        var phaseColor = summary.phase === 'victory' ? '#81c784' : '#e57373';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">◆ Resumo Tático da Batalha</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-sum-close-x" aria-label="Fechar">✖</button>';
        html += '</div>';

        html += '<div class="v-party-modal-body">';
        html += '  <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(196,149,58,0.25); padding-bottom:6px; margin-bottom:8px;">';
        html += '    <div style="font-size:13px; color:#ded1be;"><strong>Cenário:</strong> ' + _esc(summary.biome || 'Masmorra') + ' | <strong>Duração:</strong> ' + Number(summary.rounds || 1) + ' Rodadas</div>';
        html += '    <div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1))); font-weight:700; color:' + phaseColor + ';">' + phaseLabel + '</div>';
        html += '  </div>';

        // Grid com os membros da comitiva e honrarias MVP
        html += '  <div class="v-summary-grid">';
        var members = summary.members || [];
        for (var i = 0; i < members.length; i++) {
            var m = members[i];
            html += '    <div class="v-summary-member-card">';
            html += '      <div style="display:flex; justify-content:space-between; align-items:center;">';
            html += '        <div style="font-size:13px; font-weight:700; color:#ffe082;">' + _esc(m.icon || '◆') + ' ' + _esc(m.name || 'Aventureiro') + '</div>';
            html += '        <div style="font-size:max(11.5px, calc(11.5px * var(--v-font-scale, 1))); color:#a1887f;">' + _esc(m.character_class || 'Classe') + '</div>';
            html += '      </div>';

            if (m.honors && m.honors.length > 0) {
                html += '    <div>';
                for (var h = 0; h < m.honors.length; h++) {
                    html += '    <span class="v-summary-honor-badge">' + _esc(m.honors[h]) + '</span> ';
                }
                html += '    </div>';
            }

            html += '      <div style="display:flex; flex-direction:column; gap:2px; margin-top:4px;">';
            html += '        <div class="v-summary-stat-row"><span>◆ Dano Infligido:</span><strong>' + Number(m.damage_dealt || 0) + '</strong></div>';
            html += '        <div class="v-summary-stat-row"><span>◇ Dano Sofrido:</span><strong>' + Number(m.damage_taken || 0) + '</strong></div>';
            html += '        <div class="v-summary-stat-row"><span>◆ Cura Concedida:</span><strong>' + Number(m.healing_done || 0) + '</strong></div>';
            html += '        <div class="v-summary-stat-row"><span>✕ Inimigos Abatidos:</span><strong>' + Number(m.kills || 0) + '</strong></div>';
            html += '      </div>';
            html += '    </div>';
        }
        html += '  </div>';

        // Totais e Espólios
        html += '  <div class="v-summary-rewards-box">';
        html += '    <strong>Totais da Comitiva:</strong> ◆ ' + Number(summary.total_party_damage || 0) + ' Dano Total | ◇ ' + Number(summary.total_party_taken || 0) + ' Sofrido | ✦ ' + Number(summary.total_party_healing || 0) + ' Curado';
        html += '  </div>';

        // Botões de Ação
        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-sum-copy-telegram" style="flex:2 1 170px; min-height:44px; padding:10px; font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); touch-action:manipulation;">◇ Copiar Relatório para o Telegram</button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-sum-done-btn" style="flex:1 1 130px; min-height:44px; padding:10px; font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); touch-action:manipulation;">← Continuar Viagem</button>';
        html += '  </div>';

        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        function closeSummary() {
            _lastSeenCombatSummaryId = summary.compiled_at || Date.now();
            overlay.remove();
        }

        card.querySelector('#v-sum-close-x').onclick = closeSummary;
        card.querySelector('#v-sum-done-btn').onclick = closeSummary;

        var btnCopy = card.querySelector('#v-sum-copy-telegram');
        if (btnCopy) {
            btnCopy.onclick = function () {
                var text = summary.telegram_formatted_text || '';
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(function () {
                        btnCopy.textContent = '✔ Relatório Copiado!';
                        btnCopy.style.background = '#4caf50';
                        if (global.vToast) _partyToast('Relatório tático copiado para a área de transferência!', 'ok');
                    }).catch(function () {
                        if (global.vToast) _partyToast('Erro ao copiar relatório.', 'warn');
                    });
                } else {
                    if (global.vToast) _partyToast('Área de transferência indisponível no navegador.', 'warn');
                }
            };
        }
    }

    function init(cfg) {
        if (cfg) {
            for (var k in cfg) {
                if (cfg.hasOwnProperty(k)) _cfg[k] = cfg[k];
            }
        }
        // Se já houver session_id nos parâmetros da URL (ex: ?party=a1b2c3d4)
        try {
            var params = new URLSearchParams(window.location.search);
            var autoParty = params.get('party');
            if (autoParty && _cfg.uid) {
                _joinParty(autoParty).catch(function (err) {
                    console.warn('[PartyClient] Falha ao entrar automaticamente na comitiva:', err);
                    if (global.vToast) _partyToast('Não foi possível entrar na comitiva #' + autoParty + '. Verifique se o código ainda está ativo.', 'warn');
                });
            }
        } catch (_) {}

        // Protocolo de Reconexão Rápida / Resiliência de Rede (VisibilityChange & Online)
        if (typeof document !== 'undefined' && !document._vPartyReconnectRegistered) {
            document._vPartyReconnectRegistered = true;
            var handleAppWakeup = function () {
                if (document.visibilityState === 'visible' && _partyState && _partyState.session_id && _cfg.uid) {
                    _request('/api/party/reconnect', {
                        session_id: _partyState.session_id,
                        user_id: _cfg.uid,
                        client_turn_version: _partyState.turn_version || 0,
                    }).then(function (recRes) {
                        if (recRes && recRes.ok && recRes.snapshot) {
                            _partyState = recRes.snapshot;
                            _renderHud();
                            _startRealtimeStream();
                        }
                    }).catch(function (err) {
                        console.warn('[PartyClient] Falha ao reconectar comitiva:', err);
                    });
                }
            };
            document.addEventListener('visibilitychange', handleAppWakeup);
            window.addEventListener('online', handleAppWakeup);
            window.addEventListener('pagehide', function () {
                _stopRealtimeStream();
                _stopPolling();
            });
        }
    }

    async function _setMarchingFormation(formation) {
        if (!_partyState || !_partyState.session_id) return false;
        var res = await _request('/api/party/formation/set', {
            session_id: _partyState.session_id,
            user_id: _cfg.uid,
            formation: formation,
        });
        if (res && res.ok) {
            _partyState.marching_formation = formation;
            return true;
        }
        return false;
    }

    async function _triggerDistraction(skillTotal) {
        if (!_partyState || !_partyState.session_id) return false;
        try {
            var res = await _request('/api/party/threat/distract', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                skill_check_total: typeof skillTotal === 'number' ? skillTotal : undefined,
            });
            if (res && res.ok) {
                if (_partyState && res.dungeon_threat) {
                    _partyState.dungeon_threat = res.dungeon_threat;
                    _renderHud();
                }
                var msg = res.message || (res.success ? 'Distração bem-sucedida! Alerta reduzido.' : 'A distração falhou! Alerta aumentou.');
                if (global.vToast) _partyToast(msg, res.success ? 'ok' : 'warn');
                return res;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Falha na manobra de distração: ' + err.message, 'err');
        }
        return false;
    }

    async function _rollDialogueSpeaker(votes, customSeed) {
        if (!_partyState || !_partyState.session_id) return null;
        try {
            var res = await _request('/api/party/dialogue/speaker-roll', {
                session_id: _partyState.session_id,
                votes: votes || {},
                custom_seed: customSeed,
            });
            if (res && res.ok && res.result) {
                return res.result;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Erro na eleição do orador: ' + err.message, 'err');
        }
        return null;
    }

    async function _identifyMonsterLore(species, checkTotal, skillKey) {
        if (!_partyState || !_partyState.session_id) return null;
        try {
            var res = await _request('/api/party/lore/identify', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                species_or_name: species,
                check_total: checkTotal,
                skill_key: skillKey || 'arcana',
            });
            if (res && res.ok) {
                if (res.lore_journal) _partyState.lore_journal = res.lore_journal;
                if (global.vToast) _partyToast(res.message, res.success ? 'ok' : 'warn');
                return res;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Falha na identificação: ' + err.message, 'err');
        }
        return null;
    }

    async function _revivifyAlly(targetIdx) {
        if (!_partyState || !_partyState.session_id) return false;
        try {
            var res = await _request('/api/party/combat/revivify', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                target_idx: targetIdx,
            });
            if (res && res.ok) {
                if (res.state) _partyState.combat = res.state;
                if (global.vToast) _partyToast('✦ Prece de Reviver canalizada com sucesso!', 'ok');
                _renderHud();
                return res;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Erro ao reviver companheiro: ' + err.message, 'err');
        }
        return false;
    }

    // ── Matriz Inteligente de Reações (D&D 5e Smart Reaction Matrix) ────────────

    var _REACTION_DEFS = [
        {
            id: 'shield',
            name: 'Escudo Arcano',
            icon: '◆',
            cost: '1 Slot Nv.1',
            desc: 'Concede +5 na CA contra o ataque desencadeante e imunidade a Mísseis Mágicos.',
            options: [
                { value: 'auto_if_hit_and_threat', label: 'Automático: Se o ataque acertar e for letal' },
                { value: 'always', label: 'Automático: Sempre que o ataque for acertar a CA base' },
            ],
            defaultOption: 'on_hit_fatal',
        },
        {
            id: 'protect_ally',
            name: 'Proteger Aliado / Interceptar',
            icon: '◆',
            cost: 'Reação',
            desc: 'Impõe Desvantagem no ataque do inimigo contra um companheiro adjacente (1 hexágono).',
            options: [
                { value: 'auto_protect_ally', label: 'Automático: Se o companheiro estiver com PV baixo (<30%)' },
                { value: 'always', label: 'Automático: Sempre que um companheiro adjacente for alvejado' },
            ],
            defaultOption: 'on_ally_low_hp',
        },
        {
            id: 'uncanny_dodge',
            name: 'Esquiva Sobrenatural',
            icon: '◆',
            cost: 'Reação',
            desc: 'Reduz o dano recebido pela metade contra um atacante visível.',
            options: [
                { value: 'auto_halve_damage', label: 'Automático: Apenas contra dano alto (>10 PV)' },
                { value: 'always', label: 'Automático: Contra o primeiro ataque recebido na rodada' },
            ],
            defaultOption: 'on_high_damage',
        },
        {
            id: 'opportunity_attack',
            name: 'Ataque de Oportunidade',
            icon: '◆',
            cost: 'Reação',
            desc: 'Desfere um golpe corpo a corpo imediato quando um inimigo sai do seu alcance sem Desengajar.',
            options: [
                { value: 'always', label: 'Automático: Sempre golpear o inimigo que recuar' },
            ],
            defaultOption: 'always',
        },
    ];

    function _openReactionMatrixModal() {
        _closeModal();

        var myMember = null;
        var members = (_partyState && _partyState.members) || [];
        for (var i = 0; i < members.length; i++) {
            if (members[i].uid === _cfg.uid) { myMember = members[i]; break; }
        }
        var curMatrix = (myMember && myMember.reaction_matrix) ? JSON.parse(JSON.stringify(myMember.reaction_matrix)) : {};

        var overlay = document.createElement('div');
        overlay.className = 'v-party-modal-overlay';
        overlay.id = 'v-party-reaction-matrix-modal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Matriz de Reações');

        var card = document.createElement('div');
        card.className = 'v-party-modal-card v-party-reaction-matrix-card';

        var html = '';
        html += '<div class="v-party-modal-header">';
        html += '  <div class="v-party-modal-title">Matriz Inteligente de Reações</div>';
        html += '  <button type="button" class="v-party-icon-btn" id="v-rx-close" aria-label="Fechar">✖</button>';
        html += '</div>';

        html += '<div class="v-party-modal-body">';
        html += '  <p style="color:#d5c7b3; font-size:13.5px; line-height:1.55; margin:0 0 6px 0;">Configure o disparo automático instantâneo para suas reações de combate, preservando a fluidez tática da comitiva.</p>';

        html += '  <div class="v-party-matrix-list">';
        for (var rIdx = 0; rIdx < _REACTION_DEFS.length; rIdx++) {
            var rDef = _REACTION_DEFS[rIdx];
            var rule = curMatrix[rDef.id] || { enabled: false, condition: rDef.defaultOption };
            var isEnabled = Boolean(rule.enabled);
            var curCond = rule.condition || rDef.defaultOption;

            html += '  <div class="v-party-matrix-row ' + (isEnabled ? 'is-enabled' : '') + '" data-reaction-id="' + _esc(rDef.id) + '">';
            html += '    <div class="v-party-matrix-row-head">';
            html += '      <div class="v-party-matrix-title">';
            html += '        <span>' + _esc(rDef.icon) + '</span>';
            html += '        <span>' + _esc(rDef.name) + '</span>';
            html += '      </div>';
            html += '      <span class="v-party-matrix-cost">' + _esc(rDef.cost) + '</span>';
            html += '    </div>';
            html += '    <div class="v-party-matrix-desc">' + _esc(rDef.desc) + '</div>';
            html += '    <div class="v-party-matrix-controls">';
            html += '      <select class="v-party-matrix-select" data-select-id="' + _esc(rDef.id) + '">';
            for (var o = 0; o < rDef.options.length; o++) {
                var opt = rDef.options[o];
                var isSel = (opt.value === curCond) ? 'selected' : '';
                html += '        <option value="' + _esc(opt.value) + '" ' + isSel + '>' + _esc(opt.label) + '</option>';
            }
            html += '      </select>';
            html += '      <button type="button" class="v-party-matrix-toggle ' + (isEnabled ? 'is-active' : '') + '" data-toggle-id="' + _esc(rDef.id) + '">';
            html +=          isEnabled ? '✔ Ativado' : '✖ Inativo';
            html += '      </button>';
            html += '    </div>';
            html += '  </div>';
        }
        html += '  </div>';

        html += '  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;">';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-need" id="v-rx-save" style="flex:1 1 150px; min-height:44px; padding:10px; touch-action:manipulation;">✔ Salvar Preferências</button>';
        html += '    <button type="button" class="v-party-loot-btn v-party-loot-btn-pass" id="v-rx-cancel" style="flex:0 0 auto; min-height:44px; padding:10px 14px; touch-action:manipulation;">← Voltar</button>';
        html += '  </div>';
        html += '</div>';

        card.innerHTML = html;
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        card.querySelector('#v-rx-close').onclick = _closeModal;
        card.querySelector('#v-rx-cancel').onclick = _closeModal;

        var toggleBtns = card.querySelectorAll('.v-party-matrix-toggle');
        for (var t = 0; t < toggleBtns.length; t++) {
            toggleBtns[t].onclick = function (ev) {
                var btn = ev.currentTarget;
                var rxId = btn.getAttribute('data-toggle-id');
                var row = card.querySelector('.v-party-matrix-row[data-reaction-id="' + rxId + '"]');
                var active = btn.classList.contains('is-active');
                if (active) {
                    btn.classList.remove('is-active');
                    btn.textContent = '✖ Inativo';
                    if (row) row.classList.remove('is-enabled');
                } else {
                    btn.classList.add('is-active');
                    btn.textContent = '✔ Ativado';
                    if (row) row.classList.add('is-enabled');
                }
            };
        }

        var saveBtn = card.querySelector('#v-rx-save');
        if (saveBtn) {
            saveBtn.onclick = async function () {
                var newMatrix = {};
                for (var k = 0; k < _REACTION_DEFS.length; k++) {
                    var defId = _REACTION_DEFS[k].id;
                    var tBtn = card.querySelector('.v-party-matrix-toggle[data-toggle-id="' + defId + '"]');
                    var sEl = card.querySelector('.v-party-matrix-select[data-select-id="' + defId + '"]');
                    var isAct = tBtn ? tBtn.classList.contains('is-active') : false;
                    var condVal = sEl ? sEl.value : _REACTION_DEFS[k].defaultOption;
                    newMatrix[defId] = {
                        enabled: isAct,
                        condition: condVal,
                        spell: (defId === 'shield') ? 'shield' : undefined,
                    };
                }
                _closeModal();
                try {
                    await _setReactionMatrix(newMatrix);
                } catch (err) {
                    console.warn('[PartyClient] Preferências de reação não salvas:', err && err.message);
                }
            };
        }
    }

    async function _setReactionMatrix(matrix) {
        if (!_partyState || !_partyState.session_id) return false;
        try {
            var res = await _request('/api/party/combat/reaction-matrix', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                reaction_matrix: matrix,
            });
            if (res && res.ok) {
                var members = (_partyState && _partyState.members) || [];
                for (var i = 0; i < members.length; i++) {
                    if (members[i].uid === _cfg.uid) {
                        members[i].reaction_matrix = res.reaction_matrix || matrix;
                        break;
                    }
                }
                if (global.vToast) _partyToast('◆ Matriz de Reações sincronizada com sucesso!', 'ok');
                return res;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Erro ao atualizar matriz de reações: ' + err.message, 'err');
            throw err;
        }
        return false;
    }

    // ── Turnos Intercalados, Ação Preparada e Intenções Compartilhadas ───────────

    async function _delayInBlock(actorIdx) {
        if (!_partyState || !_partyState.session_id) return false;
        try {
            var res = await _request('/api/party/combat/action', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                action: {
                    type: 'delay_in_block',
                    actor_idx: actorIdx,
                },
            });
            if (res && res.ok) {
                if (res.combat) _partyState.combat = res.combat;
                if (global.vToast) _partyToast('◇ Ação adiada no bloco compartilhado. Companheiros podem agir primeiro!', 'info');
                _renderHud();
                return res;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Erro ao adiar ação: ' + err.message, 'err');
        }
        return false;
    }

    async function _readyAction(actorIdx, trigger, rangeHexes, attackKind) {
        if (!_partyState || !_partyState.session_id) return false;
        try {
            var res = await _request('/api/party/combat/action', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                action: {
                    type: 'ready_action',
                    actor_idx: actorIdx,
                    trigger: trigger || 'enemy_enters_range',
                    range_hexes: rangeHexes || 5,
                    attack_kind: attackKind || 'ranged',
                },
            });
            if (res && res.ok) {
                if (res.combat) _partyState.combat = res.combat;
                if (global.vToast) _partyToast('Ação Preparada armada! Aguardando gatilho do inimigo.', 'ok');
                _renderHud();
                return res;
            }
        } catch (err) {
            if (global.vToast) _partyToast('Erro ao armar ação preparada: ' + err.message, 'err');
        }
        return false;
    }

    async function _previewIntent(actorIdx, intentData) {
        if (!_partyState || !_partyState.session_id) return false;
        try {
            var res = await _request('/api/party/combat/action', {
                session_id: _partyState.session_id,
                user_id: _cfg.uid,
                action: {
                    type: 'intent_preview',
                    actor_idx: actorIdx,
                    intent: intentData || {},
                },
            });
            if (res && res.ok) {
                if (res.combat) _partyState.combat = res.combat;
                _renderHud();
                return res;
            }
        } catch (err) {
            console.warn('[PartyClient] Falha ao enviar prévia de intenção:', err.message);
        }
        return false;
    }

    // Fechamento via Esc para modais dispensáveis (salvaguarda contra a morte permanece obrigatória)
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('keydown', function (ev) {
            if (!ev || ev.key !== 'Escape') return;
            if (document.getElementById('v-party-death-save-modal')) return;
            if (document.querySelector('.v-party-modal-overlay')) _closeModal();
        });
    }

    // Exportação do Singleton Global
    global.vPartyClient = {
        init: init,
        createParty: _createParty,
        joinParty: _joinParty,
        leaveParty: _leaveParty,
        getState: function () { return _partyState; },
        openLobby: _openLobbyModal,
        openPings: _openPingPicker,
        openPartyFeatModal: _openPartyFeatModal,
        openSharedStash: _openSharedStashModal,
        openCampRest: _openCampRestModal,
        showCampRestVote: _showCampRestVoteModal,
        showCampSummary: _showCampSummaryModal,
        openLoreJournal: _openLoreJournalModal,
        openTrade: _openTradeModal,
        showDeathSaveModal: _showDeathSaveModal,
        showSkillChallengeModal: _showSkillChallengeModal,
        showTacticalSummaryModal: _showTacticalSummaryModal,
        showLootModal: _showLootModal,
        showReactionPrompt: _showReactionPrompt,
        renderPingWave: _renderPingWave,
        setFormation: _setMarchingFormation,
        distractThreat: _triggerDistraction,
        rollDialogueSpeaker: _rollDialogueSpeaker,
        identifyLore: _identifyMonsterLore,
        revivifyAlly: _revivifyAlly,
        openReactionMatrix: _openReactionMatrixModal,
        setReactionMatrix: _setReactionMatrix,
        delayInBlock: _delayInBlock,
        readyAction: _readyAction,
        previewIntent: _previewIntent,
        triggerRhythmActionBonus: function () {
            if (typeof global.triggerRhythmClockActionBonus === 'function') {
                global.triggerRhythmClockActionBonus();
            }
        },
    };

})(typeof window !== 'undefined' ? window : this);
