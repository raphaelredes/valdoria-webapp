/* ============================================================================
 * encounter-popup.js — PADRAO_ALDRIC dialogue engine (shared canonical)
 * ============================================================================
 *
 * Source canonical: simuladores/banco-cofre-final.html linhas 1324-1853.
 * Extraído nesta sessão (#13) pra ser reusável por TODOS os renderers
 * de estabelecimento em cidade/index.html (Task #23 centralização).
 *
 * MAPA_IA — navegação rápida:
 *   ~80   _ensureOverlay() — cria #encounter-overlay no DOM se ainda não existe
 *   ~170  _groupScriptIntoPages(script) — paginação canonical (2 estrofes / 10 linhas)
 *   ~160  _splitIntoSentences(text) — quebra por .!? pra typewriter por frase
 *   ~200  _typewriter(el, text, charMs, onDone) — char-by-char com pausa em <i>
 *   ~310  _sanitizeDialogueHTML(html) — whitelist REAL (#88): escape + i/em/b/strong/br/u/s/code
 *   ~325  _SKILL_LABEL_PT + _skillLabelPT(s) — keys EN → PT-BR no badge de CD
 *   ~490  _buildRewardBlockEl(line) — bloco RECOMPENSA épico (gold/xp/item WebP)
 *   ~530  _buildCharacterSheetEl(line) — bloco FICHA DE PERSONAGEM épico (FASE 5, retrato+stats, DOM-safe)
 *   ~700  _openItemDetailDialog/_buildChoiceItemThumb (item I) — thumb+detalhe de COMPRA
 *   ~390  openChoices(choices, opts) — sub-overlay AAA (badge CD, label fallback, thumb item)
 *   ~500  vEncounter.render(dialogue) — entry principal (check_hint preproc #88)
 *   ~720  renderPage(idx) — linhas narration/speech/dm + GUARD anti speaker-key (#88)
 *   ~960  renderActions() — choices (fallback Fechar se vazio #88) + cb dispatch
 *   ~1090 vEncounter.close() / vEncounter.isOpen()
 *
 * Doc canonical:
 *   memory/feedback_centralize_in_canonical_webapps.md (porting pattern)
 *   simuladores/banco-cofre-final.html (mockup source)
 *
 * USO em renderer (após carregar shared/svc-interactions.js + shared/dice-3d.js):
 *
 *   var SERVICE_DIALOGUES_BANK = {
 *     deposit: {
 *       npc: { name: 'Aldwin de Tholram', desc: 'Banqueiro · Casa de Tholram',
 *              portrait: '../shared/img/npcs/banqueiro.webp' },
 *       script: [ { type:'narration', text:'...' }, { type:'speech', speaker:'Aldwin', text:'...' } ],
 *       choices: [ { id:'pay', label:'Pagar', cb:'pay-confirm', renownDelta: +1 } ]
 *     }
 *   };
 *
 *   vEncounter.render(SERVICE_DIALOGUES_BANK.deposit, { dialogues: SERVICE_DIALOGUES_BANK });
 *
 * cb patterns reconhecidos (delegated to svc-interactions._dispatchSvcChoice):
 *   - 'close'                            → fecha overlay
 *   - 'dice:<ability>:<dc>:<mod>'        → skill check Dice3D
 *   - 'opinion-*'                        → reação NPC + Renown delta
 *   - '*-confirm'                        → purchase confirm + Renown delta
 *   - 'cascade:<targetNpc>:<dialogueId>' → NPC Living cascade
 *   - 'memory:<key>:<value>'             → grava NPC memory
 *   - 'visit:<topic>'                    → marca visita
 *   - <id de outro dialogue em dialogues> → chain (re-renderiza)
 *
 * ============================================================================ */

(function(){
  'use strict';

  var OVERLAY_ID = 'encounter-overlay';
  var _currentRenderState = null;

  /* ============================================================================
   * BANIMENTO PERMANENTE DE EMOJIS EM NARRATIVAS E UI (Ordem do Usuário 2026-10)
   * Ambientação dark medieval rígida D&D 5e. Remove pictográficos coloridos,
   * emotes de rosto, criaturas, fantasmas e objetos coloridos de narrações, falas,
   * escolhas, títulos e modais, preservando glifos tipográficos monocromáticos
   * universais (✓ ✗ → ← ◆ ◇ · • … ▸ ▾ ■ □ ● ○).
   * ============================================================================ */
  var _BANNED_EMOJI_RE = /[\uD83C-\uDBFF\uDC00-\uDFFF\u2600-\u26FF\u2700-\u27BF\u2B50-\u2B55\uFE0F]/g;
  function _stripEmojis(str) {
    if (!str) return '';
    return String(str).replace(_BANNED_EMOJI_RE, function(m) {
      if (m === '✓' || m === '✔' || m === '✕' || m === '✖' || m === '✗' ||
          m === '◆' || m === '◇' || m === '·' || m === '•' || m === '…' ||
          m === '▸' || m === '▾' || m === '■' || m === '□' || m === '●' || m === '○') {
        return m;
      }
      return '';
    }).replace(/\s{2,}/g, ' ');
  }

  function _stripMetaStageSpoilers(s) {
    if (!s) return '';
    return String(s)
      .replace(/\b(?:Etapa|Fase|Estágio|Estagio|Passo|Parte)\s*\d+(?:\s*\/\s*\d+)?\s*(?:[·:\-–—]\s*)?/gi, '')
      .replace(/\b(?:Puxar\s+Assunto|Sondagem\s+Inicial|Decisão)\s*(?:[·:\-–—]\s*)?/gi, '')
      .replace(/\s*\((?:Explicação|Explicacao|Decisão|Decisao|Sondagem|Introdução|Relembrar)\)/gi, '')
      .replace(/^\s*[·:\-–—]+\s*|\s*[·:\-–—]+\s*$/g, '')
      .trim();
  }

  /* Ordem do Usuário 2026-10: Sanitização canônica de falas/quotes de escolhas.
     Remove pontuação redundante (travessão '—', dashes, aspas duplicadas ou aninhadas)
     que causava o erro de aparecer '“— "' antes ou '."”' depois da fala nos cards de escolha. */
  function _cleanSpeechText(raw) {
    if (!raw) return '';
    var s = _stripEmojis(String(raw).trim());
    // Remove marcações de CD/perícia que possam estar grudadas no final ou início da fala (evita quebra de aspas)
    s = s.replace(/\s*\[[^\]]*(?:CD\s*\d+|\d+\s*CD)[^\]]*\]\s*/gi, ' ').trim();
    var prev = '';
    while (s && s !== prev) {
      prev = s;
      // Remove travessões ou traços iniciais (comum em roteiros de diálogo)
      s = s.replace(/^[—–-]+\s*/, '');
      // Remove aspas externas pareadas ("...", “...”, '...', «...»)
      if ((s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') ||
          (s.charAt(0) === '“' && s.charAt(s.length - 1) === '”') ||
          (s.charAt(0) === '«' && s.charAt(s.length - 1) === '»') ||
          (s.charAt(0) === '\'' && s.charAt(s.length - 1) === '\'')) {
        s = s.slice(1, -1).trim();
      }
      // Remove aspas ou traços órfãos no início ou no fim
      s = s.replace(/^[“"«'\s]+/, '').replace(/[”"»'\s]+$/, '');
      s = s.replace(/^[—–-]+\s*/, '').replace(/[—–-]+\s*$/, '');
      s = s.trim();
    }
    return s;
  }

  /* PADRAO_LOCAIS #2 & Ordem do Usuário 2026-10: fallback de retrato.
     Se a imagem falhar (404/rede), substitui imediatamente pelo Medalhão Dourado
     de Diálogo de Valdoria (/shared/img/ui/dialogo.webp), preservando a imersão. */
  var _ENC_IMG_ONERR = "onerror=\"this.onerror=null;this.src='/shared/img/ui/dialogo.webp';\"";

  var _DEAD_CLASS_NPC_PORTRAIT_RE = /\/shared\/img\/npcs\/(?:guerreiro|clerigo|mago|ladino|paladino|barbaro|bardo|patrulheiro|bruxo|druida|monge|feiticeiro)(?:_portrait)?\.webp$/i;
  function _normalizePortraitPath(p) {
    if (!p || typeof p !== 'string') return p;
    var trimmed = p.trim();
    if (_DEAD_CLASS_NPC_PORTRAIT_RE.test(trimmed)) return '';
    if (trimmed.indexOf('../valdoria-webapp/') === 0) {
      if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
        return trimmed;
      }
      return trimmed.replace(/^\.\.\/valdoria-webapp\//, '/');
    }
    if (trimmed.indexOf('../shared/') === 0) {
      if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
        var _href = String(window.location.href || '');
        if (_href.indexOf('/simuladores/') >= 0) {
          return '../valdoria-webapp/shared/' + trimmed.slice('../shared/'.length);
        }
        return trimmed;
      }
      return '/shared/' + trimmed.slice('../shared/'.length);
    }
    return trimmed;
  }

  /* Ordem do Usuário 2026-10: SISTEMA DE RETRATO DEDICADO & IDENTIDADE TEMÁTICA DE VALDORIA.
     Quando um diálogo ou narrativa não possui imagem oficial explícita nos dados, este resolver
     identifica o NPC pelo nome oficial (consultando os registros globais do jogo) ou pela sua
     classe/arquétipo de fantasia D&D 5e, garantindo que NENHUM NPC fique sem retrato ou com medalhão genérico. */
  function _resolveGenericEncounterPortrait(name, desc) {
    var rawName = String(name || '').trim();
    if (rawName && typeof window !== 'undefined') {
      if (typeof window._npcPortraitByName === 'function') {
        try {
          var p1 = window._npcPortraitByName(rawName);
          if (p1 && String(p1).indexOf('ui/dialogo.webp') < 0) return _normalizePortraitPath(p1);
        } catch (_e1) {}
      }
      if (typeof window._discoverySpeakerPortrait === 'function') {
        try {
          var p2 = window._discoverySpeakerPortrait(rawName);
          if (p2 && String(p2).indexOf('ui/dialogo.webp') < 0) return _normalizePortraitPath(p2);
        } catch (_e2) {}
      }
    }

    if (rawName && _isActivePlayerName(rawName)) {
      return _resolvePlayerPortrait(_getActivePlayerObj());
    }
    var normOnlyName = rawName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    var s = String((name || '') + ' ' + (desc || '')).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var hasTok = function (tok) {
      return new RegExp('(?:^|[^a-z0-9])' + tok + '(?:$|[^a-z0-9])').test(s);
    };

    // 1. Mapeamento por Personagens Conhecidos de Valdoria (sempre antes da taxonomia genérica):
    if (s.indexOf('braun') >= 0) return '/shared/img/npcs/braun-batedor.webp';
    if (s.indexOf('aldric') >= 0 || s.indexOf('joran') >= 0) return '/shared/img/npcs/guarda-aldric.webp';
    if (s.indexOf('brevon') >= 0) return '/shared/img/npcs/padre-brevon.webp';
    if (s.indexOf('aldwynn') >= 0) return '/shared/img/npcs/padre-aldwynn.webp';
    if (s.indexOf('hadric') >= 0) return '/shared/img/npcs/hadric-cacador.webp';
    if (s.indexOf('malakor') >= 0) return '/shared/img/npcs/malakor-livreiro.webp';
    if (s.indexOf('tavira') >= 0) return '/shared/img/npcs/mestra-tavira.webp';
    if (s.indexOf('miriana') >= 0) return '/shared/img/npcs/mestra-miriana.webp';
    if (s.indexOf('lyana') >= 0) return '/shared/img/npcs/lyana-herbalista.webp';
    if (s.indexOf('elara') >= 0) return '/shared/img/npcs/irma-elara.webp';
    if (hasTok('theron') && (normOnlyName === 'theron' || s.indexOf('acolito') >= 0 || s.indexOf('novico') >= 0 || s.indexOf('templo') >= 0 || s.indexOf('altar') >= 0)) {
      return '/shared/img/npcs/acolito-theron.webp';
    }
    if (s.indexOf('miriel') >= 0) return '/shared/img/npcs/sacerdotisa-miriel.webp';
    if (s.indexOf('corvus') >= 0) {
      if (s.indexOf('dedos ageis') >= 0 || s.indexOf('ladin') >= 0 || s.indexOf('ladro') >= 0) return '/shared/img/npcs/corvus-ladino.webp';
      if (s.indexOf('livreir') >= 0) return '/shared/img/npcs/corvus-livreiro.webp';
      return '/shared/img/merchants/corvus-veltharion.webp';
    }
    if (s.indexOf('tibor') >= 0) return '/shared/img/npcs/tibor-provedor.webp';
    if (s.indexOf('garlen') >= 0) return '/shared/img/merchants/garlen.webp';
    if (s.indexOf('vorhan') >= 0) return '/shared/img/npcs/mestre-vorhan.webp';
    if (s.indexOf('garrick') >= 0) return '/shared/img/npcs/mestre-garrick.webp';
    if (s.indexOf('thessil') >= 0) return '/shared/img/npcs/mestre-thessil.webp';
    if (s.indexOf('eirik') >= 0) return '/shared/img/npcs/eirik-escriba.webp';
    if (s.indexOf('bjorn') >= 0) return '/shared/img/merchants/bjorn-anao.webp';
    if (s.indexOf('martha') >= 0) return '/shared/img/npcs/martha.webp';
    if (s.indexOf('durgan') >= 0) return '/shared/img/npcs/durgan.webp';
    if (s.indexOf('thorne') >= 0) return '/shared/img/merchants/thorne.webp';
    if (s.indexOf('mirena') >= 0) return '/shared/img/merchants/mirena.webp';
    if (s.indexOf('velithra') >= 0) return '/shared/img/merchants/velithra.webp';
    if (s.indexOf('krom') >= 0) return '/shared/img/npcs/krom-mercenario.webp';
    if (s.indexOf('torvin') >= 0) return '/shared/img/npcs/torvin-trabalhador.webp';
    if (s.indexOf('aldenmar') >= 0 || s.indexOf('aldwin') >= 0) return '/shared/img/npcs/aldenmar-banqueiro.webp';
    if (s.indexOf('quinto') >= 0) return '/shared/img/npcs/quinto-queijeiro.webp';
    if (hasTok('nila')) return '/shared/img/npcs/nila-alquimista.webp';
    if (hasTok('orion')) return '/shared/img/npcs/orion-livreiro.webp';
    if (hasTok('gep')) return '/shared/img/npcs/gep-brinquedeiro.webp';
    if (hasTok('ruby')) return '/shared/img/npcs/ruby-joalheira.webp';
    if (s.indexOf('varneth') >= 0) return '/shared/img/npcs/varneth-cartografo.webp';
    if (s.indexOf('marilia') >= 0) return '/shared/img/npcs/marilia-fruteira.webp';
    if (s.indexOf('bertran') >= 0) return '/shared/img/npcs/bertran-pregador.webp';
    if (s.indexOf('wrenna') >= 0) return '/shared/img/adventurers/adv_027.webp';
    if (hasTok('selene') || hasTok('selena')) {
      if (s.indexOf('estudios') >= 0 || s.indexOf('pantano') >= 0 || s.indexOf('planar') >= 0 || s.indexOf('nevoa') >= 0 || s.indexOf('veu') >= 0 || s.indexOf('fenda') >= 0) {
        return '/shared/img/npcs/selene-estudiosa.webp';
      }
      return '/shared/img/adventurers/selene-cleriga.webp';
    }
    if (hasTok('isolde')) {
      if (s.indexOf('viajante') >= 0 || s.indexOf('bussola') >= 0 || s.indexOf('mapa') >= 0) return '/shared/img/npcs/isolde-viajante.webp';
      return '/shared/img/adventurers/isolde-paladina.webp';
    }
    if (hasTok('thorgar')) {
      if (s.indexOf('furia') >= 0 || s.indexOf('gelo') >= 0 || s.indexOf('barbar') >= 0) return '/shared/img/adventurers/thorgar-furia-do-gelo.webp';
      return '/shared/img/npcs/thorgar-brandhelm.webp';
    }
    if (hasTok('lyra')) {
      if (s.indexOf('silvershade') >= 0 || s.indexOf('ladin') >= 0 || s.indexOf('sombra') >= 0) return '/shared/img/adventurers/lyra-silvershade.webp';
      if (s.indexOf('herbal') >= 0) return '/shared/img/npcs/lyana-herbalista.webp';
      if (s.indexOf('costur') >= 0) return '/shared/img/npcs/lyra-costureira.webp';
      return '/shared/img/npcs/lyra-bardisa.webp';
    }
    if (s.indexOf('kaelen da guarda') >= 0 || (hasTok('kaelen') && s.indexOf('anciao') < 0 && s.indexOf('refugiad') < 0)) {
      return '/shared/img/adventurers/kaelen-guarda.webp';
    }
    if (hasTok('kaelith')) return '/shared/img/adventurers/kaelith-raiz-verde.webp';
    if (s.indexOf('jovem kael') >= 0) return '/shared/img/npcs/brenn-aprendiz.webp';
    if (hasTok('kael')) return '/shared/img/adventurers/kael-patrulheiro.webp';
    if (s.indexOf('ignis cinzento') >= 0 || (hasTok('ignis') && (s.indexOf('feiticeir') >= 0 || s.indexOf('cinz') >= 0))) {
      return '/shared/img/adventurers/ignis-cinzento.webp';
    }
    if (hasTok('teren')) return '/shared/img/adventurers/teren-guerreiro.webp';
    if (hasTok('aldor')) return '/shared/img/adventurers/aldor-mago.webp';
    if (hasTok('clarim')) return '/shared/img/adventurers/clarim-bardo.webp';
    if (hasTok('rurik')) return '/shared/img/adventurers/rurik-barbaro.webp';
    if (hasTok('liora')) return '/shared/img/adventurers/liora-druida.webp';
    if (hasTok('zenn')) return '/shared/img/adventurers/zenn-monge.webp';
    if (hasTok('nyx')) return '/shared/img/adventurers/nyx-feiticeiro.webp';
    if (hasTok('mael')) return '/shared/img/adventurers/mael-bruxo.webp';
    if (hasTok('goran')) return '/shared/img/adventurers/goran-martelo-de-ferro.webp';
    if (hasTok('vespera')) return '/shared/img/adventurers/vespera-oakhaven.webp';
    if (hasTok('rook')) return '/shared/img/adventurers/rook-das-sombras.webp';
    if (hasTok('dorian')) return '/shared/img/adventurers/irmao-dorian.webp';
    if (hasTok('finnigan')) return '/shared/img/adventurers/finnigan-rapsodo.webp';
    if (hasTok('morwenna')) return '/shared/img/adventurers/morwenna-das-brumas.webp';
    if (hasTok('zephyr')) return '/shared/img/adventurers/mestre-zephyr.webp';

    // 2. Taxonomia Temática por Papel e Profissão de Fantasia D&D 5e:
    if (s.indexOf('forasteir') >= 0) {
      return '/shared/img/npcs/plaza/square_wanderer.webp';
    }
    // Batedor / Patrulheiro / Rastreador / Guia / Caçador / Veterano
    if (s.indexOf('batedor') >= 0 || s.indexOf('patrulh') >= 0 || s.indexOf('rastreador') >= 0 ||
        s.indexOf('guia') >= 0 || s.indexOf('cacador') >= 0 || s.indexOf('veteran') >= 0) {
      return '/shared/img/npcs/braun-batedor.webp';
    }
    // Guarda / Sentinela / Vigia / Soldado / Miliciano / Portão / Patrulha
    if (s.indexOf('guarda') >= 0 || s.indexOf('sentinela') >= 0 || s.indexOf('vigia') >= 0 ||
        s.indexOf('vigilia') >= 0 || s.indexOf('soldado') >= 0 || s.indexOf('miliciano') >= 0 ||
        s.indexOf('capitao') >= 0 || s.indexOf('patrulha') >= 0) {
      return '/shared/img/npcs/guarda-aldric.webp';
    }
    // Jovem / Viela / Garoto / Menino / Moleque / Punguista / Batedor de Carteira / Trombadinha / Ladrão
    if (s.indexOf('jovem') >= 0 || s.indexOf('viela') >= 0 || s.indexOf('moleque') >= 0 ||
        s.indexOf('punguista') >= 0 || s.indexOf('carteira') >= 0 || s.indexOf('ladrao') >= 0 ||
        s.indexOf('trombadinha') >= 0 || s.indexOf('menino') >= 0 || s.indexOf('garoto') >= 0) {
      return '/shared/img/npcs/plaza/batedor_carteira.webp';
    }
    // Bardo / Trovador / Músico / Menestrel / Cantilena / Poeta / Alaúde
    if (s.indexOf('bardo') >= 0 || s.indexOf('trovador') >= 0 || s.indexOf('musico') >= 0 ||
        s.indexOf('menestrel') >= 0 || s.indexOf('poeta') >= 0 || s.indexOf('cantor') >= 0) {
      return '/shared/img/npcs/plaza/bardo_praca.webp';
    }
    // Clérigo / Sacerdote / Padre / Irmã / Irmão / Acólito / Monge / Templo / Prelado / Altar / Nicho
    if (s.indexOf('clerig') >= 0 || s.indexOf('sacerdot') >= 0 || hasTok('padre') ||
        hasTok('irma') || hasTok('irmao') || hasTok('acolito') || hasTok('monge') ||
        hasTok('templo') || s.indexOf('devot') >= 0 || s.indexOf('santuar') >= 0 ||
        hasTok('nicho') || hasTok('votivo') || hasTok('reliquia')) {
      if (s.indexOf('cleriga') >= 0 || s.indexOf('sacerdotisa') >= 0 || (hasTok('irma') && !hasTok('irmao'))) {
        return '/shared/img/npcs/sacerdotisa-miriel.webp';
      }
      return '/shared/img/npcs/padre-brevon.webp';
    }
    // Mercador / Comerciante / Vendedor / Feirante / Tendista / Fruteira / Negociante
    if (s.indexOf('mercador') >= 0 || s.indexOf('comerciante') >= 0 || s.indexOf('vendedor') >= 0 ||
        s.indexOf('feirante') >= 0 || s.indexOf('tendista') >= 0 || s.indexOf('fruteir') >= 0 ||
        s.indexOf('negociante') >= 0 || s.indexOf('cambista') >= 0 || s.indexOf('banqueiro') >= 0) {
      return '/shared/img/npcs/mercador-apressado.webp';
    }
    // Ferreiro / Armeiro / Forjador / Artífice / Ferreiro da Praça
    if (s.indexOf('ferreir') >= 0 || s.indexOf('forja') >= 0 || s.indexOf('armeiro') >= 0 ||
        s.indexOf('artifice') >= 0) {
      return '/shared/img/npcs/durgan.webp';
    }
    // Estalajadeiro / Taberneiro / Taverneiro / Cervejeiro / Queijeiro / Cozinheiro
    if (s.indexOf('estalajad') >= 0 || s.indexOf('taberneir') >= 0 || s.indexOf('taverneir') >= 0 ||
        s.indexOf('cervejeir') >= 0 || s.indexOf('cozinheir') >= 0 || s.indexOf('atendente') >= 0) {
      return '/shared/img/npcs/martha.webp';
    }
    // Mago / Escriba / Feiticeiro / Arcano / Alquimista / Ervanária / Erborista
    if (s.indexOf('mago') >= 0 || s.indexOf('escriba') >= 0 || s.indexOf('feiticeir') >= 0 ||
        s.indexOf('arcano') >= 0 || s.indexOf('alquimist') >= 0 || s.indexOf('herbalist') >= 0 ||
        s.indexOf('ervanar') >= 0) {
      return '/shared/img/npcs/malakor-livreiro.webp';
    }
    // Mercenário / Gladiador / Guerreiro / Lutador / Duelista
    if (s.indexOf('mercenar') >= 0 || s.indexOf('gladiador') >= 0 || s.indexOf('guerreir') >= 0 ||
        s.indexOf('lutador') >= 0 || s.indexOf('duelista') >= 0) {
      return '/shared/img/npcs/krom-mercenario.webp';
    }

    // 3. Objetos / Documentos / Itens Narrativos:
    // Pergaminho / Manuscrito / Carta / Edital / Decreto / Leitura / Mapa Antigo
    if (hasTok('pergaminho') || hasTok('lendo') || hasTok('carta') ||
        hasTok('edital') || hasTok('manuscrito') || hasTok('decreto') ||
        hasTok('missiva') || hasTok('mensagem') || hasTok('registro') ||
        hasTok('aviso')) {
      return '/shared/img/items/pergaminho-antigo.webp';
    }
    // Livro / Tomo / Compêndio / Códex / Arquivos / Crônicas / Sabedoria Arcana
    if (s.indexOf('compendio') >= 0 || s.indexOf('livro') >= 0 ||
        s.indexOf('tomo') >= 0 || s.indexOf('codex') >= 0 ||
        s.indexOf('cronica') >= 0 || s.indexOf('arquivo') >= 0 ||
        s.indexOf('biblioteca') >= 0) {
      return '/shared/img/levelup/subclasses/lore.webp';
    }
    // Mistério / Sussurro / Voz Oculta / Sombra / Vulto / Enigma / Ruínas / Presença Oculta
    if (s.indexOf('misteri') >= 0 || s.indexOf('sussurr') >= 0 ||
        s.indexOf('voz oculta') >= 0 || s.indexOf('sombra') >= 0 || s.indexOf('vulto') >= 0 ||
        s.indexOf('enigma') >= 0 || s.indexOf('ocult') >= 0 || s.indexOf('desconhecid') >= 0 ||
        s.indexOf('estranh') >= 0 || s.indexOf('ruina') >= 0) {
      return '/shared/img/npcs/sussurrador-misterioso.webp';
    }
    // Você / Aventureiro / Monólogo Interior / Reflexão / Pensamento
    if (hasTok('voce') || hasTok('pensamento') ||
        s.indexOf('reflex') >= 0 || hasTok('mente') || hasTok('monologo')) {
      return '/shared/img/npcs/plaza/square_wanderer.webp';
    }

    // 3.5. Locais e Brasões Canônicos da Cidade (Ordem do Usuário 2026-10):
    if (s.indexOf('taverna') >= 0 || s.indexOf('javali') >= 0) return '/shared/img/taverna/javali-negro-crest.webp';
    if (s.indexOf('estalagem') >= 0 || s.indexOf('hospedaria') >= 0 || s.indexOf('pena-dourada') >= 0) return '/shared/img/estalagem/estalagem-crest.webp';
    if (s.indexOf('mercado') >= 0) return '/shared/img/mercado/mercado-crest.webp';
    if (s.indexOf('templo') >= 0) return '/shared/img/templo/templo-crest.webp';
    if (s.indexOf('guilda') >= 0) return '/shared/img/guilda/guilda-crest.webp';
    if (s.indexOf('arena') >= 0 || s.indexOf('coliseu') >= 0) return '/shared/img/arena/arena-crest.webp';
    if (s.indexOf('oficina') >= 0 || s.indexOf('forja') >= 0) return '/shared/img/oficina/oficina-crest.webp';
    if (s.indexOf('runas') >= 0 || s.indexOf('escriba') >= 0) return '/shared/img/runas/runas-crest.webp';
    if (s.indexOf('banco') >= 0) return '/shared/img/banco/banco-crest.webp';
    if (s.indexOf('portao') >= 0 || s.indexOf('portoes') >= 0) return '/shared/img/portoes/portoes-crest.webp';
    if (s.indexOf('beco') >= 0 || s.indexOf('sombras') >= 0) return '/shared/img/city/beco-banner.webp';
    if (s.indexOf('praca') >= 0 || s.indexOf('praça') >= 0) return '/shared/img/city/praca-banner.webp';

    // 3.8. Termos Abstratos, Títulos Genéricos de Evento, Ações da Comitiva e Instrumentos (NUNCA associar a NPC fantasma):
    if (s.indexOf('navega') >= 0 || s.indexOf('orienta') >= 0 || s.indexOf('bussola') >= 0 ||
        s.indexOf('cartograf') >= 0 || s.indexOf('mente agucad') >= 0 || s.indexOf('mente agud') >= 0 ||
        s.indexOf('comitiva') >= 0 || s.indexOf('marcha') >= 0 || s.indexOf('expedicao') >= 0 ||
        normOnlyName === 'descoberta' || normOnlyName === 'acontecimento' ||
        normOnlyName === 'encontro no ermo' || normOnlyName === 'ameaca no caminho' ||
        normOnlyName === 'perigo iminente' || normOnlyName === 'presenca suspeita' ||
        normOnlyName === 'rastro misterioso' || normOnlyName === 'ecos do passado' ||
        normOnlyName === 'refugio provisorio' || normOnlyName === 'chegada ao destino' ||
        normOnlyName === 'coleta nos ermos') {
      return null;
    }

    // 4. Fallback Temático de Fantasia: Sempre apresentar uma figura viva de Valdoria
    return '/shared/img/npcs/plaza/square_wanderer.webp';
  }

  /* A3.7 (#90): NORMALIZADOR canônico do shape de NPC de diálogo (vNpc).
     3 shapes coexistem nos dados: (1) string-key resolvida contra
     RECURRING_NPCS (cidade); (2) objeto contrato deste motor {name, desc,
     portrait:URL, portraitHTML:html}; (3) objeto do registry da cidade com
     semântica INVERTIDA (portrait='ic-*' ícone heráldico; portraitImg=URL).
     O render normaliza AQUI (choke-point único) — bug real: o Porão
     (PADRAO_SERVIDOR) mandava portraitImg e o retrato da Martha NÃO
     renderizava. Datasets NÃO foram renomeados de propósito (111 literais +
     18 consumidores legados leem os campos antigos). Regras:
       - portraitImg (URL real) VENCE → vira portrait (lightbox funciona);
       - portrait com cara de ícone ('ic-*') resolve para retrato temático
         de identidade do jogo e só degrada para HTML se não houver;
       - se não houver retrato, atribui o retrato de mistério/identidade canônico;
       - objeto já canônico passa intacto (idempotente). */
  var _NPC_ICON_RE = /^ic-[\w-]+$/;
  function _vNpcResolve(raw, opts) {
    if (!raw) return null;
    if (typeof raw === 'string') {
      var reg = (opts && opts.npcRegistry) || window.RECURRING_NPCS || null;
      var hit = reg ? reg[raw] : null;
      if (!hit) {
        try { console.error('[ENC] vNpc: NPC key não resolvida: ' + raw); } catch (_e) {}
        return null;
      }
      var o = _vNpcResolve(hit, opts);
      if (o && !o.id) o.id = raw;
      return o;
    }
    if (typeof raw !== 'object') return null;
    var out = {};
    for (var k in raw) {
      if (Object.prototype.hasOwnProperty.call(raw, k)) out[k] = raw[k];
    }
    if (out.portraitImg) {
      out.portrait = _normalizePortraitPath(out.portraitImg);
    } else if (out.portrait && _NPC_ICON_RE.test(String(out.portrait))) {
      var thematicPortrait = _resolveGenericEncounterPortrait(out.name, out.desc);
      if (thematicPortrait) {
        out.portrait = _normalizePortraitPath(thematicPortrait);
      } else if (!out.portraitHTML && typeof window._heralIco === 'function') {
        try { out.portraitHTML = window._heralIco(out.portrait); } catch (_eIco) {}
        out.portrait = '';
      }
    } else if (!out.portrait) {
      out.portrait = _normalizePortraitPath(_resolveGenericEncounterPortrait(out.name, out.desc));
    } else {
      out.portrait = _normalizePortraitPath(out.portrait);
      if (!out.portrait) {
        out.portrait = _normalizePortraitPath(_resolveGenericEncounterPortrait(out.name, out.desc));
      }
    }
    var _nChk = String(out.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    if ((_nChk === 'descoberta' || _nChk === 'acontecimento' || _nChk === 'ecos do passado' || _nChk === 'refugio provisorio')
        && /(?:^|\/)(?:aldeao|square_wanderer)\.webp$/i.test(String(out.portrait || ''))) {
      out.portrait = _normalizePortraitPath('/shared/img/ui/compendio.webp');
    }
    return out;
  }
  // API pública: adapter da cidade / svc / exploração podem delegar em vez de
  // reimplementar a tradução (resolve aceita string-key OU objeto).
  window.vNpc = { resolve: _vNpcResolve };

  /* Sessão #72 (user, IMMUTABLE): nas ESCOLHAS DE AÇÃO de TODOS os diálogos, o
     custo em moeda DEVE usar o desenho da Valdorita (ícone), nunca "Valdoritas"
     por extenso. Só a FALA/narrativa do NPC (enc-line) pode usar "valdoritas" por
     extenso em ocasiões raras. _coinify converte "<n> Valdoritas/Valdorita/V" no
     ícone — aplicado SOMENTE em labels de choice (não em speech/narration). */
  var _VCOIN = '<span class="vi vi-coin sm" aria-label="Valdoritas"></span>';
  function _coinify(s) {
    if (window.vCoin && typeof window.vCoin.coinify === 'function') {
      return window.vCoin.coinify(s);
    }
    return String(s == null ? '' : s)
      .replace(/(\d+)\s*[Vv]aldoritas?\b/g, '$1 ' + _VCOIN)
      .replace(/(\d+)\s*V\b(?![a-zA-Z])/g, '$1 ' + _VCOIN);
  }

  /* Suporte a flexão gramatical por gênero {masc|fem} ou {masc|fem|neut} */
  function _resolveGenderTokens(text, gender) {
    if (!text || typeof text !== 'string') return text || '';
    var g = String(gender || '').trim().toLowerCase();
    var isFem = (g === 'f' || g === 'female' || g === 'fem' || g === 'mulher' || g === 'feminino');
    return text.replace(/\{([^{}|]+)\|([^{}|]+)(?:\|([^{}|]+))?\}/g, function(match, m, f, n) {
      if (isFem) return f;
      return m;
    });
  }

  /* task #69 (2026-05-20) — MIGRATION HTML <dialog> element.
     Pesquisa em 4 fontes (MDN, caniuse 95.48%, LogRocket, dev.to) confirma
     <dialog> + showModal() é solução definitiva pra z-index conflicts.
     Browser support 95.48% (Chrome 37+, Safari 15.4+, FF 98+, Edge 79+).
     Telegram WebView (Chromium) suporta. Top-layer rendering elimina
     conflicts estruturalmente. Mantém API pública compatível. */
  function _ensureOverlay() {
    var ov = document.getElementById(OVERLAY_ID);
    var _oldEv3d = ov && ov.querySelector('#venc-view-3d-btn');
    if (_oldEv3d && _oldEv3d.parentNode) _oldEv3d.parentNode.removeChild(_oldEv3d);
    var isNew = false;
    if (ov) {
      // Migration: if exists as <div> from old code, replace with <dialog>
      if (ov.tagName.toLowerCase() !== 'dialog') {
        var newOv = document.createElement('dialog');
        newOv.id = OVERLAY_ID;
        ov.parentNode.replaceChild(newOv, ov);
        ov = newOv;
        isNew = true;
      } else {
        return ov; // already migrated, listeners already attached
      }
    } else {
      ov = document.createElement('dialog');
      ov.id = OVERLAY_ID;
      document.body.appendChild(ov);
      isNew = true;
    }
    if (isNew) {
      // task #69: ESC key triggers cancel event → call our close() for clean
      // state teardown (stops active typewriters, clears _currentRenderState).
      // Without this, native <dialog> default close leaks running setTimeouts.
      ov.addEventListener('cancel', function(e) {
        e.preventDefault();
        close();
      });
      // task #69: defensive close listener — if dialog closes via any path
      // (programmatic .close(), ESC default fallback, etc.), ensure state cleanup.
      ov.addEventListener('close', function() {
        if (_currentRenderState && _currentRenderState.activeTypewriters) {
          _currentRenderState.activeTypewriters.forEach(function(tw){ try { tw.skip && tw.skip(); } catch(e){} });
        }
        _currentRenderState = null;
      });
    }
    return ov;
  }

  /* task #69: helpers pra mudar entre <dialog> API e classList (backward compat).
     showOverlay/closeOverlay usam .showModal()/.close() nativos quando dialog,
     fallback pra classList.add('active')/.remove('active') pra elementos antigos.
     IMPORTANTE — REGRESSION GUARD (revisão task #69):
     cidade/index.html line ~49748 injeta inline <style id="encounter-style"> com
     `#encounter-overlay { display:flex }` HARDCODED, SEM [open]/.active selector.
     Esse inline CSS é parseado DEPOIS do shared encounter-popup.css → mesma
     specificity, cascade ordering vence → legacy CSS ganha. Sem força bruta
     via inline style.display='none', o dialog ficaria visível mesmo após close()
     (sem [open], legacy CSS ainda diz display:flex). _closeOverlay agora SEMPRE
     força display:none via inline style (specificity inline > qualquer CSS). */
  function _showOverlay(ov) {
    if (!ov) return;
    // Clear inline 'none' from previous close (deixa CSS [open] rule kick in)
    ov.style.display = '';
    if (ov.tagName.toLowerCase() === 'dialog' && typeof ov.showModal === 'function') {
      try { if (!ov.open) ov.showModal(); }
      catch(e) { ov.classList.add('active'); ov.style.display = 'flex'; } // fallback
    } else {
      ov.classList.add('active');
    }
  }
  function _closeOverlay(ov) {
    if (!ov) return;
    if (ov.tagName.toLowerCase() === 'dialog' && typeof ov.close === 'function') {
      try { if (ov.open) ov.close(); } catch(e){}
    }
    ov.classList.remove('active'); // sempre remove .active pra compat
    // FORCE hide via inline style — overrides legacy inline CSS hardcoded display:flex
    // (cidade/index.html line ~49748 injects `#encounter-overlay { display:flex }`)
    ov.style.display = 'none';
  }
  function _isOverlayOpen(ov) {
    if (!ov) return false;
    if (ov.tagName.toLowerCase() === 'dialog') return !!ov.open;
    return ov.classList.contains('active');
  }

  /* Quebra texto em FRASES pra typewriter por sentence.
     Split por .!?: seguidos de espaço + capital/quote/tag. Preserva HTML tags. */
  function _splitIntoSentences(text) {
    if (!text) return [];
    var parts = text.split(/(?<=[.!?])\s+(?=["'<—A-ZÁÉÍÓÚÂÊÔÀÃÕÇ])/);
    return parts.map(function(s){ return s.trim(); }).filter(function(s){ return s.length > 0; });
  }

  /* Sistema de Histórico de Textos Vistos (Ordem do Usuário 2026-10):
     Evita repetição maçante de efeito de máquina de escrever para diálogos/narrativas
     que o jogador já leu anteriormente. Hashes compactos persistidos em localStorage. */
  var _SEEN_TEXTS_STORAGE_KEY = 'valdoria_seen_dialogues_v1';
  var _seenTextsSets = {};

  function _seenStorageKey(opts) {
    var cid = _resolveStorageCharId(opts);
    return cid ? (_SEEN_TEXTS_STORAGE_KEY + '_' + cid) : _SEEN_TEXTS_STORAGE_KEY;
  }

  function _normalizeTextForSeen(text) {
    if (!text) return '';
    return String(text)
      .replace(/<[^>]+>/g, '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function _dialogueTextHash(text) {
    var str = _normalizeTextForSeen(text);
    if (!str) return '';
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(31, h) + str.charCodeAt(i) | 0;
    }
    return (h >>> 0).toString(36);
  }

  function _getSeenTexts(opts) {
    var sk = _seenStorageKey(opts || (_activeEncounterInstance && _activeEncounterInstance.opts));
    if (_seenTextsSets[sk]) return _seenTextsSets[sk];
    try {
      var raw = localStorage.getItem(sk);
      var arr = raw ? JSON.parse(raw) : [];
      _seenTextsSets[sk] = new Set(Array.isArray(arr) ? arr : []);
    } catch (_e) {
      _seenTextsSets[sk] = new Set();
    }
    return _seenTextsSets[sk];
  }

  function _markTextSeen(text, opts) {
    var hash = _dialogueTextHash(text);
    if (!hash) return;
    var sk = _seenStorageKey(opts || (_activeEncounterInstance && _activeEncounterInstance.opts));
    var set = _getSeenTexts(opts);
    if (!set.has(hash)) {
      set.add(hash);
      try {
        var arr = Array.from(set);
        if (arr.length > 2000) arr = arr.slice(arr.length - 2000);
        localStorage.setItem(sk, JSON.stringify(arr));
      } catch (_e) {}
    }
  }

  function _isTextSeen(text, opts) {
    var hash = _dialogueTextHash(text);
    if (!hash) return false;
    return _getSeenTexts(opts).has(hash);
  }

  var _activeEncounterInstance = null;

  /* ============================================================================
   * PERSISTÊNCIA DE DIÁLOGOS, NARRATIVAS E ESCOLHAS (Ordem do Usuário 2026-10)
   * Garante que se o jogador fechar o jogo no meio de um diálogo, narrativa ou
   * seleção de escolhas, ao recarregar ou retornar, o diálogo seja restaurado
   * exatamente onde estava (mesmo personagem/NPC, página e escolhas).
   * ============================================================================ */
  var _ENCOUNTER_STORAGE_PREFIX = 'valdoria_active_encounter_';
  var _ENCOUNTER_MAX_AGE_MS = 48 * 60 * 60 * 1000; // 48 horas de validade
  var _choiceHandlers = {};

  function registerChoiceHandler(handlerType, fn) {
    if (typeof handlerType === 'string' && typeof fn === 'function') {
      _choiceHandlers[handlerType] = fn;
    }
  }

  function _resolveStorageCharId(opts) {
    var p = (opts && opts.player) || (typeof window !== 'undefined' ? (window.CURRENT_PLAYER || window.CITY_MOCK_PLAYER) : null);
    if (opts && opts.charId) return String(opts.charId);
    if (p && (p.char_id || p.id)) return String(p.char_id || p.id);
    if (typeof window !== 'undefined' && typeof window._charId === 'string' && window._charId) return window._charId;
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      try {
        var sp = new URLSearchParams(window.location.search);
        var qp = sp.get('char') || sp.get('char_id');
        if (qp) return qp;
      } catch (_) {}
    }
    return 'default';
  }

  function _getEncounterStorageKey(charId) {
    return _ENCOUNTER_STORAGE_PREFIX + (charId || 'default');
  }

  function _saveActiveState(dialogue, opts, currentPage) {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (opts && opts.transient) return;
    if (!dialogue || !dialogue.script) return;

    try {
      var charId = _resolveStorageCharId(opts);
      var key = _getEncounterStorageKey(charId);

      var serialized = {
        charId: charId,
        currentPage: typeof currentPage === 'number' ? currentPage : 0,
        dialogue: {
          npc: dialogue.npc ? {
            id: dialogue.npc.id || dialogue.npc.key || '',
            name: dialogue.npc.name || '',
            desc: dialogue.npc.desc || '',
            portrait: dialogue.npc.portrait || '',
            portraitHTML: dialogue.npc.portraitHTML || ''
          } : null,
          script: Array.isArray(dialogue.script) ? dialogue.script.map(function(s) {
            return Object.assign({}, s);
          }) : [],
          choices: Array.isArray(dialogue.choices) ? dialogue.choices.map(function(c) {
            return {
              id: c.id,
              label: c.label,
              desc: c.desc,
              cb: c.cb,
              icon: c.icon,
              dc: c.dc,
              skill: c.skill,
              stat: c.stat,
              cost: c.cost,
              renownDelta: c.renownDelta,
              screen: c.screen,
              node: c.node,
              isPrep: c.isPrep,
              requireConfirm: c.requireConfirm,
              _oneShot: c._oneShot,
              _forced: c._forced,
              _idx: c._idx
            };
          }) : [],
          title: dialogue.title || null,
          choicesTitle: dialogue.choicesTitle || null,
          choicesSubtitle: dialogue.choicesSubtitle || null,
          choicesBtnLabel: dialogue.choicesBtnLabel || null,
          compact: !!dialogue.compact
        },
        opts: {
          venue: opts && opts.venue ? opts.venue : null,
          node: opts && opts.node ? opts.node : null,
          encId: opts && opts.encId ? opts.encId : null,
          action: opts && opts.action ? opts.action : null,
          handlerType: opts && opts.handlerType ? opts.handlerType : null,
          location: opts && opts.location ? opts.location : null,
          closeable: opts ? !!opts.closeable : false,
          inlineChoices: opts ? !!opts.inlineChoices : false,
          fullHeight: opts ? !!opts.fullHeight : false,
          showGold: opts ? (opts.showGold !== false) : true,
          showHp: opts ? !!opts.showHp : false,
          compact: opts ? !!opts.compact : false,
          customState: opts && opts.customState ? opts.customState : null
        },
        timestamp: Date.now()
      };

      var json = JSON.stringify(serialized);
      localStorage.setItem(key, json);
      if (window.sessionStorage) {
        sessionStorage.setItem(key, json);
      }
      window.__valdoria_active_encounter = serialized;
    } catch (e) {
      console.warn('[ENC] Erro ao salvar persistência do diálogo:', e);
    }
  }

  function _clearActiveState(charId) {
    if (typeof window === 'undefined') return;
    try {
      var cid = charId || _resolveStorageCharId();
      var key = _getEncounterStorageKey(cid);
      if (window.localStorage) localStorage.removeItem(key);
      if (window.sessionStorage) sessionStorage.removeItem(key);
      window.__valdoria_active_encounter = null;
    } catch (e) {
      console.warn('[ENC] Erro ao limpar persistência do diálogo:', e);
    }
  }

  function getPersistedState(charId) {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      var cid = charId || _resolveStorageCharId();
      var key = _getEncounterStorageKey(cid);
      var raw = localStorage.getItem(key);
      if (!raw && window.sessionStorage) {
        raw = sessionStorage.getItem(key);
      }
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.dialogue || !parsed.timestamp) return null;
      if (Date.now() - parsed.timestamp > _ENCOUNTER_MAX_AGE_MS) {
        _clearActiveState(cid);
        return null;
      }
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function hasPersistedState(charId) {
    return !!getPersistedState(charId);
  }

  function restorePersistedState(extraOpts) {
    extraOpts = extraOpts || {};
    var charId = _resolveStorageCharId(extraOpts);
    var saved = getPersistedState(charId);
    if (!saved || !saved.dialogue) return false;

    var dialogue = saved.dialogue;
    var mergedOpts = Object.assign({}, saved.opts || {}, extraOpts);
    mergedOpts.startPage = typeof saved.currentPage === 'number' ? saved.currentPage : 0;
    mergedOpts._restoring = true;

    var handlerType = mergedOpts.handlerType;
    var customHandler = handlerType ? _choiceHandlers[handlerType] : null;

    mergedOpts.onChoice = function(ch, dlg) {
      if (typeof extraOpts.onChoice === 'function') {
        extraOpts.onChoice(ch, dlg);
        return;
      }
      if (typeof customHandler === 'function') {
        customHandler(ch, dlg, mergedOpts);
        return;
      }
      if (mergedOpts.venue && mergedOpts.node && window.vCityServer && typeof window.vCityServer.cityAction === 'function') {
        window.vCityServer.cityAction('dialogue.choice', { venue: mergedOpts.venue, node: mergedOpts.node, choice_id: ch && ch.id })
          .then(function(res) {
            if (res && res.result_script) {
              render({ npc: (res.npc || dlg.npc), script: res.result_script, choices: (res.choices || []) }, mergedOpts);
            } else if (res && res.script && (res.node || res.choices)) {
              if (res.node) mergedOpts.node = res.node;
              render({ npc: (res.npc || dlg.npc), script: res.script, choices: (res.choices || []) }, mergedOpts);
            } else {
              close();
            }
          })
          .catch(function() { close(); });
        return;
      }
      if (ch && ch.cb === 'close') {
        close();
        return;
      }
      close();
    };

    if (typeof window !== 'undefined' && window.vEncounter && typeof window.vEncounter.render === 'function') {
      window.vEncounter.render(dialogue, mergedOpts);
    } else {
      render(dialogue, mergedOpts);
    }
    return true;
  }

  function _stripHtml(str) {
    return (str || '').replace(/<[^>]+>/g, '').trim();
  }

  function _countWords(str) {
    return _stripHtml(str).split(/\s+/).filter(Boolean).length;
  }

  /* Agrupa estrofes em páginas (canonical PADRAO_ALDRIC):
     - Orçamento adaptativo por página (evita scrolling vertical em telas mobile/Telegram)
     - Reúne estrofes curtas complementares (intro + marcos + traço sensorial) na mesma tela (evita micro-telas de 1 frase)
     - Orçamento equilibrado: ~58-65 palavras úteis ou ~360-420 caracteres visuais (sem contar tags HTML)
     - Até 3 estrofes por página (se forem concisas)
     - Particiona parágrafos longos em limites de sentenças limpos */
  function _groupScriptIntoPages(script, opts) {
    opts = opts || {};
    // P0 Fix (Ordem do Usuário 2026-10): Evita estilhaçar narrativas/diálogos curtos em micro-telas de 1 frase.
    // Calibrado para acomodar até 56 palavras úteis e 340 caracteres limpos (sem contar tags HTML),
    // permitindo reunir intro + marcos (~37 palavras, 211 chars) e traço sensorial de raça (~19 palavras, 108 chars)
    // na mesma página (total 56 palavras, 319 chars), eliminando cliques redundantes em telas com 80% de vazio.
    // Calibração Dinâmica por Tamanho de Fonte (Ordem do Usuário 2026-10):
    // Considera os 3 tamanhos de fonte do jogo: 'small' [0.88], 'normal' [1.10], 'large'/'xlarge' [1.30].
    var fontScale = 1.0;
    if (opts.fontScale) {
      fontScale = opts.fontScale;
    } else if (typeof document !== 'undefined') {
      var fsAttr = (document.documentElement && typeof document.documentElement.getAttribute === 'function' && document.documentElement.getAttribute('data-font-size')) ||
                   (document.body && typeof document.body.getAttribute === 'function' && document.body.getAttribute('data-font-size'));
      if (!fsAttr && typeof localStorage !== 'undefined') {
        try { fsAttr = localStorage.getItem('valdoria_font_size'); } catch(_e){}
      }
      if (fsAttr === 'large' || fsAttr === 'xlarge') {
        fontScale = 1.25;
      } else if (fsAttr === 'small') {
        fontScale = 0.85;
      }
    }
    var MAX_PAGE_WORDS = opts.maxWords || Math.round(56 / fontScale);
    var MAX_PAGE_CHARS = opts.maxChars || Math.round(340 / fontScale);
    var MAX_STROPHES_PER_PAGE = opts.maxStrophes || 3;
    var MAX_LINES_PER_PAGE = opts.maxLines || 6;

    var pages = [];
    var current = [];
    var currentWords = 0;
    var currentChars = 0;
    var currentLines = 0;

    function flushCurrent() {
      if (current.length > 0) {
        pages.push(current);
        current = [];
        currentWords = 0;
        currentChars = 0;
        currentLines = 0;
      }
    }

    (script || []).forEach(function(stroph, strophIdx, allScript) {
      if (!stroph) return;

      // Blocos estruturados especiais (recompensas, ficha, notificações técnicas, contratos de missão, reações da comitiva)
      if (stroph.type === 'reward' || stroph.type === 'character_sheet' || stroph.type === 'technical' || stroph.type === 'companion_approval' || stroph.type === 'quest_contract' || (stroph.text && _parseQuestDetails(stroph.text))) {
        flushCurrent();
        if (!stroph.type || stroph.type === 'narration') stroph.type = 'quest_contract';
        pages.push([stroph]);
        return;
      }

      if (stroph.type === 'image' && (stroph.src || stroph.image)) {
        current.push(stroph);
        currentLines += 1;
        return;
      }

      // Sub-linha de check_hint (anúncio de teste de perícia) — fica junto da estrofe
      if (stroph._checkHint) {
        if (current.length > 0) {
          current.push(stroph);
        } else if (pages.length > 0) {
          pages[pages.length - 1].push(stroph);
        } else {
          current.push(stroph);
        }
        return;
      }

      var text = String(stroph.text || '').trim();
      if (!text) return;

      var sentences = _splitIntoSentences(text);
      var cleanText = _stripHtml(text);
      var wordCount = _countWords(cleanText);
      var charCount = cleanText.length;

      // Se a estrofe cabe confortavelmente inteira no orçamento de uma página
      if (sentences.length <= 1 || (wordCount <= MAX_PAGE_WORDS && charCount <= MAX_PAGE_CHARS)) {
        var wouldExceed = (current.length >= MAX_STROPHES_PER_PAGE) ||
                          (currentWords + wordCount > MAX_PAGE_WORDS) ||
                          (currentChars + charCount > MAX_PAGE_CHARS) ||
                          (currentLines + sentences.length > MAX_LINES_PER_PAGE && (currentWords + wordCount > Math.round(MAX_PAGE_WORDS * 0.75)));
        // Mantém ação/rubrica curta imediatamente antes de uma fala colada na mesma página da fala
        if (!wouldExceed && stroph._leadInForSpeech && strophIdx + 1 < allScript.length) {
          var nextStroph = allScript[strophIdx + 1];
          if (nextStroph && (nextStroph.type === 'speech' || nextStroph.type === 'player_speech')) {
            var nextClean = _stripHtml(String(nextStroph.text || '').trim());
            var nextWords = _countWords(nextClean);
            var nextChars = nextClean.length;
            if ((current.length + 2 > MAX_STROPHES_PER_PAGE) ||
                (currentWords + wordCount + nextWords > MAX_PAGE_WORDS) ||
                (currentChars + charCount + nextChars > MAX_PAGE_CHARS)) {
              wouldExceed = true;
            }
          }
        }
        if (current.length > 0 && wouldExceed) {
          flushCurrent();
        }
        current.push(stroph);
        currentWords += wordCount;
        currentChars += charCount;
        currentLines += sentences.length;
      } else {
        // Estrofe longa com múltiplas sentenças: combina abertura curta anterior (ex: Orientação ou lead-in de fala) na 1ª fatia
        var prefix = [];
        var prefixWords = 0;
        var prefixChars = 0;
        var prefixLines = 0;
        var _hasLeadInTail = current.length > 0 && current[current.length - 1] && current[current.length - 1]._leadInForSpeech;
        if (current.length > 0 && (currentWords < 24 || _hasLeadInTail) && current.length < MAX_STROPHES_PER_PAGE) {
          prefix = current.slice();
          prefixWords = currentWords;
          prefixChars = currentChars;
          prefixLines = currentLines;
          current = [];
          currentWords = 0;
          currentChars = 0;
          currentLines = 0;
        } else {
          flushCurrent();
        }

        var chunkSentences = [];
        var chunkWords = 0;
        var chunkChars = 0;

        sentences.forEach(function(sent) {
          var cleanSent = _stripHtml(sent);
          var w = _countWords(cleanSent);
          var c = cleanSent.length;

          var wouldExceedChunk = (chunkSentences.length > 0) && (
            (prefixWords + chunkWords + w > MAX_PAGE_WORDS) ||
            (prefixChars + chunkChars + c > MAX_PAGE_CHARS) ||
            (prefixLines + chunkSentences.length >= MAX_LINES_PER_PAGE)
          );

          if (wouldExceedChunk) {
            var chunkStroph = Object.assign({}, stroph, { text: chunkSentences.join(' ') });
            pages.push(prefix.length ? prefix.concat([chunkStroph]) : [chunkStroph]);
            prefix = [];
            prefixWords = 0;
            prefixChars = 0;
            prefixLines = 0;
            chunkSentences = [];
            chunkWords = 0;
            chunkChars = 0;
          }

          chunkSentences.push(sent);
          chunkWords += w;
          chunkChars += c;
        });

        if (chunkSentences.length > 0) {
          var finalStroph = Object.assign({}, stroph, { text: chunkSentences.join(' ') });
          var effWords = prefixWords + chunkWords;
          if (effWords >= Math.round(MAX_PAGE_WORDS * 0.65)) {
            pages.push(prefix.length ? prefix.concat([finalStroph]) : [finalStroph]);
          } else {
            current = prefix.length ? prefix.concat([finalStroph]) : [finalStroph];
            currentWords = prefixWords + chunkWords;
            currentChars = prefixChars + chunkChars;
            currentLines = prefixLines + chunkSentences.length;
          }
        } else if (prefix.length > 0) {
          current = prefix;
          currentWords = prefixWords;
          currentChars = prefixChars;
          currentLines = prefixLines;
        }
      }
    });

    flushCurrent();
    return pages;
  }

  /* Modo 'compact' — utiliza limites ligeiramente mais enxutos mantendo a mesma robustez */
  function _groupScriptCompact(script) {
    return _groupScriptIntoPages(script || [], { maxWords: 55, maxChars: 340, maxLines: 5, maxStrophes: 3 });
  }

  /* A1.5: API pública de paginação de script[] de diálogo (fonte única).
     opts.mode: 'aldric' (default — PADRAO_ALDRIC) | 'compact' (modo compacto). */
  function groupScriptIntoPages(script, opts) {
    var mode = (opts && opts.mode) || 'aldric';
    if (mode === 'compact') return _groupScriptCompact(script || []);
    return _groupScriptIntoPages(script || [], opts);
  }

  /* Typewriter RPG clássico — char-by-char com pausa em <i>/</i>.
     Velocidade ~28ms/char (~36 chars/s).
     Sessão #38 perf P0 (Fase 2.5): O(n²) → O(n) via textNode.appendData()
     em vez de element.innerHTML = html. Antes, cada char reparseava todo
     o HTML acumulado (~200 chars × 200 ops = 40k operações em Android 2GB).
     Agora: appendChild de text nodes + stack DOM pra tags inline. */
  function _typewriter(element, text, charMs, onDone) {
    var tokens = [];
    var i = 0;
    while (i < text.length) {
      var c = text[i];
      if (c === '<') {
        var end = text.indexOf('>', i);
        if (end > 0) { tokens.push({type:'tag', content: text.substring(i, end+1)}); i = end+1; continue; }
      }
      if (c === '&') {
        var sc = text.indexOf(';', i);
        if (sc > 0 && sc - i < 10) { tokens.push({type:'entity', content: text.substring(i, sc+1)}); i = sc+1; continue; }
      }
      tokens.push({type:'char', content: c});
      i++;
    }
    var idx = 0;
    var timer = null;
    var done = false;
    element.classList.add('typing');
    element.innerHTML = '';  /* limpa — vamos construir via DOM nodes */
    var ASIDE_PAUSE_MS = 500;
    /* Stack-based DOM construction. Topo = elemento onde appendamos texto.
       Para <i>/<em> abertas, push child no stack; close → pop. */
    var stack = [element];
    var currentText = null;  /* texto onde acumulamos chars via appendData */

    function _decodeEntity(s) {
      var tmp = document.createElement('span');
      tmp.innerHTML = s;
      return tmp.textContent;
    }
    function _processToken(tok, immediate) {
      var top = stack[stack.length - 1];
      if (tok.type === 'tag') {
        var t = tok.content;
        var closeM = /^<\s*\/\s*(\w+)\s*>$/i.exec(t);
        if (closeM) {
          if (stack.length > 1) stack.pop();
          currentText = null;
          return /^(i|em)$/i.test(closeM[1]);  /* needsPause */
        }
        var openM = /^<\s*(\w+)([^>]*?)\s*\/?>$/i.exec(t);
        if (openM) {
          var el = document.createElement(openM[1]);
          var attrStr = openM[2];
          if (attrStr) {
            var attrRE = /(\w+)\s*=\s*"([^"]*)"/g, am;
            while ((am = attrRE.exec(attrStr)) !== null) el.setAttribute(am[1], am[2]);
          }
          top.appendChild(el);
          /* Self-closing (br, hr, etc.) não entra no stack */
          if (!/^(br|hr|img|input)$/i.test(openM[1])) stack.push(el);
          currentText = null;
          return /^(i|em)$/i.test(openM[1]);  /* needsPause */
        }
        /* Desconhecido — texto literal */
        top.appendChild(document.createTextNode(t));
        currentText = null;
        return false;
      }
      var ch = tok.content;
      if (tok.type === 'entity') ch = _decodeEntity(ch);
      if (currentText && currentText.parentNode === top) {
        currentText.appendData(ch);
      } else {
        currentText = document.createTextNode(ch);
        top.appendChild(currentText);
      }
      return false;
    }
    function step() {
      if (idx >= tokens.length) {
        done = true;
        element.classList.remove('typing');
        if (onDone) onDone();
        return;
      }
      var tok = tokens[idx++];
      var needsPause = _processToken(tok, false);
      if (tok.type === 'tag') {
        if (needsPause) {
          timer = setTimeout(step, ASIDE_PAUSE_MS);
          return;
        }
        step();
        return;
      }
      if (tok.type === 'entity') { step(); return; }
      timer = setTimeout(step, charMs);
    }
    step();
    return {
      skip: function() {
        if (done) return;
        if (timer) clearTimeout(timer);
        timer = null;
        while (idx < tokens.length) _processToken(tokens[idx++], true);
        element.classList.remove('typing');
        done = true;
        if (onDone) onDone();
      },
      isDone: function() { return done; }
    };
  }

  function _sanitizeDialogueHTML(html) {
    /* Whitelist REAL (sessão #88 — antes era no-op `return html`): escapa toda
       tag e re-permite apenas inline seguro SEM atributos (i/em/b/strong/br/
       u/s/code) — mesmo contrato dos sanitizers da cidade e da exploração.
       Fecha num ponto único os 3 sinks de line.text (pre-measure innerHTML,
       _instantReveal span.innerHTML e _typewriter createElement/setAttribute):
       um `<img onerror=...>` vindo de payload nunca chega ao DOM como tag.
       NÃO escapa `&` — entidades (&mdash;) são legítimas nos textos.
       BANIMENTO DE EMOJIS: limpa qualquer emote ou pictográfico colorido. */
    var raw = (typeof _stripEmojis === 'function' ? _stripEmojis(html) : String(html == null ? '' : html));
    var escaped = raw.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    var permitted = escaped.replace(/&lt;(\/?)(i|em|b|strong|br|u|s|code)&gt;/gi, '<$1$2>');
    /* ANTI-VAZAMENTO PERMANENTE (bug prólogo 2026-06-11 — user: "nunca mais
       vaze código pro jogador"). Defense-in-depth: tags NÃO-whitelist (escapadas
       acima e não re-permitidas — ex.: `<div style>`, `<b style="...">`, `<span>`)
       ficariam VISÍVEIS como texto literal `<div style=...>` quando o innerHTML
       reinterpreta `&lt;`/`&gt;`. Aqui REMOVEMOS qualquer sequência com FORMA DE
       TAG escapada restante, de modo que CSS/HTML cravado num campo de texto
       NUNCA chega ao jogador como lixo de marcação. Só remove o que tem forma de
       tag (`<nome ...>`); `<` literal que não é tag (ex.: "a < b") é preservado.
       Substitui quebras de bloco (h1-h6, p, div, li, ul, ol, br) por espaço antes do
       strip para impedir colagem acidental de palavras (ex.: "Marcos</h4><p>Em" -> "Marcos Em").
       Apresentação rica (recompensa/XP) DEVE usar script item {type:'reward'}. */
    var spaced = permitted
      .replace(/&lt;\/(?:h[1-6]|p|div|li|section|article)&gt;/gi, ' ')
      .replace(/&lt;(?:h[1-6]|p|div|li|ul|ol|section|article)[^&]*?&gt;/gi, ' ');
    var stripped = spaced.replace(/&lt;\/?[a-zA-Z][^&]*?&gt;/g, '').replace(/\s{2,}/g, ' ');
    if (stripped !== permitted) {
      try {
        console.error('[ENC] HTML bloqueado em texto de diálogo (use {type:"reward"} '
          + 'ou tags inline i/b/em/br) — trecho: ' + raw.slice(0, 120));
      } catch (_e) { /* console pode faltar */ }
    }
    return stripped;
  }

  /* Bloco de RECOMPENSA estruturado (PADRAO_ALDRIC) — apresentação ÉPICA de
     XP/Valdoritas/itens/efeito SEM cravar HTML em campo de texto. Construído
     AQUI pelo renderer confiável via DOM (createElement + textContent) — XSS
     impossível por construção (zero innerHTML, valores dinâmicos viram texto).
     Consumido por um script item `{type:'reward', xp?, gold?, items?, effect?}`
     em renderPage. Substitui o antigo _epicRewardBlock do prólogo que cravava
     `<div style>`/`<b style>` em narração e vazava como texto (bug 2026-06-11).
     Estilo via classes .enc-reward* (encounter-popup.css) — zero inline style.
     Retorna HTMLElement (ou null se sem recompensa). */
  /* Resolve o slug canônico de um item (espelha o slugify do items-resolver) p/
     achar a imagem WebP da recompensa. */
  function _rewardItemSlug(name) {
    try {
      var clean = String(name)
        .replace(/^[◆◇\s+-]*(?:\d+\s*x?\s*)?/i, '')
        .replace(/\s*\+\d+\s*$/, '')
        .replace(/\s*\(\d+\s*dias?\)/i, '');
      var slug = clean.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      if (slug === 'racao-de-viagem' || slug === 'racao-viagem' || slug === 'racoes-viagem' || slug === 'racoes' || slug === 'racao' || slug === 'provisoes') return 'racoes-de-viagem';
      if (slug === 'pocoes-de-cura') return 'pocao-de-cura';
      if (slug === 'pocoes-de-mana') return 'pocao-de-mana';
      if (slug === 'tochas') return 'tocha';
      if (slug === 'flechas') return 'flecha';
      return slug;
    } catch (_e) { return ''; }
  }

  /* Monta o nó de ícone de uma recompensa (DOM-safe, sem innerHTML em texto do
     usuário): gold→moeda Valdorita, xp→✦, item→imagem WebP (vItems), effect→◆. */
  function _rewardIconEl(kind, name) {
    var ic = document.createElement('span');
    ic.className = 'enc-reward-icon enc-reward-icon-' + kind;
    if (kind === 'gold') {
      var coin = document.createElement('span');
      coin.className = 'vi vi-coin';   /* coin-icon.css: moeda dourada V */
      ic.appendChild(coin);
    } else if (kind === 'xp') {
      ic.textContent = '✦';
    } else if (kind === 'quest') {
      ic.textContent = '❖';
    } else if (kind === 'item') {
      var slug = _rewardItemSlug(name);
      var img = null;
      if (slug) {
        img = document.createElement('img');
        img.className = 'enc-reward-item-img';
        img.alt = '';
        img.loading = 'lazy';
        var base = (window.vItemsConfig && window.vItemsConfig.pngBase) || '';
        if (!base) {
          if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
            var _ihref = String(window.location.href || '');
            base = (_ihref.indexOf('/valdoria-webapp/') >= 0) ? '../shared/img/items/' : '../valdoria-webapp/shared/img/items/';
          } else {
            base = '/shared/img/items/';
          }
        }
        img.src = base + slug + '.webp';
        img.setAttribute('onerror', "this.style.display='none';if(this.parentNode)this.parentNode.innerHTML='<span class=\"vitem-placeholder-symbol\" style=\"font-size:1.2em;color:#dfbf78;font-weight:700;\">◆</span>';");
        ic.appendChild(img);
      } else {
        var fallbackIco = '◆';
        ic.innerHTML = '<span class="vitem-placeholder-symbol" style="font-size:1.2em;color:#dfbf78;font-weight:700;">' + fallbackIco + '</span>';
      }
    } else {
      ic.textContent = '◆';
    }
    return ic;
  }

  function _buildRewardBlockEl(line) {
    /* [kind, valor, label] — kind controla o ícone (G, 2026-06-18: user pediu
       exibição épica de XP/item/Valdoritas com ícone/imagem em vez de texto puro). */
    var rows = [];
    if (line.quest_accept || line.quest) {
      rows.push(['quest', String(line.quest_accept || line.quest), 'Missão Aceita']);
    }
    if (line.gold && line.gold > 0) {
      var _gAmt = (line.gold | 0);
      rows.push(['gold', '+' + _gAmt + (_gAmt === 1 ? ' Valdorita' : ' Valdoritas'), 'Tesouro']);
    }
    if (line.gold_cost && line.gold_cost > 0) {
      var _gcAmt = (line.gold_cost | 0);
      rows.push(['gold', '◇ -' + _gcAmt + (_gcAmt === 1 ? ' Valdorita' : ' Valdoritas'), 'Custo Pago']);
    } else if (line.cost && line.cost > 0 && !(line.gold && line.gold > 0)) {
      var _cAmt = (line.cost | 0);
      rows.push(['gold', '◇ -' + _cAmt + (_cAmt === 1 ? ' Valdorita' : ' Valdoritas'), 'Custo Pago']);
    }
    if (line.xp && line.xp > 0) rows.push(['xp', '+' + (line.xp | 0) + ' XP', 'Experiência']);
    (line.items || []).forEach(function (it) {
      if (it) {
        var itName = '';
        var itLabel = line.item_label || '';
        if (typeof it === 'object') {
          var q = it.qty || it.q || 1;
          var baseName = it.name || it.n || 'Item';
          itName = (q > 1 ? ('+' + q + ' ') : '+1 ') + baseName;
          if (it.label) itLabel = it.label;
        } else {
          itName = String(it).trim();
          if (!/^(?:\+\s*\d+|\d+\s*x\b|\d+\s+)/i.test(itName)) itName = '+1 ' + itName;
        }
        if (!itLabel) {
          if (itName.toLowerCase().indexOf('mapa') >= 0 || itName.toLowerCase().indexOf('pergaminho') >= 0) {
            itLabel = 'Documento / Mapa';
          } else if ((line.gold_cost > 0 || (line.cost > 0 && !(line.gold && line.gold > 0))) || (line.title && /adquirid/i.test(line.title))) {
            itLabel = 'Item Adquirido';
          } else {
            itLabel = 'Item Obtido';
          }
        }
        rows.push(['item', itName, itLabel]);
      }
    });
    if (line.effect) rows.push(['effect', String(line.effect), 'Efeito']);
    (line.extra_rows || []).forEach(function (er) {
      if (er && er.val) {
        rows.push([er.kind || 'effect', String(er.val), String(er.label || 'Efeito')]);
      }
    });
    if (!rows.length) return null;
    var _isPurchaseBlock = !!(line.gold_cost > 0 || (line.cost > 0 && !(line.gold && line.gold > 0)) || (line.title && /adquirid/i.test(line.title)));
    var _hasPositiveRow = rows.some(function (r) {
      var v = String(r[1] || '').trim();
      var k = String(r[0] || '').toLowerCase();
      return k !== 'loss' && k !== 'penalty' && k !== 'damage' && v.charAt(0) !== '-' && v.charAt(0) !== '◇';
    });
    var _isPenaltyOnly = !_isPurchaseBlock && !(line.quest_accept || line.quest) && !_hasPositiveRow;
    var box = document.createElement('div');
    box.className = 'enc-reward';
    var title = document.createElement('div');
    title.className = 'enc-reward-title';
    title.textContent = line.title || (_isPurchaseBlock ? '◆ ITENS ADQUIRIDOS ◆' : (_isPenaltyOnly ? '◆ CONSEQUÊNCIA ◆' : (line.quest_accept || line.quest ? '❖ Missão Aceita & Espólios ❖' : '◆ Recompensa ◆')));
    box.appendChild(title);
    rows.forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'enc-reward-row';
      row.appendChild(_rewardIconEl(r[0], r[1]));
      var col = document.createElement('div');
      col.className = 'enc-reward-col';
      var val = document.createElement('div');
      val.className = 'enc-reward-val enc-reward-val-' + r[0];
      val.textContent = r[1];           /* textContent = escape nativo, sem XSS */
      col.appendChild(val);
      if (r[2]) {
        var lbl = document.createElement('div');
        lbl.className = 'enc-reward-lbl';
        lbl.textContent = r[2];
        col.appendChild(lbl);
      }
      row.appendChild(col);
      box.appendChild(row);
    });
    return box;
  }

  function _extractEncRewardDivs(rawText) {
    var blocks = [];
    var stripped = '';
    var cursor = 0;
    var openRe = /<div\b[^>]*class\s*=\s*["'][^"']*\benc-reward\b[^"']*["'][^>]*>/gi;
    var m;
    while ((m = openRe.exec(rawText)) !== null) {
      var startIdx = m.index;
      if (startIdx < cursor) continue;
      stripped += rawText.slice(cursor, startIdx);
      var tagRe = /<\/?div\b[^>]*>/gi;
      tagRe.lastIndex = openRe.lastIndex;
      var depth = 1;
      var endIdx = rawText.length;
      var tm;
      while ((tm = tagRe.exec(rawText)) !== null) {
        if (tm[0].charAt(1) === '/') {
          depth -= 1;
          if (depth === 0) {
            endIdx = tagRe.lastIndex;
            break;
          }
        } else {
          depth += 1;
        }
      }
      blocks.push(rawText.slice(startIdx, endIdx));
      cursor = endIdx;
      openRe.lastIndex = endIdx;
    }
    stripped += rawText.slice(cursor);
    stripped = stripped
      .replace(/^(?:\s*<br\s*\/?>\s*)+|(?:\s*<br\s*\/?>\s*)+$/gi, '')
      .replace(/(?:<br\s*\/?>\s*){3,}/gi, '<br><br>')
      .trim();
    return { blocks: blocks, remainingHtml: stripped };
  }

  function _stripTagText(html) {
    return String(html || '')
      .replace(/<\/(?:span|b|strong|i|em|div|p)>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function _tryParseRewardNarration(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;

    /* Caminho estruturado: extrai blocos <div class="enc-reward"> embutidos pelo backend
       sem achatar tags adjacentes (corrige bug "XPEXPERIÊNCIA" / "Chave do PorãoITEM"). */
    if (/class\s*=\s*["'][^"']*\benc-reward\b/i.test(rawText)) {
      var ext = _extractEncRewardDivs(rawText);
      if (ext.blocks.length > 0) {
        var rXp = 0;
        var rGold = 0;
        var rGoldCost = 0;
        var rItems = [];
        var rQuest = '';
        var rExtraRows = [];
        var rTitle = '';

        ext.blocks.forEach(function (blk) {
          var tM = blk.match(/<div\b[^>]*class\s*=\s*["'][^"']*\benc-reward-title\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
          if (tM && !rTitle) rTitle = _stripTagText(tM[1]);

          var pairRe = /<(?:span|div)\b[^>]*class\s*=\s*["'][^"']*\benc-reward-val\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:span|div)>\s*(?:<(?:span|div)\b[^>]*class\s*=\s*["'][^"']*\benc-reward-(?:sub|lbl)\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:span|div)>)?/gi;
          var pm;
          while ((pm = pairRe.exec(blk)) !== null) {
            var valTxt = _stripTagText(pm[1]);
            var subTxt = _stripTagText(pm[2] || '');
            if (!valTxt) continue;

            var xpHtmlM = valTxt.match(/^\+?\s*(\d+)\s*XP\b/i);
            if ((/experi[eê]ncia/i.test(subTxt) || /\bXP\b/i.test(valTxt)) && xpHtmlM) {
              rXp += parseInt(xpHtmlM[1], 10);
              continue;
            }
            var goldHtmlM = valTxt.match(/^([+-])\s*(\d+)\s*(Valdoritas?|valdoritas?)\b/i);
            if (goldHtmlM) {
              var gAmt = parseInt(goldHtmlM[2], 10);
              if (goldHtmlM[1] === '-' || /custo|pago/i.test(subTxt)) {
                rGoldCost += gAmt;
              } else {
                rGold += gAmt;
              }
              continue;
            }
            if (/^miss[ãa]o/i.test(subTxt)) {
              rQuest = valTxt;
              continue;
            }
            if (/item|equipamento|suprimento/i.test(subTxt)) {
              var qM = valTxt.match(/^\+?\s*(\d+)\s*x?\s+(.+)$/i);
              if (qM) {
                rItems.push({ qty: parseInt(qM[1], 10) || 1, name: qM[2].trim(), label: subTxt });
              } else {
                rItems.push({ qty: 1, name: valTxt, label: subTxt });
              }
              continue;
            }
            rExtraRows.push({ kind: 'effect', val: valTxt, label: subTxt || 'Efeito' });
          }
        });

        if (rXp > 0 || rGold > 0 || rGoldCost > 0 || rItems.length > 0 || rQuest || rExtraRows.length > 0) {
          return {
            reward: {
              type: 'reward',
              title: rTitle || undefined,
              xp: rXp,
              gold: rGold,
              gold_cost: rGoldCost,
              items: rItems,
              quest_accept: rQuest,
              extra_rows: rExtraRows
            },
            remainingText: ext.remainingHtml
          };
        }
      }
    }

    var clean = rawText.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|div)>/gi, '\n');
    var lines = clean.split('\n').map(function(s) {
      return _stripTagText(s);
    }).filter(Boolean);
    if (!lines.length) return null;

    var xp = 0;
    var gold = 0;
    var items = [];
    var quest_accept = '';
    var remainingLines = [];

    lines.forEach(function(l) {
      var segments = l.split(/(?:,\s*|\s+·\s+|\s*;\s*)(?=\+\s*\d+)|\s+(?=\+\s*\d+\s*(?:x\s+)?[A-Za-zÀ-ÿ])/gi).map(function(s){ return s.trim(); }).filter(Boolean);
      var segRemaining = [];

      segments.forEach(function(seg) {
        var xpM = seg.match(/^\+?\s*(\d+)\s*(?:XP|xp|ponto(?:s)? de experiência)(?=$|[\s,.;:!?·)—-])/i);
        if (xpM) {
          xp += parseInt(xpM[1], 10);
          return;
        }
        var goldM = seg.match(/^\+?\s*(\d+)\s*(?:Valdoritas|Valdorita|Ouro|PO|moedas|moeda)(?![A-Za-zÀ-ÿ])/i);
        if (goldM) {
          gold += parseInt(goldM[1], 10);
          return;
        }
        var questM = seg.match(/^(?:Missão Aceita|Nova Missão|Contrato Aceito|Missão Registrada)(?:\s*:|\s*—|\s*-)?\s*(.+)$/i);
        if (questM) {
          quest_accept = questM[1].trim();
          return;
        }
        var itemM = seg.match(/^\+\s*(\d+)\s*x?\s+([A-Za-zÀ-ÿ0-9\s'’—+\-]+)$/i);
        if (itemM) {
          var _qtyN = parseInt(itemM[1], 10);
          var _nmI = itemM[2].trim();
          items.push(_qtyN > 1 ? (_qtyN + 'x ' + _nmI) : _nmI);
          return;
        }
        var itemSingleM = seg.match(/^\+\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s'’—+\-]*)$/);
        if (itemSingleM) {
          items.push(itemSingleM[1].trim());
          return;
        }
        var itemObtM = seg.match(/^(?:Item obtido|Item recebido|Espólio)(?:\s*:|\s*—|\s*-)?\s*(.+)$/i);
        if (itemObtM) {
          items.push(itemObtM[1].trim());
          return;
        }
        segRemaining.push(seg);
      });

      if (segRemaining.length > 0) {
        remainingLines.push(segRemaining.join(' '));
      }
    });

    if (xp > 0 || gold > 0 || items.length > 0 || quest_accept) {
      return {
        reward: {
          type: 'reward',
          xp: xp,
          gold: gold,
          items: items,
          quest_accept: quest_accept
        },
        remainingText: remainingLines.join('\n').trim()
      };
    }
    return null;
  }

  /* Bloco de NOTIFICAÇÃO TÉCNICA / ALTERAÇÃO DE STATUS estruturado.
     Exibe deltas técnicos (HP/MP, Valdoritas, buffs, saciedade, avisos de sem efeito)
     com apresentação clara e segura (DOM-safe, textContent). */
  function _buildTechnicalBlockEl(line) {
    var items = (line.items && Array.isArray(line.items)) ? line.items : [];
    if (!items.length && line.text) {
      items = String(line.text).replace(/<[^>]*>/g, '\n').split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    }
    if (!items.length) return null;
    var box = document.createElement('div');
    box.className = 'enc-technical';
    var title = document.createElement('div');
    title.className = 'enc-technical-title';
    title.textContent = line.title || '◆ Alteração de Status ◆';
    box.appendChild(title);
    var list = document.createElement('div');
    list.className = 'enc-technical-list';
    items.forEach(function (it) {
      var itemEl = document.createElement('div');
      itemEl.className = 'enc-technical-item';
      var text = (typeof it === 'string') ? it : (it.text || '');
      if (!text || text.indexOf('◆ Alteração') !== -1) return;
      if (text.indexOf('+') !== -1 || text.indexOf('restaurad') !== -1) {
        itemEl.classList.add('enc-tech-gain');
      } else if (text.indexOf('-') !== -1 || text.indexOf('perdeu') !== -1) {
        itemEl.classList.add('enc-tech-loss');
      } else if (text.indexOf('⚠️') !== -1 || text.indexOf('Sem efeito') !== -1 || text.indexOf('Saciado') !== -1) {
        itemEl.classList.add('enc-tech-warn');
      } else {
        itemEl.classList.add('enc-tech-neutral');
      }
      itemEl.textContent = text;
      list.appendChild(itemEl);
    });
    box.appendChild(list);
    return box;
  }

  /* ============================================================================
   * BLOCO ÉPICO DE CONTRATO DE AVENTURA / MISSÃO PROCLAMADA (PADRAO_ALDRIC)
   * Apresentação solene dark medieval (D&D 5e / Grim Hollow / BG3):
   * Moldura de pergaminho obsidiana, selo heráldico, título dourado,
   * objetivo claro e chips destacados de experiência, valdoritas e itens.
   * ============================================================================ */
  function _parseQuestDetails(text) {
    if (!text || typeof text !== 'string') return null;
    var clean = text.replace(/<[^>]*>/g, ' ');
    if (clean.indexOf('Nova Miss') === -1 && clean.indexOf('Contrato de Aventura') === -1) {
      return null;
    }
    var lines = text.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    var title = '';
    var objective = '';
    var rewardsText = '';
    var introText = '';
    var foundQuest = false;

    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var plain = l.replace(/<[^>]*>/g, '').trim();
      if (/Nova Miss[ãa]o:?/i.test(plain)) {
        foundQuest = true;
        title = plain.replace(/^.*?Nova Miss[ãa]o:?\s*/i, '').trim();
      } else if (/Contrato de Aventura:?/i.test(plain)) {
        foundQuest = true;
        title = plain.replace(/^.*?Contrato de Aventura:?\s*/i, '').trim();
      } else if (/Recompensa:?/i.test(plain)) {
        rewardsText = plain.replace(/^.*?Recompensa:?\s*/i, '').trim();
      } else if (/Objetivo:?/i.test(plain)) {
        objective = plain.replace(/^.*?Objetivo:?\s*/i, '').trim();
      } else if (foundQuest && !rewardsText && !objective) {
        objective = plain;
      } else if (!foundQuest) {
        introText = (introText ? introText + ' ' : '') + plain;
      }
    }

    if (!title && !objective) return null;

    var rewards = [];
    if (rewardsText) {
      var parts = rewardsText.split(/[·•|]/).map(function(s){ return s.trim(); }).filter(Boolean);
      parts.forEach(function(p) {
        var kind = 'item';
        if (/xp/i.test(p)) kind = 'xp';
        else if (/valdorita/i.test(p) || /ouro/i.test(p)) kind = 'gold';
        rewards.push({ kind: kind, text: _stripEmojis(p) });
      });
    }

    return {
      title: _stripEmojis(title || 'Nova Missão'),
      objective: _stripEmojis(objective || title),
      rewards: rewards,
      introText: _stripEmojis(introText)
    };
  }

  function _buildQuestCardEl(qData) {
    if (!qData) return null;
    var card = document.createElement('div');
    card.className = 'enc-quest-card';

    var badge = document.createElement('div');
    badge.className = 'enc-quest-badge';
    badge.textContent = '❖ CONTRATO DE AVENTURA ❖';
    card.appendChild(badge);

    var title = document.createElement('div');
    title.className = 'enc-quest-title';
    title.textContent = _stripEmojis(qData.title || 'Demanda de Valdoria');
    card.appendChild(title);

    var divLine = document.createElement('div');
    divLine.className = 'enc-quest-divider';
    card.appendChild(divLine);

    if (qData.objective) {
      var objSec = document.createElement('div');
      objSec.className = 'enc-quest-section';
      var objLbl = document.createElement('div');
      objLbl.className = 'enc-quest-label';
      objLbl.textContent = 'OBJETIVO';
      var objTxt = document.createElement('div');
      objTxt.className = 'enc-quest-obj';
      objTxt.textContent = _stripEmojis(qData.objective);
      objSec.appendChild(objLbl);
      objSec.appendChild(objTxt);
      card.appendChild(objSec);
    }

    if (qData.rewards && qData.rewards.length) {
      var rewSec = document.createElement('div');
      rewSec.className = 'enc-quest-section';
      var rewLbl = document.createElement('div');
      rewLbl.className = 'enc-quest-label';
      rewLbl.textContent = 'GLÓRIA & ESPÓLIOS';
      var rewList = document.createElement('div');
      rewList.className = 'enc-quest-rewards';
      qData.rewards.forEach(function(r) {
        var pill = document.createElement('span');
        pill.className = 'enc-quest-pill enc-quest-pill-' + (r.kind || 'default');
        pill.textContent = _stripEmojis(r.text);
        rewList.appendChild(pill);
      });
      rewSec.appendChild(rewLbl);
      rewSec.appendChild(rewList);
      card.appendChild(rewSec);
    }

    var motto = document.createElement('div');
    motto.className = 'enc-quest-motto';
    motto.textContent = 'A desolação de Valdoria desafia a bravura dos mortais.';
    card.appendChild(motto);

    return card;
  }

  /* Verifica se a tela/diálogo atual é uma decisão de aceitar ou recusar missão. */
  function _isQuestDecisionScreen(dialogue, choices) {
    if (!choices || !choices.length) return false;
    var hasAccept = false;
    var hasDecline = false;
    choices.forEach(function(c) {
      var cid = String(c.id || c.next || c.cb || c.action || '').toLowerCase();
      var cl = String(c.label || c.text || '').toLowerCase();
      var cres = String(c.result || '').toLowerCase();
      if (
        cid === 'accept' || cid.indexOf('accept') >= 0 || cid === 'unlock' ||
        cl.indexOf('aceitar') >= 0 || cl.indexOf('aceito') >= 0 ||
        cres === 'accept_quest' || cres === 'discovery_unlock' || !!c._questId || !!c.quest_id
      ) {
        hasAccept = true;
      }
      if (
        cid === 'decline' || cid.indexOf('decline') >= 0 || cid === 'defer' ||
        cl.indexOf('recusar') >= 0 || cl.indexOf('desistir') >= 0 ||
        cl.indexOf('cancelar') >= 0 || cl.indexOf('outra hora') >= 0 ||
        cl.indexOf('mudar de ideia') >= 0 || cl.indexOf('não posso') >= 0 ||
        cl.indexOf('talvez depois') >= 0 || cl.indexOf('adiar') >= 0 ||
        cl.indexOf('resistir') >= 0 || cl.indexOf('devolver') >= 0 ||
        cl.indexOf('soltar') >= 0 || cres === 'discovery_defer'
      ) {
        hasDecline = true;
      }
    });
    if (hasAccept && (hasDecline || choices.length <= 2)) return true;
    if (dialogue && (dialogue.isQuest || dialogue.quest_id || dialogue.is_quest)) return true;
    if (dialogue && dialogue.script) {
      var scriptStr = JSON.stringify(dialogue.script).toLowerCase();
      if (scriptStr.indexOf('nova miss') >= 0 || scriptStr.indexOf('contrato de aventura') >= 0 || scriptStr.indexOf('quest_contract') >= 0) {
        return true;
      }
    }
    return false;
  }

  /* ──────────────────────────────────────────────────────────────────────
     Bloco IMPACTO NO PERSONAGEM estruturado (perda de vida e condições na viagem).
     Espelha visualmente o card da cidade (.cgp-card v8-style) e anima a queda de PV.
     Mostrado SOMENTE quando algo acontece com a vida ou stats do personagem.
     DOM-safe (createElement/textContent), sem XSS, tokens canônicos do sistema. */
  function _normalizeClassKey(cls) {
    var k = (cls || '').toLowerCase()
      .replace(/[áàâã]/g, 'a').replace(/é/g, 'e').replace(/í/g, 'i')
      .replace(/[óô]/g, 'o').replace(/ú/g, 'u')
      .replace(/[\s].*/, '');
    var ALIASES = {
      fighter: 'guerreiro',
      warrior: 'guerreiro',
      guerreira: 'guerreiro',
      wizard: 'mago',
      maga: 'mago',
      rogue: 'ladino',
      ladra: 'ladino',
      ladrao: 'ladino',
      sacerdote: 'clerigo',
      sacerdotisa: 'clerigo',
      cleric: 'clerigo',
      clerica: 'clerigo',
      cleriga: 'clerigo',
      paladin: 'paladino',
      paladina: 'paladino',
      barbarian: 'barbaro',
      barbara: 'barbaro',
      barbaro: 'barbaro',
      bard: 'bardo',
      barda: 'bardo',
      ranger: 'patrulheiro',
      patrulheira: 'patrulheiro',
      warlock: 'bruxo',
      bruxa: 'bruxo',
      druid: 'druida',
      druidesa: 'druida',
      monk: 'monge',
      monja: 'monge',
      sorcerer: 'feiticeiro',
      feiticeira: 'feiticeiro',
      'meio-elfo': 'aliado'
    };
    return ALIASES[k] || k || 'guerreiro';
  }

  function _getActivePlayerObj(opts) {
    return (opts && opts.player)
      || (typeof window !== 'undefined' && (window.CURRENT_PLAYER
        || window.CITY_MOCK_PLAYER
        || (window.S && (window.S.player || (window.S.playerName ? { name: window.S.playerName, char_class: window.S.playerClass, cls: window.S.playerClass, cls_key: window.S.playerClass, gender: window.S.playerGender } : null)))))
      || null;
  }

  function _isActivePlayerName(name, opts) {
    var raw = String(name || '').trim();
    if (!raw) return false;
    var p = _getActivePlayerObj(opts);
    var pName = (p && p.name) ? String(p.name).trim() : '';
    if (!pName) return false;
    return raw.toLowerCase() === pName.toLowerCase();
  }

  function _resolvePlayerPortrait(pData) {
    var p = pData || _getActivePlayerObj();
    if (p) {
      var explicit = p.portrait || p.avatar || '';
      if (explicit) return _normalizePortraitPath(explicit);
      var rawCls = p.cls_key || p.char_class || p.hero_class || p.cls || '';
      var slug = rawCls ? _normalizeClassKey(String(rawCls)) : '';
      var VALID_SLUGS = {
        guerreiro: true, clerigo: true, mago: true, ladino: true,
        paladino: true, barbaro: true, bardo: true, patrulheiro: true,
        bruxo: true, druida: true, monge: true, feiticeiro: true
      };
      if (slug && VALID_SLUGS[slug]) {
        var prefix = (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')
          ? '../valdoria-webapp/shared/img/combat/'
          : '/shared/img/combat/';
        return _normalizePortraitPath(prefix + slug + '.webp');
      }
    }
    return '/shared/img/combat/guerreiro.webp';
  }

  function _buildPlayerImpactCardEl(line) {
    if (!line) return null;
    var p = line.player || {};
    var prevHp = (line.prevHp != null) ? line.prevHp : (p.hp || 0);
    var newHp = (line.newHp != null) ? line.newHp : (p.hp || 0);
    var hpMax = line.hpMax || p.hpMax || p.mhp || p.max_hp || 28;
    if (hpMax <= 0) hpMax = 1;
    var dmg = (line.dmg != null) ? line.dmg : Math.max(0, prevHp - newHp);
    var cond = line.condition || null;

    var prevPct = Math.max(0, Math.min(100, Math.round((prevHp / hpMax) * 100)));
    var newPct = Math.max(0, Math.min(100, Math.round((newHp / hpMax) * 100)));

    var hpRatio = newHp / hpMax;
    var hpThr = hpRatio > 0.5 ? 'high' : (hpRatio > 0.25 ? 'mid' : 'low');

    var card = document.createElement('div');
    var rawCls = (p.cls || p.hero_class || p.cls_key || 'guerreiro').toString().toLowerCase();
    var clsKey = _normalizeClassKey(rawCls);
    card.className = 'enc-pic-card' + (dmg > 0 ? ' enc-pic-card--damaged' : '') + ' cls-' + clsKey;

    // Topo: Avatar + Nome + Subtítulo + Nível
    var top = document.createElement('div');
    top.className = 'enc-pic-top';

    var av = document.createElement('div');
    av.className = 'enc-pic-avatar';
    var heraldicId = 'ic-' + clsKey;
    av.innerHTML = '<svg viewBox="0 0 120 120" style="width:24px;height:24px;fill:currentColor;" aria-hidden="true"><use href="#' + heraldicId + '"/></svg>';
    top.appendChild(av);

    var info = document.createElement('div');
    info.className = 'enc-pic-info';

    var nameEl = document.createElement('div');
    nameEl.className = 'enc-pic-name';
    nameEl.textContent = p.name || 'Aventureiro';
    info.appendChild(nameEl);

    var subEl = document.createElement('div');
    subEl.className = 'enc-pic-sub';
    var clsDisplay = p.cls || p.hero_class || 'Aventureiro';
    var raceDisplay = p.race || 'Mortal';
    subEl.textContent = clsDisplay + ' · ' + raceDisplay;
    info.appendChild(subEl);

    top.appendChild(info);

    var lvlEl = document.createElement('div');
    lvlEl.className = 'enc-pic-lvl';
    lvlEl.textContent = 'Nv ' + (p.level || p.lvl || 1);
    top.appendChild(lvlEl);

    card.appendChild(top);

    // Conteúdo: Barra de Vida com transição animada e badges
    var content = document.createElement('div');
    content.className = 'enc-pic-content';

    var hpRow = document.createElement('div');
    hpRow.className = 'enc-pic-hp-row';

    var hpHead = document.createElement('div');
    hpHead.className = 'enc-pic-hp-head';

    var hpLbl = document.createElement('div');
    hpLbl.className = 'enc-pic-hp-lbl';
    hpLbl.textContent = 'Pontos de Vida';
    hpHead.appendChild(hpLbl);

    if (dmg > 0) {
      var dmgBadge = document.createElement('span');
      dmgBadge.className = 'enc-pic-dmg-badge';
      dmgBadge.textContent = '−' + dmg + ' PV';
      hpHead.appendChild(dmgBadge);
    }

    var hpVal = document.createElement('div');
    hpVal.className = 'enc-pic-hp-val' + (hpThr === 'low' ? ' enc-pic-hp-val--low' : '');
    hpVal.textContent = newHp + ' / ' + hpMax;
    hpHead.appendChild(hpVal);

    hpRow.appendChild(hpHead);

    // Track de PV com ghost fill da perda e transição suave do fill
    var track = document.createElement('div');
    track.className = 'enc-pic-track';

    if (prevPct > newPct) {
      var ghostFill = document.createElement('div');
      ghostFill.className = 'enc-pic-ghost-fill';
      ghostFill.style.width = prevPct + '%';
      track.appendChild(ghostFill);
    }

    var fill = document.createElement('div');
    fill.className = 'enc-pic-fill enc-pic-fill--' + hpThr;
    fill.style.width = prevPct + '%';
    track.appendChild(fill);

    // Dispara animação da vida abaixando após montagem no DOM
    setTimeout(function () {
      try { fill.style.width = newPct + '%'; } catch (_) {}
    }, 60);

    hpRow.appendChild(track);
    content.appendChild(hpRow);

    // Meta row (CA e Recurso se houver)
    var metaRow = document.createElement('div');
    metaRow.className = 'enc-pic-meta-row';

    var acBadge = document.createElement('span');
    acBadge.className = 'enc-pic-meta-badge';
    acBadge.textContent = '◆ ' + (p.ac || 10) + ' CA';
    metaRow.appendChild(acBadge);

    var resName = (p.resName || p.resourceName || (window.DndRules && DndRules.classResourceName && DndRules.classResourceName(clsKey)) || 'PM');
    var curRes = (p.mp != null) ? p.mp : (p.resource != null ? p.resource : null);
    var maxRes = (p.mpMax != null) ? p.mpMax : (p.resourceMax != null ? p.resourceMax : (p.mmp != null ? p.mmp : null));
    if (maxRes && maxRes > 0) {
      var resBadge = document.createElement('span');
      resBadge.className = 'enc-pic-meta-badge enc-pic-meta-badge--mp';
      resBadge.textContent = '✦ ' + (curRes != null ? curRes : maxRes) + '/' + maxRes + ' ' + resName;
      metaRow.appendChild(resBadge);
    }

    content.appendChild(metaRow);

    // Caixa de Condição / Prejuízo se houver
    if (cond) {
      var condBox = document.createElement('div');
      condBox.className = 'enc-pic-cond-box';

      var condIcon = document.createElement('span');
      condIcon.className = 'enc-pic-cond-icon';
      condIcon.textContent = cond.icon || '◇';
      condBox.appendChild(condIcon);

      var condText = document.createElement('div');
      condText.className = 'enc-pic-cond-text';

      var condTitle = document.createElement('div');
      condTitle.className = 'enc-pic-cond-title';
      condTitle.textContent = cond.label || (typeof cond === 'string' ? cond : 'Condição Aplicada');
      condText.appendChild(condTitle);

      if (cond.desc) {
        var condDesc = document.createElement('div');
        condDesc.className = 'enc-pic-cond-desc';
        condDesc.textContent = cond.desc;
        condText.appendChild(condDesc);
      }

      condBox.appendChild(condText);
      content.appendChild(condBox);
    }

    card.appendChild(content);
    return card;
  }

  /* Bloco estruturado REAÇÕES DA COMITIVA (BG3 Approval/Disapproval UI).
     Agrupa todas as aprovações e desaprovações de companheiros em uma página
     dedicada com retratos, rótulo de postura, variação e afinidade atual. */
  function _buildCompanionApprovalBlockEl(line) {
    if (!line || !Array.isArray(line.items) || !line.items.length) return null;
    var wrap = document.createElement('div');
    wrap.className = 'enc-comp-approvals';

    var titleEl = document.createElement('div');
    titleEl.className = 'enc-comp-approvals-title';
    titleEl.textContent = line.title || '◆ REAÇÕES DA COMITIVA ◆';
    wrap.appendChild(titleEl);

    var subEl = document.createElement('div');
    subEl.className = 'enc-comp-approvals-sub';
    subEl.textContent = 'Reflexo de suas escolhas entre os aliados';
    wrap.appendChild(subEl);

    var list = document.createElement('div');
    list.className = 'enc-comp-approvals-list';

    line.items.forEach(function (it) {
      if (!it) return;
      var delta = Number(it.delta || 0);
      var isApprove = delta >= 0;
      var card = document.createElement('div');
      card.className = 'enc-comp-card ' + (isApprove ? 'enc-comp-card--approve' : 'enc-comp-card--disapprove');

      var avWrap = document.createElement('div');
      avWrap.className = 'enc-comp-portrait';
      var resolvedAv = _normalizePortraitPath(it.avatar || '')
        || (typeof window._npcPortraitByName === 'function' ? _normalizePortraitPath(window._npcPortraitByName(it.name || '')) : '')
        || _normalizePortraitPath(_resolveGenericEncounterPortrait(it.name || '', it.npc_class || ''));
      if (resolvedAv) {
        var img = document.createElement('img');
        img.src = resolvedAv;
        img.alt = it.name || 'Aliado';
        img.setAttribute('onerror', "this.onerror=null;this.src='/shared/img/ui/dialogo.webp';");
        avWrap.appendChild(img);
      } else {
        avWrap.textContent = (it.name || 'A').charAt(0).toUpperCase();
      }
      card.appendChild(avWrap);

      var info = document.createElement('div');
      info.className = 'enc-comp-info';

      var headRow = document.createElement('div');
      headRow.className = 'enc-comp-head';
      var nmEl = document.createElement('span');
      nmEl.className = 'enc-comp-name';
      nmEl.textContent = it.name || 'Companheiro';
      headRow.appendChild(nmEl);
      var _compClsText = it.npc_class ? String(it.npc_class) : '';
      if (!_compClsText && typeof window !== 'undefined') {
        var _nmLow = String(it.name || '').toLowerCase().trim();
        var _partyPools = [];
        if (window.S && Array.isArray(window.S.party)) _partyPools = _partyPools.concat(window.S.party);
        if (window.S && Array.isArray(window.S.allies)) _partyPools = _partyPools.concat(window.S.allies);
        if (window.S && window.S.player && window.S.player.party_status && typeof window.S.player.party_status === 'object') {
          Object.keys(window.S.player.party_status).forEach(function (pk) {
            var pv = window.S.player.party_status[pk];
            if (pv && typeof pv === 'object') _partyPools.push(pv);
          });
        }
        var _matchedComp = _partyPools.find(function (pc) {
          return pc && pc.name && String(pc.name).toLowerCase().trim() === _nmLow;
        });
        if (_matchedComp) {
          var _rawC = _matchedComp.class_label || _matchedComp.npc_class || _matchedComp.cls || _matchedComp.class || '';
          if (_rawC) {
            var _cStr = String(_rawC).trim();
            _compClsText = _cStr.charAt(0).toUpperCase() + _cStr.slice(1);
          }
        }
      }
      if (_compClsText) {
        var clsEl = document.createElement('span');
        clsEl.className = 'enc-comp-class';
        clsEl.textContent = _compClsText;
        headRow.appendChild(clsEl);
      }
      info.appendChild(headRow);

      var stanceEl = document.createElement('div');
      stanceEl.className = 'enc-comp-stance ' + (isApprove ? 'enc-comp-stance--approve' : 'enc-comp-stance--disapprove');
      var verb = isApprove ? 'Aprovou a sua postura' : 'Desaprovou a sua postura';
      stanceEl.textContent = verb;
      info.appendChild(stanceEl);

      var affEl = document.createElement('div');
      affEl.className = 'enc-comp-affinity';
      var totalAff = (it.new_affinity != null) ? String(it.new_affinity) : '?';
      affEl.textContent = 'Afinidade total: ' + totalAff + (totalAff.indexOf('/') >= 0 ? '' : '/100');
      info.appendChild(affEl);

      card.appendChild(info);

      var deltaPill = document.createElement('div');
      deltaPill.className = 'enc-comp-delta ' + (isApprove ? 'enc-comp-delta--approve' : 'enc-comp-delta--disapprove');
      deltaPill.textContent = (delta > 0 ? '+' : '') + delta;
      card.appendChild(deltaPill);

      list.appendChild(card);
    });

    wrap.appendChild(list);
    return wrap;
  }


  /* ──────────────────────────────────────────────────────────────────────
     Bloco FICHA DE PERSONAGEM estruturado (FASE 5 — "Ver ficha" do recruta da
     guilda, 2026-06-24). Espelha _buildRewardBlockEl: nó DOM construído via
     createElement + textContent (DOM-safe, ZERO innerHTML com dados → sem XSS).
     Layout épico (retrato grande dourado + grid de atributos) que ocupa o
     card full-height (.enc-full ligado no render quando há character_sheet).

     Contrato (server↔client):
       { type:'character_sheet',
         npc: { name, portrait(URL) },
         character: {
           class, race, level, hp, mp?, ac?,
           stats: { for:{v,m}, des:{v,m}, con:{v,m}, int:{v,m}, sab:{v,m}, car:{v,m} },
           personality:'', spells:[] } }
     EMOJI-FREE; tokens do design system (estilo via classes .enc-cs-*). */
  var _CS_STAT_ORDER = [
    ['for', 'FOR'], ['des', 'DES'], ['con', 'CON'],
    ['int', 'INT'], ['sab', 'SAB'], ['car', 'CAR']
  ];
  function _csFmtMod(m) {
    var n = (m == null) ? 0 : (m | 0);
    return (n >= 0 ? '+' : '') + n;
  }

  /* Compêndio Educativo D&D 5e: Temperamentos, Atributos, Vitais e Classes (Ordem do Usuário 2026-10) */
  var _TEMPERAMENT_INFOS = {
    'estoico': {
      title: 'Estoico · Temperamento',
      subtitle: 'Resiliência Inabalável · Calma Sob Pressão',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Aventureiros estoicos são serenos, pragmáticos e não se deixam abalar por adversidades, dor ou provocações. Diante de perigos extremos, mantêm a cabeça fria e focam na solução mais lógica e eficaz para sobreviver.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Companheiro calmo e ponderado. Não cria intrigas nem entra em pânico durante vigílias noturnas ou tempestades.\n• Em Negociações: Não se impressiona com apelos emocionais ou ameaças vazias; responde apenas a argumentos racionais e termos justos.\n• Na Estrada: Mantém a marcha constante sem reclamar de cansaço ou intempéries.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Possui alta resiliência psicológica. Em testes de resistência contra medo (condição Amedrontado), intimidações ou efeitos de abalo moral, mantém postura inabalável na linha de frente da comitiva.'
        }
      ]
    },
    'rude': {
      title: 'Ríspido · Temperamento',
      subtitle: 'Direto ao Ponto · Sem Rodeios',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Prefere aço a palavras. É áspero, direto e odeia bajulações, rodeios ou perda de tempo. Diz o que pensa sem filtro, priorizando a ação prática.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Pode soar ranzinza em conversas cotidianas, mas é leal e protege a retaguarda com ferocidade.\n• Em Negociações: Detesta enrolação. Se tentar enrolá-lo em barganhas, perderá a paciência e aumentará o valor do contrato.\n• Na Estrada: Sempre pronto para o combate, reage agressivamente a qualquer sinal de emboscada.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Eficaz em afastar curiosos, batedores e espiões através de presença intimidadora natural.'
        }
      ]
    },
    'ganancioso': {
      title: 'Ganancioso · Temperamento',
      subtitle: 'Olho no Ouro · Foco no Lucro',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Calcula cada passo pelo retorno em Valdoritas e tesouros. Sua lealdade é guiada pelo peso da bolsa e pela perspectiva de enriquecer nas masmorras.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Passa o tempo polindo equipamentos, contando moedas e avaliando os espólios obtidos nas batalhas.\n• Em Negociações: Negociador tenaz. Pechinchar com ele exige astúcia, pois ele conhece o valor exato de cada serviço.\n• Na Estrada: Altamente motivado por recompensas gordas; enfrentará perigos maiores se houver promessa de grande pilhagem.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Percepção afiada para localizar baús trancados, compartimentos secretos e gemas preciosas entre os despojos.'
        }
      ]
    },
    'nobre': {
      title: 'Nobre · Temperamento',
      subtitle: 'Honra e Dignidade · Palavra Selada',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Regido por princípios de cavalaria, decência e integridade moral. Sua palavra é uma dívida sagrada e sua postura inspira respeito.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Promove ordem e harmonia na comitiva, evitando discórdias e zelando pelo bem-estar de todos.\n• Em Negociações: Concede descontos honrados se a missão envolver defender os inocentes ou lutar por uma causa justa.\n• Na Estrada: Recusa táticas covardes ou traições, posicionando-se sempre como escudo dos mais fracos.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Inspira confiança perante guardas, nobres e clérigos da cidade, facilitando interações diplomáticas e acordos formais.'
        }
      ]
    },
    'astuto': {
      title: 'Astuto · Temperamento',
      subtitle: 'Mente Estratégica · Cálculo Tático',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Perspicaz, observador e engenhoso. Lê as entrelinhas em qualquer situação e busca sempre a vantagem tática antes de dar o primeiro passo.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Analisa mapas, rotas alternativas e hábitos das criaturas da região para antecipar armadilhas.\n• Em Negociações: Respeita interlocutores inteligentes; aceita negociar o contrato se reconhecer uma proposta vantajosa para ambos.\n• Na Estrada: Sugere posições elevadas, caminhos discretos e emboscadas bem planejadas para poupar recursos.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Vantagem tática no posicionamento inicial de combate e facilidade em testes opostos de Intuição e Percepção contra blefes.'
        }
      ]
    },
    'avido': {
      title: 'Ávido · Temperamento',
      subtitle: 'Sede de Ação · Espírito Inquieto',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Movido pela urgência de viver novas façanhas e sentir a adrenalina do perigo. Ficar parado na cidade o sufoca; ele quer a estrada e o combate.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Inquieto durante descansos longos, sempre conferindo as armas e querendo retomar a marcha o quanto antes.\n• Em Negociações: Facilmente persuadido a aceitar contratos se a proposta prometer perigos reais e ação imediata.\n• Na Estrada: O primeiro a investir contra o perigo ao menor sinal de embate.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Bônus de prontidão para combate (Iniciativa) e rapidez ao reagir a chamados de socorro na estrada.'
        }
      ]
    },
    'fanfarrao': {
      title: 'Fanfarrão · Temperamento',
      subtitle: 'Glória Pessoal · Espírito Teatral',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Extrovertido, orgulhoso e fascinado pela própria lenda. Encara a vida como uma grande narrativa onde ele é a estrela principal.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Conta relatos exagerados de suas vitórias, elevando o moral do grupo com gargalhadas e causos épicos.\n• Em Negociações: Ofende-se se seu renome for desprezado, mas cede com facilidade se receber elogios legítimos à sua destreza.\n• Na Estrada: Adora chamar a atenção dos inimigos para si e dar golpes espalhafatosos.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Chamariz natural em batalhas, atraindo o foco dos adversários para aliviar a pressão sobre conjuradores e aliados frágeis.'
        }
      ]
    },
    'cauteloso': {
      title: 'Cauteloso · Temperamento',
      subtitle: 'Prudência Metódica · Prevenção de Riscos',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Metódico, vigilante e calculista com riscos. Jamais dá um passo no escuro sem antes testar o chão e planejar uma rota de fuga segura.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Verifica armadilhas perimetrais, raciona provisões com rigor e mantém sentinelas atentas.\n• Em Negociações: Exige garantias sobre os perigos da missão; se a estrada for perigosa demais, cobrará adicionais de segurança.\n• Na Estrada: Antecipa desmoronamentos, emboscadas de salteadores e plantas venenosas.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Previne que a comitiva seja pega de surpresa (Surprise Round) em viagens e acampamentos da estrada.'
        }
      ]
    },
    'mercenario': {
      title: 'Mercenário · Temperamento',
      subtitle: 'Profissional do Aço · Eficácia Contratual',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Veterano pragmático que encara o combate como ofício. Não luta por glória nem por causas nobres: cumpre o contrato à risca enquanto o soldo estiver pago.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Cuida disciplinadamente de suas armas e armaduras; não se envolve em dilemas morais do grupo.\n• Em Negociações: Negócio é negócio. Mantém um padrão profissional e respeita contrapropostas bem fundamentadas.\n• Na Estrada: Executa ordens difíceis sem pestanejar, mantendo a disciplina da linha de batalha.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Firmeza sob fogo cerrado, disciplina de formação marcial e confiabilidade mecânica em turnos táticos.'
        }
      ]
    },
    'idealista': {
      title: 'Idealista · Temperamento',
      subtitle: 'Devoção a Princípios · Esperança Ativa',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Acredita sinceramente na redenção de Valdoria e em um propósito maior que transcende o ouro e a ambição individual.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Compartilha comida com os famintos, acolhe refugiados e incentiva os companheiros a manterem a esperança.\n• Em Negociações: Disposto a reduzir significativamente suas exigências financeiras se a causa for honrada e altruísta.\n• Na Estrada: Jamais abandona um aliado para trás, arriscando a própria vida para salvar os companheiros.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Fortalece a coesão do grupo contra o desespero e a corrupção mágica das terras desoladas.'
        }
      ]
    },
    'taciturno': {
      title: 'Taciturno · Temperamento',
      subtitle: 'Silêncio Observador · Ação Certeira',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Homem de poucas palavras e olhar penetrante. Expressa-se por gestos secos e resolve problemas com ações práticas, nunca com discursos.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Prefere os cantos escuros e vigílias solitárias. Não fala sobre o próprio passado, mas cumpre suas tarefas com perfeição.\n• Em Negociações: Comunica-se por olhares e acenos; aceita ou recusa termos sem discutir.\n• Na Estrada: Movimenta-se sem fazer ruído, tornando-se invisível para a maioria dos sentinelas inimigos.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Bônus natural em infiltração furtiva e discrição na floresta ou ruínas.'
        }
      ]
    },
    'jovial': {
      title: 'Jovial · Temperamento',
      subtitle: 'Bom Humor Contagiante · Otimismo na Estrada',
      tag: '✦ TEMPERAMENTO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Afável, empático e de riso fácil. Enxerga beleza e esperança até nas paisagens mais cinzentas e mantém o ânimo do grupo elevado.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• No Acampamento: Toca canções, compartilha histórias engraçadas e ajuda a descontrair a mente dos aventureiros feridos.\n• Em Negociações: Conquista a simpatia de mercadores e estalajadeiros, conseguindo informações e descontos sociais.\n• Na Estrada: Alivia o cansaço psicológico da comitiva, renovando as forças durante descansos curtos e longos.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Facilita o descanso do grupo, ajudando a recuperar o ânimo moral e a coesão social da comitiva.'
        }
      ]
    }
  };
  _TEMPERAMENT_INFOS['ríspido'] = _TEMPERAMENT_INFOS['rispido'] = _TEMPERAMENT_INFOS['rude'];
  _TEMPERAMENT_INFOS['ávido'] = _TEMPERAMENT_INFOS['avido'];
  _TEMPERAMENT_INFOS['fanfarrão'] = _TEMPERAMENT_INFOS['fanfarrao'];

  var _STAT_DND_INFOS = {
    'for': {
      name: 'Força (FOR)',
      sub: 'Poder Muscular · Potência Marcial',
      desc: 'Mede o poder muscular, a capacidade atlética de carregar cargas pesadas, erguer obstáculos e desferir golpes esmagadores com armas corpo a corpo pesadas (espadas, machados, martelos).',
      travel: 'Usada para saltar despenhadeiros, arrombar portas trancadas, escalar encostas íngremes e nadar contra torrentes na estrada.',
      skillsText: '• Perícia Governada: Atletismo (escalada, saltos, natação e arrombamentos).\n• Manobras Marciais: Empurrar Alvo (derrubar caído ou empurrar 1,5m) e Agarrar criatura.',
      rules: 'Determina o modificador somado às jogadas de ataque e dano com armas corpo a corpo e testes de Atletismo. Fórmula oficial: (Valor - 10) / 2 arredondado para baixo.'
    },
    'des': {
      name: 'Destreza (DES)',
      sub: 'Agilidade · Reflexos · Precisão',
      desc: 'Mede a agilidade corporal, equilíbrio, velocidade de reação, reflexos defensivos e precisão com armas à distância (arcos, bestas) e armas leves (adagas, rapieiras).',
      travel: 'Essencial para caminhar sem fazer barulho (Furtividade), desarmar armadilhas e reagir rapidamente a emboscadas na estrada.',
      skillsText: '• Perícias Governadas: Acrobacia (equilíbrio e manobras), Furtividade (esconder-se e mover-se em silêncio) e Prestidigitação (bater carteiras e manipular fechaduras).\n• Iniciativa: Bônus de rapidez somado no início de todo combate.',
      rules: 'Soma-se à Iniciativa no início do combate, à Classe de Armadura (CA) com armaduras leves ou médias, e aos testes de Acrobacia, Furtividade e Prestidigitação. Fórmula oficial: (Valor - 10) / 2.'
    },
    'con': {
      name: 'Constituição (CON)',
      sub: 'Vigor Físico · Vitalidade · Imunidade',
      desc: 'Representa a saúde do organismo, vigor físico, resistência à fadiga, fôlego e tolerância contra venenos, doenças e climas inclementes.',
      travel: 'Determina quanto o personagem aguenta de marchas forçadas sob frio extremo ou calor escaldante sem sofrer exaustão.',
      skillsText: '• Salvaguardas Vitais: Resistir a venenos, toxinas, paralisias e exaustão por intempéries da estrada.\n• Concentração em Magias: Salvaguarda para não perder feitiços ao sofrer dano (CD 10 ou metade do dano sofrido).',
      rules: 'Cada ponto de modificador de Constituição é somado aos Pontos de Vida (PV) máximos a cada nível e aos testes para manter a Concentração em magias ativas.'
    },
    'int': {
      name: 'Inteligência (INT)',
      sub: 'Agudeza Mental · Conhecimento · Memória',
      desc: 'Mede a capacidade de raciocínio dedutivo, memória acadêmica, análise lógica e domínio de teorias mágicas arcanas.',
      travel: 'Usada para decifrar runas ancestrais, identificar monstros desconhecidos, examinar pistas em ruínas e resolver enigmas mecânicos.',
      skillsText: '• Perícias Governadas: Arcanismo (magias e planos), História (guerras e lendas antigas), Investigação (procurar pistas e armadilhas ocultas), Natureza (plantas, clima e biomas) e Religião (deuses e ritos sagrados).',
      rules: 'Atributo conjurador primordial de Magos. Governa os testes de Arcanismo, História, Investigação, Natureza e Religião.'
    },
    'sab': {
      name: 'Sabedoria (SAB)',
      sub: 'Percepção Sensorial · Intuição · Força de Vontade',
      desc: 'Representa a sintonia com o ambiente ao redor, sentidos aguçados, intuição prática sobre intenções alheias e conexão espiritual com a natureza ou divindades.',
      travel: 'Fundamental para notar inimigos à espreita antes de ser emboscado, rastrear pegadas na mata e cuidar de ferimentos com primeiros socorros.',
      skillsText: '• Perícias Governadas: Adestrar Animais (acalmar feras), Intuição (discernir mentiras e intenções), Medicina (estabilizar moribundos), Percepção (notar emboscadas) e Sobrevivência (rastrear e achar água/comida).',
      rules: 'Atributo conjurador de Clérigos, Druidas e Patrulheiros. Governa os testes de Percepção, Intuição, Sobrevivência, Medicina e Adestrar Animais.'
    },
    'car': {
      name: 'Carisma (CAR)',
      sub: 'Magnetismo Pessoal · Presença · Liderança',
      desc: 'Mede a força de personalidade, confiança, eloquência persuasiva, capacidade de liderar e impor respeito ou simpatia nos outros.',
      travel: 'Permite negociar soldos menores com recrutas, convencer guardas a liberar passagens, extrair boatos valiosos em tavernas e intimidar salteadores.',
      skillsText: '• Perícias Governadas: Atuação (cantar e disfarçar-se), Blefe / Enganação (falsidades convincentes), Intimidação (impor medo moral) e Persuasão (acordos cordiais e diplomacia).',
      rules: 'Atributo conjurador de Paladinos, Bardos, Bruxos e Feiticeiros. Governa os testes de Persuasão, Intimidação, Atuação e Blefe (Enganação).'
    }
  };
  _STAT_DND_INFOS['str'] = _STAT_DND_INFOS['for'];
  _STAT_DND_INFOS['dex'] = _STAT_DND_INFOS['des'];
  _STAT_DND_INFOS['wis'] = _STAT_DND_INFOS['sab'];
  _STAT_DND_INFOS['cha'] = _STAT_DND_INFOS['car'];

  var _VITAL_DND_INFOS = {
    'PV': {
      name: 'Pontos de Vida (PV)',
      sub: 'Reserva de Sobrevivência e Vigor',
      desc: 'Representa a combinação de resistência física, fôlego e vontade de viver antes de sucumbir em batalha. Não significa necessariamente cortes fatais, mas desgaste e desvio de golpes mortais.',
      travel: 'Aventureiros com PV baixo precisam de curas imediatas ou repouso no acampamento para não correrem risco de morte iminente.',
      rules: 'Quando o PV chega a 0, o aventureiro cai inconsciente e começa a fazer salvaguardas contra a morte (3 sucessos estabilizam, 3 falhas causam a morte definitiva). Recupera PV com poções, magias curativas ou descansos.'
    },
    'CA': {
      name: 'Classe de Armadura (CA)',
      sub: 'Dificuldade para Acertar Golpes',
      desc: 'Indica o quão difícil é para um inimigo acertar um ataque certeiro contra este aventureiro, combinando a espessura da armadura, o escudo e a agilidade para esquivar.',
      travel: 'Companheiros com CA elevada (17+) funcionam como verdadeiras muralhas defensivas na linha de frente, absorvendo o impacto dos inimigos.',
      rules: 'Para acertar, o atacante rola 1d20 e soma seu Bônus de Ataque. O resultado precisa ser igual ou maior que a CA do alvo. Se for menor, o golpe ricocheteia na armadura ou é esquivado.'
    },
    'Prof.': {
      name: 'Bônus de Proficiência (Prof.)',
      sub: 'Competência Marcial e Acadêmica',
      desc: 'O bônus numérico somado a todas as jogadas e testes em que o aventureiro possui treinamento.',
      travel: 'Aumenta as chances de sucesso em sobrevivência, percepção de perigos e diálogos treinados.',
      rules: 'Escala oficial por nível: +2 (níveis 1–4), +3 (níveis 5–8), +4 (níveis 9–12), +5 (níveis 13–16) e +6 (níveis 17–20). Soma-se ao Bônus de Ataque, CD de Magias e testes de perícias treinadas.'
    },
    'Armadura': {
      name: 'Equipamento de Proteção',
      sub: 'Categoria de Armadura e Escudo',
      desc: 'A vestimenta defensiva e escudo envergados pelo aventureiro para desviar lâminas, projéteis e presas mortais.',
      travel: 'Armaduras pesadas exigem preparo físico e força muscular para não desacelerar a marcha da comitiva.',
      rules: 'Armaduras Leves somam o modificador integral de Destreza à CA. Armaduras Médias somam Destreza até o limite de +2. Armaduras Pesadas conferem CA fixa sem Destreza. Escudos conferem +2 de CA adicional.'
    },
    'Desl.': {
      name: 'Deslocamento (Desl.)',
      sub: 'Mobilidade Tática no Tabuleiro',
      desc: 'A distância máxima que este aventureiro consegue percorrer a pé em uma única rodada de combate (6 segundos) mantendo a capacidade de lutar.',
      travel: 'Permite reposicionar-se no tabuleiro, flanquear adversários, buscar cobertura atrás de rochas ou socorrer aliados caídos.',
      rules: 'Cada hexágono ou quadrado representa 1,5 metro de distância. Um deslocamento de 9 metros equivale a 6 hexágonos por turno.'
    },
    'Ataque': {
      name: 'Bônus de Ataque',
      sub: 'Precisão Ofensiva com a Arma Principal',
      desc: 'O bônus fixo somado às rolagens de ataque com a arma principal do aventureiro, refletindo anos de treino marcial e destreza de combate.',
      travel: 'Quanto maior o valor, mais consistente é o aventureiro em superar as armaduras de monstros de elite e chefes de masmorra.',
      rules: 'Calculado pela soma do Bônus de Proficiência do nível com o Modificador do Atributo da arma (Força ou Destreza). Rolagem: d20 + Bônus vs CA do inimigo.'
    },
    'CD Mag.': {
      name: 'Classe de Dificuldade Mágica (CD Mag.)',
      sub: 'Poder e Resistência de Feitiços',
      desc: 'A dificuldade imposta aos inimigos para resistirem aos feitiços e preces lançados por este conjurador.',
      travel: 'Magias com CD alta tornam muito difícil que os adversários esquivem de bolas de fogo, resistam a paralisias ou anulem bênçãos.',
      rules: 'Fórmula oficial: 8 + Bônus de Proficiência + Modificador do Atributo Conjurador (Inteligência, Sabedoria ou Carisma). O alvo deve rolar teste de resistência igual ou superior à CD para não sofrer o efeito pleno.'
    },
    'Dado Vida': {
      name: 'Dado de Vida',
      sub: 'Recuperação de Vigor em Descansos',
      desc: 'A reserva interna de fôlego do personagem que determina quanto PV ele regenera naturalmente ao parar para descansar na estrada.',
      travel: 'Usado durante Descansos Curtos na fogueira para fechar ferimentos sem gastar poções raras ou feitiços curativos.',
      rules: 'O tipo de dado depende da classe: bárbaros usam d12, guerreiros e paladinos usam d10, clérigos e ladinos usam d8, magos usam d6. Ao descansar, rola o dado e soma o modificador de Constituição ao PV recuperado.'
    },
    'PM': {
      name: 'Pontos de Mana / Magia (PM)',
      sub: 'Reserva Arcana e Divina',
      desc: 'A energia mágica disponível para lançar feitiços, bênçãos e técnicas especiais de canalização.',
      travel: 'Conjuradores sem PM tornam-se vulneráveis e dependem de truques básicos até realizarem um descanso para recarregar seus dons.',
      rules: 'Gasto a cada magia de nível conjurada. Recuperado integralmente após um Descanso Longo.'
    }
  };

  var _CLASS_DND_INFOS = {
    'paladino': {
      name: 'Paladino',
      sub: 'Guerreiro Sagrado · Defensor Juramentado',
      desc: 'Guerreiro santo vinculado por um juramento sagrado. Combina maestria marcial pesada com cura pelas mãos e destruições divinas que punem o mal.',
      role: 'Vanguarda defensiva e suporte. Cura aliados caídos e causa dano radiante devastador em monstros e mortos-vivos.',
      rules: 'Usa armaduras pesadas e escudos (d10 de Dado de Vida). Conjurador baseado em Carisma com habilidades de Destruição Divina e Canalizar Divindade.'
    },
    'guerreiro': {
      name: 'Guerreiro',
      sub: 'Mestre das Armas e Táticas Marciais',
      desc: 'Especialista supremo no combate armado e em armaduras. Versátil, resistente e disciplinado.',
      role: 'Linha de frente inabalável. Capaz de realizar múltiplos ataques por turno e recuperar fôlego rapidamente.',
      rules: 'Proficiência com todas as armas e armaduras (d10 de Dado de Vida). Recursos como Retomar o Fôlego e Surto de Ação.'
    },
    'mago': {
      name: 'Mago',
      sub: 'Erudito dos Mistérios Arcanos',
      desc: 'Estudioso das leis arcanas que molda a realidade através de fórmulas místicas, grimórios e varinhas.',
      role: 'Dano em área avassalador e controle de campo. Lança magias elementais, barreiras protetoras e encantamentos.',
      rules: 'Conjurador baseado em Inteligência (d6 de Dado de Vida). Amplo repertório de feitiços e escolas de magia.'
    },
    'clerigo': {
      name: 'Clérigo',
      sub: 'Intercessor dos Deuses · Conjurador Divino',
      desc: 'Canalizador do poder vivo de uma divindade ou dos Quatro de Valdoria. Combina poder de cura com bênçãos marciais.',
      role: 'Suporte vital e protetor do grupo. Regenera vida, remove venenos, abençoa jogadas de ataque e repele mortos-vivos.',
      rules: 'Conjurador baseado em Sabedoria (d8 de Dado de Vida). Armaduras médias/pesadas e Canalizar Divindade.'
    },
    'ladino': {
      name: 'Ladino',
      sub: 'Mestre da Furtividade e Precisão',
      desc: 'Especialista em explorar pontos fracos, emboscadas e desarmar mecanismos mortais.',
      role: 'Infiltração e dano concentrado com Ataque Furtivo. Desativa armadilhas e golpeia sem ser visto.',
      rules: 'Usa Destreza e armaduras leves (d8 de Dado de Vida). Habilidade Evasão e Ação Astuta.'
    },
    'patrulheiro': {
      name: 'Patrulheiro',
      sub: 'Guia dos Ermos e Rastreador Implacável',
      desc: 'Guerreiro dos bosques e fronteiras que conhece os hábitos das feras e os segredos da natureza.',
      role: 'Combate à distância e sobrevivência. Guia a comitiva por caminhos seguros e marca presas táticas.',
      rules: 'Combina maestria marcial com magias de Sabedoria (d10 de Dado de Vida).'
    },
    'barbaro': {
      name: 'Bárbaro',
      sub: 'Fúria Primitiva · Vigor Selvagem',
      desc: 'Combatente impetuoso que canaliza sua fúria interior para resistir a golpes brutais e despedaçar inimigos.',
      role: 'Tanque supremo da vanguarda. Absorve imensas quantidades de dano e desestabiliza as defesas inimigas.',
      rules: 'Maior Dado de Vida do jogo (d12). A Fúria concede resistência a dano físico e bônus no ataque.'
    },
    'bardo': {
      name: 'Bardo',
      sub: 'Mestre da Música, Encanto e Inspiração',
      desc: 'Artista errante cujas palavras e melodias tecem magia real, elevando o espírito dos companheiros e confundindo inimigos.',
      role: 'Versatilidade total e inspiração. Concede bônus em testes dos aliados e enfraquece adversários.',
      rules: 'Conjurador baseado em Carisma (d8 de Dado de Vida). Habilidade de Inspiração Bárdica.'
    },
    'druida': {
      name: 'Druida',
      sub: 'Guardião da Terra e das Formas Selvagens',
      desc: 'Sacerdote da natureza que comanda as tempestades, cura os feridos e transmuta o próprio corpo em feras terríveis.',
      role: 'Controle de terreno e suporte adaptável. Transforma-se em urso ou lobo na linha de frente.',
      rules: 'Conjurador baseado em Sabedoria (d8 de Dado de Vida). Forma Selvagem.'
    },
    'monge': {
      name: 'Monge',
      sub: 'Mestre da Energia Ki e Artes Marciais',
      desc: 'Guerreiro asceta que canaliza a energia vital (Ki) em golpes desarmados rápidos como raios e agilidade sobre-humana.',
      role: 'Atacante veloz e atordoador. Desvia de projéteis e paralisa adversários com Golpes Atordoantes.',
      rules: 'Combina Destreza e Sabedoria sem armadura (d8 de Dado de Vida). Pontos de Ki.'
    },
    'feiticeiro': {
      name: 'Feiticeiro',
      sub: 'Magia Inata · Poder no Sangue',
      desc: 'Portador de poder arcano congênito derivado de linhagens dracônicas ou tempestades cósmicas.',
      role: 'Explosões mágicas personalizadas via Metamagia.',
      rules: 'Conjurador baseado em Carisma (d6 de Dado de Vida). Pontos de Feitiçaria e Metamagia.'
    },
    'bruxo': {
      name: 'Bruxo',
      sub: 'Pactuário de Entidades Sobrenaturais',
      desc: 'Buscador de poder que selou um pacto misterioso com uma entidade ancestral (arquifadas, corruptores ou seres do além).',
      role: 'Disparos místicos consistentes (Rajada Mística) e magias de impacto imediato.',
      rules: 'Conjurador baseado em Carisma (d8 de Dado de Vida). Magia de Pacto recarrega em descanso curto.'
    }
  };

  var _RACE_DND_INFOS = {
    'anao': {
      name: 'Anão',
      sub: 'Resiliência da Rocha · Tradição das Montanhas',
      desc: 'Guerreiros e artesãos robustos forjados na pedra. Conhecidos pela tenacidade inabalável e lealdade férrea.',
      traits: '• Visão no Escuro (18 metros).\n• Resiliência Anã: Vantagem contra venenos e resistência a dano venenoso.\n• Constituição natural elevada.',
      rules: 'Excelente para papéis de vanguarda e guerreiros de armadura pesada.'
    },
    'elfo': {
      name: 'Elfo',
      sub: 'Graça Ancestral · Sintonia Feérica',
      desc: 'Povo longevo e elegante com sentidos sobrenaturalmente aguçados e ligação com as terras feéricas.',
      traits: '• Visão no Escuro (18 metros).\n• Ancestral Feérico: Vantagem contra ser enfeitiçado e imunidade ao sono mágico.\n• Transe: Descanso breve e meditação profunda em vez de sono comum.',
      rules: 'Destreza superior, ideal para arqueiros, conjuradores e patrulheiros.'
    },
    'humano': {
      name: 'Humano',
      sub: 'Versatilidade Notável · Ambição e Adaptação',
      desc: 'A raça mais adaptável e pioneira de Valdoria, compensando a vida mais curta com determinação e versatilidade incomparáveis.',
      traits: '• Determinação e adaptabilidade rápida a qualquer ambiente ou função marcial.\n• Aptidão para qualquer classe de combate ou magia.',
      rules: 'Versatilidade excepcional em atributos e perícias.'
    },
    'halfling': {
      name: 'Halfling',
      sub: 'Sorte Inata · Coragem Descomunal',
      desc: 'Pequenos em estatura, mas gigantes em coragem e alegria de viver. Difíceis de assustar e naturalmente afortunados.',
      traits: '• Sortudo: Rola novamente se tirar 1 natural no d20.\n• Bravura: Vantagem contra ficar amedrontado.\n• Agilidade para esquiva entre adversários maiores.',
      rules: 'Destreza elevada e proteção contra falhas críticas.'
    },
    'meio-elfo': {
      name: 'Meio-Elfo',
      sub: 'Herança Dupla · Diplomacia e Carisma',
      desc: 'União da curiosidade humana com a graça feérica. Diplomatas natos e andarilhos versáteis.',
      traits: '• Visão no Escuro e Ancestral Feérico.\n• Bônus expressivo em Carisma e versatilidade em perícias.',
      rules: 'Perfeito para bardos, paladinos, feiticeiros e líderes de comitiva.'
    },
    'draconato': {
      name: 'Draconato',
      sub: 'Sangue de Dragões · Sopro Elemental',
      desc: 'Guerreiros nobres com feições dracônicas que carregam o fogo, gelo ou eletricidade de seus ancestrais alados.',
      traits: '• Arma de Sopro elemental em área.\n• Resistência natural ao tipo de dano do seu sopro.\n• Força e Carisma marcial.',
      rules: 'Combatentes imponentes e paladinos formidáveis.'
    },
    'gnomo': {
      name: 'Gnomo',
      sub: 'Curiosidade Arcana · Engenho Inquieto',
      desc: 'Entusiastas de engenhocas e mistérios mágicos com mentes velozes e espírito alegre.',
      traits: '• Astúcia Gnômica: Vantagem em salvaguardas de INT, SAB e CAR contra magias.\n• Visão no Escuro.',
      rules: 'Inteligência prodigiosa, excelentes magos e alquimistas.'
    },
    'meio-orc': {
      name: 'Meio-Orc',
      sub: 'Ferocidade Tenaz · Sobrevivência Brutal',
      desc: 'Combatentes fortes e determinados que recusam a derrota, lutando até o último suspiro.',
      traits: '• Resistência Implacável: Ao cair a 0 PV, fica com 1 PV uma vez por descanso.\n• Ataques Selvagens: Dano crítico ampliado.',
      rules: 'Poder de destruição maciço para bárbaros e guerreiros.'
    },
    'tiefling': {
      name: 'Tiefling',
      sub: 'Ancestralidade Infernal · Fogo Sombrio',
      desc: 'Herdeiros de um pacto antigo que carregam chifres, cauda e o fogo do plano inferior em seu sangue.',
      traits: '• Resistência a dano de fogo.\n• Visão no Escuro.\n• Legado Infernal: Magias inatas de taumaturgia e repreensão infernal.',
      rules: 'Carisma e Inteligência elevados, ótimos conjuradores.'
    }
  };
  _RACE_DND_INFOS['anão'] = _RACE_DND_INFOS['anao'];
  _RACE_DND_INFOS['meio_elfo'] = _RACE_DND_INFOS['meio-elfo'];
  _RACE_DND_INFOS['meio_orc'] = _RACE_DND_INFOS['meio-orc'];

  function _normalizeDndKey(str) {
    return String(str || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  var _SUBCLASS_DND_INFOS = {
    'campeao': {
      title: 'Campeão · Arquétipo Marcial',
      subtitle: 'Aprimoramento Físico Supremo · Críticos Letais',
      desc: 'Foca no desenvolvimento absoluto da força bruta e precisão atlética. Não depende de magias ou truques complexos; confia no aço e na maestria marcial pura.',
      combat: 'Excelente na linha de frente para infligir danos massivos com armas pesadas e resistir a investidas.',
      rules: 'Crítico Aprimorado: Seus ataques com armas acertam criticamente com uma rolagem de 19 ou 20 no d20 (dobrando as chances de acerto crítico de 5% para 10%).'
    },
    'mestre_de_batalha': {
      title: 'Mestre de Batalha · Arquétipo Marcial',
      subtitle: 'Estratégia e Controle · Manobras Marciais',
      desc: 'Enxerga o combate como uma partida de xadrez tático. Utiliza técnicas marciais refinadas transmitidas por gerações de generais e veteranos de guerra.',
      combat: 'Controla a posição dos inimigos no tabuleiro, derruba adversários, desarma e concede ataques adicionais a aliados.',
      rules: 'Dados de Superioridade e Manobras de Combate: Gasta dados especiais (d8) para somar ao dano e aplicar efeitos secundários (derrubar caído, empurrar 4,5m ou fintar).'
    },
    'escola_de_evocacao': {
      title: 'Escola de Evocação · Tradição Arcana',
      subtitle: 'Poder Destrutivo Elemental · Esculpir Magias',
      desc: 'Mestre das energias destrutivas da natureza: fogo ardente, relâmpagos cortantes, frio congelante e energia trovejante.',
      combat: 'Destruição em área avassaladora de grupos inteiros de monstros sem risco para os companheiros de comitiva.',
      rules: 'Esculpir Magias: Ao conjurar magias de evocação com área de efeito (como Bola de Fogo), escolhe aventureiros aliados para passarem automaticamente na salvaguarda e não sofrerem dano algum.'
    },
    'escola_de_abjuracao': {
      title: 'Escola de Abjuração · Tradição Arcana',
      subtitle: 'Muralha Protetora Arcana · Dissipação de Feitiços',
      desc: 'Especialista em magias defensivas, escudos invisíveis, barreiras de repulsão e neutralização de feitiços hostis.',
      combat: 'Protege o grupo contra emboscadas mágicas e absorve impactos letais com barreiras de força pura.',
      rules: 'Projetor Arcano: Cria uma barreira mística protetora com Pontos de Vida próprios que absorve dano antes que atinja a vida real do mago ou de um aliado próximo.'
    },
    'assassino': {
      title: 'Assassino · Arquétipo de Ladino',
      subtitle: 'Letalidade Sorrateira · Emboscadas Mortais',
      desc: 'Mestre da dissimulação, infiltração nas sombras, venenos rápidos e ataques fulminantes contra alvos desprevenidos.',
      combat: 'Elimina alvos prioritários de elite antes que possam agir na rodada de combate.',
      rules: 'Emboscada: Vantagem em jogadas de ataque contra qualquer criatura que ainda não tenha agido no combate. Qualquer acerto contra uma criatura surpresa é automaticamente um Acerto Crítico.'
    },
    'ladrao': {
      title: 'Ladrão · Arquétipo de Ladino',
      subtitle: 'Agilidade Suprema · Mãos Rápidas',
      desc: 'Especialista em velocidade de dedos, escalada ágil, desarmar armadilhas e utilização engenhosa de itens mágicos em batalha.',
      combat: 'Flanqueia inimigos, interage com mecanismos do terreno e usa poções ou bombas como ação bônus.',
      rules: 'Mãos Rápidas & Andarilho de Telhados: Permite usar a Ação Astuta para desativar armadilhas, destrancar portas ou usar objetos como Ação Bônus.'
    },
    'dominio_da_vida': {
      title: 'Domínio da Vida · Domínio Divino',
      subtitle: 'Canalização Curativa Suprema · Preservação Vital',
      desc: 'Dedicado à preservação da vida e à canalização da luz celestial pura, restaurando corpos feridos e expurgando enfermidades.',
      combat: 'Garante que os aventureiros da comitiva permaneçam de pé mesmo após os golpes mais devastadores de monstros.',
      rules: 'Discípulo da Vida: Sempre que conjura uma magia de cura de 1º círculo ou superior, a criatura recupera PV adicionais iguais a 2 + o círculo da magia.'
    },
    'dominio_da_guerra': {
      title: 'Domínio da Guerra · Domínio Divino',
      subtitle: 'Fervor Sagrado · Aço e Bênção Bélica',
      desc: 'Canaliza o poder dos deuses das batalhas e da justiça armada. Empunha maças e martelos consagrados na vanguarda do combate.',
      combat: 'Combina armaduras pesadas e golpes extras com bênçãos que potencializam ataques do grupo.',
      rules: 'Sacerdote da Guerra & Golpe Guiado: Permite desferir um ataque marcial extra como Ação Bônus e concede +10 na jogada de ataque via Canalizar Divindade.'
    },
    'juramento_de_devocao': {
      title: 'Juramento de Devoção · Juramento Sagrado',
      subtitle: 'Cavaleiro da Luz · Justiça Inabalável',
      desc: 'Personifica o ideal de coragem, honra, compaixão e dever moral estrito. Sua espada brilha com justiça radiante contra as trevas.',
      combat: 'Muralha protetora contra mortos-vivos e corruptores, infundindo armas com poder divino.',
      rules: 'Arma Sagrada & Aura de Devoção: Adiciona modificador de Carisma a todas as jogadas de ataque com sua arma e emite aura que impede que aliados próximos sejam enfeitiçados.'
    },
    'juramento_dos_ancioes': {
      title: 'Juramento dos Anciões · Juramento Sagrado',
      subtitle: 'Guardião da Luz Primordial · Defensor da Natureza',
      desc: 'Preserva a alegria, beleza e a luz nascente do mundo contra a escuridão e desolação. Conecta a fé sagrada às forças ancestrais da floresta.',
      combat: 'Resistência mística suprema que neutraliza a potência de magias inimigas.',
      rules: 'Aura Protetora Antimagia: O paladino e companheiros próximos ganham resistência contra TODO o dano provocado por magias hostis.'
    },
    'cacador': {
      title: 'Caçador · Arquétipo de Patrulheiro',
      subtitle: 'Predador dos Ermos · Matador de Monstros',
      desc: 'Especialista em caçar as criaturas mais perigosas que assolam Valdoria: gigantes, hordas de goblins e feras selvagens.',
      combat: 'Adapta suas flechas e lâminas para explorar as vulnerabilidades específicas de presas colossais.',
      rules: 'Presa do Caçador: Habilidades como Abatedor Colossal causam +1d8 de dano extra uma vez por rodada em inimigos feridos.'
    },
    'mestre_das_feras': {
      title: 'Mestre das Feras · Arquétipo de Patrulheiro',
      subtitle: 'Vínculo Espiritual Animal · Combate em Matilha',
      desc: 'Forja uma ligação empática com uma besta leal da natureza (lobo, pantera, urso ou falcão), combatendo em coordenação harmônica.',
      combat: 'A fera atua como combatente adicional no tabuleiro, flanqueando e derrubando inimigos para o grupo.',
      rules: 'Companheiro Animal: O animal soma o bônus de proficiência do patrulheiro na CA, ataques e jogadas de dano.'
    },
    'caminho_do_berserker': {
      title: 'Caminho do Berserker · Caminho Primitivo',
      subtitle: 'Frenesi Sanguinário · Fúria Implacável',
      desc: 'Abandona toda contenção racional para se entregar a um turbilhão de violência desmedida no calor da batalha.',
      combat: 'Ofensiva avassaladora de ataques múltiplos por turno capaz de triturar chefes e monstros reforçados.',
      rules: 'Frenesi: Durante a Fúria, pode realizar um ataque corpo a corpo adicional como Ação Bônus em cada um de seus turnos.'
    },
    'guerreiro_totemico': {
      title: 'Guerreiro Totêmico · Caminho Primitivo',
      subtitle: 'Espíritos Ancestrais Ferais · Vigor Sobrenatural',
      desc: 'Guiado espiritualmente por protetores da fauna (Urso, Águia ou Lobo), absorvendo a força totêmica de guardiões místicos.',
      combat: 'O maior tanque do jogo; virtualmente invulnerável a golpes normais enquanto estiver enfurecido.',
      rules: 'Espírito Totêmico do Urso: Em Fúria, ganha resistência a TODOS os tipos de dano do jogo, com a única exceção de dano psíquico.'
    },
    'colegio_do_saber': {
      title: 'Colégio do Saber · Colégio Bárdico',
      subtitle: 'Segredos Místicos Ocultos · Sabedoria Universal',
      desc: 'Erudito andarilho que coleta baladas esquecidas, segredos arcanos de outros conjuradores e técnicas de debate perspicazes.',
      combat: 'Interrompe o sucesso dos inimigos e amplia o repertório de feitiços de qualquer escola de magia.',
      rules: 'Palavras Cortantes: Usa dados de Inspiração Bárdica como Reação para subtrair da jogada de ataque ou dano de um oponente.'
    },
    'colegio_da_bravura': {
      title: 'Colégio da Bravura · Colégio Bárdico',
      subtitle: 'Canções Épicas Marciais · Arauto da Vitória',
      desc: 'Mantém vivas as lendas de grandes façanhas através de tambores de guerra e estandartes, lutando lado a lado com guerreiros na linha de frente.',
      combat: 'Inspira ataques marciais e concede bônus na defesa e no dano dos companheiros de comitiva.',
      rules: 'Inspiração de Combate & Proficiência Marcial: Permite que aliados usem o dado de inspiração para somar à jogada de dano da arma ou à CA contra um ataque iminente.'
    },
    'circulo_da_lua': {
      title: 'Círculo da Lua · Círculo Druídico',
      subtitle: 'Metamorfose de Combate · Feras Titânicas',
      desc: 'Guardião dos aspectos mais selvagens da natureza, transformando-se rapidamente em feras mortais (lobos atrozes, ursos-pardos e elementais).',
      combat: 'Linha de frente monstruosa: atua como tanque com PV independente da besta e ataques brutais de garras e presas.',
      rules: 'Forma Selvagem de Combate: Pode transmutar-se como Ação Bônus em vez de Ação Padrão e assumir formas de feras com Nível de Desafio muito superior.'
    },
    'circulo_da_terra': {
      title: 'Círculo da Terra · Círculo Druídico',
      subtitle: 'Misticismo Terreno · Magias Primordiais',
      desc: 'Sacerdote da terra, pântanos, montanhas e florestas, preservando ritos ancestrais e controlando o ambiente natural.',
      combat: 'Controle de multidões, manipulação de terreno (raízes que prendem) e recuperação mística contínua de espaços de magia.',
      rules: 'Recuperação Natural: Durante um descanso curto, recupera espaços de magia gastos, ampliando sua longevidade em viagens longas.'
    },
    'caminho_da_palma_aberta': {
      title: 'Caminho da Palma Aberta · Tradição Monástica',
      subtitle: 'Maestria do Ki Desarmado · Controle Corporal',
      desc: 'O ápice da arte marcial desarmada. Manipula a energia vital (Ki) para desestabilizar o equilíbrio físico e neurológico dos oponentes.',
      combat: 'Derruba inimigos com facilidade, projeta alvos no chão e cancela reações de sentinelas.',
      rules: 'Técnica da Palma Aberta: Ao acertar Rajada de Golpes, pode forçar o inimigo a cair no chão (salvaguarda de Destreza), ser empurrado a até 4,5m (Força) ou perder a reação.'
    },
    'caminho_das_sombras': {
      title: 'Caminho das Sombras · Tradição Monástica',
      subtitle: 'Passos Fantasmagóricos · Espionagem Noturna',
      desc: 'Pratica artes de camuflagem, emboscadas e ilusão, utilizando as trevas e sombras como armas e portais de locomoção.',
      combat: 'Cega conjuradores adversários com zonas de Escuridão e Silêncio e flanqueia por trás instantaneamente.',
      rules: 'Artes das Sombras & Passo das Sombras: Permite teletransportar-se de uma sombra para outra a até 18 metros como Ação Bônus, ganhando vantagem no próximo ataque.'
    },
    'linhagem_draconica': {
      title: 'Linhagem Dracônica · Origem de Feitiçaria',
      subtitle: 'Magia no Sangue · Escamas Dracônicas',
      desc: 'Herdeiro do poder congênito de dragões ancestrais. A magia irrompe em sua pele na forma de escamas protetoras e chamas elementais.',
      combat: 'Conjurador resistente com alta CA natural e danos ampliados em feitiços do elemento correspondente.',
      rules: 'Resiliência Dracônica: CA natural calculada como 13 + Destreza e ganha +1 Ponto de Vida máximo por nível de personagem.'
    },
    'magia_selvagem': {
      title: 'Magia Selvagem · Origem de Feitiçaria',
      subtitle: 'Caos Primordial · Ondas do Imprevisível',
      desc: 'Canaliza a essência volátil do multiverso, onde cada feitiço pode desencadear fenômenos caóticos extraordinários.',
      combat: 'Manipula as probabilidades do destino para converter falhas em sucessos espetaculares.',
      rules: 'Marés do Caos & Surto de Magia Selvagem: Ganha Vantagem em uma jogada de ataque, teste ou salvaguarda à escolha, acionando surtos aleatórios na tabela de caos arcano.'
    },
    'o_corruptor': {
      title: 'O Corruptor · Patrono Sobrenatural',
      subtitle: 'Pacto Infernal · Vitalidade Sombria e Chamas',
      desc: 'Selou um pacto misterioso com um lorde dos planos inferiores (diabos ou demônios), trocando serviços arcanos por poderes devastadores de destruição.',
      combat: 'Absorve o vigor de cada criatura abatida para continuar lutando com vigor renovado.',
      rules: 'Bênção do Senhor Negro: Ao reduzir uma criatura hostil a 0 PV, ganha Pontos de Vida temporários iguais ao modificador de Carisma + nível de bruxo.'
    },
    'o_arquifada': {
      title: 'O Arquifada · Patrono Sobrenatural',
      subtitle: 'Pacto Feérico · Encantos e Fuga Nebulosa',
      desc: 'Vinculado a um nobre das cortes feéricas (Lorde do Verão ou Dama do Inverno), dominando magias de ilusão, encanto e sedução sobrenatural.',
      combat: 'Confunde grupos de inimigos, torna-se invisível ao sofrer dano e desestabiliza a linha de batalha adversária.',
      rules: 'Presença Feérica & Fuga Nebulosa: Pode fazer com que criaturas num cubo de 3m fiquem enfeitiçadas ou amedrontadas; ao sofrer dano, fica invisível e se teletransporta.'
    }
  };

  var _SUBRACE_DND_INFOS = {
    'humano_variante': {
      title: 'Humano Variante · Sub-raça',
      subtitle: 'Especialização Precoce · Ambição e Talento',
      desc: 'Representa humanos com determinação extraordinária e vocação específica desde a juventude.',
      traits: '• +1 em dois atributos distintos.\n• Proficiência em uma perícia adicional.\n• Um Talento à escolha.',
      rules: 'Uma das escolhas mais versáteis do RPG para customização marcial ou mágica.'
    },
    'humano_padrao': {
      title: 'Humano Padrão · Sub-raça',
      subtitle: 'Equilíbrio Universal · Versatilidade Global',
      desc: 'Humanos que desenvolveram competências sólidas e equilíbrio físico e mental em todas as áreas.',
      traits: '• +1 em TODOS os seis atributos (Força, Destreza, Constituição, Inteligência, Sabedoria e Carisma).',
      rules: 'Eleva a pontuação geral do personagem e fortalece salvaguardas diversas.'
    },
    'alto_elfo': {
      title: 'Alto Elfo · Sub-raça',
      subtitle: 'Mente Arcana Nobre · Elegância Ancestral',
      desc: 'Herdeiros de antigas tradições mágicas dos bosques superiores, com intelecto afiado e domínio dos mistérios da tecelagem arcana.',
      traits: '• +1 em Inteligência.\n• Truque de Mago inato à escolha (baseado em Inteligência).\n• Treinamento com espadas longas, espadas curtas, arcos curtos e arcos longos.\n• Idioma adicional.',
      rules: 'Perfeitos para magos, combatentes arcanos e conjuradores eruditos.'
    },
    'elfo_da_floresta': {
      title: 'Elfo da Floresta · Sub-raça',
      subtitle: 'Velocidade Silvestre · Furtividade na Natureza',
      desc: 'Habitantes dos ermos profundos com sentidos aguçados e uma conexão instintiva com o terreno florestal.',
      traits: '• +1 em Sabedoria.\n• Deslocamento ampliado para 10,5 metros (7 hexágonos por rodada).\n• Máscara da Natureza: Pode tentar se esconder mesmo sob leve folhagem, chuva forte ou névoa.',
      rules: 'Excelente para patrulheiros, druidas, monges e ladinos batedores.'
    },
    'anao_da_colina': {
      title: 'Anão da Colina · Sub-raça',
      subtitle: 'Tenacidade Rochosa · Sabedoria e Vigor',
      desc: 'Anões com sentidos intuitivos profundos, grande firmeza moral e uma resistência corporal espantosa.',
      traits: '• +1 em Sabedoria.\n• Tenacidade Anã: Seus Pontos de Vida máximos aumentam em +1 a cada nível de personagem.',
      rules: 'Concede uma reserva de vida extra cumulativa, excelente para clérigos e combatentes resistentes.'
    },
    'anao_da_montanha': {
      title: 'Anão da Montanha · Sub-raça',
      subtitle: 'Força Titânica · Forja e Aço Pesado',
      desc: 'Combatentes rudes acostumados com as altitudes gélidas e cavernas profundas, donos de força muscular descomunal.',
      traits: '• +2 em Força.\n• Treinamento com Armaduras: Proficiência inata com armaduras leves e médias.',
      rules: 'Bônus expressivo de Força que permite criar combatentes pesados e conjuradores blindados.'
    },
    'pes_leves': {
      title: 'Halfling Pés-Leves · Sub-raça',
      subtitle: 'Furtividade Ágil · Carisma Cativante',
      desc: 'Pequenos, velozes e discretos, mestres em passar despercebidos e se misturar em meio a multidões ou adversários maiores.',
      traits: '• +1 em Carisma.\n• Furtividade Natural: Pode tentar se esconder mesmo quando ocultado apenas por uma criatura que seja de tamanho Médio ou maior.',
      rules: 'O bônus facilita ataques furtivos e manobras evasivas em combate.'
    },
    'robusto': {
      title: 'Halfling Robusto · Sub-raça',
      subtitle: 'Vigor Inabalável · Resistência a Venenos',
      desc: 'Dizem carregar traços de sangue anão antigo. São mais atarracados e notavelmente resistentes a toxinas.',
      traits: '• +1 em Constituição.\n• Resiliência dos Robustos: Vantagem em salvaguardas contra veneno e resistência a dano venenoso.',
      rules: 'Excelente sobrevivência contra serpentes, aranhas gigantes e armadilhas envenenadas.'
    },
    'alto_meio_elfo': {
      title: 'Alto Meio-Elfo · Sub-raça',
      subtitle: 'Sangue Nobre Arcano · Graça Mágica',
      desc: 'Carrega com destaque a vertente nobre dos altos elfos, mantendo um truque arcano na ponta dos dedos.',
      traits: '• Um truque arcano de Mago à escolha.\n• Carisma e atributos versáteis da herança meio-élfica.',
      rules: 'Combina flexibilidade social com utilidade mística imediata.'
    },
    'meio_elfo_da_floresta': {
      title: 'Meio-Elfo da Floresta · Sub-raça',
      subtitle: 'Passos Ligeiros dos Ermos · Agilidade Primitiva',
      desc: 'Herda a agilidade dos elfos silvestres, movendo-se com passos rápidos pela mata.',
      traits: '• Deslocamento aumentado para 10,5 metros (7 hexes) ou Máscara da Natureza.',
      rules: 'Maior mobilidade tática em campo aberto e combate em turnos.'
    },
    'draconato_cromatico': {
      title: 'Draconato Cromático · Sub-raça',
      subtitle: 'Fúria Destrutiva · Sopro em Linha Concentrada',
      desc: 'Descendente de dragões vermelhos, azuis, verdes, pretos ou brancos, canalizando ferocidade elementar violenta.',
      traits: '• Sopro em Linha (9 metros de comprimento por 1,5m de largura) causando dano elemental maciço.\n• Resistência inata ao tipo de dano do sopro.',
      rules: 'Perfeito para abrir caminho entre fileiras cerradas de adversários.'
    },
    'draconato_metalico': {
      title: 'Draconato Metálico · Sub-raça',
      subtitle: 'Nobreza Ancestral · Sopro Cônico em Área',
      desc: 'Descendente de dragões dourados, prateados, de bronze, latão ou cobre, conhecidos por sua nobreza e senso de dever.',
      traits: '• Sopro em Cone (4,5 metros de abertura) cobrindo múltiplos alvos na linha de frente.\n• Resistência elemental correspondente.',
      rules: 'Excelente cobertura de área em confrontos táticos.'
    },
    'gnomo_das_rochas': {
      title: 'Gnomo das Rochas · Sub-raça',
      subtitle: 'Engenho de Artífice · Conhecimento dos Mecanismos',
      desc: 'Curiosos incansáveis com afinidade natural por engrenagens, maquinários arcanos e ferramentas de precisão.',
      traits: '• +1 em Constituição.\n• Conhecimento de Artífice: Dobra a proficiência em testes de História relacionados a itens mágicos ou mecânicos.\n• Criação de pequenos dispositivos de corda com ferramentas de funileiro.',
      rules: 'Perfeito para desvendar relíquias e armadilhas antigas em masmorras.'
    },
    'gnomo_da_floresta': {
      title: 'Gnomo da Floresta · Sub-raça',
      subtitle: 'Ilusão Natural · Amigo dos Animais',
      desc: 'Povo alegre e recluso das matas que utiliza ilusões sutis para proteger seus lares e dialoga com a fauna silvestre.',
      traits: '• +1 em Destreza.\n• Ilusionista Nato: Conhece o truque Ilusão Menor.\n• Falar com Feras Pequenas: Comunica conceitos simples com esquilos, texugos e aves.',
      rules: 'Excelente para batedores, ladinos e conjuradores discretos.'
    },
    'meio_orc_da_fronteira': {
      title: 'Meio-Orc da Fronteira · Sub-raça',
      subtitle: 'Vigilância Rústica · Instinto Rastreador',
      desc: 'Habitante das terras ermas e fronteiras perigosas, treinado na arte de rastrear salteadores e sobreviver a intempéries.',
      traits: '• Sentidos aguçados e proficiência natural em Sobrevivência ou Intimidação.\n• Resistência implacável ampliada diante de perigos ambientais.',
      rules: 'Excelente para patrulheiros, guerreiros e combatentes dos ermos.'
    },
    'meio_orc_cicatrizado': {
      title: 'Meio-Orc Cicatrizado · Sub-raça',
      subtitle: 'Veterano das Guerras · Fúria Incansável',
      desc: 'Combatente coberto de marcas e cicatrizes de batalhas passadas, cujo corpo aprendeu a ignorar a dor e a focar no golpe fatal.',
      traits: '• Potencializa os Ataques Selvagens em acertos críticos.\n• Presença intimidatória que abala o moral dos inimigos.',
      rules: 'Combatente temível na vanguarda marcial com grande impacto psicológico.'
    },
    'tiefling_infernal': {
      title: 'Tiefling Infernal · Sub-raça',
      subtitle: 'Linhagem do Fogo · Chamas de Asmodeus',
      desc: 'Carrega o sangue das fornalhas de Baator, com domínio inato sobre chamas vingativas e taumaturgia.',
      traits: '• Truque Taumaturgia inato.\n• Conjura Repreensão Infernal ao sofrer golpes em combate, queimando atacantes com fogo sagrado sombrio.',
      rules: 'Reação imediata defensiva contra atacantes corpo a corpo.'
    },
    'tiefling_abissal': {
      title: 'Tiefling Abissal · Sub-raça',
      subtitle: 'Caos do Abismo · Vigor Sobrenatural',
      desc: 'Herdeiro da entropia e ferocidade do Abismo, com pele resistente e magias que oscilam conforme as fases do dia.',
      traits: '• Pontos de Vida ampliados (+1 PV a cada dois níveis).\n• Magias inatas de caos e telecinese elemental.',
      rules: 'UA / MToF. Maior vitalidade física e resiliência contra ataques contundentes.'
    }
  };

  var _ARMOR_DND_INFOS = {
    'cota_de_malha_escudo': {
      title: 'Cota de Malha & Escudo',
      subtitle: 'Armadura Pesada & Proteção de Aço',
      desc: 'Composta por anéis de aço entrelaçados sobre acolchoamento reforçado e acompanhada por um sólido escudo heráldico.',
      combat: 'CA base de 16 a 18. Absorve flechas e desvia lâminas pesadas na linha de frente.',
      rules: 'Armadura Pesada: Concede CA fixa elevada sem somar Destreza. Exige Força 13 para deslocamento pleno. Escudo concede +2 de CA adicional.'
    },
    'placas_escudo_sagrado': {
      title: 'Placas & Escudo Sagrado',
      subtitle: 'Armadura Pesada Consagrada',
      desc: 'O ápice da metalurgia defensiva: placas articuladas de metal que cobrem o corpo inteiro, com escudo gravado de símbolos sagrados.',
      combat: 'CA base de 18 a 20. A defesa física mais intransponível do campo de batalha.',
      rules: 'Armadura de Placas: CA base 18. Escudo adiciona +2 (totalizando CA 20). Não se soma modificador de Destreza.'
    },
    'cota_de_escamas_escudo': {
      title: 'Cota de Escamas & Escudo',
      subtitle: 'Armadura Média Articulada',
      desc: 'Feita de tiras de couro reforçadas com placas metálicas sobrepostas lembrando escamas de peixe.',
      combat: 'Excelente equilíbrio entre defesa sólida e mobilidade para conjuração divina.',
      rules: 'Armadura Média: CA base 14 + modificador de Destreza (limitado a um máximo de +2). Escudo confere +2 de CA adicional.'
    },
    'armadura_de_couro_batido': {
      title: 'Couro Batido',
      subtitle: 'Armadura Leve Reforçada',
      desc: 'Couro resistente temperado em óleo quente e cravado com rebites de aço pontuais.',
      combat: 'Permite movimentos ágeis, saltos e arco e flecha sem qualquer ruído ou impedimento.',
      rules: 'Armadura Leve: CA base 12 + modificador integral de Destreza sem teto limite.'
    },
    'couro_leve_adagas': {
      title: 'Couro Leve & Adagas',
      subtitle: 'Armadura Leve de Discrição',
      desc: 'Colete de couro flexível que protege os órgãos vitais mantendo silêncio absoluto na marcha.',
      combat: 'Ideal para emboscadas, furtividade noturna e manobras acrobáticas.',
      rules: 'Armadura Leve: CA base 11 + modificador total de Destreza.'
    },
    'couro_leve_de_trovador': {
      title: 'Couro Leve de Trovador',
      subtitle: 'Armadura Leve Artística',
      desc: 'Traje elegante de couro flexível adornado com fivelas, que não limita gestos musicais ou conjurações.',
      combat: 'Mobilidade total para inspirar companheiros e esquivar de projéteis.',
      rules: 'Armadura Leve: CA base 11 + modificador total de Destreza.'
    },
    'defesa_sem_armadura': {
      title: 'Defesa sem Armadura',
      subtitle: 'Proteção Inata Corporal',
      desc: 'O aventureiro não veste armaduras metálicas pesadas; confia na couraça de seus músculos (Bárbaro) ou na intuição espiritual (Monge).',
      combat: 'Total liberdade corporal para investir, esquivar e desferir golpes relâmpago.',
      rules: 'Regra Especial: Bárbaros somam 10 + Destreza + Constituição. Monges somam 10 + Destreza + Sabedoria.'
    },
    'manto_marcial': {
      title: 'Manto Marcial',
      subtitle: 'Vestimenta de Treino Monástico',
      desc: 'Túnica ascética tradicional que permite amplitude máxima de chutes, saltos e técnicas desarmadas.',
      combat: 'Defesa baseada inteiramente na velocidade de reação e sentidos aguçados.',
      rules: 'Defesa sem Armadura: CA calculada somando 10 + modificador de Destreza + modificador de Sabedoria.'
    },
    'armadura_de_madeira_escudo': {
      title: 'Armadura de Madeira & Escudo',
      subtitle: 'Proteção Natural Druídica',
      desc: 'Placas de casca de ferro tratada e couro curtido com escudo de carvalho maciço.',
      combat: 'Respeita o tabu druídico contra o uso de armaduras de metal forjado.',
      rules: 'Armadura Média Alternativa: CA base 14 + Destreza (máx +2) e +2 pelo escudo.'
    },
    'manto_arcano_escudo': {
      title: 'Manto Arcano & Escudo',
      subtitle: 'Vestimenta de Seda Mística',
      desc: 'Manto bordado com fios de proteção arcana e símbolos de dissipação.',
      combat: 'Não impõe desvantagens em conjuração e combina perfeitamente com a magia Escudo Arcano (+5 CA).',
      rules: 'Sem Armadura: CA 10 + Destreza. Potencializado por magias como Armadura Arcana (CA 13 + Des).'
    },
    'escamas_draconicas': {
      title: 'Escamas Dracônicas',
      subtitle: 'Proteção Natural Mística',
      desc: 'A pele é reforçada por escamas cintilantes originadas do sangue ancestral de dragões.',
      combat: 'Proteção rígida permanente sem o peso de metais.',
      rules: 'Resiliência Dracônica: CA base 13 + modificador de Destreza de forma passiva.'
    },
    'couro_de_pacto': {
      title: 'Couro de Pacto',
      subtitle: 'Armadura Leve de Bruxo',
      desc: 'Couro enegrecido temperado com cinzas de planos sobrenaturais.',
      combat: 'Proteção discreta que mantém as mãos livres para disparar rajadas místicas.',
      rules: 'Armadura Leve: CA base 11 + modificador total de Destreza.'
    }
  };

  function _openSheetInfoDialog(info) {
    if (!info) return;
    var ov = _ensureChoiceDetailOverlay();
    var card = ov.querySelector('.enc-cd-card');
    if (!card) return;

    var sectionsHtml = (info.sections || []).map(function(s) {
      return '<div class="enc-cd-section">' +
        '<div class="enc-cd-section-title">' + _stripEmojis(s.title) + '</div>' +
        '<div class="enc-cd-box" style="white-space:pre-line;line-height:1.58;font-size:max(13.5px, calc(13.5px * var(--v-font-scale, 1)));">' +
          _stripEmojis(s.text || s.html || '') +
        '</div>' +
      '</div>';
    }).join('');

    var badgeRowHtml = info.tag ? ('<div class="enc-cd-badge-row"><span class="enc-cd-badge" style="color:#ffd700;">' + _stripEmojis(info.tag) + '</span>' + (info.extraBadge ? ('<span class="enc-cd-badge">' + _stripEmojis(info.extraBadge) + '</span>') : '') + '</div>') : '';

    card.innerHTML =
      '<button type="button" class="enc-cd-close" aria-label="Fechar" id="enc-sheet-info-x">✕</button>' +
      '<div class="enc-cd-title">' + _stripEmojis(info.title || 'Detalhes') + '</div>' +
      (info.subtitle ? '<div class="enc-cd-subtitle">' + _stripEmojis(info.subtitle) + '</div>' : '') +
      badgeRowHtml +
      '<div class="enc-cd-divider"></div>' +
      sectionsHtml +
      '<div class="enc-cd-actions" style="margin-top:14px;">' +
        '<button type="button" class="enc-cd-btn-confirm" id="enc-sheet-info-btn" style="width:100%;">' +
          '← Entendido / Voltar à Ficha' +
        '</button>' +
      '</div>';

    var closeFn = function(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      _closeChoiceDetailDialog();
    };
    var xBtn = card.querySelector('#enc-sheet-info-x');
    if (xBtn) xBtn.addEventListener('click', closeFn);
    var okBtn = card.querySelector('#enc-sheet-info-btn');
    if (okBtn) okBtn.addEventListener('click', closeFn);

    try {
      if (!ov.open && typeof ov.showModal === 'function') ov.showModal();
      else if (!ov.open) ov.setAttribute('open', '');
    } catch (_e) {
      ov.setAttribute('open', '');
    }
    ov.classList.add('active');
  }

  function _showTemperamentDetail(persName) {
    var raw = String(persName || '').trim();
    var key = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var data = _TEMPERAMENT_INFOS[key] || _TEMPERAMENT_INFOS[raw.toLowerCase()] || null;
    if (!data) {
      data = {
        title: raw + ' · Temperamento',
        subtitle: 'Personalidade e Postura em Viagem',
        tag: '✦ TEMPERAMENTO',
        sections: [
          {
            title: 'O Que Significa na Prática?',
            text: 'Define como este aventureiro encara os perigos de Valdoria, como reage sob pressão e de que maneira se relaciona com os demais membros da comitiva.'
          },
          {
            title: 'Influência no Grupo & Viagem',
            text: 'Impacta as conversas de acampamento, diálogos na estrada e a propensão a aceitar termos de contrato e barganhas.'
          },
          {
            title: 'Regras & Mecânica',
            text: 'Molda os traços de personalidade, ideais, vínculos e falhas que orientam as decisões de interpretação e reações morais do personagem.'
          }
        ]
      };
    }
    _openSheetInfoDialog(data);
  }

  function _showStatDetail(statKey, statLabel, val, mod) {
    var sk = String(statKey || '').toLowerCase();
    var info = _STAT_DND_INFOS[sk] || {
      name: statLabel + ' (' + sk.toUpperCase() + ')',
      sub: 'Atributo do Personagem',
      desc: 'Mede as capacidades físicas ou mentais do aventureiro.',
      travel: 'Influencia testes de perícia e desafios encontrados durante as viagens.',
      rules: 'A pontuação define o modificador somado a jogadas de d20. Fórmula: (Valor - 10) / 2.'
    };
    var sections = [
      { title: 'O Que Significa na Prática?', text: info.desc },
      { title: 'Influência no Grupo & Viagem', text: info.travel }
    ];
    if (info.skillsText) {
      sections.push({ title: 'Perícias & Testes Governados (d20)', text: info.skillsText });
    }
    sections.push({
      title: 'Regras & Mecânica',
      text: info.rules + '\n\n• Valor Deste Personagem: ' + val + '\n• Modificador Atual: ' + _csFmtMod(mod) + ' (somado a jogadas e testes deste atributo)'
    });
    _openSheetInfoDialog({
      title: info.name + ': ' + val + ' [' + _csFmtMod(mod) + ']',
      subtitle: info.sub,
      tag: '✦ ATRIBUTO D&D 5E',
      extraBadge: 'Modificador ' + _csFmtMod(mod),
      sections: sections
    });
  }

  function _showVitalDetail(label, val, ch) {
    var info = _VITAL_DND_INFOS[label] || {
      name: label,
      sub: 'Estatística de Combate e Sobrevivência',
      desc: 'Métrica de combate fundamental para a resistência do aventureiro.',
      travel: 'Afeta o desempenho em batalha e na marcha.',
      rules: 'Calculado de acordo com as regras canônicas do sistema.'
    };
    _openSheetInfoDialog({
      title: info.name + ': ' + val,
      subtitle: info.sub,
      tag: '✦ VITAL DE COMBATE',
      sections: [
        { title: 'O Que Significa na Prática?', text: info.desc },
        { title: 'Influência no Grupo & Viagem', text: info.travel },
        { title: 'Regras & Mecânica', text: info.rules + '\n\n• Valor Registrado: ' + val }
      ]
    });
  }

  function _showClassDetail(clsName) {
    var raw = String(clsName || '').trim();
    var key = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var data = _CLASS_DND_INFOS[key] || {
      name: raw,
      sub: 'Classe de Aventureiro',
      desc: 'A vocação principal que define os talentos marciais ou mágicos do personagem.',
      role: 'Determina a função em combate e o repertório de técnicas disponíveis.',
      rules: 'Define Dados de Vida, proficiências em armas, armaduras e progressão de habilidades.'
    };
    _openSheetInfoDialog({
      title: data.name + ' · Classe',
      subtitle: data.sub,
      tag: '✦ CLASSE D&D 5E',
      sections: [
        { title: 'O Que Significa na Prática?', text: data.desc },
        { title: 'Papel no Grupo & Combate', text: data.role },
        { title: 'Regras & Mecânica', text: data.rules }
      ]
    });
  }

  function _showSubclassDetail(subclsName, clsName) {
    var raw = String(subclsName || '').trim();
    var key = _normalizeDndKey(raw);
    var data = _SUBCLASS_DND_INFOS[key] || {
      title: raw + ' · Sub-classe',
      subtitle: 'Especialização de ' + (clsName || 'Classe'),
      desc: 'Representa a especialização temática e doutrinária escolhida pelo aventureiro dentro de sua classe, concedendo poderes exclusivos e técnicas avançadas.',
      combat: 'Diferencia o estilo de combate do personagem, aprimorando dano, cura, suporte ou defesas místicas conforme o caminho trilhado.',
      rules: 'Subclasses desbloqueiam arquétipos e habilidades de prestígio que enriquecem o repertório de combate da comitiva.'
    };
    _openSheetInfoDialog({
      title: data.title,
      subtitle: data.subtitle,
      tag: '✦ SUB-CLASSE D&D 5E',
      sections: [
        { title: 'O Que Significa na Prática?', text: data.desc },
        { title: 'Papel no Grupo & Combate', text: data.combat },
        { title: 'Regras & Mecânica', text: data.rules }
      ]
    });
  }

  function _showRaceDetail(raceName) {
    var raw = String(raceName || '').trim();
    var key = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var data = _RACE_DND_INFOS[key] || {
      name: raw,
      sub: 'Raça e Ancestralidade',
      desc: 'A linhagem biológica e cultural que confere dons inatos, sentidos especiais e resistências naturais ao personagem.',
      traits: 'Concede traços raciais específicos como Visão no Escuro, bônus de atributos ou resistências elementais.',
      rules: 'A raça fornece a base fisiológica e ancestral do aventureiro.'
    };
    _openSheetInfoDialog({
      title: data.name + ' · Raça',
      subtitle: data.sub,
      tag: '✦ RAÇA & ANCESTRALIDADE',
      sections: [
        { title: 'O Que Significa na Prática?', text: data.desc },
        { title: 'Traços Raciais Marcantes', text: data.traits },
        { title: 'Regras & Mecânica', text: data.rules }
      ]
    });
  }

  function _showSubraceDetail(subraceName, raceName) {
    var raw = String(subraceName || '').trim();
    var key = _normalizeDndKey(raw);
    var data = _SUBRACE_DND_INFOS[key] || {
      title: raw + ' · Sub-raça',
      subtitle: 'Ramificação de ' + (raceName || 'Raça'),
      desc: 'Representa um ramo regional ou linhagem específica da raça, com adaptações anatômicas e culturais próprias.',
      traits: 'Confere bônus adicionais de atributos, perícias ou resistências únicas (como a tenacidade dos Anões da Colina ou a magia dos Altos Elfos).',
      rules: 'Sub-raças complementam os traços da raça base com talentos específicos de ancestralidade.'
    };
    _openSheetInfoDialog({
      title: data.title,
      subtitle: data.subtitle,
      tag: '✦ SUB-RAÇA D&D 5E',
      sections: [
        { title: 'O Que Significa na Prática?', text: data.desc },
        { title: 'Traços Marcantes de Sub-raça', text: data.traits },
        { title: 'Regras & Mecânica', text: data.rules }
      ]
    });
  }

  function _showArmorDetail(armorName) {
    var raw = String(armorName || '').trim();
    var key = _normalizeDndKey(raw);
    var data = _ARMOR_DND_INFOS[key] || {
      title: raw,
      subtitle: 'Equipamento de Proteção e Defesa',
      desc: 'Vestimenta de proteção que desvia ataques e absorve impactos de armas e garras na linha de frente.',
      combat: 'Garante que o aventureiro aguente o choque de combate em masmorras e emboscadas na estrada.',
      rules: 'Armaduras definem a Classe de Armadura (CA) base. Armaduras Leves somam toda a Destreza; Médias somam até +2; Pesadas conferem proteção rígida fixa; Escudos concedem +2 de CA.'
    };
    _openSheetInfoDialog({
      title: data.title + ' · Armadura',
      subtitle: data.subtitle,
      tag: '✦ ARMADURA D&D 5E',
      sections: [
        { title: 'O Que Significa na Prática?', text: data.desc },
        { title: 'Impacto no Grupo & Combate', text: data.combat },
        { title: 'Regras & Mecânica', text: data.rules }
      ]
    });
  }

  function _showAbilityDetail(ab, clsName, subclsName) {
    var aName = ab.name || 'Habilidade';
    var aType = ab.type || 'Especial';
    _openSheetInfoDialog({
      title: aName,
      subtitle: 'Habilidade de ' + aType + (clsName ? ' · ' + clsName : ''),
      tag: '✦ HABILIDADE D&D 5E',
      extraBadge: aType.toUpperCase(),
      sections: [
        {
          title: 'O Que Faz em Batalha e na Estrada',
          text: ab.desc || 'Habilidade marcial ou mágica especial de combate.'
        },
        {
          title: 'Dicas Táticas & Uso Prático',
          text: '• Em combates em turnos, esta técnica é ativada pelo aventureiro conforme a situação exigir (ação padrão, bônus ou reação).\n• Habilidades de suporte ou cura podem salvar aliados da inconsciência em momentos críticos.'
        },
        {
          title: 'Regras & Mecânica',
          text: 'Habilidade oficial integrada ao sistema de combate tático, respeitando alcance, consumo de recursos e regras do livro de regras canônico.'
        }
      ]
    });
  }

  function _showPriceDetail(cost, ch) {
    _openSheetInfoDialog({
      title: 'Soldo de Contrato · ' + cost + ' Valdoritas',
      subtitle: 'Custo de Ingresso na Comitiva de Aventura',
      tag: '✦ SOLDO & CONTRATO',
      sections: [
        {
          title: 'O Que Significa na Prática?',
          text: 'Este é o valor em Valdoritas necessário para contratar este aventureiro e tê-lo ao seu lado nas estradas, masmorras e combates de Valdoria. O pagamento é realizado uma única vez no momento da assinatura do pacto.'
        },
        {
          title: 'Influência no Grupo & Viagem',
          text: '• Ao ingressar na sua comitiva (limite de até 3 aliados ativos), o aventureiro lutará ao seu lado em todas as batalhas em turnos.\n• Utilizará suas magias e técnicas para proteger o grupo e participará das decisões nos acampamentos da estrada.'
        },
        {
          title: 'Regras & Economia',
          text: 'O soldo base é calculado pelo nível marcial, classe e histórico do aventureiro. Você pode tentar reduzir o valor através de testes de Pechinchar (Carisma / Persuasão) ou Intimidar antes de fechar o contrato.'
        }
      ]
    });
  }

  function _buildCharacterSheetEl(line) {
    var npc = line.npc || {};
    var ch = line.character || {};
    var box = document.createElement('div');
    box.className = 'enc-cs';

    /* 1. Retrato grande dourado (clicável → lightbox). */
    var portraitURL = npc.portrait || '';
    var pWrap = document.createElement('div');
    pWrap.className = 'enc-cs-portrait-wrap';
    if (portraitURL) {
      var img = document.createElement('img');
      img.className = 'enc-cs-portrait v-zoomable';
      img.alt = '';
      img.loading = 'lazy';
      img.src = portraitURL;
      img.setAttribute('data-zoom-name', npc.name || '');
      img.setAttribute('data-zoom-desc', '');
      img.setAttribute('onerror', "this.style.display='none';");
      var _csName = npc.name || '';
      var _csTap = function (e) {
        if (e) {
          if (e.stopPropagation) e.stopPropagation();
          if (e.preventDefault) e.preventDefault();
        }
        if (typeof window.showLightbox === 'function') {
          window.showLightbox(portraitURL, _csName, '');
        }
      };
      img.addEventListener('click', _csTap);
      img.addEventListener('pointerup', _csTap);
      img.style.cursor = 'pointer';
      pWrap.appendChild(img);
    }
    box.appendChild(pWrap);

    /* 2. Nome destacado. */
    var nameEl = document.createElement('div');
    nameEl.className = 'enc-cs-name';
    nameEl.textContent = npc.name || 'Aventureiro';
    box.appendChild(nameEl);

    /* 3. Preço atual em destaque interativo (Ordem do Usuário 2026-10). */
    var cost = (ch.cost != null) ? ch.cost : (npc.cost != null ? npc.cost : null);
    if (cost != null && cost > 0) {
      var priceBadge = document.createElement('div');
      priceBadge.className = 'enc-cs-price-badge enc-cs-interactive';
      priceBadge.setAttribute('role', 'button');
      priceBadge.setAttribute('tabindex', '0');
      priceBadge.setAttribute('title', 'Tocar para ver detalhes sobre o soldo e contratação');
      priceBadge.innerHTML = '<span class="vi vi-coin sm"></span> Soldo Atual: <b>' + cost + ' Valdoritas</b>';
      priceBadge.addEventListener('click', function(e) {
        e.stopPropagation();
        _showPriceDetail(cost, ch);
      });
      box.appendChild(priceBadge);
    }

    /* 4. Subtítulo descritivo. */
    var clsLabel = String(ch['class'] || '');
    var subclsLabel = String(ch.subclass || '');
    var raceLabel = String(ch.race || '');
    var subraceLabel = String(ch.subrace || '');
    var lvl = (ch.level != null) ? (ch.level | 0) : 1;

    var subParts = [];
    if (clsLabel) subParts.push(clsLabel + (subclsLabel ? ' (' + subclsLabel + ')' : ''));
    if (raceLabel) subParts.push(raceLabel + (subraceLabel ? ' (' + subraceLabel + ')' : ''));
    subParts.push('Nível ' + lvl);

    var subEl = document.createElement('div');
    subEl.className = 'enc-cs-sub';
    subEl.textContent = subParts.join(' · ');
    box.appendChild(subEl);

    /* 5. Linha de Meta-badges interativos (Classe, Sub-classe, Raça, Sub-raça). */
    var tagsRow = document.createElement('div');
    tagsRow.className = 'enc-cs-tags-row';

    if (clsLabel) {
      var bCls = document.createElement('div');
      bCls.className = 'enc-cs-meta-badge enc-cs-interactive';
      bCls.setAttribute('role', 'button');
      bCls.setAttribute('tabindex', '0');
      bCls.setAttribute('title', 'Tocar para ver explicação da classe ' + clsLabel);
      bCls.innerHTML = '<span>◆</span> <b>' + clsLabel + '</b>';
      bCls.addEventListener('click', function(e) {
        e.stopPropagation();
        _showClassDetail(clsLabel);
      });
      tagsRow.appendChild(bCls);
    }
    if (subclsLabel) {
      var bSubcls = document.createElement('div');
      bSubcls.className = 'enc-cs-meta-badge enc-cs-interactive';
      bSubcls.setAttribute('role', 'button');
      bSubcls.setAttribute('tabindex', '0');
      bSubcls.setAttribute('title', 'Tocar para ver explicação da sub-classe ' + subclsLabel);
      bSubcls.innerHTML = '<span>✦</span> <span>' + subclsLabel + '</span>';
      bSubcls.addEventListener('click', function(e) {
        e.stopPropagation();
        _showSubclassDetail(subclsLabel, clsLabel);
      });
      tagsRow.appendChild(bSubcls);
    }
    if (raceLabel) {
      var bRace = document.createElement('div');
      bRace.className = 'enc-cs-meta-badge enc-cs-interactive';
      bRace.setAttribute('role', 'button');
      bRace.setAttribute('tabindex', '0');
      bRace.setAttribute('title', 'Tocar para ver explicação da raça ' + raceLabel);
      bRace.innerHTML = '<span>◆</span> <b>' + raceLabel + '</b>';
      bRace.addEventListener('click', function(e) {
        e.stopPropagation();
        _showRaceDetail(raceLabel);
      });
      tagsRow.appendChild(bRace);
    }
    if (subraceLabel) {
      var bSubrace = document.createElement('div');
      bSubrace.className = 'enc-cs-meta-badge enc-cs-interactive';
      bSubrace.setAttribute('role', 'button');
      bSubrace.setAttribute('tabindex', '0');
      bSubrace.setAttribute('title', 'Tocar para ver explicação da sub-raça ' + subraceLabel);
      bSubrace.innerHTML = '<span>⚙️</span> <span>' + subraceLabel + '</span>';
      bSubrace.addEventListener('click', function(e) {
        e.stopPropagation();
        _showSubraceDetail(subraceLabel, raceLabel);
      });
      tagsRow.appendChild(bSubrace);
    }
    if (ch.armor_type) {
      var bArmor = document.createElement('div');
      bArmor.className = 'enc-cs-meta-badge enc-cs-interactive';
      bArmor.setAttribute('role', 'button');
      bArmor.setAttribute('tabindex', '0');
      bArmor.setAttribute('title', 'Tocar para ver detalhes de ' + ch.armor_type);
      bArmor.innerHTML = '<span>◆</span> <span>' + _stripEmojis(ch.armor_type) + '</span>';
      bArmor.addEventListener('click', function(e) {
        e.stopPropagation();
        _showArmorDetail(ch.armor_type);
      });
      tagsRow.appendChild(bArmor);
    }
    box.appendChild(tagsRow);

    /* 6. Linha de vitais interativos (PV / CA / Proficiência / Deslocamento / Bônus Ataque / Dado de Vida / PM). */
    var vitals = [];
    if (ch.hp != null) vitals.push(['PV', String(ch.hp | 0)]);
    if (ch.ac != null) vitals.push(['CA', String(ch.ac | 0)]);
    if (ch.prof != null) vitals.push(['Prof.', String(ch.prof).indexOf('+') === 0 ? String(ch.prof) : ('+' + (ch.prof | 0))]);
    if (ch.speed) vitals.push(['Desl.', String(ch.speed).split(' ')[0]]);
    if (ch.attack_bonus) vitals.push(['Ataque', String(ch.attack_bonus)]);
    if (ch.spell_dc) vitals.push(['CD Mag.', String(ch.spell_dc)]);
    if (ch.hit_die) vitals.push(['Dado Vida', String(ch.hit_die)]);
    else if (ch.mp != null && (ch.mp | 0) > 0) vitals.push(['PM', String(ch.mp | 0)]);

    if (vitals.length) {
      var vRow = document.createElement('div');
      vRow.className = 'enc-cs-vitals';
      vitals.forEach(function (v) {
        var pill = document.createElement('div');
        pill.className = 'enc-cs-vital enc-cs-interactive';
        pill.setAttribute('role', 'button');
        pill.setAttribute('tabindex', '0');
        pill.setAttribute('title', 'Tocar para ver explicação de ' + v[0]);
        pill.addEventListener('click', function(e) {
          e.stopPropagation();
          _showVitalDetail(v[0], v[1], ch);
        });
        var vl = document.createElement('span');
        vl.className = 'enc-cs-vital-lbl';
        vl.textContent = v[0];
        var vv = document.createElement('span');
        vv.className = 'enc-cs-vital-val';
        vv.textContent = v[1];
        pill.appendChild(vl);
        pill.appendChild(vv);
        vRow.appendChild(pill);
      });
      box.appendChild(vRow);
    }

    /* 7. Grid de 6 atributos interativos D&D 5e (valor + modificador). */
    var stats = ch.stats || {};
    var grid = document.createElement('div');
    grid.className = 'enc-cs-grid';
    _CS_STAT_ORDER.forEach(function (s) {
      var st = stats[s[0]] || {};
      var v = (st.v != null) ? (st.v | 0) : 0;
      var m = (st.m != null) ? (st.m | 0) : 0;
      var cell = document.createElement('div');
      cell.className = 'enc-cs-stat enc-cs-interactive';
      cell.setAttribute('role', 'button');
      cell.setAttribute('tabindex', '0');
      cell.setAttribute('title', 'Tocar para ver explicação de ' + s[1]);
      cell.addEventListener('click', function(e) {
        e.stopPropagation();
        _showStatDetail(s[0], s[1], v, m);
      });
      var lbl = document.createElement('div');
      lbl.className = 'enc-cs-stat-lbl';
      lbl.textContent = s[1];
      var val = document.createElement('div');
      val.className = 'enc-cs-stat-val';
      val.textContent = String(v);
      var mod = document.createElement('div');
      mod.className = 'enc-cs-stat-mod';
      mod.textContent = _csFmtMod(m);
      cell.appendChild(lbl);
      cell.appendChild(val);
      cell.appendChild(mod);
      grid.appendChild(cell);
    });
    box.appendChild(grid);

    /* 8. Habilidades interativas e o que fazem (Ordem do Usuário 2026-10). */
    var abilities = Array.isArray(ch.abilities) ? ch.abilities : [];
    if (abilities.length > 0) {
      var abSec = document.createElement('div');
      abSec.className = 'enc-cs-section';
      var abTitle = document.createElement('div');
      abTitle.className = 'enc-cs-section-title';
      abTitle.textContent = '◆ Habilidades & O que Fazem';
      abSec.appendChild(abTitle);

      var abList = document.createElement('div');
      abList.className = 'enc-cs-abilities-list';
      abilities.forEach(function (ab) {
        var card = document.createElement('div');
        card.className = 'enc-cs-ability-card enc-cs-interactive';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('title', 'Tocar para ver detalhes da habilidade ' + (ab.name || ''));
        card.addEventListener('click', function(e) {
          e.stopPropagation();
          _showAbilityDetail(ab, clsLabel, subclsLabel);
        });

        var head = document.createElement('div');
        head.className = 'enc-cs-ability-header';
        var nameSpan = document.createElement('span');
        nameSpan.className = 'enc-cs-ability-name';
        nameSpan.textContent = ab.name || 'Habilidade';
        var typeSpan = document.createElement('span');
        typeSpan.className = 'enc-cs-ability-type';
        typeSpan.textContent = ab.type || 'Especial';
        head.appendChild(nameSpan);
        head.appendChild(typeSpan);

        var descDiv = document.createElement('div');
        descDiv.className = 'enc-cs-ability-desc';
        descDiv.textContent = ab.desc || '';

        card.appendChild(head);
        card.appendChild(descDiv);
        abList.appendChild(card);
      });
      abSec.appendChild(abList);
      box.appendChild(abSec);
    } else {
      /* Fallback clássico caso abilities não venha populado */
      var spells = (ch.spells || []).filter(Boolean).map(String);
      if (spells.length) {
        box.appendChild(_csSection('Habilidades & Magias', spells, 'enc-cs-skills', function(sp) {
          _showAbilityDetail({ name: sp, type: 'Magia', desc: 'Magia ou truque de conjuração memorizado pelo aventureiro.' }, clsLabel, subclsLabel);
        }));
      }
    }

    /* 9. Seção Temperamento Interativa (Ordem do Usuário 2026-10). */
    if (ch.personality) {
      box.appendChild(_csSection('Temperamento', [String(ch.personality)], 'enc-cs-pers', function(pers) {
        _showTemperamentDetail(pers);
      }));
    }

    return box;
  }

  /* Seção rotulada da ficha (título dourado + chips/linha de itens, DOM-safe). */
  function _csSection(title, items, chipCls, onItemClick) {
    var sec = document.createElement('div');
    sec.className = 'enc-cs-section';
    var t = document.createElement('div');
    t.className = 'enc-cs-section-title';
    t.textContent = title;
    sec.appendChild(t);
    var list = document.createElement('div');
    list.className = 'enc-cs-chips';
    items.forEach(function (it) {
      var chip = document.createElement('span');
      chip.className = 'enc-cs-chip ' + (chipCls || '');
      chip.textContent = it;
      if (typeof onItemClick === 'function') {
        chip.classList.add('enc-cs-interactive');
        chip.setAttribute('role', 'button');
        chip.setAttribute('tabindex', '0');
        chip.setAttribute('title', 'Tocar para ver explicação detalhada de ' + it);
        chip.addEventListener('click', function(e) {
          e.stopPropagation();
          onItemClick(it);
        });
      }
      list.appendChild(chip);
    });
    sec.appendChild(list);
    return sec;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Item detail mini-dialog (item I, 2026-06-18) — nas escolhas de COMPRA o
  // thumbnail do item é clicável e abre ESTE detalhe (imagem grande + stats +
  // descrição). É um <dialog> PRÓPRIO em showModal() → empilha ACIMA do
  // enc-choices-overlay (top-layer nativo) e ao fechar volta pra lista de
  // compra que continua aberta embaixo. Item misterioso/não-identificado NÃO
  // chega aqui (sem spoiler). Alimentado por
  // ch.itemInfo = { rarityColor, rarityLabel, lines:[html], desc, tags:[label] }.
  // ──────────────────────────────────────────────────────────────────────
  function _itemImgSrc(slug) {
    return ((window.vItemsConfig && window.vItemsConfig.pngBase) || '/shared/img/items/') + slug + '.webp';
  }
  function _ensureItemDetailOverlay() {
    var ov = document.getElementById('enc-item-detail-overlay');
    if (ov && ov.tagName.toLowerCase() === 'dialog') return ov;
    if (ov) ov.parentNode.removeChild(ov);
    ov = document.createElement('dialog');
    ov.id = 'enc-item-detail-overlay';
    ov.innerHTML = '<div class="enc-id-card" role="document"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function(e) { if (e.target === ov) _closeItemDetail(); });
    ov.addEventListener('cancel', function(e) { e.preventDefault(); _closeItemDetail(); });
    return ov;
  }
  function _closeItemDetail() {
    var ov = document.getElementById('enc-item-detail-overlay');
    if (!ov) return;
    try { if (ov.close && ov.open) ov.close(); } catch (_e) {}
    ov.classList.remove('active');
  }
  function _openItemDetailDialog(ch) {
    if (!ch || !ch.itemName || ch.mysterious) return;
    var ov = _ensureItemDetailOverlay();
    var card = ov.querySelector('.enc-id-card');
    if (!card) return;
    var info = ch.itemInfo || {};
    var slug = _rewardItemSlug(ch.itemName);
    var hasImg = !!(slug && window.vItems && typeof window.vItems.has === 'function' && window.vItems.has(slug));
    var rarityCol = info.rarityColor || '#d4c8b0';
    var nameEsc = String(ch.itemName).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    card.innerHTML =
      '<button class="enc-id-close" type="button" aria-label="Fechar">✕</button>' +
      (hasImg
        ? '<div class="enc-id-img-wrap"><img class="enc-id-img" alt="" src="' + _itemImgSrc(slug) + '"></div>'
        : '<div class="enc-id-img-wrap"><div class="vitem-placeholder"><span class="vitem-placeholder-symbol" style="font-size:38px;">?</span></div></div>') +
      '<div class="enc-id-name" style="color:' + rarityCol + '">' + nameEsc + '</div>' +
      (info.rarityLabel ? '<div class="enc-id-rarity" style="color:' + rarityCol + '">' + info.rarityLabel + '</div>' : '') +
      ((info.lines && info.lines.length) ? '<div class="enc-id-divider"></div><div class="enc-id-stats">' + info.lines.join('<br>') + '</div>' : '') +
      (info.desc ? '<div class="enc-id-divider"></div><div class="enc-id-desc">' + info.desc + '</div>' : '') +
      ((info.tags && info.tags.length) ? '<div class="enc-id-tags">' + info.tags.map(function (t) { return '<span class="enc-id-tag">' + t + '</span>'; }).join('') + '</div>' : '');
    var cb = card.querySelector('.enc-id-close');
    if (cb) cb.addEventListener('click', _closeItemDetail);
    if (typeof ov.showModal === 'function') {
      try { if (!ov.open) ov.showModal(); } catch (_e) { ov.classList.add('active'); }
    } else { ov.classList.add('active'); }
  }
  /* item I: thumbnail clicável do item numa choice de COMPRA (qualquer choice
     com ch.itemName). Retorna o <span> do thumb, ou null se não é item. */
  function _buildChoiceItemThumb(ch) {
    if (!ch || !ch.itemName) return null;
    var thumb = document.createElement('span');
    thumb.className = 'enc-cho-item-thumb';
    if (ch.mysterious) {
      thumb.classList.add('enc-cho-item-mys');
      thumb.textContent = '?';
      thumb.setAttribute('aria-label', 'Item misterioso');
      thumb.setAttribute('title', 'Item misterioso');
      thumb.addEventListener('click', function (e) {
        e.stopPropagation(); e.preventDefault();
        if (typeof window.vToast === 'function') window.vToast('Item misterioso — descubra ao adquirir.', 'info');
      });
      return thumb;
    }
    var slug = _rewardItemSlug(ch.itemName);
    if (slug && window.vItems && typeof window.vItems.has === 'function' && window.vItems.has(slug)) {
      var img = document.createElement('img');
      img.className = 'enc-cho-item-img';
      img.alt = '';
      img.loading = 'lazy';
      img.src = _itemImgSrc(slug);
      img.setAttribute('onerror', "this.style.display='none';this.parentNode.classList.add('enc-cho-item-mys');this.parentNode.textContent='?';");
      thumb.appendChild(img);
    } else {
      thumb.classList.add('enc-cho-item-mys');
      thumb.textContent = '?';
    }
    thumb.classList.add('enc-cho-item-thumb--clickable');
    thumb.setAttribute('role', 'button');
    thumb.setAttribute('title', 'Ver detalhes');
    thumb.addEventListener('click', function (e) {
      e.stopPropagation(); e.preventDefault();
      _openItemDetailDialog(ch);
    });
    return thumb;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Choice sub-overlay AAA (task #49) — module-level public API.
  // Reabrível, fechável via ✕ / ESC / backdrop / botão Voltar.
  // z-index 9700 (acima do encounter 9500 e city popup 9000).
  // ──────────────────────────────────────────────────────────────────────

  /* Tradução EN→PT-BR de keys de skill/atributo no badge de CD das choices.
     A1.4 (auditoria #90): delega ao canônico DndRules.skillLabelPT (fonte
     única; animal_handling='Lidar com Animais' — decisão A1.4). Fallback local
     pra entry points sem dnd-rules-shared.js. Preserva strings já em PT-BR
     (callers da viagem/cidade passam label pronto): key desconhecida retorna
     o valor original — NUNCA clobbera label legítimo. */
  var _SKILL_LABEL_PT = {
    strength: 'Força', dexterity: 'Destreza', constitution: 'Constituição',
    intelligence: 'Inteligência', wisdom: 'Sabedoria', charisma: 'Carisma',
    athletics: 'Atletismo', acrobatics: 'Acrobacia', stealth: 'Furtividade',
    sleight_of_hand: 'Prestidigitação', arcana: 'Arcanismo', history: 'História',
    investigation: 'Investigação', nature: 'Natureza', religion: 'Religião',
    animal_handling: 'Lidar com Animais', insight: 'Intuição', medicine: 'Medicina',
    perception: 'Percepção', survival: 'Sobrevivência', deception: 'Enganação',
    intimidation: 'Intimidação', performance: 'Atuação', persuasion: 'Persuasão'
  };
  function _skillLabelPT(s) {
    if (!s) return '';
    if (window.DndRules && typeof window.DndRules.skillLabelPT === 'function') {
      return window.DndRules.skillLabelPT(s);
    }
    return _SKILL_LABEL_PT[String(s).toLowerCase()] || s;
  }

  var _STAT_LABEL_PT = {
    str: 'Força',
    dex: 'Destreza',
    con: 'Constituição',
    int: 'Inteligência',
    wis: 'Sabedoria',
    cha: 'Carisma'
  };

  /* Escala Canônica D&D 5e de Classe de Dificuldade (PHB p. 174 / DMG p. 238).
     Explicação didática para pessoas que não entendem D&D ou RPG. */
  function _getDcBenchmarkInfo(dc) {
    var n = Number(dc);
    if (isNaN(n) || n <= 0) return null;
    if (n <= 5) return { tier: 'Muito Fácil', desc: 'Tarefa simples; qualquer aventureiro com atenção básica obtém sucesso.' };
    if (n <= 10) return { tier: 'Fácil', desc: 'Exige esforço comum; superada com tranquilidade por aventureiros treinados.' };
    if (n <= 15) return { tier: 'Moderado', desc: 'Exige competência real, preparo ou atributos adequados para o êxito.' };
    if (n <= 20) return { tier: 'Difícil', desc: 'Desafio árduo; exige treino especializado, bônus expressivos ou sorte no d20.' };
    if (n <= 25) return { tier: 'Muito Difícil', desc: 'Grande façanha de sobrevivência que apenas especialistas experientes alcançam.' };
    return { tier: 'Quase Impossível', desc: 'Proeza lendária nos limites absolutos da capacidade mortal.' };
  }

  /* Choice detail modal (janela menor explicativa) */
  function _ensureChoiceDetailOverlay() {
    var ov = document.getElementById('enc-choice-detail-overlay');
    if (ov && ov.tagName.toLowerCase() === 'dialog') return ov;
    if (ov) ov.parentNode.removeChild(ov);
    ov = document.createElement('dialog');
    ov.id = 'enc-choice-detail-overlay';
    ov.innerHTML = '<div class="enc-cd-card" role="document"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function(e) {
      if (e.target === ov) _closeChoiceDetailDialog();
    });
    ov.addEventListener('cancel', function(e) {
      e.preventDefault();
      _closeChoiceDetailDialog();
    });
    return ov;
  }

  function _closeChoiceDetailDialog() {
    var ov = document.getElementById('enc-choice-detail-overlay');
    if (!ov) return;
    try { if (ov.close && ov.open) ov.close(); } catch (_e) {}
    ov.classList.remove('active');
  }

  function _isChoiceConfirmable(ch, opts) {
    if (!ch) return false;
    var total = (opts && (opts.totalChoices != null ? opts.totalChoices : (opts.choices ? opts.choices.length : null)));
    if (total === 1) return false;
    var cid = String(ch.id || ch.next || '').toLowerCase();
    var ccb = String(ch.cb || '').toLowerCase();
    var clabel = String(ch.label || '').toLowerCase();
    if (cid === 'close' || cid === 'leave' || cid === 'back' || cid === 'done' || ccb === 'close') return false;
    if (clabel.indexOf('continuar') >= 0 || clabel.indexOf('voltar') >= 0 || clabel.indexOf('despedir') >= 0) return false;

    // Ordem do Usuário 2026-10: Decisão de Aceitar ou Recusar Missão no Contrato de Aventura NÃO deve ter janela de confirmação secundária.
    var cres = String(ch.result || '').toLowerCase();
    var isQuestChoice = !!(opts && opts.isQuestScreen) ||
      (cid === 'accept' || cid.indexOf('accept') >= 0 || clabel.indexOf('aceitar') >= 0 || clabel.indexOf('aceito') >= 0 || cres === 'accept_quest' || cres === 'discovery_unlock' || !!ch._questId || !!ch.quest_id) ||
      (cid === 'decline' || cid.indexOf('decline') >= 0 || clabel.indexOf('recusar') >= 0 || clabel.indexOf('desistir') >= 0 || clabel.indexOf('cancelar') >= 0 || clabel.indexOf('outra hora') >= 0 || clabel.indexOf('adiar') >= 0 || cres === 'discovery_defer');
    if (isQuestChoice) return false;

    return !!(
      ch.isPrep ||
      ch.isCombat ||
      (ch.cost && ch.cost > 0) ||
      ch.requireConfirm ||
      cid === 'jrn_go' ||
      cid === 'jrn_cancel'
    );
  }

  function _openChoiceDetailDialog(ch, opts) {
    if (!ch) return;
    // REGRA SOBERANA (Ordem do Usuário 2026-10): Quando existir apenas uma opção,
    // ou opção puramente narrativa/conversacional, a janela NUNCA deverá aparecer.
    if (!_isChoiceConfirmable(ch, opts)) {
      if (opts && typeof opts.onChoice === 'function') opts.onChoice(ch);
      return;
    }
    var ov = _ensureChoiceDetailOverlay();
    var card = ov.querySelector('.enc-cd-card');
    if (!card) return;

    var cid = String(ch.id || ch.next || ch.cb || '').toLowerCase();
    var clabel = String(ch.label || '').toLowerCase();
    var cres = String(ch.result || '').toLowerCase();
    var isQuestChoice = !!(opts && opts.isQuestScreen) ||
      (cid === 'accept' || cid.indexOf('accept') >= 0 || clabel.indexOf('aceitar') >= 0 || clabel.indexOf('aceito') >= 0 || cres === 'accept_quest' || cres === 'discovery_unlock' || !!ch._questId || !!ch.quest_id) ||
      (cid === 'decline' || cid.indexOf('decline') >= 0 || clabel.indexOf('recusar') >= 0 || clabel.indexOf('desistir') >= 0 || clabel.indexOf('cancelar') >= 0 || clabel.indexOf('outra hora') >= 0 || clabel.indexOf('adiar') >= 0 || cres === 'discovery_defer');
    var isAcceptQuest = isQuestChoice && (cid === 'accept' || cid.indexOf('accept') >= 0 || clabel.indexOf('aceitar') >= 0 || clabel.indexOf('aceito') >= 0 || cres === 'accept_quest' || cres === 'discovery_unlock' || !!ch._questId || !!ch.quest_id);
    var isDeclineQuest = isQuestChoice && !isAcceptQuest && (cid === 'decline' || cid.indexOf('decline') >= 0 || clabel.indexOf('recusar') >= 0 || clabel.indexOf('desistir') >= 0 || clabel.indexOf('cancelar') >= 0 || clabel.indexOf('outra hora') >= 0 || clabel.indexOf('adiar') >= 0 || cres === 'discovery_defer');

    var rawLabel = ((ch.label && String(ch.label).trim()) || 'Opção').replace(/\s*\[[^\]]*(?:CD\s*\d+|\d+\s*CD)[^\]]*\]\s*/gi, ' ').trim();
    var sTxt = '';
    var detectedSub = '';
    if (ch.speech) {
      sTxt = _cleanSpeechText(ch.speech);
    } else if (ch.label) {
      var _lblTrim = String(ch.label).trim();
      var _dashM = _lblTrim.match(/^([^—–]+?)\s*[—–]\s*([“"][^”"]+[”"])\s*(?:\((.*?)\))?$/);
      if (_dashM) {
        sTxt = _cleanSpeechText(_dashM[2]);
        detectedSub = _dashM[1].trim();
      } else {
        var _colonM = _lblTrim.match(/^([^:]+?)\s*:\s*([“"][^”"]+[”"])$/);
        if (_colonM) {
          sTxt = _cleanSpeechText(_colonM[2]);
          detectedSub = _colonM[1].trim();
        } else {
          var _tm = _lblTrim.match(/^(?:[◆◇⚔\s]*)\s*\[(.*?)\]\s*(.*)$/);
          if (_tm) {
            var _pot = _tm[2].trim();
            var _qParen = _pot.match(/^([“"][^”"]+[”"])\s*(?:\((.*?)\))?$/);
            if (_qParen) {
              sTxt = _cleanSpeechText(_qParen[1]);
              if (_qParen[2]) detectedSub = _qParen[2].trim();
            } else if (_pot.indexOf('“') === 0 || (_pot.indexOf('"') === 0 && _pot.length > 2)) {
              sTxt = _cleanSpeechText(_pot);
            } else if (_pot.charAt(0) === '(' && _pot.charAt(_pot.length - 1) === ')') {
              sTxt = _cleanSpeechText(_pot);
            }
          } else if (_lblTrim.indexOf('— "') === 0 || _lblTrim.indexOf('— “') === 0 || _lblTrim.indexOf('“') === 0 || (_lblTrim.indexOf('"') === 0 && _lblTrim.length > 2)) {
            sTxt = _cleanSpeechText(_lblTrim);
          }
        }
      }
    }

    var chDc = ch.dc || (ch.check && ch.check.dc);
    var chSkill = ch.skill || (ch.check && (ch.check.skill || ch.check.stat));
    if (!chDc) {
      var cdExtMatch = String(ch.label || '').match(/\[\s*(?:CD\s*(\d+)\s+([A-Za-zÀ-ú\s]+)|([A-Za-zÀ-ú\s]+)\s+CD\s*(\d+))\s*\]/i);
      if (cdExtMatch) {
        chDc = cdExtMatch[1] || cdExtMatch[4];
        chSkill = (cdExtMatch[2] || cdExtMatch[3] || '').trim();
      }
    }

    var _normSpeech = String(sTxt || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
    var _normRaw = rawLabel.replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
    var isRawLabelPureSpeech = !!(_normSpeech && (_normRaw === _normSpeech || rawLabel.indexOf('“') === 0 || rawLabel.indexOf('"') === 0));

    var titleText = rawLabel;
    var subtitleText = '';
    var dlg = (opts && opts.dialogue) || _currentRenderState || null;
    var questTitle = '';
    if (dlg) {
      if (dlg.title && dlg.title !== 'Escolher ação' && dlg.title !== 'ENCONTRO') questTitle = dlg.title;
      else if (dlg.npc && dlg.npc.name) questTitle = dlg.npc.name;
      if (dlg.script && Array.isArray(dlg.script)) {
        for (var si = 0; si < dlg.script.length; si++) {
          var st = dlg.script[si];
          if (st.type === 'quest_contract' && st.quest && st.quest.title) {
            questTitle = st.quest.title; break;
          }
          if (st.text) {
            var pq = _parseQuestDetails(st.text);
            if (pq && pq.title) { questTitle = pq.title; break; }
          }
        }
      }
    }
    if (!questTitle && ch._questId && typeof GUILD_QUEST_DETAILS !== 'undefined' && GUILD_QUEST_DETAILS[ch._questId]) {
      questTitle = GUILD_QUEST_DETAILS[ch._questId].title;
    }

    if (isAcceptQuest) {
      titleText = questTitle ? ('Aceitar Missão: ' + questTitle) : 'Aceitar Contrato de Aventura';
      subtitleText = 'Contrato de Aventura · Compromisso de Honra';
    } else if (isDeclineQuest) {
      titleText = questTitle ? ('Recusar Missão: ' + questTitle) : 'Recusar Chamado';
      subtitleText = 'Retirada Cautelosa';
    } else if (ch.title) {
      titleText = ch.title;
      subtitleText = ch.subtitle || '';
    } else if (isRawLabelPureSpeech) {
      // Quando o rótulo é a própria fala entre aspas, gera um título de ação contextual
      if (detectedSub) {
        titleText = detectedSub;
      } else if (chDc && chSkill) {
        titleText = 'Teste de ' + _skillLabelPT(chSkill) + ' (CD ' + chDc + ')';
      } else if (ch.tag) {
        titleText = '[' + ch.tag.toUpperCase() + '] Resposta do Aventureiro';
      } else if (ch.isCombat) {
        titleText = 'Desafio de Combate';
      } else if (cid === 'boon') {
        titleText = 'Prece e Bênção Especial';
      } else if (cid === 'spar') {
        titleText = 'Treino e Desafio';
      } else if (cid === 'scribe') {
        titleText = 'Inscrição Arcana';
      } else if (cid === 'lift') {
        titleText = 'Ação Furtiva';
      } else if (cid === 'forage') {
        titleText = 'Coleta de Ervas';
      } else if (cid === 'imbue') {
        titleText = 'Consagração de Luz';
      } else if (cid === 'gossip') {
        titleText = 'Sondagem de Boatos';
      } else if (cid === 'totem') {
        titleText = 'Comunhão com Espíritos';
      } else if (cid === 'focus') {
        titleText = 'Foco e Meditação';
      } else if (cid === 'arm') {
        titleText = 'Desafio de Força';
      } else if (cid === 'spark') {
        titleText = 'Canalização Arcana';
      } else if (cid === 'whisper') {
        titleText = 'Sussurro Obscuro';
      } else if (cid === 'pray') {
        titleText = 'Prece e Devoção';
      } else if (cid === 'tactics') {
        titleText = 'Alinhamento Tático';
      } else if (cid === 'story') {
        titleText = 'História de Batalha';
      } else if (cid === 'rumor') {
        titleText = 'Sondagem de Rumores';
      } else if (cid.indexOf('emp_') === 0) {
        titleText = 'Apoio e Empatia';
      } else if (cid.indexOf('prag_') === 0) {
        titleText = 'Conselho Pragmático';
      } else if (cid.indexOf('check_') === 0) {
        titleText = 'Perspectiva e Perícia';
      } else if (cid.indexOf('prov_') === 0) {
        titleText = 'Desafio e Provocação';
      } else {
        titleText = 'Resposta do Personagem';
      }
      subtitleText = (chDc && chSkill) ? ('Desafio de perícia · ' + _skillLabelPT(chSkill)) : 'Interação de Diálogo';
    } else if (rawLabel.indexOf(':') !== -1) {
      var parts = rawLabel.split(':');
      titleText = parts[0].trim();
      subtitleText = parts.slice(1).join(':').trim();
    } else if (ch.id === 'jrn_go') {
      titleText = 'Partir em marcha padrão';
      subtitleText = 'Marcha Padrão · Ritmo Comum';
    } else if (ch.id === 'jrn_cancel') {
      titleText = 'Permanecer na cidade';
      subtitleText = 'Permanecer na Cidade · Cancelar';
    } else if (ch.isPrep) {
      subtitleText = 'Postura Tática de Estrada';
    }
    if (ch.subtitle && !subtitleText) {
      subtitleText = ch.subtitle;
    }
    var _normSubTitle = String(subtitleText || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
    if (_normSubTitle && _normSpeech && _normSubTitle === _normSpeech) {
      subtitleText = (chDc && chSkill) ? ('Desafio de perícia · ' + _skillLabelPT(chSkill)) : '';
    }

    var statBadge = '';
    if (ch.stat && ch.isPrep) {
      var sName = _STAT_LABEL_PT[ch.stat] || ch.stat.toUpperCase();
      statBadge = '<span class="enc-cd-badge">✦ Vantagem em ' + sName + '</span>';
    } else if (ch.isPrep) {
      statBadge = '<span class="enc-cd-badge">Postura Tática</span>';
    } else if (ch.stat && ch.advantage) {
      var sName = _STAT_LABEL_PT[ch.stat] || ch.stat.toUpperCase();
      statBadge = '<span class="enc-cd-badge">✦ Vantagem em ' + sName + '</span>';
    } else if (ch.advantage) {
      statBadge = '<span class="enc-cd-badge" style="color:#ffd700;">✦ Vantagem</span>';
    } else if (ch.stat) {
      var sName = _STAT_LABEL_PT[ch.stat] || ch.stat.toUpperCase();
      statBadge = '<span class="enc-cd-badge">Teste de ' + sName + '</span>';
    }
    if (chDc && chSkill) {
      statBadge += '<span class="enc-cd-badge">CD ' + chDc + ' · ' + _skillLabelPT(chSkill) + '</span>';
    } else if (ch.cost) {
      statBadge += '<span class="enc-cd-badge" style="color:#ffd700;">' + ch.cost + ' ' + _VCOIN + '</span>';
    }
    // Ordem do Usuário 2026-10: Spoilers de consequências (Renome +X) em escolhas BANIDOS para preservar a imersão de RPG de mesa D&D 5e.

    var speechHtml = '';
    var isThought = (sTxt && ((sTxt.charAt(0) === '(' && sTxt.charAt(sTxt.length - 1) === ')') || (sTxt.charAt(0) === '*' && sTxt.charAt(sTxt.length - 1) === '*'))) || !!ch.is_thought || !!ch.thought;
    if (sTxt) {
      speechHtml =
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title">' + (isThought ? 'Pensamento do Personagem' : 'Fala / Resposta do Personagem') + '</div>' +
          '<div class="enc-cd-box enc-cd-speech' + (isThought ? ' enc-cd-thought' : '') + '">' + (isThought ? _coinify(sTxt) : ('“' + _coinify(sTxt) + '”')) + '</div>' +
        '</div>';
    }

    var descHtml = '';
    if (isAcceptQuest) {
      descHtml =
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title">O Que Está Sendo Escolhido</div>' +
          '<div class="enc-cd-box">Você assume formalmente o encargo de cumprir este objetivo. Sua palavra como aventureiro é selada perante a desolação e os perigos de Valdoria.</div>' +
        '</div>';
    } else if (isDeclineQuest) {
      descHtml =
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title">O Que Está Sendo Escolhido</div>' +
          '<div class="enc-cd-box">Você decide declinar a incumbência neste momento, priorizando sua sobrevivência e recusando o peso deste fardo.</div>' +
        '</div>';
    } else if (ch.desc && !sTxt) {
      var _cDesc = _stripEmojis(ch.desc).trim();
      var _normDesc = _cDesc.replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
      var _normTitle = String(titleText || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
      var _normSub = String(subtitleText || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
      if (_normDesc && _normDesc !== _normSpeech && _normDesc !== _normTitle && _normDesc !== _normSub) {
        descHtml =
          '<div class="enc-cd-section">' +
            '<div class="enc-cd-section-title">O Que Está Sendo Escolhido</div>' +
            '<div class="enc-cd-box">' + _cDesc + '</div>' +
          '</div>';
      }
    } else if (!sTxt) {
      var intentText = (detectedSub || '').trim();
      var _normIntent = intentText.replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
      var _normTitle = String(titleText || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
      var _normSub = String(subtitleText || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
      if (_normIntent && _normIntent !== _normSpeech && _normIntent !== _normTitle && _normIntent !== _normSub) {
        descHtml =
          '<div class="enc-cd-section">' +
            '<div class="enc-cd-section-title">O Que Está Sendo Escolhido</div>' +
            '<div class="enc-cd-box">' + _stripEmojis(_coinify(intentText)) + '</div>' +
          '</div>';
      }
    }

    var resultsHtml = '';
    var resultParts = [];
    if (isAcceptQuest) {
      resultParts.push('<div>✦ O contrato será formalmente inscrito em seu <b>Diário de Aventuras</b>.</div>');
      resultParts.push('<div>✦ As recompensas prometidas (XP, Valdoritas e espólios garantidos) serão concedidas ao concluir o objetivo.</div>');
      resultParts.push('<div>◆ Desafios e perigos mortais aguardam no local designado. Prepare suas provisões e armas.</div>');
    } else if (isDeclineQuest) {
      resultParts.push('<div>✦ A missão não será iniciada agora.</div>');
      resultParts.push('<div>✦ Você continuará livre para seguir viagem ou retornar aos seus afazeres na cidade em segurança.</div>');
    } else {
      if (ch.prepText) {
        resultParts.push('<div class="enc-cd-flavor">' + ch.prepText + '</div>');
      }
      if (ch.isPrep) {
        resultParts.push('<div>✦ <b>Benefício na Estrada:</b> Concede <b>Vantagem</b> (rolagem de 2d20, escolhendo o maior valor) no primeiro teste do atributo correspondente durante a viagem, auxiliando a superar perigos e emboscadas.</div>');
      } else if (ch.id === 'jrn_go') {
        resultParts.push('<div>Avanço pelo trajeto em ritmo normal, sem bônus adicionais de postura e sem penalidades prévias.</div>');
      } else if (ch.id === 'jrn_cancel') {
        resultParts.push('<div>A viagem é suspensa em segurança, retornando à cidade sem passagem de tempo ou perda de recursos.</div>');
      } else if (ch.dc || (ch.check && ch.check.dc)) {
        var dcVal = ch.dc || (ch.check && ch.check.dc);
        var bench = _getDcBenchmarkInfo(dcVal);
        if (bench) {
          resultParts.push('<div>✦ <b>Dificuldade (CD ' + dcVal + '): ' + bench.tier + '</b> — ' + bench.desc + '</div>');
        }

      } else if (ch.isCombat) {
        resultParts.push('<div style="color:#df7262;">⚔ <b>Combate Iminente:</b> Enfrentará os adversários em batalha tática em grade hexagonal.</div>');
      }
      if (ch.possibleResults || ch.results) {
        resultParts.push('<div>' + (ch.possibleResults || ch.results) + '</div>');
      }
      if (ch.cost) {
        resultParts.push('<div>Custo de <b>' + ch.cost + ' ' + _VCOIN + '</b> debitado de suas posses para confirmar.</div>');
      }
    }

    if (resultParts.length > 0) {
      resultsHtml =
        '<div class="enc-cd-section">' +
          '<div class="enc-cd-section-title">Parâmetros da Ação</div>' +
          '<div class="enc-cd-box" style="display:flex; flex-direction:column; gap:6px;">' +
            resultParts.join('') +
          '</div>' +
        '</div>';
    }

    var confirmLabel = (isAcceptQuest) ? 'Aceitar Missão'
      : (isDeclineQuest) ? 'Confirmar Recusa'
      : (ch.isPrep) ? 'Adotar esta Postura'
      : (ch.id === 'jrn_go') ? 'Partir em Marcha Padrão'
      : (ch.id === 'jrn_cancel') ? 'Permanecer na Cidade'
      : (ch.isCombat) ? 'Entrar em Combate'
      : (isThought) ? 'Confirmar Decisão'
      : (ch.speech || sTxt) ? 'Dizer isto e Confirmar'
      : (ch.confirmLabel) ? ch.confirmLabel
      : (ch.dc || ch._tactical_options) ? 'Confirmar e Rolar'
      : 'Confirmar Escolha';

    card.innerHTML =
      '<button class="enc-cd-close" type="button" aria-label="Fechar">✕</button>' +
      '<div class="enc-cd-title">' + _stripEmojis(_coinify(titleText)) + '</div>' +
      (subtitleText ? '<div class="enc-cd-subtitle">' + _stripEmojis(subtitleText) + '</div>' : '') +
      (statBadge ? '<div class="enc-cd-badge-row">' + statBadge + '</div>' : '') +
      '<div class="enc-cd-divider"></div>' +
      speechHtml +
      descHtml +
      resultsHtml +
      '<div class="enc-cd-actions">' +
        '<button type="button" class="enc-cd-btn-confirm">✔ ' + confirmLabel + '</button>' +
        '<button type="button" class="enc-cd-btn-back">← Voltar às opções</button>' +
      '</div>';

    var closeBtn = card.querySelector('.enc-cd-close');
    var backBtn = card.querySelector('.enc-cd-btn-back');
    var confirmBtn = card.querySelector('.enc-cd-btn-confirm');

    if (closeBtn) closeBtn.addEventListener('click', _closeChoiceDetailDialog);
    if (backBtn) backBtn.addEventListener('click', _closeChoiceDetailDialog);
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function() {
        _closeChoiceDetailDialog();
        closeChoices(true);
        if (typeof ch.cb === 'function') {
          try { ch.cb(ch); } catch (_eCb) { console.warn('[ENC] ch.cb threw', _eCb); }
          return;
        }
        if (opts && typeof opts.onChoice === 'function') {
          opts.onChoice(ch);
        }
      });
    }

    if (typeof ov.showModal === 'function') {
      try { if (!ov.open) ov.showModal(); } catch (_e) { ov.classList.add('active'); }
    } else {
      ov.classList.add('active');
    }
  }

  function _openTravelPrepGuideDialog(choices, opts) {
    var ov = _ensureChoiceDetailOverlay();
    var card = ov.querySelector('.enc-cd-card');
    if (!card) return;

    var choicesSummaryHtml = '';
    if (choices && choices.length) {
      choicesSummaryHtml = '<div class="enc-cd-section">' +
        '<div class="enc-cd-section-title">Opções Disponíveis</div>' +
        '<div class="enc-cd-box" style="display:flex; flex-direction:column; gap:8px;">';
      choices.forEach(function(c) {
        var cLabel = (c.label && String(c.label).trim()) || 'Opção';
        var cName = cLabel.split(':')[0].trim();
        var cStat = c.stat ? (' · <span style="color:#ffd700;">Vantagem em ' + (_STAT_LABEL_PT[c.stat] || c.stat) + '</span>') : '';
        choicesSummaryHtml += '<div style="border-bottom:1px solid rgba(196,149,58,0.15); padding-bottom:6px;">' +
          '<div style="font-weight:700; color:#e8c872; font-family:\'Cinzel\',serif; font-size:max(13px, calc(13px * var(--v-font-scale, 1)));">' + cName + cStat + '</div>' +
          (c.desc ? '<div style="font-size:max(13px, calc(13px * var(--v-font-scale, 1))); color:#a09484; font-style:italic; margin-top:3px; line-height:1.55;">' + c.desc + '</div>' : '') +
        '</div>';
      });
      choicesSummaryHtml += '</div></div>';
    }

    card.innerHTML =
      '<button class="enc-cd-close" type="button" aria-label="Fechar">✕</button>' +
      '<div class="enc-cd-title">PREPARAÇÃO DE VIAGEM</div>' +
      '<div class="enc-cd-subtitle">Guia Tático</div>' +
      '<div class="enc-cd-divider"></div>' +
      '<div class="enc-cd-section">' +
        '<div class="enc-cd-section-title">Como Funciona a Preparação?</div>' +
        '<div class="enc-cd-flavor">' +
          'Antes de cruzar os portões rumo às terras ermas, você escolhe como seu personagem marchará. ' +
          'Ao assumir uma <b>Postura Tática</b> especializada sintonizada à sua Classe ou Raça, você ganha <b>Vantagem</b> ' +
          'no primeiro teste do atributo correspondente durante a viagem (para prevenir emboscadas, fadiga ou acidentes).' +
        '</div>' +
      '</div>' +
      choicesSummaryHtml +
      '<div class="enc-cd-actions">' +
        '<button type="button" class="enc-cd-btn-confirm">← Entendido / Voltar às opções</button>' +
      '</div>';

    var closeBtn = card.querySelector('.enc-cd-close');
    var confirmBtn = card.querySelector('.enc-cd-btn-confirm');
    if (closeBtn) closeBtn.addEventListener('click', _closeChoiceDetailDialog);
    if (confirmBtn) confirmBtn.addEventListener('click', _closeChoiceDetailDialog);

    if (typeof ov.showModal === 'function') {
      try { if (!ov.open) ov.showModal(); } catch (_e) { ov.classList.add('active'); }
    } else {
      ov.classList.add('active');
    }
  }

  /* Ensure choice sub-overlay DOM exists (singleton).
     task #69 (2026-05-20) — MIGRATION HTML <dialog> element.
     Native top-layer rendering elimina conflitos z-index estruturalmente.
     ::backdrop pseudo-element substitui .enc-cho-backdrop manual.
     ESC key + inert background tratados nativamente pelo browser. */
  var _lastChoiceInteractionTs = 0;

  function _ensureChoicesOverlay() {
    var sub = document.getElementById('enc-choices-overlay');
    if (sub) {
      // Migrate legacy <div> to <dialog> if necessary
      if (sub.tagName.toLowerCase() !== 'dialog') {
        var newSub = document.createElement('dialog');
        newSub.id = 'enc-choices-overlay';
        sub.parentNode.replaceChild(newSub, sub);
        sub = newSub;
      } else if (sub.querySelector('.enc-cho-list')) {
        if (!sub.querySelector('.enc-cho-context-speech')) {
          var cSpeech = document.createElement('div');
          cSpeech.className = 'enc-cho-context-speech';
          cSpeech.style.display = 'none';
          var divElem = sub.querySelector('.enc-cho-divider');
          if (divElem && divElem.parentNode) {
            divElem.parentNode.insertBefore(cSpeech, divElem);
          }
        }
        return sub;
      }
    } else {
      sub = document.createElement('dialog');
      sub.id = 'enc-choices-overlay';
    }
    // <dialog> has native ::backdrop — no need for manual .enc-cho-backdrop element
    sub.innerHTML =
      '<div class="enc-cho-card" role="document">' +
        '<button class="enc-cho-close" aria-label="Fechar" type="button">✕</button>' +
        '<div class="enc-cho-title"></div>' +
        '<div class="enc-cho-context-speech" style="display:none;"></div>' +
        '<div class="enc-cho-divider"><span class="enc-cho-divider-gem">◆</span></div>' +
        '<div class="enc-cho-list"></div>' +
        '<button class="enc-cho-back" type="button">← Voltar à narrativa</button>' +
      '</div>';
    document.body.appendChild(sub);
    // Wire close interactions
    var closeBtn = sub.querySelector('.enc-cho-close');
    var backBtn = sub.querySelector('.enc-cho-back');
    if (closeBtn) closeBtn.addEventListener('click', function(e) { e.preventDefault(); e.stopPropagation(); closeChoices(); });
    if (backBtn) backBtn.addEventListener('click', function(e) { e.preventDefault(); e.stopPropagation(); closeChoices(); });
    // Click on backdrop (clicking outside the card) closes
    sub.addEventListener('click', function(e) {
      // event.target is the <dialog> itself when clicking on ::backdrop
      if (e.target === sub && sub.classList.contains('open')) closeChoices();
    });
    // <dialog> native cancel event (ESC key)
    sub.addEventListener('cancel', function(e) {
      e.preventDefault(); // prevent default close, use our animation
      closeChoices();
    });
    return sub;
  }

  /* Public API: openChoices(choices, opts).
     - choices: array de { id, label, icon?, desc?, dc?, skill?, cost?, renownDelta?, cb? }
     - opts.title: titulo do sub-overlay (default "Escolher ação")
     - opts.npcName: nome do NPC mostrado abaixo do titulo (opcional)
     - opts.onChoice(ch): callback quando user clica numa choice */
  function openChoices(choices, opts) {
    opts = opts || {};
    if (!choices || choices.length === 0) return;
    var sub = _ensureChoicesOverlay();
    var card = sub.querySelector('.enc-cho-card');
    var listEl = sub.querySelector('.enc-cho-list');
    var titleEl = sub.querySelector('.enc-cho-title');
    var speechEl = sub.querySelector('.enc-cho-context-speech');
    listEl.innerHTML = '';
    if (listEl) listEl.scrollTop = 0;
    if (card) card.scrollTop = 0;

    // Remove any previously injected guide button
    var oldGuide = card ? card.querySelector('.enc-cho-guide-btn') : null;
    if (oldGuide && oldGuide.parentNode) oldGuide.parentNode.removeChild(oldGuide);

    var title = _stripMetaStageSpoilers(_stripEmojis(opts.title || 'Escolher ação')) || 'Escolher ação';
    var ctxName = _stripMetaStageSpoilers(_stripEmojis(opts.npcName || ''));

    var isCompact = opts.compact === true ||
                    (typeof title === 'string' && title.toLowerCase().indexOf('prepara') !== -1 && title.toLowerCase().indexOf('viagem') !== -1) ||
                    choices.some(function(c) { return c && c.isPrep; });

    if (card) {
      if (isCompact) {
        card.classList.add('enc-cho-card--compact');
        listEl.classList.add('enc-cho-list--compact');
      } else {
        card.classList.remove('enc-cho-card--compact');
        listEl.classList.remove('enc-cho-list--compact');
      }
    }

    titleEl.innerHTML = '<span class="enc-cho-title-orn">✦</span>' +
                        '<span class="enc-cho-title-text">' + title + '</span>' +
                        '<span class="enc-cho-title-orn">✦</span>' +
                        (ctxName ? '<div class="enc-cho-title-sub">' + ctxName + '</div>' : '');

    if (speechEl) {
      speechEl.innerHTML = '';
      speechEl.style.display = 'none';
    }

    // Separate guide button if compact
    if (isCompact && listEl.parentNode) {
      var guideBtn = document.createElement('button');
      guideBtn.type = 'button';
      guideBtn.className = 'enc-cho-guide-btn';
      guideBtn.innerHTML = '<span class="enc-cho-guide-orn">✦</span><span>Ver Guia e Detalhes das Posturas</span><span class="enc-cho-guide-orn">✦</span>';
      guideBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        _openTravelPrepGuideDialog(choices, opts);
      });
      listEl.parentNode.insertBefore(guideBtn, listEl);
    }

    choices.forEach(function(ch, idx) {
      var row = document.createElement('button');
      row.type = 'button';
      var _hasQuestTurnin = _isQuestTurninChoice(ch);
      row.className = 'enc-cho-row' + (isCompact ? ' enc-cho-row--compact' : '') + (_hasQuestTurnin ? ' has-quest-turnin' : '');
      row.style.setProperty('--idx', idx);
      var choiceKey = ch.id || ch.cb || ('choice_' + idx);
      row.setAttribute('data-choice-id', choiceKey);
      var _questBadgeHtml = _hasQuestTurnin ? '<span class="enc-cho-quest-badge" title="Missão pronta para entrega">?</span>' : '';

      var partyVotesBadge = '';
      var pVotes = ch.votes || ch.partyVotes || [];
      if (Array.isArray(pVotes) && pVotes.length > 0) {
        var voterPills = pVotes.map(function(v) {
          var vName = _stripEmojis(v.name || 'Companheiro');
          var vIco = v.icon || '◆';
          var vArch = v.archetype ? ' (' + v.archetype + ')' : '';
          return '<span class="enc-cho-voter-pill" title="' + vName + vArch + '">' +
                   '<span class="enc-cho-voter-ico">' + vIco + '</span>' +
                   '<span class="enc-cho-voter-name">' + vName + '</span>' +
                 '</span>';
        }).join('');
        partyVotesBadge = '<div class="enc-cho-party-votes">' + voterPills + '</div>';
      }

      var dcBadge = '';
      var chDc = ch.dc || (ch.check && ch.check.dc);
      var chSkill = ch.skill || (ch.check && (ch.check.skill || ch.check.stat));
      var rawLabelStr = String(ch.label || '');
      if (!chDc) {
        var cdExtMatch = rawLabelStr.match(/\[\s*(?:CD\s*(\d+)\s+([A-Za-zÀ-ú\s]+)|([A-Za-zÀ-ú\s]+)\s+CD\s*(\d+))\s*\]/i);
        if (cdExtMatch) {
          chDc = cdExtMatch[1] || cdExtMatch[4];
          chSkill = (cdExtMatch[2] || cdExtMatch[3] || '').trim();
        }
      }

      if (chDc && chSkill) {
        /* sessão #88: "CD" (convenção PT-BR do projeto, não "DC") + tradução
           de key EN ('charisma' → 'Carisma') preservando labels já em PT-BR. */
        var advTag = ch.advantage ? ' · <span class="enc-cho-adv" style="color:#ffd700;font-weight:700;">✦ Vantagem</span>' : '';
        dcBadge = '<span class="enc-cho-dc">CD ' + chDc + ' · ' + _skillLabelPT(chSkill) + advTag + '</span>';
      } else if (ch.cost) {
        dcBadge = '<span class="enc-cho-dc enc-cho-cost">' + ch.cost + ' ' + _VCOIN + '</span>';
      }
      // Ordem do Usuário 2026-10: Spoilers de consequências (Renome +X) em escolhas BANIDOS para preservar a imersão de RPG de mesa D&D 5e.

      // label e desc podem ter HTML inline simples (<span>, <i>)
      /* sessão #88: choice sem label NUNCA vira botão vazio (só chevron) —
         fallback 'Continuar' + warn pro error-reporter. */
      var _choLabel = _stripEmojis((ch.label && String(ch.label).trim()) || 'Continuar');
      _choLabel = _stripMetaStageSpoilers(_choLabel);
      if (!ch.label) console.warn('[ENC] choice sem label', ch.id || ch.cb || '');
      // Sanitização robusta: remove marcações como [CD 14 Furtividade], [Persuasão CD 12], etc. em qualquer posição da string
      _choLabel = _choLabel.replace(/\s*\[[^\]]*(?:CD\s*\d+|\d+\s*CD)[^\]]*\]\s*/gi, ' ').replace(/^\[\s*AÇÃO\s*\]\s*/i, '').trim();

      var tagText = ch.tag || (ch.badge && String(ch.badge).replace(/^\[|\]$/g, '')) || '';
      if (tagText && (tagText.toUpperCase() === 'AÇÃO' || (dcBadge && /(?:^|\s)CD(?:\s|\d|$)|\d+\s*CD/i.test(tagText)))) {
        tagText = '';
      }
      var _escEncHtml = function(v) {
        return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      };
      var tagPill = tagText ? '<span class="enc-cho-bg3-tag">[' + _escEncHtml(_stripEmojis(tagText).toUpperCase()) + ']</span>' : '';
      var hasSpeech = !!(ch.speech && String(ch.speech).trim());
      var speechClean = '';
      var subText = '';
      var _trimmed = String(_choLabel || '').trim();
      var _leadTagMatch = _trimmed.match(/^(?:[◆◇⚔\s]*)\s*\[(.*?)\]\s*(.*)$/);
      if (_leadTagMatch) {
        var _rawLeadTag = _leadTagMatch[1].trim();
        var _afterLeadTag = _leadTagMatch[2].trim();
        if (!tagText && _rawLeadTag && _rawLeadTag.toUpperCase() !== 'AÇÃO' && !(dcBadge && /(?:^|\s)CD(?:\s|\d|$)|\d+\s*CD/i.test(_rawLeadTag))) {
          tagText = _rawLeadTag;
          tagPill = '<span class="enc-cho-bg3-tag">[' + _escEncHtml(_stripEmojis(tagText).toUpperCase()) + ']</span>';
        }
        _choLabel = _afterLeadTag;
        _trimmed = _afterLeadTag;
      }
      if (!hasSpeech && _trimmed) {
        var _dashM = _trimmed.match(/^([^—–]+?)\s*[—–]\s*([“"][^”"]+[”"])\s*(?:\((.*?)\))?$/);
        if (_dashM) {
          hasSpeech = true;
          speechClean = _cleanSpeechText(_dashM[2]);
          subText = _dashM[1].trim();
          if (_dashM[3] && !tagText) {
            tagText = _dashM[3].trim();
            if (tagText.toUpperCase() === 'AÇÃO' || (dcBadge && /(?:^|\s)CD(?:\s|\d|$)|\d+\s*CD/i.test(tagText))) tagText = '';
            tagPill = tagText ? '<span class="enc-cho-bg3-tag">[' + _escEncHtml(_stripEmojis(tagText).toUpperCase()) + ']</span>' : '';
          }
        } else {
          var _colonM = _trimmed.match(/^([^:]+?)\s*:\s*([“"][^”"]+[”"])$/);
          if (_colonM) {
            hasSpeech = true;
            speechClean = _cleanSpeechText(_colonM[2]);
            subText = _colonM[1].trim();
          } else {
            var _qParen = _trimmed.match(/^([“"][^”"]+[”"])\s*(?:\((.*?)\))?$/);
            if (_qParen) {
              hasSpeech = true;
              speechClean = _cleanSpeechText(_qParen[1]);
              if (_qParen[2] && !subText) {
                subText = _qParen[2].trim();
              }
            } else if (_trimmed.indexOf('— "') === 0 || _trimmed.indexOf('— “') === 0 || _trimmed.indexOf('“') === 0 || (_trimmed.indexOf('"') === 0 && _trimmed.length > 2)) {
              hasSpeech = true;
              speechClean = _cleanSpeechText(_trimmed);
            }
          }
        }
      }
      if (!tagText && !ch.badge && ch.stat && ch.dc) {
        var _STAT_ABBR = {
          str: 'FOR', strength: 'FOR', forca: 'FOR', força: 'FOR',
          dex: 'DES', dexterity: 'DES', destreza: 'DES',
          con: 'CON', constitution: 'CON', constituicao: 'CON', constituição: 'CON',
          int: 'INT', intelligence: 'INT', inteligencia: 'INT', inteligência: 'INT',
          wis: 'SAB', wisdom: 'SAB', sabedoria: 'SAB',
          cha: 'CAR', charisma: 'CAR', carisma: 'CAR'
        };
        var statAbbr = _STAT_ABBR[String(ch.stat).toLowerCase()] || String(ch.stat).substring(0, 3).toUpperCase();
        tagText = statAbbr + ' ' + ch.dc;
        tagPill = '<span class="enc-cho-bg3-tag">[' + _escEncHtml(tagText) + ']</span>';
      }
      if (hasSpeech && !speechClean) {
        speechClean = _cleanSpeechText(ch.speech);
      }
      if (speechClean) {
        speechClean = speechClean.replace(/\s*\[[^\]]*(?:CD\s*\d+|\d+\s*CD)[^\]]*\]\s*/gi, ' ').trim();
      }
      var _isParenAction = !hasSpeech && _choLabel.charAt(0) === '(' && _choLabel.charAt(_choLabel.length - 1) === ')';

      if (!tagPill && ch.badge && !(dcBadge && /(?:^|\s)CD(?:\s|\d|$)|\d+\s*CD/i.test(String(ch.badge)))) {
        _choLabel = '<span class="enc-cho-badge-pill" style="display:inline-block;padding:2px 7px;margin-right:6px;font-size:max(11px, calc(11.5px * var(--v-font-scale, 1)));font-weight:700;border:1px solid rgba(196,149,58,0.5);border-radius:4px;color:#c4953a;background:rgba(196,149,58,0.12);text-transform:uppercase;letter-spacing:0.5px;">' + _escEncHtml(_stripEmojis(ch.badge)) + '</span>' + _choLabel;
      }

      var _isThought = (speechClean && ((speechClean.charAt(0) === '(' && speechClean.charAt(speechClean.length - 1) === ')') || (speechClean.charAt(0) === '*' && speechClean.charAt(speechClean.length - 1) === '*'))) || !!ch.is_thought || !!ch.thought;

      if (isCompact) {
        var _intentCleanC = (hasSpeech && subText && subText.length <= 32) ? _stripEmojis(subText).trim() : '';
        var _intentClsC = /^mentir|^blef|^engan/i.test(_intentCleanC) ? ' enc-cho-intent-tag--lie' : '';
        var intentPillC = _intentCleanC ? '<span class="enc-cho-intent-tag' + _intentClsC + '">' + _escEncHtml(_intentCleanC) + '</span>' : '';
        var speechFormattedCompact = _isThought ? _coinify(speechClean) : ('“' + _coinify(speechClean) + '”');
        var titleText = hasSpeech ? (tagPill + intentPillC + speechFormattedCompact) : (tagPill ? (tagPill + ' ' + _choLabel) : _choLabel);
        if (_isParenAction && !ch.cost && !ch.itemName) subText = '';
        if (_choLabel.indexOf(':') !== -1 && !hasSpeech && !_isParenAction) {
          var lp = _choLabel.split(':');
          titleText = (tagPill ? (tagPill + ' ') : '') + lp[0].trim();
          subText = lp.slice(1).join(':').trim();
        } else if (ch.id === 'jrn_go' && !ch.label) {
          titleText = 'Partir em marcha padrão';
          subText = 'Ritmo normal da estrada · Sem bônus';
        } else if (ch.id === 'jrn_cancel' && !ch.label) {
          titleText = 'Permanecer na cidade';
          subText = 'Suspender viagem em segurança';
        } else if (ch.desc && (!hasSpeech || ch.cost || ch.itemName) && (!_isParenAction || ch.cost || ch.itemName)) {
          subText = _stripEmojis(ch.desc).replace(/\s*\[[^\]]*(?:CD\s*\d+|\d+\s*CD)[^\]]*\]\s*/gi, ' ').trim();
          var _normSpeech = String(speechClean || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
          var _normSub = String(subText || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
          var _normLabel = String(_choLabel || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
          if (_normSub && (_normSub === _normSpeech || _normSub === _normLabel)) {
            subText = '';
          }
        }
        if (hasSpeech && !ch.cost && !ch.itemName) {
          subText = '';
        }

        var statHint = '';
        if (ch.stat) {
          statHint = ' · ' + (_STAT_LABEL_PT[ch.stat] || ch.stat.toUpperCase());
        }

        row.innerHTML =
          '<span class="enc-cho-row-body">' +
            '<span class="enc-cho-row-label">' + _coinify(titleText) + '</span>' +
            '<span class="enc-cho-row-sub">' + (subText ? _escEncHtml(subText) + statHint : '') + '</span>' +
            (dcBadge ? '<span class="enc-cho-row-meta">' + dcBadge + '</span>' : '') +
            (partyVotesBadge ? partyVotesBadge : '') +
          '</span>' +
          '<span class="enc-cho-info-btn" role="button" tabindex="0" title="Ver detalhes desta opção" aria-label="Ver detalhes" style="display:none;" aria-hidden="true">ℹ</span>' +
          _questBadgeHtml +
          '<span class="enc-cho-row-chev">›</span>';

        var infoBtn = row.querySelector('.enc-cho-info-btn');
        if (infoBtn) {
          infoBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            e.preventDefault();
            _openChoiceDetailDialog(ch, Object.assign({}, opts, { totalChoices: choices.length }));
          });
        }
      } else {
        var mainContent = '';
        var subDesc = '';
        if (hasSpeech) {
          var _intentClean = (subText && subText.length <= 32) ? _stripEmojis(subText).trim() : '';
          var _intentCls = /^mentir|^blef|^engan/i.test(_intentClean) ? ' enc-cho-intent-tag--lie' : '';
          var intentPill = _intentClean ? '<span class="enc-cho-intent-tag' + _intentCls + '">' + _escEncHtml(_intentClean) + '</span>' : '';
          var speechFormatted = _isThought
            ? ('<span class="enc-cho-speech enc-cho-thought">' + _coinify(speechClean) + '</span>')
            : ('<span class="enc-cho-speech">“' + _coinify(speechClean) + '”</span>');
          mainContent = tagPill + intentPill + speechFormatted;
          // REGRA SOBERANA (Ordem do Usuário 2026-11): Falas diretas entre aspas ("...") NUNCA exibem
          // sub-descrição editorial/metalinguística abaixo da fala (exceto se for item de compra).
          subDesc = (ch.cost || ch.itemName) ? _stripEmojis(ch.desc || subText || '') : '';
        } else {
          mainContent = tagPill
            ? (tagPill + '<span class="enc-cho-action-label">' + _coinify(_choLabel) + '</span>')
            : _coinify(_choLabel);
          subDesc = (_isParenAction && !ch.cost && !ch.itemName) ? '' : _stripEmojis(ch.desc || '');
          if (subDesc) {
            subDesc = subDesc.replace(/\s*\[[^\]]*(?:CD\s*\d+|\d+\s*CD)[^\]]*\]\s*/gi, ' ').trim();
            var _normSubNoSpeech = String(subDesc || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
            var _normLabelNoSpeech = String(_choLabel || '').replace(/[“”.!?,;:\s"']/g, '').toLowerCase();
            if (_normSubNoSpeech && _normSubNoSpeech === _normLabelNoSpeech) {
              subDesc = '';
            }
          }
        }
        row.innerHTML =
          '<span class="enc-cho-row-body">' +
            '<span class="enc-cho-row-label">' + mainContent + '</span>' +
            (subDesc ? '<span class="enc-cho-row-desc">' + _escEncHtml(subDesc) + '</span>' : '') +
            (dcBadge ? '<span class="enc-cho-row-meta">' + dcBadge + '</span>' : '') +
            (partyVotesBadge ? partyVotesBadge : '') +
          '</span>' +
          _questBadgeHtml +
          '<span class="enc-cho-row-chev">›</span>';
      }

      // item I (2026-06-18): choice de COMPRA → thumbnail do item à esquerda
      // (tap = detalhe top-layer, exceto misterioso). Genérico: qualquer choice
      // com ch.itemName. stopPropagation no thumb evita disparar a compra.
      var _thumb = _buildChoiceItemThumb(ch);
      if (_thumb) row.insertBefore(_thumb, row.firstChild);
      row.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        _lastChoiceInteractionTs = Date.now();
        // REGRA MANDATÓRIA (Ordem do Usuário 2026-10): Quando existir apenas uma opção (choices.length === 1),
        // ou a escolha for puramente narrativa/conversacional, a janela NUNCA deverá aparecer para solicitar confirmação.
        var confirmOpts = Object.assign({}, opts, { totalChoices: choices.length });
        if (_isChoiceConfirmable(ch, confirmOpts)) {
          _openChoiceDetailDialog(ch, confirmOpts);
        } else {
          var isClosingChoice = Boolean(
            ch.cb === 'close' || ch.id === 'leave' || ch.id === 'close' || ch.id === '_enc_auto_close'
          );
          var _hasScriptReaction = Boolean(
            ch._replyScript || ch.replyScript || ch.resultScript || ch.script ||
            ch.check || ch.resultNarration || ch.resultText ||
            (typeof ch.cb === 'string' && (ch.cb.indexOf('dice:') === 0 || ch.cb.indexOf('opinion-') === 0 || ch.cb.indexOf('-confirm') > 0)) ||
            (ch.result && ch.result !== 'goto_dialog' && ch.result !== 'more_in_topic')
          );
          var _isSub = Boolean(
            !isClosingChoice && !_hasScriptReaction && (
            ch.isSubmenu || ch.isCategory || ch.isReturn ||
            (ch.id && (
              String(ch.id).startsWith("topic_") ||
              String(ch.id).startsWith("camp_top_") ||
              String(ch.id).startsWith("nav_") ||
              String(ch.id).startsWith("pick_ally_") ||
              String(ch.id).startsWith("shop_cat_") ||
              String(ch.id).startsWith("craft_cat_") ||
              String(ch.id).startsWith("back_") ||
              String(ch.id) === "back" ||
              String(ch.id) === "return" ||
              String(ch.id) === "next" ||
              String(ch.id).endsWith("_back") ||
              String(ch.id).indexOf("return_") >= 0
            )) ||
            (ch.label && (
              String(ch.label).indexOf("Voltar") >= 0 ||
              String(ch.label).indexOf("↩") >= 0 ||
              String(ch.label).indexOf("←") >= 0 ||
              String(ch.label).indexOf("outro assunto") >= 0 ||
              String(ch.label).indexOf("este assunto") >= 0 ||
              String(ch.label).indexOf("Interagir") >= 0 ||
              String(ch.label).endsWith("▸") ||
              String(ch.label).endsWith("►") ||
              String(ch.label).endsWith(">")
            )) ||
            Boolean(ch.continueDialogue || ch.target || (opts.dialogue && opts.dialogue.choices && opts.dialogue.choices.length > 1 && ch.result === 'goto_dialog') || (opts.dialogues && ch.id && opts.dialogues[ch.id]) || ch.result === 'goto_dialog')
            )
          );
          if (!_isSub) {
            closeChoices(true);
          }
          if (typeof ch.cb === 'function') {
            try { ch.cb(ch, opts.dialogue); } catch (_eCb) { console.warn('[ENC] ch.cb threw', _eCb); }
            return;
          }
          if (typeof opts.onChoice === 'function') {
            try { opts.onChoice(ch); } catch (_eOnCh) { console.warn('[ENC] opts.onChoice threw', _eOnCh); }
          }
        }
      });
      listEl.appendChild(row);
    });

    // task #69: activate via showModal() — native top-layer rendering
    if (sub.tagName.toLowerCase() === 'dialog' && typeof sub.showModal === 'function') {
      try { if (!sub.open) sub.showModal(); }
      catch(e) { sub.classList.add('active'); }
    } else {
      sub.classList.add('active');
    }
    void sub.offsetWidth; // force reflow
    if (!sub.classList.contains('open')) {
      sub.classList.add('opening');
      setTimeout(function() {
        sub.classList.remove('opening');
        sub.classList.add('open');
      }, 50);
    } else {
      sub.classList.add('open');
    }
  }

  var _closeChoicesTimer = null;
  function closeChoices(immediate) {
    if (_closeChoicesTimer) { clearTimeout(_closeChoicesTimer); _closeChoicesTimer = null; }
    _closeChoiceDetailDialog();
    // Proteção inteligente contra ghost backdrop click: quando um botão interno é desmontado
    // durante transição de submenus, o browser pode disparar click sintético no dialog backdrop.
    if (!immediate && Date.now() - _lastChoiceInteractionTs < 450) {
      return;
    }
    var sub = document.getElementById('enc-choices-overlay');
    if (!sub) return;
    // task #69: check open via <dialog>.open OR .active class (compat)
    var isOpen = (sub.tagName.toLowerCase() === 'dialog' && sub.open) ||
                 sub.classList.contains('active');
    if (!isOpen) return;
    if (immediate) {
      if (sub.tagName.toLowerCase() === 'dialog' && typeof sub.close === 'function') {
        try { if (sub.open) sub.close(); } catch(e){}
      }
      sub.classList.remove('active', 'closing', 'opening', 'open');
      return;
    }
    sub.classList.add('closing');
    sub.classList.remove('open');
    _closeChoicesTimer = setTimeout(function() {
      _closeChoicesTimer = null;
      // task #69: close <dialog> via .close() if available
      if (sub.tagName.toLowerCase() === 'dialog' && typeof sub.close === 'function') {
        try { if (sub.open) sub.close(); } catch(e){}
      }
      sub.classList.remove('active');
      sub.classList.remove('closing');
      sub.classList.remove('opening');
    }, 280);
  }

  function isChoicesOpen() {
    var sub = document.getElementById('enc-choices-overlay');
    if (!sub) return false;
    // task #69: <dialog>.open is canonical, .open class is fallback
    if (sub.tagName.toLowerCase() === 'dialog') return !!sub.open;
    return sub.classList.contains('open');
  }

  /* Main entry: vEncounter.render(dialogue, opts) */
  // 2026-06-15 (user): barra de vida estilo card de combate, parte do PADRAO_ALDRIC.
  // Mostra a vida TOTAL do personagem ABAIXO do diálogo (cores = thresholds do combate:
  // alto >60% verde, médio 25-60% âmbar, baixo <25% vermelho). DOM-safe (sem innerHTML).
  function _encHpTier(pct) { return pct > 60 ? 'high' : (pct >= 25 ? 'mid' : 'low'); }
  function _appendHpBar(card, p) {
    if (!p || !card) return;
    var hp = (p.hp != null) ? p.hp : 0;
    var mhp = p.mhp || p.hpMax || p.max_hp || p.total_max_hp || (hp > 0 ? hp : 0);
    if (!(mhp > 0)) return;
    var pct = Math.max(0, Math.min(100, Math.round((hp / mhp) * 100)));
    var thr = (typeof window !== 'undefined' && typeof window.vBarHpTier === 'function')
      ? window.vBarHpTier(pct) : _encHpTier(pct);
    var wrap = document.createElement('div'); wrap.className = 'enc-hp';
    var lbl = document.createElement('span'); lbl.className = 'enc-hp-label'; lbl.textContent = 'PV';
    var track = document.createElement('div'); track.className = 'enc-hp-track';
    var fill = document.createElement('span'); fill.className = 'enc-hp-fill enc-hp-' + thr;
    fill.style.width = pct + '%';
    track.appendChild(fill);
    var val = document.createElement('span'); val.className = 'enc-hp-val'; val.textContent = hp + ' / ' + mhp;
    wrap.appendChild(lbl); wrap.appendChild(track); wrap.appendChild(val);
    card.appendChild(wrap);
  }

  function _wrapMarcosLoreLinks(html) {
    if (!html || typeof html !== 'string') return html;
    if (html.indexOf('marcos-lore-link') >= 0) return html;
    return html.replace(/(<[^>]+>)|(~?\b\d+\s+marcos?\b)/gi, function (match, tag, textMatch) {
      if (tag) return tag;
      return '<span class="marcos-lore-link" role="button" tabindex="0" title="Toque para entender a medida em Marcos">' + textMatch + '</span>';
    });
  }
  if (typeof window !== 'undefined') window.wrapMarcosLoreLinks = _wrapMarcosLoreLinks;

  function _isQuestTurninChoice(ch) {
    return Boolean(ch && (ch.hasQuestTurnin === true || ch.questTurnin === true || ch.questReady === true || ch.quest_turnin === true));
  }

  function _normalizeSceneImageUrl(src) {
    if (!src || typeof src !== 'string') return '';
    var trimmed = src.trim();
    if (!trimmed) return '';
    if (trimmed.indexOf('../valdoria-webapp/') === 0 && typeof location !== 'undefined' && location.protocol !== 'file:' && location.pathname.indexOf('/simuladores/') === -1) {
      return '/' + trimmed.slice('../valdoria-webapp/'.length);
    }
    return trimmed;
  }

  function _buildSceneFrameEl(src, altText, weather, period) {
    var cleanSrc = _normalizeSceneImageUrl(src);
    if (!cleanSrc) return null;
    var frame = document.createElement('div');
    frame.className = 'enc-scene-frame';
    frame.setAttribute('data-interactive', '1');
    var wx = String(weather || '').toLowerCase();
    var pd = String(period || '').toLowerCase();
    var hasNativeVariant = /_(night|day_rain|night_rain|day_fog|night_fog|day_snow|night_snow|storm|eclipse)\.webp|\/variants\//i.test(cleanSrc);
    var isIndoorScene = /\/(?:inn_cellar|esgoto|underground_caverns|wolf_den|goblin_warren|dragon_lair|lich_hall|sunken_temple|sunken_temple_naga_depths|troll_lair|crystal_depths|elf_library|forgotten_catacombs|lost_mine|bandit_vault|sultan_tomb|badlands_scorpion_tomb|beholder_crystal_abyss|black_dragon_crypt|frozen_abyss_black_ice_vault|glacial_rift_dungeon|ancient_forest_root_maze|volcanic_dragon_sanctum|volcanic_titan_forge|yeti_cave)\.webp/i.test(cleanSrc);
    if (!hasNativeVariant && !isIndoorScene) {
      if (wx === 'rain' || wx === 'storm' || wx.indexOf('chuv') >= 0 || wx.indexOf('tempest') >= 0) {
        frame.classList.add('enc-scene-frame--rain');
      } else if (wx === 'fog' || wx.indexOf('névoa') >= 0 || wx.indexOf('nevoa') >= 0) {
        frame.classList.add('enc-scene-frame--fog');
      } else if (wx.indexOf('eclipse') >= 0) {
        frame.classList.add('enc-scene-frame--eclipse');
      }
      if (pd === 'night' || pd === 'late_night') {
        frame.classList.add('enc-scene-frame--night');
      }
    }
    var img = document.createElement('img');
    img.className = 'enc-scene-img';
    img.src = cleanSrc;
    img.alt = altText || '';
    img.setAttribute('loading', 'eager');
    img.onerror = function() { frame.style.display = 'none'; };
    frame.title = 'Toque para ampliar';
    var _lastSceneTap = 0;
    var _onSceneTap = function(e) {
      if (e) {
        if (e.stopPropagation) e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        if (e.preventDefault) e.preventDefault();
      }
      var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (now - _lastSceneTap < 400) return;
      _lastSceneTap = now;
      if (typeof window.showLightbox === 'function') {
        window.showLightbox(cleanSrc, altText || 'Cena', '');
      }
    };
    frame.addEventListener('click', _onSceneTap);
    frame.addEventListener('pointerup', _onSceneTap);
    frame.appendChild(img);
    return frame;
  }

  function _filterReturnScript(scriptArr) {
    if (!Array.isArray(scriptArr)) return [];
    var filtered = scriptArr.filter(function(n) {
      if (!n) return false;
      if (
        n.type === 'speech' || n.type === 'dialogue' ||
        n.type === 'player_speech' || n.is_player ||
        n.type === 'reward' || n.type === 'quest_contract' ||
        n.type === 'character_sheet' || n.type === 'player_impact'
      ) {
        return true;
      }
      var nTxt = String(n.text || '');
      return /class\s*=\s*["'][^"']*\benc-reward\b|\bTeste de\b/i.test(nTxt);
    });
    return filtered.length > 0 ? filtered : scriptArr.slice();
  }

  function _hasUnreadOutcomeOrMultiVoice(scriptArr, pagesArr) {
    if (Array.isArray(pagesArr) && pagesArr.length > 1) return true;
    if (!Array.isArray(scriptArr) || !scriptArr.length) return false;
    var speechCount = 0;
    for (var i = 0; i < scriptArr.length; i++) {
      var st = scriptArr[i];
      if (!st) continue;
      if (
        st.type === 'player_speech' || st.is_player ||
        st.type === 'reward' || st.type === 'quest_contract' ||
        st.type === 'player_impact' || st.is_interjection
      ) {
        return true;
      }
      var tx = String(st.text || '');
      if (/class\s*=\s*["'][^"']*\benc-reward\b|\bTeste de\b/i.test(tx)) {
        return true;
      }
      if (st.type === 'speech' || st.type === 'dialogue') {
        speechCount++;
        if (speechCount > 1) return true;
      }
    }
    return false;
  }

  function render(dialogue, opts) {
    opts = opts || {};
    var _renderIsExplicitNo = Boolean((opts && opts.autoOpenChoices === false) || (dialogue && dialogue.autoOpenChoices === false));
    var _renderWantsNav = !_renderIsExplicitNo && !_hasUnreadOutcomeOrMultiVoice(dialogue && dialogue.script, null) && Boolean(
      (opts && opts.autoOpenChoices === true) ||
      (dialogue && dialogue.autoOpenChoices === true)
    );
    if (!_renderWantsNav) {
      closeChoices(true);
    }
    var ov = _ensureOverlay();
    ov.innerHTML = '';

    /* check_hint (doc dialogue-pattern-aldric.md §4.0.2, implementado sessão #88):
       linha com { check_hint: { phrase } } ganha uma sub-linha dourada própria
       ("⚀ Sabedoria (Percepção) CD 13") logo após a estrofe — anuncia o teste
       antes das choices. Estrofe sintética flui pelo pipeline normal. */
    function _matchSpokenQuoteOutsideHtml(raw) {
      if (!raw || typeof raw !== 'string') return null;
      if (/class\s*=\s*["'][^"']*\b(?:enc-reward|enc-quest|quest-card|enc-technical|enc-player-impact)\b/i.test(raw)) {
        return null;
      }
      var re = /["“]([^"”]+)["”]/g;
      var m;
      while ((m = re.exec(raw)) !== null) {
        var before = raw.slice(0, m.index);
        var openTags = (before.match(/</g) || []).length;
        var closeTags = (before.match(/>/g) || []).length;
        if (openTags > closeTags) continue; // aspa pertence a atributo HTML (ex.: class="enc-reward")
        var quoted = String(m[1] || '').trim();
        if (!quoted) continue;
        return m;
      }
      return null;
    }

    function _isGenericSpeakerPlaceholder(spk) {
      var s = String(spk || '').trim().toLowerCase();
      if (!s) return true;
      return /^(?:interlocutor|descoberta|acontecimento|encontro no ermo|ameaça no caminho|chegada ao destino|coleta nos ermos|perigo iminente|rastro misterioso|ecos do passado|viagem|estrada|narrador|mestre)$/.test(s);
    }

    function _normalizeScriptIntegrity(rawList, defSpeaker) {
      if (!Array.isArray(rawList)) return [];
      var hasRealDefSpeaker = !_isGenericSpeakerPlaceholder(defSpeaker);
      var norm = [];
      var i = 0;
      while (i < rawList.length) {
        var item = rawList[i];
        if (!item) { i++; continue; }
        var itype = item.type;
        var text = String(item.text || '').trim();

        // Caso 1: Narração contendo fala entre aspas (estritamente fora de tags/blocos HTML)
        // Apenas separa em balão de fala quando existe um interlocutor nomeado real;
        // em narrações puras de viagem/cenário (sem NPC), mantém o texto intacto como narração
        // para jamais inventar um falante fictício ("Interlocutor").
        if (itype === 'narration' && text) {
          var mQuote = _matchSpokenQuoteOutsideHtml(text);
          if (mQuote) {
            var speechText = mQuote[1].trim();
            var prefixNarr = text.slice(0, mQuote.index).trim();
            var suffixNarr = text.slice(mQuote.index + mQuote[0].length).trim();
            var nextItem = (i + 1 < rawList.length) ? rawList[i + 1] : null;

            // Se o item seguinte for fala com resumo narrativo em 3ª pessoa (ex.: 'A conversa encerrou sem desacordos.')
            if (nextItem && (nextItem.type === 'speech' || nextItem.type === 'player_speech')) {
              var nextText = String(nextItem.text || '').trim();
              if (!/["“”]/.test(nextText) && /\b(?:encerrou|terminou|passou|ficou|permaneceu|sorriu|acenou|olhou|desviou|seguiu|reconhece|afasta|concluiu|acena)\b/i.test(nextText)) {
                var combNarr = [prefixNarr, suffixNarr, nextText].filter(Boolean).join(' ').trim();
                var spk = nextItem.speaker || (hasRealDefSpeaker ? defSpeaker : '');
                if (spk && !_isGenericSpeakerPlaceholder(spk)) {
                  norm.push(Object.assign({}, item, { type: 'narration', text: combNarr }));
                  norm.push(Object.assign({}, nextItem, { type: nextItem.type, speaker: spk, text: speechText }));
                  i += 2;
                  continue;
                }
              }
            }
            // Caso padrão: narração com fala embutida (somente se houver NPC real)
            if (hasRealDefSpeaker) {
              var remNarr = [prefixNarr, suffixNarr].filter(Boolean).join(' ').trim();
              if (remNarr) {
                norm.push(Object.assign({}, item, { type: 'narration', text: remNarr }));
              }
              norm.push({ type: 'speech', speaker: defSpeaker, text: speechText });
              i++;
              continue;
            }
          }
        }

        // Caso 2: Fala contendo apenas descrição/resumo em 3ª pessoa sem nenhum diálogo
        if ((itype === 'speech' || itype === 'player_speech') && text) {
          if (!/["“”]/.test(text) && /^(?:[A-Z][a-zÀ-ÿ]+\s+)?(?:sorri|assente|acena|desvia|encerra|conclui|permaneceu|olhou|observa|fica|hesita|suspira|afasta)\b/i.test(text) && !/\b(?:eu|você|nós|meu|minha|aqui|vamos|estou|sou|tenho)\b/i.test(text)) {
            norm.push(Object.assign({}, item, { type: 'narration', text: text }));
            i++;
            continue;
          }
        }

        // Caso 3: Ignorado aqui — todas as reações de aprovação/desaprovação são consolidadas abaixo

        norm.push(item);
        i++;
      }

      // Consolidação global (mesmo não adjacentes): agrupa todas as narrações de aprovação/desaprovação
      // da comitiva em uma única página dedicada, posicionada logo antes do primeiro bloco reward.
      var _appRe = /^[◆◇]\s*(.+?)\s+(aprova|desaprova)\s+a\s+sua\s+postura\s*\(([+-]?\d+)\s*Afinidade\s*[·•-]\s*total\s*(\d+)\s*\/\s*100\)/i;
      var _mergedApps = [];
      var _filteredNorm = [];
      norm.forEach(function (it) {
        if (!it) return;
        if (it.type === 'companion_approval' && Array.isArray(it.items)) {
          it.items.forEach(function (ai) { if (ai) _mergedApps.push(ai); });
          return;
        }
        if (it.type === 'narration' && it.text) {
          var _mA = String(it.text).trim().match(_appRe);
          if (_mA) {
            _mergedApps.push({
              name: _mA[1].trim(),
              delta: parseInt(_mA[3], 10) || (_mA[2].toLowerCase() === 'aprova' ? 1 : -1),
              new_affinity: parseInt(_mA[4], 10) || 0,
              text: String(it.text).trim()
            });
            return;
          }
        }
        _filteredNorm.push(it);
      });
      if (_mergedApps.length > 0) {
        var _compBlock = {
          type: 'companion_approval',
          speaker: 'mestre',
          title: '◆ REAÇÕES DA COMITIVA ◆',
          items: _mergedApps
        };
        var _rewIdx = _filteredNorm.findIndex(function (x) { return x && x.type === 'reward'; });
        if (_rewIdx >= 0) {
          _filteredNorm.splice(_rewIdx, 0, _compBlock);
        } else {
          _filteredNorm.push(_compBlock);
        }
        return _filteredNorm;
      }
      return norm;
    }

    function _preprocessDialogueScript(rawListIn, defNpcSpkIn) {
      var _scriptIn = _normalizeScriptIntegrity(rawListIn || [], defNpcSpkIn || '');
      var _out = [];
      _scriptIn.forEach(function (l) {
        if (!l) return;
        var copy = Object.assign({}, l);
        if (copy.text && typeof window._adaptPlayerGenderText === 'function') {
          copy.text = window._adaptPlayerGenderText(copy.text);
        }
        if (copy.text && typeof _wrapMarcosLoreLinks === 'function') {
          copy.text = _wrapMarcosLoreLinks(copy.text);
        }
        var lType = copy.type;
        var isSpeechType = (lType === 'speech' || lType === 'player_speech');
        if (isSpeechType && copy.text) {
          var rawT = String(copy.text).trim();

          // 1. Linha inteira de rubrica/direção de cena em 3ª pessoa
          var mPureStage = rawT.match(/^\s*(?:<i>)?\s*\(([^)]+)\)\s*(?:<\/i>)?\s*$/);
          if (mPureStage) {
            _out.push({ type: 'narration', text: mPureStage[1].trim() });
            return;
          }

          // 2. Extrai apenas notificações mecânicas explícitas <b>...</b>
          var mechTags = [];
          rawT = rawT.replace(/\s*<b>([\s\S]*?)<\/b>\.?/gi, function(fullMatch, inner) {
            var cleanTag = String(inner || '').replace(/^\s*[—–-]\s*/, '').trim();
            var isMech = /^(\+\d+\s*(XP|PV|PM|Valdoritas?)|-\d+\s*(PV|PM|Valdoritas?)|Teste de\b|Rolagem\b|\[.*(?:CD|ATR|FOR|DES|CON|INT|SAB|CAR)\b|◆|◇)/i.test(cleanTag)
              || /^\s*<b>\s*[—–-]/i.test(fullMatch);
            if (cleanTag && isMech) {
              mechTags.push('<b>' + cleanTag + '</b>');
              return '';
            }
            return fullMatch;
          }).trim();

          // 3. Narração em 3ª pessoa antes de fala entre aspas
          var mPrefix = rawT.match(/^([^"“«]+?[.!?])\s+((?:<i>\([^)]+\)<\/i>\s*)?["“«][\s\S]+)$/);
          if (mPrefix && !/^<i>/.test(mPrefix[1].trim())) {
            var prefixText = mPrefix[1].trim();
            var isActionPrefix = /(?:sorri|assente|olha|suspira|fecha|abre|recua|avança|estende|pede|responde|avalia|toca|aponta|cospe|escarra|vibra|gira|ergue|puxa|segura|cai|chora|mastiga|diz|fala)/i.test(prefixText);
            if (isActionPrefix) {
              _out.push({ type: 'narration', text: prefixText, _leadInForSpeech: true });
              rawT = mPrefix[2].trim();
            }
          }

          // 4. Divide e extrai rubricas/direções de cena em itálico (<i>(...)</i> ou <i>[...]</i>)
          var stagePattern = /<i>\s*[\(\[]([^()\[\]]+)[\)\]]\s*<\/i>/gi;
          var hasStageMatch = stagePattern.test(rawT);
          stagePattern.lastIndex = 0;
          if (hasStageMatch) {
            var lastIdx = 0;
            var match;
            while ((match = stagePattern.exec(rawT)) !== null) {
              var before = rawT.substring(lastIdx, match.index).trim();
              var stageText = match[1].trim();
              before = before.replace(/^["“«]\s*/, '').replace(/\s*["”»]$/, '').trim();
              if (before) {
                _out.push(Object.assign({}, copy, { text: before }));
              }
              if (stageText) {
                var fmtStage = stageText.charAt(0).toUpperCase() + stageText.slice(1);
                if (!/[.!?]$/.test(fmtStage)) fmtStage += '.';
                var remPeek = rawT.substring(stagePattern.lastIndex).replace(/^["“«]\s*/, '').replace(/\s*["”»]$/, '').trim();
                _out.push(remPeek ? { type: 'narration', text: fmtStage, _leadInForSpeech: true } : { type: 'narration', text: fmtStage });
              }
              lastIdx = stagePattern.lastIndex;
            }
            var remainder = rawT.substring(lastIdx).trim();
            remainder = remainder.replace(/^["“«]\s*/, '').replace(/\s*["”»]$/, '').trim();
            if (remainder) {
              _out.push(Object.assign({}, copy, { text: remainder }));
            }
          } else {
            // 5. Remove aspas externas redundantes na fala
            rawT = rawT.replace(/^["“«]\s*/, '').replace(/\s*["”»]$/, '').trim();
            copy.text = rawT;
            _out.push(copy);
          }

          if (mechTags.length > 0) {
            _out.push({ type: 'narration', text: mechTags.join(' ') });
          }
        } else {
          _out.push(copy);
        }
        if (l && l.check_hint && l.check_hint.phrase) {
          _out.push({ type: 'narration', _checkHint: true, text: '⚀ ' + l.check_hint.phrase });
        }
      });
      return _out;
    }

    var _rawScriptIn = dialogue.script || [];
    var _defNpcSpk = (dialogue.npc && dialogue.npc.name && !_isGenericSpeakerPlaceholder(dialogue.npc.name)) ? dialogue.npc.name : '';
    var _script = _preprocessDialogueScript(_rawScriptIn, _defNpcSpk);
    var _scriptIn = _script;
    var _isReturnMode = Boolean(
      (opts && (opts.isReturn || opts.is_return)) ||
      (dialogue && (dialogue.isReturn || dialogue.is_return))
    );
    if (_isReturnMode) {
      _script = _filterReturnScript(_script);
    }
    var pages = _groupScriptIntoPages(_script);
    var currentPage = 0;

    var card = document.createElement('div');
    card.className = 'enc-card';
    /* sessão #77: opts.fullHeight → card ocupa o MÁXIMO de espaço vertical
       (regra "Popup DEVE Ocupar Máximo de Espaço"). Usado pela viagem da
       cidade ("Rumo a <destino>") pra ficar épico/imersivo igual à exploração. */
    if (opts.fullHeight) card.classList.add('enc-full');
    /* FASE 5 (2026-06-24): ficha de personagem ("Ver ficha") ocupa a tela toda
       (regra "Popup DEVE Ocupar Máximo de Espaço") sem o caller precisar passar
       opts.fullHeight — basta o script[] ter um bloco character_sheet. */
    if (_scriptIn.some(function (l) { return l && l.type === 'character_sheet'; })) {
      card.classList.add('enc-full');
    }

    /* Viagem e Navegação (Ordem do Usuário 2026-10): Mostra distância estimada
       aproximada em marcos (que pode variar com desvios e atalhos) em vez de contagem
       rígida de etapas numéricas, ou banner de travessia urbana por Valdoria. Safe-DOM. */
    if (opts.progress && (opts.progress.total > 0 || opts.progress.isCityWalk || opts.progress.distEstimated != null)) {
      var _pg = opts.progress;
      var pBan = document.createElement('div');
      pBan.className = 'enc-journey-progress';
      var pLine = document.createElement('div');
      pLine.className = 'enc-jp-line';
      var pLabel = document.createElement('span');
      pLabel.className = 'enc-jp-label';
      var pRemain = document.createElement('span');
      pRemain.className = 'enc-jp-remain';

      if (_pg.isCityWalk) {
        pLabel.textContent = _pg.title || '◈ A CAMINHO POR VALDORIA';
        var _destNorm = (_pg.destination || '').trim().toLowerCase();
        var _distNorm = (_pg.district || '').trim().toLowerCase();
        if (_pg.district && _distNorm !== _destNorm && !_distNorm.startsWith('a caminho')) {
          pRemain.textContent = _pg.district;
        } else {
          pRemain.textContent = 'Pelas ruas de Valdoria';
        }
      } else {
        var _cur = Math.max(1, Math.min(_pg.current || 1, _pg.total || 1));
        var _remain = Math.max(0, (_pg.total || 1) - _cur);
        var _distRem = (_pg.distRemaining != null) ? _pg.distRemaining : (_remain * 3);
        var _distUnit = (_distRem === 1) ? ' marco' : ' marcos';
        pLabel.innerHTML = 'Distância estimada: <span class="marcos-lore-link" role="button" tabindex="0" title="Toque para entender a medida em Marcos">~' + _distRem + _distUnit + '</span>';
        pRemain.innerHTML = (_remain === 0 || _distRem <= 0) ? 'Destino avistado!'
          : ('Aproximadamente <span class="marcos-lore-link" role="button" tabindex="0" title="Toque para entender a medida em Marcos">~' + _distRem + (_distRem === 1 ? ' marco restante' : ' marcos restantes') + '</span> (estimativa)');
      }


      pLine.appendChild(pLabel);
      pLine.appendChild(pRemain);
      var pBar = document.createElement('div');
      pBar.className = 'enc-jp-bar';
      var pFill = document.createElement('div');
      pFill.className = 'enc-jp-fill';
      var _pct = _pg.isCityWalk ? 100 : Math.round((Math.max(1, Math.min(_pg.current || 1, _pg.total || 1)) / (_pg.total || 1)) * 100);
      pFill.style.width = Math.max(12, Math.min(100, _pct)) + '%';
      pBar.appendChild(pFill);
      pBan.appendChild(pLine);
      pBan.appendChild(pBar);
      card.appendChild(pBan);
    }

    // Header
    var header = document.createElement('div');
    header.className = 'enc-header';
    /* A3.7 (#90): normaliza o shape do npc no choke-point — aceita string-key
       (registry), objeto canônico OU objeto do registry da cidade
       (portraitImg/ic-*). Conserta o retrato perdido do Porão (servidor manda
       portraitImg) e protege consumidores novos da semântica dupla. */
    if (dialogue.npc) {
      var _nrmNpc = _vNpcResolve(dialogue.npc, opts);
      if (_nrmNpc) dialogue.npc = _nrmNpc;
    }
    // Guarda Anti-Incoerência no motor vEncounter (Ordem do Usuário 2026-10):
    // Se o dialogue.script tem falas onde TODOS os falantes são um único NPC
    // nomeado (ex: 'Lyra Cantarriba'), mas dialogue.npc tem outro nome (ex: 'Grom, o Caolho'),
    // NUNCA exibir o NPC incongruente no cabeçalho do encontro.
    // Exclui explicitamente falas do jogador (is_player / player_speech / nome do personagem)
    // para impedir que o personagem do jogador seja promovido a NPC e ative fallback errado de retrato.
    var _earlyPData = _getActivePlayerObj(opts);
    var _earlyPlayerName = (_earlyPData && _earlyPData.name) ? String(_earlyPData.name).trim() : '';
    var _speeches = (_scriptIn || []).filter(function(s){
      if (!s || s.type !== 'speech' || !s.speaker) return false;
      if (s.is_player || s.companion) return false;
      var spk = String(s.speaker).trim();
      if (!spk || spk === '{player_name}' || spk === '{player}' || spk === 'Você') return false;
      if (_earlyPlayerName && spk.toLowerCase() === _earlyPlayerName.toLowerCase()) return false;
      return true;
    });
    if (_speeches.length > 0) {
      var _firstSpk = _speeches[0].speaker;
      var _allSame = _speeches.every(function(s){ return s.speaker === _firstSpk; });
      if (_allSame && dialogue.npc && dialogue.npc.name && dialogue.npc.name !== _firstSpk) {
        if (opts && opts.fallbackNpc && opts.fallbackNpc.name === _firstSpk) {
          dialogue.npc = _vNpcResolve(opts.fallbackNpc, opts) || dialogue.npc;
        } else if (_firstSpk === 'Lyra Cantarriba') {
          dialogue.npc = _vNpcResolve({
            id: 'npc_tavern_lyra',
            name: 'Lyra Cantarriba',
            desc: 'Bardisa · broche de pena do Conservatório de Valdoria',
            portrait: _normalizePortraitPath('../valdoria-webapp/shared/img/npcs/lyra-bardisa.webp')
          }, opts);
        } else {
          dialogue.npc = _vNpcResolve({
            id: dialogue.npc.id || '',
            name: _firstSpk,
            desc: ''
          }, opts) || dialogue.npc;
        }
      }
    }
    var npcPortrait = _normalizePortraitPath((dialogue.npc && dialogue.npc.portrait) || '') || '';
    /* Sessão #28 (2026-05-24): suporte a portraitHTML — HTML pronto (ex: SVG
       sprite ou <img> de PNG de classe) em vez de URL pra <img src=...>.
       Quando portraitHTML é passado, lightbox é desabilitado (faz sentido
       só pra fotos reais de personagem). */
    var npcPortraitHTML = (dialogue.npc && dialogue.npc.portraitHTML) || '';
    var npcName = (dialogue.npc && dialogue.npc.name) || '';
    var npcDesc = (dialogue.npc && dialogue.npc.desc) || '';
    // 2026-05-22 B3: affinity badge no header (NPC dialogue engine integration).
    // Renderiza tier visual se player + npc_id + npcAffinity disponíveis.
    var npcId = (dialogue.npc && (dialogue.npc.id || dialogue.npc.key)) || '';
    var affinityBadge = '';
    if (npcId && window.npcAffinity && typeof window.npcAffinity.renderBadgeHTML === 'function') {
      var _p = (opts && opts.player) || window.CITY_MOCK_PLAYER || null;
      if (_p) {
        try { affinityBadge = window.npcAffinity.renderBadgeHTML(_p, npcId); } catch(_e){}
      }
    }

    // Registro canônico de histórico do aventureiro
    var _currentHistoryEntryId = null;
    if (typeof window !== 'undefined' && window.vDialogueHistory && typeof window.vDialogueHistory.recordStart === 'function') {
      try {
        var _pHist = (opts && opts.player) || window.CITY_MOCK_PLAYER || null;
        _currentHistoryEntryId = window.vDialogueHistory.recordStart(dialogue, {
          player: _pHist,
          location: (opts && opts.location) || (typeof window._currentScreen !== 'undefined' ? window._currentScreen : '')
        });
      } catch (_eHist) {}
    }
    // PADRAO_ALDRIC (sessão #70): contador de Valdoritas SEMPRE visível, logo
    // ACIMA dos números de paginação. Lê opts.player.gold (ou CITY_MOCK_PLAYER).
    // A classe cgb-num deixa o contador da cidade (_refreshGoldBadges) atualizá-lo.
    var _encGold = '';
    var _gp = (opts && opts.player) || window.CITY_MOCK_PLAYER || null;
    if (_gp && typeof _gp.gold === 'number' && !(opts && opts.showGold === false)) {
      _encGold = '<div class="enc-gold-badge" title="Suas Valdoritas">' +
        '<span class="vi vi-coin sm"></span>' +
        '<span class="enc-gold-num cgb-num">' + _gp.gold + '</span></div>';
    }
    /* sessão #88: npcName/npcDesc passam pelo sanitizer (escape + whitelist
       inline) — fecha o sink de header que aceitava HTML cru; URL do portrait
       tem aspas escapadas. portraitHTML continua confiado (gerado pelo caller
       via _heralIco/sprite, nunca payload). */
    if (!npcPortrait) {
      npcPortrait = _resolveGenericEncounterPortrait(npcName, npcDesc);
    }
    var _safePortraitURL = npcPortrait ? String(npcPortrait).replace(/"/g, '&quot;') : '';
    var _hasPortraitImg = !!npcPortrait;
    var _hasPortraitHTML = !!npcPortraitHTML;
    var _portraitInner = '';
    var _portraitCls = 'enc-portrait';
    var _portraitTitle = '';
    if (_hasPortraitImg) {
      _portraitInner = '<img src="' + _safePortraitURL + '" alt="" ' + _ENC_IMG_ONERR + '>';
      _portraitTitle = ' title="Clique pra ampliar"';
    } else if (_hasPortraitHTML) {
      _portraitInner = npcPortraitHTML;
    } else {
      /* Ordem do Usuário 2026-10: NUNCA exibir círculo vazio ou sem imagem.
         Ativa fallback automático com gradiente e brasão heráldico estilizado. */
      _portraitCls += ' enc-portrait-fallback';
      _portraitTitle = ' title="Evento"';
    }
    var _hideNpcPortrait = !!(dialogue.noNpcPortrait || (dialogue.npc && dialogue.npc.hidePortrait));
    header.innerHTML =
      (_hideNpcPortrait ? '' : ('<div class="' + _portraitCls + '"' + _portraitTitle + (_hasPortraitImg || _hasPortraitHTML ? '' : ' style="display:none"') + '>' + _portraitInner + '</div>')) +
      '<div class="enc-meta">' +
        '<div class="enc-name">' + _sanitizeDialogueHTML(npcName) + (affinityBadge ? ' ' + affinityBadge : '') + '</div>' +
        '<div class="enc-desc">' + _sanitizeDialogueHTML(npcDesc) + '</div>' +
      '</div>' +
      '<div class="enc-rightcol">' +
        _encGold +
        (pages.length > 1
          ? '<div class="enc-page-indicator" id="enc-page-ind">' + (currentPage + 1) + ' / ' + pages.length + '</div>'
          : '<div class="enc-page-indicator" id="enc-page-ind" style="display:none"></div>') +
      '</div>';
    card.appendChild(header);

    // Lightbox no portrait click — só quando há URL real (npcPortrait), não
    // pra HTML customizado (ex: SVG/PNG de classe via portraitHTML).
    /* Sessao #33 (2026-05-25): user reportou que click NAO funcionava no
       prologo apesar de lightbox.js carregado. Causa raiz provavel: render()
       avaliava `typeof window.showLightbox === 'function'` no momento da
       criacao do listener, mas window.showLightbox podia ainda nao ter sido
       definido (race com defer/document.write order). Fix: SEMPRE attach
       listener se npcPortrait existir; check showLightbox AT CLICK TIME.
       Bonus: pointerdown listener pra capture touch antes de outros listeners.
       Tambem adiciona stopImmediatePropagation pra garantir que body click
       (skip-typewriter) nao intercepta. */
    var portraitEl = header.querySelector('.enc-portrait');
    if (portraitEl && npcPortrait) {
      // sessão #76 FIX: os listeners 'click' E 'pointerup' (abaixo) disparavam
      // AMBOS no mesmo toque → window.showLightbox era chamado 2x em sequência →
      // o lightbox abria e FECHAVA SOZINHO (bug reportado: foto pisca e some).
      // Guard de double-fire (400ms) mantém a compat touch do pointerup sem o
      // 2º disparo. NÃO remover o pointerup (alguns Telegram WebViews engolem click).
      var _lastPortraitTap = 0;
      var _onPortraitTap = function(e){
        if (e) {
          if (e.stopPropagation) e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          if (e.preventDefault) e.preventDefault();
        }
        var _now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        if (_now - _lastPortraitTap < 400) return;  // ignora o disparo duplicado
        _lastPortraitTap = _now;
        var curImg = portraitEl.querySelector('img');
        var curSrc = (curImg && curImg.getAttribute('src')) || npcPortrait;
        var nameEl = header.querySelector('.enc-name');
        var descEl = header.querySelector('.enc-desc');
        var curName = (nameEl && nameEl.textContent) || npcName;
        var curDesc = (descEl && descEl.textContent) || npcDesc;
        if (typeof window.showLightbox === 'function' && curSrc) {
          window.showLightbox(curSrc, curName, curDesc);
        } else {
          console.warn('[ENC] showLightbox unavailable — lightbox.js missing?');
        }
      };
      portraitEl.addEventListener('click', _onPortraitTap);
      // Touch fallback (alguns Telegram WebViews engolem click apos touch
      // sem chamar dispatchEvent). pointerup cobre touch + mouse + pen.
      portraitEl.addEventListener('pointerup', _onPortraitTap);
      portraitEl.style.cursor = 'pointer';
    } else if (portraitEl && !npcPortrait) {
      // Sem lightbox: cursor default (não sugere interação)
      portraitEl.style.cursor = 'default';
    }

    // Body
    var body = document.createElement('div');
    body.className = 'enc-body';
    body.id = 'enc-body';
    card.appendChild(body);

    // 2026-06-15 (user): barra de vida (estilo combate) abaixo do diálogo quando
    // opts.showHp + opts.player. PADRAO_ALDRIC: a viagem liga isso (mostra a vida
    // total e ela cai visivelmente ao sofrer dano).
    if (opts.showHp && opts.player) _appendHpBar(card, opts.player);

    // Nav
    var nav = document.createElement('div');
    nav.className = 'enc-nav';
    nav.innerHTML =
      '<button class="enc-nav-btn" id="enc-prev" disabled>← Anterior</button>' +
      '<button class="enc-nav-btn enc-nav-btn-next" id="enc-next">Continuar →</button>';
    card.appendChild(nav);

    // Actions (mostrado só na última página)
    var actions = document.createElement('div');
    actions.className = 'enc-actions';
    actions.id = 'enc-actions';
    actions.style.display = 'none';
    card.appendChild(actions);

    /* Sessão #28 (2026-05-24): opts.closeable=true renderiza X close visivel.
       Permite sair a qualquer momento sem se comprometer a uma choice (player
       decide quando conversar). Usado pra ally chats (conversa amistosa).
       Story events / forced encounters NAO devem passar closeable=true.
       Classe `closeable` na card aciona padding-right no header pra o
       .enc-page-indicator nao colidir com o X (CSS em encounter-popup.css). */
    if (opts.closeable) {
      card.classList.add('closeable');
      var encClose = document.createElement('button');
      encClose.className = 'enc-card-close';
      encClose.type = 'button';
      encClose.setAttribute('aria-label', 'Fechar conversa');
      encClose.textContent = '✕';
      encClose.addEventListener('click', function(e){
        e.stopPropagation();
        close();
      });
      card.appendChild(encClose);
    }

    ov.appendChild(card);
    // task #69: use <dialog>.showModal() (top-layer, inert background, focus trap)
    _showOverlay(ov);

    function _formatPlayerClassAndSubclass(pData) {
      if (!pData) return 'Aventureiro';
      var cls = String(pData.char_class || pData.class_name || pData.cls_key || pData.cls || '').toLowerCase();
      var subcls = String(pData.subclass || '').toLowerCase();
      var CLS_NAMES = {
        guerreiro: 'Guerreiro', fighter: 'Guerreiro',
        mago: 'Mago', wizard: 'Mago',
        ladino: 'Ladino', rogue: 'Ladino', ladrao: 'Ladino',
        clerigo: 'Clérigo', cleric: 'Clérigo',
        paladino: 'Paladino', paladin: 'Paladino',
        barbaro: 'Bárbaro', barbarian: 'Bárbaro',
        bardo: 'Bardo', bard: 'Bardo',
        druida: 'Druida', druid: 'Druida',
        monge: 'Monge', monk: 'Monge',
        patrulheiro: 'Patrulheiro', ranger: 'Patrulheiro',
        feiticeiro: 'Feiticeiro', sorcerer: 'Feiticeiro',
        bruxo: 'Bruxo', warlock: 'Bruxo'
      };
      var SUBCLS_NAMES = {
        evocation: 'Evocação', abjuration: 'Abjuração', necromancy: 'Necromancia',
        divination: 'Adivinhação', enchantment: 'Encantamento', illusion: 'Ilusão',
        transmutation: 'Transmutação', conjuration: 'Conjuração',
        champion: 'Campeão', battle_master: 'Mestre de Batalha', eldritch_knight: 'Cavaleiro Arcano',
        assassin: 'Assassino', thief: 'Ladrão', arcane_trickster: 'Trapaceiro Arcano',
        life: 'Vida', war: 'Guerra', light: 'Luz', tempest: 'Tempestade', trickery: 'Enganação', nature: 'Natureza', knowledge: 'Conhecimento',
        devotion: 'Devoção', ancients: 'Anciões', vengeance: 'Vingança',
        berserker: 'Berserker', totem: 'Totêmico', totem_warrior: 'Totêmico',
        lore: 'Erudição', valor: 'Bravura',
        moon: 'Lua', land: 'Terra',
        open_hand: 'Palma Aberta', shadow: 'Sombras', four_elements: 'Quatro Elementos',
        draconic: 'Linhagem Dracônica', wild_magic: 'Magia Selvagem',
        fiend: 'O Corruptor', archfey: 'O Arquifada', great_old_one: 'O Grande Antigo'
      };
      var cName = CLS_NAMES[cls] || 'Aventureiro';
      var sName = SUBCLS_NAMES[subcls] || (subcls ? subcls.charAt(0).toUpperCase() + subcls.slice(1) : '');
      if (sName) return cName + ' · ' + sName;
      return cName;
    }

    function renderPage(idx) {
      currentPage = idx;
      _saveActiveState(dialogue, opts, currentPage);
      if (_currentRenderState && _currentRenderState.activeTypewriters) {
        _currentRenderState.activeTypewriters.forEach(function(tw){ tw.skip(); });
      }
      body.innerHTML = '';
      body.classList.remove('revealed');
      body.style.minHeight = '';
      body.style.maxHeight = '';
      body.scrollTop = 0;
      var page = pages[idx];
      // Sessão #23 v8 (2026-05-22): user reportou cabeçalho com nome NPC
      // aparece durante narração (deveria só aparecer quando NPC fala).
      // Fix: oculta header se página atual NÃO tem speech (só narration).
      var hasSpeech = page.some(function(line){ return line.type === 'speech' || line.type === 'player_speech'; });
      header.style.display = (hasSpeech || pages.length > 1) ? '' : 'none';

      // Rule #15: Integridade de Speaker — sincroniza cabeçalho e retrato com o interlocutor da página ativa
      var pData = (opts && opts.player)
        || window.CURRENT_PLAYER
        || window.CITY_MOCK_PLAYER
        || (window.S && (window.S.player || (window.S.playerName ? { name: window.S.playerName, char_class: window.S.playerClass, gender: window.S.playerGender } : null)))
        || null;
      var firstSpeech = page.find(function(line){ return line.type === 'speech'; }) || page.find(function(line){ return line.type === 'player_speech'; });
      if (firstSpeech && (firstSpeech.speaker || firstSpeech.type === 'player_speech' || firstSpeech.is_player)) {
        var pageSpkKey = firstSpeech.speaker || 'Você';
        var playerName = (pData && pData.name) || 'Você';
        var isPlayerSpeaker = !!firstSpeech.is_player || firstSpeech.type === 'player_speech' || pageSpkKey === '{player_name}' || pageSpkKey === '{player}' || pageSpkKey === playerName || pageSpkKey === 'Você' || (pageSpkKey === 'Aventureiro' && (!dialogue.npc || dialogue.npc.name !== 'Aventureiro'));

        // Se a fala da página pertence ao próprio aventureiro e o encontro possui um interlocutor/NPC
        // principal (ex: Garrik, o Condutor; Martha; Grom, o Caolho):
        // O cabeçalho PERMANECE ancorado no NPC com quem o aventureiro está interagindo.
        // O balão de fala dentro de .enc-body já exibe claramente o nome do aventureiro em destaque (.enc-speech--player).
        // Forçar o cabeçalho a mudar pro aventureiro durante diálogo com NPC gerava o bug de exibir o rosto do NPC com o nome do jogador.
        if (isPlayerSpeaker && dialogue.npc && dialogue.npc.name && dialogue.npc.name !== playerName && dialogue.npc.name !== 'Você') {
          var nameElNpc = header.querySelector('.enc-name');
          if (nameElNpc) nameElNpc.textContent = dialogue.npc.name || '';
          var descElNpc = header.querySelector('.enc-desc');
          if (descElNpc) descElNpc.textContent = dialogue.npc.desc || '';
          var portImgNpc = header.querySelector('.enc-portrait img');
          var portElNpcWrap = header.querySelector('.enc-portrait');
          var _restPortNpc = (dialogue.npc && dialogue.npc.portrait) || npcPortrait || '';
          if (portImgNpc && _restPortNpc) {
            portImgNpc.src = _restPortNpc;
            if (portElNpcWrap) portElNpcWrap.style.display = '';
          } else if (_restPortNpc) {
            if (portElNpcWrap) {
              portElNpcWrap.style.display = '';
              portElNpcWrap.innerHTML = '<img src="' + String(_restPortNpc).replace(/"/g, '&quot;') + '" alt="" ' + _ENC_IMG_ONERR + '>';
              portElNpcWrap.className = 'enc-portrait';
            }
          } else if (portElNpcWrap) {
            portElNpcWrap.style.display = 'none';
          }
        } else {
          var isCompSpeaker = !isPlayerSpeaker && !!firstSpeech.companion;
          var reg = (opts && opts.npcRegistry) || window.RECURRING_NPCS || null;
          var spkHit = (!isPlayerSpeaker && !isCompSpeaker && reg) ? reg[pageSpkKey] : null;
          var displayName = isPlayerSpeaker
            ? playerName
            : (isCompSpeaker
              ? (firstSpeech.speaker_name || pageSpkKey)
              : ((spkHit && spkHit.name) || pageSpkKey));
          var playerDesc = _formatPlayerClassAndSubclass(pData);
          var displayDesc = isPlayerSpeaker
            ? playerDesc
            : (isCompSpeaker
              ? (firstSpeech.companion_desc || firstSpeech.speaker_title || 'Comitiva')
              : ((spkHit && spkHit.desc) || firstSpeech.desc || npcDesc));
          var isMainSpeaker = !isPlayerSpeaker && !isCompSpeaker && !spkHit && (displayName === npcName || !firstSpeech.speaker || firstSpeech.speaker === npcName || (npcName && displayName && (npcName.indexOf(displayName + ' ') === 0 || displayName.indexOf(npcName + ' ') === 0)) || (dialogue.npc && (firstSpeech.speaker === dialogue.npc.id || firstSpeech.speaker === dialogue.npc.npc_id)));
          var spkPortrait = _normalizePortraitPath(firstSpeech.avatar || firstSpeech.portrait || '');
          var displayPortrait = isPlayerSpeaker
            ? (_resolvePlayerPortrait(pData) || null)
            : (isCompSpeaker
              ? (spkPortrait
                || (typeof window._npcPortraitByName === 'function' ? window._npcPortraitByName(displayName) : null)
                || (typeof _resolveGenericEncounterPortrait === 'function' ? _resolveGenericEncounterPortrait(displayName, displayDesc) : null)
                || null)
              : ((spkHit && (spkHit.portraitImg || spkHit.portrait))
                || (spkPortrait || null)
                || (isMainSpeaker && npcPortrait ? npcPortrait : null)
                || (typeof window._npcPortraitByName === 'function' ? window._npcPortraitByName(displayName) : null)
                || (npcPortrait || null)
                || (typeof window._discoverySpeakerPortrait === 'function' ? window._discoverySpeakerPortrait(displayName) : null)
                || (typeof _resolveGenericEncounterPortrait === 'function' ? _resolveGenericEncounterPortrait(displayName, displayDesc) : null)));

          var nameEl = header.querySelector('.enc-name');
          if (nameEl && displayName) {
            nameEl.textContent = displayName;
          }
          var descEl = header.querySelector('.enc-desc');
          if (descEl) {
            descEl.textContent = displayDesc || '';
          }
          var portImg = header.querySelector('.enc-portrait img');
          var portEl = header.querySelector('.enc-portrait');
          if (portImg && displayPortrait) {
            portImg.src = displayPortrait;
            if (portEl) portEl.style.display = '';
          } else if (displayPortrait) {
            if (portEl) {
              portEl.style.display = '';
              portEl.innerHTML = '<img src="' + String(displayPortrait).replace(/"/g, '&quot;') + '" alt="" ' + _ENC_IMG_ONERR + '>';
              portEl.className = 'enc-portrait';
              portEl.title = 'Clique pra ampliar';
            }
          } else if (portEl) {
            portEl.style.display = 'none';
          }
        }
      } else if (dialogue.npc && (dialogue.npc.name || dialogue.npc.desc)) {
        var nameElDef = header.querySelector('.enc-name');
        if (nameElDef) nameElDef.textContent = dialogue.npc.name || '';
        var descElDef = header.querySelector('.enc-desc');
        if (descElDef) descElDef.textContent = dialogue.npc.desc || '';
        var portImgDef = header.querySelector('.enc-portrait img');
        var portElDefWrap = header.querySelector('.enc-portrait');
        var _restPortDef = (dialogue.npc && dialogue.npc.portrait) || npcPortrait || '';
        if (portImgDef && _restPortDef) {
          portImgDef.src = _restPortDef;
          if (portElDefWrap) portElDefWrap.style.display = '';
        } else if (_restPortDef) {
          if (portElDefWrap) {
            portElDefWrap.style.display = '';
            portElDefWrap.innerHTML = '<img src="' + String(_restPortDef).replace(/"/g, '&quot;') + '" alt="" ' + _ENC_IMG_ONERR + '>';
            portElDefWrap.className = 'enc-portrait';
          }
        } else if (portElDefWrap) {
          portElDefWrap.style.display = 'none';
        }
      } else if (!hasSpeech) {
        header.style.display = 'none';
      }

      var strophes = [];
      var _hasLeadImageLine = Array.isArray(page) && page.length > 0 && page[0] && page[0].type === 'image';
      var _topSceneUrl = dialogue.sceneImage || dialogue.scene_image;
      if (idx === 0 && _topSceneUrl && !_hasLeadImageLine) {
        var _sceneTopEl = _buildSceneFrameEl(
          _topSceneUrl,
          dialogue.sceneAlt || dialogue.choicesTitle || dialogue.title || (dialogue.npc && dialogue.npc.name) || '',
          dialogue.sceneWeather,
          dialogue.scenePeriod
        );
        if (_sceneTopEl) body.appendChild(_sceneTopEl);
      }
      page.forEach(function(line) {
        if (line.type === 'image' && (line.src || line.image)) {
          var _lineSceneEl = _buildSceneFrameEl(
            line.src || line.image,
            line.alt || dialogue.sceneAlt || dialogue.choicesTitle || dialogue.title || '',
            line.weather || dialogue.sceneWeather,
            line.period || dialogue.scenePeriod
          );
          if (_lineSceneEl) body.appendChild(_lineSceneEl);
          return;
        }
        /* Script item ESTRUTURADO de recompensa (bug prólogo 2026-06-11): nó DOM
           construído pelo renderer confiável (textContent, sem innerHTML/HTML em
           texto). Estático (sem typewriter); revelado junto da página via
           .enc-body.revealed (CSS). Não entra em `strophes`. */
        if (line.type === 'reward') {
          var rel = _buildRewardBlockEl(line);
          if (rel) {
            var rdiv = document.createElement('div');
            rdiv.className = 'enc-line enc-reward-line';
            rdiv.appendChild(rel);
            body.appendChild(rdiv);
          }
          return;
        }
        if (line.type === 'companion_approval') {
          var calEl = _buildCompanionApprovalBlockEl(line);
          if (calEl) {
            var calDiv = document.createElement('div');
            calDiv.className = 'enc-line enc-comp-approvals-line';
            calDiv.appendChild(calEl);
            body.appendChild(calDiv);
          }
          return;
        }
        /* FASE 5 (2026-06-24): bloco FICHA DE PERSONAGEM estruturado ("Ver ficha"
           do recruta). Mesmo padrão do `reward`: nó DOM (createElement/textContent
           → DOM-safe), estático (sem typewriter), revelado junto da página via
           .enc-body.revealed. Não entra em `strophes`. */
        if (line.type === 'character_sheet') {
          var csel = _buildCharacterSheetEl(line);
          if (csel) {
            var csdiv = document.createElement('div');
            csdiv.className = 'enc-line enc-cs-line';
            csdiv.appendChild(csel);
            body.appendChild(csdiv);
          }
          return;
        }
        /* Bloco NOTIFICAÇÃO TÉCNICA estruturado (deltas de status / saciedade / sem efeito).
           Renderizado via DOM-safe createElement/textContent, revelado junto da página. */
        if (line.type === 'technical') {
          var tel = _buildTechnicalBlockEl(line);
          if (tel) {
            var tdiv = document.createElement('div');
            tdiv.className = 'enc-line enc-technical-line';
            tdiv.appendChild(tel);
            body.appendChild(tdiv);
          }
          return;
        }
        /* Bloco IMPACTO NO PERSONAGEM estruturado (perda de vida e condições na viagem).
           Revelado com animação de queda de PV e caixa de condições quando aplicável. */
        if (line.type === 'player_impact') {
          var picEl = _buildPlayerImpactCardEl(line);
          if (picEl) {
            var picDiv = document.createElement('div');
            picDiv.className = 'enc-line enc-player-impact-line';
            picDiv.appendChild(picEl);
            body.appendChild(picDiv);
          }
          return;
        }
        /* CONTRATO DE AVENTURA / MISSÃO PROCLAMADA estruturado (PADRAO_ALDRIC ÉPICO).
           Renderizado via DOM-safe createElement/textContent, revelado junto da página. */
        if (line.type === 'quest_contract' || (line.text && _parseQuestDetails(line.text))) {
          var qData = line.quest || _parseQuestDetails(line.text);
          if (qData) {
            if (qData.introText) {
              var introDiv = document.createElement('div');
              introDiv.className = 'enc-line enc-line--narration';
              introDiv.innerHTML = _sanitizeDialogueHTML(_stripEmojis(qData.introText));
              body.appendChild(introDiv);
            }
            var qel = _buildQuestCardEl(qData);
            if (qel) {
              var qdiv = document.createElement('div');
              qdiv.className = 'enc-line enc-quest-line';
              qdiv.appendChild(qel);
              body.appendChild(qdiv);
            }
          }
          return;
        }
        /* 2026-06-08 (user): NAO cria box pra estrofe sem texto. Aparecia uma
           caixa com fundo/borda VAZIA no dialogo (ex.: resultado dos Primeiros
           Socorros). So renderiza estrofe que de fato tem conteudo. */
        var lineText = line.text;
        if (lineText && typeof _resolveGenderTokens === 'function') {
          var _pG = (pData && pData.gender) || '';
          lineText = _resolveGenderTokens(lineText, _pG);
        }
        if (lineText) {
          var pName = (pData && pData.name) || 'Você';
          lineText = String(lineText).replace(/\{player_name\}|\{player\}/g, pName);
        }
        // Padronização universal AAA: se a linha de narração contiver dados de recompensas/missão aceita em texto bruto,
        // converte para o componente de recompensa canônico do jogo.
        var parsedRew = _tryParseRewardNarration(lineText);
        if (parsedRew) {
          if (parsedRew.remainingText && _stripTagText(parsedRew.remainingText)) {
            var isLinePlayer = line.type === 'player_speech' || !!line.is_player || line.speaker === '{player_name}' || line.speaker === '{player}' || line.speaker === 'Você' || (line.speaker === 'Aventureiro' && (!dialogue.npc || dialogue.npc.name !== 'Aventureiro')) || (pData && pData.name && line.speaker === pData.name);
            var _lineCls = (line.type === 'speech' || line.type === 'player_speech') ? ('enc-speech' + (isLinePlayer ? ' enc-speech--player' : ''))
              : (line.type === 'dm') ? 'enc-narration enc-dm'
              : 'enc-narration' + (line._checkHint ? ' enc-check-hint' : '');
            var rDiv = document.createElement('div');
            rDiv.className = 'enc-line ' + _lineCls;
            if ((line.type === 'speech' || line.type === 'player_speech') && (line.speaker || isLinePlayer)) {
              var _spk = String(line.speaker || '');
              if (isLinePlayer || _spk === '{player_name}' || _spk === '{player}' || _spk === 'Aventureiro') {
                _spk = (pData && pData.name) || 'Você';
              } else if (/^[a-z0-9_]+$/.test(_spk) || (dialogue && (_spk === dialogue.id || _spk === (dialogue.npc && dialogue.npc.id)))) {
                _spk = (dialogue && dialogue.npc && dialogue.npc.name && !_isGenericSpeakerPlaceholder(dialogue.npc.name)) ? dialogue.npc.name : '';
              }
              if (_spk) rDiv.setAttribute('data-speaker', _spk);
            }
            rDiv.innerHTML = _sanitizeDialogueHTML(_stripEmojis(parsedRew.remainingText));
            body.appendChild(rDiv);
          }
          var rel = _buildRewardBlockEl(parsedRew.reward);
          if (rel) {
            var rdiv = document.createElement('div');
            rdiv.className = 'enc-line enc-reward-line';
            rdiv.appendChild(rel);
            body.appendChild(rdiv);
          }
          return;
        }

        var _sentences = _splitIntoSentences(_sanitizeDialogueHTML(lineText));
        if (!_sentences.length) return;
        var div = document.createElement('div');
        /* sessão #88: tipo 'dm' (voz de Mestre, doc §4.0.1) ganha visual próprio
           (sépia + label MESTRE via .enc-dm); qualquer type desconhecido cai em
           narration (antes caía em speech — invertido vs. legacy/Stub). */
        var isLinePlayer = line.type === 'player_speech' || !!line.is_player || line.speaker === '{player_name}' || line.speaker === '{player}' || line.speaker === 'Você' || (line.speaker === 'Aventureiro' && (!dialogue.npc || dialogue.npc.name !== 'Aventureiro')) || (pData && pData.name && line.speaker === pData.name);
        var _lineCls = (line.type === 'speech' || line.type === 'player_speech') ? ('enc-speech' + (isLinePlayer ? ' enc-speech--player' : ''))
          : (line.type === 'dm') ? 'enc-narration enc-dm'
          : 'enc-narration' + (line._checkHint ? ' enc-check-hint' : '');
        div.className = 'enc-line ' + _lineCls;
        if ((line.type === 'speech' || line.type === 'player_speech') && (line.speaker || isLinePlayer)) {
          /* GUARD anti-vazamento (sessão #88 — bug reportado pelo user: key de
             backend exibida como nome do NPC). speaker DEVE ser display name;
             o CSS exibe data-speaker VERBATIM (content:attr). Key snake_case
             pura (lowercase ASCII sem espaço/acento) ou igual ao id/key do NPC
             do diálogo NUNCA aparece — cai pro nome do NPC e loga o vazamento.
             Display names legítimos ('Martha', 'Grom Barba-Cinza', 'Aldwin de
             Tholram') têm maiúscula/acento/espaço e passam intactos. */
          var _spk = String(line.speaker || '');
          if (isLinePlayer || _spk === '{player_name}' || _spk === '{player}' || _spk === 'Aventureiro') {
            _spk = (pData && pData.name) || 'Você';
          } else if (/^[a-z0-9_]+$/.test(_spk) ||
              (dialogue.npc && (_spk === dialogue.npc.id || _spk === dialogue.npc.key))) {
            console.warn('[ENC] speaker key não resolvida (usando npc.name): ' + _spk);
            _spk = (dialogue.npc && dialogue.npc.name) || '';
          }
          if (_spk) div.setAttribute('data-speaker', _spk);
        }
        body.appendChild(div);
        strophes.push({
          line: line,
          container: div,
          sentences: _sentences
        });
      });

      body.style.minHeight = '';
      strophes.forEach(function(s) {
        s.container.innerHTML = '';
        s.container.classList.remove('typing-started');
        /* 2026-06-08 (user): a estrofe so aparece quando A SUA digitacao comecar.
           Mantem o box escondido (sem fundo/borda visivel) ate typeNextSentence
           (ou _instantReveal) revelar. */
        s.container.style.visibility = 'hidden';
      });

      var state = {
        strophes: strophes,
        stropheIdx: 0,
        sentenceIdx: 0,
        activeTypewriters: [],
        skipped: false,
        isLastPage: idx === pages.length - 1 // task #55: gate pra renderActions
      };
      _currentRenderState = state;

      var CHAR_MS = 28;
      var GAP_BETWEEN_SENTENCES = 100;
      var GAP_BETWEEN_STROPHES = 400;

      function typeNextSentence() {
        if (state.skipped) return;
        if (state.stropheIdx >= state.strophes.length) {
          state.skipped = true;
          body.classList.add('revealed');
          body.style.minHeight = '';
          /* Sessao #42 (2026-05-27): apos typewriter natural completar,
             atualiza nextBtn (mesma logica do _instantReveal). Em ultima pagina,
             actions assume o lugar (renderActions abaixo); em intermediaria,
             nextBtn vira "Continuar ▸" sem hint "(pular)" do CSS. */
          var nextBtnNat = card.querySelector('#enc-next');
          if (nextBtnNat) {
            if (state.isLastPage) {
              nextBtnNat.style.visibility = 'hidden';
              nextBtnNat.style.display = 'none';
            } else {
              nextBtnNat.textContent = 'Continuar ▸';
              nextBtnNat.style.visibility = 'visible';
              nextBtnNat.style.display = '';
              nextBtnNat.removeAttribute('disabled');
            }
          }
          // task #55 (2026-05-20) — user pediu: "Escolher ação" só APÓS dialogue
          // terminar (natural ou skip). Na última página, renderActions só agora.
          if (state.isLastPage) renderActions();
          return;
        }
        var sd = state.strophes[state.stropheIdx];
        if (state.sentenceIdx >= sd.sentences.length) {
          state.stropheIdx++;
          state.sentenceIdx = 0;
          setTimeout(typeNextSentence, GAP_BETWEEN_STROPHES);
          return;
        }

        // Ordem do Usuário 2026-10: Estrofe repetida já ouvida/lida NÃO reexecuta
        // máquina de escrever lenta — exibe o texto instantaneamente (0ms) e avança!
        if (state.sentenceIdx === 0 && sd.line && sd.line.text && _isTextSeen(sd.line.text)) {
          sd.container.classList.add('typing-started');
          sd.container.style.visibility = '';
          sd.container.innerHTML = '';
          for (var sIdx = 0; sIdx < sd.sentences.length; sIdx++) {
            if (sIdx > 0) sd.container.appendChild(document.createTextNode(' '));
            var spanSeen = document.createElement('span');
            spanSeen.className = 'enc-sentence';
            spanSeen.innerHTML = sd.sentences[sIdx];
            sd.container.appendChild(spanSeen);
          }
          state.stropheIdx++;
          state.sentenceIdx = 0;
          typeNextSentence();
          return;
        }

        if (state.sentenceIdx === 0) {
          sd.container.classList.add('typing-started');
          sd.container.style.visibility = '';  /* revela a estrofe ao INICIAR a digitacao */
        }
        var sentence = sd.sentences[state.sentenceIdx];
        var container = sd.container;
        if (state.sentenceIdx > 0) container.appendChild(document.createTextNode(' '));
        var span = document.createElement('span');
        span.className = 'enc-sentence';
        container.appendChild(span);
        var tw = _typewriter(span, sentence, CHAR_MS, function() {
          state.sentenceIdx++;
          if (state.skipped) return;
          setTimeout(typeNextSentence, GAP_BETWEEN_SENTENCES);
        });
        state.activeTypewriters.push(tw);
      }

      /* Ordem do Usuário 2026-10: Diálogos/narrativas que estão repetindo não precisam
         mostrar animação de escrita de texto (design visual) pois o jogador já leu. */
      var textLines = page.filter(function(l) {
        return l && (l.type === 'speech' || l.type === 'player_speech' || l.type === 'narration' || l.type === 'dm') && l.text;
      });
      var hasSpeech = textLines.some(function(l) { return l.type === 'speech' || l.type === 'player_speech'; });
      var isPageRepeated = textLines.length > 0 && (
        (hasSpeech && textLines.some(function(l) { return (l.type === 'speech' || l.type === 'player_speech') && _isTextSeen(l.text); })) ||
        textLines.every(function(l) { return _isTextSeen(l.text); })
      );

      if (isPageRepeated || (_isNavContext && state.isLastPage)) {
        _instantReveal();
      } else {
        typeNextSentence();
      }

      // Marca textos desta página como vistos para as próximas visitas
      textLines.forEach(function(l) {
        _markTextSeen(l.text);
      });

      // Safety layout preventivo: garante que body nunca empurre nav para fora do card
      requestAnimationFrame(function() {
        var headerEl = card.querySelector('.enc-header');
        var navEl = card.querySelector('.enc-nav');
        var hH = headerEl ? headerEl.offsetHeight : 70;
        var nH = navEl ? navEl.offsetHeight : 48;
        var maxAllowedBody = card.clientHeight - hH - nH;
        if (maxAllowedBody > 60 && body.scrollHeight > maxAllowedBody) {
          body.style.maxHeight = maxAllowedBody + 'px';
        }
      });

      var pageInd = card.querySelector('#enc-page-ind');
      if (pageInd) {
        if (pages.length > 1) {
          pageInd.textContent = (idx + 1) + ' / ' + pages.length;
          pageInd.style.display = '';
        } else {
          pageInd.style.display = 'none';
        }
      }
      var prevBtn = card.querySelector('#enc-prev');
      if (prevBtn) {
        prevBtn.disabled = idx === 0;
        /* Sessao #42 (2026-05-27): esconde "Anterior" se 1 pagina (nao tem
           pra onde voltar). Tambem esconde durante typewriter da pagina 1
           pra UI ficar limpa. */
        prevBtn.style.visibility = (idx === 0) ? 'hidden' : 'visible';
      }
      var nextBtn = card.querySelector('#enc-next');
      var isLastPage = idx === pages.length - 1;
      /* sessão #90: ao (re)renderizar QUALQUER página, limpa a ação que
         renderActions tinha colocado na nav band da última página e restaura o
         display do "Continuar →". Assim, voltar (← Anterior) pra uma página
         intermediária mostra o "Continuar →" de novo (sem botão de ação stale).
         2026-06-16 (user, bug "travado na tela RECOMPENSA +25 XP — só sobra
         '← Anterior'"): este bloco SÓ pode rodar quando a página NÃO completou
         de forma síncrona. Numa última página de SÓ {type:'reward'} (strophes
         vazio), typeNextSentence() ACIMA já completou síncrono (state.skipped=
         true) e JÁ chamou renderActions(), que inseriu o botão de ação ÚNICA
         (.enc-nav-action) na nav band E escondeu o "Continuar →". Sem o guard,
         a limpeza removia o botão recém-criado e re-mostrava o nextBtn (que
         continuava com visibility:hidden) → jogador travado só com "← Anterior".
         Mesmo motivo do guard !state.skipped logo abaixo (#41040bfa). renderActions
         já de-dupa a própria nav-action (querySelector+remove), então quando ela
         roda síncrono não há stale a limpar aqui. renderActions() SÓ roda na
         última página (gate state.isLastPage), logo a única janela em que a
         limpeza apagaria uma ação RECÉM-criada é skipped && isLastPage — por isso
         o guard é (!skipped || !isLastPage): páginas intermediárias e o caminho
         async continuam limpando o stale normalmente — cobre back-nav (← Anterior)
         e qualquer página NÃO-última que complete de forma síncrona. */
      if (!state.skipped || !state.isLastPage) {
        var _navActionStale = card.querySelector('.enc-nav .enc-nav-action');
        if (_navActionStale) _navActionStale.remove();
        if (nextBtn) nextBtn.style.display = '';
      }
      /* 2026-06-11 (user, bug "Pular não faz nada" após reward do Brenn): se a
         página NÃO tem texto (ex.: só {type:'reward'} → strophes vazio),
         typeNextSentence() ACIMA já completou SINCRONAMENTE (skipped=true,
         renderActions, nextBtn hidden). O bloco abaixo então re-mostrava
         "Pular ▸" e re-escondia actions — deixando o botão visível mas INERTE
         (onclick: skipped já true + última página → no-op) e os choices
         escondidos = jogador travado. Guard: se já completou, NÃO clobберar. */
      if (nextBtn && !state.skipped) {
        /* Sessao #42 (2026-05-27): "Pular ▸" SEMPRE visivel durante typewriter,
           inclusive na ultima pagina. Bug raiz: antes na ultima pagina ou em
           dialogo de 1 pagina, nav era hidden + actions display:none durante
           typewriter -> user em viewport pequeno + fonte grande ficava SEM
           NENHUM BOTAO visivel, travado.

           Agora:
           - Durante typewriter (qualquer pagina): "Pular ▸" visivel
           - Apos typewriter completar:
             * Pagina intermediaria -> "Continuar ▸"
             * Ultima pagina -> nextBtn hidden (actions aparecem com choices) */
        nextBtn.style.visibility = 'visible';
        nextBtn.textContent = isLastPage ? 'Pular ▸' : 'Continuar ▸';
        nextBtn.removeAttribute('disabled');
        actions.style.display = 'none'; // sempre começa escondido
      }
      /* Sessao #42 (2026-05-27): NUNCA esconder nav inteira. Antes, em dialogo
         de 1 pagina, navRow ficava display:none -> user sem botoes durante
         typewriter. Agora nav sempre visivel; conteudo se adapta. */
      var navRow = card.querySelector('.enc-nav');
      if (navRow) {
        navRow.style.display = '';
      }
    }

    /* Click-to-skip canonical (PADRAO_ALDRIC regra global 2026-05-19). */
    function _instantReveal() {
      var st = _currentRenderState;
      if (!st || st.skipped) return;
      st.skipped = true;
      st.activeTypewriters.forEach(function(tw){ tw.skip(); });
      st.activeTypewriters = [];
      while (st.stropheIdx < st.strophes.length) {
        var sd = st.strophes[st.stropheIdx];
        var container = sd.container;
        container.classList.add('typing-started');
        container.style.visibility = '';  /* skip/pular revela TODAS as estrofes */
        while (st.sentenceIdx < sd.sentences.length) {
          var sentence = sd.sentences[st.sentenceIdx];
          if (st.sentenceIdx > 0) container.appendChild(document.createTextNode(' '));
          var span = document.createElement('span');
          span.className = 'enc-sentence';
          span.innerHTML = sentence;
          container.appendChild(span);
          st.sentenceIdx++;
        }
        st.stropheIdx++;
        st.sentenceIdx = 0;
      }
      body.classList.add('revealed');
      body.style.minHeight = '';
      /* Sessao #42 (2026-05-27) + Fix 2026-10: apos pular typewriter, atualiza nextBtn:
         - Ultima pagina -> hidden + display:none (actions choices aparece em renderActions)
         - Pagina intermediaria -> "Continuar ▸" com visibilidade e display garantidos */
      var nextBtn = card.querySelector('#enc-next');
      if (nextBtn) {
        if (st.isLastPage) {
          nextBtn.style.visibility = 'hidden';
          nextBtn.style.display = 'none';
        } else {
          nextBtn.textContent = 'Continuar ▸';
          nextBtn.style.visibility = 'visible';
          nextBtn.style.display = '';
          nextBtn.removeAttribute('disabled');
        }
      }
      // task #55 (2026-05-20) — user pediu: "Escolher ação" só APÓS dialogue
      // terminar. Em click-to-skip também precisa mostrar actions.
      if (st.isLastPage) renderActions();
    }

    /* Navegação por toque em card/corpo (Ordem do Usuário 2026-10):
       1) Toque durante typewriter -> revela texto imediatamente.
       2) Toque quando já revelado em página intermediária -> avança para a próxima página. */
    card.addEventListener('click', function(e) {
      if (e.target.closest('button, a, input, select, textarea, .enc-portrait, .enc-scene-frame, .enc-card-close, [data-interactive]')) {
        return;
      }
      var st = _currentRenderState;
      if (!st) return;
      if (!st.skipped && !body.classList.contains('revealed')) {
        _instantReveal();
        return;
      }
      if (currentPage < pages.length - 1) {
        currentPage++;
        renderPage(currentPage);
      }
    });

    var _isExplicitNoAutoOpen = Boolean(
      (opts && opts.autoOpenChoices === false) ||
      (dialogue && dialogue.autoOpenChoices === false)
    );
    var _hasMultiPages = Array.isArray(pages) && pages.length > 1;
    var _hasProtectedStory = _hasUnreadOutcomeOrMultiVoice(_script, pages);
    var _isNavContext = Boolean(
      !_isExplicitNoAutoOpen && !_hasMultiPages && !_hasProtectedStory && (
        (opts && opts.autoOpenChoices === true) ||
        (dialogue && dialogue.autoOpenChoices === true)
      )
    );
    var _autoOpenPending = _isNavContext;

    /* 2026-05-20 task #49 — AAA choice sub-overlay (reabrível).
       Em vez de listar choices inline no encounter, mostra UM botão primário
       "⚔ Escolher ação" que ABRE sub-tela acima (z=9700) com choices em
       cards. Sub-tela pode ser FECHADA (✕) e REABERTA via mesmo botão.
       Encounter permanece intacto atrás.

       Fallback: se opts.inlineChoices === true OU dialogue tem 1 choice única,
       mantém comportamento antigo (inline buttons). */
    var _openChoicesModal = null;
    function renderActions() {
      actions.innerHTML = '';
      /* sessão #90: limpa ação prévia da nav band (renderActions roda 2x:
         typewriter-finish + click-to-skip) — sem isso, duplicaria o botão. */
      var prevNavAction = nav.querySelector('.enc-nav-action');
      if (prevNavAction) prevNavAction.remove();
      var encNext = card.querySelector('#enc-next');
      var _adaptPFn = (typeof window._adaptPlayerGenderText === 'function') ? window._adaptPlayerGenderText : null;
      var choices = (dialogue.choices || []).map(function(ch) {
        if (!_adaptPFn || !ch || typeof ch !== 'object') return ch;
        var c = Object.assign({}, ch);
        if (typeof c.label === 'string') c.label = _adaptPFn(c.label);
        if (typeof c.speech === 'string') c.speech = _adaptPFn(c.speech);
        if (typeof c.desc === 'string') c.desc = _adaptPFn(c.desc);
        if (typeof c.resultText === 'string') c.resultText = _adaptPFn(c.resultText);
        if (typeof c.resultTextFail === 'string') c.resultTextFail = _adaptPFn(c.resultTextFail);
        if (typeof c.resultNarration === 'string') c.resultNarration = _adaptPFn(c.resultNarration);
        if (typeof c.resultNarrationFail === 'string') c.resultNarrationFail = _adaptPFn(c.resultNarrationFail);
        return c;
      });
      if (choices.length === 0) {
        if (opts.pendingRemote) {
          if (encNext) {
            encNext.style.display = '';
            encNext.style.visibility = 'visible';
            encNext.textContent = 'Continuar ▸';
          }
          return;
        }
        /* Anti-trap (sessão #88): última página sem choices virava modal SEM
           SAÍDA no mobile (<dialog> showModal, sem ESC no Telegram WebView,
           nextBtn hidden, X só com opts.closeable). Fallback: botão Fechar. */
        console.warn('[ENC] dialogue sem choices — fallback Fechar');
        choices = [{ id: '_enc_auto_close', label: 'Fechar', cb: 'close' }];
      }
      var isQuestScreen = _isQuestDecisionScreen(dialogue, choices);
      /* Regra Canônica de UX: quando há 2 ou mais opções, exibe SEMPRE o menu
         principal '⚔ ESCOLHER AÇÃO' que abre o modal overlay estruturado (.enc-choice).
         Nunca força inlineChoices só por ser tela de quest. */
      var useInline = opts.inlineChoices === true || (choices.length === 1 && !opts.forceMenu);
      var btns = [];
      _openChoicesModal = null;
      if (useInline) {
        choices.forEach(function(ch, idx) {
          var btn = document.createElement('button');
          btn.className = 'enc-btn' + (idx === 0 ? ' enc-btn-primary' : '');
          if (isQuestScreen) {
            var cid = String(ch.id || ch.next || ch.cb || '').toLowerCase();
            var clabel = String(ch.label || '').toLowerCase();
            var cres = String(ch.result || '').toLowerCase();
            var isAccept = (cid === 'accept' || cid.indexOf('accept') >= 0 || cid === 'unlock' || clabel.indexOf('aceitar') >= 0 || clabel.indexOf('aceito') >= 0 || cres === 'accept_quest' || cres === 'discovery_unlock' || !!ch._questId || !!ch.quest_id);
            if (isAccept) {
              btn.className = 'enc-btn enc-btn-primary enc-btn-quest-accept';
              btn.innerHTML = '⚔ ' + (_stripMetaStageSpoilers(_stripEmojis((ch.label && String(ch.label).trim()) || 'Aceitar Missão')) || 'Aceitar Missão');
            } else {
              btn.className = 'enc-btn enc-btn-secondary enc-btn-quest-decline';
              btn.innerHTML = '✕ ' + (_stripMetaStageSpoilers(_stripEmojis((ch.label && String(ch.label).trim()) || 'Recusar')) || 'Recusar');
            }
          } else {
            btn.innerHTML = _stripMetaStageSpoilers(_stripEmojis(_coinify((ch.label && String(ch.label).trim()) || 'Continuar'))) || 'Continuar';
          }
          if (_isQuestTurninChoice(ch)) {
            btn.className += ' has-quest-turnin';
            var qBadge = document.createElement('span');
            qBadge.className = 'enc-cho-quest-badge';
            qBadge.title = 'Missão pronta para entrega';
            qBadge.textContent = '?';
            btn.appendChild(qBadge);
          }
          btn.addEventListener('click', function() {
            var confirmOpts = {
              totalChoices: choices.length,
              dialogue: dialogue,
              isQuestScreen: isQuestScreen,
              onChoice: _handleChoiceInternal
            };
            if (_isChoiceConfirmable(ch, confirmOpts)) {
              _openChoiceDetailDialog(ch, confirmOpts);
            } else {
              _handleChoiceInternal(ch);
            }
          });
          btns.push(btn);
        });
      } else {
        // Single primary button → opens choice-overlay
        var btn = document.createElement('button');
        var _anyQuestTurnin = choices.some(_isQuestTurninChoice);
        btn.className = 'enc-btn enc-btn-primary enc-btn-choose' + (_anyQuestTurnin ? ' has-quest-turnin' : '');
        var _chooseBtnText = (dialogue && dialogue.choicesBtnLabel) || 'Escolher ação';
        btn.innerHTML = '<span class="enc-btn-choose-icon">⚔</span>' +
                        '<span class="enc-btn-choose-label">' + _stripEmojis(_chooseBtnText) + '</span>' +
                        (_anyQuestTurnin ? '<span class="enc-btn-quest-badge" title="Missão pronta para entrega">?</span>' : '') +
                        '<span class="enc-btn-choose-count">' + choices.length + '</span>';
        _openChoicesModal = function() {
          openChoices(choices, {
            title: _stripEmojis((dialogue && (dialogue.choicesTitle || dialogue.title)) || 'Escolher ação'),
            npcName: _stripEmojis((dialogue && dialogue.choicesSubtitle) || (dialogue && dialogue.npc && dialogue.npc.name) || ''),
            compact: (dialogue && dialogue.compact) || opts.compact || false,
            dialogue: dialogue,
            isSubmenu: Boolean(opts.isSubmenu || (dialogue && dialogue.isSubmenu)),
            contextSpeech: (dialogue && dialogue.contextSpeech) || '',
            isQuestScreen: isQuestScreen,
            onChoice: _handleChoiceInternal
          });
        };
        btn.addEventListener('click', _openChoicesModal);
        btns.push(btn);
      }
      /* sessão #90 (user): AÇÃO ÚNICA fica na MESMA FAIXA do "← Anterior" (nav band),
         no lado direito — em vez de uma 2ª faixa empilhada (.enc-actions) que estourava
         a área visível do Telegram (botão cortado). O "Continuar →" da nav vira
         display:none pra liberar o espaço. Múltiplas escolhas inline continuam
         empilhadas em .enc-actions (precisam de linhas próprias). */
      if (encNext) encNext.style.display = 'none';
      if (btns.length === 1) {
        btns[0].classList.add('enc-nav-action');
        nav.appendChild(btns[0]);
        actions.style.display = 'none';
      } else {
        btns.forEach(function(b) { actions.appendChild(b); });
        actions.style.display = '';
      }
      if (_autoOpenPending) {
        _autoOpenPending = false;
        if (typeof _openChoicesModal === 'function') {
          _openChoicesModal();
        }
      }
    }

    /* Dispatch único usado por renderActions (closure sobre dialogue + opts). */
    function _handleChoiceInternal(ch) {
      var isClosingChoice = Boolean(
        ch.cb === 'close' || ch.id === 'leave' || ch.id === 'close' || ch.id === '_enc_auto_close'
      );
      var _hasScriptReaction = Boolean(
        ch._replyScript || ch.replyScript || ch.resultScript || ch.script ||
        ch.check || ch.resultNarration || ch.resultText ||
        (typeof ch.cb === 'string' && (ch.cb.indexOf('dice:') === 0 || ch.cb.indexOf('opinion-') === 0 || ch.cb.indexOf('-confirm') > 0)) ||
        (ch.result && ch.result !== 'goto_dialog' && ch.result !== 'more_in_topic')
      );
      var _isSubInternal = Boolean(
        !isClosingChoice && !_hasScriptReaction && (
        ch.isSubmenu || ch.isCategory || ch.isReturn ||
        (ch.id && (
          String(ch.id).startsWith("topic_") ||
          String(ch.id).startsWith("camp_top_") ||
          String(ch.id).startsWith("nav_") ||
          String(ch.id).startsWith("pick_ally_") ||
          String(ch.id).startsWith("shop_cat_") ||
          String(ch.id).startsWith("craft_cat_") ||
          String(ch.id).startsWith("back_") ||
          String(ch.id) === "back" ||
          String(ch.id) === "return" ||
          String(ch.id) === "next" ||
          String(ch.id).endsWith("_back") ||
          String(ch.id).indexOf("return_") >= 0
        )) ||
        (ch.label && (
          String(ch.label).indexOf("Voltar") >= 0 ||
          String(ch.label).indexOf("↩") >= 0 ||
          String(ch.label).indexOf("←") >= 0 ||
          String(ch.label).indexOf("outro assunto") >= 0 ||
          String(ch.label).indexOf("este assunto") >= 0 ||
          String(ch.label).indexOf("Interagir") >= 0 ||
          String(ch.label).endsWith("▸") ||
          String(ch.label).endsWith("►") ||
          String(ch.label).endsWith(">")
        )) ||
        Boolean(ch.continueDialogue || ch.target || (opts.dialogues && ch.id && opts.dialogues[ch.id]) || ch.result === 'goto_dialog')
        )
      );
      if (!_isSubInternal) {
        closeChoices(true);
      }
      /* sessão #76: diálogos de ALIADO (npc.id 'ally_*') marcam a pergunta de
         LORE como USADA ao escolher — mesmo em falha de skill check → não
         reaparece. B2.2 #90: SÓ marca choices `_oneShot` (perguntas de lore);
         a choice de skill e o "Sair" NÃO são marcadas → ficam sempre
         disponíveis, então o aliado nunca vira mudo ('Fechar'-only). NPCs
         normais já fazem seu próprio tracking; este guard é só pra allies. */
      if (dialogue && dialogue.npc && typeof dialogue.npc.id === 'string'
          && dialogue.npc.id.indexOf('ally_') === 0
          && ch && ch.id) {
        var _skip = (ch.id === 'leave' || ch.id === 'close' || String(ch.id).indexOf('back_') === 0 || ch.id === '_ally_reply_done');
        if (!_skip) {
          var _topicKey = (ch.ally_source && ch.ally_source.topic) || '';
          var _cleanNpcId = dialogue.npc.id.replace(/^ally_topics_|^ally_/, '');
          if (_topicKey && _cleanNpcId.endsWith('_' + _topicKey)) {
            _cleanNpcId = _cleanNpcId.slice(0, -(_topicKey.length + 1));
          }
          var _allyName = (ch.ally_source && ch.ally_source.name) ? String(ch.ally_source.name).toLowerCase() : '';
          var _allyCls = (ch.ally_source && ch.ally_source.cls) ? String(ch.ally_source.cls).toLowerCase() : '';
          if (typeof window._npcMarkUsed === 'function') {
            try {
              window._npcMarkUsed(dialogue.npc.id, ch.id);
              if (_topicKey) window._npcMarkUsed(dialogue.npc.id, _topicKey + ':' + ch.id);
              if (_topicKey) {
                window._npcMarkUsed('ally_' + _cleanNpcId, _topicKey + ':' + ch.id);
                window._npcMarkUsed(_cleanNpcId, _topicKey + ':' + ch.id);
              }
              if (_allyName) {
                window._npcMarkUsed('ally_' + _allyName, ch.id);
                window._npcMarkUsed(_allyName, ch.id);
                if (_topicKey) {
                  window._npcMarkUsed('ally_' + _allyName, _topicKey + ':' + ch.id);
                  window._npcMarkUsed(_allyName, _topicKey + ':' + ch.id);
                }
              }
              if (_allyCls) {
                window._npcMarkUsed('ally_' + _allyCls, ch.id);
                window._npcMarkUsed(_allyCls, ch.id);
              }
              window._npcMarkUsed('ally_' + _cleanNpcId, ch.id);
              window._npcMarkUsed(_cleanNpcId, ch.id);
            } catch(_e) {}
          }
          if (typeof window._markAllyChoiceUsed === 'function') {
            try {
              window._markAllyChoiceUsed(_cleanNpcId, _topicKey, ch.id, null);
              if (_allyName && _allyName !== _cleanNpcId.toLowerCase()) {
                window._markAllyChoiceUsed(_allyName, _topicKey, ch.id, null);
              }
              if (_allyCls && _allyCls !== _cleanNpcId.toLowerCase()) {
                window._markAllyChoiceUsed(_allyCls, _topicKey, ch.id, null);
              }


            } catch(_e) {}
          }
        }
      }
      /* Sessao #29 (2026-05-24): ally_source dispara backend apply-effect.
         Pra non-dice (cb='close' ou empty): chama AGORA antes do close.
         Pra dice (cb='dice:'): _diceCheckSvc chama apos resolver dado. */
      var _cb = ch.cb || '';
      if (ch.ally_source && (_cb === '' || _cb === 'close')
          && typeof window._postAllyEffect === 'function') {
        try { window._postAllyEffect(ch.ally_source, null); } catch(_e) {}
      }

      // Registro de histórico: grava a escolha tomada pelo jogador
      if (typeof window !== 'undefined' && window.vDialogueHistory && typeof window.vDialogueHistory.recordChoice === 'function') {
        try {
          var _pChoice = (opts && opts.player) || window.CITY_MOCK_PLAYER || null;
          window.vDialogueHistory.recordChoice(_currentHistoryEntryId, ch, null, null, _pChoice);
        } catch (_eHist) {}
      }

      // Se a própria choice possui callback funcional direto (ex.: navegação entre tópicos de companheiro, tutorial, presentes):
      if (typeof ch.cb === 'function') {
        try { ch.cb(ch, dialogue); } catch (_eCb) { console.warn('[ENC] ch.cb threw', _eCb); }
        return;
      }

      // External onChoice callback (PADRAO_ALDRIC v2 contrato) - SOBERANO
      // Quando o caller fornece onChoice (ex.: _renderCityDialogue, _arrivalRenderNode, _openRecrutaDialogue, journey-runner),
      // este callback DEVE ser invocado com a choice selecionada, sem ser interceptado por fallbacks legados.
      var inst = (typeof _activeEncounterInstance !== 'undefined' ? _activeEncounterInstance : null);
      var activeOnChoice = (inst && inst.opts && inst.opts.onChoice) || (opts && opts.onChoice);
      if (typeof activeOnChoice === 'function') {
        activeOnChoice(ch, dialogue);
        return;
      }

      // Fallbacks legados (apenas quando opts.onChoice NÃO foi fornecido):
      if (typeof window._dispatchSvcChoice === 'function') {
        var handled = window._dispatchSvcChoice(ch, dialogue, opts.dialogues || {});
        if (handled) return;
      }
      var cb = ch.cb || '';
      if (cb === 'close') { close(); return; }
      var _targetNodeKey = (opts.dialogues && (
        (ch.continueDialogue && opts.dialogues[ch.continueDialogue]) ? ch.continueDialogue :
        (ch.target && opts.dialogues[ch.target]) ? ch.target :
        (ch.id && opts.dialogues[ch.id]) ? ch.id : null
      ));
      if (_targetNodeKey && opts.dialogues && opts.dialogues[_targetNodeKey]) {
        render(opts.dialogues[_targetNodeKey], Object.assign({}, opts, { autoOpenChoices: false }));
        return;
      }
      // task #70 (2026-05-20) — BACKEND DISPATCH FALLBACK
      // Quando cb não é 'close', dice:, opinion-, *-confirm, cascade:, memory:,
      // visit:, ou key em opts.dialogues — dispatcha pro backend via vCity.act.
      // Resolve bug: choices em greeting dialogues (Guild, Arena, Workshop,
      // Market merchants, RuneScribe) tinham cb's ('guild_quests', 'arena_fight',
      // 'workshop_forge', etc.) que não eram dispatched → clique apenas fechava
      // overlay. Agora cb não-roteado vai pra backend (que pode reconhecer
      // como cb canonical de hub menu).
      if (cb && typeof window.vCity === 'object' && typeof window.vCity.act === 'function') {
        try { window.vCity.act(cb); } catch(_e) { /* non-fatal */ }
        close();
        return;
      }
      close();
    }

    var prevBtn = card.querySelector('#enc-prev');
    var nextBtn = card.querySelector('#enc-next');
    if (prevBtn) prevBtn.onclick = function(e) {
      if (e) e.stopPropagation();
      if (currentPage > 0) { currentPage--; renderPage(currentPage); }
    };
    if (nextBtn) nextBtn.onclick = function(e) {
      if (e) e.stopPropagation();
      /* Sessao #42 (2026-05-27): UX visual-novel — primeiro click PULA typewriter
         se ainda rodando, segundo click avanca. */
      var st = _currentRenderState;
      if (st && !st.skipped && !body.classList.contains('revealed')) {
        _instantReveal();
        return;
      }
      if (currentPage < pages.length - 1) { currentPage++; renderPage(currentPage); }
    };

    _activeEncounterInstance = {
      dialogue: dialogue,
      opts: opts,
      card: card,
      historyEntryId: _currentHistoryEntryId,
      getPages: function() { return pages; },
      setPages: function(p) { pages = p; },
      getCurrentPage: function() { return currentPage; },
      setCurrentPage: function(cp) { currentPage = cp; },
      renderPage: renderPage,
      renderActions: renderActions,
      instantReveal: _instantReveal,
      preprocessScript: _preprocessDialogueScript,
      isGenericSpeakerPlaceholder: _isGenericSpeakerPlaceholder,
      openChoicesModal: function() {
        if (typeof _openChoicesModal === 'function') _openChoicesModal();
      }
    };

    var _startPg = (opts && typeof opts.startPage === 'number' && opts.startPage > 0)
      ? Math.min(opts.startPage, pages.length - 1)
      : (_isNavContext ? Math.max(0, pages.length - 1) : 0);
    currentPage = _startPg;
    _saveActiveState(dialogue, opts, currentPage);
    renderPage(_startPg);
    if (_isNavContext) {
      _instantReveal();
    }
  }

  /* Conexão transparente com dados remotos (Ordem do Usuário 2026-10):
     Permite que o diálogo abra a 0ms com narração de aproximação do Mestre e,
     quando a rota HTTP/WebSocket retornar dados dinâmicos, anexe as falas e
     escolhas sem resetar o card, sem reiniciar a animação e sem cortar botões. */
  function attachData(data, newOpts) {
    if (!_activeEncounterInstance || !isOpen()) return false;
    var inst = _activeEncounterInstance;
    var dialogue = inst.dialogue;
    newOpts = newOpts || {};
    var prevPages = (typeof inst.getPages === 'function' ? inst.getPages() : []) || [];
    var curPageBefore = (typeof inst.getCurrentPage === 'function' ? inst.getCurrentPage() : 0) || 0;
    var prevPageLen = (prevPages[curPageBefore] && prevPages[curPageBefore].length) || 0;
    var wasPendingRemote = Boolean(inst.opts && inst.opts.pendingRemote);
    if (inst.opts) inst.opts.pendingRemote = false;
    if (inst.rawOpts) inst.rawOpts.pendingRemote = false;

    var _hadTopSceneBefore = Boolean(dialogue.sceneImage || dialogue.scene_image);
    if (data.choices) dialogue.choices = data.choices;
    if (data.choicesTitle) dialogue.choicesTitle = data.choicesTitle;
    if (data.choicesSubtitle) dialogue.choicesSubtitle = data.choicesSubtitle;
    if (data.sceneImage || data.scene_image) dialogue.sceneImage = data.sceneImage || data.scene_image;
    if (data.sceneAlt) dialogue.sceneAlt = data.sceneAlt;
    if (data.sceneWeather) dialogue.sceneWeather = data.sceneWeather;
    if (data.scenePeriod) dialogue.scenePeriod = data.scenePeriod;
    if (newOpts.onChoice) {
      inst.opts.onChoice = newOpts.onChoice;
      if (inst.rawOpts) inst.rawOpts.onChoice = newOpts.onChoice;
    }
    if (newOpts.onClose && inst.opts) {
      inst.opts.onClose = newOpts.onClose;
    } else if (wasPendingRemote && inst.opts && inst.opts._pendingOnCloseOnly) {
      inst.opts.onClose = null;
      inst.opts._pendingOnCloseOnly = false;
    }

    if (data.npc) {
      var resolvedNpc = _vNpcResolve(data.npc, inst.opts) || data.npc;
      dialogue.npc = Object.assign({}, dialogue.npc || {}, resolvedNpc);
      var nameEl = inst.card.querySelector('.enc-name');
      if (nameEl && dialogue.npc.name) nameEl.textContent = dialogue.npc.name;
      var descEl = inst.card.querySelector('.enc-desc');
      if (descEl && dialogue.npc.desc) descEl.textContent = dialogue.npc.desc;
      var portWrap = inst.card.querySelector('.enc-portrait');
      if (portWrap && dialogue.npc.portrait) {
        var safeUrl = String(dialogue.npc.portrait).replace(/"/g, '&quot;');
        portWrap.classList.remove('enc-portrait-fallback');
        var existingImg = portWrap.querySelector('img');
        if (existingImg) {
          existingImg.style.display = '';
          existingImg.src = safeUrl;
        } else {
          portWrap.innerHTML = '<img src="' + safeUrl + '" alt="" ' + _ENC_IMG_ONERR + '>';
        }
      }
    }

    var isReturn = Boolean(data && data.is_return);
    var existingScript = dialogue.script || [];
    var rawIncoming = (data.script && Array.isArray(data.script)) ? data.script : [];
    var _attDefSpk = (dialogue.npc && dialogue.npc.name && !(typeof inst.isGenericSpeakerPlaceholder === 'function' && inst.isGenericSpeakerPlaceholder(dialogue.npc.name))) ? dialogue.npc.name : '';
    var incomingScript = (typeof inst.preprocessScript === 'function' && rawIncoming.length > 0)
      ? inst.preprocessScript(rawIncoming, _attDefSpk)
      : rawIncoming;
    var combinedScript;

    if (isReturn) {
      // REGRA SOBERANA: Em visitas de retorno, NUNCA mantém a narração teatral de aproximação,
      // mas preserva falas, falas da ficha do personagem, testes de dados e blocos estruturados de recompensa.
      combinedScript = _filterReturnScript(incomingScript);
    } else {
      combinedScript = existingScript.slice();
      incomingScript.forEach(function(incLine) {
        if (!incLine) return;
        var isDup = combinedScript.some(function(extLine) {
          return extLine && extLine.text && _normalizeTextForSeen(extLine.text) === _normalizeTextForSeen(incLine.text);
        });
        if (!isDup) {
          combinedScript.push(incLine);
        }
      });
    }
    dialogue.script = combinedScript;

    // Atualiza histórico com as falas recebidas dinamicamente
    if (incomingScript.length > 0 && typeof window !== 'undefined' && window.vDialogueHistory && typeof window.vDialogueHistory.appendScript === 'function') {
      try {
        var _pAttach = (inst.opts && inst.opts.player) || window.CITY_MOCK_PLAYER || null;
        window.vDialogueHistory.appendScript(incomingScript, inst.historyEntryId, _pAttach);
      } catch (_eHist) {}
    }

    var newPages = _groupScriptIntoPages(combinedScript);
    inst.setPages(newPages);

    var _isAttachExplicitNo = Boolean(
      (newOpts && newOpts.autoOpenChoices === false) ||
      (data && data.autoOpenChoices === false)
    );
    var _hasMultiAttachPages = Array.isArray(newPages) && newPages.length > 1;
    var _hasAttachProtectedStory = _hasUnreadOutcomeOrMultiVoice(combinedScript, newPages);
    var wantAutoOpen = Boolean(
      !_isAttachExplicitNo && !_hasMultiAttachPages && !_hasAttachProtectedStory && (
        (newOpts && newOpts.autoOpenChoices === true) ||
        (data && data.autoOpenChoices === true) ||
        (inst.opts && inst.opts.autoOpenChoices === true)
      )
    );
    if (inst.opts) {
      inst.opts.autoOpenChoices = wantAutoOpen;
    }
    if (wantAutoOpen && newPages.length > 0 && typeof inst.renderPage === 'function') {
      var lastPg = Math.max(0, newPages.length - 1);
      inst.setCurrentPage(lastPg);
      inst.renderPage(lastPg);
      if (typeof inst.instantReveal === 'function') inst.instantReveal();
      inst.renderActions();
      if (typeof inst.openChoicesModal === 'function' && Array.isArray(dialogue.choices) && dialogue.choices.length > 1) {
        inst.openChoicesModal();
      }
      _saveActiveState(dialogue, inst.opts, lastPg);
      return true;
    }

    var shouldRerenderPage0 = Boolean(
      isReturn ||
      (wasPendingRemote && curPageBefore === 0 && newPages[0] && newPages[0].length > prevPageLen) ||
      (Boolean(data && (data.sceneImage || data.scene_image)) && curPageBefore === 0 && !_hadTopSceneBefore)
    );
    if (shouldRerenderPage0 && typeof inst.renderPage === 'function') {
      inst.setCurrentPage(0);
      inst.renderPage(0);
      _saveActiveState(dialogue, inst.opts, 0);
      return true;
    }

    var curPage = inst.getCurrentPage();
    var isLastPage = curPage >= newPages.length - 1;

    var pageInd = inst.card.querySelector('#enc-page-ind');
    if (pageInd) {
      if (newPages.length > 1) {
        pageInd.textContent = (curPage + 1) + ' / ' + newPages.length;
        pageInd.style.display = '';
      } else {
        pageInd.style.display = 'none';
      }
    }

    var st = _currentRenderState;
    if (st) {
      st.isLastPage = isLastPage;
      var nextBtn = inst.card.querySelector('#enc-next');
      if (nextBtn) {
        if (!isLastPage) {
          var staleAction = inst.card.querySelector('.enc-nav-action');
          if (staleAction) staleAction.remove();
          nextBtn.style.visibility = 'visible';
          nextBtn.style.display = '';
          nextBtn.removeAttribute('disabled');
          nextBtn.textContent = 'Continuar ▸';
        } else if (st.skipped) {
          inst.renderActions();
        }
      }
    }
    _saveActiveState(dialogue, inst.opts, curPage);
    return true;
  }

  function close() {
    var prevOpts = _activeEncounterInstance ? _activeEncounterInstance.opts : null;
    _clearActiveState(_resolveStorageCharId(prevOpts));
    closeChoices(true);
    var ov = document.getElementById(OVERLAY_ID);
    var _oldEv3d = ov && ov.querySelector('#venc-view-3d-btn');
    if (_oldEv3d && _oldEv3d.parentNode) _oldEv3d.parentNode.removeChild(_oldEv3d);
    // task #69: idempotent state cleanup (also covers edge case where .close()
    // is called but dialog already closed — close event won't fire then).
    if (_currentRenderState && _currentRenderState.activeTypewriters) {
      _currentRenderState.activeTypewriters.forEach(function(tw){ try { tw.skip && tw.skip(); } catch(e){} });
    }
    // task #69: use <dialog>.close() nativo (libera top-layer, restaura focus)
    _closeOverlay(ov);
    _currentRenderState = null;
    _activeEncounterInstance = null;
    if (prevOpts && typeof prevOpts.onClose === 'function') {
      try { prevOpts.onClose(); } catch(e){ console.error('[vEncounter] onClose error', e); }
    }
  }

  function isOpen() {
    var ov = document.getElementById(OVERLAY_ID);
    // task #69: check <dialog>.open OR .active class (compat)
    return _isOverlayOpen(ov);
  }

  function updatePartyVotes(tallyMap) {
    if (!tallyMap) return;
    var overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) return;
    var rows = overlay.querySelectorAll('.enc-cho-row');
    rows.forEach(function(row) {
      var cid = row.getAttribute('data-choice-id');
      if (!cid) return;
      var existing = row.querySelector('.enc-cho-party-votes');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      var voters = tallyMap[cid];
      if (Array.isArray(voters) && voters.length > 0) {
        var container = document.createElement('div');
        container.className = 'enc-cho-party-votes';
        voters.forEach(function(v) {
          var vName = _stripEmojis(v.name || 'Companheiro');
          var vIco = _stripEmojis(v.icon || '◆') || '◆';
          var vArch = v.archetype ? ' (' + _stripEmojis(v.archetype) + ')' : '';
          var pill = document.createElement('span');
          pill.className = 'enc-cho-voter-pill';
          pill.title = vName + vArch;
          var icoEl = document.createElement('span');
          icoEl.className = 'enc-cho-voter-ico';
          icoEl.textContent = vIco;
          var nmEl = document.createElement('span');
          nmEl.className = 'enc-cho-voter-name';
          nmEl.textContent = vName;
          pill.appendChild(icoEl);
          pill.appendChild(nmEl);
          container.appendChild(pill);
        });
        var body = row.querySelector('.enc-cho-row-body');
        if (body) body.appendChild(container);
      }
    });
  }

  function showDeliberationBanner(msg, microExpr) {
    var overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) return;
    var existing = overlay.querySelector('.enc-delib-banner');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var banner = document.createElement('div');
    banner.className = 'enc-delib-banner';
    var msgEl = document.createElement('div');
    msgEl.className = 'enc-delib-banner-msg';
    msgEl.textContent = _stripEmojis(msg || 'Deliberação da Comitiva em andamento...');
    banner.appendChild(msgEl);
    if (microExpr) {
      var meEl = document.createElement('div');
      meEl.className = 'enc-delib-micro-expr';
      meEl.textContent = _stripEmojis(microExpr);
      banner.appendChild(meEl);
    }
    var sub = overlay.querySelector('.enc-cho-sub') || overlay.querySelector('.enc-card');
    if (sub) sub.insertBefore(banner, sub.firstChild);
  }

  // === Public API ===========================================================
  window.vEncounter = {
    render: render,
    attachData: attachData,
    close: close,
    isOpen: isOpen,
    buildRewardBlock: _buildRewardBlockEl,
    parseRewardNarration: _tryParseRewardNarration,
    /* task #49 (2026-05-20) — Choice sub-overlay AAA: módulo público
       pra reuso por _renderEncounterPopup legacy + qualquer outro renderer. */
    openChoices: openChoices,
    closeChoices: closeChoices,
    isChoicesOpen: isChoicesOpen,
    openChoiceDetail: _openChoiceDetailDialog,
    closeChoiceDetail: _closeChoiceDetailDialog,
    /* Deliberação Narrativa Cooperativa D&D 5e / BG3 */
    updatePartyVotes: updatePartyVotes,
    showDeliberationBanner: showDeliberationBanner,
    /* A1.2 (auditoria #90): sanitizer de diálogo CANÔNICO. Whitelist
       i/em/b/strong/br/u/s/code (sem atributos), case-insensitive, NÃO escapa
       & (entidades &mdash; são legítimas). cidade/exploração delegam a ele. */
    sanitize: _sanitizeDialogueHTML,
    /* A1.5 (auditoria #90): paginação canônica de script[]. mode 'aldric'
       (default, PADRAO_ALDRIC) | 'compact' (StubEventLayer exploração). */
    groupScriptIntoPages: groupScriptIntoPages,
    /* Persistência de diálogos, narrativas e escolhas (Ordem do Usuário 2026-10) */
    registerChoiceHandler: registerChoiceHandler,
    hasPersistedState: hasPersistedState,
    getPersistedState: getPersistedState,
    clearPersistedState: _clearActiveState,
    savePersistedState: _saveActiveState,
    restorePersistedState: restorePersistedState
  };

  /* Compat: alias usado por cidade openCityPopup (task #47 dismiss flow). */
  window._vEncChoicesClose = closeChoices;

  console.log('[encounter-popup] PADRAO_ALDRIC engine loaded — vEncounter.{render,openChoices,close} ready');
})();
