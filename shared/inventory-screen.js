/**
 * inventory-screen.js — Mochila canonical compartilhada (chassi headless).
 *
 * Padrão "headless component": este módulo fornece visual + interações
 * genéricas (tabs, filter, grid, search, sort, detail). Cada simulador
 * injeta seus dados (player, items) e callbacks (onItemUse, onItemEquip,
 * onSellJunk, onFuseGems, etc.). Lógica de domínio fica nos simuladores.
 *
 * MAPA_IA — navegação rápida (linhas aproximadas, ±20; atualizado 2026-07-01):
 *   ~60    CATEGORIES (match order vs displayOrder) + _displayCategories
 *   ~90    _state (open/config/overlay/activeCategory/activeTab/...)
 *   ~105   window.vInventory API (open/close/refresh/isOpen/setCategory)
 *   ~160   _normalizeConfig (defaults + inCombat flag)
 *   ~312   _slotCombatCost (D&D 5e PHB p.139/144/190)
 *   ~360   _findSlotAlternatives (ring1/ring2↔ring, amulet↔necklace)
 *   ~375   _buildOverlay (esqueleto HTML)
 *   ~440   _render (master) — aplica equip-mode class
 *   ~480   _renderHeader / _renderTabs (displayOrder) / _renderFilter
 *   ~586   _renderSearchBar / _renderActionBar (bulk)
 *   ~654   _renderGrid + _buildMeta (cells com badges)
 *   ~726   _renderLoadout + _showEmptySlotPicker
 *   ~882   _renderFooter (toggle Equipados ↔ Voltar à Mochila)
 *   ~981   _showDetail (modal com swap list quando equipped)
 *   ~1097  _renderSwapList + _wireSwapList (cost badges D&D 5e)
 *   ~1198  _buildDetailActions (Equipar por SLOT — fonte única alinhada à
 *          execução, 2026-07-01; Usar sem thrown fora de combate; Vender/
 *          Largar via cfg.protectedSellTags — paridade economy/protected_tags)
 *   ~1249  _filterItems / _matchesCategoryRaw / _primaryCategory
 *   ~1292  _countByCategory / _sortItems
 *   ~1332  _slotLabel / _tagLabel (PT-BR) / _resolveItemIcon (sprite-aware
 *          + variantes slug + fallback ic-it-base-*) / UI_ICONS / _uiIcon
 *   ~1566  _esc / _slugify (utils)
 *
 * Ícones de items: 2026-05-19 — SVG sprite REMOVIDO. PNGs OpenAI direto via
 * `<img src="/shared/img/items/{slug}.png">` (items-resolver.js + manifest).
 *
 * Regras CLAUDE.md aplicadas:
 *  - "Items Existentes — NUNCA recriar SVG novo (2026-05-14)"
 *  - "PT-BR obrigatório em todo texto visível"
 *  - "Valdoritas como moeda canonical"
 *  - "Smartphone-first (390×844 target)"
 */
(function () {
  'use strict';

  if (window.vInventory && window.vInventory.__loaded) return;

  /**
   * Custom scroll arrow pro vInventory (não usa shared/scroll-hint-arrow.js).
   *
   * Motivo: shared insere arrow como child do scrolling container — arrow rola
   * com o conteúdo. Aqui inserimos no PAINEL (position relative parent), absoluta
   * acima do footer. Listener no grid muda direção:
   *   - Topo/meio    → ▼ (anima bounce, não-clickable, indica "há mais abaixo")
   *   - Bottom       → ▲ (clickable, scroll-to-top suave — timeline pattern)
   *   - Sem overflow → oculta
   *
   * Regra do user 2026-05-14: "seta deve acompanhar o scrolling até não ter
   * como fazer mais, e quando chegar no final mostrar seta pra cima que sobe
   * toda a tela, assim como sites com timeline".
   */
  function _vinvAttachScrollArrow(scrollEl, panelEl) {
    if (!scrollEl || !panelEl || panelEl.__vinvScrollArrow) return;
    panelEl.__vinvScrollArrow = true;

    var arrow = document.createElement('div');
    arrow.className = 'vinv-scroll-arrow down hidden';
    arrow.setAttribute('role', 'button');
    arrow.setAttribute('aria-label', 'Rolar');
    arrow.innerHTML = '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path d="M8 12L2 6h12z" fill="currentColor"/></svg>';
    panelEl.appendChild(arrow);

    var _fadeTimer = null;
    var _fadedOnPointerDown = false;

    function _scheduleFade() {
      if (_fadeTimer) clearTimeout(_fadeTimer);
      _fadeTimer = setTimeout(function () {
        if (arrow && !arrow.classList.contains('hidden')) {
          arrow.classList.add('faded');
        }
      }, 2500);
    }

    function _wakeArrow() {
      if (!arrow) return;
      arrow.classList.remove('faded');
      _scheduleFade();
    }

    function update() {
      if (!scrollEl.isConnected) return;
      var atBottom = scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 6;
      var hasScroll = scrollEl.scrollHeight > scrollEl.clientHeight + 4;
      if (!hasScroll) {
        arrow.classList.add('hidden');
        arrow.classList.remove('faded');
        if (_fadeTimer) { clearTimeout(_fadeTimer); _fadeTimer = null; }
        return;
      }
      arrow.classList.remove('hidden');
      if (atBottom) {
        arrow.classList.remove('down');
        arrow.classList.add('up');
        arrow.setAttribute('aria-label', 'Voltar ao topo');
      } else {
        arrow.classList.remove('up');
        arrow.classList.add('down');
        arrow.setAttribute('aria-label', 'Há mais itens abaixo — rolar');
      }
      _wakeArrow();
    }

    // Hover no PC acorda imediatamente e congela o fade enquanto o cursor estiver sobre o botão
    arrow.addEventListener('mouseenter', function () {
      arrow.classList.remove('faded');
      if (_fadeTimer) clearTimeout(_fadeTimer);
    });
    arrow.addEventListener('mouseleave', function () {
      if (!arrow.classList.contains('hidden')) {
        _scheduleFade();
      }
    });

    // Detecta no pointerdown se a seta estava transparente no momento do toque
    arrow.addEventListener('pointerdown', function () {
      _fadedOnPointerDown = arrow.classList.contains('faded');
    });

    arrow.addEventListener('click', function (e) {
      if (_fadedOnPointerDown) {
        // Estava quase transparente: primeiro toque apenas acorda a seta (sem rolar a tela)
        e.preventDefault();
        e.stopPropagation();
        _fadedOnPointerDown = false;
        _wakeArrow();
        return;
      }
      _wakeArrow();
      if (arrow.classList.contains('up')) {
        scrollEl.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        // Down click: scroll down by a viewport
        scrollEl.scrollBy({ top: scrollEl.clientHeight * 0.8, behavior: 'smooth' });
      }
    });

    scrollEl.addEventListener('scroll', update, { passive: true });
    try {
      var ro = new ResizeObserver(update);
      ro.observe(scrollEl);
    } catch (_) { /* ok */ }

    // Updates iniciais
    setTimeout(update, 80);
    setTimeout(update, 400);
  }

  // ============================================================
  //  ICON RESOLVER — PNG (AI-generated) when manifest has it,
  //  fallback to SVG sprite. Requires items-resolver.js loaded (vItems).
  //
  //  FIX 2026-05-16 (a): this function was previously nested INSIDE
  //  _vinvAttachScrollArrow (block-scoped) — _renderGrid + _renderLoadout
  //  couldn't access it. Movido pra top-level do módulo.
  //
  //  FIX 2026-05-16 (b): SLUG MISMATCH — sprite IDs (HeraldicItems) STRIP
  //  connectives PT-BR ("de"/"do"/"da"). PNG manifest preserva. Ex:
  //    item name      = "Poção de Cura"
  //    sprite iconId  = "ic-it-pocao-cura"        (sem "de")
  //    PNG manifest   = "pocao-de-cura"           (com "de")
  //  Antigo fix: strip "ic-it-" → "pocao-cura" → MISS no manifest → fallback
  //  pro SVG sprite (drawing antigo). Resultado: 80%+ items renderizando
  //  os SVG velhos em vez dos PNGs novos (user reportou bug em DEV).
  //  Novo fix: tenta MÚLTIPLOS slug candidatos:
  //    1. slug do NOME (preserva connectives) — match com manifest
  //    2. slug strippado do sprite iconId (também strip "ic-it-base-")
  //    3. fallback SVG sprite com iconId original
  // ============================================================
  function _iconSrc(iconId, altText) {
    var candidates = [];

    // 1) Slug do item NAME (full — preserva "de"/"do"/"da" — bate com PNG manifest)
    if (altText) {
      var nameSlug = _slugify(altText);
      if (nameSlug) candidates.push(nameSlug);
      // 1b) 2026-06-12 (user): variante de encantamento ("Espada Longa +1") reusa
      //     a arte da BASE ("espada-longa") — não geramos arte quase idêntica por
      //     nível de +N. Strip " +N" do nome antes do slug.
      var baseName = String(altText).replace(/\s*\+\d+\s*$/, '').trim();
      if (baseName && baseName !== altText) {
        var baseSlug = _slugify(baseName);
        if (baseSlug && candidates.indexOf(baseSlug) < 0) candidates.push(baseSlug);
      }
    }

    // 2) Slug strippado do sprite iconId (Heraldic convention — sem connectives;
    //    também strip "ic-it-base-" pra cobrir fallbacks genéricos)
    if (iconId) {
      var spriteSlug = String(iconId).replace(/^ic-it-(base-)?/, '');
      if (spriteSlug && candidates.indexOf(spriteSlug) < 0) {
        candidates.push(spriteSlug);
      }
    }

    // 3) Tenta cada candidato contra o PNG manifest
    if (window.vItems && typeof window.vItems.iconHTML === 'function'
        && typeof window.vItems.has === 'function') {
      for (var i = 0; i < candidates.length; i++) {
        if (window.vItems.has(candidates[i])) {
          return window.vItems.iconHTML(candidates[i], altText || candidates[i]);
        }
      }
      // 2026-10-04 (Ordem do Usuário): se o item não possui imagem oficial,
      // NUNCA exibir uma imagem incorreta de outro item (ex.: amuleto com desenho de pote).
      // Exibe o símbolo/interrogação '?' elegante de item sem arte.
      if (typeof window.vItems.placeholderHTML === 'function') {
        return window.vItems.placeholderHTML(altText);
      }
    }

    // 4) Fallback canônico: placeholder com interrogação '?'
    var _alt = (altText || '').replace(/"/g, '&quot;');
    return '<div class="vitem-placeholder" title="' + _alt + '" aria-label="' + _alt + '"><span class="vitem-placeholder-symbol">?</span></div>';
  }

  // ============================================================
  //  CATEGORIAS CANÔNICAS (4 tabs sem "Todos")
  //  Quando nenhuma ativa → mostra tudo (filtro é filtro, não tab).
  //
  //  ORDEM DO ARRAY = match priority (first match wins).
  //  Pra garantir que items com `tags: ['tool', 'quest']` (mapa)
  //  fiquem em Tesouros e não em Consumíveis, treasures vem ANTES.
  //
  //  `displayOrder` controla ordem das tabs visualmente —
  //  mantém UX Armas/Armaduras/Consumíveis/Tesouros que o user aprovou.
  // ============================================================
  // Sessao #37 v13 (2026-05-25): labels abreviadas pra caber em modo Maior.
  // Antes: 'Armaduras', 'Consumíveis' truncavam pra 'Arma...', 'Consu...'.
  // Agora: 'Defesa', 'Poções' (semantica preservada, mais curto).
  var CATEGORIES = [
    { id: 'weapons',     label: 'Armas',    displayOrder: 1, match: ['weapon', 'simple_weapon', 'martial_weapon'] },
    { id: 'armor',       label: 'Defesa',   displayOrder: 2, match: ['armor', 'shield', 'light_armor', 'medium_armor', 'heavy_armor', 'clothing'] },
    { id: 'treasures',   label: 'Tesouros', displayOrder: 4, match: ['valuable', 'gem', 'accessory', 'magic', 'paper', 'key', 'map', 'quest'] },
    { id: 'consumables', label: 'Poções',   displayOrder: 3, match: ['consumable', 'potion', 'food', 'forage', 'survival', 'tool'] },
  ];

  /** Retorna ARRAY na ordem visual (Armas, Armaduras, Consumíveis, Tesouros) */
  function _displayCategories() {
    return CATEGORIES.slice().sort(function (a, b) { return a.displayOrder - b.displayOrder; });
  }

  // ============================================================
  //  STATE
  // ============================================================
  var _state = {
    open: false,
    config: null,
    overlay: null,
    activeCategory: null,   // null = mostra tudo
    activeTab: 'items',     // 'items' | 'equip' | 'allies'
    search: '',
    searchOpen: false,
    sort: 'default',        // 'default' | 'name' | 'rarity' | 'value'
    selectedItem: null,
  };

  // ============================================================
  //  PUBLIC API
  // ============================================================
  window.vInventory = {
    __loaded: true,

    /**
     * Abre a mochila com a config fornecida.
     * @param {object} config — ver README de schema (player, callbacks, etc.)
     */
    open: function (config) {
      _state.config = _normalizeConfig(config);
      _state.activeCategory = config.defaultCategory || null;
      _state.activeTab = config.defaultTab || 'items';
      _state.search = '';
      _state.searchOpen = false;
      _state.sort = config.defaultSort || 'default';
      _state.selectedItem = null;

      if (!_state.overlay) _state.overlay = _buildOverlay();
      // Fix 2026-05-14: reset detail state ao abrir mochila — evita modal
      // persistir entre open() consecutivos (bug detectado em E2E test).
      var detailEl = _state.overlay.querySelector('[data-region="detail"]');
      if (detailEl) detailEl.classList.remove('active');
      _render();
      _state.overlay.classList.add('active');
      _state.open = true;

    },

    close: function () {
      if (!_state.open) return;
      _state.open = false;
      if (_state.overlay) {
        _state.overlay.classList.remove('active');
        // Fix 2026-05-14: fecha detail junto pra evitar persistência
        var detailEl = _state.overlay.querySelector('[data-region="detail"]');
        if (detailEl) detailEl.classList.remove('active');
      }
      var cfg = _state.config;
      if (cfg && typeof cfg.onClose === 'function') {
        try { cfg.onClose(); } catch (e) { console.error('[vInventory] onClose:', e); }
      }
    },

    refresh: function (newPlayer) {
      if (!_state.open) return;
      if (newPlayer && _state.config) _state.config.player = newPlayer;
      _render();
    },

    isOpen: function () { return _state.open; },

    /** Setter manual de categoria (útil pra deep-link a um filtro) */
    setCategory: function (cat) {
      _state.activeCategory = cat;
      _state.search = '';
      _state.activeTab = 'items';  // sai de equip-mode se estiver
      if (_state.open) _render();
    },

    /**
     * Exibe o modal popup de detalhes de um item diretamente (sem abrir a mochila inteira).
     * @param {object|string} itemOrName - objeto do item ou nome do item
     * @param {object} [options] - opções contextuais ({ readOnly: true, onClose: fn })
     */
    showItemDetail: function (itemOrName, options) {
      if (!itemOrName) return;
      options = options || {};
      var it = typeof itemOrName === 'string' ? { name: itemOrName } : Object.assign({}, itemOrName);
      var name = it.name || it.n || '';
      if (!it.name) it.name = name;

      // Enriquece com dados do ITEMS_DB_GEN se disponível no ambiente
      if (window.ITEMS_DB_GEN && window.ITEMS_DB_GEN[name]) {
        var gen = window.ITEMS_DB_GEN[name];
        if (!it.desc && gen.desc) it.desc = gen.desc;
        if (!it.rarity && (gen.r || it.rare)) it.rarity = gen.r || it.rare;
        if (!it.type && gen.t && gen.t.length) it.type = gen.t[0];
        if (!it.tags && gen.t) it.tags = gen.t;
        if (it.value == null && gen.v != null) it.value = gen.v;
        if (it.weight == null && gen.w != null) it.weight = gen.w;
        if (!it.slot && gen.s) it.slot = gen.s;
        if (!it.dmg_die && gen.dd) it.dmg_die = gen.dd;
        if (!it.dmg_type && gen.dt) it.dmg_type = gen.dt;
        if (it.ac_bonus == null && gen.ac != null) it.ac_bonus = gen.ac;
        if (it.heal == null && gen.hb != null) it.heal = gen.hb;
      }
      if (!it.rarity && it.rare) it.rarity = it.rare;

      // Normaliza raridades em português ('comum' -> 'common', etc)
      var rNorm = { comum: 'common', incomum: 'uncommon', raro: 'rare', epico: 'epic', lendario: 'legendary', missao: 'quest' };
      if (it.rarity && rNorm[it.rarity]) it.rarity = rNorm[it.rarity];

      if (!_state.overlay) _state.overlay = _buildOverlay();
      _state.selectedItem = it;

      var detailEl = _state.overlay.querySelector('[data-region="detail"]');
      if (!detailEl) return;

      _state.overlay.classList.add('active');
      _state.overlay.classList.add('vinv-overlay--standalone-detail');

      _showDetail(it, { readOnly: true, fromStandalone: true });
      detailEl.classList.add('vinv-detail-standalone');
      detailEl.classList.add('active');

      var _onStandaloneBackdropClick = function (ev) {
        if (ev.target === detailEl || ev.target === _state.overlay) {
          _hideDetail();
          detailEl.removeEventListener('click', _onStandaloneBackdropClick);
          if (_state.overlay) _state.overlay.removeEventListener('click', _onStandaloneBackdropClick);
          if (typeof options.onClose === 'function') {
            try { options.onClose(); } catch (_e) {}
          }
        }
      };
      detailEl.addEventListener('click', _onStandaloneBackdropClick);
      if (_state.overlay) _state.overlay.addEventListener('click', _onStandaloneBackdropClick);
    },

    /**
     * Exibe o modal popup para escolher entre equipamentos equivalentes em resultados de melhorias.
     * @param {object} opts
     */
    showEquipChoiceModal: function (opts) {
      opts = opts || {};
      if (!_state.overlay) _state.overlay = _buildOverlay();
      _showEquipChoiceModal(opts);
    },
  };

  // ============================================================
  //  CONFIG NORMALIZATION (defaults + sanitização)
  // ============================================================
  function _normalizeConfig(cfg) {
    cfg = cfg || {};
    cfg.player = cfg.player || { gold: 0, items: [] };
    cfg.player.items = cfg.player.items || [];
    cfg.tabs = cfg.tabs || ['items'];
    cfg.showSearch = (cfg.showSearch !== false);
    cfg.showSort = (cfg.showSort !== false);
    cfg.showBulkActions = cfg.showBulkActions || {};
    cfg.title = cfg.title || 'MOCHILA';
    cfg.inCombat = !!cfg.inCombat;  // 2026-05-14: D&D 5e combat rules
    cfg.primaryAction = cfg.primaryAction || { label: 'Equipados', onClick: null };
    cfg.secondaryAction = cfg.secondaryAction || { label: 'Voltar', icon: 'back' };
    return cfg;
  }

  // ============================================================
  //  D&D 5e — CUSTO DE TROCA DE EQUIPAMENTO EM COMBATE
  //  Fontes: PHB p.139 (Other Activity), p.144 (Armor),
  //          p.190 (Object Interaction)
  // ============================================================
  function _slotCombatCost(slot) {
    switch (slot) {
      case 'main_hand':
        return {
          kind: 'free',
          label: 'Grátis',
          tip: 'Interação livre — 1 sacar ou guardar grátis por turno'
        };
      case 'off_hand':
        return {
          kind: 'action',
          label: '1 Ação',
          tip: 'Sacar arma secundária ou equipar escudo consome uma Ação'
        };
      case 'cloak':
      case 'amulet':
      case 'ring':
      case 'ring1':
      case 'ring2':
        return {
          kind: 'action',
          label: '1 Ação',
          tip: 'Trocar acessório consome uma Ação'
        };
      case 'head':
        return {
          kind: 'blocked',
          label: 'Impossível',
          tip: 'Vestir elmo leva 1 minuto. Impraticável durante o combate.'
        };
      case 'chest':
        return {
          kind: 'blocked',
          label: 'Impossível',
          tip: 'Vestir armadura leva vários minutos. Impossível durante o combate.'
        };
      case 'feet':
        return {
          kind: 'blocked',
          label: 'Impossível',
          tip: 'Trocar calçados leva 1 minuto. Impraticável em combate.'
        };
      default:
        return { kind: 'action', label: '1 Ação', tip: 'Interação complexa — consome uma Ação' };
    }
  }

  /** Acha alternativas pro mesmo slot (não-equipadas) */
  function _findSlotAlternatives(slot, items) {
    if (!slot) return [];
    return (items || []).filter(function (it) {
      if (it.equipped) return false;
      if (it.qty != null && it.qty <= 0) return false;
      var itSlot = it.slot;
      // ring1/ring2 → ambos slots ring
      if ((slot === 'ring1' || slot === 'ring2') && itSlot === 'ring') return true;
      // amulet↔necklace: dados usam 'necklace', paper-doll usa 'amulet' —
      // aceita ambos independente do pre-mapping do caller (2026-07-01).
      if ((slot === 'amulet' || slot === 'necklace')
        && (itSlot === 'amulet' || itSlot === 'necklace')) return true;
      // feet↔boots: ITEMS_DB usa 'feet', paper-doll usa 'boots' (2026-09-17).
      if ((slot === 'feet' || slot === 'boots')
        && (itSlot === 'feet' || itSlot === 'boots')) return true;
      return itSlot === slot;
    });
  }

  // ============================================================
  //  OVERLAY BUILDER (esqueleto)
  // ============================================================
  function _buildOverlay() {
    var ov = document.createElement('div');
    ov.className = 'vinv-overlay';
    ov.setAttribute('data-vinv-root', '1');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Mochila');
    ov.innerHTML = ''
      + '<div class="vinv-panel" role="document">'
      +   '<div class="vinv-header" data-region="header"></div>'
      +   '<div class="vinv-tabs" data-region="tabs" role="tablist" aria-label="Categorias"></div>'
      +   '<div class="vinv-filter" data-region="filter"></div>'
      +   '<div class="vinv-search-bar" data-region="search" role="search"></div>'
      +   '<div class="vinv-action-bar" data-region="actions" style="display:none"></div>'
      +   '<div class="vinv-grid" data-region="grid" role="list" aria-label="Itens"></div>'
      +   '<div class="vinv-footer" data-region="footer"></div>'
      +   '<div class="vinv-detail-overlay" data-region="detail" role="dialog" aria-modal="true" aria-label="Detalhe do item">'
      +     '<div class="vinv-detail-card" data-region="detail-card"></div>'
      +   '</div>'
      +   '<div class="vinv-confirm-overlay" data-region="confirm" role="dialog" aria-modal="true" aria-label="Confirmar uso">'
      +     '<div class="vinv-confirm-card" data-region="confirm-card"></div>'
      +   '</div>'
      + '</div>';
    // 2026-05-17: mount inside simulator frame container (#frame em exploracao,
    // #app em combate/cidade) ao invés de body. Isso garante que a mochila fica
    // CONFINADA ao frame visual do simulador, não centralizada no viewport do
    // browser (issue: monitor wide, mochila aparecia fora do "celular virtual").
    // Quando rodando como WebApp (sem #frame nem #app), fallback pra body.
    var _vinvHost = document.getElementById('frame')
                 || document.getElementById('app')
                 || document.body;
    _vinvHost.appendChild(ov);
    // Marca o host pra CSS aplicar position:absolute quando overlay é child de #frame/#app
    if (_vinvHost !== document.body) {
      _vinvHost.classList.add('vinv-host');
      ov.classList.add('vinv-overlay--contained');
    }

    // Click no overlay externo → fecha
    ov.addEventListener('click', function (e) {
      if (e.target === ov) window.vInventory.close();
    });
    var confirmEl = ov.querySelector('[data-region="confirm"]');
    if (confirmEl) {
      confirmEl.addEventListener('click', function (e) {
        if (e.target === confirmEl) confirmEl.classList.remove('active');
      });
    }
    // ESC fecha (a11y + keyboard navigation)
    document.addEventListener('keydown', _onKeyDown);

    return ov;
  }

  function _onKeyDown(e) {
    if (!_state.open) return;
    if (e.key === 'Escape' || e.keyCode === 27) {
      var confirmEl = _state.overlay && _state.overlay.querySelector('[data-region="confirm"]');
      if (confirmEl && confirmEl.classList.contains('active')) {
        confirmEl.classList.remove('active');
        e.preventDefault();
        return;
      }
      // Se detail aberto, fecha detail primeiro
      var detail = _state.overlay && _state.overlay.querySelector('[data-region="detail"]');
      if (detail && detail.classList.contains('active')) {
        _hideDetail();
      } else {
        window.vInventory.close();
      }
      e.preventDefault();
    }
  }

  // ============================================================
  //  RENDER (master)
  // ============================================================
  function _render() {
    var cfg = _state.config;
    var root = _state.overlay;
    if (!root) return;

    // Estado "hide-filters" — esconde tabs/filter/search/action quando
    // activeTab !== 'items' (equip ou allies). `equip-mode` mantido
    // pra back compat com CSS customizado de simuladores.
    var panel = root.querySelector('.vinv-panel');
    if (panel) {
      panel.classList.toggle('hide-filters', _state.activeTab !== 'items');
      panel.classList.toggle('equip-mode', _state.activeTab === 'equip');
      panel.classList.toggle('allies-mode', _state.activeTab === 'allies');
    }

    _renderHeader(root.querySelector('[data-region="header"]'), cfg);
    _renderTabs(root.querySelector('[data-region="tabs"]'), cfg);
    _renderFilter(root.querySelector('[data-region="filter"]'), cfg);
    _renderSearchBar(root.querySelector('[data-region="search"]'), cfg);
    _renderActionBar(root.querySelector('[data-region="actions"]'), cfg);

    // Body changes by tab
    var gridEl = root.querySelector('[data-region="grid"]');
    if (_state.activeTab === 'equip') {
      _renderLoadout(gridEl, cfg);
    } else if (_state.activeTab === 'allies') {
      _renderAllies(gridEl, cfg);
    } else {
      // Restaura className padrão (loadout/allies podem ter sobrescrito)
      gridEl.className = 'vinv-grid';
      _renderGrid(gridEl, cfg);
    }

    _renderFooter(root.querySelector('[data-region="footer"]'), cfg);

    // Attach scroll arrow no painel uma vez (idempotente — flag interna).
    // Listener é re-disparado pelo próprio scroll do gridEl.
    var panelEl = root.querySelector('.vinv-panel');
    _vinvAttachScrollArrow(gridEl, panelEl);
  }

  // ============================================================
  //  RENDER — HEADER
  // ============================================================
  function _showInventoryHelpModal() {
    if (typeof window._showHelpForCurrentScreen === 'function') {
      window._showHelpForCurrentScreen('inventory');
      return;
    }
    var existing = document.getElementById('vinv-help-modal');
    if (existing) { existing.remove(); }
    var host = (_state.overlayEl && _state.overlayEl.querySelector('.vinv-panel')) || document.body;
    var modal = document.createElement('div');
    modal.id = 'vinv-help-modal';
    modal.className = 'vinv-confirm-overlay active';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Guia da Mochila');
    modal.innerHTML = ''
      + '<div class="vinv-confirm-card" style="max-width:400px;text-align:left;padding:16px;">'
      +   '<div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(196,149,58,0.35);padding-bottom:10px;margin-bottom:12px;">'
      +     '<div>'
      +       '<div style="font-family:\'Cinzel\',serif;font-size:max(12px, calc(12px * var(--v-font-scale, 1)));color:#c4953a;letter-spacing:1.5px;font-weight:700;">GUIA DA TELA ATUAL</div>'
      +       '<div style="font-family:\'Cinzel\',serif;font-size:16px;color:#f4e5b8;font-weight:700;margin-top:2px;">MOCHILA &amp; EQUIPAMENTOS</div>'
      +     '</div>'
      +     '<button type="button" class="vinv-help-close" style="width:28px;height:28px;border-radius:50%;border:1px solid rgba(196,149,58,0.45);background:rgba(0,0,0,0.4);color:#d4c8b0;font-size:13px;cursor:pointer;">✕</button>'
      +   '</div>'
      +   '<div style="font-size:13.5px;line-height:1.58;color:#d4c8b0;max-height:60vh;overflow-y:auto;display:flex;flex-direction:column;gap:10px;">'
      +     '<div><b style="color:#e8c45a;">◆ Categorias &amp; Filtros:</b> Toque nas abas (Armas, Armaduras, Consumíveis, Tesouros) para filtrar sua mochila. Toque novamente na aba ativa para exibir todos os itens.</div>'
      +     '<div><b style="color:#e8c45a;">◆ Equipar &amp; Usar:</b> Toque em qualquer item da grade para abrir os detalhes, comparar atributos e acionar <b>Equipar</b>, <b>Desequipar</b> ou <b>Usar</b> (poções, pergaminhos e provisões).</div>'
      +     '<div><b style="color:#e8c45a;">◆ Slots de Equipamento:</b> Use o botão <b>Equipamento</b> no rodapé da mochila para visualizar os slots ativos do corpo do personagem.</div>'
      +     '<div><b style="color:#e8c45a;">◆ Capacidade &amp; Carga:</b> Acompanhe o total de slots ocupados no rodapé. Guarde materiais pesados no cofre do Banco na cidade!</div>'
      +   '</div>'
      +   '<div style="margin-top:14px;text-align:right;">'
      +     '<button type="button" class="vinv-help-ok" style="width:100%;padding:10px;border-radius:8px;border:1px solid #c4953a;background:linear-gradient(180deg,rgba(196,149,58,0.28),rgba(90,68,48,0.45));color:#ffe89e;font-family:\'Cinzel\',serif;font-size:13px;font-weight:700;cursor:pointer;">ENTENDI</button>'
      +   '</div>'
      + '</div>';
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal || ev.target.closest('.vinv-help-close') || ev.target.closest('.vinv-help-ok')) {
        modal.remove();
      }
    });
    host.appendChild(modal);
  }
  window._showInventoryHelpModal = _showInventoryHelpModal;

  function _renderHeader(el, cfg) {
    var gold = (cfg.player.gold || 0).toLocaleString('pt-BR');
    el.innerHTML = ''
      + '<div class="vinv-header-title">'
      +   '<span>' + _esc(cfg.title) + '</span>'
      + '</div>'
      + '<div class="vinv-header-right"><div class="vinv-wallet">'
      +   '<span class="vinv-coin">V</span><span>' + gold + '</span></div><button type="button" class="vinv-help-btn" onclick="event.stopPropagation();window._showInventoryHelpModal&&window._showInventoryHelpModal()" title="Guia da Mochila (Ajuda)" aria-label="Guia da Mochila">?</button>'
      + '</div>';
  }

  // ============================================================
  //  RENDER — TABS (4 categorias, nenhuma ativa = mostra tudo)
  // ============================================================
  function _renderTabs(el, cfg) {
    var counts = _countByCategory(cfg.player.items);
    var html = '';
    // Itera em displayOrder (Armas, Armaduras, Consumíveis, Tesouros)
    // — match order do array é diferente (precedência).
    _displayCategories().forEach(function (cat) {
      var n = counts[cat.id] || 0;
      var isActive = (_state.activeCategory === cat.id);
      var active = isActive ? ' active' : '';
      html += '<button class="vinv-tab' + active + '" data-cat="' + cat.id + '"'
        +   ' role="tab" aria-selected="' + isActive + '"'
        +   ' aria-label="' + _esc(cat.label) + ' — ' + n + ' itens">'
        +   '<span class="vinv-tab-label">' + _esc(cat.label) + '</span>'
        +   '<span class="vinv-tcount" aria-hidden="true">' + n + '</span>'
        + '</button>';
    });
    el.innerHTML = html;

    // Eventos
    el.querySelectorAll('.vinv-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.dataset.cat;
        // Toggle: clicar na ativa volta pra "nenhuma" (mostra tudo)
        if (_state.activeCategory === cat) _state.activeCategory = null;
        else _state.activeCategory = cat;
        // Defensivo: sair de equip-mode ao filtrar por categoria
        _state.activeTab = 'items';
        _render();
      });
    });
  }

  // ============================================================
  //  RENDER — FILTER BAR (sort + search trigger + contador)
  // ============================================================
  function _renderFilter(el, cfg) {
    var filtered = _filterItems(cfg.player.items);
    var totalQty = filtered.reduce(function (s, it) { return s + (it.qty || 1); }, 0);
    var contextLabel = _state.activeCategory
      ? _categoryLabel(_state.activeCategory) + ' · ' + filtered.length + ' itens'
      : totalQty + ' itens';

    var sortLabel = {
      default: 'Recentes',
      name: 'A-Z',
      rarity: 'Raridade',
      value: 'Valor',
    }[_state.sort] || 'Recentes';

    el.innerHTML = ''
      + '<div class="vinv-filter-left">'
      +   (cfg.showSort
        ? '<button class="vinv-sort" data-action="sort">'
          + _uiIcon('sort', 12) + '<span>' + sortLabel + '</span>'
          + '</button>'
          + '<span style="color:var(--vinv-text-muted)">·</span>'
        : '')
      +   '<span>' + _esc(contextLabel) + '</span>'
      + '</div>'
      + (cfg.showSearch
        ? '<button class="vinv-search-toggle" data-action="search">'
          + _uiIcon('search', 12) + '<span>' + (_state.searchOpen ? 'Fechar' : 'Buscar') + '</span>'
          + '</button>'
        : '');

    var sortBtn = el.querySelector('[data-action="sort"]');
    if (sortBtn) sortBtn.addEventListener('click', function () {
      var cycle = ['default', 'name', 'rarity', 'value'];
      var idx = cycle.indexOf(_state.sort);
      _state.sort = cycle[(idx + 1) % cycle.length];
      _render();
    });

    var searchBtn = el.querySelector('[data-action="search"]');
    if (searchBtn) searchBtn.addEventListener('click', function () {
      _state.searchOpen = !_state.searchOpen;
      _render();
      if (_state.searchOpen) {
        var input = _state.overlay.querySelector('.vinv-search-input input');
        if (input) input.focus();
      }
    });
  }

  // ============================================================
  //  RENDER — SEARCH BAR
  // ============================================================
  function _renderSearchBar(el, cfg) {
    if (!cfg.showSearch || !_state.searchOpen) {
      el.classList.remove('active');
      el.innerHTML = '';
      return;
    }
    el.classList.add('active');
    el.innerHTML = ''
      + '<div class="vinv-search-input">'
      +   _uiIcon('search', 13)
      +   '<input type="text" placeholder="Buscar item, raridade, tag..." value="' + _esc(_state.search) + '"/>'
      + '</div>';
    var input = el.querySelector('input');
    input.addEventListener('input', function (e) {
      _state.search = e.target.value;
      _renderGrid(_state.overlay.querySelector('[data-region="grid"]'), cfg);
      _renderFilter(_state.overlay.querySelector('[data-region="filter"]'), cfg);
    });
  }

  // ============================================================
  //  RENDER — ACTION BAR (bulk actions opcional)
  // ============================================================
  function _renderActionBar(el, cfg) {
    var actions = [];
    var bulk = cfg.showBulkActions || {};

    if (bulk.junk && typeof cfg.onSellJunk === 'function') {
      var junkInfo = (typeof cfg.computeJunk === 'function') ? cfg.computeJunk() : null;
      if (junkInfo && junkInfo.count > 0) {
        actions.push({
          label: 'Vender Lixo (' + junkInfo.count + ') · ' + junkInfo.gold + ' V',
          handler: cfg.onSellJunk,
        });
      }
    }
    if (bulk.fusion && typeof cfg.onFuseGems === 'function') {
      var fusionInfo = (typeof cfg.computeFusions === 'function') ? cfg.computeFusions() : null;
      if (fusionInfo && fusionInfo.length > 0) {
        actions.push({
          label: 'Fundir Gemas (' + fusionInfo.length + ')',
          handler: cfg.onFuseGems,
        });
      }
    }

    if (actions.length === 0) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'flex';
    el.innerHTML = actions.map(function (a, i) {
      return '<button class="vinv-action-btn" data-idx="' + i + '">' + _esc(a.label) + '</button>';
    }).join('');
    el.querySelectorAll('.vinv-action-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var a = actions[parseInt(btn.dataset.idx, 10)];
        if (a && typeof a.handler === 'function') {
          try { a.handler(); } catch (e) { console.error('[vInventory] bulk action:', e); }
        }
      });
    });
  }

  // ============================================================
  //  RENDER — GRID (item cells)
  // ============================================================
  function _renderGrid(el, cfg) {
    var items = _filterItems(cfg.player.items);
    items = _sortItems(items);

    if (items.length === 0) {
      el.innerHTML = '<div class="vinv-empty">— Nenhum item' + (_state.search ? ' encontrado' : ' nesta categoria') + ' —</div>';
      return;
    }

    var html = '';
    items.forEach(function (it) {
      var rarity = it.rarity || 'common';
      var equipped = !!it.equipped;
      var fav = !!it.favorite;
      var iconId = _resolveItemIcon(it);
      var qtyBadge = (it.qty && it.qty > 1)
        ? '<span class="vinv-badge stack">×' + it.qty + '</span>'
        : '';
      var equipBadge = equipped
        ? '<span class="vinv-badge equip">' + _uiIcon('check', 11) + '</span>'
        : '';
      var questBadge = (rarity === 'quest')
        ? '<span class="vinv-badge quest">' + _uiIcon('locked', 9) + '</span>'
        : '';
      var favBadge = fav ? '<span class="vinv-badge fav">★</span>' : '';

      var minDesc = _buildMinDesc(it);
      var priceHtml = _buildPriceLine(it);

      var ariaLabel = it.name + (it.qty > 1 ? ' (×' + it.qty + ')' : '')
        + (equipped ? ' — equipado' : '')
        + (rarity !== 'common' ? ' — ' + rarity : '');
      html += '<div class="vinv-cell r-' + rarity + (equipped ? ' equipped' : '') + '"'
        +   ' data-iid="' + _esc(it.id || it.name) + '"'
        +   ' role="listitem" tabindex="0"'
        +   ' aria-label="' + _esc(ariaLabel) + '">'
        +   qtyBadge
        +   (equipBadge || questBadge)
        +   favBadge
        +   '<div class="vinv-icon" aria-hidden="true">' + _iconSrc(iconId, it.name) + '</div>'
        +   '<div class="vinv-name" title="' + _esc(it.name) + '">' + _esc(it.name) + '</div>'
        +   (minDesc ? '<div class="vinv-desc-min">' + minDesc + '</div>' : '')
        +   priceHtml
        + '</div>';
    });
    el.innerHTML = html;

    el.querySelectorAll('.vinv-cell').forEach(function (cell) {
      cell.addEventListener('click', function () {
        var iid = cell.dataset.iid;
        var it = _findItem(iid, cfg.player.items);
        if (it) _showDetail(it);
        if (typeof cfg.onItemClick === 'function') {
          try { cfg.onItemClick(it); } catch (e) { console.error('[vInventory] onItemClick:', e); }
        }
      });
    });
  }

  function _formatDmgType(dt) {
    if (!dt) return '';
    var map = {
      slashing: 'cortante', piercing: 'perfurante', bludgeoning: 'concussão',
      fire: 'fogo', cold: 'frio', lightning: 'elétrico', acid: 'ácido',
      poison: 'veneno', necrotic: 'necrótico', radiant: 'radiante',
      force: 'energia', psychic: 'psíquico', thunder: 'trovão',
    };
    return map[String(dt).toLowerCase()] || dt;
  }

  function _buildMinDesc(it) {
    if (it.meta) return '<span class="vinv-stat-text">' + _esc(it.meta) + '</span>';

    // 1. Armas: dado de dano + tipo de dano (D&D 5e) + bônus
    if (it.dmg_die) {
      var wStr = '<span class="vinv-die">' + _esc(it.dmg_die) + '</span>';
      if (it.bonus) wStr += ' <span class="vinv-bonus">+' + it.bonus + '</span>';
      var dt = it.dmg_type || it.dt;
      if (dt) wStr += ' <span class="vinv-dt">' + _esc(_formatDmgType(dt)) + '</span>';
      return wStr;
    }

    // 2. Armaduras / Escudos / Defesa: CA (D&D 5e)
    if (it.ac_bonus != null && it.ac_bonus !== '') {
      var acVal = parseInt(it.ac_bonus, 10);
      if (acVal > 0) return '<span class="vinv-ac">+' + acVal + ' CA</span>';
    }

    // 3. Poções e Consumíveis com cura
    if (it.heal) {
      return '<span class="vinv-heal">' + _esc(it.heal) + ' PV</span>';
    }

    // 4. Vestimentas ou equipamentos com slot
    if (it.slot && it.slot !== 'main_hand' && it.slot !== 'off_hand') {
      if (it.bonus) return '<span class="vinv-bonus">+' + it.bonus + '</span>';
      var sl = _slotLabel(it.slot);
      if (sl) return '<span class="vinv-stat-text">' + _esc(sl) + '</span>';
    }

    // 5. Categorias D&D 5e baseadas em tags
    var tags = it.tags || [];
    if (tags.indexOf('spellbook') !== -1) {
      return '<span class="vinv-stat-text">Grimório</span>';
    }
    if (tags.indexOf('holy_symbol') !== -1) {
      return '<span class="vinv-stat-text">Símbolo Sagrado</span>';
    }
    if (tags.indexOf('arcane_focus') !== -1 || tags.indexOf('druidic_focus') !== -1 || tags.indexOf('spell_focus') !== -1 || tags.indexOf('focus') !== -1) {
      return '<span class="vinv-stat-text">Foco Mágico</span>';
    }
    if (tags.indexOf('book') !== -1) {
      return '<span class="vinv-stat-text">Livro</span>';
    }
    if (tags.indexOf('ammo') !== -1) {
      return '<span class="vinv-stat-text">Munição</span>';
    }
    if (tags.indexOf('musical_instrument') !== -1 || tags.indexOf('instrument') !== -1) {
      return '<span class="vinv-stat-text">Instrumento</span>';
    }
    if (tags.indexOf('thieves_tools') !== -1) {
      return '<span class="vinv-stat-text">Ferramentas de Ladrão</span>';
    }
    if (tags.indexOf('food') !== -1 || tags.indexOf('ration') !== -1) {
      return '<span class="vinv-stat-text">Alimento</span>';
    }
    if (tags.indexOf('potion') !== -1) {
      return '<span class="vinv-stat-text">Poção</span>';
    }
    if (tags.indexOf('scroll') !== -1) {
      return '<span class="vinv-stat-text">Pergaminho</span>';
    }
    if (tags.indexOf('gem') !== -1) {
      return '<span class="vinv-stat-text">Gema</span>';
    }
    if (tags.indexOf('rune') !== -1) {
      return '<span class="vinv-stat-text">Runa</span>';
    }
    if (tags.indexOf('tool') !== -1) {
      return '<span class="vinv-stat-text">Ferramenta</span>';
    }
    if (tags.indexOf('material') !== -1) {
      return '<span class="vinv-stat-text">Material</span>';
    }
    if (tags.indexOf('alchemy') !== -1) {
      return '<span class="vinv-stat-text">Alquimia</span>';
    }
    if (tags.indexOf('valuable') !== -1) {
      return '<span class="vinv-stat-text">Tesouro</span>';
    }
    if (tags.indexOf('accessory') !== -1) {
      return '<span class="vinv-stat-text">Acessório</span>';
    }
    if (tags.indexOf('key') !== -1) {
      return '<span class="vinv-stat-text">Chave</span>';
    }
    if (tags.indexOf('map') !== -1 || tags.indexOf('regional_map') !== -1 || tags.indexOf('starter_map') !== -1) {
      return '<span class="vinv-stat-text">Mapa</span>';
    }
    if (it.rarity === 'quest' || tags.indexOf('quest') !== -1) {
      return '<span class="vinv-stat-text" style="color:var(--vinv-r-quest)">Missão</span>';
    }
    if (tags.length > 0) {
      var primaryTag = _tagLabel(tags[0]);
      if (primaryTag) return '<span class="vinv-stat-text">' + _esc(primaryTag) + '</span>';
    }

    return '<span class="vinv-stat-text">Item</span>';
  }

  function _buildPriceLine(it) {
    if (it.value != null && it.value > 0) {
      return '<div class="vinv-price-line"><span class="vinv-coin mini">V</span><span>' + it.value + '</span></div>';
    }
    if (it.rarity === 'quest') {
      return '<div class="vinv-price-line quest"><span style="color:var(--vinv-r-quest)">Missão</span></div>';
    }
    return '<div class="vinv-price-line"><span class="vinv-coin mini">V</span><span>0</span></div>';
  }

  function _buildMeta(it) {
    var parts = [];
    if (it.meta) return _esc(it.meta);
    if (it.dmg_die) {
      var dStr = '<span class="vinv-die">' + _esc(it.dmg_die) + '</span>';
      var dt = it.dmg_type || it.dt;
      if (dt) dStr += ' ' + _esc(_formatDmgType(dt));
      parts.push(dStr);
    }
    if (it.ac_bonus) parts.push('<span class="vinv-ac">+' + it.ac_bonus + ' CA</span>');
    if (it.heal) parts.push('<span class="vinv-heal">' + _esc(it.heal) + ' PV</span>');
    if (it.bonus) parts.push('+' + it.bonus + ' ATQ');
    if (it.value) parts.push('<span class="vinv-coin mini">V</span>' + it.value);
    if (it.rarity === 'quest' && !parts.length) parts.push('<span style="color:var(--vinv-r-quest)">Missão</span>');
    return parts.join(' ');
  }

  // ============================================================
  //  RENDER — LOADOUT (tab 'equip' opcional)
  //  Slots filled são CLICÁVEIS — abre detail com swap options.
  // ============================================================
  function _renderLoadout(el, cfg) {
    el.className = 'vinv-loadout';
    var loadout = cfg.player.loadout || {};
    /* 2026-06-12 (user): botão AUTO-EQUIPAR no topo da aba Equipados. O caller
       (cidade) implementa a inteligência D&D (proficiências por classe,
       Unarmored Defense, finesse, foco de conjurador) em cfg.onAutoEquip e faz
       o refresh com o player atualizado. Só aparece quando o callback existe. */
    /* 2026-06-12 / 2026-09-17: paper-doll medieval com TODOS os slots vestíveis do
       ITEMS_DB, centralizado como uma silhueta.
       Ao lado do slot Cabeça (topo-direita), opção AUTO-EQUIPAR inteligente (D&D 5e).
       Grid 3-col (.vinv-loadout-avatar):
         [   ] Cabeça [⚡Auto]
         Ombros Amuleto Capa
         MãoDir Peito  MãoEsq
         Mãos   Cinto  Pernas
         AnelI  Botas  AnelII */
    var slotDef = [
      { spacer: true }, { key: 'head', label: 'Cabeça' }, { autoEquip: true },
      { key: 'shoulders', label: 'Ombros' },
      { key: 'amulet',    label: 'Amuleto' },
      { key: 'cloak',     label: 'Capa' },
      { key: 'main_hand', label: 'Mão Dir.' },
      { key: 'chest',     label: 'Peito' },
      { key: 'off_hand',  label: 'Mão Esq.' },
      { key: 'hands',     label: 'Mãos' },
      { key: 'belt',      label: 'Cinto' },
      { key: 'legs',      label: 'Pernas' },
      { key: 'ring1',     label: 'Anel I' },
      { key: 'feet',      label: 'Botas' },
      { key: 'ring2',     label: 'Anel II' },
    ];
    var html = '<div class="vinv-loadout-avatar">';
    slotDef.forEach(function (s) {
      if (s.autoEquip) {
        if (typeof cfg.onAutoEquip === 'function') {
          html += '<button type="button" class="vinv-slot-autoequip" data-action="auto-equip" '
            + 'title="Auto-Equipar: escolhe as melhores opções de acordo com raça e classe, evitando penalidades">'
            +   '<span class="vinv-autoequip-icon">◆</span>'
            +   '<span class="vinv-autoequip-label">Auto</span>'
            + '</button>';
        } else {
          html += '<div class="vinv-slot-spacer" aria-hidden="true"></div>';
        }
        return;
      }
      // célula invisível (mantém Cabeça/Botas centradas na coluna do meio)
      if (s.spacer) { html += '<div class="vinv-slot-spacer" aria-hidden="true"></div>'; return; }
      var it = loadout[s.key];
      if (it) {
        var iconId = _resolveItemIcon(it);
        var rarity = it.rarity || 'common';
        html += '<div class="vinv-slot filled r-' + rarity + '" data-slot="' + s.key + '">'
          +   '<div class="vinv-slot-icon">' + _iconSrc(iconId, (it && it.name) || iconId) + '</div>'
          +   '<div class="vinv-slot-label">' + _esc(s.label) + '</div>'
          + '</div>';
      } else {
        html += '<div class="vinv-slot empty" data-slot="' + s.key + '">'
          +   '<div class="vinv-slot-empty-glyph">+</div>'
          +   '<div class="vinv-slot-label">' + _esc(s.label) + '</div>'
          + '</div>';
      }
    });
    html += '</div>';

    // Stats consolidados
    var stats = cfg.player.stats || {};
    if (stats.ca || stats.dano || stats.atq || stats.pv || stats.pm || stats.peso || stats.atq_mag || stats.cd_mag) {
      html += '<div class="vinv-loadout-stats">'
        +   '<div class="vinv-loadout-stats-title">Atributos do Equipamento</div>'
        +   '<div class="vinv-loadout-stats-grid">';
      if (stats.ca) html += _statRow('CA', stats.ca);
      if (stats.pv) html += _statRow('PV', stats.pv);
      if (stats.pm) html += _statRow('PM', stats.pm);
      if (stats.atq) html += _statRow('ATQ', stats.atq);
      if (stats.dano) html += _statRow('DANO', stats.dano);
      if (stats.peso) html += _statRow('PESO', stats.peso);
      if (stats.atq_mag) html += _statRow('ATQ MÁG', stats.atq_mag);
      if (stats.cd_mag) html += _statRow('CD MAG', stats.cd_mag);
      html += '</div></div>';
    }

    el.innerHTML = html;

    // Slots clicáveis — abre detail do item com swap context
    el.querySelectorAll('.vinv-slot.filled').forEach(function (slotEl) {
      slotEl.addEventListener('click', function () {
        var key = slotEl.dataset.slot;
        var it = loadout[key];
        if (it) _showDetail(it, { fromLoadout: true, slotKey: key });
      });
    });
    el.querySelectorAll('.vinv-slot.empty').forEach(function (slotEl) {
      slotEl.addEventListener('click', function () {
        var key = slotEl.dataset.slot;
        _showEmptySlotPicker(key, cfg);
      });
    });
    var autoBtn = el.querySelector('[data-action="auto-equip"]');
    if (autoBtn) {
      autoBtn.addEventListener('click', function () {
        try { cfg.onAutoEquip(); }
        catch (e) { console.error('[vInventory] onAutoEquip:', e); }
      });
    }
  }

  /** Abre seletor pra slot vazio (lista de items compatíveis) */
  function _showEmptySlotPicker(slotKey, cfg) {
    var alternatives = _findSlotAlternatives(slotKey, cfg.player.items);
    /* 2026-06-12 (user): o popup SEMPRE abre ao tocar num slot vazio — lista os
       equipamentos possíveis pro slot; sem compatíveis, estado vazio honesto.
       Antes o `return` silencioso fazia o toque parecer quebrado. */
    // Reusa detail card pra render a lista
    var card = _state.overlay.querySelector('[data-region="detail-card"]');
    var ov = _state.overlay.querySelector('[data-region="detail"]');
    if (!card || !ov) return;

    var cost = cfg.inCombat ? _slotCombatCost(slotKey) : null;
    var listHtml = (alternatives.length === 0)
      ? '<div class="vinv-empty" style="padding:18px 10px;text-align:center;">'
        + 'Nenhum item compatível com este slot na mochila.</div>'
      : _renderSwapList(null, slotKey, alternatives, cost, cfg);
    card.innerHTML = ''
      + '<div class="vinv-detail-close" data-action="close-detail">' + _uiIcon('close', 13) + '</div>'
      + '<div class="vinv-detail-header">'
      +   '<div class="vinv-detail-portrait" style="background:transparent">'
      +     '<div style="font-size:48px;color:var(--vinv-gold);opacity:0.7">+</div>'
      +   '</div>'
      +   '<div class="vinv-detail-name">Slot Vazio: ' + _esc(_slotLabel(slotKey)) + '</div>'
      +   '<div class="vinv-detail-rarity common">SEM ITEM EQUIPADO</div>'
      + '</div>'
      + listHtml;

    ov.classList.add('active');
    card.querySelector('[data-action="close-detail"]').addEventListener('click', _hideDetail);
    if (alternatives.length > 0) _wireSwapList(card, null, slotKey, cfg);
  }

  function _statRow(label, val) {
    return '<div class="vinv-lstat"><span class="vinv-l">' + _esc(label) + '</span>'
      + '<span class="vinv-v">' + _esc(String(val)) + '</span></div>';
  }

  // ============================================================
  //  RENDER — ALLIES (delegate ao simulador via callbacks)
  //  cfg.renderAlliesTab() retorna HTML; onAlliesRendered(el) wire events.
  // ============================================================
  function _renderAllies(el, cfg) {
    el.className = 'vinv-grid';
    if (typeof cfg.renderAlliesTab === 'function') {
      el.innerHTML = cfg.renderAlliesTab();
      if (typeof cfg.onAlliesRendered === 'function') {
        try { cfg.onAlliesRendered(el); }
        catch (e) { console.error('[vInventory] onAlliesRendered:', e); }
      }
    } else {
      el.innerHTML = '<div class="vinv-empty">Aliados em breve...</div>';
    }
  }

  // ============================================================
  //  RENDER — FOOTER (encumbrance + nav)
  // ============================================================
  function _renderFooter(el, cfg) {
    var enc = cfg.encumbrance;
    var encHtml = '';
    if (enc) {
      // Aceita number ou string PT-BR ("8,2") — converte pra calcular pct
      var currentNum = (typeof enc.current === 'number')
        ? enc.current
        : parseFloat(String(enc.current).replace(',', '.'));
      var maxNum = (typeof enc.max === 'number')
        ? enc.max
        : parseFloat(String(enc.max).replace(',', '.'));
      var pct = 0;
      if (isFinite(currentNum) && isFinite(maxNum) && maxNum > 0) {
        pct = Math.max(0, Math.min(100, Math.round((currentNum / maxNum) * 100)));
      }
      var fillCls = pct >= 100 ? ' over' : (pct >= 75 ? ' warn' : '');
      // Display preserva formato original (string ou number)
      var displayCurrent = (typeof enc.current === 'number')
        ? enc.current.toLocaleString('pt-BR')
        : enc.current;
      encHtml = '<div class="vinv-encumbrance">'
        +   '<div class="vinv-enc-row">'
        +     '<span>Carga</span>'
        +     '<span class="vinv-val">' + _esc(String(displayCurrent)) + ' / ' + _esc(String(enc.max)) + ' ' + _esc(enc.unit || 'lb') + '</span>'
        +   '</div>'
        +   '<div class="vinv-enc-bar"><div class="vinv-enc-fill' + fillCls + '" style="width:' + pct + '%"></div></div>'
        + '</div>';
    }

    var secAct = cfg.secondaryAction || {};
    var primAct = cfg.primaryAction || {};

    // Toggle cíclico do botão primário do footer.
    // Tabs habilitadas: items → equip → allies → items (loop).
    // Label muda conforme estado atual.
    var tabs = cfg.tabs || ['items'];
    var hasEquip = tabs.indexOf('equip') !== -1;
    var hasAllies = tabs.indexOf('allies') !== -1;
    if (hasAllies) {
      if (cfg.hasAllies === false) {
        hasAllies = false;
      } else if (Array.isArray(cfg.allies) && cfg.allies.length === 0) {
        hasAllies = false;
      } else if (cfg.player && Array.isArray(cfg.player.allies) && cfg.player.allies.length === 0 && (!cfg.player.party || cfg.player.party.length <= 1)) {
        hasAllies = false;
      }
    }
    var cur = _state.activeTab;
    var primLabel, primDefault;
    var showPrimary = true;
    if (cur === 'items') {
      if (hasEquip) {
        primLabel = primAct.label || 'Equipados';
        primDefault = function () { _state.activeTab = 'equip'; _render(); };
      } else if (hasAllies) {
        primLabel = primAct.label || 'Aliados';
        primDefault = function () { _state.activeTab = 'allies'; _render(); };
      } else {
        showPrimary = false;
      }
    } else if (cur === 'equip') {
      if (hasAllies) {
        primLabel = 'Aliados';
        primDefault = function () { _state.activeTab = 'allies'; _render(); };
      } else {
        // Sem aliados: não exibe botão "Aliados" nem segundo botão redundante de voltar.
        showPrimary = false;
      }
    } else if (cur === 'allies') {
      showPrimary = false;
    } else {
      showPrimary = false;
    }

    el.innerHTML = encHtml
      + '<div class="vinv-nav">'
      +   '<button class="vinv-btn" data-action="secondary">'
      +     (secAct.icon ? _uiIcon(secAct.icon, 13) : '')
      +     _esc(secAct.label || 'Voltar')
      +   '</button>'
      +   (showPrimary
            ? '<button class="vinv-btn primary" data-action="primary">'
              + _esc(primLabel)
              + '</button>'
            : '')
      + '</div>';

    el.querySelector('[data-action="secondary"]').addEventListener('click', function () {
      // 2026-06-12 (user): nas abas Equipados/Aliados, "Voltar" volta pra MOCHILA
      // (items) — antes fechava o inventário inteiro. Só fecha quando já está na
      // lista de itens.
      if (_state.activeTab !== 'items') { _state.activeTab = 'items'; _render(); return; }
      if (typeof secAct.onClick === 'function') secAct.onClick();
      else window.vInventory.close();
    });
    var primBtn = el.querySelector('[data-action="primary"]');
    if (primBtn) {
      primBtn.addEventListener('click', function () {
        // Custom onClick sobrescreve toggle padrão
        if (typeof primAct.onClick === 'function') primAct.onClick();
        else if (primDefault) primDefault();
      });
    }
  }

  // ============================================================
  //  D&D 5e — AVALIAÇÃO DE EQUIPAMENTOS, CA E PENALIDADES
  //  Calcula a CA projetada e valida restrições PHB (Defesa sem
  //  Armadura, proficiências, penalidades de conjuração).
  // ============================================================
  function _evaluateItemDnd(item, slotKey, cfg, currentItem) {
    if (!item) return null;
    var p = (cfg && cfg.player) || {};
    var rawCls = p.hero_class || p.cls || p.char_class || p.class_name || '';
    var cls = String(rawCls).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    var rawRace = p.race || '';
    var race = String(rawRace).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    var rawSub = p.subrace || '';
    var subrace = String(rawSub).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    var isMountainDwarf = (race === 'anao' || race === 'dwarf') && (subrace.indexOf('montanha') >= 0 || subrace.indexOf('mountain') >= 0);

    var stats = p.abilities || p.stats || {};
    function _getMod(val) {
      if (val == null) return 0;
      var num = parseInt(val, 10);
      if (isNaN(num)) return 0;
      if (num >= 6) return Math.floor((num - 10) / 2);
      return num;
    }
    var dexMod = _getMod(stats.dex != null ? stats.dex : (stats.dexterity != null ? stats.dexterity : 10));
    var wisMod = _getMod(stats.wis != null ? stats.wis : (stats.wisdom != null ? stats.wisdom : 10));
    var conMod = _getMod(stats.con != null ? stats.con : (stats.constitution != null ? stats.constitution : 10));
    var strScore = parseInt(stats.str != null ? stats.str : (stats.strength != null ? stats.strength : 10), 10);

    var profSet = Array.isArray(p.prof) ? p.prof : (Array.isArray(p.proficiencies) ? p.proficiencies : []);
    var hasHeavy = !!(p.heavy_armor_proficient || (p.metadata && p.metadata.heavy_armor_proficient) || profSet.indexOf('heavy_armor') !== -1 || cls === 'guerreiro' || cls === 'paladino' || cls === 'fighter' || cls === 'paladin');
    var hasMedium = hasHeavy || isMountainDwarf || profSet.indexOf('medium_armor') !== -1 || (cls === 'clerigo' || cls === 'druida' || cls === 'patrulheiro' || cls === 'barbaro' || cls === 'cleric' || cls === 'druid' || cls === 'ranger' || cls === 'barbarian');
    var hasLight = hasMedium || profSet.indexOf('light_armor') !== -1 || (cls === 'bardo' || cls === 'ladino' || cls === 'bruxo' || cls === 'bard' || cls === 'rogue' || cls === 'warlock');

    var itTags = (item && item.tags) ? item.tags.slice() : [];
    var iName = String((item && item.name) || '').toLowerCase();
    // Fallback defensivo de identificação canônica de armaduras
    if (iName.indexOf('peitoral de couro') >= 0 || iName.indexOf('armadura de couro') >= 0 || iName.indexOf('acolchoada') >= 0) {
      if (itTags.indexOf('light_armor') === -1) itTags.push('light_armor');
      if (itTags.indexOf('armor') === -1) itTags.push('armor');
      if (itTags.indexOf('leather') === -1) itTags.push('leather');
    } else if (iName.indexOf('cota de malha') >= 0 || iName.indexOf('armadura de placas') >= 0 || iName.indexOf('cota de talas') >= 0) {
      if (itTags.indexOf('heavy_armor') === -1) itTags.push('heavy_armor');
      if (itTags.indexOf('armor') === -1) itTags.push('armor');
      if (itTags.indexOf('metal') === -1) itTags.push('metal');
    } else if (iName.indexOf('peitoral') >= 0 || iName.indexOf('camisão') >= 0 || iName.indexOf('camisao') >= 0 || iName.indexOf('cota de escamas') >= 0 || iName.indexOf('brunea') >= 0) {
      if (itTags.indexOf('medium_armor') === -1) itTags.push('medium_armor');
      if (itTags.indexOf('armor') === -1) itTags.push('armor');
      if (itTags.indexOf('metal') === -1) itTags.push('metal');
    } else if (iName.indexOf('roupas comuns') >= 0 || iName.indexOf('veste') >= 0 || iName.indexOf('vestimenta') >= 0 || iName.indexOf('túnica') >= 0 || iName.indexOf('tunica') >= 0) {
      if (itTags.indexOf('clothing') === -1) itTags.push('clothing');
    }
    // Remove tag 'weapon' espúria se estiver no peito
    var wIdx = itTags.indexOf('weapon');
    if (wIdx !== -1 && (slotKey === 'chest' || (item && item.slot === 'chest'))) {
      itTags.splice(wIdx, 1);
    }

    var isHeavyArmor = itTags.indexOf('heavy_armor') !== -1;
    var isMediumArmor = itTags.indexOf('medium_armor') !== -1;
    var isLightArmor = itTags.indexOf('light_armor') !== -1;
    var isShield = (slotKey === 'off_hand' || itTags.indexOf('shield') !== -1);
    var isArmor = isHeavyArmor || isMediumArmor || isLightArmor || itTags.indexOf('armor') !== -1;
    var isClothing = (!isArmor && (slotKey === 'chest' || itTags.indexOf('clothing') !== -1));
    var isMetal = itTags.indexOf('metal') !== -1;

    var loadout = p.loadout || {};
    var currentChest = (slotKey === 'chest') ? (currentItem || loadout.chest) : loadout.chest;
    var currentOff = (slotKey === 'off_hand') ? (currentItem || loadout.off_hand) : loadout.off_hand;

    function _simAc(chestIt, offIt) {
      var cTags = (chestIt && chestIt.tags) || [];
      var cH = cTags.indexOf('heavy_armor') !== -1;
      var cM = cTags.indexOf('medium_armor') !== -1;
      var cL = cTags.indexOf('light_armor') !== -1;
      var cArm = cH || cM || cL;
      var cBonus = (chestIt && chestIt.ac_bonus != null) ? parseInt(chestIt.ac_bonus, 10) : 0;
      if (isNaN(cBonus)) cBonus = 0;

      var oBonus = (offIt && offIt.ac_bonus != null) ? parseInt(offIt.ac_bonus, 10) : 0;
      if (isNaN(oBonus)) oBonus = 0;

      var base = 10;
      var formula = '';
      if (cArm) {
        if (cH) {
          base = 10 + cBonus;
          formula = (10 + cBonus) + ' (Pesada)';
        } else if (cM) {
          var cDex = Math.min(dexMod, 2);
          base = 10 + cBonus + cDex;
          formula = (10 + cBonus) + ' + DES (máx +2)';
        } else {
          base = 10 + cBonus + dexMod;
          formula = (10 + cBonus) + ' + DES (' + (dexMod >= 0 ? '+' : '') + dexMod + ')';
        }
      } else {
        if ((cls === 'monge' || cls === 'monk') && (!offIt || oBonus === 0)) {
          base = 10 + dexMod + wisMod;
          formula = '10 + DES (' + (dexMod >= 0 ? '+' : '') + dexMod + ') + SAB (' + (wisMod >= 0 ? '+' : '') + wisMod + ')';
        } else if (cls === 'barbaro' || cls === 'barbarian') {
          base = 10 + dexMod + conMod;
          formula = '10 + DES (' + (dexMod >= 0 ? '+' : '') + dexMod + ') + CON (' + (conMod >= 0 ? '+' : '') + conMod + ')';
        } else {
          base = 10 + dexMod;
          formula = '10 + DES (' + (dexMod >= 0 ? '+' : '') + dexMod + ')';
        }
      }
      base += oBonus;
      return { ac: base, formula: formula, wearingArmor: cArm };
    }

    var currentSim = _simAc(currentChest, currentOff);
    var newChest = (slotKey === 'chest') ? item : currentChest;
    var newOff = (slotKey === 'off_hand') ? item : currentOff;
    var newSim = _simAc(newChest, newOff);

    var currentRealAc = null;
    if (p.stats && typeof p.stats.ca === 'number') currentRealAc = p.stats.ca;
    else if (p.stats && typeof p.stats.ca === 'string' && parseInt(p.stats.ca, 10) > 0) currentRealAc = parseInt(p.stats.ca, 10);
    else if (typeof p.ac === 'number') currentRealAc = p.ac;

    var ACCESSORY_AC_CAP = 3;
    var accSlots = ['head', 'shoulders', 'cloak', 'hands', 'belt', 'legs', 'feet', 'necklace', 'ring_1', 'ring_2'];
    function _accAcBeforeAfter(slotK, curIt, nextIt) {
      var sumBefore = 0, sumAfter = 0;
      accSlots.forEach(function (sk) {
        var baseIt = (sk === slotK) ? curIt : loadout[sk];
        var nextSkIt = (sk === slotK) ? nextIt : loadout[sk];
        sumBefore += (baseIt && baseIt.ac_bonus) ? (parseInt(baseIt.ac_bonus, 10) || 0) : 0;
        sumAfter += (nextSkIt && nextSkIt.ac_bonus) ? (parseInt(nextSkIt.ac_bonus, 10) || 0) : 0;
      });
      return Math.min(ACCESSORY_AC_CAP, sumAfter) - Math.min(ACCESSORY_AC_CAP, sumBefore);
    }
    var deltaAc = (slotKey === 'chest' || slotKey === 'off_hand')
      ? (newSim.ac - currentSim.ac)
      : _accAcBeforeAfter(slotKey, currentItem, item);
    var finalCurrentAc = currentRealAc != null ? currentRealAc : currentSim.ac;
    var finalProjectedAc = finalCurrentAc + deltaAc;

    var warnings = [];
    if (cls === 'monge' || cls === 'monk') {
      if (isArmor) {
        warnings.push({
          title: 'Quebra Defesa sem Armadura',
          text: 'Quebra a Defesa sem Armadura de Monge (perde o bônus de Sabedoria na CA).',
          techText: 'PERDA DE DEFESA SEM ARMADURA: CA não somará o modificador de Sabedoria.',
          shortText: '◇ Quebra Defesa sem Armadura',
          type: 'warn'
        });
        warnings.push({
          title: 'Desativa Artes Marciais',
          text: 'Desativa Artes Marciais e Movimento sem Armadura de Monge.',
          techText: 'DESATIVA ARTES MARCIAIS: Golpes desarmados e agilidade mística desativados.',
          shortText: '◇ Desativa Artes Marciais',
          type: 'warn'
        });
      } else if (isShield) {
        warnings.push({
          title: 'Desativa Artes Marciais',
          text: 'Escudos desativam a Defesa sem Armadura e Artes Marciais de Monge.',
          techText: 'DESATIVA ARTES MARCIAIS: Empunhar escudo desativa benefícios de Monge.',
          shortText: '◇ Desativa Habilidades de Monge',
          type: 'warn'
        });
      }
    } else if (cls === 'barbaro' || cls === 'barbarian') {
      if (isArmor && deltaAc < 0) {
        warnings.push({
          title: 'Quebra Defesa sem Armadura',
          text: 'Quebra a Defesa sem Armadura de Bárbaro, reduzindo sua CA em ' + Math.abs(deltaAc) + ' pontos.',
          techText: 'PERDA DE DEFESA SEM ARMADURA: Perda líquida de ' + Math.abs(deltaAc) + ' CA ao vestir armadura.',
          shortText: '◇ Quebra Defesa sem Armadura (-' + Math.abs(deltaAc) + ' CA)',
          type: 'warn'
        });
      }
      if (isHeavyArmor) {
        warnings.push({
          title: 'Desativa Fúria de Bárbaro',
          text: 'Armaduras pesadas desativam os benefícios da Fúria de Bárbaro.',
          techText: 'DESATIVA FÚRIA: Bônus de dano de fúria e resistências a dano desativados.',
          shortText: '◇ Desativa Bônus de Fúria',
          type: 'warn'
        });
      }
    } else {
      var lacksProf = false;
      if (isHeavyArmor && !hasHeavy) lacksProf = true;
      else if (isMediumArmor && !hasMedium) lacksProf = true;
      else if ((isLightArmor || isArmor) && !hasLight) lacksProf = true;

      if (lacksProf) {
        warnings.push({
          title: 'Bloqueio Total de Magias',
          text: 'Sem proficiência em armaduras: Você NÃO poderá conjurar nenhuma magia enquanto vesti-la!',
          techText: 'BLOQUEIO TOTAL DE MAGIAS: Impossível conjurar qualquer feitiço, truque ou ritual enquanto vestir armadura sem proficiência.',
          shortText: '❌ Bloqueia Conjuração de Magias',
          type: 'danger'
        });
        warnings.push({
          title: 'Desvantagem em Força e Destreza',
          text: 'Desvantagem em qualquer teste de atributo, salvaguarda ou ataque envolvendo Força ou Destreza.',
          techText: 'DESVANTAGEM: Todas as jogadas e testes de Força e Destreza sofrem Desvantagem contínua.',
          shortText: '❌ Desvantagem em FOR e DES',
          type: 'danger'
        });
      }
    }
    if (cls === 'druida' || cls === 'druid') {
      if (isMetal && (isArmor || isShield)) {
        warnings.push({
          title: 'Tabu Sagrado de Druida',
          text: 'Druidas têm tabu sagrado e não vestem armaduras nem usam escudos de metal.',
          techText: 'TABU SAGRADO: Druidas recusam usar armaduras ou escudos metálicos.',
          shortText: '❌ Druida: Proibido Metal',
          type: 'danger'
        });
      }
    }

    var strReq = (item.str_req != null && item.str_req > 0)
      ? parseInt(item.str_req, 10)
      : ((iName.indexOf('placa') !== -1 || iName.indexOf('tala') !== -1) ? 15 : (isHeavyArmor ? 13 : 0));
    if (isHeavyArmor && strReq > 0 && strScore < strReq && !isMountainDwarf && race !== 'anao' && race !== 'dwarf') {
      warnings.push({
        title: 'Penalidade de Deslocamento',
        text: 'Força insuficiente (< ' + strReq + '): reduz sua velocidade de deslocamento em 3 metros.',
        techText: 'PENALIDADE DE VELOCIDADE: Exige FOR ' + strReq + ' (redução de 3m no deslocamento).',
        shortText: '◇ Força Baixa (-3m)',
        type: 'warn'
      });
    }

    var isDowngrade = (deltaAc < 0) || (warnings.length > 0 && isArmor);

    return {
      currentAc: finalCurrentAc,
      projectedAc: finalProjectedAc,
      deltaAc: deltaAc,
      formulaLabel: newSim.formula,
      isUnarmored: isClothing,
      isArmor: isArmor,
      armorTypeLabel: isHeavyArmor ? 'Pesada' : (isMediumArmor ? 'Média' : (isLightArmor ? 'Leve' : '')),
      warnings: warnings,
      isDowngrade: isDowngrade,
      className: rawCls || cls
    };
  }

  // ============================================================
  //  DETAIL MODAL
  //  @param {object} [ctx]  Contexto opcional:
  //    - fromLoadout: true se veio do clique num slot
  //    - slotKey: nome do slot (pra swap list)
  // ============================================================
  function _showDetail(it, ctx) {
    var cfg = _state.config || {};
    ctx = ctx || {};
    _state.selectedItem = it;
    var ov = _state.overlay.querySelector('[data-region="detail"]');
    var card = _state.overlay.querySelector('[data-region="detail-card"]');
    if (!ov || !card) return;

    var iconId = _resolveItemIcon(it);
    var rarity = it.rarity || 'common';
    var rarityLabel = {
      common: 'COMUM', uncommon: 'INCOMUM', rare: 'RARO',
      epic: 'ÉPICO', legendary: 'LENDÁRIO', quest: 'MISSÃO',
    }[rarity];

    var slotKey = ctx.slotKey || (it.equipped ? it.slot : (it.slot || null));
    var isArmOrWeap = (slotKey === 'chest' || slotKey === 'off_hand' || it.slot === 'chest' || it.slot === 'off_hand' || it.slot === 'head' || it.slot === 'shoulders' || it.slot === 'hands' || it.slot === 'feet' || it.slot === 'legs' || it.slot === 'main_hand' || (it.tags && (it.tags.indexOf('armor') !== -1 || it.tags.indexOf('weapon') !== -1 || it.tags.indexOf('shield') !== -1)));
    var dndInfo = isArmOrWeap
      ? _evaluateItemDnd(it, slotKey || it.slot, cfg, it.equipped ? it : null)
      : null;

    var statsHtml = '';
    if (it.type) statsHtml += _detailStat('Tipo', _tagLabel(it.type) || it.type);
    if (it.slot) statsHtml += _detailStat('Slot', _slotLabel(it.slot));
    if (it.dmg_die) {
      var dLabel = it.dmg_die;
      var dType = it.dmg_type || it.dt;
      if (dType) dLabel += ' (' + _formatDmgType(dType) + ')';
      statsHtml += _detailStat('Dano', dLabel);
    }
    if (dndInfo && dndInfo.isUnarmored && (it.slot === 'chest' || slotKey === 'chest')) {
      // 2026-09-18: Exibe explicitamente a CA proporcionada ao usar vestimenta / sem armadura (D&D 5e)
      var acVal = dndInfo.projectedAc || dndInfo.currentAc || 10;
      statsHtml += _detailStat('CA Resultante', acVal + ' (' + (dndInfo.formulaLabel || 'Defesa sem Armadura') + ')', 'bonus');
    } else if (dndInfo && dndInfo.isArmor && (it.slot === 'chest' || slotKey === 'chest')) {
      var acTypeSuffix = dndInfo.armorTypeLabel ? ' (' + dndInfo.armorTypeLabel + ')' : '';
      var acVal = it.equipped ? dndInfo.currentAc : dndInfo.projectedAc;
      if (it.ac_bonus != null) {
        statsHtml += _detailStat('Bônus Base', '+' + it.ac_bonus + acTypeSuffix);
      }
      if (acVal != null) {
        statsHtml += _detailStat('CA Resultante', acVal + (dndInfo.formulaLabel ? ' (' + dndInfo.formulaLabel + ')' : ''), 'bonus');
      }
    } else if (it.ac_bonus) {
      var acTypeSuffix = (dndInfo && dndInfo.armorTypeLabel) ? ' (' + dndInfo.armorTypeLabel + ')' : '';
      statsHtml += _detailStat('CA', '+' + it.ac_bonus + acTypeSuffix);
    }
    if (it.spell_bonus) statsHtml += _detailStat('Ataque Mágico', '+' + it.spell_bonus, 'bonus');
    if (it.spell_dc) statsHtml += _detailStat('CD de Magia', '+' + it.spell_dc, 'bonus');
    if (it.mp_bonus) statsHtml += _detailStat('Bônus de PM', '+' + it.mp_bonus + ' PM', 'bonus');
    if (it.heal_bonus) statsHtml += _detailStat('Cura Divina', '+' + it.heal_bonus + ' PV', 'bonus');
    if (it.heal) statsHtml += _detailStat('Cura', it.heal + ' PV');
    if (it.bonus) statsHtml += _detailStat('Ataque', '+' + it.bonus);
    if (it.weight) statsHtml += _detailStat('Peso', it.weight + ' lb');
    if (it.value) statsHtml += _detailStat('Valor',
      '<span class="vinv-coin mini">V</span>' + it.value, 'gold');

    var tagsHtml = '';
    if (it.tags && it.tags.length) {
      var displayTags = it.tags.filter(function (t) {
        if (((dndInfo && dndInfo.isArmor) || it.slot === 'chest' || slotKey === 'chest') && t === 'weapon') {
          return false;
        }
        return true;
      });
      if (displayTags.length) {
        tagsHtml = '<div class="vinv-detail-tags">'
          + displayTags.slice(0, 8).map(function (t) {
              return '<span class="vinv-dtag">' + _esc(_tagLabel(t)) + '</span>';
            }).join('')
          + '</div>';
      }
    }

    var dndNoticeHtml = '';
    if (dndInfo && dndInfo.isUnarmored && (it.slot === 'chest' || slotKey === 'chest')) {
      dndNoticeHtml = '<div class="vinv-dnd-notice">'
        + '<span class="vinv-dnd-notice-icon">◆</span>'
        + '<div class="vinv-dnd-notice-content">'
        +   '<div class="vinv-dnd-notice-title">Vestimenta (Sem Armadura)</div>'
        +   '<div class="vinv-dnd-notice-text">Preserva a <strong>Defesa sem Armadura</strong>, <strong>Artes Marciais</strong> e a <strong>Conjuração Livre de Magias</strong>.</div>'
        + '</div>'
        + '</div>';
    } else if (dndInfo && dndInfo.warnings && dndInfo.warnings.length) {
      var hasDanger = dndInfo.warnings.some(function (w) { return w.type === 'danger'; });
      dndNoticeHtml = '<div class="vinv-dnd-notice' + (hasDanger ? ' danger' : ' warn') + '">'
        + '<div class="vinv-dnd-notice-title">◇ ' + (hasDanger ? 'Penalidades Graves' : 'Penalidades') + ' para sua classe:</div>'
        + '<ul class="vinv-dnd-notice-list">'
        +   dndInfo.warnings.map(function (w) {
              var wHtml = _esc(w.text);
              if (w.techText) {
                wHtml += '<br><span class="vinv-warn-tech">◇ ' + _esc(w.techText) + '</span>';
              }
              return '<li>' + wHtml + '</li>';
            }).join('')
        + '</ul>'
        + '</div>';
    }

    // Swap list: se item equipado E há callback onItemSwap (ou onItemEquip
    // como fallback). Sem callback → read-only mode (sem swap UI).
    var swapHtml = '';
    var canSwap = (typeof cfg.onItemSwap === 'function')
      || (typeof cfg.onItemEquip === 'function');
    if (it.equipped && slotKey && canSwap) {
      var alternatives = _findSlotAlternatives(slotKey, cfg.player.items);
      var cost = cfg.inCombat ? _slotCombatCost(slotKey) : null;
      swapHtml = _renderSwapList(it, slotKey, alternatives, cost, cfg);
    } else if (it.equipped && slotKey && cfg.inCombat) {
      // Mesmo sem swap, exibe cost badge informativo (read-only D&D 5e)
      var infoCost = _slotCombatCost(slotKey);
      swapHtml = '<div class="vinv-swap-list">'
        +   '<div class="vinv-swap-title">Trocar em Combate'
        +     ' <span class="vinv-cost-badge ' + infoCost.kind + '" title="' + _esc(infoCost.tip) + '">'
        +       _esc(infoCost.label) + '</span>'
        +   '</div>'
        +   '<div class="vinv-swap-tip">' + _esc(infoCost.tip) + '</div>'
        +   '<div class="vinv-swap-empty">Volte à cidade para trocar.</div>'
        + '</div>';
    }

    var actions = _buildDetailActions(it, cfg, ctx);

    // 2026-06-12 (user): a imagem do equipamento é CLICÁVEL → abre o lightbox
    // ampliado (delegação .v-zoomable em lightbox.js, igual aos retratos de NPC e
    // ao avatar da Ficha). Só quando há <img> real (item com WebP); ícone SVG
    // heráldico não amplia (o lightbox faz no-op gracioso sem <img>).
    var _detailIcon = _iconSrc(iconId, it.name);
    var _portraitCls = 'vinv-detail-portrait';
    var _portraitAttr = '';
    if (_detailIcon.indexOf('<img') >= 0) {
      _portraitCls += ' v-zoomable';
      _portraitAttr = ' data-zoom-name="' + _esc(it.name) + '"'
        + ' data-zoom-desc="' + _esc(it.desc || '') + '" title="Toque para ampliar"';
    }
    card.innerHTML = ''
      + '<div class="vinv-detail-close" data-action="close-detail">' + _uiIcon('close', 13) + '</div>'
      + '<div class="vinv-detail-body">'
      +   '<div class="vinv-detail-header">'
      +     '<div class="' + _portraitCls + '"' + _portraitAttr + '>' + _detailIcon + '</div>'
      +     '<div class="vinv-detail-name">' + _esc(it.name) + '</div>'
      +     '<div class="vinv-detail-rarity ' + rarity + '">' + rarityLabel + '</div>'
      +     (it.equipped ? '<div style="margin-top:6px"><span class="vinv-cost-badge action" style="background:rgba(196,149,58,0.2);color:var(--vinv-gold);border:1px solid var(--vinv-gold)">EQUIPADO</span></div>' : '')
      +   '</div>'
      +   (statsHtml
        ? '<div class="vinv-detail-stats">' + statsHtml + '</div>'
        : '')
      +   (it.desc
        ? '<div class="vinv-detail-desc"><div class="vinv-detail-desc-text">' + _esc(it.desc) + '</div></div>'
        : '')
      +   tagsHtml
      +   dndNoticeHtml
      +   swapHtml
      + '</div>'
      + actions;

    ov.classList.add('active');

    // Wire events
    card.querySelector('[data-action="close-detail"]').addEventListener('click', _hideDetail);
    card.querySelectorAll('[data-detail-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.dataset.detailAction;
        var fn = cfg['on' + act.charAt(0).toUpperCase() + act.slice(1)];
        if (act === 'ItemUse') {
          _showUseConfirmModal(it, function () {
            _executeDetailAction(fn, it);
          });
          return;
        }
        if (act === 'ItemEquip') {
          _showEquipConfirmModal(null, it, it.slot, function () {
            _executeDetailAction(fn, it);
          });
          return;
        }
        if (act === 'ItemSell') {
          if (!cfg.atMarket) {
            _showGoToMarketConfirmModal(it, function () {
              _hideDetail();
              if (window.vInventory && typeof window.vInventory.close === 'function') {
                window.vInventory.close();
              }
              if (typeof cfg.onGoToMarket === 'function') {
                cfg.onGoToMarket(it);
              } else if (typeof fn === 'function') {
                _executeDetailAction(fn, it);
              }
            });
            return;
          }
          _showSellConfirmModal(it, function () {
            _executeDetailAction(fn, it);
          });
          return;
        }
        _executeDetailAction(fn, it);
      });
    });
    _wireSwapList(card, it, slotKey, cfg);
  }

  function _executeDetailAction(fn, it) {
    if (typeof fn === 'function') {
      var result = fn(it);
      if (result && result.then) {
        result.then(function () { window.vInventory.refresh(); _hideDetail(); });
      } else {
        window.vInventory.refresh();
        _hideDetail();
      }
    } else {
      _hideDetail();
    }
  }

  function _showUseConfirmModal(it, onConfirm) {
    var ov = _state.overlay && _state.overlay.querySelector('[data-region="confirm"]');
    var card = _state.overlay && _state.overlay.querySelector('[data-region="confirm-card"]');
    if (!ov || !card) {
      if (typeof onConfirm === 'function') onConfirm();
      return;
    }
    var iconId = _resolveItemIcon(it);
    var subHtml = '';
    if (it.heal) {
      subHtml = '<div class="vinv-confirm-sub">Restaura ' + _esc(it.heal) + ' PV</div>';
    } else if (it.desc) {
      subHtml = '<div class="vinv-confirm-sub">' + _esc(it.desc.slice(0, 90)) + '</div>';
    }
    card.innerHTML = ''
      + '<div class="vinv-confirm-title">Confirmar Uso</div>'
      + '<div class="vinv-confirm-icon">' + _iconSrc(iconId, it.name) + '</div>'
      + '<div class="vinv-confirm-msg">Deseja realmente usar <strong>' + _esc(it.name) + '</strong>?</div>'
      + subHtml
      + '<div class="vinv-confirm-actions">'
      +   '<button type="button" class="vinv-btn" data-action="confirm-cancel">Cancelar</button>'
      +   '<button type="button" class="vinv-btn primary" data-action="confirm-ok">Usar</button>'
      + '</div>';

    ov.classList.add('active');

    function _closeConfirm() {
      ov.classList.remove('active');
    }

    card.querySelector('[data-action="confirm-cancel"]').addEventListener('click', _closeConfirm);
    card.querySelector('[data-action="confirm-ok"]').addEventListener('click', function () {
      _closeConfirm();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  function _showEquipConfirmModal(currentItem, newItem, slotKey, onConfirm) {
    var ov = _state.overlay && _state.overlay.querySelector('[data-region="confirm"]');
    var card = _state.overlay && _state.overlay.querySelector('[data-region="confirm-card"]');
    if (!ov || !card) {
      if (typeof onConfirm === 'function') onConfirm();
      return;
    }
    var cfg = _state.config;
    var iconId = _resolveItemIcon(newItem);

    var isArmOrWeap = (slotKey === 'chest' || slotKey === 'off_hand' || newItem.slot === 'chest' || newItem.slot === 'off_hand' || newItem.slot === 'head' || newItem.slot === 'shoulders' || newItem.slot === 'hands' || newItem.slot === 'feet' || newItem.slot === 'legs' || newItem.slot === 'main_hand' || (newItem.tags && (newItem.tags.indexOf('armor') !== -1 || newItem.tags.indexOf('weapon') !== -1 || newItem.tags.indexOf('shield') !== -1)));
    var dndEval = isArmOrWeap
      ? _evaluateItemDnd(newItem, slotKey || newItem.slot, cfg, currentItem)
      : null;

    var isDetrimental = false;
    var hasDanger = false;
    if (dndEval && (dndEval.deltaAc < 0 || (dndEval.warnings && dndEval.warnings.length > 0))) {
      isDetrimental = true;
      hasDanger = dndEval.warnings && dndEval.warnings.some(function (w) { return w.type === 'danger'; });
    }

    var title = currentItem
      ? (isDetrimental ? '◇ Atenção: Troca Prejudicial' : 'Confirmar Troca')
      : (isDetrimental ? '◇ Atenção: Item Prejudicial' : 'Confirmar Equipamento');

    var msg = currentItem
      ? ('Deseja substituir <strong>' + _esc(currentItem.name) + '</strong> por <strong>' + _esc(newItem.name) + '</strong>?')
      : ('Deseja equipar <strong>' + _esc(newItem.name) + '</strong>?');
    var subHtml = '';
    if (newItem.desc) {
      subHtml = '<div class="vinv-confirm-sub">' + _esc(newItem.desc.slice(0, 95)) + '</div>';
    }

    var warnBox = '';
    if (isDetrimental && dndEval) {
      var wList = [];
      if (dndEval.deltaAc < 0) {
        wList.push({
          title: 'Queda na Classe de Armadura',
          text: 'Sua CA cairá de <strong>' + dndEval.currentAc + '</strong> para <strong>' + dndEval.projectedAc + '</strong> (' + dndEval.deltaAc + ' CA).',
          techText: 'REDUÇÃO DEFENSIVA: Perda de ' + Math.abs(dndEval.deltaAc) + ' pontos de CA ao equipar este item.'
        });
      }
      if (dndEval.warnings && dndEval.warnings.length) {
        dndEval.warnings.forEach(function (w) {
          wList.push(w);
        });
      }
      warnBox = '<div class="vinv-confirm-warn' + (hasDanger ? ' danger' : '') + '">'
        + '<div class="vinv-confirm-warn-title">◇ ' + (hasDanger ? 'Penalidades Graves' : 'Atenção') + ' — Regras da classe (' + _esc(dndEval.className || 'sua classe') + '):</div>'
        + '<ul class="vinv-confirm-warn-list">'
        +   wList.map(function (w) {
              var h = '';
              if (w.title) {
                h += '<div class="vinv-warn-tech-title"><strong>' + _esc(w.title) + '</strong></div>';
              }
              h += '<div class="vinv-confirm-warn-sub">' + (w.text || '') + '</div>';
              if (w.techText) {
                h += '<div class="vinv-warn-tech">◇ ' + _esc(w.techText) + '</div>';
              }
              return '<li>' + h + '</li>';
            }).join('')
        + '</ul>'
        + '</div>';
    }

    var btnLabel = isDetrimental ? 'Equipar Mesmo Assim' : 'Equipar';
    var btnCls = isDetrimental ? 'vinv-btn warn-danger' : 'vinv-btn primary';

    card.innerHTML = ''
      + '<div class="vinv-confirm-title' + (isDetrimental ? ' danger' : '') + '">' + title + '</div>'
      + '<div class="vinv-confirm-icon">' + _iconSrc(iconId, newItem.name) + '</div>'
      + '<div class="vinv-confirm-msg">' + msg + '</div>'
      + subHtml
      + warnBox
      + '<div class="vinv-confirm-actions">'
      +   '<button type="button" class="vinv-btn" data-action="confirm-cancel">Cancelar</button>'
      +   '<button type="button" class="' + btnCls + '" data-action="confirm-ok">' + btnLabel + '</button>'
      + '</div>';

    ov.classList.add('active');

    function _closeConfirm() {
      ov.classList.remove('active');
    }

    card.querySelector('[data-action="confirm-cancel"]').addEventListener('click', _closeConfirm);
    card.querySelector('[data-action="confirm-ok"]').addEventListener('click', function () {
      _closeConfirm();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  function _showEquipChoiceModal(opts) {
    opts = opts || {};
    var ov = _state.overlay && _state.overlay.querySelector('[data-region="confirm"]');
    var card = _state.overlay && _state.overlay.querySelector('[data-region="confirm-card"]');
    if (!ov || !card) {
      if (typeof opts.onChoose === 'function' && opts.items && opts.items.length) {
        opts.onChoose(opts.items[0]);
      }
      return;
    }

    var slotLabel = opts.slotLabel || _slotLabel(opts.slotKey);
    var stepBadge = opts.stepText ? '<span class="vinv-choice-step">' + _esc(opts.stepText) + '</span>' : '';
    var items = opts.items || [];
    var currentName = opts.currentName || '';

    var optionsHtml = '';
    items.forEach(function (rawItem, idx) {
      var it = typeof rawItem === 'string' ? { name: rawItem } : Object.assign({}, rawItem);
      var name = it.name || it.n || '';
      if (!it.name) it.name = name;

      if (window.ITEMS_DB_GEN && window.ITEMS_DB_GEN[name]) {
        var gen = window.ITEMS_DB_GEN[name];
        if (!it.desc && gen.desc) it.desc = gen.desc;
        if (!it.rarity && (gen.r || it.rare)) it.rarity = gen.r || it.rare;
        if (!it.tags && gen.t) it.tags = gen.t;
        if (it.ac_bonus == null && gen.ac != null) it.ac_bonus = gen.ac;
        if (!it.dmg_die && gen.dd) it.dmg_die = gen.dd;
        if (!it.dmg_type && gen.dt) it.dmg_type = gen.dt;
        if (it.bonus == null && gen.b != null) it.bonus = gen.b;
        if (it.heal == null && gen.hb != null) it.heal = gen.hb;
      }
      var rarity = it.rarity || 'common';
      var rNorm = { comum: 'common', incomum: 'uncommon', raro: 'rare', epico: 'epic', lendario: 'legendary', missao: 'quest' };
      if (rNorm[rarity]) rarity = rNorm[rarity];

      var iconId = _resolveItemIcon(it);
      var isCurrent = (currentName && name === currentName);
      var badgeCurrent = isCurrent ? '<span class="vinv-choice-badge current">Equipado</span>' : '';

      var metaStr = _buildMeta(it);
      var descStr = it.desc ? ('<div class="vinv-choice-desc">' + _esc(it.desc.slice(0, 85)) + (it.desc.length > 85 ? '…' : '') + '</div>') : '';

      optionsHtml += '<div class="vinv-choice-option r-' + rarity + (isCurrent ? ' is-current' : '') + '" data-choice-idx="' + idx + '" role="button" tabindex="0">'
        +   '<div class="vinv-choice-icon">' + _iconSrc(iconId, name) + '</div>'
        +   '<div class="vinv-choice-info">'
        +     '<div class="vinv-choice-name-row">'
        +       '<span class="vinv-choice-name r-' + rarity + '">' + _esc(name) + '</span>'
        +       badgeCurrent
        +     '</div>'
        +     (metaStr ? ('<div class="vinv-choice-meta">' + metaStr + '</div>') : '')
        +     descStr
        +   '</div>'
        +   '<button type="button" class="vinv-btn primary vinv-choice-pick-btn" data-pick-idx="' + idx + '">Escolher</button>'
        + '</div>';
    });

    card.className = 'vinv-confirm-card vinv-choice-card';
    card.innerHTML = ''
      + '<div class="vinv-choice-header">'
      +   '<div class="vinv-confirm-title">Equipamentos Equivalentes</div>'
      +   stepBadge
      + '</div>'
      + '<div class="vinv-choice-subtitle">Existem opções com resultados equivalentes para <strong>' + _esc(slotLabel) + '</strong>. Selecione qual deseja equipar:</div>'
      + '<div class="vinv-choice-list">'
      +   optionsHtml
      + '</div>'
      + '<div class="vinv-confirm-actions">'
      +   '<button type="button" class="vinv-btn" data-action="choice-cancel">Cancelar</button>'
      + '</div>';

    ov.classList.add('active');

    function _closeChoice() {
      ov.removeEventListener('click', _onChoiceBackdrop);
      ov.classList.remove('active');
      card.className = 'vinv-confirm-card';
    }

    function _onChoiceBackdrop(e) {
      if (e.target === ov) {
        _closeChoice();
        if (typeof opts.onCancel === 'function') opts.onCancel();
      }
    }
    ov.addEventListener('click', _onChoiceBackdrop);

    var cancelBtn = card.querySelector('[data-action="choice-cancel"]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        _closeChoice();
        if (typeof opts.onCancel === 'function') opts.onCancel();
      });
    }

    var optionEls = card.querySelectorAll('.vinv-choice-option');
    optionEls.forEach(function (optEl) {
      var idx = parseInt(optEl.getAttribute('data-choice-idx'), 10);
      var selectItem = function (ev) {
        if (ev) ev.stopPropagation();
        var chosen = items[idx];
        _closeChoice();
        if (typeof opts.onChoose === 'function') opts.onChoose(chosen);
      };
      optEl.addEventListener('click', selectItem);
      var btn = optEl.querySelector('.vinv-choice-pick-btn');
      if (btn) btn.addEventListener('click', selectItem);
    });
  }

  function _showGoToMarketConfirmModal(it, onConfirm) {
    var ov = _state.overlay && _state.overlay.querySelector('[data-region="confirm"]');
    var card = _state.overlay && _state.overlay.querySelector('[data-region="confirm-card"]');
    if (!ov || !card) {
      if (typeof onConfirm === 'function') onConfirm();
      return;
    }
    var iconId = _resolveItemIcon(it);
    var valHtml = (it.value != null)
      ? '<div class="vinv-confirm-price-tag"><span class="vinv-price-lbl">Valor Estimado:</span> <span class="vinv-coin mini">V</span><strong>' + it.value + '</strong></div>'
      : '';
    card.innerHTML = ''
      + '<div class="vinv-confirm-title">Ir ao Mercado Central</div>'
      + '<div class="vinv-confirm-icon">' + _iconSrc(iconId, it.name) + '</div>'
      + valHtml
      + '<div class="vinv-confirm-msg">Para vender <strong>' + _esc(it.name) + '</strong>, você precisa ir até o Mercado Central.</div>'
      + '<div class="vinv-confirm-sub">Deseja caminhar até lá agora?</div>'
      + '<div class="vinv-confirm-actions">'
      +   '<button type="button" class="vinv-btn" data-action="confirm-cancel">Cancelar</button>'
      +   '<button type="button" class="vinv-btn primary" data-action="confirm-ok">Ir ao Mercado</button>'
      + '</div>';

    ov.classList.add('active');

    function _closeConfirm() {
      ov.classList.remove('active');
    }

    card.querySelector('[data-action="confirm-cancel"]').addEventListener('click', _closeConfirm);
    card.querySelector('[data-action="confirm-ok"]').addEventListener('click', function () {
      _closeConfirm();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  function _showSellConfirmModal(it, onConfirm) {
    var ov = _state.overlay && _state.overlay.querySelector('[data-region="confirm"]');
    var card = _state.overlay && _state.overlay.querySelector('[data-region="confirm-card"]');
    if (!ov || !card) {
      if (typeof onConfirm === 'function') onConfirm();
      return;
    }
    var iconId = _resolveItemIcon(it);
    var valHtml = (it.value != null)
      ? '<div class="vinv-confirm-price-tag"><span class="vinv-price-lbl">Preço de Venda:</span> <span class="vinv-coin mini">V</span><strong>' + it.value + '</strong></div>'
      : '';
    card.innerHTML = ''
      + '<div class="vinv-confirm-title">Confirmar Venda</div>'
      + '<div class="vinv-confirm-icon">' + _iconSrc(iconId, it.name) + '</div>'
      + valHtml
      + '<div class="vinv-confirm-msg">Deseja realmente vender <strong>' + _esc(it.name) + '</strong>?</div>'
      + '<div class="vinv-confirm-actions">'
      +   '<button type="button" class="vinv-btn" data-action="confirm-cancel">Cancelar</button>'
      +   '<button type="button" class="vinv-btn primary" data-action="confirm-ok">Vender</button>'
      + '</div>';

    ov.classList.add('active');

    function _closeConfirm() {
      ov.classList.remove('active');
    }

    card.querySelector('[data-action="confirm-cancel"]').addEventListener('click', _closeConfirm);
    card.querySelector('[data-action="confirm-ok"]').addEventListener('click', function () {
      _closeConfirm();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  // ============================================================
  //  SWAP LIST (alternativas pro mesmo slot + custo D&D 5e)
  // ============================================================
  function _renderSwapList(currentItem, slotKey, alternatives, cost, cfg) {
    if (!alternatives || alternatives.length === 0) {
      if (cfg.inCombat && cost) {
        return '<div class="vinv-swap-list">'
          +   '<div class="vinv-swap-title">Trocar Equipamento'
          +     ' <span class="vinv-cost-badge ' + cost.kind + '">' + _esc(cost.label) + '</span>'
          +   '</div>'
          +   '<div class="vinv-swap-empty">Nenhum item alternativo pra este slot.</div>'
          + (cost.kind === 'blocked'
              ? '<div class="vinv-swap-tip">' + _esc(cost.tip) + '</div>'
              : '')
          + '</div>';
      }
      return '<div class="vinv-swap-list">'
        +   '<div class="vinv-swap-title">Trocar Equipamento</div>'
        +   '<div class="vinv-swap-empty">Nenhum item alternativo pra este slot.</div>'
        + '</div>';
    }

    var blocked = (cfg.inCombat && cost && cost.kind === 'blocked');
    var title = currentItem ? 'Trocar Por' : 'Equipar';
    var html = '<div class="vinv-swap-list">'
      +   '<div class="vinv-swap-title">' + title;
    if (cfg.inCombat && cost) {
      html += ' <span class="vinv-cost-badge ' + cost.kind + '" title="' + _esc(cost.tip) + '">'
        + _esc(cost.label) + '</span>';
    }
    html += '</div>';
    if (blocked) {
      html += '<div class="vinv-swap-tip">' + _esc(cost.tip) + '</div>';
    }
    alternatives.forEach(function (alt, i) {
      var iconId = _resolveItemIcon(alt);
      var altRarity = alt.rarity || 'common';
      var isArmOrWeap = (slotKey === 'chest' || slotKey === 'off_hand' || alt.slot === 'chest' || alt.slot === 'off_hand' || alt.slot === 'head' || alt.slot === 'shoulders' || alt.slot === 'hands' || alt.slot === 'feet' || alt.slot === 'legs' || alt.slot === 'main_hand' || (alt.tags && (alt.tags.indexOf('armor') !== -1 || alt.tags.indexOf('weapon') !== -1 || alt.tags.indexOf('shield') !== -1)));
      var dndEval = isArmOrWeap
        ? _evaluateItemDnd(alt, slotKey || alt.slot, cfg, currentItem)
        : null;

      var deltaBadge = '';
      var warnsHtml = '';
      var isDowngrade = false;

      if (dndEval) {
        isDowngrade = dndEval.isDowngrade;
        if (dndEval.deltaAc < 0) {
          deltaBadge = '<span class="vinv-swap-delta neg" title="Reduz sua Classe de Armadura">🔻 ' + dndEval.deltaAc + ' CA (' + dndEval.projectedAc + ')</span>';
        } else if (dndEval.deltaAc > 0) {
          deltaBadge = '<span class="vinv-swap-delta pos" title="Aumenta sua Classe de Armadura">🔺 +' + dndEval.deltaAc + ' CA (' + dndEval.projectedAc + ')</span>';
        } else if (dndEval.projectedAc != null) {
          deltaBadge = '<span class="vinv-swap-delta eq" title="Mesma Classe de Armadura">(=) CA ' + dndEval.projectedAc + '</span>';
        }

        if (dndEval.warnings && dndEval.warnings.length) {
          warnsHtml = '<div class="vinv-swap-warns">'
            + dndEval.warnings.map(function (w) {
                return '<span class="vinv-warn-pill ' + (w.type || 'warn') + '">' + _esc(w.shortText || w.text) + '</span>';
              }).join('')
            + '</div>';
        }
      }

      var metaParts = [];
      if (deltaBadge) metaParts.push(deltaBadge);
      var standardMeta = _buildMeta(alt);
      if (standardMeta) metaParts.push(standardMeta);

      var rowCls = 'vinv-swap-row r-' + altRarity + (blocked ? ' blocked' : '') + (isDowngrade ? ' downgrade' : '');
      html += '<div class="' + rowCls + '" data-swap-idx="' + i + '">'
        +   _iconSrc(iconId, alt.name || iconId)
        +   '<div class="vinv-swap-info">'
        +     '<div class="vinv-swap-name-row">'
        +       '<div class="vinv-swap-name">' + _esc(alt.name) + '</div>'
        +       (isDowngrade ? '<span class="vinv-badge-downgrade">Pior</span>' : '')
        +     '</div>'
        +     '<div class="vinv-swap-meta">' + metaParts.join(' · ') + '</div>'
        +     warnsHtml
        +   '</div>'
        + '</div>';
    });
    html += '</div>';
    return html;
  }

  function _wireSwapList(card, currentItem, slotKey, cfg) {
    var rows = card.querySelectorAll('.vinv-swap-row');
    if (rows.length === 0) return;
    var alternatives = _findSlotAlternatives(slotKey, cfg.player.items);
    var cost = cfg.inCombat ? _slotCombatCost(slotKey) : null;
    var blocked = (cfg.inCombat && cost && cost.kind === 'blocked');

    rows.forEach(function (row) {
      row.addEventListener('click', function () {
        if (blocked) {
          // Mostra tip como toast
          if (typeof cfg.onSwapBlocked === 'function') {
            cfg.onSwapBlocked(slotKey, cost.tip);
          } else {
            console.warn('[vInventory swap blocked]', cost.tip);
          }
          return;
        }
        var idx = parseInt(row.dataset.swapIdx, 10);
        var newItem = alternatives[idx];
        if (!newItem) return;
        _showEquipConfirmModal(currentItem, newItem, slotKey, function () {
          if (typeof cfg.onItemSwap === 'function') {
            var result = cfg.onItemSwap(currentItem, newItem, slotKey, cost);
            if (result && result.then) {
              result.then(function () { window.vInventory.refresh(); _hideDetail(); });
            } else {
              window.vInventory.refresh();
              _hideDetail();
            }
          } else if (typeof cfg.onItemEquip === 'function') {
            // Fallback: chama onItemEquip do novo item
            var r = cfg.onItemEquip(newItem, slotKey);
            if (r && r.then) r.then(function () { window.vInventory.refresh(); _hideDetail(); });
            else { window.vInventory.refresh(); _hideDetail(); }
          }
        });
      });
    });
  }

  function _hideDetail() {
    var ov = _state.overlay && _state.overlay.querySelector('[data-region="detail"]');
    if (ov) {
      ov.classList.remove('active');
      ov.classList.remove('vinv-detail-standalone');
    }
    if (_state.overlay && _state.overlay.classList.contains('vinv-overlay--standalone-detail')) {
      _state.overlay.classList.remove('active');
      _state.overlay.classList.remove('vinv-overlay--standalone-detail');
    }
    _state.selectedItem = null;
  }

  function _detailStat(label, val, cls) {
    return '<div class="vinv-detail-stat">'
      +   '<span class="vinv-lbl">' + _esc(label) + '</span>'
      +   '<span class="vinv-val' + (cls ? ' ' + cls : '') + '">' + val + '</span>'
      + '</div>';
  }

  function _buildDetailActions(it, cfg, ctx) {
    ctx = ctx || {};
    if (ctx.readOnly) return '';
    cfg = cfg || {};
    var btns = [];
    var isEquipped = !!it.equipped;
    // 2026-07-01 (bug "Roupas Comuns"): o SLOT é a fonte única de equipabilidade —
    // alinhado à execução (_equipItem exige slot). Antes o botão decidia por TAG
    // (_equipTags) e itens com tag mas SEM slot (Roupas Comuns, trinkets) mostravam
    // "Equipar" morto ("não pode ser equipado"); e focos de conjurador (Grimório,
    // Foco Arcano, Símbolo Sagrado — slot off_hand SEM tag) nunca ganhavam o botão.
    // 'map' segue excluído (Mapa não é vestível via detail).
    var isEquippable = !!(cfg.onItemEquip && it.slot && it.slot !== 'map');
    // 2026-07-01: fora de combate, `thrown` não é consumível na cidade (paridade
    // com _useInventoryItem / apply_use — INV-CITY-05); em combate segue usável
    // (PHB p.148, arremesso é ataque).
    var canUse = (cfg.onItemUse && it.tags && (it.tags.indexOf('consumable') !== -1
      || it.tags.indexOf('potion') !== -1 || it.tags.indexOf('food') !== -1)
      && (cfg.inCombat || it.tags.indexOf('thrown') === -1));
    // 2026-07-01: Vender/Largar validam a lista canônica de tags protegidas
    // (economy/protected_tags — REG-01/REG-02): antes só quest/no_sell/no_discard
    // e o clique em chave/mapa falhava com toast (botão morto).
    var _protectedTags = cfg.protectedSellTags || ['quest', 'mission_item', 'key',
      'map', 'map_fragment', 'no_sell', 'no_discard', 'story_item', 'unique', 'starter_map'];
    var _isProtected = it.rarity === 'quest' || (it.tags && it.tags.some(function (t) {
      return _protectedTags.indexOf(t) !== -1;
    }));
    var canSell = !!(cfg.onItemSell && !_isProtected && cfg.inCity);
    var canDrop = !!(cfg.onItemDrop && !_isProtected
      && (!it.tags || it.tags.indexOf('no_discard') === -1));

    if (isEquipped && cfg.onItemUnequip) {
      btns.push({ act: 'ItemUnequip', label: 'Desequipar', cls: '' });
    } else if (isEquippable && !isEquipped) {
      btns.push({ act: 'ItemEquip', label: 'Equipar', cls: 'primary' });
    }
    // 2026-07-01 (UNEQUIP-ALLY-INVERSE): cópia equipada num ALIADO — o detail
    // antes não mostrava nada (equipped lê só o loadout do player) e o Equipar
    // podia falhar no pool sem explicação. O adapter injeta it.allyEquipped
    // ({id, name, slot}) e o caller passa onItemUnequipAlly.
    if (it.allyEquipped && !isEquipped && cfg.onItemUnequipAlly) {
      btns.push({ act: 'ItemUnequipAlly',
        label: 'Desequipar de ' + (it.allyEquipped.name || 'aliado'), cls: '' });
    }
    if (canUse) btns.push({ act: 'ItemUse', label: 'Usar', cls: 'primary' });
    if (canSell) btns.push({ act: 'ItemSell', label: 'Vender', cls: '' });
    if (canDrop) btns.push({ act: 'ItemDrop', label: 'Largar', cls: 'danger' });

    if (btns.length === 0) return '';

    return '<div class="vinv-detail-actions">'
      + btns.map(function (b) {
          return '<button type="button" class="vinv-btn ' + b.cls + '" data-detail-action="' + b.act + '" title="' + _esc(b.label) + '">'
            + _esc(b.label) + '</button>';
        }).join('')
      + '</div>';
  }

  // ============================================================
  //  HELPERS — filter / sort / count
  // ============================================================
  function _filterItems(items) {
    var cat = _state.activeCategory;
    var search = (_state.search || '').toLowerCase().trim();
    return (items || []).filter(function (it) {
      if (!it || (it.qty != null && it.qty <= 0)) return false;
      if (cat) {
        var def = CATEGORIES.find(function (c) { return c.id === cat; });
        if (def && !_matchesCategory(it, def)) return false;
      }
      if (search) {
        var hay = (it.name + ' ' + (it.rarity || '') + ' ' + ((it.tags || []).join(' '))).toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      return true;
    });
  }

  /** Match cru (qualquer tag bate) — usado internamente pra precedência */
  function _matchesCategoryRaw(it, catDef) {
    var tags = it.tags || [];
    for (var i = 0; i < catDef.match.length; i++) {
      if (tags.indexOf(catDef.match[i]) !== -1) return true;
    }
    return (it.category === catDef.id);
  }

  /**
   * Match com precedência: item conta APENAS na primeira categoria
   * que match (na ordem do array CATEGORIES). Resolve duplicatas
   * (ex: mapa com tags ['tool', 'quest'] vai SÓ pra Tesouros).
   */
  function _matchesCategory(it, catDef) {
    return _primaryCategory(it) === catDef.id;
  }

  /** Retorna o ID da categoria primária do item (first-match-wins) */
  function _primaryCategory(it) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (_matchesCategoryRaw(it, CATEGORIES[i])) return CATEGORIES[i].id;
    }
    return null;
  }

  function _countByCategory(items) {
    var counts = {};
    CATEGORIES.forEach(function (c) { counts[c.id] = 0; });
    (items || []).forEach(function (it) {
      if (!it || (it.qty != null && it.qty <= 0)) return;
      var cat = _primaryCategory(it);
      if (cat) counts[cat]++;
    });
    return counts;
  }

  function _sortItems(items) {
    var sort = _state.sort;
    if (sort === 'default') return items;
    var rarityOrder = { legendary: 0, epic: 1, rare: 2, uncommon: 3, common: 4, quest: -1 };
    var arr = items.slice();
    arr.sort(function (a, b) {
      if (sort === 'name') return (a.name || '').localeCompare(b.name || '', 'pt-BR');
      if (sort === 'value') return (b.value || 0) - (a.value || 0);
      if (sort === 'rarity') {
        var ra = rarityOrder[a.rarity || 'common'];
        var rb = rarityOrder[b.rarity || 'common'];
        return ra - rb;
      }
      return 0;
    });
    return arr;
  }

  function _findItem(iid, items) {
    return (items || []).find(function (it) {
      return (it.id === iid) || (it.name === iid);
    });
  }

  function _categoryLabel(catId) {
    var c = CATEGORIES.find(function (x) { return x.id === catId; });
    return c ? c.label : catId;
  }

  function _slotLabel(slot) {
    // 2026-06-12 (user): labels alinhados ao slotDef do paper-doll (mesma palavra
    // que o jogador clicou) + os 4 slots novos — antes shoulders/belt/hands/legs
    // caíam no fallback `|| slot` (mostrava a key crua "shoulders" no picker).
    return ({
      head: 'Cabeça', chest: 'Peito', feet: 'Botas',
      main_hand: 'Mão Dir.', off_hand: 'Mão Esq.',
      ring: 'Anel', ring1: 'Anel I', ring2: 'Anel II',
      amulet: 'Amuleto', cloak: 'Capa', map: 'Mapa',
      shoulders: 'Ombros', belt: 'Cinto', hands: 'Mãos', legs: 'Pernas',
    })[slot] || slot;
  }

  var _TAG_LABELS = {
    // Armas e propriedades de combate
    weapon: 'Arma', simple_weapon: 'Arma Simples', martial_weapon: 'Arma Marcial',
    blade: 'Lâmina', versatile: 'Versátil', finesse: 'Acuidade', light: 'Leve', heavy: 'Pesada',
    two_handed: 'Duas Mãos', thrown: 'Arremesso', ranged: 'À Distância', reach: 'Alcance',
    ammo: 'Munição', net: 'Rede', combat: 'Combate', military: 'Militar',

    // Armaduras, vestimentas e partes de vestuário
    armor: 'Armadura', light_armor: 'Armadura Leve', medium_armor: 'Armadura Média',
    heavy_armor: 'Armadura Pesada', shield: 'Escudo', clothing: 'Vestimenta (Sem Armadura)', cloth: 'Tecido',
    chest: 'Peitoral', head: 'Cabeça', off_hand: 'Mão Secundária',

    // Grimórios, focos arcanos/mágicos e livros
    spellbook: 'Grimório', book: 'Livro', wand: 'Varinha', orb: 'Orbe',
    focus: 'Foco Mágico', spell_focus: 'Foco de Magia',
    arcane_focus: 'Foco Arcano', druidic_focus: 'Foco Druídico', holy_symbol: 'Símbolo Sagrado',
    magic: 'Mágico', arcane: 'Arcano', holy: 'Sagrado', religious: 'Religioso',
    attunement: 'Sintonização', inscribable: 'Inscritível',

    // Consumíveis, poções, alimentação e cura
    consumable: 'Consumível', potion: 'Poção', mp_potion: 'Poção de Mana', healing: 'Cura',
    food: 'Alimento', ration: 'Ração', cooked: 'Cozido', cooking: 'Culinária', drink: 'Bebida',
    forage: 'Forrageio', alchemy: 'Alquimia', antidote: 'Antídoto', poison: 'Veneno',

    // Pergaminhos, mapas e escrita
    scroll: 'Pergaminho', map: 'Mapa', regional_map: 'Mapa Regional',
    starter_map: 'Mapa Inicial', map_fragment: 'Fragmento de Mapa',
    writing: 'Escrita', paper: 'Papel', lore: 'Conhecimento',

    // Ferramentas, kits, equipamentos e sobrevivência
    tool: 'Ferramenta', field_kit: 'Kit de Campo', camping: 'Acampamento',
    thieves_tools: 'Ferramentas de Ladrão', artisan: 'Artesão',
    proficiency_tool: 'Ferramenta de Perícia', labor: 'Trabalho', leverage: 'Alavanca',
    container: 'Recipiente', pack: 'Mochila', gear: 'Equipamento',
    supply: 'Suprimento', survival: 'Sobrevivência', exploration: 'Exploração',

    // Instrumentos musicais
    instrument: 'Instrumento', musical_instrument: 'Instrumento Musical',

    // Joias, gemas, runas e acessórios
    gem: 'Gema', socketable: 'Encaixável', rune: 'Runa', rune_fragment: 'Fragmento de Runa',
    jewelry: 'Joia', ring: 'Anel', necklace: 'Amuleto', accessory: 'Acessório',

    // Materiais, colheita e artesanato
    material: 'Material', crafting: 'Artesanato', metal: 'Metal', wood: 'Madeira',
    stone: 'Pedra', leather: 'Couro', bone: 'Osso', fabric: 'Tecido', plant: 'Planta',
    fuel: 'Combustível', mining: 'Mineração', monster_part: 'Parte de Monstro',

    // Tesouros, comércio e diversos
    valuable: 'Tesouro', gold: 'Ouro', trade_good: 'Mercadoria', key: 'Chave',
    junk: 'Sucata', trophy: 'Troféu', misc: 'Diversos', gamble: 'Jogos de Azar',
    festival: 'Festivo', companion: 'Companheiro', noble: 'Nobre',

    // Elementos e danos
    fire: 'Fogo', cold: 'Gelo', lightning: 'Elétrico',

    // Conjuntos de equipamento
    set: 'Conjunto', set_item: 'Item de Conjunto',
    set_lobo_selvagem: 'Conj. Lobo Selvagem',
    set_protetor_ancestral: 'Conj. Protetor Ancestral',
    set_arcanista: 'Conj. Arcanista',

    // Missões, restrições e raridade/especiais
    quest: 'Missão', mission_item: 'Item de Missão',
    no_sell: 'Não Vendável', no_discard: 'Indispensável',
    stealth: 'Furtividade', disguise: 'Disfarce', exotic: 'Exótico',
    illegal: 'Ilegal', special: 'Especial', unique: 'Único',
    rare: 'Raro', uncommon: 'Incomum', unavailable: 'Indisponível', fairy: 'Feérico',
  };
  function _tagLabel(t) {
    if (!t) return '';
    var key = String(t).toLowerCase();
    if (_TAG_LABELS[key]) return _TAG_LABELS[key];
    return key.replace(/_/g, ' ');
  }

  // ============================================================
  //  HELPERS — Resolução robusta de iconId vs sprite canonical
  //  Bug histórico: adapters chamavam HeraldicItems.idFromName
  //  (inexistente) e caíam num slug ingênuo que não bate com
  //  alguns IDs do sprite (ex: "Poção de Cura" → "pocao-de-cura"
  //  mas sprite tem "pocao-cura"). Centralizar aqui evita repetir
  //  fix em 3 simuladores. Sempre reusa `ic-it-*` existente —
  //  regra "Items Existentes — NUNCA recriar SVG novo".
  // ============================================================
  function _spriteHasIcon(id) {
    if (!id) return false;
    try { return !!document.getElementById(id); } catch (_) { return false; }
  }
  function _heraldicResolve(name) {
    try {
      if (window.HeraldicItems && typeof HeraldicItems.resolve === 'function') {
        var r = HeraldicItems.resolve(name);
        if (r) return r;
      }
    } catch (_) {}
    return '';
  }
  function _slugVariants(name) {
    if (!name) return [];
    var base = _slugify(name);
    if (!base) return [];
    var v = [base];
    // Remove artigos/preposições pt-br comuns ("de", "do", "da", "dos", "das", "em", "a", "o")
    var stripped = base
      .replace(/(^|-)(de|do|da|dos|das|em|a|o)-/g, '$1')
      .replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (stripped && stripped !== base) v.push(stripped);
    return v;
  }
  function _fallbackIconByName(name) {
    if (!name) return '';
    var n = String(name).toLowerCase();
    // Keywords pt-BR canonical → ic-it-base-* mais próximo visualmente.
    // Ordem importa: prefixos mais específicos primeiro.
    if (/\bespada\s+longa\b/.test(n)) return 'ic-it-base-longsword';
    if (/\bespada\s+curta\b/.test(n)) return 'ic-it-base-shortsword';
    if (/\bmontante\b/.test(n)) return 'ic-it-base-greatsword';
    if (/\bmachado\s+grande\b/.test(n)) return 'ic-it-base-greataxe';
    if (/\bmachado\b/.test(n)) return 'ic-it-base-handaxe';
    if (/\bmartelo\b/.test(n)) return 'ic-it-base-warhammer';
    if (/\barco\b/.test(n)) return 'ic-it-base-shortbow';
    if (/\bbesta\b/.test(n)) return 'ic-it-base-light-crossbow';
    if (/\badaga\b/.test(n)) return 'ic-it-base-dagger';
    if (/\bclava\b/.test(n)) return 'ic-it-base-club';
    if (/\bmaça\b/.test(n) || /\bmaca\b/.test(n)) return 'ic-it-base-mace';
    if (/\blança\b/.test(n) || /\blanca\b/.test(n)) return 'ic-it-base-spear';
    if (/\bcajado\b/.test(n) || /\bbordão\b/.test(n) || /\bbordao\b/.test(n)) return 'ic-it-base-mage-staff';
    if (/\bvarinha\b/.test(n)) return 'ic-it-base-wand';
    if (/\bescudo\b/.test(n)) return 'ic-it-base-shield-round';
    if (/\belmo\b/.test(n)) return 'ic-it-base-iron-helm';
    if (/\bbotas\b/.test(n)) return 'ic-it-base-boot';
    if (/\bcapa\b/.test(n) || /\bmanto\b/.test(n)) return 'ic-it-base-cloak';
    if (/\bcota\b.*malha/.test(n)) return 'ic-it-base-chainmail-tunic';
    if (/\bpeitoral\b|couraça|couraca/.test(n)) return 'ic-it-base-breastplate';
    if (/\barmadura\b/.test(n)) return 'ic-it-base-padded-armor';
    if (/\bpergaminho\b/.test(n)) return 'ic-it-base-scroll';
    if (/\bgrimório\b|\bgrimorio\b|\btomo\b/.test(n)) return 'ic-it-base-tome';
    if (/\bmapa\b/.test(n)) return 'ic-it-base-map';
    /* 2026-06-21 (user "poção de mana com desenho de poção de vida"): poções de
       mana/recurso NÃO podem cair no frasco vermelho de cura. Roteia mana/recurso/
       arcano pro WebP de poção de mana (azul) antes do fallback genérico. */
    if ((/\bpoção\b|\bpocao\b|\belixir\b/.test(n)) && /\bmana\b|recurso|arcan/.test(n)) return 'ic-it-base-potion-mana';
    if (/\bpoção\b|\bpocao\b/.test(n)) return 'ic-it-base-potion-vial';
    if (/\banel\b/.test(n)) return 'ic-it-base-ring-band';
    if (/\bamuleto\b|\bpingente\b/.test(n)) return 'ic-it-base-amulet';
    if (/\btocha\b/.test(n)) return 'ic-it-base-torch';
    if (/\bvela\b/.test(n)) return 'ic-it-base-candle';
    if (/\bcorda\b/.test(n)) return 'ic-it-base-rope';
    if (/\btenda\b|\bbarraca\b/.test(n)) return 'ic-it-base-tent';
    if (/\bração\b|\bracao\b|\brações\b|\bracoes\b/.test(n)) return 'ic-it-base-bag-rations';
    if (/\bpão\b|\bpao\b/.test(n)) return 'ic-it-base-bread';
    if (/\bcarne\b/.test(n)) return 'ic-it-base-meat-cooked';
    if (/\bchave\b/.test(n)) return 'ic-it-base-key';
    if (/\bosso\b|\bcrânio\b|\bcranio\b/.test(n)) return 'ic-it-base-bone';
    if (/\bgarra\b/.test(n)) return 'ic-it-base-claw';
    if (/\bpresa\b|\bdente\b/.test(n)) return 'ic-it-base-fang';
    if (/\borelha\b|\bolho\b/.test(n)) return 'ic-it-base-ear';
    if (/\bpele\b|\bcouro\b/.test(n)) return 'ic-it-base-pelt';
    if (/\berva\b/.test(n)) return 'ic-it-base-herb-leaf';
    if (/\brubi|safira|esmeralda|ametista|turquesa|jade|ônix|onix|quartzo|topázio|topazio|pérola|perola/.test(n)) return 'ic-it-base-gem-faceted';
    if (/\bgema\b|\bcristal\b/.test(n)) return 'ic-it-base-gem-faceted';
    if (/\bruna\b/.test(n)) return 'ic-it-base-rune-stone';
    if (/\bfragmento\b/.test(n)) return 'ic-it-base-rune-fragment';
    if (/\borbe\b/.test(n)) return 'ic-it-base-orb';
    if (/\bbussola\b|\bbússola\b/.test(n)) return 'ic-it-base-compass';
    if (/\bluneta\b/.test(n)) return 'ic-it-base-spyglass';
    if (/\bkit\b/.test(n)) return 'ic-it-base-lantern';
    if (/\bmochila\b|\bsaco\b/.test(n)) return 'ic-it-base-coin-pouch';
    return '';
  }
  function _fallbackIconByMeta(it) {
    var byName = _fallbackIconByName(it.name);
    if (byName && _spriteHasIcon(byName)) return byName;
    var tags = (it.tags || []).join('|').toLowerCase();
    var slot = (it.slot || '').toLowerCase();
    // Slot tem prioridade — mais específico que tag genérica
    if (slot === 'main_hand' || /\bweapon\b/.test(tags)) {
      if (/\bsimple_weapon|martial_weapon\b/.test(tags) && /\bfinesse\b/.test(tags))
        return 'ic-it-base-dagger';
      if (/\branged\b/.test(tags)) return 'ic-it-base-shortbow';
      if (/\btwo_handed\b/.test(tags)) return 'ic-it-base-greatsword';
      return 'ic-it-base-shortsword';
    }
    if (slot === 'off_hand' || /\bshield\b/.test(tags)) return 'ic-it-base-shield-round';
    if (slot === 'head') return 'ic-it-base-iron-helm';
    if (slot === 'chest' || /\barmor\b/.test(tags)) {
      if (/\bheavy_armor\b/.test(tags)) return 'ic-it-base-breastplate';
      if (/\blight_armor\b/.test(tags)) return 'ic-it-base-hide-armor';
      return 'ic-it-base-leather-chest';
    }
    if (slot === 'feet') return 'ic-it-base-boot';
    if (slot === 'hands') return 'ic-it-base-glove';
    if (slot === 'cloak') return 'ic-it-base-cloak';
    if (slot === 'ring1' || slot === 'ring2' || slot === 'ring') return 'ic-it-base-ring-band';
    if (slot === 'amulet' || slot === 'necklace') return 'ic-it-base-amulet';
    if (/\bpotion|healing\b/.test(tags)) return 'ic-it-base-potion-vial';
    if (/\bscroll\b/.test(tags)) return 'ic-it-base-scroll';
    if (/\bfood|ration\b/.test(tags)) return 'ic-it-base-bread';
    if (/\bgem|valuable\b/.test(tags)) return 'ic-it-base-gem-faceted';
    if (/\brune_fragment\b/.test(tags)) return 'ic-it-base-rune-fragment';
    if (/\brune\b/.test(tags)) return 'ic-it-base-rune-stone';
    if (/\bmap\b/.test(tags)) return 'ic-it-base-map';
    if (/\bbone|monster_part\b/.test(tags)) return 'ic-it-base-bone';
    if (/\bcamping\b/.test(tags)) return 'ic-it-base-tent';
    if (/\btool\b/.test(tags)) return 'ic-it-base-lantern';
    if (/\bconsumable\b/.test(tags)) return 'ic-it-base-potion-vial';
    return 'ic-it-base-coin-pouch';
  }
  function _resolveItemIcon(it) {
    if (!it) return 'ic-it-base-coin-pouch';
    // 1) Hint do adapter — só usa se o sprite realmente tem
    var hinted = it.iconId;
    if (hinted && _spriteHasIcon(hinted)) return hinted;
    // 2) HeraldicItems.resolve(name) — conhece o set completo de IDs
    var resolved = _heraldicResolve(it.name);
    if (resolved && _spriteHasIcon(resolved)) return resolved;
    // 3) Variantes de slug (drop "de"/"do"/"da")
    var variants = _slugVariants(it.name);
    for (var i = 0; i < variants.length; i++) {
      var alt = 'ic-it-' + variants[i];
      if (_spriteHasIcon(alt)) return alt;
    }
    // 4) Fallback por slot/tag — sempre retorna ic-it-base-* existente
    return _fallbackIconByMeta(it);
  }

  // ============================================================
  //  HELPERS — UI icons (inline, prefix vui-*)
  // ============================================================
  var UI_ICONS = {
    back: 'M10 6 L4 12 L10 18 M4 12 L20 12',
    close: 'M6 6 L18 18 M18 6 L6 18',
    check: 'M5 12 L10 17 L20 7',
    search: ':circle:10:10:6;M14.5 14.5 L20 20',
    sort: 'M4 7 L11 7 M4 12 L9 12 M4 17 L7 17;M17 5 L17 19 M14 16 L17 19 L20 16',
    filter: 'M4 5 L20 5 L14 12 L14 19 L10 17 L10 12 Z',
    backpack: ':rect:6:6:12:15;M8 6 L8 4 Q8 2 12 2 Q16 2 16 4 L16 6;:rect:8:10:8:6;:circle:12:13:1.1',
    locked: ':rect:6:11:12:9;M8 11 L8 8 Q8 4 12 4 Q16 4 16 8 L16 11;:circle:12:15:1.3',
  };
  function _uiIcon(name, size) {
    size = size || 16;
    var def = UI_ICONS[name];
    if (!def) return '';
    var parts = def.split(';');
    var inner = parts.map(function (p) {
      if (p.indexOf(':circle:') === 0) {
        var c = p.split(':'); // ['', 'circle', cx, cy, r]
        return '<circle cx="' + c[2] + '" cy="' + c[3] + '" r="' + c[4]
          + '" fill="none" stroke="currentColor" stroke-width="1.8"/>';
      }
      if (p.indexOf(':rect:') === 0) {
        var r = p.split(':');
        return '<rect x="' + r[2] + '" y="' + r[3] + '" width="' + r[4] + '" height="' + r[5]
          + '" rx="2" fill="currentColor" opacity="0.85" stroke="#3a1f08" stroke-width="0.6"/>';
      }
      return '<path d="' + p + '" stroke="currentColor" stroke-width="2" fill="none" '
        + 'stroke-linecap="round" stroke-linejoin="round"/>';
    }).join('');
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true">'
      + inner + '</svg>';
  }

  // ============================================================
  //  UTIL — escape, slugify
  // ============================================================
  function _esc(s) {
    // A1.1: delega ao escaper canônico (window.vEsc); fallback local idêntico.
    if (typeof vEsc === 'function') return vEsc(s);
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function _slugify(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
})();
