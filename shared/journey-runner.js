/* ============================================================================
 * journey-runner.js — PADRAO_VIAGEM: o ÚNICO sistema de viagem (cidade↔exploração)
 * ============================================================================
 * Sessão #90 (2026-06-15, user): "dois sistemas de viagem não fazem o menor
 * sentido". Antes a IDA (cidade→local) usava o v13 inline em cidade.html
 * (vEncounter) e a VOLTA (exploração→cidade) usava o #journey-overlay LEGADO em
 * exploracao.html — mesmos DADOS, renderizadores DIFERENTES. Este módulo extrai
 * a orquestração+render para UM lugar compartilhado, usado pelas DUAS direções.
 *
 * SINGLE-SOURCE máximo: usa o canônico já compartilhado —
 *   - window.JourneyData  : dados (HAZARDS/SAFE/DEPARTURES) + lógica (pickFresh*,
 *                            resolveJourneyCheck = DndRules ODDS IGUAIS,
 *                            successPctForChoice, pickNarrative, RISK_CHANCE).
 *   - window.vEncounter   : render PADRAO_ALDRIC (shared/encounter-popup.js).
 *   - window.Dice3D/THREE : dado 3D canônico.
 *   - window.DndRules     : statLabel (PT-BR).
 * Nada de matemática de check inline aqui (a cidade duplicava _statBaseForClass/
 * _classHasSkillProficiency — REMOVIDO; agora delega a JourneyData/DndRules).
 *
 * API (window.JourneyRunner):
 *   start(opts) — inicia a viagem. opts:
 *     biome        : bioma do TERRENO (p/ hazards). Ida: bioma do destino.
 *                    Volta: bioma atual de onde o jogador parte.
 *     displayName  : nome do DESTINO ("Campos Verdes" / "Valdoria").
 *     player       : () => objeto vivo do jogador (HP/stats/cls/level).
 *     onArrive     : (biome, displayName) => fim da viagem. O caller decide o
 *                    destino real (ida: playTravelAnimation+redirect p/ exploração;
 *                    volta: ExploracaoAPI.finish()+redirect p/ cidade).
 *     onCancel     : () => cancelou na confirmação (volta ao mapa).
 *     onDefeat     : () => o CALLER decide a morte (exploração: triggerDefeat —
 *                    derrota real + servidor). SEM ele = cidade-mock revive a 1/4 HP.
 *     confirm      : false desliga o popup de confirmação (default: mostra).
 *     totalSteps   : nº de etapas (default 3-5 aleatório).
 *     log          : (msg) => log. audioBiome: true toca trilha do bioma.
 *     refreshHud   : () => atualiza HUD após dano. toast: (msg,type) => aviso.
 *   isActive() — true se há viagem em andamento.
 *
 * MAPA_IA: start · _confirm · _departure · _step · _renderStep · _safe ·
 *   _renderContinue(continuar/chegar) · _resolve · _dice(popup d20) ·
 *   _outcome(narrativa+dano+morte) · _arrive · _close
 * ============================================================================ */
(function (global) {
  'use strict';

  var _j = null;  // estado da viagem ativa

  function _player() { try { return (_j && _j.opts.player && _j.opts.player()) || {}; } catch (e) { return {}; } }
  function _log(m) { try { if (_j && typeof _j.opts.log === 'function') _j.opts.log(m); } catch (e) {} }
  var JD = function () { return global.JourneyData || {}; };

  function start(opts) {
    if (_j) { _log('journey already active — ignorando start'); return; }
    opts = opts || {};
    var biome = opts.biome || 'plains';
    var total = opts.totalSteps || (3 + Math.floor(Math.random() * 3));  // 3-5 trechos
    var distTotal = total * 3;
    var prevTrack = (global.ValdoriaAudio && typeof ValdoriaAudio.getCurrentTrack === 'function')
      ? ValdoriaAudio.getCurrentTrack() : null;
    var pace = 'normal';
    try {
      pace = (opts && opts.pace) || (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('valdoria_travel_pace')) || 'normal';
    } catch (_) {}
    if (pace === 'fast' && total > 2) {
      total = Math.max(2, total - 1);
      distTotal = total * 3;
    }
    _j = { opts: opts, biome: biome, displayName: opts.displayName || 'destino',
           total: total, step: 0, distTotal: distTotal, distRemaining: distTotal,
           pace: pace, stealthAdvantageOnFirst: (pace === 'stealth'),
           usedHaz: [], usedSafe: [], prevTrack: prevTrack, weather: null };
    if (opts.confirm === false) {
      _showMarcoTutorial(function () { _departure(); });
    } else {
      _confirm();
    }
  }

  // Escopo por personagem para o tutorial de Marcos (evita suprimir para 2º personagem no mesmo dispositivo)
  function _marcoTutorialStorageKey() {
    var cid = '';
    try {
      var sp = new URLSearchParams(location.search || '');
      cid = sp.get('char') || sp.get('char_id') || '';
    } catch (_) {}
    if (!cid) {
      var p = _player();
      cid = (p && (p.char_id || p.id || p.name)) ? String(p.char_id || p.id || p.name) : '';
    }
    return cid ? ('valdoria_seen_marcos_lore_v2_' + cid.replace(/[^a-zA-Z0-9_-]/g, '_')) : 'valdoria_seen_marcos_lore_v2';
  }

  function _hasSeenMarcoTutorial() {
    try {
      if (localStorage.getItem(_marcoTutorialStorageKey()) === '1') return true;
    } catch (_) {}
    var p = _player();
    return !!(p && (p.seen_marcos_lore_v2 || p.seen_marcos_lore));
  }

  function _markSeenMarcoTutorial() {
    try {
      localStorage.setItem(_marcoTutorialStorageKey(), '1');
      localStorage.setItem('valdoria_seen_marcos_lore', '1');
    } catch (_) {}
    var p = _player();
    if (p) {
      p.seen_marcos_lore_v2 = true;
      p.seen_marcos_lore = true;
    }
  }

  // Diálogo imersivo de partida na 1ª vez: Capitão Aldric explica a história e a medida dos Marcos (Ordem do Usuário 2026-10)
  function _showMarcoTutorial(proceedCb) {
    if (_hasSeenMarcoTutorial()) {
      if (typeof proceedCb === 'function') proceedCb();
      return;
    }

    var scriptLines = [
      {
        type: 'narration',
        text: 'Você se aproxima das pesadas grades de ferro dos Portões de Valdoria com os mantimentos conferidos e as correias da mochila ajustadas. O Capitão Aldric desce da mureta com a mão pousada no cinto, observando sua preparação com olhar experiente.'
      },
      {
        type: 'speech',
        text: 'Primeira vez que vai cruzar as muralhas para se embrenhar nos ermos, aventureiro? Deixe-me dar uma palavra antes de você colocar as botas na lama lá fora.'
      },
      {
        type: 'speech',
        text: 'Como você é novo por aqui, convém entender como as pessoas desta região medem as distâncias. Sei que em outras terras o povo conta em léguas, milhas exatas ou passos... mas aqui em Valdoria a gente só fala em <b>marcos</b>.'
      },
      {
        type: 'speech',
        text: 'Essa medida tem história. Quando os primeiros fundadores desbravaram este vale selvagem, eles cravavam monólitos pesados de basalto negro nas margens das trilhas. Cada marco representa um bom trecho de <b>marcha firme e decidida</b> a pé em terreno estável.'
      },
      {
        type: 'speech',
        text: 'Só não caia na tolice de achar que é uma conta exata. Com o passar dos anos, feras derrubaram pedras, enxurradas soterraram picadas e o mato engoliu muitos marcos antigos. Por isso, quando dizemos que um destino fica a uns <b>6 marcos</b>, isso é sempre uma <b>estimativa de marcha</b>, nunca uma certeza de agrimensor.'
      },
      {
        type: 'speech',
        text: 'Se você pegar tempestade ou lamaçal, desvios forçados podem somar marcos à sua jornada. Mas se tiver olhos atentos ou ouvir conselhos de batedores veteranos, pode achar atalhos e economizar sola de bota. Entendeu o espírito da coisa? Mantenha a cabeça fria lá fora.'
      }
    ];

    _vRender({
      npc: {
        name: 'Capitão Aldric',
        desc: 'Vigia dos Portões de Valdoria',
        portrait: (typeof location !== 'undefined' && location.protocol === 'file:')
          ? (String(location.href || '').indexOf('/simuladores/') >= 0 ? '../valdoria-webapp/shared/img/npcs/guarda-aldric.webp' : '../shared/img/npcs/guarda-aldric.webp')
          : '/shared/img/npcs/guarda-aldric.webp'
      },
      script: scriptLines,
      choices: [{ id: 'marco_lore_ack', label: 'Compreendido, planejar marcha ▸' }],
      inline: true,
      noProgress: true,
      onChoice: function () {
        _markSeenMarcoTutorial();
        if (typeof proceedCb === 'function') proceedCb();
      }
    });
  }

  // ==========================================================================
  // OS MARCOS DE VALDORIA — Termo Interativo & Janela Explicativa
  // Ordem do Usuário 2026-10: medida de distância clicável em popup informativo
  // ==========================================================================
  function wrapMarcosLoreLinks(html) {
    if (!html || typeof html !== 'string') return html;
    if (html.indexOf('marcos-lore-link') >= 0) return html;
    return html.replace(/(<[^>]+>)|(~?\b\d+\s+marcos?\b)/gi, function (match, tag, textMatch) {
      if (tag) return tag;
      return '<span class="marcos-lore-link" role="button" tabindex="0" title="Toque para entender a medida em Marcos">' + textMatch + '</span>';
    });
  }
  global.wrapMarcosLoreLinks = wrapMarcosLoreLinks;

  function showMarcosLorePopup(event) {
    if (event) {
      if (typeof event.stopPropagation === 'function') event.stopPropagation();
      if (typeof event.preventDefault === 'function') event.preventDefault();
    }
    var dlg = document.getElementById('marcos-lore-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'marcos-lore-dialog';
      dlg.className = 'marcos-lore-dialog';
      document.body.appendChild(dlg);

      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) {
          try { dlg.close(); } catch (_) { dlg.removeAttribute('open'); }
        }
      });
      dlg.addEventListener('cancel', function (e) {
        e.preventDefault();
        try { dlg.close(); } catch (_) { dlg.removeAttribute('open'); }
      });
    }

    dlg.innerHTML =
      '<div class="marcos-lore-card" role="document">' +
        '<button class="enc-cd-close" type="button" aria-label="Fechar" id="marcos-lore-x-btn">✕</button>' +
        '<div class="enc-cd-title" style="font-size:16px; color:#ffd685;">OS MARCOS DE VALDORIA</div>' +
        '<div class="enc-cd-subtitle" style="font-size:13px; color:#c8b89a;">Medida Tradicional de Distância das Estradas</div>' +
        '<div class="enc-cd-divider"></div>' +
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title" style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); color:#ffd685;">O Que é um Marco?</div>' +
          '<div class="enc-cd-box" style="font-size:13.5px; line-height:1.58; color:#e0d4bc;">' +
            'Em Valdoria e nas terras ermas, as distâncias entre povoados, ruínas e refúgios são medidas em <b>Marcos de Marcha</b>. ' +
            'Cada marco corresponde à distância média coberta em aproximadamente <b>uma marcha contínua e resoluta</b> a pé em terreno padrão.' +
          '</div>' +
        '</div>' +
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title" style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); color:#ffd685;">Origem Histórica</div>' +
          '<div class="enc-cd-flavor" style="font-size:13.5px; line-height:1.58; color:#c4b69c;">' +
            'A tradição remonta aos pioneiros da fundação, que erguiam monólitos talhados de basalto escuro ao longo das trilhas para balizar o avanço das caravanas. ' +
            'Em terras distantes há quem use réguas de agrimensor, mas o relevo imprevisível de Valdoria consagrou o marco como a medida viva dos aventureiros.' +
          '</div>' +
        '</div>' +
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title" style="font-size:max(12.5px, calc(12.5px * var(--v-font-scale, 1))); color:#ffd685;">Por Que é uma Estimativa?</div>' +
          '<div class="enc-cd-flavor" style="font-size:13.5px; line-height:1.58; color:#c4b69c; display:flex; flex-direction:column; gap:6px;">' +
            '<div><b>• Monólitos Esquecidos:</b> Com o passar dos anos, muitos marcos tombaram, foram soterrados por enxurradas ou partidos por feras. Toda distância informada é uma <i>estimativa calculada pela comitiva</i>.</div>' +
            '<div><b>• Desvios e Relevo:</b> Pântanos intransponíveis, pontes quebradas ou ameaças forçam contornos, adicionando marcos à viagem (<b>+1d4 a +1d6 marcos</b>).</div>' +
            '<div><b>• Atalhos e Perícia:</b> Conselhos do Cartógrafo Corvus, batedores veteranos ou testes de Sobrevivência e Percepção revelam picadas ocultas, encurtando o percurso (<b>-1d4 a -1d6 marcos</b>).</div>' +
          '</div>' +
        '</div>' +
        '<div class="enc-cd-actions" style="margin-top:14px; display:flex; justify-content:center;">' +
          '<button type="button" class="enc-cd-btn-confirm" id="marcos-lore-ack-btn" style="min-width:140px; padding:9px 16px; font-size:13px; cursor:pointer;">Entendido</button>' +
        '</div>' +
      '</div>';

    var closeBtn = dlg.querySelector('#marcos-lore-x-btn');
    var ackBtn = dlg.querySelector('#marcos-lore-ack-btn');
    function _close() {
      try { dlg.close(); } catch (_) { dlg.removeAttribute('open'); }
    }
    if (closeBtn) closeBtn.onclick = _close;
    if (ackBtn) ackBtn.onclick = _close;

    if (typeof dlg.showModal === 'function') {
      try {
        if (!dlg.open) dlg.showModal();
      } catch (_) {
        dlg.setAttribute('open', '');
      }
    } else {
      dlg.setAttribute('open', '');
    }
  }
  global.showMarcosLorePopup = showMarcosLorePopup;

  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('.marcos-lore-link');
      if (t) {
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        if (typeof e.preventDefault === 'function') e.preventDefault();
        showMarcosLorePopup(e);
      }
    }, true);
  }

  // Render de uma "página" no encounter canônico (vEncounter, PADRAO_ALDRIC).
  function _vRender(cfg) {
    if (!(global.vEncounter && typeof global.vEncounter.render === 'function')) {
      _log('WARN: vEncounter ausente — pulando passo');
      if (typeof cfg.onChoice === 'function') cfg.onChoice((cfg.choices && cfg.choices[0]) || {});
      return;
    }
    var prog = null;
    if (!cfg.noProgress && _j && _j.total > 0 && _j.step >= 1) {
      prog = {
        current: _j.step,
        total: _j.total,
        distTotal: _j.distTotal || (_j.total * 3),
        distRemaining: (_j.distRemaining != null) ? _j.distRemaining : Math.max(0, (_j.total - _j.step) * 3),
        distEstimated: (_j.distRemaining != null) ? _j.distRemaining : Math.max(0, (_j.total - _j.step) * 3),
        isDistance: true,
        hideStages: true,
        biome: _j.biome,
        destination: _j.displayName
      };
    }
    if (cfg && cfg.script && Array.isArray(cfg.script)) {
      cfg.script.forEach(function (l) {
        if (l && l.text) l.text = wrapMarcosLoreLinks(l.text);
      });
    }
    if (cfg && cfg.choices && Array.isArray(cfg.choices)) {
      cfg.choices.forEach(function (ch) {
        if (ch && ch.desc) ch.desc = wrapMarcosLoreLinks(ch.desc);
      });
    }
    global.vEncounter.render(
      {
        npc: cfg.npc || null,
        script: cfg.script || [],
        choices: cfg.choices || [],
        choicesTitle: cfg.choicesTitle || null,
        choicesSubtitle: cfg.choicesSubtitle || null,
        choicesBtnLabel: cfg.choicesBtnLabel || null,
        compact: cfg.compact || false
      },
      {
        player: _player(), showGold: false, fullHeight: true, progress: prog,
        showHp: false, /* #91 (user): remove barra permanente; ficha resumida exibida somente quando houver impacto */
        inlineChoices: cfg.inline === true,
        compact: cfg.compact || false,
        autoOpenChoices: Boolean(cfg && cfg.autoOpenChoices === true),
        onChoice: function (ch) { if (typeof cfg.onChoice === 'function') cfg.onChoice(ch); }
      }
    );
  }

  // Confirmação antes de viajar (user sessão #90: "não tem popup de confirmação").
  function _confirm() {
    var j = _j; if (!j) return;
    _showMarcoTutorial(function () {
      var p = _player();
      var content = (JD().getConfirmationContent) ? JD().getConfirmationContent(p, j) : null;
      var script = (content && content.script) || [
        { type: 'narration', text: 'Preparar viagem para <b>' + j.displayName + '</b>? A jornada terá ' + j.total + ' etapas — perigos podem surgir no caminho.' }
      ];
      var choices = (content && content.choices) || [
        { id: 'jrn_go', label: 'Confirmar viagem' },
        { id: 'jrn_cancel', label: 'Cancelar' }
      ];
      _vRender({
        script: script,
        choices: choices,
        choicesTitle: (content && content.choicesTitle) || 'Preparação de Viagem',
        choicesSubtitle: (content && content.choicesSubtitle) || (j.displayName ? ('Rumo a ' + j.displayName) : ''),
        choicesBtnLabel: 'Postura',
        compact: true,
        inline: false,
        noProgress: true,
        onChoice: function (ch) {
          if (ch && ch.id === 'jrn_cancel') {
            _cancel();
          } else if (ch && ch.id === 'jrn_buy_provisions_tibor') {
            var _encOv = document.getElementById('encounter-overlay');
            if (_encOv) _encOv.style.display = 'none';
            var _resumedTibor = false;
            var resumeJourney = function () {
              if (_resumedTibor) return;
              _resumedTibor = true;
              if (_encOv) _encOv.style.display = '';
              if (_j && typeof _confirm === 'function') _confirm();
            };
            try {
              if (typeof global._cartOpenTiborShop === 'function') {
                global._cartOpenTiborShop({ onDone: resumeJourney });
              } else if (typeof _cartOpenTiborShop === 'function') {
                _cartOpenTiborShop({ onDone: resumeJourney });
              } else {
                resumeJourney();
              }
            } catch (_eTibor) {
              _log('tibor shop error: ' + _eTibor.message);
              resumeJourney();
            }
          } else if (ch && ch.isPrep) {
            _prepStance(ch);
          } else {
            _departure();
          }
        }
      });
    });
  }

  // Postura de viagem especializada escolhida na confirmação (D&D 5e)
  function _prepStance(prepChoice) {
    var j = _j; if (!j) return;
    j.prep = {
      id: prepChoice.id,
      label: prepChoice.label,
      stat: prepChoice.stat,
      advantageOnFirst: true
    };
    var descText = prepChoice.prepText || 'Você assume uma postura de alerta cuidadoso para a jornada.';
    _vRender({
      script: [
        { type: 'narration', text: descText },
        { type: 'narration', text: '<i>Postura ativada:</i> <b>' + prepChoice.label + '</b> — concederá <b>Vantagem</b> contra perigos durante o trajeto.' }
      ],
      choices: [{ id: 'jrn_go_prep', label: 'Iniciar viagem (A caminho)', speech: '"Estamos prontos. É hora de pegar a estrada."', tag: 'PARTIR' }],
      inline: true,
      noProgress: true,
      onChoice: function () { _departure(); }
    });
  }

  function _cancel() {
    var cb = _j && _j.opts.onCancel;
    var prev = _j && _j.prevTrack;
    _close();
    if (prev && global.ValdoriaAudio && typeof ValdoriaAudio.play === 'function') {
      try {
        if (typeof ValdoriaAudio.getCurrentTrack === 'function' && ValdoriaAudio.getCurrentTrack() !== prev) {
          ValdoriaAudio.play(prev);
        }
      } catch (e) { _log('restore music on cancel failed: ' + e.message); }
    }
    if (typeof cb === 'function') { try { cb(); } catch (e) {} }
  }

  // Partida — narração cinematográfica PADRAO_ALDRIC ("Rumo a <destino>").
  function _departure() {
    var j = _j; if (!j) return;
    try {
      if (j.opts.audioBiome && global.ValdoriaAudio && typeof ValdoriaAudio.playBiome === 'function') {
        ValdoriaAudio.playBiome(j.biome);
      }
    } catch (e) { _log('biome music failed: ' + e.message); }
    var p = _player();
    var isGrp = (JD().isParty) ? JD().isParty(p) : false;
    var dep = (JD().pickDeparture) ? JD().pickDeparture(j.biome, p, []) : null;
    var script = (dep || []).map(function (l) {
      var txt = l.text;
      if (JD().adaptPartyNarrative) txt = JD().adaptPartyNarrative(txt, isGrp);
      return { type: l.type || 'narration', text: txt };
    });
    if (!script.length) script = [{ type: 'narration', text: (isGrp ? 'Vocês partem' : 'Você parte') + ' rumo a ' + j.displayName + '.' }];
    if (j.prep && j.prep.label) {
      script.push({ type: 'narration', text: 'Sob a postura de <b>' + j.prep.label + '</b>, a marcha se inicia com foco redobrado.' });
    }
    // Ritmo de marcha D&D 5e (Furtivo, Rápido, Normal)
    var pace = j.pace || 'normal';
    var paceNarr = '';
    if (pace === 'stealth') {
      paceNarr = isGrp
        ? 'Marchando em ritmo furtivo, a comitiva avança com passos comedidos e sentidos aguçados pelas sombras...'
        : 'Marchando em ritmo furtivo, você avança com passos comedidos e sentidos aguçados pelas sombras...';
    } else if (pace === 'cautious') {
      paceNarr = isGrp
        ? 'Em passo cauteloso, a comitiva observa o terreno, as curvas e cada vestígio antes de seguir adiante...'
        : 'Em passo cauteloso, você observa o terreno, as curvas e cada vestígio antes de seguir adiante...';
    } else if (pace === 'fast') {
      paceNarr = isGrp
        ? 'Em marcha acelerada, os aventureiros forçam o passo nas estradas para cobrir a distância com rapidez máxima...'
        : 'Em marcha acelerada, você força o passo nas estradas para cobrir a distância com rapidez máxima...';
    } else {
      paceNarr = isGrp
        ? 'Em ritmo constante e equilibrado, a comitiva inicia a travessia das estradas imperiais...'
        : 'Em ritmo constante e equilibrado, você inicia a travessia das estradas imperiais...';
    }
    script.push({ type: 'narration', text: paceNarr });
    if (JD().detectWeather) {
      var wDep = JD().detectWeather(script);
      if (wDep) { j.weather = wDep; _log('journey weather updated on departure -> ' + wDep); }
    }
    _vRender({
      script: script, choices: [{ id: 'jrn_partir', label: 'Partir' }],
      inline: true, noProgress: true,
      onChoice: function () { _step(); }
    });
  }

  function _step() {
    var j = _j; if (!j) return;
    j.step++;
    if (j.distRemaining != null) {
      j.distRemaining = Math.max(0, j.distRemaining - 3);
    }
    if (j.step > j.total) {
      _arrive();
      return;
    }
    _renderStep();
  }

  function _renderStep() {
    var j = _j; if (!j) return;

    // Consumo de Rações de Viagem (D&D 5e PHB p. 185 - Comida e Água)
    var pStep = _player();
    var hasRation = (JD().hasItem) ? JD().hasItem(pStep, 'ração') : false;
    if (hasRation) {
      if (JD().consumeItem) {
        JD().consumeItem(pStep, 'ração');
        try {
          if (typeof j.opts.onInventoryChange === 'function') j.opts.onInventoryChange('consume', 'Ração de Viagem', 1);
          if (typeof S !== 'undefined' && S && S.player && Array.isArray(pStep.inventory)) S.player.inventory = pStep.inventory;
          var _cidJR = (typeof _charId === 'function' ? _charId() : '') || (pStep && (pStep.char_id || pStep.id)) || '';
          if (_cidJR && typeof localStorage !== 'undefined') localStorage.setItem('player_inventory_' + _cidJR, JSON.stringify(pStep.inventory || []));
        } catch (_eJR) {}
        _log('1 ração de viagem consumida da mochila.');
      }
    } else if (!j.hasStarvedThisJourney) {
      // Dispara o evento obrigatório de inanição & forrageamento forçado por falta de suprimentos
      j.hasStarvedThisJourney = true;
      var starvHaz = (JD().STARVATION_HAZARD) || {
        title: 'Escassez de Alimento & Forrageamento Forçado',
        script: [
          { type: 'narration', text: 'As provisões da mochila acabaram e o estômago ronca com a marcha pesada. Sem rações secas, a comitiva é forçada a parar a marcha para forragear raízes ou tentar caçar o que encontrar pelo caminho.' }
        ],
        choices: [
          {
            t: 'Forragear raízes e caçar nos arredores',
            stat: 'wis', dc: 12, tag: 'SOBREVIVÊNCIA',
            badge: '[SOBREVIVÊNCIA CD 12]',
            desc: 'Dedicar tempo extra para vasculhar o mato atrás de raízes comestíveis e caça miúda (Sobrevivência CD 12).',
            isDetour: true,
            sNarr: 'Você localiza raízes nutritivas e abate duas lebres com tiro certeiro. A refeição improvisada sacia o grupo, mas o desvio adiciona marcos ao percurso.',
            fNarr: 'Você revira troncos podres e arbustos secos sem encontrar nada além de espinhos e folhas amargas. A fraqueza física cobra o preço da inanição.',
            dmg: 4,
            condition: { id: 'exhaustion', icon: '◇', label: 'Exausto por Fome (Fadiga Nv. 1)', desc: 'Exaustão por inanição: Desvantagem em testes de atributo e perícias até se alimentar.' }
          },
          {
            t: 'Apertar o cinto e marchar em jejum forçado',
            stat: 'con', dc: 13, tag: 'CONSTITUIÇÃO',
            badge: '[CONSTITUIÇÃO CD 13]',
            desc: 'Apertar as correias da armadura e tentar suportar a fraqueza física sem parar a marcha (Constituição CD 13).',
            sNarr: 'Seu vigor físico de aventureiro resiste à privação de alimento por hoje. A marcha continua.',
            fNarr: 'A fome drena suas forças. Tonturas e cãibras diminuem seus reflexos. Você sofre dano de fraqueza corporal.',
            dmg: 5,
            condition: { id: 'exhaustion', icon: '◇', label: 'Exausto por Fome (Fadiga Nv. 1)', desc: 'Exaustão por inanição: Desvantagem em testes de atributo e perícias até se alimentar.' }
          }
        ]
      };
      var starvChoices = starvHaz.choices.map(function(ch, idx) {
        return {
          id: 'jrn_starv_' + idx,
          label: ch.t,
          desc: ch.desc,
          tag: ch.tag,
          badge: ch.badge,
          stat: ch.stat,
          dc: ch.dc,
          skill: (global.DndRules && DndRules.statLabel) ? DndRules.statLabel(ch.stat) : ch.stat,
          _haz: ch
        };
      });
      _vRender({
        script: starvHaz.script,
        choices: starvChoices,
        inline: false,
        onChoice: function(ch) {
          _resolve(starvHaz, (ch && ch._haz) || ch);
        }
      });
      return;
    }

    // #3 (user 2026-06-16): COMBATE RARO de viagem (emboscada). Só em jornada com
    // opts.onCombat (exploração — combate real). Vence → caller retoma a viagem até
    // o destino; perde → templo (padrão). Nunca na cidade mock (sem onCombat).
    if (typeof j.opts.onCombat === 'function') {
      var rc = (typeof JD().RARE_COMBAT_CHANCE === 'number') ? JD().RARE_COMBAT_CHANCE : 0;
      if (rc > 0 && (Math.random() * 100) < rc) { _rareCombat(); return; }
    }
    var risk = (JD().getRiskChance) ? JD().getRiskChance(j.biome) : ((typeof JD().RISK_CHANCE === 'number') ? JD().RISK_CHANCE : 75);
    var hasHaz = (Math.random() * 100) < risk;
    if (!hasHaz && j.consecutiveSafe >= 1 && j.step < j.total) {
      hasHaz = true;
    }
    if (!hasHaz) {
      j.consecutiveSafe = (j.consecutiveSafe || 0) + 1;
      _safe();
      return;
    }
    j.consecutiveSafe = 0;
    var hz = JD().pickFreshHazard ? JD().pickFreshHazard(j.biome, _player(), j.usedHaz) : null;
    if (!hz) { _safe(); return; }
    // pickFreshHazard já empurra hz.title em j.usedHaz (anti-repeat sessão+24h).
    var p = _player();
    var isGrp = (JD().isParty) ? JD().isParty(p) : false;
    var script = (hz.script || []).map(function (line) {
      if (line.type === 'speech') return { type: 'speech', speaker: (hz.npc && hz.npc.name) || line.speaker || '', text: line.text };
      var txt = line.text;
      if (JD().adaptPartyNarrative) txt = JD().adaptPartyNarrative(txt, isGrp);
      return { type: 'narration', text: txt };
    });
    if (!script.length && hz.narr) {
      var nTxt = (JD().adaptPartyNarrative) ? JD().adaptPartyNarrative(hz.narr, isGrp) : hz.narr;
      script = [{ type: 'narration', text: nTxt }];
    }
    if (hz.speech && hz.npc) script.push({ type: 'speech', speaker: hz.npc.name, text: hz.speech });
    var available = (hz.choices || []).filter(function (ch) {
      return (JD().canTakeChoice) ? JD().canTakeChoice(p, ch) : true;
    });
    var choices = available.map(function (ch, i) {
      var vInfo = (JD().pickChoiceVoice) ? JD().pickChoiceVoice(ch, p, hz) : null;
      var speech = (vInfo && vInfo.speech) || ch.speech || '';
      var tag = (vInfo && vInfo.tag) || ch.tag || ch.badge || '';
      var out = {
        id: 'jrn_ch_' + i,
        label: ch.t,
        desc: ch.desc || '',
        speech: speech,
        tag: tag,
        badge: tag ? ('[' + tag + ']') : '',
        requires_item: ch.requires_item,
        consume_item: ch.consume_item,
        requires_gold: ch.requires_gold,
        consume_gold: ch.consume_gold,
        recovered_item: ch.recovered_item,
        _haz: ch
      };
      if (ch.stat && ch.dc != null) {
        out.dc = ch.dc;
        out.skill = (global.DndRules && DndRules.statLabel) ? DndRules.statLabel(ch.stat) : ch.stat;
        var pc = JD().successPctForChoice ? JD().successPctForChoice(p, ch) : null;
        if (pc != null) out.chance = pc;
      }
      return out;
    });
    _vRender({
      npc: hz.npc || null, script: script, choices: choices,
      inline: choices.length <= 1,
      onChoice: function (ch) { _resolve(hz, (ch && ch._haz) || ch); }
    });
  }

  function _safe() {
    var j = _j; if (!j) return;
    var p = _player();
    var isGrp = (JD().isParty) ? JD().isParty(p) : false;
    var txt = JD().pickFreshSafe ? JD().pickFreshSafe(j.biome, p, j.usedSafe) : null;
    if (txt && JD().adaptPartyNarrative) txt = JD().adaptPartyNarrative(txt, isGrp);
    if (JD().detectWeather && txt) {
      var wSafe = JD().detectWeather(txt);
      if (wSafe) { j.weather = wSafe; _log('journey weather updated on safe -> ' + wSafe); }
    }
    _renderContinue([{ type: 'narration', text: txt || 'O caminho segue tranquilo por mais um trecho.' }]);
  }

  // #3 (user 2026-06-16): emboscada — narração + 1 escolha "Enfrentar". O caller
  // (exploração) salva o resume da viagem e dispara o combate REAL (redireciona).
  // Vence/foge → retoma a viagem até o destino; perde → templo (padrão).
  function _rareCombat() {
    var j = _j; if (!j) return;
    var jinfo = { biome: j.biome, displayName: j.displayName, step: j.step, total: j.total };
    _vRender({
      script: [{ type: 'narration', text: 'Vultos surgem no caminho — uma <b>emboscada</b>! Não há como prosseguir sem lutar.' }],
      choices: [{ id: 'jrn_fight', label: 'Enfrentar' }],
      inline: true,
      onChoice: function () {
        var cb = j.opts.onCombat;
        _close();
        if (typeof cb === 'function') {
          try { cb(jinfo); } catch (e) {
            _log('onCombat failed: ' + e.message);
            if (j.opts && typeof j.opts.toast === 'function') {
              try { j.opts.toast('Não foi possível iniciar o combate agora.', 'warn'); } catch (_) {}
            }
          }
        }
      }
    });
  }

  // Tela "continuar/chegar" — UMA escolha inline. IDÊNTICA ida<->volta (PADRAO_VIAGEM:
  // mesma interface, mínimo trabalho). Sem "Acampar" no caminho (a exploração mantém o
  // descanso pelo botão de acampar normal do mapa) — assim a travessia é 1 toque nas 2 direções.
  function _renderContinue(scriptLines, npc) {
    var j = _j; if (!j) return;
    var distLeft = (j.distRemaining != null) ? j.distRemaining : Math.max(0, (j.total - j.step) * 3);
    var distTotal = j.distTotal || (j.total * 3) || 9;
    var isNear = (distLeft <= 0 || j.step >= j.total);

    var p = _player();
    var ori = (JD().getMarchOrientation) ? JD().getMarchOrientation(p, j) : { hasSpecialist: false };

    var buttonLabel = '';
    if (isNear) {
      buttonLabel = 'Chegar a ' + j.displayName;
    } else if (ori && ori.hasSpecialist && ori.badge) {
      buttonLabel = 'Continuar marcha ' + ori.badge;
    } else {
      // Sensorial e sem números exatos para aventureiros comuns (D&D 5e PHB p. 181-183)
      var ratio = distLeft / Math.max(1, distTotal);
      if (ratio > 0.6) {
        buttonLabel = 'Continuar marcha · Seguir estrada';
      } else if (ratio > 0.25) {
        buttonLabel = 'Continuar marcha · Cruzar os ermos';
      } else {
        buttonLabel = 'Continuar marcha · Destino à vista';
      }
    }

    var script = (scriptLines || []).slice();

    // Se temos orientação de especialista ou instrumentos/mapas
    if (ori && ori.hasSpecialist && ori.speech) {
      if (ori.isNarration || ori.specialistType === 'instrument' || ori.specialistType === 'keen_mind' || !ori.speaker) {
        if (!script.some(function(l){ return l.type === 'narration' && l.text && l.text.indexOf(String(ori.speech).substring(0, 25)) >= 0; })) {
          script.push({
            type: 'narration',
            text: ori.speech
          });
        }
      } else if (!script.some(function(l){ return l.speaker === ori.speaker; })) {
        var pCurr = _player();
        var pCurrName = (pCurr && (pCurr.name || pCurr.char_name)) || '';
        var oriSpk = ori.speaker || ori.label || 'Batedor';
        var isOriPlayer = (oriSpk === pCurrName || oriSpk === 'Você' || ori.isPlayer === true);
        script.push({
          type: 'speech',
          is_player: isOriPlayer,
          speaker: oriSpk,
          text: String(ori.speech).replace(/^["“]|["”]$/g, '')
        });
      }
    } else if (!ori || !ori.hasSpecialist) {
      // Pistas sensoriais sutis do ambiente (D&D 5e)
      var ratio = distLeft / Math.max(1, distTotal);
      var sensoryText = '';
      if (isNear) {
        sensoryText = 'As muralhas e marcos de <b>' + j.displayName + '</b> já se erguem no horizonte. A marcha aproxima-se do seu fim.';
      } else if (ratio > 0.6) {
        var _pNow = (global.CartShared && typeof global.CartShared.getWorldClockTime === 'function')
          ? (global.CartShared.getWorldClockTime().period || 'day') : 'day';
        var _skyMap = {
          late_night: 'A madrugada silenciosa envolve a estrada; ',
          dawn: 'As primeiras luzes do amanhecer tingem o horizonte; ',
          day: 'O céu limpo do dia acompanha a estrada; ',
          afternoon: 'A luz da tarde acompanha a estrada; ',
          dusk: 'O entardecer tinge de âmbar a estrada; ',
          night: 'A noite estrelada cobre a estrada; '
        };
        sensoryText = (_skyMap[_pNow] || _skyMap.day) + 'o caminho estende-se adiante e o destino ainda requer um longo trecho de passos resolutos além das colinas.';
      } else if (ratio > 0.25) {
        var _pMid = (global.CartShared && typeof global.CartShared.getWorldClockTime === 'function')
          ? (global.CartShared.getWorldClockTime().period || 'afternoon') : 'afternoon';
        var _midMap = {
          late_night: 'O frio da madrugada pesa sobre os ombros e o silêncio se adensa.',
          dawn: 'A brisa fresca da aurora sopra pela trilha.',
          day: 'A claridade plena ilumina cada curva da poeira.',
          afternoon: 'A tarde avança e as sombras se alongam na poeira.',
          dusk: 'As sombras do entardecer se alongam na poeira.',
          night: 'A penumbra da noite envolve as margens do caminho.'
        };
        sensoryText = (_midMap[_pMid] || _midMap.afternoon) + ' A fadiga começa a pesar nas pernas, revelando que metade do trajeto ficou para trás.';
      } else {
        sensoryText = 'Pequenos marcos e fumaça ao longe denunciam a proximidade de território conhecido. O trecho final da marcha está diante da comitiva.';
      }
      script.push({ type: 'narration', text: sensoryText });
    }

    _vRender({
      npc: npc || null,
      script: script,
      choices: [{ id: 'jrn_cont', label: buttonLabel }],
      inline: true,
      onChoice: function () {
        if (isNear) { _arrive(); } else { _step(); }
      }
    });
  }

  // Resolve a escolha: check D&D (JourneyData=DndRules, ODDS IGUAIS) → dado 3D → desfecho.
  function _resolve(hz, ch) {
    var p = _player();
    // COMBATE DIRETO (user 2026-10): se a escolha for combate (isCombat / combat)
    if (ch && (ch.isCombat || ch.combat)) {
      _triggerHazardCombat(hz, ch);
      return;
    }
    var checkOpts = {};
    if (ch && (ch.advantage || ch.adv)) checkOpts.advantage = true;
    if (_j && _j.prep && _j.prep.advantageOnFirst) {
      checkOpts.advantage = true;
      _j.prep.advantageOnFirst = false; // consumido no primeiro teste
    }
    if (_j && _j.pace === 'stealth' && _j.stealthAdvantageOnFirst) {
      var sKey = String((ch && (ch.skill || ch.stat)) || '').toLowerCase();
      var isStealthOrPerc = (sKey === 'dex' || sKey === 'wis' || sKey === 'stealth' || sKey === 'perception' || sKey === 'furtividade' || sKey === 'percepcao' || !sKey);
      if (isStealthOrPerc) {
        checkOpts.advantage = true;
        _j.stealthAdvantageOnFirst = false;
      }
    }
    if (_j && _j.pace === 'fast') {
      var sKeyP = String((ch && (ch.skill || ch.stat)) || '').toLowerCase();
      var isPerceptionCheck = (sKeyP === 'wis' || sKeyP === 'perception' || sKeyP === 'percepcao');
      if (isPerceptionCheck || (hz && (hz.isAmbush || hz.ambush))) {
        checkOpts.disadvantage = true;
      }
    }
    var _needsCheck = !!(ch && ch.stat && ch.dc != null);
    if (!_needsCheck) {
      _outcome(hz, ch, true, null);
      return;
    }
    var roll = JD().resolveJourneyCheck ? JD().resolveJourneyCheck(p, ch, checkOpts) : null;
    if (!roll) {
      var _fbMod = (global.DndRules && DndRules.statMod && p) ? DndRules.statMod(p, ch.stat) : 0;
      var _fbD20 = Math.floor(Math.random() * 20) + 1;
      var _fbDc = ch.dc;
      roll = { stat: ch.stat, d20: _fbD20, mod: _fbMod, prof: 0, total: _fbD20 + _fbMod, dc: _fbDc, success: (_fbD20 === 20) || (_fbD20 !== 1 && (_fbD20 + _fbMod) >= _fbDc) };
    }
    _dice(roll, function () { _outcome(hz, ch, roll.success, roll); });
  }

  function _findHazardEnemyId(hz) {
    if (!hz) return null;
    if (hz.enemyId) return hz.enemyId;
    if (hz.npc && hz.npc.enemyId) return hz.npc.enemyId;
    if (Array.isArray(hz.choices)) {
      for (var i = 0; i < hz.choices.length; i++) {
        var c = hz.choices[i];
        if (c && c.enemyId) return c.enemyId;
        if (c && c.isCombat && c.enemyId) return c.enemyId;
      }
    }
    return null;
  }

  function _isFleeChoice(ch) {
    if (!ch) return false;
    if (ch.isFlee) return true;
    var t = String(ch.t || ch.label || '').toLowerCase();
    return /fugir|fuga|recuar|correr atrav|desviar.*rota/i.test(t);
  }

  function _renderHostileFleeEscape(hz, enemyId, foeName) {
    var j = _j; if (!j) return;
    var p = _player();
    var _fleeOpts = {};
    if (p && (p.exhaustion >= 1)) _fleeOpts.disadvantage = true;
    var rollObj = (JD().resolveJourneyCheck)
      ? JD().resolveJourneyCheck(p, { stat: 'dex', skill: 'acrobatics', dc: 12 }, _fleeOpts)
      : { stat: 'dex', d20: Math.floor(Math.random() * 20) + 1, mod: ((global.DndRules && DndRules.statMod && p) ? DndRules.statMod(p, 'dex') : 0), prof: 0, total: 0, dc: 12, success: false };
    if (rollObj.total == null) {
      rollObj.total = rollObj.d20 + (rollObj.mod || 0) + (rollObj.prof || 0);
      rollObj.success = (rollObj.d20 === 20) || (rollObj.d20 !== 1 && rollObj.total >= rollObj.dc);
    }
    var dc = rollObj.dc || 12;
    var d20 = rollObj.d20;
    var dexMod = (rollObj.mod || 0) + (rollObj.prof || 0);
    var total = rollObj.total;
    var escaped = !!rollObj.success;
    _dice(rollObj, function () {
      if (!escaped) {
        var failLines = [
          {
            type: 'narration',
            text: '<b>Teste de Destreza (CD ' + dc + '):</b> d20 [' + d20 + '] ' + (dexMod >= 0 ? '+ ' + dexMod : '- ' + Math.abs(dexMod)) + ' = ' + total + ' vs CD ' + dc + ' — Falha<br><br>Você tenta romper o cerco, mas <b>' + foeName + '</b> fecha a saída e impede sua fuga!'
          }
        ];
        _vRender({
          npc: (hz && hz.npc) || null,
          script: failLines,
          choices: [{ id: 'jrn_fight_forced', label: '⚔ Enfrentar ' + foeName }],
          inline: true,
          onChoice: function () {
            _triggerHazardCombat(hz, { enemyId: enemyId });
          }
        });
        return;
      }
      var fleeLines = [
        {
          type: 'narration',
          text: '<b>Teste de Destreza (CD ' + dc + '):</b> d20 [' + d20 + '] ' + (dexMod >= 0 ? '+ ' + dexMod : '- ' + Math.abs(dexMod)) + ' = ' + total + ' vs CD ' + dc + ' — Sucesso<br><br>Você apara os primeiros golpes e mergulha em disparada desesperada! Projéteis e gritos de perseguição cortam o ar, mas você consegue quebrar o cerco de <b>' + foeName + '</b> e despistá-los bem além da curva da estrada.'
        }
      ];
      _renderContinue(fleeLines, (hz && hz.npc) || null);
    });
  }

  // Combate originado de escolha em perigo/evento de jornada
  function _triggerHazardCombat(hz, ch) {
    var j = _j; if (!j) return;
    var enemyId = (ch && ch.enemyId) || (hz && hz.enemyId) || (hz && hz.npc && hz.npc.enemyId) || _findHazardEnemyId(hz) || 'bandit_leader';
    var jinfo = {
      biome: j.biome,
      displayName: j.displayName,
      step: j.step,
      total: j.total,
      enemyId: enemyId,
      title: (hz && hz.title) || 'Perigo no Caminho',
      isHazardChoice: true
    };
    var foeName = (hz && hz.npc && hz.npc.name) || (hz && hz.title) || 'Inimigos';
    _vRender({
      npc: (hz && hz.npc) || null,
      script: [
        { type: 'narration', text: 'Você desembainha suas armas e assume postura de combate contra <b>' + foeName + '</b>!' }
      ],
      choices: [{ id: 'jrn_fight_now', label: '⚔ Iniciar combate' }],
      inline: true,
      onChoice: function () {
        var cb = j.opts.onCombat;
        if (typeof cb === 'function') {
          _close();
          try { cb(jinfo); } catch (e) {
            _log('onCombat failed: ' + e.message);
            if (j.opts && typeof j.opts.toast === 'function') {
              try { j.opts.toast('Não foi possível iniciar o combate agora.', 'warn'); } catch (_) {}
            }
          }
        } else {
          _outcome(hz, ch, false, null);
        }
      }
    });
  }

  // Popup de dado 3D — DOM seguro (createElement/textContent, SEM innerHTML).
  // Roda no MESMO #encounter-overlay aberto pelo vEncounter. Fallback número.
  function _dice(roll, onDone) {
    var ov = document.getElementById('encounter-overlay');
    if (!ov) { onDone(); return; }
    var label = (global.DndRules && DndRules.statLabel) ? DndRules.statLabel(roll.stat) : String(roll.stat || '').toUpperCase();
    var modTotal = (roll.mod || 0) + (roll.prof || 0);
    function _mk(tag, css, txt) {
      var e = document.createElement(tag);
      if (css) e.style.cssText = css;
      if (txt != null) e.textContent = txt;
      return e;
    }
    while (ov.firstChild) ov.removeChild(ov.firstChild);
    var card = document.createElement('div');
    card.className = 'enc-card enc-full';
    card.style.cssText = 'display:flex;flex-direction:column;justify-content:center;text-align:center;padding: var(--v-space-2xl, 24px);';
    card.appendChild(_mk('div', 'font-size:max(11.5px, calc(12px * var(--v-font-scale,1)));letter-spacing:2px;color:#c4953a;text-transform:uppercase;margin-bottom:6px;', 'Teste de ' + label));
    card.appendChild(_mk('div', 'font-size:calc(13px * var(--v-font-scale,1));color:#f4d896;letter-spacing:1.5px;margin-bottom: var(--v-space-xl, 16px);', 'Classe de Dificuldade ' + roll.dc + '  ·  modificador ' + (modTotal >= 0 ? '+' : '') + modTotal));
    var mount = _mk('div', 'width:160px;height:160px;margin:0 auto 14px;');
    card.appendChild(mount);
    var resEl = _mk('div', 'min-height:52px;font-size:calc(15px * var(--v-font-scale,1));color:#f4d896;letter-spacing:1px;line-height:1.6;');
    card.appendChild(resEl);
    var actEl = _mk('div', 'display:flex;gap: var(--v-space-md-lg, 10px);justify-content:center;margin-top: var(--v-space-xl, 16px);opacity:0;transition:opacity 0.4s;');
    card.appendChild(actEl);
    ov.appendChild(card);
    try { if (typeof ov.showModal === 'function' && !ov.open) ov.showModal(); } catch (_e) {}
    ov.classList.add('active');
    var _done = false;
    var _diceInst = null;
    function _finish() {
      if (_done) return;
      _done = true;
      if (_diceInst && typeof _diceInst.dispose === 'function') {
        try { _diceInst.dispose(); } catch (_eD) {}
        _diceInst = null;
      }
      ov.removeEventListener('cancel', _onDiceCancel);
      if (typeof onDone === 'function') onDone();
    }
    function _onDiceCancel(ev) { if (ev && typeof ev.preventDefault === 'function') ev.preventDefault(); if (actEl.style.opacity === '1') _finish(); }
    ov.addEventListener('cancel', _onDiceCancel);
    var _shown = false;
    var _diceSafety = null;
    function _showResult() {
      if (_shown || _done) return;
      _shown = true;
      if (_diceSafety) { clearTimeout(_diceSafety); _diceSafety = null; }
      while (resEl.firstChild) resEl.removeChild(resEl.firstChild);
      var _rList = Array.isArray(roll.rolls) ? roll.rolls.join(', ') : String(roll.d20);
      var rollNote = (roll.advantage ? ' com Vantagem (' + _rList + ')' : (roll.disadvantage ? ' com Desvantagem (' + _rList + ')' : ''));
      resEl.appendChild(_mk('div', 'font-size:max(11.5px, calc(12px * var(--v-font-scale,1)));color:#a09484;letter-spacing:1.5px;margin-bottom:6px;', 'Rolagem d20' + rollNote + ' ' + (modTotal >= 0 ? '+' : '') + modTotal + ' = ' + roll.total + ' vs CD ' + roll.dc));
      var statusTxt = roll.d20 === 20 ? 'ACERTO CRÍTICO!' : roll.d20 === 1 ? 'FALHA CRÍTICA' : (roll.success ? 'Sucesso' : 'Falha');
      var statusColor = roll.success ? '#7ad06b' : '#d85848';
      resEl.appendChild(_mk('div', 'font-size:calc(18px * var(--v-font-scale,1));color:' + statusColor + ';font-weight:700;letter-spacing:2px;font-family:Cinzel,serif;', statusTxt));
      var btn = document.createElement('button');
      btn.className = 'enc-btn enc-btn-primary';
      btn.style.cssText = 'padding: var(--v-space-md, 8px) 22px;min-height:40px;touch-action:manipulation;';
      btn.textContent = 'Continuar →';
      btn.addEventListener('click', _finish);
      actEl.appendChild(btn);
      actEl.style.opacity = '1';
    }
    setTimeout(function () {
      var D3D = (typeof global.Dice3D === 'function') ? global.Dice3D : (typeof Dice3D === 'function' ? Dice3D : null);
      if (D3D && typeof global.THREE !== 'undefined') {
        try {
          _diceSafety = setTimeout(_showResult, 9000);
          _diceInst = new D3D(mount, { size: 156, dieType: 'd20', duration: 1600 });
          _diceInst.roll(roll.d20, _showResult);
          return;
        } catch (e) {
          if (_diceSafety) { clearTimeout(_diceSafety); _diceSafety = null; }
          _log('journey Dice3D failed: ' + e.message);
          if (_diceInst && typeof _diceInst.dispose === 'function') {
            try { _diceInst.dispose(); } catch (_eD2) {}
            _diceInst = null;
          }
        }
      }
      if (!document.getElementById('v-dice-svg-spin-style')) {
        var st = document.createElement('style');
        st.id = 'v-dice-svg-spin-style';
        st.textContent = '@keyframes vDiceSvgSpin{0%{transform:rotate(0deg) scale(0.86);}55%{transform:rotate(320deg) scale(1.06);}100%{transform:rotate(360deg) scale(1);}}';
        document.head.appendChild(st);
      }
      var svgWrap = _mk('div', 'width:146px;height:146px;margin:7px auto;display:flex;align-items:center;justify-content:center;animation:vDiceSvgSpin 0.9s cubic-bezier(0.22,1,0.36,1) both;');
      svgWrap.innerHTML = '<svg viewBox="0 0 120 120" width="146" height="146" aria-label="Dado d20">'
        + '<polygon points="60,6 108,33 108,87 60,114 12,87 12,33" fill="#241910" stroke="#d4af37" stroke-width="3"/>'
        + '<polygon points="60,18 96,42 82,92 38,92 24,42" fill="none" stroke="rgba(212,175,55,0.45)" stroke-width="1.5"/>'
        + '<text x="60" y="67" text-anchor="middle" dominant-baseline="middle" fill="#fff4d0" stroke="#0c0a08" stroke-width="3" paint-order="stroke" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="38">' + String(roll.d20) + '</text>'
        + '</svg>';
      mount.appendChild(svgWrap);
      setTimeout(_showResult, 900);
    }, 80);
  }

  // Seleciona condição temática com base no perigo ou biome em falhas
  function _pickBiomeHazardCondition(biome, hz, ch) {
    if (ch && ch.condition) return ch.condition;
    var text = (((hz && hz.title) || '') + ' ' + ((ch && (ch.fNarr || ch.desc)) || '')).toLowerCase();
    if (text.indexOf('veneno') !== -1 || text.indexOf('peconha') !== -1 || text.indexOf('picada') !== -1 || text.indexOf('gas') !== -1 || text.indexOf('podre') !== -1 || text.indexOf('esporo') !== -1) {
      return { id: 'poisoned', icon: '◇', label: 'Envenenado', desc: 'Desvantagem em jogadas de ataque e testes de atributo durante a exploração.' };
    }
    if (text.indexOf('torc') !== -1 || text.indexOf('tornozelo') !== -1 || text.indexOf('queda') !== -1 || text.indexOf('tropec') !== -1 || text.indexOf('escorreg') !== -1 || text.indexOf('lama') !== -1 || text.indexOf('atoleiro') !== -1 || text.indexOf('raiz') !== -1) {
      return { id: 'sprained', icon: '◇', label: 'Torção no Tornozelo (−3m)', desc: 'Deslocamento reduzido em 3m e desvantagem em testes de Destreza durante a exploração.' };
    }
    if (text.indexOf('vento') !== -1 || text.indexOf('frio') !== -1 || text.indexOf('gelo') !== -1 || text.indexOf('sede') !== -1 || text.indexOf('cansac') !== -1 || text.indexOf('exaust') !== -1 || text.indexOf('afund') !== -1 || text.indexOf('tempestade') !== -1) {
      return { id: 'exhaustion', icon: '◇', label: 'Exausto (Fadiga Nv. 1)', desc: 'Exaustão Nível 1: Desvantagem em testes de atributo e perícias durante a exploração.' };
    }
    if (text.indexOf('impacto') !== -1 || text.indexOf('pancada') !== -1 || text.indexOf('galho') !== -1 || text.indexOf('rocha') !== -1 || text.indexOf('pedra') !== -1) {
      return { id: 'bruised', icon: '◇', label: 'Contusão Muscular (−1)', desc: 'Penalidade em testes físicos de Força e Constituição durante a exploração.' };
    }
    // Chance de fadiga leve em viagens com biomas desafiadores
    if (Math.random() < 0.45) {
      return { id: 'exhaustion', icon: '◇', label: 'Exausto (Fadiga Nv. 1)', desc: 'Exaustão Nível 1: Desvantagem em testes de atributo e perícias durante a exploração.' };
    }
    return null;
  }

  // Aplica condição temporária ao aventureiro e persiste para a exploração
  function _applyJourneyCondition(p, cond) {
    if (!p || !cond) return;
    p.conditions = p.conditions || {};
    if (Array.isArray(p.conditions)) {
      if (p.conditions.indexOf(cond.id) < 0) p.conditions.push(cond.id);
    } else {
      p.conditions[cond.id] = { id: cond.id, label: cond.label, desc: cond.desc };
    }
    try {
      if (global.S && S.player && S.player !== p) {
        S.player.conditions = p.conditions;
      }
      var _jcCid = (p && (p.char_id || p.id)) || '';
      if (_jcCid) {
        var _jcKey = 'valdoria_journey_conditions_' + _jcCid;
        var saved = [];
        try { saved = JSON.parse(sessionStorage.getItem(_jcKey) || '[]'); } catch (_) {}
        if (!Array.isArray(saved)) saved = [];
        if (saved.indexOf(cond.id) < 0) saved.push(cond.id);
        sessionStorage.setItem(_jcKey, JSON.stringify(saved));
      }
    } catch (_) {}
  }

  // Desfecho: narrativa + cálculo de dano e condições + ficha resumida condicional.
  function _outcome(hz, ch, success, roll) {
    var j = _j; if (!j) return;
    var p = _player();
    var prevHp = (p && p.hp != null) ? p.hp : 28;
    var hpMax = (p && (p.hpMax || p.mhp || p.max_hp)) || 28;
    var narr = (JD().pickNarrative ? JD().pickNarrative(ch, p, success) : '')
      || (success ? 'Você supera o perigo e segue em frente.' : 'O perigo te alcança, mas você sobrevive — desta vez.');
    var dmgApplied = 0;
    var conditionApplied = null;
    if (!success) {
      var dmg = (ch && ch.dmg != null) ? ch.dmg : 1;
      if (dmg > 0 && p) {
        p.hp = Math.max(0, (p.hp || 0) - dmg);
        dmgApplied = dmg;
        try {
          if (global.S && S.player && S.player !== p) {
            S.player.hp = p.hp;
          }
          var _jhCid = (p && (p.char_id || p.id)) || '';
          if (_jhCid) sessionStorage.setItem('valdoria_journey_hp_' + _jhCid, String(p.hp));
        } catch (_) {}
        if (typeof j.opts.refreshHud === 'function') { try { j.opts.refreshHud(); } catch (e) {} }
      }
      var pickedCond = _pickBiomeHazardCondition(j.biome, hz, ch);
      if (pickedCond) {
        conditionApplied = pickedCond;
        _applyJourneyCondition(p, pickedCond);
      }
    }
    var npcReplySpeech = '';
    if (hz && hz.npc && hz.npc.name && narr) {
      var mNpcQuote = String(narr).match(/^([\s\S]+?[.!?])\s*["“]([^"”]+)["”]\s*$/);
      if (mNpcQuote) {
        narr = mNpcQuote[1].trim();
        npcReplySpeech = mNpcQuote[2].trim();
      }
    }
    var body = narr;
    // Ajuste dinâmico de distância em Marcos com Rolagem de Dados D&D 5e (Ordem do Usuário 2026-10):
    // Desvios e atalhos NUNCA usam valores fixos (+3 ou -3); decorrem de cálculo tirado nos dados!
    if (success && (ch && (ch.isShortcut || (ch._haz && ch._haz.isShortcut)))) {
      var isHighMargin = (roll && (roll.d20 === 20 || (roll.total != null && ch && ch.dc && roll.total >= ch.dc + 5)));
      var dieSides = isHighMargin ? 6 : 4;
      var dieRoll = Math.floor(Math.random() * dieSides) + 1;
      var corvusBonus = (p && p.corvus_route_knowledge) ? 1 : 0;
      var rawShortcut = dieRoll + corvusBonus;
      var currentDist = j.distRemaining || 3;
      var marcosEncurtados = Math.max(1, Math.min((currentDist > 1 ? currentDist - 1 : 1), rawShortcut));
      j.distRemaining = Math.max(0, currentDist - marcosEncurtados);
      j.step = Math.min(j.total, j.step + 1);

      var corvusTag = corvusBonus ? ' <i>(+1 Conhecimento de Corvus)</i>' : '';
      var critTag = isHighMargin ? ' <b>★ SUCESSO NOTÁVEL</b>' : '';
      body += '<br><br><b>Rolagem de Atalho:</b> d' + dieSides + ' [' + dieRoll + ']' + corvusTag + critTag + ' ➔ ' + marcosEncurtados + (marcosEncurtados === 1 ? ' Marco' : ' Marcos') + '<br>'
            + '<b>Atalho de rota aproveitado!</b> O grupo descobre uma picada secreta e encurta o caminho em <b><span class="marcos-lore-link" role="button" tabindex="0" title="Toque para entender a medida em Marcos">~' + marcosEncurtados + (marcosEncurtados === 1 ? ' marco' : ' marcos') + '</span></b>.';
    } else if (!success && (ch && (ch.isDetour || (ch._haz && ch._haz.isDetour) || (hz && hz.isOrientationHazard)))) {
      var isSevereFailure = (roll && (roll.d20 === 1 || (roll.total != null && ch && ch.dc && roll.total <= ch.dc - 5)));
      var dieSides = isSevereFailure ? 6 : 4;
      var dieRoll = Math.floor(Math.random() * dieSides) + 1;
      var cautiousMitigation = (j.pace === 'cautious' || (j.opts && j.opts.stance === 'cautious')) ? 1 : 0;
      var detourMarcos = Math.max(1, dieRoll - cautiousMitigation);
      j.distRemaining = (j.distRemaining || 0) + detourMarcos;
      j.total = Math.max((j.total || 3) + 1, j.step + Math.ceil(j.distRemaining / 3));

      var mitTag = cautiousMitigation ? ' <i>(−1 Marcha Cautelosa)</i>' : '';
      var fumbleTag = isSevereFailure ? ' <b>[FALHA SEVERA]</b>' : '';
      body += '<br><br><b>Rolagem de Desvio:</b> d' + dieSides + ' [' + dieRoll + ']' + mitTag + fumbleTag + ' ➔ +' + detourMarcos + (detourMarcos === 1 ? ' Marco' : ' Marcos') + '<br>'
            + '<b>Desvio forçado!</b> O relevo difícil e a rota obstruída exigiram um contorno, adicionando <b><span class="marcos-lore-link" role="button" tabindex="0" title="Toque para entender a medida em Marcos">+' + detourMarcos + (detourMarcos === 1 ? ' marco' : ' marcos') + '</span></b> ao caminho.';
    }
    // Concessão, consumo e recuperação de itens e ouro em eventos de jornada (Ordem do Usuário 2026-10)
    var targetCh = (ch && ch._haz) || ch;

    var _jCid = (p && (p.char_id || p.id)) || '';
    var _jKey = function (base) { return _jCid ? (base + '_' + _jCid) : base; };

    // Consumo atômico de itens da mochila (evita cobrar suborno/troca não efetivada em falha quando há combate)
    var _skipConsumeOnFail = (!success && _findHazardEnemyId(hz) && targetCh && !targetCh.consume_on_fail);
    var _jEsc = function (s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };
    if (targetCh && targetCh.consume_item && JD().consumeItem && !_skipConsumeOnFail) {
      var itemConsumed = JD().consumeItem(p, targetCh.consume_item);
      if (itemConsumed) {
        body += '<div class="enc-reward" style="margin-top:10px;"><div class="enc-reward-title">◇ CONSUMO ◇</div><div class="enc-reward-row"><span class="enc-reward-icon enc-reward-icon-effect">◇</span><div class="enc-reward-col"><div class="enc-reward-val">-1 ' + _jEsc(itemConsumed) + '</div><div class="enc-reward-lbl">ITEM CONSUMIDO</div></div></div></div>';
        try {
          if (typeof j.opts.onInventoryChange === 'function') j.opts.onInventoryChange('consume', itemConsumed, 1);
          if (global.S && S.player && S.player !== p) {
            S.player.inventory = p.inventory;
          }
          if (_jCid) localStorage.setItem(_jKey('player_inventory'), JSON.stringify(p.inventory || []));
        } catch (_) {}
        if (typeof j.opts.refreshHud === 'function') { try { j.opts.refreshHud(); } catch (e) {} }
      }
    }

    // Consumo atômico de Valdoritas
    if (targetCh && targetCh.consume_gold && JD().consumeGold && !_skipConsumeOnFail) {
      var goldPaid = JD().consumeGold(p, targetCh.consume_gold);
      if (goldPaid > 0) {
        body += '<div class="enc-reward" style="margin-top:10px;"><div class="enc-reward-title">◇ DESPESA ◇</div><div class="enc-reward-row"><span class="enc-reward-icon enc-reward-icon-gold"><span class="vi vi-coin"></span></span><div class="enc-reward-col"><div class="enc-reward-val">-' + goldPaid + (goldPaid === 1 ? ' Valdorita' : ' Valdoritas') + '</div><div class="enc-reward-lbl">CUSTO PAGO</div></div></div></div>';
        try {
          if (global.S && S.player && S.player !== p) {
            S.player.gold = p.gold;
          }
        } catch (_) {}
        if (typeof j.opts.refreshHud === 'function') { try { j.opts.refreshHud(); } catch (e) {} }
      }
    }

    // Recuperação de armas de arremesso
    if (targetCh && targetCh.recovered_item) {
      body += '<br><br><b>◆ Arma de Arremesso:</b> ' + targetCh.recovered_item + ' recolhida do solo.';
    }

    if (success && targetCh && targetCh.giveItem) {
      var _itemGranted = false;
      if (p) {
        p.inventory = p.inventory || [];
        var _hasGiven = p.inventory.some(function(x){ return (typeof x === 'string' ? x : (x && (x.name || x.n || x.id))) === targetCh.giveItem; });
        if (!_hasGiven) {
          p.inventory.push(targetCh.giveItem);
          _itemGranted = true;
        }
      }
      if (_itemGranted) {
        body += '<div class="enc-reward" style="margin-top:10px;"><div class="enc-reward-title">◆ RECOMPENSA ◆</div><div class="enc-reward-row"><span class="enc-reward-icon enc-reward-icon-item">◆</span><div class="enc-reward-col"><div class="enc-reward-val">+1 ' + _jEsc(targetCh.giveItem) + '</div><div class="enc-reward-lbl">ITEM</div></div></div></div>';
      }
      try {
        if (_itemGranted && typeof j.opts.onInventoryChange === 'function') j.opts.onInventoryChange('add', targetCh.giveItem, 1);
        if (global.S && S.player && S.player !== p) {
          S.player.inventory = p.inventory;
        }
        if (_jCid) {
          var inv = JSON.parse(localStorage.getItem(_jKey('player_inventory')) || '[]');
          var _hasLS = Array.isArray(inv) && inv.some(function(x){ return (typeof x === 'string' ? x : (x && (x.name || x.n || x.id))) === targetCh.giveItem; });
          if (Array.isArray(inv) && !_hasLS) {
            inv.push(targetCh.giveItem);
            localStorage.setItem(_jKey('player_inventory'), JSON.stringify(inv));
          }
        }
      } catch (_) {}
      if (_itemGranted && typeof j.opts.refreshHud === 'function') { try { j.opts.refreshHud(); } catch (e) {} }
    }
    if (success && targetCh && targetCh.flag) {
      if (p) p[targetCh.flag] = true;
      if (global.S && S.player && S.player !== p) S.player[targetCh.flag] = true;
      if (_jCid) {
        try { localStorage.setItem(_jKey('valdoria_' + targetCh.flag), '1'); } catch (_) {}
      }
    }
    if (JD().detectWeather && narr) {
      var wNarr = JD().detectWeather(narr);
      if (wNarr) { j.weather = wNarr; _log('journey weather updated on outcome -> ' + wNarr); }
    }
    var pSpeech = (ch && (ch.speech || (ch._haz && ch._haz.speech))) || '';
    if (!pSpeech && JD().pickChoiceVoice) {
      var vInfo = JD().pickChoiceVoice((ch && ch._haz) || ch, p, hz);
      if (vInfo && vInfo.speech) pSpeech = vInfo.speech;
    }
    var pSpeaker = (p && (p.name || p.char_name)) || 'Você';

    // Morte na jornada. AUTORIDADE do desfecho:
    //  • opts.onDefeat presente (exploração REMOTE) → o CALLER decide (triggerDefeat:
    //    derrota REAL + post status=dead ao servidor). NUNCA reviver no cliente aqui —
    //    seria fabricar estado de jogo (viola "Servidor é a Autoridade" #0).
    //  • sem onDefeat (cidade = sandbox client-mock) → socorro local a 1/4 HP.
    if (p && p.hp <= 0) {
      var deadScript = [];
      if (pSpeech) {
        deadScript.push({ type: 'speech', is_player: true, speaker: pSpeaker, text: pSpeech });
      }
      deadScript.push({ type: 'narration', text: body });
      deadScript.push({
        type: 'player_impact',
        player: p,
        prevHp: prevHp,
        newHp: 0,
        hpMax: hpMax,
        dmg: dmgApplied,
        condition: conditionApplied
      });
      _vRender({
        script: deadScript,
        choices: [{ id: 'jrn_dead', label: 'Você sucumbiu...' }],
        inline: true,
        onChoice: function () {
          _close();
          if (typeof j.opts.onDefeat === 'function') {
            try { j.opts.onDefeat(); } catch (e) {}
            return;
          }
          if (p) {
            p.hp = Math.max(1, Math.floor((p.hpMax || p.max_hp || 28) / 4));
            try {
              var _jdCid = (p && (p.char_id || p.id)) || '';
              sessionStorage.setItem(_jdCid ? ('valdoria_journey_hp_' + _jdCid) : 'valdoria_journey_hp', String(p.hp));
            } catch (_) {}
          }
          if (typeof j.opts.toast === 'function') { try { j.opts.toast('Você foi derrotado na jornada. Socorro nos Portões.', 'warn'); } catch (e) {} }
          if (typeof j.opts.refreshHud === 'function') { try { j.opts.refreshHud(); } catch (e) {} }
        }
      });
      return;
    }
    // Recompensas estruturadas de XP (nunca extrair XP por regex de texto arbitrário)
    var rewardXp = 0;
    var rewardReason = '';
    if (success) {
      if (targetCh && targetCh.xp) {
        rewardXp = targetCh.xp;
        rewardReason = targetCh.xpReason || '';
      }
      if (rewardXp > 0 && p) {
        p.xp = (p.xp || 0) + rewardXp;
        if (global.S && S.player && S.player !== p) {
          S.player.xp = p.xp;
        }
        try {
          if (_jCid) {
            var savedXp = parseInt(localStorage.getItem(_jKey('player_xp')) || '0', 10);
            localStorage.setItem(_jKey('player_xp'), String(savedXp + rewardXp));
          }
        } catch (_) {}
        if (typeof j.opts.toast === 'function') {
          j.opts.toast('+' + rewardXp + ' XP — ' + (rewardReason || 'Experiência adquirida'), 'info');
        }
        if (typeof j.opts.refreshHud === 'function') {
          try { j.opts.refreshHud(); } catch (e) {}
        }
      }
    }

    var scriptLines = [];
    if (pSpeech) {
      scriptLines.push({ type: 'speech', is_player: true, speaker: pSpeaker, text: pSpeech });
    }
    scriptLines.push({ type: 'narration', text: body });
    if (npcReplySpeech && hz && hz.npc && hz.npc.name) {
      scriptLines.push({ type: 'speech', speaker: hz.npc.name, text: npcReplySpeech });
    }
    if (rewardXp > 0) {
      scriptLines.push({
        type: 'reward',
        xp: rewardXp,
        effect: rewardReason || 'Superação na jornada'
      });
    }
    // REGRA DO USUÁRIO: ficha/card resumida exibida SOMENTE se algo acontecer com a vida ou stats
    if (dmgApplied > 0 || conditionApplied != null) {
      scriptLines.push({
        type: 'player_impact',
        player: p,
        prevHp: prevHp,
        newHp: p ? p.hp : 0,
        hpMax: hpMax,
        dmg: dmgApplied,
        condition: conditionApplied
      });
    }
    var hostileEnemyId = (!success && !_isFleeChoice(ch)) ? _findHazardEnemyId(hz) : null;
    if (hostileEnemyId && p && p.hp > 0) {
      var foeName = (hz && hz.npc && hz.npc.name) || (hz && hz.title) || 'Inimigos';
      _vRender({
        npc: (hz && hz.npc) || null,
        script: scriptLines,
        choices: [
          { id: 'jrn_hostile_fight', label: '⚔ Enfrentar ' + foeName, enemyId: hostileEnemyId, isCombat: true },
          { id: 'jrn_hostile_flee', label: '▸ Romper em fuga desesperada', isFlee: true }
        ],
        inline: true,
        onChoice: function (c) {
          if (c && c.id === 'jrn_hostile_fight') {
            _triggerHazardCombat(hz, { enemyId: hostileEnemyId });
          } else {
            _renderHostileFleeEscape(hz, hostileEnemyId, foeName);
          }
        }
      });
      return;
    }

    _renderContinue(scriptLines, (hz && hz.npc) || null);
  }

  function _arrive() {
    var j = _j; if (!j) return;
    var cb = j.opts.onArrive, biome = j.biome, dn = j.displayName;
    var p = _player();
    var meta = {
      weather: j.weather || null,
      conditions: (p && p.conditions) || []
    };
    _log('journey complete -> onArrive(' + biome + ', weather=' + meta.weather + ')');
    _close();
    if (typeof cb === 'function') { try { cb(biome, dn, meta); } catch (e) {} }
  }

  function _close() {
    try { if (global.vEncounter && typeof global.vEncounter.close === 'function') global.vEncounter.close(); } catch (e) {}
    _j = null;
  }

  global.JourneyRunner = {
    start: start,
    close: _close,
    isActive: function () { return !!_j; }
  };
})(typeof window !== 'undefined' ? window : this);
