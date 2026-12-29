/**
 * PADRAO_SVC_INTERACTIONS — helpers canonical para svc click dispatcher
 *
 * USAGE em cada mockup *-final.html:
 *   1. Carregar este arquivo via document.write antes do choice handler.
 *   2. Definir window._SVC_CONFIG = { faction: 'bank'|'temple'|..., npcMap: {...} }
 *   3. Importar 3 funções no namespace: _diceCheckSvc, _showOpinionReaction, _showPurchaseConfirm
 *   4. No choice handler dos services, reconhecer cb patterns:
 *      - 'dice:<ability>:<dc>:<mod>' → _diceCheckSvc(...)
 *      - 'opinion-*' → _showOpinionReaction(npc, label, renownDelta)
 *      - '*-confirm' → _showPurchaseConfirm(npc, label, renownDelta)
 *
 * Cada mockup DEFINE as reações específicas via _SVC_CONFIG.reactions{positive,negative,neutral}.
 *
 * Renown global em window._PLAYER_RENOWN (mock; em produção viria do Player).
 *
 * Dice3D API: window.Dice3D global de valdoria-webapp/shared/dice-3d.js.
 *
 * @see memory/reference_npc_personalities_canonical.md
 * @see memory/feedback_png_generation_canonical_workflow.md
 */
(function() {
  'use strict';

  // Mock Renown global — em produção viria de Player.metadata.renown
  if (!window._PLAYER_RENOWN) {
    window._PLAYER_RENOWN = {
      bank: 0, temple: 12, guild: 7, market: 5, tavern: 6,
      inn: 8, arena: 4, workshop: 3, runes: 2
    };
  }

  window._applyRenownDelta = function(facao, delta) {
    if (!delta) return;
    window._PLAYER_RENOWN[facao] = (window._PLAYER_RENOWN[facao] || 0) + delta;
    console.log('[Renown]', facao, 'delta:', delta, 'now:', window._PLAYER_RENOWN[facao]);
  };

  /**
   * Dice check com PADRAO_DICE3D — anima d20, calcula vs DC, aplica Renown delta.
   * @param {Object} opts { ability, dc, mod, npc, label, faction }
   */
  // Sessão #55 (2026-05-28): mapping EN→PT-BR canonical + auto-compute
  // modificador real baseado em stats + proficiency. Bug pré-fix: cb hardcoded
  // 'dice:investigation:13:+0' mostrava "Teste de investigation modificador +0"
  // ignorando ability mod + skill proficiency PHB.
  var _ABILITY_LABEL_PT = {
    str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma',
    strength: 'Força', dexterity: 'Destreza', constitution: 'Constituição',
    intelligence: 'Inteligência', wisdom: 'Sabedoria', charisma: 'Carisma',
    // D&D 5e Skills (PHB p.174) — todas PT-BR canonical
    athletics: 'Atletismo', acrobatics: 'Acrobacia', sleight: 'Prestidigitação',
    stealth: 'Furtividade', arcana: 'Arcanismo', history: 'História',
    investigation: 'Investigação', nature: 'Natureza', religion: 'Religião',
    animal_handling: 'Lidar com Animais', insight: 'Intuição', medicine: 'Medicina',
    perception: 'Percepção', survival: 'Sobrevivência', deception: 'Enganação',
    intimidation: 'Intimidação', performance: 'Atuação', persuasion: 'Persuasão'
  };
  var _SKILL_TO_ABILITY = {
    athletics: 'strength',
    acrobatics: 'dexterity', sleight: 'dexterity', stealth: 'dexterity',
    arcana: 'intelligence', history: 'intelligence', investigation: 'intelligence',
    nature: 'intelligence', religion: 'intelligence',
    animal_handling: 'wisdom', insight: 'wisdom', medicine: 'wisdom',
    perception: 'wisdom', survival: 'wisdom',
    deception: 'charisma', intimidation: 'charisma', performance: 'charisma',
    persuasion: 'charisma'
  };
  function _abilityLabelPT(key){
    // A1.4 (auditoria #90): delega ao canônico DndRules.skillLabelPT (fonte
    // única). skillLabelPT retorna a key original quando não resolve — nesse
    // caso cai no mapa local e por fim no genérico 'Atributo' (semântica svc).
    var k = (key || '').toLowerCase();
    if (window.DndRules && typeof window.DndRules.skillLabelPT === 'function') {
      var l = window.DndRules.skillLabelPT(k);
      if (l !== k) return l;
    }
    return _ABILITY_LABEL_PT[k] || 'Atributo';
  }
  function _computeRealMod(opts){
    // Se cb veio com mod hardcoded > 0, respeita (override manual).
    if (opts.mod && opts.mod !== 0) return opts.mod;
    // Tenta calcular do player real.
    var p = window.CITY_MOCK_PLAYER || {};
    var stats = p.stats || {};
    var ability = (opts.ability||'').toLowerCase();
    // A1.7 (auditoria #90): delega ao canônico DndRules.SKILL_TO_ABILITY_FULL
    // (skill -> 'wisdom'; cobre também keys curtas 'wis' e o alias
    // sleight_of_hand que o mapa local não tinha). Fallback local pros
    // mockups standalone (simuladores/*-final.html) que não carregam DndRules.
    var abilityStat = (window.DndRules && window.DndRules.SKILL_TO_ABILITY_FULL
                       && window.DndRules.SKILL_TO_ABILITY_FULL[ability])
                      || _SKILL_TO_ABILITY[ability] || ability;
    var statShort = { strength:'str', dexterity:'dex', constitution:'con',
                      intelligence:'int', wisdom:'wis', charisma:'cha' }[abilityStat] || abilityStat;
    var score = stats[statShort] || stats[abilityStat] || 10;
    var abilityMod = Math.floor((score - 10) / 2);
    // Proficiency se player tem prof em skill (acquired_skills + skill_proficiencies)
    var prof = 0;
    try {
      var profSkills = (p.skill_proficiencies || []).concat(p.acquired_skills || []);
      if (profSkills.indexOf(ability) >= 0) {
        var profBonus = Math.floor(((p.level || 1) - 1) / 4) + 2;
        prof = profBonus;
      }
    } catch(_e){}
    return abilityMod + prof;
  }
  /**
   * Separa narração em 3ª pessoa e fala direta em 1ª pessoa caso estejam misturadas
   * ou invertidas entre resultNarration e resultText / reactions.
   */
  function _splitMixedNarrationAndSpeech(rawNarration, rawSpeech) {
    var narr = String(rawNarration || '').trim();
    var spk = String(rawSpeech || '').trim();

    // 1. Se a narração termina com uma fala entre aspas e o campo de fala NÃO tem aspas
    // (ex.: narração tinha 'Wrenna sorri. "Filosofia interessante..."' e fala tinha 'A conversa encerrou sem desacordos.')
    var mNarrQuote = narr.match(/^([\s\S]+?[.!?])\s*((?:<i>\([^)]+\)<\/i>\s*)?["“][^"”]+["”])\s*$/);
    if (mNarrQuote && spk && !/["“]/.test(spk)) {
      var extractedQuote = mNarrQuote[2].trim();
      var summaryText = spk;
      narr = (mNarrQuote[1].trim() + ' ' + summaryText).trim();
      spk = extractedQuote;
    }

    // 2. Se o campo de fala começa com narração em 3ª pessoa antes da fala entre aspas
    // (ex.: 'Aldwin fecha o livro com som seco. <i>(voz cortante)</i> "Você escolheu..."')
    var mSpkMixed = spk.match(/^([^"“]+?[.!?])\s+((?:<i>\([^)]+\)<\/i>\s*)?["“][\s\S]+)$/);
    if (mSpkMixed && !/^<i>/.test(mSpkMixed[1].trim())) {
      var prefixNarr = mSpkMixed[1].trim();
      spk = mSpkMixed[2].trim();
      narr = narr ? (narr + ' ' + prefixNarr) : prefixNarr;
    }

    // 3. Extrai notificações mecânicas <b>...</b> da fala para a narração, nunca na boca do NPC
    // (ex.: '<b>+1d8+3 HP recuperado.</b>', '<b>Empréstimo registrado.</b>', '<b> — Hovel: ...</b>')
    spk = spk.replace(/\s*<b>([\s\S]*?)<\/b>\.?/gi, function(match, inner) {
      var cleanInner = String(inner || '').replace(/^\s*[—–-]\s*/, '').trim();
      if (cleanInner) {
        var cleanTag = '<b>' + cleanInner + '</b>';
        if (narr.indexOf(cleanInner) === -1) {
          narr = (narr ? narr + ' ' : '') + cleanTag;
        }
      }
      return '';
    }).trim();

    // 4. Limpa aspas duplas quebradas ao redor de rubricas <i>(...)</i> e aspas externas redundantes na fala
    spk = spk.replace(/["”]\s*(<i>\([^)]+\)<\/i>)\s*["“]?/g, ' $1 ')
             .replace(/^["“]\s*/, '')
             .replace(/\s*["”]$/, '')
             .replace(/\s{2,}/g, ' ')
             .trim();

    return { narration: narr, speech: spk };
  }

  window._diceCheckSvc = function(opts) {
    try {
      if (window.vEncounter && typeof window.vEncounter.closeChoices === 'function') {
        window.vEncounter.closeChoices(true);
      }
    } catch (_eCloseCho) {}
    var ov = document.getElementById('encounter-overlay');
    ov.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'enc-card';
    card.style.maxWidth = '420px';
    card.style.padding = '24px';
    card.style.textAlign = 'center';
    // Sessão #55: label PT-BR + mod real (PHB ability mod + proficiency)
    var displayLabel = _abilityLabelPT(opts.ability);
    var realMod = _computeRealMod(opts);
    opts.mod = realMod;  // propaga pro path LOCAL usar
    card.innerHTML =
      '<div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1)));letter-spacing:2px;color:#c4953a;text-transform:uppercase;margin-bottom:6px;">Teste de ' + displayLabel + '</div>'
      + '<div id="dice-mod-line" style="font-size:13.5px;color:#f4d896;letter-spacing:1.5px;margin-bottom:14px;">Classe de Dificuldade ' + opts.dc + ' &nbsp;·&nbsp; modificador ' + (realMod>=0?'+':'') + realMod + '</div>'
      + '<div id="dice-mount" style="width:160px;height:160px;margin:0 auto 12px;"></div>'
      + '<div id="dice-result" style="min-height:48px;font-size:15px;color:#f4d896;letter-spacing:1px;line-height:1.6;"></div>'
      + '<div id="dice-actions" style="display:flex;gap:10px;justify-content:center;margin-top:14px;opacity:0;transition:opacity 0.4s;"></div>';
    ov.appendChild(card);
    ov.style.display = '';
    if (ov.tagName && ov.tagName.toLowerCase() === 'dialog' && typeof ov.showModal === 'function') {
      try { if (!ov.open) ov.showModal(); } catch (_eShow) { ov.classList.add('active'); ov.style.display = 'flex'; }
    } else {
      ov.classList.add('active');
    }

    var faction = opts.faction || (window._SVC_CONFIG && window._SVC_CONFIG.faction) || 'unknown';

    /* SUPREME RULE #0 (sessão #89): em sessão REMOTE o d20 e o Renome são
       rolados/aplicados NO SERVIDOR (intent svc.dice em /api/city/action —
       deriva o modificador dos stats REAIS via get_skill_bonus e aplica
       reputação PERSISTENTE com teto diário anti-farm). O cliente só ANIMA o
       resultado retornado. Math.random continua como path LOCAL (file:// dev
       tool) e fallback gracioso se a rede falhar. */
    function _localRoll() {
      var rawD20 = Math.floor(Math.random()*20)+1;
      var total = rawD20 + opts.mod;
      var success = total >= opts.dc;
      var critS = rawD20 === 20, critF = rawD20 === 1;
      return { d20: rawD20, mod: opts.mod, total: total, dc: opts.dc,
               success: success, critSuccess: critS, critFail: critF,
               deltaR: critS ? +3 : success ? +1 : critF ? -2 : -1,
               renownNow: null, serverApplied: false };
    }

    function showResult(roll) {
      var resEl = card.querySelector('#dice-result');
      var statusTxt, statusColor;
      if (roll.critSuccess) { statusTxt = 'ACERTO CRÍTICO!'; statusColor = '#fff4d0'; }
      else if (roll.critFail) { statusTxt = 'FALHA CRÍTICA'; statusColor = '#d04848'; }
      else if (roll.success) { statusTxt = '✓ SUCESSO'; statusColor = '#7ad06b'; }
      else { statusTxt = 'FALHA'; statusColor = '#d04848'; }
      resEl.innerHTML =
        '<div style="font-size:max(12px, calc(12px * var(--v-font-scale, 1)));color:#a09484;letter-spacing:1.5px;margin-bottom:6px;">Rolagem d20 ' + roll.d20 + ' ' + (roll.mod>=0?'+':'') + roll.mod + ' = <b>' + roll.total + '</b> vs CD ' + roll.dc + '</div>'
        + '<div style="font-size:18px;color:' + statusColor + ';font-weight:700;letter-spacing:2px;">' + statusTxt + '</div>';

      var deltaR = roll.deltaR;
      if (roll.serverApplied) {
        // Servidor JÁ aplicou/persistiu — espelha o valor real no mock de UI.
        if (roll.renownNow != null) window._PLAYER_RENOWN[faction] = roll.renownNow;
      } else {
        window._applyRenownDelta(faction, deltaR);
      }

      // Registro canônico do teste no histórico do aventureiro
      if (typeof window !== 'undefined' && window.vDialogueHistory && typeof window.vDialogueHistory.recordCheck === 'function') {
        try {
          window.vDialogueHistory.recordCheck({
            stat: opts.ability,
            skill: opts.ability,
            dc: roll.dc,
            mod: roll.mod,
            d20: roll.d20,
            total: roll.total,
            success: roll.success,
            critSuccess: roll.critSuccess,
            critFail: roll.critFail
          });
        } catch (_eHist) {}
      }

      /* Sessao #29 (2026-05-24): se opts.ch.ally_source existe, dispara
         POST /api/ally/apply-effect com o dice_result. Backend aplica
         renown REAL + effect + item + gold conforme registry. Toast de
         confirmacao em cima do existente "+1 Renome ·". */
      /* Registra teste de perícia com companheiro como utilizado (chance-única) */
      if (opts.ch && (opts.ch.ally_source || (opts.ch.id && String(opts.ch.id).indexOf('check_') === 0))) {
        try {
          var aSrc = opts.ch.ally_source || {};
          var aName = aSrc.name || (opts.dialogue && opts.dialogue.npc && opts.dialogue.npc.name) || '';
          var aKey = (aName || aSrc.cls || 'ally').toLowerCase().replace(/[^a-z0-9_]/g, '_');
          var aTopic = aSrc.topic || '';
          if (typeof window._markAllyChoiceUsed === 'function') {
            window._markAllyChoiceUsed(aKey, aTopic, opts.ch.id, roll.success);
          }
          if (typeof window._npcMarkUsed === 'function') {
            window._npcMarkUsed('ally_' + aKey, opts.ch.id);
            if (aTopic) window._npcMarkUsed('ally_' + aKey, aTopic + ':' + opts.ch.id);
            window._npcMarkUsed(aKey, opts.ch.id);
            if (aTopic) window._npcMarkUsed(aKey, aTopic + ':' + opts.ch.id);
          }
        } catch (_eAllyUsed) { console.warn('[DICE-SVC] mark ally check used failed', _eAllyUsed); }
      }

      if (opts.ch && opts.ch.ally_source) {
        try {
          if (opts.ch.ally_source.topic && typeof window._syncAllyInteractChoice === 'function') {
            window._syncAllyInteractChoice(opts.ch.ally_source, opts.ch, {
              d20: roll.d20,
              mod: roll.mod,
              total: roll.total,
              dc: roll.dc,
              success: roll.success,
              crit_success: roll.critSuccess,
              crit_failure: roll.critFail,
            });
          } else if (typeof window._postAllyEffect === 'function') {
            window._postAllyEffect(opts.ch.ally_source, {
              success: roll.success,
              crit_success: roll.critSuccess,
              crit_failure: roll.critFail,
              total: roll.total,
            });
          }
        } catch(_e) { /* defensivo, nao bloqueia dice flow */ }
      }

      setTimeout(function() {
        var actions = card.querySelector('#dice-actions');
        actions.innerHTML = '<button class="enc-btn enc-btn-primary" style="padding:8px 18px;">Continuar →</button>';
        actions.style.opacity = '1';
        actions.querySelector('button').addEventListener('click', function() {
          if (window._svcActiveDice && typeof window._svcActiveDice.dispose === 'function') {
            try { window._svcActiveDice.dispose(); } catch (_eDisp) {}
            window._svcActiveDice = null;
          }
          // Sessão #23 v8: Toast de Renome + continuação do diálogo se houver.
          // deltaR=0 ou diálogo de companheiro (usa Aprovação) → sem toast "+Renome · unknown".
          if (typeof window.vToast === 'function' && deltaR !== 0 && faction && faction !== 'unknown' && !(opts.ch && opts.ch.ally_source && opts.ch.ally_source.topic)) {
            var facLabel = (window._SVC_CONFIG && window._SVC_CONFIG.factionLabel) || faction;
            window.vToast((deltaR>=0?'+':'')+deltaR+' Renome · '+facLabel, deltaR>=0?'gold':'warn');
          }
          var success = roll.success;
          var rNarration = '', rText = '';
          if (opts.ch && success && (opts.ch.resultNarration || opts.ch.resultText)) {
            rNarration = opts.ch.resultNarration || '';
            rText = opts.ch.resultText || '';
          } else if (opts.ch && !success && (opts.ch.resultNarrationFail || opts.ch.resultTextFail)) {
            rNarration = opts.ch.resultNarrationFail || '';
            rText = opts.ch.resultTextFail || '';
          } else {
            var _reactions = (window._SVC_CONFIG && window._SVC_CONFIG.reactions) || {};
            var _rkey = deltaR >= 3 ? 'very_positive' : deltaR > 0 ? 'positive'
              : deltaR <= -2 ? 'very_negative' : deltaR < 0 ? 'negative' : 'neutral';
            if (_reactions[_rkey]) {
              rText = _reactions[_rkey];
            } else if (success) {
              rNarration = 'O olhar diante de você se ilumina — a sorte sorriu desta vez.';
              rText = '"Muito bem. Vejo que sabe do que está falando."';
            } else {
              rNarration = 'Um aceno breve encerra o assunto. Não foi desta vez.';
              rText = '"Não foi desta vez. Quem sabe em outra ocasião."';
            }
          }
          var _splitRes = _splitMixedNarrationAndSpeech(rNarration, rText);
          rNarration = _splitRes.narration;
          rText = _splitRes.speech;
          var _npcObj = (opts.dialogue && opts.dialogue.npc) || null;
          var _npcName = (_npcObj && _npcObj.name) || '';

          // Atualização de aprovação de companheiro ao concluir o teste de perícia
          if (opts.ch && (opts.ch.ally_source || (opts.ch.id && String(opts.ch.id).indexOf('check_') === 0)) && Array.isArray(window.GROUP_MEMBERS)) {
            var aSrcTarget = opts.ch.ally_source || {};
            var aNameTarget = aSrcTarget.name || (opts.dialogue && opts.dialogue.npc && opts.dialogue.npc.name) || '';
            var aClsTarget = (aSrcTarget.cls || '').toLowerCase();
            window.GROUP_MEMBERS.forEach(function(mem) {
              if (!mem) return;
              var mName = (mem.name || '').split(/\s+/)[0];
              var mCls = (mem.cls || '').toLowerCase();
              if ((aNameTarget && mName === aNameTarget) || (aClsTarget && mCls === aClsTarget)) {
                var deltaA = success ? (opts.ch.delta_approval_success || opts.ch.deltaApproval || 4) : (opts.ch.delta_approval_failure || -2);
                var oldA = (mem.approval != null) ? mem.approval : 0;
                mem.approval = Math.max(-100, Math.min(100, oldA + deltaA));
                mem.affinity = Math.max(0, Math.min(100, (mem.affinity != null ? mem.affinity : oldA) + deltaA));
                if (success && opts.ch.startPersonalQuest && typeof window._maybeInitClientCompanionQuest === 'function') {
                  try { window._maybeInitClientCompanionQuest(mem); } catch (_eQ) {}
                }
                if (typeof window.renderCityGroupPanel === 'function') {
                  try { window.renderCityGroupPanel(); } catch (_eRgp) {}
                }
                if (typeof window.vToast === 'function') {
                  window.vToast(mName + ': Aprovação ' + (deltaA >= 0 ? '+' : '') + deltaA + ' (' + mem.approval + ')', deltaA >= 0 ? 'ok' : 'warn');
                }
              }
            });
          }

          // Marcação imediata de uso de opção e teste social de companheiro (chance-única)
          var _aSrc = (opts.ch && opts.ch.ally_source) || {};
          var _aTopic = _aSrc.topic || '';
          var _aName = _aSrc.name || (_npcObj && _npcObj.name) || '';
          var _aCls = (_aSrc.cls || '').toLowerCase();
          var _chId = (opts.ch && opts.ch.id) || '';
          var _resLabel = success ? 'success' : 'fail';

          var _idsToMarkSvc = (opts.ch && Array.isArray(opts.ch.stageSiblings) && opts.ch.stageSiblings.length)
            ? opts.ch.stageSiblings
            : (_chId ? [_chId] : []);
          if (_idsToMarkSvc.length && typeof window._markAllyChoiceUsed === 'function') {
            try {
              _idsToMarkSvc.forEach(function(_sid) {
                if (_aName) window._markAllyChoiceUsed(_aName, _aTopic, _sid, _resLabel);
                if (_aCls) window._markAllyChoiceUsed(_aCls, _aTopic, _sid, _resLabel);
                if (_npcObj && _npcObj.id) {
                  var _cleanNpc = String(_npcObj.id).replace(/^ally_topics_|^ally_/, '');
                  if (_aTopic && _cleanNpc.endsWith('_' + _aTopic)) {
                    _cleanNpc = _cleanNpc.slice(0, -(_aTopic.length + 1));
                  }
                  window._markAllyChoiceUsed(_cleanNpc, _aTopic, _sid, _resLabel);
                }
              });
            } catch (_eMark) {}
          }
          if (_idsToMarkSvc.length && typeof window._npcMarkUsed === 'function') {
            try {
              _idsToMarkSvc.forEach(function(_sid) {
                if (_npcObj && _npcObj.id) {
                  window._npcMarkUsed(_npcObj.id, _sid);
                  if (_aTopic) window._npcMarkUsed(_npcObj.id, _aTopic + ':' + _sid);
                }
                if (_aName) {
                  var _lowName = _aName.toLowerCase();
                  window._npcMarkUsed('ally_' + _lowName, _sid);
                  window._npcMarkUsed(_lowName, _sid);
                  if (_aTopic) {
                    window._npcMarkUsed('ally_' + _lowName, _aTopic + ':' + _sid);
                    window._npcMarkUsed(_lowName, _aTopic + ':' + _sid);
                  }
                }
              });
            } catch (_eNpc) {}
          }

          // Registro do desfecho narrativo e renome no histórico
          if (typeof window !== 'undefined' && window.vDialogueHistory && typeof window.vDialogueHistory.recordOutcome === 'function') {
            try {
              var outcomeLines = [];
              if (rNarration) outcomeLines.push({ type: 'narration', text: rNarration });
              if (rText) outcomeLines.push({ type: 'speech', speaker: _npcName, text: rText });
              window.vDialogueHistory.recordOutcome(outcomeLines, deltaR ? [{ type: 'renown', amount: deltaR, label: 'Renome' }] : null);
            } catch (_eHist) {}
          }

          // Próximo nó: success → opts.ch.success / fail → opts.ch.failure
          // Senão: continueDialogue / ou id direto na tabela de diálogos
          var nextNodeId = null;
          if (opts.ch) {
            if (success && opts.ch.success) nextNodeId = opts.ch.success;
            else if (!success && opts.ch.failure) nextNodeId = opts.ch.failure;
            else if (opts.ch.continueDialogue) nextNodeId = opts.ch.continueDialogue;
            else if (opts.dialogues && opts.dialogues[opts.ch.id]) nextNodeId = opts.ch.id;
          }

          function _closeEncounterCanon() {
            try {
              if (window.vEncounter && typeof window.vEncounter.close === 'function') {
                window.vEncounter.close();
                return;
              }
            } catch(_e) {}
            try {
              if (typeof ov.close === 'function' && ov.open) ov.close();
            } catch(_e) {}
            ov.classList.remove('active');
          }

          if (nextNodeId && opts.dialogues && opts.dialogues[nextNodeId]) {
            // Se há próximo nó, anexa a narração do teste ao topo do nó para não perder a resposta
            var targetNode = Object.assign({}, opts.dialogues[nextNodeId]);
            var prependedScript = [];
            if (rNarration) prependedScript.push({ type: 'narration', text: rNarration });
            if (rText) prependedScript.push({ type: 'speech', speaker: _npcName || (targetNode.npc && targetNode.npc.name) || 'NPC', text: rText });
            if (prependedScript.length > 0) {
              targetNode.script = prependedScript.concat(targetNode.script || []);
            }
            if (window.vEncounter && typeof window.vEncounter.render === 'function') {
              window.vEncounter.render(targetNode, { dialogues: opts.dialogues, player: opts.player, autoOpenChoices: false });
            } else if (typeof window._renderEncounterPopup === 'function') {
              window._renderEncounterPopup(targetNode);
            } else {
              _closeEncounterCanon();
            }
          } else {
            var aSrc = opts.ch && opts.ch.ally_source;
            var mIdx = (aSrc && aSrc.memberIdx != null) ? aSrc.memberIdx : null;
            if (mIdx == null && Array.isArray(window.GROUP_MEMBERS)) {
              var aNameTarget = (aSrc && aSrc.name) || (_npcObj && _npcObj.name) || '';
              var aClsTarget = (aSrc && aSrc.cls ? aSrc.cls : '').toLowerCase();
              for (var mi = 0; mi < window.GROUP_MEMBERS.length; mi++) {
                var gm = window.GROUP_MEMBERS[mi];
                if (!gm) continue;
                var gmName = (gm.name || '').split(/\s+/)[0];
                var gmCls = (gm.cls || '').toLowerCase();
                if ((aNameTarget && gmName === aNameTarget) || (aClsTarget && gmCls === aClsTarget)) {
                  mIdx = mi;
                  break;
                }
              }
            }
            var outcomeScript = [];
            if (rNarration) outcomeScript.push({ type: 'narration', text: rNarration });
            if (rText) outcomeScript.push({ type: 'speech', speaker: _npcName, text: rText });
            if (!outcomeScript.length) {
              outcomeScript.push({ type: 'narration', text: success ? 'Sucesso no teste.' : 'Falha no teste.' });
            }
            var outcomeChoices = [];
            if (mIdx != null && typeof window._showAllyDialogue === 'function') {
              var _gmLive = (Array.isArray(window.GROUP_MEMBERS) && window.GROUP_MEMBERS[mIdx]) || null;
              if (_gmLive && _npcObj && typeof window._allyRelSummary === 'function' && typeof window._classLabelPT === 'function') {
                var _tCfg = (window.ALLY_TOPIC_CONFIG && aSrc && aSrc.topic && window.ALLY_TOPIC_CONFIG[aSrc.topic]) || null;
                _npcObj = Object.assign({}, _npcObj, {
                  desc: window._classLabelPT(_gmLive.cls) + (_tCfg && _tCfg.title ? (' · ' + _tCfg.title) : '') + ' · ' + window._allyRelSummary(_gmLive)
                });
              }
              var nextStageChoices = (aSrc && aSrc.topic && typeof window._getAllyNextStageChoices === 'function')
                ? window._getAllyNextStageChoices(mIdx, aSrc.topic)
                : [];
              if (nextStageChoices.length > 0) {
                outcomeChoices = outcomeChoices.concat(nextStageChoices);
              } else if (aSrc && aSrc.topic && typeof window._showAllyTopicDialogue === 'function' && _gmLive && _gmLive.active_quest && aSrc.topic === 'personal_favor') {
                outcomeChoices.push({
                  id: 'more_in_topic',
                  label: '↩ Continuar sobre este assunto',
                  isSubmenu: true,
                  isReturn: true,
                  cb: function() { window._showAllyTopicDialogue(mIdx, aSrc.topic, { autoOpenChoices: false, isSubmenu: true }); }
                });
              }
              var _remTopics = (typeof window._getAvailableAllyTopics === 'function') ? window._getAvailableAllyTopics(mIdx) : null;
              if (aSrc && aSrc.topic && typeof window._showAllyTopicsMenu === 'function' && (!_remTopics || _remTopics.length > 0)) {
                outcomeChoices.push({
                  id: 'back_to_topics',
                  label: '↩ Escolher outro assunto',
                  isSubmenu: true,
                  isReturn: true,
                  cb: function() { window._showAllyTopicsMenu(mIdx, { autoOpenChoices: true, isSubmenu: true }); }
                });
              }
              outcomeChoices.push({
                id: 'back_to_ally_main',
                label: '↩ Voltar às ações gerais',
                isSubmenu: true,
                isReturn: true,
                cb: function() { window._showAllyDialogue(mIdx, { autoOpenChoices: true, isSubmenu: true }); }
              });
              outcomeChoices.push({
                id: 'close',
                label: '↩ "Até mais tarde."',
                cb: 'close'
              });
            } else {
              var _rootDlg = (opts.dialogues && opts.dialogues.greeting) || opts.dialogue || null;
              if (_rootDlg && _rootDlg.choices && _rootDlg.choices.length) {
                outcomeChoices.push({
                  id: 'back_to_npc_root',
                  label: '↩ "Gostaria de tratar de outro assunto."',
                  isSubmenu: true,
                  isReturn: true,
                  cb: function() {
                    if (window.vEncounter && typeof window.vEncounter.render === 'function') {
                      window.vEncounter.render(_rootDlg, { dialogues: opts.dialogues, player: opts.player, autoOpenChoices: true, isSubmenu: true });
                    } else if (typeof window._renderEncounterPopup === 'function') {
                      window._renderEncounterPopup(_rootDlg);
                    }
                  }
                });
              }
              outcomeChoices.push({ id: 'close', label: '↩ Continuar', cb: 'close' });
            }

            // NUNCA fechar MUDO — Regra Soberana #16 e #24: encerramento honesto direto no vEncounter com opções inteligentes (BG3 flow)
            if (window.vEncounter && typeof window.vEncounter.render === 'function') {
              window.vEncounter.render({
                npc: _npcObj || { name: _npcName },
                script: outcomeScript,
                choices: outcomeChoices
              }, {
                player: opts.player,
                closeable: true,
                autoOpenChoices: false,
                onChoice: function(rc) {
                  if (typeof rc.cb === 'function') { rc.cb(); return; }
                  try { window.vEncounter.close(); } catch(_) {}
                }
              });
            } else if (typeof window._showInfoPopup === 'function') {
              _closeEncounterCanon();
              window._showInfoPopup({
                icon: '',
                npc: _npcName,
                title: success ? 'Sucesso' : 'Falha',
                desc: (rNarration ? '<i style="color:var(--v-text-dim,#a09484);">' + rNarration + '</i><br><br>' : '') + rText,
                singleButton: true,
                cancelLabel: 'Continuar',
                onCancel: function(){}
              });
            } else if (typeof window.vToast === 'function') {
              _closeEncounterCanon();
              vToast(rText, success ? 'ok' : 'warn');
            } else {
              _closeEncounterCanon();
            }
          }
        });
      }, 600);
    }

    function _animate(roll) {
      // Mod AUTORITATIVO pode diferir da estimativa do header (server-side
      // get_skill_bonus considera expertise/flags que o cliente não vê).
      if (roll.serverApplied && roll.mod !== realMod) {
        var modLine = card.querySelector('#dice-mod-line');
        if (modLine) {
          modLine.innerHTML = 'Classe de Dificuldade ' + roll.dc
            + ' &nbsp;·&nbsp; modificador ' + (roll.mod>=0?'+':'') + roll.mod;
        }
      }
      function _renderStylizedD20Svg(targetMount, val, cb) {
        if (!document.getElementById('v-dice-svg-spin-style')) {
          var st = document.createElement('style');
          st.id = 'v-dice-svg-spin-style';
          st.textContent = '@keyframes vDiceSvgSpin{0%{transform:rotate(0deg) scale(0.86);}55%{transform:rotate(320deg) scale(1.06);}100%{transform:rotate(360deg) scale(1);}}';
          document.head.appendChild(st);
        }
        targetMount.innerHTML = '<div style="width:146px;height:146px;margin:7px auto;display:flex;align-items:center;justify-content:center;animation:vDiceSvgSpin 0.9s cubic-bezier(0.22,1,0.36,1) both;">'
          + '<svg viewBox="0 0 120 120" width="146" height="146" aria-label="Dado d20">'
          + '<defs><linearGradient id="vd20g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3a2c1c"/><stop offset="55%" stop-color="#1e150e"/><stop offset="100%" stop-color="#4e3820"/></linearGradient></defs>'
          + '<polygon points="60,6 108,33 108,87 60,114 12,87 12,33" fill="url(#vd20g)" stroke="#d4af37" stroke-width="3"/>'
          + '<polygon points="60,18 96,42 82,92 38,92 24,42" fill="none" stroke="rgba(212,175,55,0.45)" stroke-width="1.5"/>'
          + '<line x1="60" y1="6" x2="60" y2="18" stroke="rgba(212,175,55,0.5)" stroke-width="1.5"/>'
          + '<line x1="108" y1="33" x2="96" y2="42" stroke="rgba(212,175,55,0.5)" stroke-width="1.5"/>'
          + '<line x1="12" y1="33" x2="24" y2="42" stroke="rgba(212,175,55,0.5)" stroke-width="1.5"/>'
          + '<line x1="108" y1="87" x2="82" y2="92" stroke="rgba(212,175,55,0.5)" stroke-width="1.5"/>'
          + '<line x1="12" y1="87" x2="38" y2="92" stroke="rgba(212,175,55,0.5)" stroke-width="1.5"/>'
          + '<line x1="60" y1="114" x2="60" y2="92" stroke="rgba(212,175,55,0.5)" stroke-width="1.5"/>'
          + '<text x="60" y="67" text-anchor="middle" dominant-baseline="middle" fill="#fff4d0" stroke="#0c0a08" stroke-width="3" paint-order="stroke" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="38">' + val + '</text>'
          + '</svg></div>';
        setTimeout(cb, 950);
      }

      setTimeout(function() {
        var mount = card.querySelector('#dice-mount');
        if (!mount) { showResult(roll); return; }
        var done = function(){ showResult(roll); };
        if (window._svcActiveDice && typeof window._svcActiveDice.dispose === 'function') {
          try { window._svcActiveDice.dispose(); } catch (_ePrev) {}
          window._svcActiveDice = null;
        }
        var D3D = window.Dice3D || (typeof Dice3D === 'function' ? Dice3D : null);
        if (D3D) {
          try {
            var dice = new D3D(mount, { size: 156, dieType: 'd20', duration: 2200 });
            window._svcActiveDice = dice;
            dice.roll(roll.d20, done);
            return;
          } catch(e) {
            console.warn('[SVC] Dice3D falhou, usando d20 estilizado:', e);
            if (window._svcActiveDice && typeof window._svcActiveDice.dispose === 'function') {
              try { window._svcActiveDice.dispose(); } catch (_eErr) {}
            }
            window._svcActiveDice = null;
          }
        } else {
          console.warn('[SVC] Dice3D indisponível no momento da rolagem; usando d20 estilizado.');
        }
        _renderStylizedD20Svg(mount, roll.d20, done);
      }, 100);
    }

    var _isRemote = !!(window.vCityServer
        && typeof window.vCityServer.isRemote === 'function'
        && window.vCityServer.isRemote()
        && typeof window.vCityServer.cityAction === 'function');
    if (_isRemote) {
      /* Anti-cheat 2026-06-25: para dado de ALIADO, manda ally_class/choice_id
         pro servidor GRAVAR o resultado autoritativo — depois apply-effect o
         consome em vez de confiar no success do cliente. */
      var _allySrc = (opts.ch && opts.ch.ally_source) || null;
      window.vCityServer.cityAction('svc.dice', {
        ability: opts.ability, dc: opts.dc, faction: faction,
        ally_class: _allySrc ? _allySrc.cls : undefined,
        choice_id: _allySrc ? _allySrc.choice_id : undefined,
      }).then(function(r){
        if (r && r.ok) {
          _animate({
            d20: r.d20|0, mod: r.mod|0, total: r.total|0, dc: r.dc|0,
            success: !!r.success, critSuccess: !!r.crit_success, critFail: !!r.crit_fail,
            deltaR: r.renown_delta|0,
            renownNow: (typeof r.renown === 'number' ? r.renown : null),
            serverApplied: true,
          });
        } else {
          console.warn('[SVC] svc.dice resposta inválida — fallback local', r && r.error);
          _animate(_localRoll());
        }
      }).catch(function(e){
        console.warn('[SVC] svc.dice falhou — fallback local', e);
        _animate(_localRoll());
      });
    } else {
      _animate(_localRoll());
    }
  };

  /**
   * Mostra reação do NPC a uma opinião do jogador + aplica Renown delta.
   * NPC reactions vêm de _SVC_CONFIG.reactions (positive/negative/neutral).
   */
  /* task #52 (2026-05-20) — UNIFY: prefer vEncounter.render (canonical, shared
     pra cidade + exploracao + futuro) sobre _renderEncounterPopup (legacy,
     cidade-only). Fallback ao legacy mantido pra compat com mockups antigos. */
  function _renderViaCanonical(dialogue, extraOpts) {
    var opts = Object.assign({
      autoOpenChoices: false,
      onChoice: function(rc) {
        if (rc && typeof rc.cb === 'function') { rc.cb(); return; }
        if (rc && rc.cb && rc.cb !== 'close' && typeof window._dispatchSvcChoice === 'function') {
          if (window._dispatchSvcChoice(rc, dialogue, (extraOpts && extraOpts.dialogues) || {})) return;
        }
        try { window.vEncounter.close(); } catch(_) {}
      }
    }, extraOpts || {});
    opts.autoOpenChoices = Boolean(opts.autoOpenChoices === true);
    if (window.vEncounter && typeof window.vEncounter.render === 'function') {
      window.vEncounter.render(dialogue, opts);
      return true;
    }
    if (typeof window._renderEncounterPopup === 'function') {
      window._renderEncounterPopup(dialogue);
      return true;
    }
    console.warn('[svc-interactions] No dialogue renderer available');
    return false;
  }

  /* task #62 (2026-05-20) — Backend dispatch: choices *-confirm + opinion-*
     agora chamam vCity.act(ch.backend_cb) (se disponivel) pra aplicar effect
     real no Player server-side (charge gold, +HP, +Renown, save no DB).
     Simulador/Chrome MCP: vCity.act é no-op → so UX feedback.
     Bot DEV/PROD: vCity.act envia ação pro backend que aplica efeito. */
  function _svcErrorText(err) {
    var map = {
      no_gold: 'Você não possui Valdoritas suficientes.',
      insufficient_gold: 'Você não possui Valdoritas suficientes.',
      insufficient_bank: 'Saldo insuficiente no cofre.',
      hp_full: 'Seus Pontos de Vida já estão completos.',
      no_condition: 'Nenhuma condição que exija este ritual foi encontrada.',
      debt_block: 'Você possui dívida pendente com o Templo.',
      npc_absent: 'Este atendente não se encontra presente hoje.',
      loan_overdue: 'Serviços bloqueados: há um empréstimo vencido pendente.',
      min_bank: 'Saldo mínimo no cofre necessário para ativar o seguro.',
      already_has_loan: 'Você já possui um empréstimo ativo.',
      level_too_low: 'Seu nível ainda não atende ao requisito deste serviço.',
      ally_not_dead: 'Este aliado não está caído.',
      bad_amount: 'Informe um valor válido.',
      amount_too_low: 'Valor muito baixo para cobrir a taxa.',
      callback_failed: 'O serviço não pôde ser concluído agora.'
    };
    return map[err] || 'Não foi possível concluir a operação agora.';
  }

  function _dispatchBackendAction(ch) {
    if (!ch || (!ch.backend_cb && !ch.backend_intent)) {
      return Promise.resolve({ ok: true, local: true });
    }
    var srv = window.vCityServer;
    var isRemote = !!(srv && typeof srv.isRemote === 'function' && srv.isRemote());
    if (isRemote && ch.backend_intent && typeof srv.cityAction === 'function') {
      return srv.cityAction(ch.backend_intent, ch.backend_payload || {}).then(function(r) {
        if (r && window.CITY_MOCK_PLAYER) {
          var p = window.CITY_MOCK_PLAYER;
          if (typeof r.gold === 'number') p.gold = r.gold;
          if (typeof r.bank_gold === 'number') window._bank = r.bank_gold;
          if (typeof r.hp === 'number') p.hp = r.hp;
          if (typeof r.mp === 'number') p.mp = r.mp;
          if (typeof r.max_hp === 'number') { p.hpMax = r.max_hp; p.maxHp = r.max_hp; }
          if (typeof r.max_mp === 'number') { p.mpMax = r.max_mp; p.maxMp = r.max_mp; }
        }
        if (typeof window.refreshHud === 'function') { try { window.refreshHud(); } catch(_e){} }
        return r || { ok: false, error: 'empty_response' };
      }).catch(function(e) {
        console.warn('[SVC] cityAction failed', e);
        return { ok: false, error: 'network_error', message: 'Falha de comunicação com o servidor.' };
      });
    }
    if (isRemote && ch.backend_cb && typeof srv.svcCallback === 'function') {
      return srv.svcCallback(ch.backend_cb).then(function(r) {
        if (r && window.CITY_MOCK_PLAYER) {
          var p = window.CITY_MOCK_PLAYER;
          if (typeof r.gold === 'number') p.gold = r.gold;
          if (typeof r.bank_gold === 'number') window._bank = r.bank_gold;
          if (typeof r.hp === 'number') p.hp = r.hp;
          if (typeof r.mp === 'number') p.mp = r.mp;
          if (typeof r.max_hp === 'number') { p.hpMax = r.max_hp; p.maxHp = r.max_hp; }
          if (typeof r.max_mp === 'number') { p.mpMax = r.max_mp; p.maxMp = r.max_mp; }
        }
        if (typeof window.refreshHud === 'function') { try { window.refreshHud(); } catch(_e){} }
        return r || { ok: false, error: 'empty_response' };
      }).catch(function(e) {
        console.warn('[SVC] svcCallback failed', e);
        return { ok: false, error: 'network_error', message: 'Falha de comunicação com o servidor.' };
      });
    }
    /* LOCAL/simulator (file://): path legado — no-op OU client handler do sim. */
    if (ch.backend_cb && typeof window.vCity === 'object' && typeof window.vCity.act === 'function') {
      try {
        window.vCity.act(ch.backend_cb);
      } catch(_) { /* non-fatal: simulator/chrome-mcp sem backend */ }
    }
    return Promise.resolve({ ok: true, local: true });
  }

  window._showOpinionReaction = function(npc, optionLabel, renownDelta, ch, dialogue, dialogues) {
    var faction = (window._SVC_CONFIG && window._SVC_CONFIG.faction) || 'unknown';
    var reactions = (window._SVC_CONFIG && window._SVC_CONFIG.reactions) || {};
    /* sessão #88: defaults usavam o literal "NPC" como sujeito da narração —
       placeholder de backend exposto. Interpola o nome real do NPC. */
    var _who = (npc && npc.name) || 'O atendente';
    var resp;
    if (renownDelta < -2) resp = reactions.very_negative || (_who + ' fecha o livro com som seco. <i>(voz cortante)</i> "Você escolheu como tratar esta casa. Eu não esquecerei."');
    else if (renownDelta < 0) resp = reactions.negative || (_who + ' pausa. <i>(sorri sem calor)</i> "Cada um tem sua opinião."');
    else if (renownDelta > 2) resp = reactions.very_positive || (_who + ' curva-se levemente. <i>(sorri com cortesia rara)</i> "Palavras que honram esta casa."');
    else if (renownDelta > 0) resp = reactions.positive || (_who + ' acena com aprovação contida. "Bem dito."');
    else resp = reactions.neutral || (_who + ' mantém o olhar neutro. "Anotado."');

    var _rootDlg = (dialogues && dialogues.greeting) || dialogue || null;
    var reactionChoices = [];
    if (_rootDlg && _rootDlg.choices && _rootDlg.choices.length) {
      reactionChoices.push({
        id: 'return_npc_root',
        label: '↩ "Gostaria de tratar de outro assunto."',
        isSubmenu: true,
        isReturn: true,
        cb: function() {
          if (window.vEncounter && typeof window.vEncounter.render === 'function') {
            window.vEncounter.render(_rootDlg, { dialogues: dialogues, autoOpenChoices: true, isSubmenu: true });
          } else if (typeof window._renderEncounterPopup === 'function') {
            window._renderEncounterPopup(_rootDlg);
          }
        }
      });
    } else {
      reactionChoices.push({
        id: 'return_venue_root',
        label: '↩ "Gostaria de tratar de outro assunto."',
        isSubmenu: true,
        isReturn: true,
        cb: 'return_venue_root'
      });
    }
    reactionChoices.push({ id: 'continue', label: '↩ "Até logo."', cb: 'close' });

    var _opNarr = 'Você dirige a palavra a ' + _who + ': <i>"' + optionLabel.replace(/^"|"$/g,'') + '"</i>';
    var _opSplit = _splitMixedNarrationAndSpeech(_opNarr, resp);
    var _opScript = [];
    if (_opSplit.narration) _opScript.push({ type: 'narration', text: _opSplit.narration });
    if (_opSplit.speech) _opScript.push({ type: 'speech', speaker: npc.name, text: _opSplit.speech });

    _renderViaCanonical({
      npc: npc,
      script: _opScript,
      choices: reactionChoices
    }, { dialogues: dialogues, autoOpenChoices: false });
    window._applyRenownDelta(faction, renownDelta);
    _dispatchBackendAction(ch); /* task #62: bot DEV apply effect */
    if (typeof window.vToast === 'function' && renownDelta !== 0) {
      var facLabel = (window._SVC_CONFIG && window._SVC_CONFIG.factionLabel) || faction;
      /* sessão #88: 'Renown' → 'Renome' (PT-BR, alinha com linha ~158) */
      setTimeout(function(){ window.vToast((renownDelta>=0?'+':'')+renownDelta+' Renome · '+facLabel, renownDelta>=0?'gold':'warn'); }, 400);
    }
  };

  /**
   * Confirma purchase/serviço + aplica Renown delta + mostra mensagem do NPC.
   *
   * task #62 (2026-05-20): se ch.backend_cb declarado, chama vCity.act
   * pra aplicar effect real no Player server-side (bot DEV).
   *
   * task #84 (2026-05-20) — DIALOGUE COHESION FIX:
   * Antes: TODAS as choices `-confirm` mostravam a mesma mensagem genérica
   * (confirmMsgs.generic), causando incoerência (player escolhe "Sobre Lobos"
   * e vê "Anotado. Bom proveito" — texto de pedido de bebida).
   *
   * Agora: choice pode declarar `resultText` (speech específico) e/ou
   * `resultNarration` (narração específica) que sobrescrevem o genérico.
   * Quando ausentes, usa fallback genérico (back-compat).
   *
   * User reportou: "diálogos da cidade estão com resultado sem coesão".
   */
  window._showPurchaseConfirm = function(npc, optionLabel, renownDelta, ch, dialogue, dialogues) {
    var faction = (window._SVC_CONFIG && window._SVC_CONFIG.faction) || 'unknown';
    var confirmMsgs = (window._SVC_CONFIG && window._SVC_CONFIG.confirmMsgs) || {};
    /* sessão #88: literal "NPC" → nome real (placeholder exposto na narrativa) */
    var _who = (npc && npc.name) || 'O atendente';
    var defaultMsg = _who + ' registra a transação. <i>(gesto pragmático)</i> "Combinado. Boa jornada, viajante."';

    /* Choice-specific overrides — preferido (cohesão) */
    var specificNarration = (ch && ch.resultNarration) || confirmMsgs.narration || (_who + ' anota o valor com gesto preciso.');
    var specificMsg = (ch && ch.resultText) || confirmMsgs.generic || defaultMsg;

    /* Script multi-segment: aceita ch.resultScript (array de {type, text})
       pra cenas mais ricas (ex: rumor com múltiplas linhas). */
    var script;
    if (ch && Array.isArray(ch.resultScript) && ch.resultScript.length > 0) {
      script = ch.resultScript;
    } else {
      var _purSplit = _splitMixedNarrationAndSpeech(specificNarration, specificMsg);
      script = [];
      if (_purSplit.narration) script.push({ type: 'narration', text: _purSplit.narration });
      if (_purSplit.speech) script.push({ type: 'speech', speaker: npc.name, text: _purSplit.speech });
    }

    var _rootDlgP = (dialogues && dialogues.greeting) || dialogue || null;
    var purchaseChoices = [];
    if (_rootDlgP && _rootDlgP.choices && _rootDlgP.choices.length) {
      purchaseChoices.push({
        id: 'return_npc_root',
        label: '↩ "Gostaria de tratar de outro assunto."',
        isSubmenu: true,
        isReturn: true,
        cb: function() {
          if (window.vEncounter && typeof window.vEncounter.render === 'function') {
            window.vEncounter.render(_rootDlgP, { dialogues: dialogues, autoOpenChoices: true, isSubmenu: true });
          } else if (typeof window._renderEncounterPopup === 'function') {
            window._renderEncounterPopup(_rootDlgP);
          }
        }
      });
    } else {
      purchaseChoices.push({
        id: 'return_venue_root',
        label: '↩ "Gostaria de tratar de outro assunto."',
        isSubmenu: true,
        isReturn: true,
        cb: 'return_venue_root'
      });
    }
    purchaseChoices.push({ id: 'continue', label: '↩ "Até logo."', cb: 'close' });

    function _finishPurchaseRender(srvRes) {
      var scriptToShow = script;
      var effectiveDelta = renownDelta;
      if (srvRes && srvRes.ok === false) {
        effectiveDelta = 0;
        var errTxt = srvRes.message || _svcErrorText(srvRes.error);
        scriptToShow = [
          { type: 'narration', text: _who + ' interrompe o atendimento e examina a situação com cautela.' },
          { type: 'speech', speaker: npc.name, text: errTxt }
        ];
      } else if (srvRes && !srvRes.local && srvRes.ok) {
        var extraParts = [];
        if (srvRes.dice && typeof srvRes.dice.total === 'number') {
          extraParts.push('<b>Rolagem:</b> ' + (srvRes.dice.formula || '') + ' = <b>' + srvRes.dice.total + '</b>.');
        }
        if (typeof srvRes.hp_gained === 'number' && srvRes.hp_gained > 0) {
          extraParts.push('<b>+' + srvRes.hp_gained + ' PV</b> recuperados.');
        }
        if (typeof srvRes.fee === 'number' && srvRes.fee > 0) {
          extraParts.push('Taxa cobrada: <b>' + srvRes.fee + ' Valdoritas</b> (líquido: <b>' + srvRes.net + '</b>).');
        }
        if (extraParts.length > 0 && Array.isArray(scriptToShow)) {
          scriptToShow = scriptToShow.slice();
          scriptToShow.push({ type: 'narration', text: extraParts.join(' ') });
        }
      }
      _renderViaCanonical({
        npc: npc,
        script: scriptToShow,
        choices: purchaseChoices
      }, { dialogues: dialogues, autoOpenChoices: false });
      if (effectiveDelta) {
        window._applyRenownDelta(faction, effectiveDelta);
        if (typeof window.vToast === 'function') {
          var facLabel = (window._SVC_CONFIG && window._SVC_CONFIG.factionLabel) || faction;
          setTimeout(function(){ window.vToast((effectiveDelta>=0?'+':'')+effectiveDelta+' Renome · '+facLabel, effectiveDelta>=0?'gold':'warn'); }, 400);
        }
      }
    }

    var srv = window.vCityServer;
    var hasRemoteOp = !!(srv && typeof srv.isRemote === 'function' && srv.isRemote() && ch && (ch.backend_cb || ch.backend_intent));
    if (hasRemoteOp) {
      _dispatchBackendAction(ch).then(_finishPurchaseRender);
    } else {
      _dispatchBackendAction(ch);
      _finishPurchaseRender({ ok: true, local: true });
    }
  };

  /**
   * Choice handler dispatcher canonical — chamado dentro de _renderEncounterPopup.
   * Reconhece cb patterns:
   *   - 'close'                                → fecha overlay
   *   - 'dice:<ability>:<dc>:<mod>'            → _diceCheckSvc
   *   - 'opinion-*'                            → _showOpinionReaction
   *   - '*-confirm'                            → _showPurchaseConfirm
   *   - 'cascade:<targetNpc>:<dialogueId>'     → desbloqueia diálogo em outro NPC
   *   - 'memory:<key>:<value>'                 → grava memória do NPC atual
   *   - 'visit:<topic>'                        → registra tópico de visita
   *   - <id de outro dialogue em dialogues{}>  → chain (re-renderiza)
   *
   * Cascade/memory/visit suportam continuação via ch.continueDialogue (id) —
   * útil pra "depois do cascade, Aldwin diz: <fala canonical>" sem fechar overlay.
   *
   * @returns {boolean} true se interceptou; caller pode return.
   */
  window._dispatchSvcChoice = function(ch, dialogue, dialogues) {
    var cb = (ch && ch.cb) || '';
    var ov = document.getElementById('encounter-overlay');
    /* A3.2 (#90): shape CANÔNICO de skill check em choice — check:{skill|stat,
       dc, faction?}. Substitui o encoding legado cb:'dice:<skill>:<dc>:<mod>'
       (parser mantido abaixo só por back-compat). Normalização via DndRules. */
    if (ch && ch.check && typeof ch.check === 'object' && ch.check.dc != null) {
      var nck = (window.DndRules && DndRules.normalizeCheck)
        ? DndRules.normalizeCheck(ch.check)
        : { skill: ch.check.skill || null, stat: ch.check.stat || null, dc: ch.check.dc, mod: null };
      window._diceCheckSvc({
        ability: nck.skill || nck.stat || 'dexterity',
        dc: nck.dc,
        mod: 0,  // servidor é a autoridade do mod; LOCAL computa dos stats reais
        npc: dialogue.npc,
        label: ch.label,
        faction: ch.check.faction || (window._SVC_CONFIG && window._SVC_CONFIG.faction),
        ch: ch,
        dialogue: dialogue,
        dialogues: dialogues
      });
      return true;
    }
    if (ch && typeof ch.cb === 'function') {
      try { ch.cb(ch, dialogue); } catch (_eCb) { console.warn('[SVC] ch.cb threw', _eCb); }
      return true;
    }
    /* B2.3 (#90): pergunta de LORE de aliado com resposta — renderiza a fala do
       aliado ANTES de fechar (antes, escolher pray/ask/tactics/... só dava um
       toast de Renome e fechava, sem o aliado responder). O Renome já foi
       aplicado por _postAllyEffect (em _handleChoiceInternal) antes daqui. */
    if (ch && ch._replyScript && ch._replyScript.length
        && window.vEncounter && typeof window.vEncounter.render === 'function') {
      var replyChoices = [];
      var aSrc = ch.ally_source;
      var mIdx = (aSrc && aSrc.memberIdx != null) ? aSrc.memberIdx : null;
      if (mIdx == null && Array.isArray(window.GROUP_MEMBERS)) {
        var aNameTarget = (aSrc && aSrc.name) || (dialogue && dialogue.npc && dialogue.npc.name) || '';
        var aClsTarget = (aSrc && aSrc.cls ? aSrc.cls : '').toLowerCase();
        for (var mi = 0; mi < window.GROUP_MEMBERS.length; mi++) {
          var gm = window.GROUP_MEMBERS[mi];
          if (!gm) continue;
          var gmName = (gm.name || '').split(/\s+/)[0];
          var gmCls = (gm.cls || '').toLowerCase();
          if ((aNameTarget && gmName === aNameTarget) || (aClsTarget && gmCls === aClsTarget)) {
            mIdx = mi;
            break;
          }
        }
      }
      if (mIdx != null && typeof window._showAllyDialogue === 'function') {
        replyChoices.push({
          id: 'back_to_ally_main',
          label: '↩ "Gostaria de falar de outro assunto."',
          isSubmenu: true,
          isReturn: true,
          cb: function() { window._showAllyDialogue(mIdx, { autoOpenChoices: true, isSubmenu: true }); }
        });
        replyChoices.push({ id: '_ally_reply_done', label: '↩ "Até mais tarde."', cb: 'close' });
      } else {
        replyChoices.push({ id: '_ally_reply_done', label: '↩ Continuar', cb: 'close' });
      }
      window.vEncounter.render({
        npc: dialogue.npc,
        script: ch._replyScript,
        choices: replyChoices
      }, {
        closeable: true,
        autoOpenChoices: false,
        onChoice: function(rc) {
          if (typeof rc.cb === 'function') { rc.cb(); return; }
          try { window.vEncounter.close(); } catch(_) {}
        }
      });
      return true;
    }
    if (cb === 'close') {
      // Sessão #23 v8 (2026-05-22): user reportou "Talvez depois" não fechava.
      // Sessão #28 (2026-05-24): user reportou tela escurecida + nada acontece
      // ao escolher choice em ally chat. Causa raiz: codigo legacy abaixo
      // limpava classList/innerHTML/display MAS nunca chamava <dialog>.close(),
      // entao o dialog nativo permanecia aberto com ::backdrop visivel +
      // conteudo zerado = tela preta. Fix: usar vEncounter.close() canonical.
      // Sessão #55 (2026-05-28): FIX Bug P0 Lyana quest delivery loop.
      // dialogue.onClose hook não era honored — o caller pre-registrava o
      // callback (ex: LYANA_SUB[id].onClose = function(){ _deliverQuest(...) })
      // mas o _dispatchSvcChoice fechava sem invocar, deixando a quest na
      // QUESTS_ACTIVE pra sempre + reward nunca aplicada. Fix: invoca
      // dialogue.onClose ANTES do close pra rewards/state mutations rodarem.
      try {
        if (dialogue && typeof dialogue.onClose === 'function') {
          dialogue.onClose();
        }
      } catch (_eOnClose) {
        console.warn('[SVC] dialogue.onClose threw', _eOnClose);
      }
      if (window.vEncounter && typeof window.vEncounter.close === 'function') {
        window.vEncounter.close();
      } else if (ov) {
        // Fallback legacy (caso vEncounter nao carregue): close + limpa
        if (typeof ov.close === 'function' && ov.open) {
          try { ov.close(); } catch(e){}
        }
        ov.classList.remove('active');
        ov.innerHTML = '';
      }
      // Limpa também qualquer sub-overlay flutuante (choices)
      try {
        var sub = document.querySelector('.enc-choices-overlay, .enc-choices, #enc-choices-overlay');
        if (sub) {
          if (typeof sub.close === 'function' && sub.open) { try { sub.close(); } catch(e){} }
          sub.classList.remove('active', 'open', 'opening', 'closing');
        }
      } catch(_e){}
      return true;
    }
    if (cb.indexOf('dice:') === 0) {
      var parts = cb.split(':');
      // Sessão #23 v8 (2026-05-22): user reportou que após Continuar do dice,
      // nada acontece. Fix: passar ch + dialogues pra _diceCheckSvc poder
      // chain pra continueDialogue OU resultText narrativo (PADRAO_ALDRIC).
      window._diceCheckSvc({
        ability: parts[1],
        dc: parseInt(parts[2], 10),
        mod: parseInt(String(parts[3] || '0').replace('+',''), 10) || 0,
        npc: dialogue.npc,
        label: ch.label,
        faction: (window._SVC_CONFIG && window._SVC_CONFIG.faction),
        // Continuação do diálogo:
        ch: ch,
        dialogue: dialogue,
        dialogues: dialogues
      });
      return true;
    }
    if (cb.indexOf('opinion-') === 0) {
      window._showOpinionReaction(dialogue.npc, ch.label, ch.renownDelta || 0, ch, dialogue, dialogues);
      return true;
    }
    if (cb.indexOf('-confirm') > 0) {
      window._showPurchaseConfirm(dialogue.npc, ch.label, ch.renownDelta || 0, ch, dialogue, dialogues);
      return true;
    }
    // === FASE B (sessão #11, 2026-05-19) — NPC Living System cascade ===========
    // cb prefix 'cascade:' / 'memory:' / 'visit:' delegate to _npcDispatchCascadeChoice.
    // After dispatching, optionally chain to ch.continueDialogue (id em dialogues{})
    // pra continuação da conversa; senão fecha overlay.
    if (cb === 'return_venue_root' || ch.id === 'return_venue_root') {
      var faction = (window._SVC_CONFIG && window._SVC_CONFIG.faction) || '';
      var isRem = !!(window.vCityServer && window.vCityServer.isRemote && window.vCityServer.isRemote())
                  || (typeof window._isRemote === 'function' && window._isRemote());
      if (isRem && typeof window._openCityDialogue === 'function') {
        var rootMap = { temple: 'aldric', bank: 'aldwin', tavern: 'grom', inn: 'martha', market: 'thorne', guild: 'tavira', arena: 'vorhan', runes: 'eirik', workshop: 'garrick' };
        var vName = faction === 'runes' ? 'rune' : faction;
        var rNode = rootMap[faction] || 'aldric';
        window._openCityDialogue(vName, rNode, null, { autoOpenChoices: true });
        return true;
      }
      if (faction === 'temple' && typeof BREVON_DIALOGUE === 'object' && window.vEncounter) {
        window.vEncounter.render(BREVON_DIALOGUE, { dialogues: dialogues || window.SERVICE_DIALOGUES_TEMPLE, autoOpenChoices: true });
        return true;
      }
      if (faction === 'bank' && typeof ALDWIN_DIALOGUE === 'object' && window.vEncounter) {
        window.vEncounter.render(ALDWIN_DIALOGUE, { dialogues: dialogues || window.SERVICE_DIALOGUES_BANK, autoOpenChoices: true });
        return true;
      }
      if (dialogue && window.vEncounter && typeof window.vEncounter.render === 'function') {
        window.vEncounter.render(dialogue, { dialogues: dialogues, autoOpenChoices: true });
        return true;
      }
    }
    if (cb.indexOf('cascade:') === 0 || cb.indexOf('memory:') === 0 || cb.indexOf('visit:') === 0) {
      if (typeof window._npcDispatchCascadeChoice === 'function') {
        window._npcDispatchCascadeChoice(cb, dialogue);
      }
      if (ch.continueDialogue && dialogues && dialogues[ch.continueDialogue]) {
        // task #68 fix: prefer canonical engine
        if (window.vEncounter && typeof window.vEncounter.render === 'function') {
          window.vEncounter.render(dialogues[ch.continueDialogue], { dialogues: dialogues, autoOpenChoices: false });
        } else if (typeof window._renderEncounterPopup === 'function') {
          window._renderEncounterPopup(dialogues[ch.continueDialogue]);
        }
      } else if (window.vEncounter && typeof window.vEncounter.render === 'function' && dialogue) {
        var npcObj = dialogue.npc || { name: 'NPC' };
        var rawAckNarr = (window._SVC_CONFIG && window._SVC_CONFIG.confirmMsgs && window._SVC_CONFIG.confirmMsgs.narration)
          || (npcObj.name + ' assente com discrição, registrando suas palavras.');
        var rawAckSpeech = (window._SVC_CONFIG && window._SVC_CONFIG.confirmMsgs && window._SVC_CONFIG.confirmMsgs.generic)
          || 'Entendido. Trataremos disso com a devida atenção.';
        var ackSplit = _splitMixedNarrationAndSpeech(rawAckNarr, rawAckSpeech);
        window.vEncounter.render({
          npc: npcObj,
          script: [
            { type: 'narration', text: ackSplit.narration },
            { type: 'speech', speaker: npcObj.name || 'NPC', text: ackSplit.speech.replace(/^"|"$/g, '') }
          ],
          choices: [
            { id: 'return_venue_root', label: '↩ "Mudar de assunto."', cb: 'return_venue_root' },
            { id: 'leave', label: 'Encerrar conversa', cb: 'close' }
          ]
        }, { dialogues: dialogues, autoOpenChoices: false });
      } else {
        if (window.vEncounter && typeof window.vEncounter.close === 'function') {
          window.vEncounter.close();
        } else if (ov) {
          ov.classList.remove('active');
        }
      }
      return true;
    }
    // task #68 (2026-05-20) CRITICAL FIX — user reportou: click em choice do
    // greeting (ex: Grom "Uma cerveja, por favor") NÃO FUNCIONAVA. Root cause:
    // _renderEncounterPopup é LEGACY cidade-only, espera enc.npc como string
    // key em RECURRING_NPCS. Mas SERVICE_DIALOGUES_X têm enc.npc como OBJETO
    // ({name, desc, portrait}). Lookup falha → early return → nada acontece.
    // Fix: prefer vEncounter.render (canonical, aceita npc como objeto direto).
    var nextDlgKey = (dialogues && dialogues[ch.id]) ? ch.id : (cb && dialogues && dialogues[cb]) ? cb : null;
    if (nextDlgKey) {
      if (window.vEncounter && typeof window.vEncounter.render === 'function') {
        // Abre fala/narracao do no antes do modal de escolhas
        window.vEncounter.render(dialogues[nextDlgKey], { dialogues: dialogues, autoOpenChoices: false });
      } else if (typeof window._renderEncounterPopup === 'function') {
        window._renderEncounterPopup(dialogues[nextDlgKey]); // legacy fallback
      }
      return true;
    }
    return false;
  };

  /* ========================================================================
   * Sessao #29 (2026-05-24): _postAllyEffect — POST /api/ally/apply-effect
   * Chamado por dois caminhos:
   *  1. encounter-popup.js _handleChoiceInternal (non-dice choices, cb='close')
   *  2. _diceCheckSvc showResult (dice choices, apos resolver d20)
   *
   * Auth via window.__CITY_AUTH (token/api/uid) setado por cidade.html quando
   * em REMOTE mode. Em LOCAL mode (file://) ou se auth ausente, no-op silencioso.
   *
   * Backend aplica renown/effect/item/gold via overworld_effects + give_item +
   * modify_reputation. Frontend mostra toast de confirmacao.
   * ====================================================================== */
  /* Fallback toast quando backend nao responde — mostra renown hint local.
     Usado quando auth ausente (LOCAL mode) OU quando backend retorna erro.
     So fire pra NON-DICE choices (dice ja tem proprio toast em showResult).
     Sessao #29 v2 (2026-05-24). */
  function _allyFallbackToast(ally_source, dice_result) {
    if (dice_result) return;  // dice path tem toast proprio
    if (typeof window.vToast !== 'function') return;
    var hint = ally_source && ally_source.renown_hint;
    if (typeof hint !== 'number' || hint === 0) {
      // Sem renown hint ou 0 — toast generico de confirmacao
      window.vToast('Conversa encerrada', 'info');
      return;
    }
    var sign = hint > 0 ? '+' : '';
    window.vToast(sign + hint + ' Renome · ' + (ally_source.name || 'Aliado'),
                   hint >= 0 ? 'gold' : 'warn');
  }

  window._postAllyEffect = function(ally_source, dice_result) {
    var auth = window.__CITY_AUTH;
    if (!auth || !auth.token || !auth.api || !auth.uid) {
      console.warn('[ALLY] _postAllyEffect: no auth context — using fallback toast');
      _allyFallbackToast(ally_source, dice_result);
      return Promise.resolve(null);
    }
    if (!ally_source || !ally_source.cls || !ally_source.choice_id) {
      console.warn('[ALLY] _postAllyEffect: invalid ally_source', ally_source);
      return Promise.resolve(null);
    }
    var body = {
      user_id: auth.uid,
      ally_class: ally_source.cls,
      choice_id: ally_source.choice_id,
      ally_name: ally_source.name || '',
      dice_result: dice_result || null,
    };
    var url = auth.api + '/api/ally/apply-effect';
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var tid = ctrl ? setTimeout(function(){ ctrl.abort(); }, 8000) : null;
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + auth.token,
      },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined,
    }).then(function(resp) {
      if (tid) clearTimeout(tid);
      if (!resp.ok) {
        console.warn('[ALLY] apply-effect HTTP ' + resp.status + ' — fallback toast');
        _allyFallbackToast(ally_source, dice_result);
        return null;
      }
      return resp.json();
    }).then(function(data) {
      if (!data || !data.ok) return data;
      var applied = data.applied || {};
      // Toast composto com TODAS as aplicacoes em uma linha
      if (typeof window.vToast === 'function') {
        var parts = [];
        if (applied.item_given) {
          var itemGlyph = applied.item_given.glyph || '◆';
          var qty = applied.item_given.qty || 1;
          parts.push(itemGlyph + ' ' + applied.item_given.name + (qty > 1 ? ' x' + qty : ''));
        }
        if (applied.gold_delta) {
          parts.push((applied.gold_delta > 0 ? '+' : '') + applied.gold_delta + ' Valdoritas');
        }
        if (applied.effect && applied.effect.name) {
          parts.push('◆ ' + applied.effect.name);
        }
        if (parts.length) {
          var positive = (applied.gold_delta || 0) >= 0 && (applied.renown_delta || 0) >= 0;
          window.vToast(parts.join(' · '), positive ? 'gold' : 'warn');
        }
      }
      return data;
    }).catch(function(err) {
      if (tid) clearTimeout(tid);
      console.warn('[ALLY] apply-effect error — fallback toast', err && err.message || err);
      _allyFallbackToast(ally_source, dice_result);
      return null;
    });
  };

  console.log('[svc-interactions] PADRAO loaded — _diceCheckSvc, _showOpinionReaction, _showPurchaseConfirm, _dispatchSvcChoice (+ FASE B cascade/memory/visit), _postAllyEffect (Sessao #29)');
})();
