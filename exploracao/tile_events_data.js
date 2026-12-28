// valdoria-webapp/exploracao/tile_events_data.js — Sub-projeto #3 Phase A.8
// MAPA_IA: 12 tile-object types × estados (dormant/active/alerted/cleared/ruins).
//   Cada entry = { body (fallback string), script[] (PADRAO_ALDRIC narração),
//                  voiceLines{}, choices[] (com outcome_ok/_fail.ops/dungeon_combat) }.
//   _showRuntimeEvent (exploracao.html) usa script[] → _showRuntimeEventPaginated
//   (narração tipada + reveal); sem script[] cai pro fallback bodyEl.textContent.
//   2026-06-03: TODAS as 51 entries têm script[] (narração 3ª pessoa, mostre-não-conte,
//   5 sentidos; NUNCA Mestre/Narrador/DM como speaker — só narration). PADRAO_ALDRIC.
// Aliases (linha ~2247): *.active → *.dormant (compartilham objeto + script).
// Sem auto-generation — escrita manual com prosa cuidadosa em PT-BR.

window.TILE_EVENTS_DB = window.TILE_EVENTS_DB || {};

window.TILE_EVENTS_DB['orc_camp.dormant'] = {
  body: 'O acampamento está em silêncio profundo. Brasas mortas onde havia uma fogueira; lonas escuras, sem movimento. Nenhuma sentinela à vista.',
  /* PADRAO_ALDRIC v1 — narrativa AAA paginada (4-7 linhas multi-camada).
     Quando presente, _renderEncounterPopup canonical pagina automaticamente. */
  script: [
    { type: 'narration', text: 'Você se aproxima de uma clareira na orla do bosque. Um acampamento orc se estende em meia-lua entre as árvores — três tendas pretas, um totem pintado em sangue ressecado, e o vão circular de uma fogueira já consumida.' },
    { type: 'narration', text: 'O silêncio é <i>denso demais</i>. Nenhum corvo, nenhum eco de cantilena gutural — só o vento agitando lonas vazias. As cinzas no centro estão geladas há horas.' },
    { type: 'narration', text: 'Algo aconteceu aqui. Os orcs não saíram em formação — saíram <i>às pressas</i>. As pegadas confirmam: passos largos, espalhados, sem ordem.' },
    { type: 'narration', text: 'Sob a lona mais distante, um pequeno saco de couro repousa esquecido. Pelo formato, é pesado — talvez moeda, talvez algo mais. A questão é: você se atreve a vasculhar o que abandonaram?' }
  ],
  voiceLines: {
    martial:    '"Calmo demais. Algo aconteceu aqui."',
    specialist: '"Sem trilhas frescas saindo. Eles partiram, ou estão dormindo."',
    spiritual:  '"O ar cheira a derrota antiga. Algo escureceu este lugar."',
    arcane:     '"Sem auras vivas próximas. Curioso."',
    BARBARO:    '"Hmpf. Sem ninguém para esmagar."'
  },
  choices: [
    {
      id: 'investigate_camp',
      label: 'Investigar o acampamento',
      skill: 'wis', dc: 12,
      outcome_ok: {
        flavor: 'Você descobre marcas no chão: foram embora rápido. Há um pequeno saco esquecido sob uma das lonas.',
        ops: [
          { op: 'gold', delta: 8 },
          { op: 'xp', delta: 15 },
          { op: 'flag', id: 'orc_camp_investigated', scope: 'session' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Você revira tudo, mas nada de valor. Apenas trapos e cinza.',
        ops: [{ op: 'xp', delta: 3 }],
        fsm: null
      }
    },
    {
      id: 'rest_briefly',
      label: 'Descansar brevemente',
      flavor: 'Você se senta perto da fogueira morta. Por alguns minutos, o silêncio é um aliado.',
      outcome_ok: {
        flavor: 'Você recupera o fôlego. O peso da estrada cede um pouco.',
        ops: [{ op: 'hp', delta: 5 }],
        fsm: null
      }
    },
    {
      id: 'leave_quietly',
      label: 'Seguir caminho sem perturbar',
      flavor: 'Você passa sem deixar rastro. Talvez tenha sido por pouco.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['orc_camp.active'] = {
  body: 'Você espia da mata. Vultos se movem entre as tendas, fogueira crepita, banner tremula no vento. Eles ainda não viram você.',
  script: [
    { type: 'narration', text: 'Você se agacha atrás de uma fileira de samambaias densas. À frente, o acampamento orc <b>vivo</b>: lança-chamas crepitando, fumaça subindo em duas colunas, e o estandarte de osso e couro batendo contra o vento como um tambor surdo.' },
    { type: 'narration', text: 'Cinco vultos. <i>Talvez seis.</i> Um patrulha o perímetro com passos pesados, machado de duas mãos pendurado no quadril. Os outros se aglomeram ao redor da fogueira, devorando carne crua.' },
    { type: 'narration', text: 'Eles ainda não viram você. <i>Ainda.</i>' },
    { type: 'narration', text: 'A vegetação rasteira oferece cobertura ao leste — até a curva do penhasco. Por outro lado, o ângulo frontal é claro: três passos e você está dentro do círculo de luz da fogueira, lâmina contra lâmina.' },
    { type: 'narration', text: 'O coração martela. Cada decisão aqui pode terminar em sangue derramado — o seu, ou o deles. Como você quer que isso termine?' }
  ],
  voiceLines: {
    martial:    '"Cheiro de aço e suor. São poucos. Posso pegá-los."',
    specialist: '"Sentinela ao leste. Fogueira de iscas. Padrão típico."',
    spiritual:  '"Almas em sofrimento residem aqui. Hostilidade pulsa no ar."',
    arcane:     '"Resíduo arcano? Não. Apenas brutalidade pura."',
    BARBARO:    '"BONS oponentes! Bons!"',
    PALADINO:   '"Maldade declarada. Não há ambiguidade aqui."'
  },
  choices: [
    {
      id: 'sneak_left',
      label: 'Esgueirar pela esquerda',
      skill: 'dex', dc: 14,
      outcome_ok: {
        flavor: 'Você desliza pela vegetação rasteira. Ninguém viu você — e você agora vê o ângulo cego do acampamento.',
        ops: [
          { op: 'flag', id: 'flanked_orc_camp', scope: 'session' },
          { op: 'xp', delta: 10 }
        ],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Um galho estala sob seu pé. Os orcs se viram. Lança em punho!',
        ops: [{ op: 'hp', delta: -3 }],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'attack_frontal',
      label: 'Atacar de frente',
      flavor: 'Você saca a arma e avança rugindo!',
      // X-6.5.51AC (2026-05-04): dungeon_combat trigger. Antes só ops:[] (vazio) — a
      // escolha "Atacar" não iniciava combate, fazia popup fechar. Padrão canonical
      // alinhado com sentinel_post.alerted. Inimigo: orc_raider (camp ativo, regulares).
      outcome_ok: {
        ops: [{ op: 'xp', delta: 5 }],
        fsm: 'player_attack_choice',
        flavor: 'O combate começa.',
        dungeon_combat: { enemy: 'orc_raider', surprise: false }
      }
    },
    {
      id: 'parley_hunter_kid',
      label: 'Falar do garoto desaparecido',
      when: { hasFlag: 'saved_hunter_child' },
      skill: 'cha', dc: 13,
      outcome_ok: {
        flavor: 'Os orcs reconhecem a voz: "Você é o que salvou o moleque. Pode passar — desta vez."',
        ops: [
          { op: 'flag', id: 'orc_camp_negotiated', scope: 'session' },
          { op: 'xp', delta: 25 }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'Eles riem com escárnio. "Esse moleque era nosso prisioneiro, idiota."',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'retreat_unseen',
      label: 'Recuar sem ser visto',
      flavor: 'Você se afasta antes de ser percebido. Outra hora, talvez.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você recua silencioso.' }
    }
  ]
};

window.TILE_EVENTS_DB['orc_camp.alerted'] = {
  body: 'Eles viram você. Lanças apontam. Gritos guturais ecoam pela mata. Sem volta.',
  script: [
    { type: 'narration', text: 'Tarde demais. Um berro gutural rasga a clareira e ricocheteia entre os troncos — o alarme orc, agudo e animal. Cabeças se viram na sua direção; olhos amarelos encontram você entre as samambaias.' },
    { type: 'narration', text: 'Lanças de ponta enegrecida se erguem em fileira. O cheiro de couro rançoso e carne crua chega no vento. Botas pesadas batem o chão úmido, fechando o semicírculo — <i>devagar, sem pressa</i>, como quem já sabe que a presa não tem saída fácil.' },
    { type: 'narration', text: 'O coração martela contra as costelas. A mata densa ainda murmura uma promessa de fuga ao leste, mas os orcs também a conhecem. <b>Não há mais volta</b> — só o que vem a seguir.' }
  ],
  voiceLines: {
    martial:    '"Que venham!"',
    specialist: '"Tarde demais para furtividade. Posições defensivas."',
    spiritual:  '"Se a luta é inevitável, que seja com honra."',
    arcane:     '"Vou precisar de magia."',
    BARBARO:    '"AGORA SIM!"'
  },
  choices: [
    {
      id: 'fight',
      label: 'Lutar até o fim',
      flavor: 'Você firma os pés e enfrenta o cerco.',
      // X-6.5.51AC (2026-05-04): dungeon_combat trigger. Antes só ops:[] (vazio).
      // Estado alerted = orcs já preparados pra luta — orc_warrior (variante mais
      // resistente que orc_raider) representa essa vantagem dos defensores.
      outcome_ok: {
        ops: [{ op: 'xp', delta: 8 }],
        fsm: 'combat_won',
        flavor: 'Que comece a luta!',
        dungeon_combat: { enemy: 'orc_warrior', surprise: false }
      }
    },
    {
      id: 'flee_combat',
      label: 'Fugir pela mata densa',
      skill: 'dex', dc: 15,
      outcome_ok: {
        flavor: 'Você desaparece entre as árvores. As pegadas se perdem. Eles desistem.',
        ops: [{ op: 'xp', delta: 8 }],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Eles são mais rápidos do que pareciam. Uma flecha encontra seu ombro.',
        ops: [{ op: 'hp', delta: -6 }],
        fsm: null
      }
    },
    {
      id: 'parley_alerted',
      label: 'Tentar falar (Diplomacia)',
      skill: 'cha', dc: 18,
      outcome_ok: {
        flavor: 'Surpreendentemente, o líder ergue a mão. "Fale rápido, andarilho."',
        ops: [
          { op: 'flag', id: 'orc_camp_diplomacy_active', scope: 'session' },
          { op: 'xp', delta: 30 }
        ],
        fsm: 'retreat_choice'
      },
      outcome_fail: {
        flavor: 'O líder cospe no chão. "Palavras não salvam você aqui."',
        ops: [],
        fsm: null
      }
    }
  ]
};

window.TILE_EVENTS_DB['orc_camp.cleared'] = {
  body: 'O acampamento agora é silêncio. Corpos onde antes havia guarda. A fogueira reduzida a cinzas. Há despojos no chão.',
  script: [
    { type: 'narration', text: 'O silêncio depois da luta tem um peso próprio. A fogueira que crepitava agora é um olho de cinza fria, e a fumaça fina sobe reta — não há vento que a agite. As tendas pretas pendem rasgadas.' },
    { type: 'narration', text: 'Onde havia guarda, há vultos imóveis sobre a terra batida. O cheiro de ferro e suor ainda paira, denso. Aqui e ali, despojos repousam ao alcance: um saco de couro, uma lâmina largada, o brilho fosco de moeda entre as folhas.' },
    { type: 'narration', text: 'O bosque parece prender a respiração, esperando ver o que você fará com o que sobrou. <i>Saquear, investigar — ou seguir e deixar os mortos em paz.</i>' }
  ],
  voiceLines: {
    martial:    '"Limpo. O que sobrou é meu."',
    specialist: '"Cuidado com armadilhas. Sempre cuidado."',
    spiritual:  '"Que descansem. Mesmo os malvados merecem repouso."',
    arcane:     '"O resíduo está se dissipando. Mais cinco minutos e tudo desvanece."',
    PALADINO:   '"Que a paz finalmente os encontre."'
  },
  choices: [
    {
      id: 'loot_camp',
      label: 'Saquear despojos',
      skill: 'wis', dc: 10,
      outcome_ok: {
        flavor: 'Você encontra um saco com 25 Valdoritas, comida seca e uma adaga rúnica.',
        ops: [
          { op: 'gold', delta: 25 },
          { op: 'item', id: 'rusty_dagger' },
          { op: 'flag', id: 'orc_camp_looted', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Você acha apenas trapos e cinza. Levou tempo demais.',
        ops: [{ op: 'exh', delta: 1 }],
        fsm: 'loot_picked'
      }
    },
    {
      id: 'search_clues',
      label: 'Procurar pistas (Investigação)',
      skill: 'int', dc: 13,
      outcome_ok: {
        flavor: 'Você encontra um mapa rasgado: marca uma fortaleza maior ao norte.',
        ops: [
          { op: 'xp', delta: 20 },
          { op: 'flag', id: 'orc_fortress_lead', scope: 'pc' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Nada coerente. Apenas registros do dia-a-dia.',
        ops: [{ op: 'xp', delta: 3 }],
        fsm: null
      }
    },
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você deixa o lugar para trás.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['orc_camp.ruins'] = {
  body: 'O tempo cobriu tudo. Estrutura desabada, musgo invadindo, ossos antigos. Nada útil aqui — só lembranças.',
  script: [
    { type: 'narration', text: 'O que foi acampamento agora é cicatriz na floresta. Estacas tombadas apodrecem sob um manto de musgo verde-escuro; o totem outrora pintado de sangue está rachado, devolvido lentamente à terra.' },
    { type: 'narration', text: 'Ossos antigos espalham-se entre as raízes, alvejados pelo tempo e pela chuva. Nada se move além de insetos e do farfalhar das folhas. <i>Quem lutou e morreu aqui já não tem nome.</i>' },
    { type: 'narration', text: 'Há uma quietude grave neste lugar — o tipo de silêncio que convida à contemplação, mas não oferece nada de valor. Apenas a memória de violências esquecidas.' }
  ],
  voiceLines: {
    martial:    '"Pó."',
    specialist: '"Anos. Nada para colher."',
    spiritual:  '"Que descansem em paz, finalmente."',
    arcane:     '"Qualquer magia que existiu aqui já se dissipou."'
  },
  choices: [
    {
      id: 'ponder',
      label: 'Refletir sobre o passado',
      flavor: 'Você fica em silêncio um momento, contemplando a passagem do tempo.',
      outcome_ok: {
        flavor: 'Algo no ar traz clareza a você — sabedoria silenciosa que ficará com você.',
        ops: [{ op: 'xp', delta: 5 }],
        fsm: null
      }
    },
    {
      id: 'leave_ruins',
      label: 'Sair (nada aqui)',
      flavor: 'Não há mais nada de valor. Você prossegue.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

// =============================================================================
//  forgotten_chest — Tesouro abandonado (Phase B.1, family: loot)
// =============================================================================

window.TILE_EVENTS_DB['forgotten_chest.dormant'] = {
  body: 'Um baú de madeira escurecida pelo tempo descansa sob raízes retorcidas. Cadeado intacto, mas a tampa parece ceder à pressão certa.',
  script: [
    { type: 'narration', text: 'Sob a sombra de um carvalho ancião, raízes nodosas envolvem um baú esquecido pelo mundo. A madeira é negra de umidade, as ferragens cobertas de musgo verde-prateado.' },
    { type: 'narration', text: 'Quem deixou isto aqui? <i>Há quanto tempo?</i> O cadeado de bronze, embora intacto, traz a marca de quem viajou muito — um pequeno selo gasto, ilegível.' },
    { type: 'narration', text: 'O baú parece chamar — uma promessa silenciosa contra o silêncio do bosque. Mas todo tesouro abandonado tem dono. <i>Vivo ou morto.</i>' },
    { type: 'narration', text: 'Você se ajoelha. As raízes formaram um abraço protetor sobre o baú. O ar é úmido, perfumado de cogumelo e madeira em decomposição. Algo aqui aguarda há muito tempo.' }
  ],
  voiceLines: {
    martial:    '"Madeira velha. Não vai resistir."',
    specialist: '"Cadeado simples. Posso abrir limpo."',
    spiritual:  '"Quem deixou isso aqui talvez ainda volte."',
    arcane:     '"Sem aura mágica. Apenas riqueza esquecida."'
  },
  choices: [
    {
      id: 'pick_lock',
      label: 'Forçar a fechadura (Furtividade)',
      skill: 'sleight', dc: 13,
      outcome_ok: {
        flavor: 'A fechadura cede com um clique satisfatório. Dentro: 35 Valdoritas, uma poção e um anel rúnico.',
        ops: [
          { op: 'gold', delta: 35 },
          { op: 'item', id: 'healing_potion' },
          { op: 'flag', id: 'forgotten_chest_opened', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'A fechadura prende. Você quebra a gazua e fica com as mãos doloridas.',
        ops: [{ op: 'hp', delta: -2 }],
        fsm: null
      }
    },
    {
      id: 'force_open',
      label: 'Quebrar à força (Atletismo)',
      skill: 'athletics', dc: 11,
      outcome_ok: {
        flavor: 'Você esmaga a tampa. Conteúdo intacto: 25 Valdoritas e ração seca.',
        ops: [
          { op: 'gold', delta: 25 },
          { op: 'flag', id: 'forgotten_chest_opened', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'A madeira racha mas a tampa segura. Você só consegue ferir a mão.',
        ops: [{ op: 'hp', delta: -3 }],
        fsm: null
      }
    },
    {
      id: 'leave_chest',
      label: 'Deixar como está',
      flavor: 'Talvez seja propriedade de alguém. Você prossegue.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['forgotten_chest.cleared'] = {
  body: 'O baú está aberto, vazio. Pedaços do conteúdo espalhados ao redor — você já o saqueou antes.',
  script: [
    { type: 'narration', text: 'O baú jaz de tampa aberta sob o carvalho, a boca escancarada para o céu como se ainda esperasse algo. As raízes continuam abraçadas à madeira escura, indiferentes ao fato de já não guardarem segredo algum.' },
    { type: 'narration', text: 'Lascas e farpas espalham-se em volta — vestígios da sua própria passagem por aqui. O cheiro de musgo e madeira úmida permanece. <i>Você já levou o que valia.</i>' },
    { type: 'narration', text: 'Ainda assim, baús viajados às vezes escondem fundos falsos e bolsos esquecidos. Um olhar mais atento, com calma, talvez revele o que a pressa anterior deixou para trás.' }
  ],
  voiceLines: {
    martial:    '"Já peguei o que valia."',
    specialist: '"Eu mesmo deixei essa carcaça aqui."',
    spiritual:  '"O passado segue passando."',
    arcane:     '"Sem nada arcano. Sem nada útil."'
  },
  choices: [
    {
      id: 'inspect_again',
      label: 'Revistar com calma',
      skill: 'investigation', dc: 14,
      outcome_ok: {
        flavor: 'No fundo do baú, sob madeira solta: uma chave pequena de bronze.',
        ops: [
          { op: 'xp', delta: 10 },
          { op: 'flag', id: 'bronze_key_found', scope: 'pc' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Apenas farpas e poeira. Nada de valor escondido.',
        ops: [{ op: 'xp', delta: 2 }],
        fsm: null
      }
    },
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você se afasta do baú vazio.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['forgotten_chest.ruins'] = {
  body: 'Restos de madeira apodrecida no chão. Foi um baú, há muito tempo.',
  script: [
    { type: 'narration', text: 'Tábuas escuras e quebradiças jazem caídas entre as raízes, devolvidas à terra que as gerou. Ferragens enferrujadas marcam onde antes houve dobradiças e fechadura.' },
    { type: 'narration', text: 'O que quer que isto guardasse já se foi há muito — para ratos, para o tempo, ou para mãos mais ligeiras que as suas. <i>Restou apenas a forma esquecida de um baú.</i>' }
  ],
  voiceLines: {
    martial:    '"Tarde demais."',
    specialist: '"Ratos pegaram o que sobrou."',
    spiritual:  '"O tempo é o ladrão silencioso."',
    arcane:     '"Pó. Nada mais."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Continuar caminhando',
      flavor: 'Não há nada a fazer aqui.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

// =============================================================================
//  tripwire_trap — Armadilha de fio (Phase B.2, family: hazard)
// =============================================================================

window.TILE_EVENTS_DB['tripwire_trap.dormant'] = {
  body: 'Um fio fino estendido entre duas árvores na altura do tornozelo. Mal visível. Liga-se a um mecanismo escondido na folhagem.',
  script: [
    { type: 'narration', text: 'A trilha à frente parece limpa — até a luz incidir num ângulo certo e revelar um brilho tênue na altura do tornozelo. Um fio, fino como teia, estendido entre duas árvores e tenso como corda de alaúde.' },
    { type: 'narration', text: 'Os olhos seguem o fio até a folhagem do lado direito, onde algo se esconde sob galhos cuidadosamente arranjados — a forma curva de um arco armado, talvez, ou o dente de aço de uma cilada. Quem montou isto entende de presa e paciência.' },
    { type: 'narration', text: 'Um passo descuidado e o silvo viria <i>antes</i> do som. Mas o fio está ali, exposto à sua atenção, e isso muda tudo: desarmá-lo, transpô-lo, ou contornar pela mata.' }
  ],
  voiceLines: {
    martial:    '"Cilada de caçador. Posso passar com cuidado."',
    specialist: '"Vejo a tensão do fio. Posso desarmar isto."',
    spiritual:  '"Quem armou isto não tinha boas intenções."',
    arcane:     '"Mecanismo simples — sem magia, só metal e madeira."'
  },
  choices: [
    {
      id: 'disarm_trap',
      label: 'Desarmar a armadilha (Furtividade)',
      skill: 'sleight', dc: 14,
      outcome_ok: {
        flavor: 'Você corta o fio com precisão. O mecanismo cai inerte. Você recolhe o gatilho e algumas pontas de flecha.',
        ops: [
          { op: 'xp', delta: 20 },
          { op: 'flag', id: 'tripwire_disarmed', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'O fio escapa entre seus dedos. SNAP! Flechas voam dos arbustos.',
        ops: [{ op: 'hp', delta: -8 }],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'step_carefully',
      label: 'Passar por cima com cuidado (Acrobacia)',
      skill: 'acrobatics', dc: 12,
      outcome_ok: {
        flavor: 'Você mede o passo e cruza por cima do fio sem tocá-lo.',
        ops: [{ op: 'xp', delta: 8 }],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Seu pé toca o fio. Flechas disparam dos arbustos!',
        ops: [{ op: 'hp', delta: -10 }],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'detour',
      label: 'Contornar pela mata',
      flavor: 'Você dá uma volta longa pela vegetação densa. Seguro, mas demorado.',
      outcome_ok: {
        flavor: 'Você desvia da armadilha. Cansaço extra na rota.',
        ops: [{ op: 'exh', delta: 1 }],
        fsm: null
      }
    }
  ]
};

window.TILE_EVENTS_DB['tripwire_trap.cleared'] = {
  body: 'O fio está cortado, o mecanismo desativado. Um caminho seguro agora.',
  script: [
    { type: 'narration', text: 'O fio pende frouxo entre as árvores, cortado limpo — obra da sua própria mão. Na folhagem ao lado, o mecanismo jaz inerte, mola distendida, dente de aço desarmado.' },
    { type: 'narration', text: 'A trilha está aberta e segura agora. Onde antes havia tensão silenciosa, há apenas o farfalhar tranquilo das folhas. <i>Você pode passar sem temer o silvo.</i>' }
  ],
  voiceLines: {
    martial:    '"Limpo. Próximo viajante deve a mim."',
    specialist: '"Trabalho bem feito."',
    spiritual:  '"Algumas vidas serão poupadas por isto."',
    arcane:     '"Trivial."'
  },
  choices: [
    {
      id: 'pass_through',
      label: 'Passar pela rota livre',
      flavor: 'Você atravessa sem incidentes.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['tripwire_trap.ruins'] = {
  body: 'Fragmentos de uma armadilha enferrujada espalhados pelo chão. Não funciona mais — o tempo a desativou.',
  script: [
    { type: 'narration', text: 'Pedaços de metal corroído jazem semienterrados na trilha — uma mola partida, restos de um gatilho tomado pela ferrugem alaranjada. O fio há muito apodreceu e se desfez.' },
    { type: 'narration', text: 'A cilada que um dia espreitou aqui rendeu-se ao inimigo que vence todos: o tempo. <i>Inofensiva agora, apenas sucata sob as folhas.</i>' }
  ],
  voiceLines: {
    martial:    '"Velha demais pra machucar alguém."',
    specialist: '"Mal feita. O ferrugem fez o resto."',
    spiritual:  '"Quem a armou já se foi há muito."',
    arcane:     '"Ferro morto. Sem ameaça."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Continuar caminhando',
      flavor: 'Você passa sem dar atenção.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

// =============================================================================
//  runestone — Pedra rúnica (Phase B.3, family: sagrado)
// =============================================================================

window.TILE_EVENTS_DB['runestone.dormant'] = {
  body: 'Uma pedra ereta com runas gravadas pulsa fracamente. As linhas formam um padrão antigo — quem o gravou já não vive mais.',
  script: [
    { type: 'narration', text: 'No centro de uma clareira coberta de líquens prateados, uma pedra ereta de quatro metros se ergue contra o céu. Suas faces estão cobertas de glifos profundamente entalhados — runas que <b>não pertencem</b> a nenhuma língua viva.' },
    { type: 'narration', text: 'Você toca a superfície. Está <i>fria</i> além do natural — um frio antigo, como pedra retirada das profundezas da terra. As linhas pulsam fracamente, lentas, no ritmo de um coração que dorme.' },
    { type: 'narration', text: 'Algo aqui ainda <i>respira</i> — uma magia esquecida pelo mundo, mas não por si mesma. Diz-se entre os druidas que a terra escuta estas pedras, e que elas guardam memória além da carne.' },
    { type: 'narration', text: 'Há quem afirme que tais marcos foram erguidos pelos primeiros conclaves do Sul, antes da fundação dos reinos atuais. Tocar uma destas pedras pode despertar algo — bênção, maldição, ou apenas eco. Você decide se vale o risco.' }
  ],
  voiceLines: {
    martial:    '"Uma pedra. Símbolos estranhos."',
    specialist: '"Marca de fronteira ou aviso. Talvez ambos."',
    spiritual:  '"Há uma presença aqui. Antiga, mas desperta."',
    arcane:     '"Esta runa ainda canta. Magia residual viva."',
    MAGO:       '"Glifo de Eldrik, do Conclave do Sul. Raríssimo."',
    DRUIDA:     '"A pedra fala com a terra. Eu posso ouvi-la."'
  },
  choices: [
    {
      id: 'study_runes',
      label: 'Estudar as runas (Arcanismo)',
      skill: 'arcana', dc: 14,
      outcome_ok: {
        flavor: 'As runas se revelam a você: instruções de proteção contra mortos-vivos. Você grava o conhecimento.',
        ops: [
          { op: 'xp', delta: 30 },
          { op: 'flag', id: 'runestone_protection_learned', scope: 'pc' }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'Os símbolos resistem ao seu olhar. Apenas dor de cabeça.',
        ops: [{ op: 'mp', delta: -2 }],
        fsm: null
      }
    },
    {
      id: 'pray_runes',
      label: 'Rezar diante da pedra (Religião)',
      skill: 'religion', dc: 12,
      outcome_ok: {
        flavor: 'Você se ajoelha. A pedra responde com calor suave. Você se sente revigorado.',
        ops: [
          { op: 'hp', delta: 8 },
          { op: 'mp', delta: 4 },
          { op: 'flag', id: 'runestone_blessed', scope: 'session' }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'Você sussurra preces, mas a pedra permanece indiferente.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'inspect_marco_stone',
      label: 'Examinar entalhes de fronteira (História)',
      skill: 'history', dc: 11,
      outcome_ok: {
        flavor: 'Você descobre runas da fundação de Valdoria: a pedra é um antigo Marco territorial fincado por batedores a cada hora de marcha. Num nicho da base, você resgata uma Placa do Marco Primordial!',
        ops: [
          { op: 'xp', delta: 25 },
          { op: 'item', id: 'Placa do Marco Primordial' },
          { op: 'flag', id: 'found_marco_relic', scope: 'pc' }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'O musgo grosso impede a leitura completa, mas você reconhece o entalhe da flor-de-lis de Valdoria.',
        ops: [{ op: 'xp', delta: 5 }],
        fsm: null
      }
    },
    {
      id: 'leave_runestone',
      label: 'Seguir respeitosamente',
      flavor: 'Você baixa a cabeça e prossegue.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['runestone.active'] = {
  body: 'A pedra brilha forte agora. Energia arcana se condensa ao seu redor — alguém ou algo a despertou recentemente.',
  script: [
    { type: 'narration', text: 'O monólito de pedra cinzenta arde de dentro para fora. Veios de luz azul-prateada serpenteiam pelos sulcos das runas, pulsando num ritmo lento — como uma respiração que não deveria existir em rocha.' },
    { type: 'narration', text: 'O ar à volta zumbe, denso e elétrico; os pelos dos braços se eriçam, e há um gosto metálico na boca. Folhas próximas tremem sem vento, atraídas e repelidas pela energia que se condensa. Algo despertou esta pedra <i>há pouco tempo</i>.' },
    { type: 'narration', text: 'O poder transborda em ondas quase visíveis. Aproximar-se é tentar segurar relâmpago nas mãos: a magia pode fluir através de você — <b>ou engolir você por inteiro</b>.' }
  ],
  voiceLines: {
    martial:    '"Algo há aí dentro. Não gosto."',
    specialist: '"Recém ativada. Não estava assim antes."',
    spiritual:  '"Um espírito desperta. Cuidado."',
    arcane:     '"A magia transborda. Posso canalizar — ou ser engolido."',
    BARDO:      '"Esta pedra quer cantar. Quer me ouvir."'
  },
  choices: [
    {
      id: 'channel_power',
      label: 'Canalizar o poder (Arcanismo)',
      skill: 'arcana', dc: 16,
      outcome_ok: {
        flavor: 'A energia flui através de você. Você absorve uma faísca — temporariamente, sua magia transborda.',
        ops: [
          { op: 'mp', delta: 12 },
          { op: 'xp', delta: 25 },
          { op: 'flag', id: 'runestone_channeled', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'A energia repele você. Você cai para trás, atordoado.',
        ops: [
          { op: 'hp', delta: -5 },
          { op: 'mp', delta: -3 }
        ],
        fsm: null
      }
    },
    {
      id: 'observe_silence',
      label: 'Observar em silêncio',
      flavor: 'Você se afasta e contempla. A pedra eventualmente acalma.',
      outcome_ok: {
        flavor: 'Algo no ato de observar ensina você. Você não saberia explicar o quê — mas ficou.',
        ops: [{ op: 'xp', delta: 10 }],
        fsm: 'player_proximity'
      }
    },
    {
      id: 'flee_arcane',
      label: 'Recuar — magia é imprevisível',
      flavor: 'Você se afasta antes que algo aconteça.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['runestone.cleared'] = {
  body: 'A pedra agora é apenas pedra. Sem brilho, sem zumbido — algo a esvaziou. Resta a forma, sem o poder.',
  script: [
    { type: 'narration', text: 'O monólito está apagado. As runas que pulsavam em azul agora são apenas sulcos frios na pedra cinzenta, e o zumbido elétrico cedeu lugar ao silêncio comum do bosque.' },
    { type: 'narration', text: 'Algo drenou esta pedra até a casca — restou a forma sem a alma. Sob os dedos, a superfície ainda guarda um resíduo fino, pó esbranquiçado nos vincos das marcas. <i>Sussurro do poder que um dia houve aqui.</i>' }
  ],
  voiceLines: {
    martial:    '"Pedra comum agora."',
    specialist: '"Foi drenada. Quem fez isso?"',
    spiritual:  '"O espírito partiu. Que descanse."',
    arcane:     '"Cinza arcana. Triste."'
  },
  choices: [
    {
      id: 'recover_dust',
      label: 'Recolher pó arcano (Arcanismo)',
      skill: 'arcana', dc: 11,
      outcome_ok: {
        flavor: 'Você raspa traços de pó arcano da superfície. Suficiente para um componente.',
        ops: [
          { op: 'item', id: 'arcane_dust' },
          { op: 'xp', delta: 8 }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'O pó se desfaz nos seus dedos. Nada utilizável.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você toca a pedra fria uma última vez e parte.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['runestone.ruins'] = {
  body: 'A pedra está partida ao meio. Os símbolos quebrados não significam mais nada.',
  script: [
    { type: 'narration', text: 'O monólito jaz partido ao meio, as duas metades caídas em ângulos opostos como um osso quebrado. A fenda é limpa demais para ser obra do tempo — alguém golpeou esta pedra <i>de propósito</i>.' },
    { type: 'narration', text: 'As runas que percorriam a superfície foram riscadas e estilhaçadas, os símbolos rompidos no meio de cada traço. O conhecimento que guardavam dispersou-se com os fragmentos. <i>O que quer que isto significasse, perdeu-se para sempre.</i>' }
  ],
  voiceLines: {
    martial:    '"Vandalismo. Ou guerra."',
    specialist: '"Foi quebrada de propósito. Símbolos riscados."',
    spiritual:  '"Profanação. Que pena."',
    arcane:     '"O conhecimento se perdeu para sempre."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Não há nada a fazer.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  fresh_tracks — Pegadas frescas (Phase B.4, family: vivo)
// =============================================================================

window.TILE_EVENTS_DB['fresh_tracks.dormant'] = {
  body: 'Pegadas profundas no barro úmido. Recentes — talvez horas atrás. Algo grande passou por aqui.',
  script: [
    { type: 'narration', text: 'Você se ajoelha à beira do caminho lamacento. Pegadas profundas mordem a terra macia — quatro patas, garras visíveis, peso considerável. <i>Algo grande</i> passou por aqui.' },
    { type: 'narration', text: 'A umidade não secou nas bordas. Talvez três horas. Talvez menos. O cheiro úmido de pelo molhado ainda paira no ar, misturado com algo metálico — <b>sangue</b>.' },
    { type: 'narration', text: 'A criatura está ferida — cada gota traça uma linha sobre o caminho. Para um caçador habilidoso, é uma trilha clara. Para um inocente, é apenas <i>aviso</i>.' },
    { type: 'narration', text: 'O rastro segue mata adentro, em direção a uma elevação rochosa. Vento sussurra entre os pinheiros. O que você decidir agora pode terminar com troféu, com cura, ou com uma fera enraivecida cobrando sua dívida.' }
  ],
  voiceLines: {
    martial:    '"Algo grande. Posso seguir e pegá-lo."',
    specialist: '"Quatro patas. Animal selvagem, não humanoide."',
    spiritual:  '"Uma criatura solitária. Cuidado."',
    arcane:     '"Sem aura mágica. Mortal comum, mas grande."',
    PATRULHEIRO: '"Urso pardo, macho jovem. Ferido — uma das pegadas tem sangue."'
  },
  choices: [
    {
      id: 'follow_tracks',
      label: 'Seguir as pegadas (Sobrevivência)',
      skill: 'survival', dc: 13,
      outcome_ok: {
        // 2026-04-27 USER RULE: removido "por xp" (referência técnica quebra
        // imersão) + adicionado chain real pra escolher caçar/poupar/curar.
        // Padrão AAA tipo BG3/Pathfinder/Witcher 3 — encontro com criatura
        // ferida exige decisão moral, não apenas FINALIZAR.
        flavor: 'Você segue o rastro até uma clareira sob a luz filtrada das árvores. O urso pardo está deitado de lado, ofegante. Tem uma flecha quebrada cravada no flanco esquerdo, e o sangue escuro mancha o pelo. Os olhos encaram você — não com fúria, mas com cansaço. Ainda é perigoso. Ainda é um urso.',
        ops: [
          { op: 'flag', id: 'fresh_tracks_followed', scope: 'session' }
        ],
        fsm: 'player_proximity',
        chain: {
          id: 'fresh_tracks.bear_encounter',
          title: 'PEGADAS FRESCAS',
          body: 'O urso ergue a cabeça com esforço, observando seus passos. Em alguns segundos ele decide se reage ou cede. Você decide primeiro.',
          choices: [
            {
              id: 'fresh_tracks_hunt',
              label: 'Abater rápido — golpe certeiro',
              skill: 'str', dc: 10,
              outcome_ok: {
                flavor: 'Você se aproxima em silêncio e desfere o golpe. O urso solta um rosnado curto e tomba sem agonia desnecessária. Você recolhe pele, gordura e carne — recursos que valem em qualquer vilarejo. A clareira fica em silêncio outra vez.',
                ops: [
                  { op: 'xp', delta: 25 },
                  { op: 'gold', delta: 12 },
                  { op: 'flag', id: 'fresh_tracks_hunted', scope: 'pc' }
                ]
              },
              outcome_fail: {
                flavor: 'O golpe sai mal calculado e o urso reage. Mesmo ferido, derruba você com a pata antes de sucumbir. Você sente as costelas reclamarem — e o gosto amargo de uma caça malfeita.',
                ops: [
                  { op: 'hp', delta: -8 },
                  { op: 'xp', delta: 10 },
                  { op: 'flag', id: 'fresh_tracks_hunted', scope: 'pc' }
                ]
              }
            },
            {
              id: 'fresh_tracks_heal',
              label: 'Tentar curar a fera (Medicina)',
              skill: 'medicine', dc: 14,
              outcome_ok: {
                flavor: 'Você se aproxima com cautela. O urso permite. Arranca a flecha quebrada num movimento firme, aplica o que tem de erva e tecido limpo, e recua devagar. O animal encara você por um longo segundo — um juramento mudo — e desaparece nas árvores.',
                ops: [
                  { op: 'xp', delta: 30 },
                  { op: 'flag', id: 'fresh_tracks_healed', scope: 'pc' }
                ]
              },
              outcome_fail: {
                flavor: 'O urso se assusta com a aproximação e ataca antes de você explicar gesto algum. Você consegue se afastar mas leva um corte profundo no braço. O animal cambaleia floresta adentro, mais ferido ainda do que antes.',
                ops: [
                  { op: 'hp', delta: -6 },
                  { op: 'xp', delta: 5 },
                  { op: 'flag', id: 'fresh_tracks_healed_failed', scope: 'pc' }
                ]
              }
            },
            {
              id: 'fresh_tracks_spare',
              label: 'Recuar — deixar a fera viver',
              flavor: 'Você não tira o olho do urso enquanto recua. Ele observa você de volta, imóvel. Quando você cruza o limite da clareira, o animal baixa a cabeça e fecha os olhos — exausto, mas vivo. Algo se firma dentro de você.',
              outcome_ok: {
                flavor: 'Você não tira o olho do urso enquanto recua. Ele observa você de volta, imóvel. Quando você cruza o limite da clareira, o animal baixa a cabeça e fecha os olhos — exausto, mas vivo. Algo se firma dentro de você.',
                ops: [
                  { op: 'xp', delta: 18 },
                  { op: 'flag', id: 'fresh_tracks_spared', scope: 'pc' }
                ]
              }
            }
          ]
        }
      },
      outcome_fail: {
        flavor: 'Você perde o rastro entre raízes e samambaias. A floresta engole as pegadas. Cansaço e frustração — pelo menos a floresta não traiu você de propósito.',
        ops: [{ op: 'exh', delta: 1 }],
        fsm: null
      }
    },
    {
      id: 'analyze_tracks',
      label: 'Analisar a fundo (Natureza)',
      skill: 'nature', dc: 12,
      outcome_ok: {
        flavor: 'Você identifica a espécie e a direção. Conhecimento útil para rotas seguras.',
        ops: [
          { op: 'xp', delta: 12 },
          { op: 'flag', id: 'fresh_tracks_analyzed', scope: 'pc' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Você não consegue ler bem o rastro.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'avoid_tracks',
      label: 'Mudar de rota — evitar a fera',
      flavor: 'Você se afasta cuidadosamente.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue por outro caminho.' }
    }
  ]
};

window.TILE_EVENTS_DB['fresh_tracks.cleared'] = {
  body: 'As pegadas foram seguidas e exploradas. Nada mais a aprender aqui.',
  script: [
    { type: 'narration', text: 'As marcas no barro continuam ali, fundas e nítidas, mas você já as leu de ponta a ponta. Para onde levavam, você descobriu; o que diziam, você ouviu.' },
    { type: 'narration', text: 'O rastro esfriou de propósito investigativo — resta apenas o registro de uma passagem que já não guarda surpresa. <i>O caminho à frente é o que importa agora.</i>' }
  ],
  voiceLines: {
    martial:    '"Já segui. Próximo passo."',
    specialist: '"Rastro frio agora."',
    spiritual:  '"O caminho seguiu seu curso."',
    arcane:     '"Memória apenas."'
  },
  choices: [
    {
      id: 'leave_cleared',
      label: 'Continuar caminho',
      flavor: 'Você prossegue.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['fresh_tracks.ruins'] = {
  body: 'O barro secou e as pegadas viraram cicatrizes secas no chão. Velhas demais para ler.',
  script: [
    { type: 'narration', text: 'O barro que um dia recebeu aquelas patas endureceu sob o sol, e as pegadas viraram cicatrizes rachadas no chão ressecado. As bordas desmoronaram; a profundidade se perdeu.' },
    { type: 'narration', text: 'O que passou por aqui já está longe — semanas, talvez uma estação inteira. Não há rastro vivo a seguir, apenas a impressão fóssil de um movimento antigo. <i>Terra é só terra agora.</i>' }
  ],
  voiceLines: {
    martial:    '"Tempo demais."',
    specialist: '"Sem leitura possível."',
    spiritual:  '"Quem passou já partiu."',
    arcane:     '"Apenas terra agora."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa sem parar.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  sentinel_post — Posto de Sentinela (Phase B.5, family: vigia)
// =============================================================================

window.TILE_EVENTS_DB['sentinel_post.dormant'] = {
  // 2026-04-27 USER FIX: enriched AAA — múltiplas choices + chains após falhas.
  // User reportou: "POSTO SENTINELA tem só um teste de dados e uma frase de
  // resultado... precisamos da imersividade AAA, onde estão os eventos com
  // consequência e mais diálogos?"
  body: 'Uma torre baixa de pedra cinzenta se ergue à beira do caminho — quatro metros de altura, sem porta visível. Janela estreita virada para a estrada, fenestrada como olho que dorme. A chaminé está fria. Cinzas pretas espalhadas no parapeito sugerem que alguém apagou o fogo às pressas. No chão, junto à parede oeste, marcas de bota — pesadas, recentes, mas vão da torre PARA o bosque. Quem estava aqui partiu rápido.',
  script: [
    { type: 'narration', text: 'Uma torre baixa de pedra cinzenta se ergue à beira do caminho — quatro metros de altura, sem porta visível. Apenas uma fenda estreita voltada para a estrada, como um <i>olho que dorme</i>.' },
    { type: 'narration', text: 'A chaminé está fria há horas. No parapeito, cinzas pretas — alguém apagou o fogo <b>às pressas</b>. Junto à parede oeste, marcas de bota: pesadas, recentes, mas saindo da torre <i>em direção ao bosque</i>.' },
    { type: 'narration', text: 'Quem montava guarda aqui partiu correndo. A pergunta paira sobre as cinzas: <i>do que estavam fugindo?</i>' },
    { type: 'narration', text: 'O silêncio é solene. Você poderia subir, investigar a fenda, ou seguir as pegadas mata adentro. Cada caminho promete respostas — e talvez perigos próprios.' }
  ],
  voiceLines: {
    martial:    '"Saíram apressados. Algo os assustou."',
    specialist: '"As cinzas ainda têm forma — apagaram há menos de doze horas."',
    spiritual:  '"O lugar carrega medo recente. O posto foi traído pelos próprios que jurou proteger."',
    arcane:     '"Sem auras vivas, mas há resíduo de magia menor — proteção, talvez, ou alarme rompido."',
    BARBARO:    '"Pulem fora antes da luta. Covardes."',
    PATRULHEIRO: '"Marcas de três pessoas, uma ferida. Foram pra noroeste, pra mata espessa."'
  },
  choices: [
    {
      id: 'climb_post',
      label: 'Escalar a torre (Atletismo)',
      skill: 'athletics', dc: 12,
      outcome_ok: {
        flavor: 'Você sobe pela parede, encontrando saliências entre as pedras irregulares. Pela janela: um banco virado, papéis pisoteados, e um sino de bronze pendurado num gancho de ferro. Há sangue seco na soleira da janela, lado de dentro — alguém saiu por ali, ferido. Você guarda a localização do sino — pode ser útil mais tarde para chamar reforços, ou para evitar que outros o façam.',
        ops: [
          { op: 'xp', delta: 18 },
          { op: 'flag', id: 'sentinel_bell_known', scope: 'pc' },
          { op: 'flag', id: 'sentinel_bloodtrail', scope: 'session' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'A pedra está úmida do orvalho da madrugada. Seu pé escorrega no terceiro apoio e você cai de costas no chão — joelho ralado, fôlego fora. Mas ao se levantar você nota algo que não viu antes: uma pequena fenda na base da torre, na parede oeste. Parece ter sido aberta às pressas. Talvez quem estava lá fugiu por ali.',
        ops: [{ op: 'hp', delta: -3 }],
        chain: {
          id: 'sentinel_climb_failed_chain',
          body: 'A fenda é estreita — caberia uma pessoa esguia, mas com esforço. Vinhas mortas penduram da abertura. Você decide o que fazer agora.',
          choices: [
            {
              id: 'squeeze_through',
              label: 'Espremer-se pela fenda (Acrobacia)',
              skill: 'acrobatics', dc: 13,
              outcome_ok: {
                flavor: 'Você se contorce de lado e desliza pela fenda — frio e estreito. Dentro, o posto guarda uma mochila esquecida: alguém pretendia voltar mas não conseguiu. Há rações, um pequeno bolso de moedas e um diário com letras tremidas: "se eu não voltar até a lua nova, levem isto a Valdoria. Eles SABEM."',
                ops: [
                  { op: 'gold', delta: 18 },
                  { op: 'item', id: 'rations' },
                  { op: 'xp', delta: 22 },
                  { op: 'flag', id: 'sentinel_diary_found', scope: 'pc' }
                ],
                fsm: null
              },
              outcome_fail: {
                flavor: 'Você fica preso pelos ombros — vinhas mortas se prendem em sua mochila. Após um minuto de luta silenciosa, recua, com cortes nos braços e a dignidade ferida.',
                ops: [{ op: 'hp', delta: -2 }],
                fsm: null
              }
            },
            {
              id: 'follow_tracks',
              label: 'Seguir as marcas para a mata (Sobrevivência)',
              skill: 'survival', dc: 12,
              outcome_ok: {
                flavor: 'As marcas levam a um pequeno acampamento abandonado a 200 passos. Restos de uma fogueira urgente — alguém esquentou água e partiu. Você encontra um cantil meio cheio e uma faca de prata caída entre folhas — claramente derrubada na fuga.',
                ops: [
                  { op: 'gold', delta: 8 },
                  { op: 'item', id: 'silver_dagger' },
                  { op: 'xp', delta: 16 }
                ],
                fsm: null
              },
              outcome_fail: {
                flavor: 'As pegadas se perdem entre folhas e raízes — o solo tem muita matéria solta. Você gasta meia hora rastreando até admitir que perdeu o rastro. Pelo menos sabe a direção: noroeste.',
                ops: [
                  { op: 'flag', id: 'sentinel_tracks_lost', scope: 'session' },
                  { op: 'xp', delta: 5 }
                ],
                fsm: null
              }
            },
            {
              id: 'abandon_climb',
              label: 'Recuar e seguir caminho',
              flavor: 'Sua perna ainda dói. Melhor não insistir.',
              outcome_ok: { ops: [], fsm: null, flavor: 'Você se afasta cuidadosamente, deixando a torre para trás.' }
            }
          ]
        }
      }
    },
    {
      id: 'investigate_perimeter',
      label: 'Vasculhar o perímetro (Investigação)',
      skill: 'investigation', dc: 13,
      outcome_ok: {
        flavor: 'Você circula a torre observando o chão, paredes, telhado. Encontra: (a) uma flecha quebrada cravada na pedra, com pena negra — mercenários do Norte; (b) um pequeno saco de couro escondido sob um arbusto, contendo moedas; (c) marcas no telhado sugerem que algo grande pousou ali — talvez um animal grande ou um humano caindo de cima.',
        ops: [
          { op: 'gold', delta: 12 },
          { op: 'xp', delta: 15 },
          { op: 'flag', id: 'sentinel_norte_arrows', scope: 'pc' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Você encontra apenas pegadas comuns e um pedaço de pano rasgado preso em um galho — nada conclusivo. Algo aconteceu aqui, mas você não consegue ler a história.',
        ops: [{ op: 'xp', delta: 4 }],
        chain: {
          id: 'sentinel_investigate_failed_chain',
          body: 'Você fica olhando o pano rasgado entre os galhos. É lã grossa, tingida de azul-escuro — um uniforme ou capa. Pode tentar encontrar mais pistas, ou seguir.',
          choices: [
            {
              id: 'second_look',
              label: 'Examinar o pano com cuidado (Percepção)',
              skill: 'perception', dc: 14,
              outcome_ok: {
                flavor: 'Há um pequeno bordado na orla — o brasão da Guarda de Valdoria. Quem usou isso era da capital. E foi puxado com violência — a costura está rasgada, não cortada.',
                ops: [
                  { op: 'xp', delta: 12 },
                  { op: 'flag', id: 'sentinel_valdoria_guard', scope: 'pc' }
                ],
                fsm: null
              },
              outcome_fail: {
                flavor: 'Pano comum. Você abandona a tentativa.',
                ops: [],
                fsm: null
              }
            },
            {
              id: 'leave_after_investigate',
              label: 'Continuar viagem',
              flavor: 'Você prossegue, com as perguntas guardadas.',
              outcome_ok: { ops: [], fsm: null, flavor: 'Você se afasta.' }
            }
          ]
        }
      }
    },
    {
      id: 'rest_at_post',
      label: 'Descansar à sombra do posto',
      flavor: 'Você se senta apoiado contra a pedra. Por alguns minutos, o silêncio é seu único companheiro.',
      outcome_ok: {
        flavor: 'O descanso é breve mas reparador. Você recupera o fôlego, e o silêncio do posto dá tempo a você para pensar — talvez houvesse algo importante aqui.',
        ops: [{ op: 'hp', delta: 4 }],
        fsm: null
      }
    },
    {
      id: 'leave_post',
      label: 'Seguir caminho sem se demorar',
      flavor: 'Você passa rapidamente, sem chamar atenção. O posto dorme atrás de você.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue, e a torre desaparece entre as árvores.' }
    }
  ]
};

window.TILE_EVENTS_DB['sentinel_post.active'] = {
  body: 'Fumaça sobe da chaminé. Uma silhueta se move pela janela — alguém vigia. Os olhos passam pela estrada.',
  script: [
    { type: 'narration', text: 'Adiante, uma torre de pedra atarracada vigia a curva da estrada. Um fio de fumaça sobe da chaminé, dobrando-se preguiçoso no ar frio — sinal de que o posto está ocupado.' },
    { type: 'narration', text: 'Atrás da janela estreita, uma silhueta se move com a regularidade de quem cumpre vigília: passos lentos, uma pausa, os olhos varrendo a estrada de ponta a ponta. O brilho fosco de uma besta acompanha o movimento das mãos.' },
    { type: 'narration', text: 'Ainda há sombra suficiente na orla da mata para passar despercebido — <i>se os pés forem leves</i>. Ou você pode caminhar à vista, mãos longe das armas, e tentar a palavra antes do aço.' }
  ],
  voiceLines: {
    martial:    '"Sentinela armada. Cuidado."',
    specialist: '"Apenas um vigia. Posso passar de noite."',
    spiritual:  '"Cumpre seu dever. Talvez possa ser convencido."',
    arcane:     '"Mortal armado. Sem suporte arcano."'
  },
  choices: [
    {
      id: 'sneak_past',
      label: 'Passar furtivamente (Furtividade)',
      skill: 'stealth', dc: 14,
      outcome_ok: {
        flavor: 'Você espreita pela mata e cruza o ponto cego do vigia.',
        ops: [{ op: 'xp', delta: 15 }],
        fsm: 'sneak_success'
      },
      // 2026-04-27 USER RULE: chain de decisão após falha — sentinela
      // detectou e ordenou identificação. Player precisa decidir: render-se,
      // tentar persuadir, fugir, ou atacar primeiro. Padrão BG3/Pathfinder.
      outcome_fail: {
        flavor: 'O sentinela avista você. "Pare! Identifique-se!" A besta dele já está apontada na sua direção — o gatilho a centímetros do dedo dele.',
        ops: [],
        fsm: 'player_attack_choice',
        chain: {
          id: 'sentinel_post.spotted',
          title: 'POSTO DE SENTINELA',
          body: 'A besta do sentinela aponta firme. Ele espera resposta — qualquer movimento errado e a flecha sai. Você decide.',
          choices: [
            {
              id: 'sentinel_surrender',
              label: 'Render-se e identificar-se (Persuasão)',
              skill: 'persuasion', dc: 13,
              outcome_ok: {
                flavor: 'Você ergue as mãos lentamente, fala devagar — nome, motivo, destino. O vigia escuta sem baixar a besta. Quando termina, ele acena com a cabeça e abaixa a arma. "Passe. Mas a próxima patrulha pode não ser tão tolerante."',
                ops: [
                  { op: 'xp', delta: 12 },
                  { op: 'flag', id: 'sentinel_identified', scope: 'session' }
                ]
              },
              outcome_fail: {
                flavor: 'Sua voz tropeça nas palavras erradas. O sentinela não acredita na história. "Espião." Ele atira primeiro — você consegue se desviar mas leva um corte na lateral.',
                ops: [{ op: 'hp', delta: -6 }, { op: 'xp', delta: 5 }]
              }
            },
            {
              id: 'sentinel_run',
              label: 'Correr para a mata (Atletismo)',
              skill: 'athletics', dc: 12,
              outcome_ok: {
                flavor: 'Você gira em silêncio e mergulha entre as árvores antes que ele possa apontar. Ouve o som da besta sendo recarregada — mas você já desapareceu.',
                ops: [{ op: 'xp', delta: 8 }]
              },
              outcome_fail: {
                flavor: 'Sua bota escorrega numa raiz. A flecha alcança você no ombro com um silvo seco. Você ainda chega na mata, mas marcado.',
                ops: [{ op: 'hp', delta: -8 }]
              }
            },
            {
              id: 'sentinel_attack',
              label: 'Atacar primeiro — força bruta',
              outcome_ok: {
                flavor: 'Você fecha distância antes que o gatilho seja puxado. A besta dispara num arco que passa por cima do seu ombro. O combate começa de frente, sem hesitação.',
                ops: [],
                combat: { enemy_id: 'bandit', enemy_count: 1 }
              }
            }
          ]
        }
      }
    },
    {
      id: 'parley_sentinel',
      label: 'Aproximar-se e falar (Persuasão)',
      skill: 'persuasion', dc: 12,
      outcome_ok: {
        flavor: 'O vigia escuta sua história. "Passe. Mas não me obrigue a explicar isso ao capitão."',
        ops: [
          { op: 'xp', delta: 18 },
          { op: 'flag', id: 'sentinel_friendly', scope: 'session' }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'Ele ergue a besta. "Não se aproxime mais." Os olhos dele não piscam — cada passo seu agora é peso de morte calculada.',
        ops: [],
        fsm: null,
        chain: {
          id: 'sentinel_post.parley_failed',
          title: 'POSTO DE SENTINELA',
          body: 'O sentinela mantém a mira firme. Você está dentro do alcance, sem escudo. O que decide?',
          choices: [
            {
              id: 'sentinel_back_off',
              label: 'Recuar lentamente — sem virar as costas',
              outcome_ok: {
                flavor: 'Você ergue as mãos vazias e dá passos para trás, devagar, mantendo o olhar nele. Ele observa você até a mata engolir sua silhueta. A besta nunca abaixou — mas também nunca disparou.',
                ops: []
              }
            },
            {
              id: 'sentinel_force_through',
              label: 'Forçar passagem — atacar de surpresa',
              outcome_ok: {
                flavor: 'Você se atira para frente. A besta dispara mas a flecha passa de raspão. Vocês dois se enfrentam ali mesmo.',
                ops: [],
                combat: { enemy_id: 'bandit', enemy_count: 1 }
              }
            }
          ]
        }
      }
    },
    {
      id: 'retreat_post',
      label: 'Recuar — outra rota',
      flavor: 'Você se afasta antes de ser visto.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você desvia.' }
    }
  ]
};

window.TILE_EVENTS_DB['sentinel_post.cleared'] = {
  body: 'O posto está vazio agora. O sentinela partiu — ou foi removido. Você pode descansar brevemente aqui.',
  script: [
    { type: 'narration', text: 'A torre está em silêncio. A chaminé não fumega mais, e a janela estreita emoldura apenas penumbra vazia. O sentinela partiu — por vontade própria, ou removido por quem veio antes de você.' },
    { type: 'narration', text: 'Pela porta entreaberta, vê-se um catre dobrado, um banco e a frieza tranquila da pedra. O posto oferece o que todo posto oferece a quem passa: sombra, abrigo e um momento de fôlego. <i>Um descanso curto cairia bem.</i>' }
  ],
  voiceLines: {
    martial:    '"Posto livre. Útil pra um descanso."',
    specialist: '"Pelo menos a vista é boa."',
    spiritual:  '"Que descanse, onde quer que esteja."',
    arcane:     '"Lugar agora seguro."'
  },
  choices: [
    {
      id: 'short_rest',
      label: 'Descanso curto (5 min)',
      flavor: 'Você fecha os olhos por um momento.',
      outcome_ok: {
        flavor: 'Você recupera o fôlego — e algo da chama interior também volta. A pausa valeu.',
        ops: [
          { op: 'hp', delta: 5 },
          { op: 'mp', delta: 2 }
        ],
        fsm: null
      }
    },
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você sai pela porta e segue adiante.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['sentinel_post.ruins'] = {
  body: 'A torre está desabada. Apenas uma pilha de pedras restou — quem viveu aqui foi esquecido pelo tempo.',
  script: [
    { type: 'narration', text: 'A torre de vigília desmoronou sobre si mesma. Onde havia parede e janela, resta apenas um amontoado de pedras musgosas, costuradas por raízes e líquen cinzento.' },
    { type: 'narration', text: 'Não há como dizer se foi guerra ou simples abandono — o tempo apaga as duas coisas do mesmo jeito. Quem montou guarda aqui, vigiando estradas que talvez já não existam, foi esquecido há gerações. <i>Só o monte de pedras lembra que houve alguém.</i>' }
  ],
  voiceLines: {
    martial:    '"Foi guerra ou tempo?"',
    specialist: '"Tempo. Anos."',
    spiritual:  '"Que descansem em paz."',
    arcane:     '"Pedra fria, memória apagada."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você deixa as ruínas para trás.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  broken_tower — Torre Fendida (Phase B.6, family: ruinas)
// =============================================================================

window.TILE_EVENTS_DB['broken_tower.dormant'] = {
  body: 'Uma torre alta partida ao meio. As pedras superiores caíram, criando uma rampa improvisada até o que sobrou da plataforma.',
  script: [
    { type: 'narration', text: 'A torre se ergue rachada como um <i>dente partido</i> contra o céu. Metade superior despencou em algum cataclismo esquecido — pedras enormes formam uma rampa caótica até a plataforma residual.' },
    { type: 'narration', text: 'Hera cresceu sobre os escombros, abraçando o que restou. Aves de rapina giram em volta da abertura — sinal de que algo se aninhou no alto. Talvez seguro. Talvez não.' },
    { type: 'narration', text: 'Do topo, a vista alcança o horizonte em todas as direções. Mas a subida testa o equilíbrio — e o que quer que more lá em cima pode não receber visitas com gentileza.' },
    { type: 'narration', text: 'Resíduos antigos cintilam fracamente entre as fendas — fragmentos de cristal, talvez. Quem ergueu esta torre carregava poder, e o que jaz nas ruínas pode ainda valer um teste de coragem.' }
  ],
  voiceLines: {
    martial:    '"Torre quebrada. Ainda há altura útil."',
    specialist: '"Vista privilegiada do alto. Vale subir."',
    spiritual:  '"Quem morava aqui pereceu."',
    arcane:     '"Magia residual no topo. Vale investigar."'
  },
  choices: [
    {
      id: 'climb_top',
      label: 'Escalar até o topo (Atletismo)',
      skill: 'athletics', dc: 14,
      outcome_ok: {
        flavor: 'Você alcança a plataforma. A vista revela um caminho oculto na floresta — um atalho.',
        ops: [
          { op: 'xp', delta: 25 },
          { op: 'flag', id: 'forest_shortcut_known', scope: 'pc' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Uma pedra cede sob seu pé. Você cai e bate o ombro.',
        ops: [{ op: 'hp', delta: -6 }],
        fsm: null
      }
    },
    {
      id: 'search_rubble',
      label: 'Vasculhar o entulho (Investigação)',
      skill: 'investigation', dc: 12,
      outcome_ok: {
        flavor: 'Você encontra um diário antigo enterrado entre as pedras. Páginas frágeis, mas legíveis.',
        ops: [
          { op: 'xp', delta: 15 },
          { op: 'flag', id: 'tower_diary_found', scope: 'pc' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Apenas pedras e poeira.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'leave_tower',
      label: 'Seguir caminho',
      flavor: 'Você prossegue sem investigar.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['broken_tower.cleared'] = {
  body: 'Você já explorou esta torre. Resta apenas o esqueleto da estrutura.',
  script: [
    { type: 'narration', text: 'A torre fendida ergue-se onde a deixou, mas já não guarda mistério. Você subiu a rampa de pedras, vasculhou a plataforma, recolheu o que havia — restou o esqueleto cinzento da estrutura contra o céu.' },
    { type: 'narration', text: 'As aves de rapina voltaram aos seus ninhos no alto, indiferentes. O vento assobia pelas fendas como sempre fez. <i>Nada de novo a colher aqui.</i>' }
  ],
  voiceLines: {
    martial:    '"Já esvaziei aqui."',
    specialist: '"Mais nada útil."',
    spiritual:  '"O passado descansou."',
    arcane:     '"Sem nova informação."'
  },
  choices: [
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['broken_tower.ruins'] = {
  body: 'Apenas alicerces submersos sob musgo e raízes. Era torre, num passado distante.',
  script: [
    { type: 'narration', text: 'Mal se reconhece que houve torre aqui. Os alicerces afundaram na terra, submersos sob um lençol de musgo espesso e raízes que rasgam as últimas pedras quadradas.' },
    { type: 'narration', text: 'O contorno da fundação ainda se adivinha sob a vegetação — um anel de pedra devolvido ao chão de onde veio. <i>Num passado distante demais para nomes, alguém olhou o horizonte daqui.</i>' }
  ],
  voiceLines: {
    martial:    '"Pó."',
    specialist: '"Total devolução à terra."',
    spiritual:  '"Que descansem."',
    arcane:     '"Memória apagada do tempo."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa por cima dos alicerces.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  bandit_camp — Acampamento de Bandidos (Phase B.7, family: camp)
// =============================================================================

window.TILE_EVENTS_DB['bandit_camp.dormant'] = {
  body: 'Acampamento abandonado às pressas. Tendas torpes, fogueira morta, pegadas confusas para todos os lados.',
  script: [
    { type: 'narration', text: 'Quatro tendas malfeitas circulam uma fogueira apagada. O cenário é de <b>fuga</b>: tigelas viradas, mantos largados no chão, uma bota solitária fincada na lama.' },
    { type: 'narration', text: 'As cinzas estão frias, mas o cheiro de bacon queimado ainda persiste. Pegadas saem em direções diferentes — sem ordem, sem comando. Quem dormia aqui foi <i>surpreendido</i>.' },
    { type: 'narration', text: 'Bandidos não fogem da própria sombra. O que quer que tenha aparecido aqui foi <i>pior</i> do que eles — e talvez ainda esteja por perto.' },
    { type: 'narration', text: 'Mas onde há fuga apressada, há também tesouros esquecidos. Dependendo da sua audácia, este acampamento pode render moedas — ou atrair de volta o que afugentou seus donos.' }
  ],
  voiceLines: {
    martial:    '"Foram assustados ou rolaram em pânico."',
    specialist: '"Padrão de fuga. Algo os pegou de surpresa."',
    spiritual:  '"O medo paira no ar."',
    arcane:     '"Sem residual mágico. Mortais comuns."'
  },
  choices: [
    {
      id: 'investigate_bandit',
      label: 'Investigar o acampamento',
      skill: 'investigation', dc: 11,
      outcome_ok: {
        flavor: 'Você encontra um saco esquecido com 18 Valdoritas e uma adaga.',
        ops: [
          { op: 'gold', delta: 18 },
          { op: 'item', id: 'rusty_dagger' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Apenas trapos e migalhas.',
        ops: [{ op: 'xp', delta: 2 }],
        fsm: null
      }
    },
    {
      id: 'rest_bandit',
      label: 'Descansar entre as tendas',
      flavor: 'Você se acomoda, vigilante.',
      outcome_ok: {
        flavor: 'Algumas horas de sono leve — uma orelha sempre acordada. O corpo agradece o pouco que pôde.',
        ops: [{ op: 'hp', delta: 5 }],
        fsm: null
      }
    },
    {
      id: 'leave_bandit',
      label: 'Seguir caminho',
      flavor: 'Você não confia neste lugar.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['bandit_camp.active'] = {
  body: 'Bandidos riem em torno da fogueira, contando moedas roubadas. Quatro deles, dois com bestas. Não viram você ainda.',
  script: [
    { type: 'narration', text: 'Da orla da mata, você os vê antes de ser visto. Quatro bandidos rodeiam uma fogueira crepitante, gargalhadas roucas misturadas ao tinir de moedas sendo contadas sobre um pano sujo.' },
    { type: 'narration', text: 'Dois deles têm bestas apoiadas ao alcance da mão; os outros, facas cravadas no chão entre os pés. O cheiro de fumaça e bebida barata viaja no ar. Eles riem alto demais — <i>confiantes, descuidados</i> — e ainda não notaram sua presença.' },
    { type: 'narration', text: 'O flanco direito do acampamento mergulha em sombra, ponto cego para quem fita o fogo. <i>Ali</i> mora a escolha: esgueirar-se, cair sobre eles antes do primeiro grito, ou recuar e deixá-los com o que roubaram.' }
  ],
  voiceLines: {
    martial:    '"Quatro contra um. Justo."',
    specialist: '"Dois bestas — flanco direito é cego."',
    spiritual:  '"Roubadores. Que paguem suas dívidas."',
    arcane:     '"Posso desarmá-los com sono mágico."',
    LADINO:     '"Conheço esse grupo — gangue do Caolho."'
  },
  choices: [
    {
      id: 'sneak_bandit',
      label: 'Esgueirar pelo flanco (Furtividade)',
      skill: 'stealth', dc: 14,
      outcome_ok: {
        flavor: 'Você passa pelo lado cego sem ser visto.',
        ops: [{ op: 'xp', delta: 15 }],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Um bandido ouve você. "Quem está aí?!"',
        ops: [],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'attack_bandit',
      label: 'Atacar de surpresa',
      flavor: 'Você saca a arma e ataca!',
      // X-6.5.51AC (2026-05-04): dungeon_combat trigger + surprise=true (vantagem
      // do agressor — bandidos não esperavam, perdem 1° turno). Antes ops:[] (vazio).
      outcome_ok: {
        ops: [{ op: 'xp', delta: 5 }],
        fsm: 'player_attack_choice',
        flavor: 'O combate começa.',
        dungeon_combat: { enemy: 'bandit', surprise: true }
      }
    },
    {
      id: 'parley_bandit',
      label: 'Tentar negociar (Intimidação)',
      skill: 'intimidation', dc: 15,
      outcome_ok: {
        flavor: 'Sua presença os intimida. Eles entregam metade do espólio a você para sumir.',
        ops: [
          { op: 'gold', delta: 22 },
          { op: 'flag', id: 'bandit_intimidated', scope: 'session' }
        ],
        fsm: 'retreat_choice'
      },
      outcome_fail: {
        flavor: 'Eles riem. "Que coragem inútil."',
        ops: [],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'retreat_bandit',
      label: 'Recuar silenciosamente',
      flavor: 'Você se afasta sem ser percebido.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você desvia.' }
    }
  ]
};

window.TILE_EVENTS_DB['bandit_camp.alerted'] = {
  body: 'Eles viram você. Saques sacam armas — facas, bestas, ódio.',
  script: [
    { type: 'narration', text: 'O riso morre de uma vez. Quatro pares de olhos se cravam em você, e a moeda contada rola esquecida na poeira. <i>Eles viram.</i>' },
    { type: 'narration', text: 'Facas saltam do chão para as mãos; uma besta range ao ser engatilhada, depois outra. O ar enche-se de ódio fácil de quem vive de tomar o que é dos outros — e agora enxerga em você presa ou ameaça.' },
    { type: 'narration', text: 'A mata densa ainda promete fuga, mas eles fecham distância depressa. <b>Aço ou fuga</b> — a estrada não dá terceira opção.' }
  ],
  voiceLines: {
    martial:    '"Sem volta agora."',
    specialist: '"Vou pelos pontos cegos."',
    spiritual:  '"Que assim seja."',
    arcane:     '"Magia primeiro."'
  },
  choices: [
    {
      id: 'fight_bandit',
      label: 'Lutar',
      flavor: 'Você firma a posição.',
      // X-6.5.51AC (2026-05-04): dungeon_combat trigger. Bandidos alerta = sem surpresa.
      outcome_ok: {
        ops: [{ op: 'xp', delta: 5 }],
        fsm: 'combat_won',
        flavor: 'Combate inicia.',
        dungeon_combat: { enemy: 'bandit', surprise: false }
      }
    },
    {
      id: 'flee_bandit',
      label: 'Fugir',
      skill: 'acrobatics', dc: 14,
      outcome_ok: {
        flavor: 'Você desaparece pela mata. Eles desistem.',
        ops: [],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Um deles alcança você. Você leva uma facada nas costas.',
        ops: [{ op: 'hp', delta: -8 }],
        fsm: null
      }
    }
  ]
};

window.TILE_EVENTS_DB['bandit_camp.cleared'] = {
  body: 'Os bandidos foram derrotados ou fugiram. Os despojos estão por toda parte.',
  script: [
    { type: 'narration', text: 'O acampamento está vencido. A fogueira ainda fumega fraco, mas os que riam em volta dela já não riem — caídos, ou dispersos pela mata em fuga desordenada.' },
    { type: 'narration', text: 'Os despojos espalham-se por toda parte: uma faca largada, um saco entreaberto derramando moedas, tendas reviradas na pressa. O fruto de assaltos a viajantes está agora ao alcance de quem tiver estômago para vasculhar.' },
    { type: 'narration', text: 'O bosque retoma seus sons normais — pássaros, vento, o estalar da fogueira moribunda. <i>Resta decidir o que fazer com o que sobrou.</i>' }
  ],
  voiceLines: {
    martial:    '"Limpo. Tomarei o que merecer."',
    specialist: '"Inventário rápido."',
    spiritual:  '"Que aprendam com a derrota."',
    arcane:     '"Menos uma ameaça no mundo."'
  },
  choices: [
    {
      id: 'loot_bandit',
      label: 'Saquear o acampamento',
      skill: 'investigation', dc: 10,
      outcome_ok: {
        flavor: 'Você encontra 30 Valdoritas, dois punhais e provisões.',
        ops: [
          { op: 'gold', delta: 30 },
          { op: 'item', id: 'rusty_dagger' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Os bandidos foram cuidadosos com o esconderijo. Pouco resta.',
        ops: [{ op: 'gold', delta: 8 }],
        fsm: 'loot_picked'
      }
    },
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você prossegue.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['bandit_camp.ruins'] = {
  body: 'Restos de tendas há muito decompostas. Ossos antigos. Foi acampamento, há anos.',
  script: [
    { type: 'narration', text: 'Trapos esfarrapados pendem de estacas tortas — o que restou de tendas há muito apodrecidas. A fogueira não passa de uma mancha escura e fria na terra, coberta de folhas secas.' },
    { type: 'narration', text: 'Ossos antigos jazem entre os escombros, branqueados pelo sol e pela chuva de muitas estações. Quem acampou aqui — bandido ou vítima — não deixou nome, apenas a poeira. <i>Há anos que o vento é o único morador.</i>' }
  ],
  voiceLines: {
    martial:    '"Velho demais."',
    specialist: '"Sem nada a colher."',
    spiritual:  '"Que descansem."',
    arcane:     '"Pó."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  hunter_camp — Acampamento de Caçadores (Phase B.8, family: camp)
// =============================================================================

window.TILE_EVENTS_DB['hunter_camp.dormant'] = {
  body: 'Acampamento de caçadores em silêncio. Couros estendidos para secar, fogueira fria, sem sinal recente de uso.',
  script: [
    { type: 'narration', text: 'Em uma clareira protegida por pinheiros antigos, três tendas pequenas e bem-feitas formam um triângulo. Couros estão pendurados para secar — pele de cervo, raposa, javali — todos curados com competência.' },
    { type: 'narration', text: 'A fogueira está coberta com pedras chatas: <i>técnica de caçador</i>, mantém calor sem fumaça delatora. Mas as cinzas embaixo já não são mornas. Há horas saíram em busca de presa.' },
    { type: 'narration', text: 'Estes são caçadores de verdade — não bandidos. Vivem da floresta e respeitam quem respeita. Aproximação calma é recebida com hospitalidade. Roubo é respondido com flechas <i>antes do silvo</i>.' },
    { type: 'narration', text: 'Você poderia esperá-los, deixar uma oferenda em sinal de paz, ou seguir adiante respeitosamente. O que escolher revela seu caráter — e a floresta sempre se lembra.' }
  ],
  voiceLines: {
    martial:    '"Saíram pra caçar. Talvez voltem."',
    specialist: '"Padrão típico. Acampamento de duas semanas."',
    spiritual:  '"Vivem em harmonia com a mata."',
    arcane:     '"Mortais simples. Sem ameaça."'
  },
  choices: [
    {
      id: 'investigate_hunter',
      label: 'Investigar respeitosamente',
      skill: 'survival', dc: 11,
      outcome_ok: {
        flavor: 'Você encontra um pote com geleia de frutas e rações secas — o suficiente para fortalecer a marcha.',
        ops: [
          { op: 'item', id: 'travel_rations' },
          { op: 'flag', id: 'hunter_camp_visited', scope: 'pc' }
        ],
        fsm: null
      },
      outcome_fail: {
        flavor: 'Você sente o olhar invisível dos caçadores ausentes. Melhor sair.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'leave_hunter',
      label: 'Sair sem perturbar',
      flavor: 'Você passa em silêncio.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['hunter_camp.active'] = {
  body: 'Três caçadores afiam facas em volta da fogueira. Um cervo recém abatido pendurado próximo. Eles avistam você — neutros até agora.',
  script: [
    { type: 'narration', text: 'Três caçadores ocupam a clareira, sentados em volta de uma fogueira honesta de lenha seca. Facas longas raspam pedras de amolar num ritmo constante — o som metálico e paciente de quem vive da lâmina afiada.' },
    { type: 'narration', text: 'Um cervo recém-abatido pende de um galho próximo, ainda gotejando, e o cheiro de couro e sangue fresco mistura-se à fumaça. Os três param o que fazem ao notá-lo: olhares firmes, sem hostilidade — mas sem convite. <i>Neutros, calculando.</i>' },
    { type: 'narration', text: 'Estes são caçadores de verdade, não salteadores. Recebem com hospitalidade quem chega em paz e respondem com flecha quem chega com mão leve. <i>O tom dos próximos instantes depende inteiramente de você.</i>' }
  ],
  voiceLines: {
    martial:    '"Caçadores. Não são ameaça se tratados bem."',
    specialist: '"Posso aprender com eles. Boa sina."',
    spiritual:  '"Estão em paz com a terra."',
    arcane:     '"Mortais simples — sem hostilidade."'
  },
  choices: [
    {
      id: 'parley_hunter',
      label: 'Cumprimentar respeitosamente (Persuasão)',
      skill: 'persuasion', dc: 11,
      outcome_ok: {
        flavor: 'Eles recebem você. "Sentem-se. Há carne pra todos." Você ouve histórias e ganha conhecimento da floresta.',
        ops: [
          { op: 'xp', delta: 20 },
          { op: 'hp', delta: 6 },
          { op: 'flag', id: 'hunter_friendly', scope: 'pc' }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'Eles continuam neutros. "Passe sem incidentes."',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'trade_hunter',
      label: 'Tentar comércio',
      flavor: 'Você oferece moedas por suprimentos.',
      outcome_ok: {
        flavor: 'Eles aceitam — você gasta 12 Valdoritas e ganha rações.',
        ops: [
          { op: 'gold', delta: -12 },
          { op: 'item', id: 'travel_rations' }
        ],
        fsm: null
      }
    },
    {
      id: 'leave_hunter_active',
      label: 'Seguir caminho',
      flavor: 'Você os cumprimenta com a cabeça e passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['hunter_camp.alerted'] = {
  body: 'Eles ergueram os arcos. Você os ofendeu, ameaçou ou foi confundido com inimigo.',
  script: [
    { type: 'narration', text: 'A hospitalidade evaporou. Três arcos estão erguidos, flechas encostadas nas faces, as cordas tensas até o limite. Os caçadores não piscam — apontam para o seu peito com a calma de quem nunca erra o alvo.' },
    { type: 'narration', text: 'Algo deu errado: uma palavra mal colocada, um gesto interpretado como ameaça, ou simplesmente o azar de ser confundido com inimigo. <i>O cheiro do cervo abatido ali perto lembra exatamente o que essas mãos fazem com presa.</i>' },
    { type: 'narration', text: 'Um movimento brusco e três flechas voam. Resta o fio da navalha entre as opções: <b>pedir perdão, sacar o aço, ou correr</b> antes que as cordas se soltem.' }
  ],
  voiceLines: {
    martial:    '"Como cheguei a este ponto..."',
    specialist: '"Posso recuar — não vale a luta."',
    spiritual:  '"Lamentável. Não desejo mal a eles."',
    arcane:     '"Pode-se desarmá-los sem dano."'
  },
  choices: [
    {
      id: 'apologize_hunter',
      label: 'Pedir perdão (Persuasão)',
      skill: 'persuasion', dc: 16,
      outcome_ok: {
        flavor: 'Eles abaixam os arcos. "Vá em paz. E não volte."',
        ops: [{ op: 'xp', delta: 12 }],
        fsm: 'retreat_choice'
      },
      outcome_fail: {
        flavor: 'Uma flecha passa raspando.',
        ops: [{ op: 'hp', delta: -4 }],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'fight_hunter',
      label: 'Lutar',
      flavor: 'Você ataca.',
      // X-6.5.51AC (2026-05-04): dungeon_combat trigger. Caçadores hostis ≈ bandit
      // mecanicamente (humano com arco, AC 12, HP 11) — reusa entry existente.
      outcome_ok: {
        ops: [{ op: 'xp', delta: 5 }],
        fsm: 'combat_won',
        flavor: 'Combate inicia.',
        dungeon_combat: { enemy: 'bandit', surprise: false }
      }
    },
    {
      id: 'flee_hunter',
      label: 'Fugir',
      skill: 'dex', dc: 12,
      outcome_ok: {
        flavor: 'Você corre pela mata e escapa.',
        ops: [],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Uma flecha encontra seu ombro.',
        ops: [{ op: 'hp', delta: -5 }],
        fsm: null
      }
    }
  ]
};

window.TILE_EVENTS_DB['hunter_camp.cleared'] = {
  body: 'O acampamento agora silente — os caçadores foram embora ou caíram. Algumas coisas restam.',
  script: [
    { type: 'narration', text: 'A clareira repousa em silêncio. As facas que raspavam pedra calaram-se; a fogueira é só um círculo de cinza morna. Os caçadores partiram — seguindo a caça para longe, ou tombados onde estavam.' },
    { type: 'narration', text: 'Couros ainda pendem nas estruturas de secagem, e provisões restam dobradas com o cuidado de quem respeita o próprio ofício. <i>Há suprimentos úteis aqui</i> — para quem souber tomá-los como um viajante de boa fé, e não como abutre.' }
  ],
  voiceLines: {
    martial:    '"Que descansem. Se levarei algo, é com respeito."',
    specialist: '"Provisões valiosas aqui."',
    spiritual:  '"Que a floresta os acolha."',
    arcane:     '"Sem energia residual. Apenas memória."'
  },
  choices: [
    {
      id: 'loot_respectful',
      label: 'Coletar suprimentos com respeito',
      flavor: 'Você toma apenas o necessário.',
      outcome_ok: {
        flavor: 'Algumas moedas, rações que ainda servem — você toma apenas o que viajante de boa fé toma. Um momento de silêncio, e segue.',
        ops: [
          { op: 'gold', delta: 15 },
          { op: 'item', id: 'travel_rations' },
          { op: 'xp', delta: 10 }
        ],
        fsm: 'loot_picked'
      }
    },
    {
      id: 'leave_cleared',
      label: 'Sair em silêncio',
      flavor: 'Você baixa a cabeça e parte.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['hunter_camp.ruins'] = {
  body: 'Restos antigos de couros e ossos. Foi acampamento, faz tempo.',
  script: [
    { type: 'narration', text: 'Couros endurecidos e quebradiços pendem de estruturas tombadas, e ossos de caça antiga espalham-se pela terra, alvejados pelo tempo. As estacas de secagem inclinam-se, vencidas pelo peso das estações.' },
    { type: 'narration', text: 'Foi acampamento de caçadores, faz muito. Eles seguiram em frente — para outra mata, ou para o silêncio definitivo. <i>Só os restos curtidos pela intempérie sabem dizer que houve vida aqui.</i>' }
  ],
  voiceLines: {
    martial:    '"Tempo demais."',
    specialist: '"Sem rastros vivos."',
    spiritual:  '"Eles partiram em paz."',
    arcane:     '"Cinza apenas."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  caravan_camp — Caravana Mercante (Phase B.9, family: camp)
// =============================================================================

window.TILE_EVENTS_DB['caravan_camp.active'] = {
  body: 'Uma caravana mercante descansa. Carroças cobertas, mulas pastando, comerciantes contando moedas. Eles observam você.',
  script: [
    { type: 'narration', text: 'Uma fileira de carroças cobertas de lona descansa à beira da estrada, mulas pastando soltas na grama rala. Caixotes e fardos amontoam-se sob redes amarradas — a riqueza viajante de uma caravana mercante.' },
    { type: 'narration', text: 'Os comerciantes contam moedas e conferem cargas, mas os olhos os traem: acompanham cada passo seu com a cautela de quem já perdeu mercadoria para a estrada. Um guarda apoia a mão no cabo da arma — <i>sem sacá-la, por ora</i>.' },
    { type: 'narration', text: 'Há cheiro de especiaria, suor de mula e couro novo no ar. Comércio honesto é possível aqui; mãos leves entre as lonas, também — mas guardas atentos cobram caro o atrevimento.' }
  ],
  voiceLines: {
    martial:    '"Mercadores. Pacíficos, mas atentos."',
    specialist: '"Carga interessante. Posso negociar."',
    spiritual:  '"Boas almas, espero."',
    arcane:     '"Itens mágicos talvez. Vale ver."',
    BARDO:      '"Posso entreter por barganha melhor."'
  },
  choices: [
    {
      id: 'trade_caravan',
      label: 'Negociar (Persuasão)',
      skill: 'persuasion', dc: 11,
      outcome_ok: {
        flavor: 'Você consegue um bom desconto. Compra rações + tônico por 15 Valdoritas.',
        ops: [
          { op: 'gold', delta: -15 },
          { op: 'item', id: 'travel_rations' },
          { op: 'item', id: 'healing_potion' },
          { op: 'flag', id: 'caravan_traded', scope: 'session' }
        ],
        fsm: 'player_proximity'
      },
      outcome_fail: {
        flavor: 'O preço é firme. 25 Valdoritas pelos itens — caro demais por enquanto.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'sneak_caravan',
      label: 'Roubar a carga (Furtividade)',
      skill: 'stealth', dc: 16,
      outcome_ok: {
        flavor: 'Você se infiltra entre as carroças e leva uma bolsa pequena. 20 Valdoritas e algumas joias.',
        ops: [
          { op: 'gold', delta: 20 },
          { op: 'flag', id: 'caravan_robbed', scope: 'pc' }
        ],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Um guarda flagra você. "Ladrão!" Combate iminente.',
        ops: [],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'leave_caravan',
      label: 'Seguir caminho',
      flavor: 'Você cumprimenta e passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['caravan_camp.dormant'] = {
  body: 'A caravana descansa em silêncio profundo. Tochas apagadas, mulas dormindo, comerciantes em sono pesado. É madrugada.',
  script: [
    { type: 'narration', text: 'É madrugada cerrada, e a caravana dorme. As tochas apagaram-se em fios de fumaça fria; as mulas cochilam de cabeça baixa, e os comerciantes roncam pesado sob as lonas, embalados pelo cansaço da estrada.' },
    { type: 'narration', text: 'Só uma sentinela bocejante luta contra o sono num banquinho, a cabeça pendendo a cada poucos instantes. O orvalho assenta sobre as carroças. <i>O mundo inteiro parece ter parado para respirar.</i>' },
    { type: 'narration', text: 'A hora favorece passos silenciosos. Você pode atravessar sem perturbar o sono alheio — ou armar acampamento a uma distância respeitosa e dividir, à sua maneira, a quietude da noite.' }
  ],
  voiceLines: {
    martial:    '"Vigia leve neste horário."',
    specialist: '"Posso passar sem ninguém notar."',
    spiritual:  '"Não atrapalho seu sono."',
    arcane:     '"Sem auras vivas alertas."'
  },
  choices: [
    {
      id: 'sneak_past_caravan',
      label: 'Passar furtivamente',
      skill: 'stealth', dc: 12,
      outcome_ok: {
        flavor: 'Você desliza entre as carroças sem fazer ruído.',
        ops: [{ op: 'xp', delta: 8 }],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Uma mula relincha. Vozes tensas dentro das carroças.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'leave_dormant',
      label: 'Acampar próximo (em paz)',
      flavor: 'Você descansa a uma distância respeitosa.',
      outcome_ok: {
        flavor: 'Você se acomoda perto, mas não próximo demais. O sono vem fácil, e a chama interior volta a respirar.',
        ops: [
          { op: 'hp', delta: 8 },
          { op: 'mp', delta: 3 }
        ],
        fsm: null
      }
    }
  ]
};

window.TILE_EVENTS_DB['caravan_camp.alerted'] = {
  body: 'Os guardas da caravana sacam armas. Você foi pego — ou confundido com bandido.',
  script: [
    { type: 'narration', text: 'Um grito de alerta corta a calmaria. Guardas da caravana saltam de junto das carroças, lâminas já desembainhadas, formando um muro entre você e a carga. Os comerciantes recuam para trás dos fardos.' },
    { type: 'narration', text: 'Há mais medo do que raiva nos olhos deles — o medo de quem teme perder tudo para um salteador. <i>Confundiram você com a ameaça que tanto temem</i>, e o engano é perigoso de ambos os lados.' },
    { type: 'narration', text: 'As pontas de aço tremem, à espera de um pretexto. Uma palavra calma ainda pode desarmar o mal-entendido — ou a mata densa ainda pode acolher uma retirada rápida.' }
  ],
  voiceLines: {
    martial:    '"Mal entendido. Posso explicar — talvez."',
    specialist: '"Recuar é o mais sábio."',
    spiritual:  '"Lamentável situação."',
    arcane:     '"Posso defletir flechas."'
  },
  choices: [
    {
      id: 'parley_caravan_alert',
      label: 'Tentar explicar (Persuasão)',
      skill: 'persuasion', dc: 14,
      outcome_ok: {
        flavor: 'Você convence o líder de que não é ameaça. "Passe — mas sem mais surpresas."',
        ops: [{ op: 'xp', delta: 18 }],
        fsm: 'retreat_choice'
      },
      outcome_fail: {
        flavor: 'Eles atacam.',
        ops: [],
        fsm: 'player_attack_choice'
      }
    },
    {
      id: 'flee_caravan',
      label: 'Fugir',
      skill: 'dex', dc: 13,
      outcome_ok: {
        flavor: 'Você corre pela noite. Eles não alcançam você.',
        ops: [],
        fsm: 'sneak_success'
      },
      outcome_fail: {
        flavor: 'Uma flecha encontra a sua perna.',
        ops: [{ op: 'hp', delta: -6 }],
        fsm: null
      }
    }
  ]
};

window.TILE_EVENTS_DB['caravan_camp.cleared'] = {
  body: 'A caravana partiu. Marcas de carroças, fogueira morta, e algumas coisas esquecidas.',
  script: [
    { type: 'narration', text: 'A caravana seguiu viagem. Sulcos paralelos de rodas afundam-se na terra batida, apontando estrada afora, e o capim pisado ainda guarda o formato das mulas que ali dormiram.' },
    { type: 'narration', text: 'A fogueira virou um círculo de cinza apagada. Aqui e ali, vestígios da partida apressada: uma corda largada, restos de embalagem, o brilho discreto de algo pequeno deixado para trás entre as marcas. <i>Vale um olhar atento.</i>' }
  ],
  voiceLines: {
    martial:    '"Já se foram. Nada perdido."',
    specialist: '"Vejamos o que esqueceram."',
    spiritual:  '"Boa viagem a eles."',
    arcane:     '"Lugar novamente quieto."'
  },
  choices: [
    {
      id: 'find_lost_items',
      label: 'Vasculhar (Investigação)',
      skill: 'investigation', dc: 11,
      outcome_ok: {
        flavor: 'Você encontra um anel deixado por descuido — vale 12 Valdoritas.',
        ops: [
          { op: 'gold', delta: 12 },
          { op: 'flag', id: 'caravan_lost_item', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Apenas migalhas e cinzas.',
        ops: [],
        fsm: null
      }
    },
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você prossegue.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['caravan_camp.ruins'] = {
  body: 'Carroças tombadas, mulas mortas há anos. Esta caravana foi atacada e nunca recuperada.',
  script: [
    { type: 'narration', text: 'Carroças jazem tombadas e estraçalhadas à beira da estrada, rodas quebradas apontando para o céu. Entre os destroços, ossadas de mulas branqueadas pelo tempo contam de uma jornada que terminou em violência.' },
    { type: 'narration', text: 'Flechas partidas ainda espetam a madeira apodrecida — sinais nítidos de emboscada. Esta caravana foi atacada e nunca recuperada; ninguém voltou para enterrar os mortos nem reclamar a carga. <i>Um silêncio pesado guarda a tragédia.</i>' }
  ],
  voiceLines: {
    martial:    '"Tragédia velha."',
    specialist: '"Sinais de embuscada."',
    spiritual:  '"Que descansem."',
    arcane:     '"Memória de violência."'
  },
  choices: [
    {
      id: 'pay_respects',
      label: 'Prestar respeito',
      flavor: 'Você dedica um momento.',
      outcome_ok: {
        flavor: 'Você se sente em paz. Pequeno gesto, eco silencioso.',
        ops: [{ op: 'xp', delta: 5 }],
        fsm: null
      }
    },
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa em silêncio.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  abandoned_camp — Acampamento Abandonado (Phase B.10, family: camp)
// =============================================================================

window.TILE_EVENTS_DB['abandoned_camp.dormant'] = {
  body: 'Um acampamento abandonado há tempos. Tendas em farrapos, fogueira coberta de musgo. Sinais de partida apressada — alguns objetos pessoais ainda restam.',
  script: [
    { type: 'narration', text: 'Você se aproxima de um acampamento que <i>o tempo esqueceu</i>. Tendas em frangalhos, lonas tomadas pelo musgo, uma marmita ainda virada sobre uma pedra como se a refeição tivesse sido interrompida no meio.' },
    { type: 'narration', text: 'Anos talvez. Quem viveu aqui partiu sem despedida — uma boneca de pano descansa sob folhas secas, um pingente quebrado pende de um galho como amuleto esquecido.' },
    { type: 'narration', text: 'Há histórias que terminam em fuga. Esta é uma delas. O <i>medo</i> ainda paira sobre o lugar como névoa antiga, recusando-se a se dissolver.' },
    { type: 'narration', text: 'Não há perigo imediato — só ecos. Você pode revirar à procura de algo de valor, prestar respeitos pelos que partiram, ou apenas seguir, deixando as ruínas em sua paz silenciosa.' }
  ],
  voiceLines: {
    martial:    '"Foram embora rápido. Ou pior."',
    specialist: '"Saída em pânico. Investigarei o porquê."',
    spiritual:  '"Algo aterrorizou as pessoas que viviam aqui."',
    arcane:     '"Resíduo de medo no ar. Não mágico — emocional."'
  },
  choices: [
    {
      id: 'investigate_abandoned',
      label: 'Investigar a fundo (Investigação)',
      skill: 'investigation', dc: 13,
      outcome_ok: {
        flavor: 'Você encontra um diário rasgado. Páginas finais falam de criaturas nas sombras — uma maldição local.',
        ops: [
          { op: 'xp', delta: 22 },
          { op: 'flag', id: 'cursed_region_known', scope: 'pc' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Você só encontra trapos e ossos roídos por animais. Nada conclusivo.',
        ops: [{ op: 'xp', delta: 4 }],
        fsm: null
      }
    },
    {
      id: 'salvage_abandoned',
      label: 'Salvar o que puder',
      flavor: 'Você revira as tendas em busca de utilitários.',
      outcome_ok: {
        flavor: 'Algumas moedas espalhadas no chão e um cantil quase vazio. Não é muito — mas já vale o esforço.',
        ops: [{ op: 'gold', delta: 8 }],
        fsm: null
      }
    },
    {
      id: 'leave_abandoned',
      label: 'Não perturbar — seguir caminho',
      flavor: 'Você sente que algo aqui não quer ser visto.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['abandoned_camp.cleared'] = {
  body: 'Você já vasculhou tudo aqui. O lugar continua vazio.',
  script: [
    { type: 'narration', text: 'O acampamento esquecido continua como você o deixou: tendas em farrapos, marmita virada, o pingente quebrado pendendo do mesmo galho. Você já revirou cada canto.' },
    { type: 'narration', text: 'O medo antigo ainda paira como névoa fina, mas já não esconde segredos — você viu tudo o que havia para ver. <i>Resta apenas seguir, deixando os ecos onde estão.</i>' }
  ],
  voiceLines: {
    martial:    '"Já estive aqui."',
    specialist: '"Mais nada útil."',
    spiritual:  '"Que a paz chegue ao fim."',
    arcane:     '"Memória apenas."'
  },
  choices: [
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['abandoned_camp.ruins'] = {
  body: 'Apenas marcas no chão restam. O tempo apagou o resto.',
  script: [
    { type: 'narration', text: 'Quase nada sobrou. Manchas escuras na terra marcam onde houve fogueiras; depressões rasas no solo, onde houve tendas. A vegetação rasteira já reconquistou quase tudo.' },
    { type: 'narration', text: 'Quem viveu seu drama aqui — e qualquer terror que os tenha expulsado — desapareceu na poeira de muitas estações. <i>O tempo apagou até as histórias.</i>' }
  ],
  voiceLines: {
    martial:    '"Pó."',
    specialist: '"Devolvido à terra."',
    spiritual:  '"Que descansem."',
    arcane:     '"Sem rastro arcano."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// =============================================================================
//  war_drum — Tambor de Guerra (Phase B.11, family: caller)
// =============================================================================

window.TILE_EVENTS_DB['war_drum.dormant'] = {
  body: 'Um grande tambor de guerra orc montado em postes. Decorado com ossos e pinturas tribais. Silencioso por enquanto — mas funcional.',
  script: [
    { type: 'narration', text: 'Quatro postes de carvalho fincados em círculo sustentam um tambor colossal — pele tensa de couro escuro, repleta de runas tribais pintadas em vermelho-óxido e branco-osso.' },
    { type: 'narration', text: 'Crânios de animais — e talvez não só animais — pendem das amarras. O tambor está em silêncio, mas não <b>morto</b>: a tensão da pele sugere uso recente.' },
    { type: 'narration', text: 'Um único toque deste tambor ressoa por <i>quilômetros</i>. Convocação. Aviso. Anúncio de batalha. Quem o tocar muda a paisagem inteira — pra melhor ou pior.' },
    { type: 'narration', text: 'Você poderia destruí-lo, sabotá-lo silenciosamente, ou — se ousar — tocá-lo. As consequências dependerão de qual é a sua audácia, e de quem está escutando.' }
  ],
  voiceLines: {
    martial:    '"Tambor de guerra. Convocação tribal."',
    specialist: '"Posso destruir antes que toque — mas dará reforços vir."',
    spiritual:  '"Ferramenta de violência."',
    arcane:     '"Sem encantamento, mas o som chama longe."'
  },
  choices: [
    {
      id: 'destroy_drum',
      label: 'Destruir o tambor (Atletismo)',
      skill: 'athletics', dc: 13,
      outcome_ok: {
        flavor: 'Você quebra o couro do tambor. Não pode mais convocar reforços.',
        ops: [
          { op: 'xp', delta: 25 },
          { op: 'flag', id: 'war_drum_destroyed', scope: 'session' }
        ],
        fsm: 'loot_picked'
      },
      outcome_fail: {
        flavor: 'Você golpeia em vão — o couro absorve o impacto. Suor, mas sem progresso.',
        ops: [{ op: 'exh', delta: 1 }],
        fsm: null
      }
    },
    {
      id: 'beat_drum',
      label: 'Tocar o tambor — chamar reforços inimigos!',
      flavor: 'Você golpeia o tambor com força. O som ecoa pela mata. Reforços vão chegar.',
      outcome_ok: {
        flavor: 'Reforços orc chegam ao seu próximo combate. (caller_triggered emitido)',
        ops: [
          { op: 'flag', id: 'caller_triggered_war_drum', scope: 'session' },
          { op: 'xp', delta: 5 }
        ],
        fsm: null
      }
    },
    {
      id: 'leave_drum',
      label: 'Deixar como está',
      flavor: 'Você prossegue sem tocar.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

window.TILE_EVENTS_DB['war_drum.cleared'] = {
  body: 'O tambor está destruído — couro rasgado, postes derrubados. Nunca mais convocará ninguém.',
  script: [
    { type: 'narration', text: 'O grande tambor de guerra jaz silenciado para sempre. O couro está rasgado em farrapos, os postes de carvalho derrubados, os crânios de amarração espalhados pela terra.' },
    { type: 'narration', text: 'Nenhum toque ressoará mais por estas montanhas convocando lâminas para a guerra. <i>O instrumento da violência tribal calou-se — e o silêncio, aqui, soa como vitória.</i>' }
  ],
  voiceLines: {
    martial:    '"Trabalho feito."',
    specialist: '"Eficiente."',
    spiritual:  '"Que essa guerra encontre fim."',
    arcane:     '"Pó. Apenas isso."'
  },
  choices: [
    {
      id: 'leave_cleared',
      label: 'Seguir caminho',
      flavor: 'Você prossegue, vitorioso.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você segue em frente.' }
    }
  ]
};

window.TILE_EVENTS_DB['war_drum.ruins'] = {
  body: 'Apenas restos de madeira apodrecida e couro escuro. Foi tambor, há anos.',
  script: [
    { type: 'narration', text: 'Postes de carvalho apodrecidos jazem caídos no chão, e tiras de couro enegrecido — o que restou da pele do tambor — estão ressecadas e enroladas como folhas mortas.' },
    { type: 'narration', text: 'Foi um tambor de guerra, faz muitos anos. As runas tribais desbotaram até a ilegibilidade. <i>O som que um dia chamava exércitos há muito se perdeu no vento das montanhas.</i>' }
  ],
  voiceLines: {
    martial:    '"Tempo apagou tudo."',
    specialist: '"Sem nada a fazer."',
    spiritual:  '"Velho silêncio."',
    arcane:     '"Memória apenas."'
  },
  choices: [
    {
      id: 'leave_ruins',
      label: 'Seguir adiante',
      flavor: 'Você passa.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue.' }
    }
  ]
};

// ════════════════════════════════════════════════════════════════════════════
// 2026-04-27 USER FIX: STATE ALIASES — alinhar event keys com catalog states
// ────────────────────────────────────────────────────────────────────────────
// User reportou: "TORRE FENDIDA e BAÚ ESQUECIDO não estão funcionando".
// Root cause: catalog declara states ['active','cleared','ruins'] mas eventos
// foram escritos como 'dormant'. Quando spawning escolhe 'active', o lookup
// TILE_EVENTS_DB['<type>.active'] falha → fallback genérico (sem rich content).
//
// Fix: aliases que apontam pro mesmo entry. Sem duplicar conteúdo. Plus
// entries novas pra states 'alerted' que faltavam.
// ════════════════════════════════════════════════════════════════════════════
window.TILE_EVENTS_DB['forgotten_chest.active'] = window.TILE_EVENTS_DB['forgotten_chest.dormant'];
window.TILE_EVENTS_DB['tripwire_trap.active']   = window.TILE_EVENTS_DB['tripwire_trap.dormant'];
window.TILE_EVENTS_DB['war_drum.active']        = window.TILE_EVENTS_DB['war_drum.dormant'];
window.TILE_EVENTS_DB['broken_tower.active']    = window.TILE_EVENTS_DB['broken_tower.dormant'];
window.TILE_EVENTS_DB['fresh_tracks.active']    = window.TILE_EVENTS_DB['fresh_tracks.dormant'];
window.TILE_EVENTS_DB['abandoned_camp.active']  = window.TILE_EVENTS_DB['abandoned_camp.dormant'];

// State 'alerted' — entries específicas (player triggered interaction direta).
window.TILE_EVENTS_DB['war_drum.alerted'] = {
  body: 'O som do tambor reverberou pelas montanhas. Algo respondeu — passos pesados se aproximam. Você precisa decidir AGORA.',
  tech: { label: 'AMEAÇA', text: 'Inimigos atraídos pelo tambor — combate iminente.' },
  script: [
    { type: 'narration', text: 'O eco do tambor ainda vibra entre os paredões de pedra, grave e crescente, ricocheteando pelas montanhas em ondas que não querem morrer.' },
    { type: 'narration', text: 'E então — uma resposta. Passos pesados, muitos, batendo o solo em cadência de marcha. O som vem de trás da encosta e cresce a cada instante; couro range, metal tine. <i>O chamado foi ouvido.</i>' },
    { type: 'narration', text: 'Não há tempo para hesitar. A encosta oposta oferece fuga, mas o terreno aberto à frente serve a quem quiser escolher onde firmar os pés. <b>A decisão é agora.</b>' }
  ],
  voiceLines: {
    martial:    '"Eles vêm. Postura de combate."',
    specialist: '"Aqueles passos não são humanos. Reforços!"',
    spiritual:  '"O eco chamou os mortos. Eles vêm."',
    arcane:     '"Auras hostis a 200 passos. Iminente."'
  },
  choices: [
    {
      id: 'flee_drum',
      label: 'Fugir do som',
      skill: 'dex', dc: 13,
      outcome_ok: {
        flavor: 'Você corre para o lado oposto. O som fica para trás.',
        ops: [{ op: 'xp', delta: 5 }],
        fsm: 'cleared'
      },
      outcome_fail: {
        flavor: 'Você tropeça. Os passos se aproximam.',
        tech: { label: 'COMBATE', text: 'Sem vantagem. Iniciando…' },
        ops: [{ op: 'flag', id: 'drum_alerted_combat', scope: 'session' }],
        dungeon_combat: { enemy: 'orc_raider', surprise: false },
        fsm: 'alerted'
      }
    },
    {
      id: 'wait_combat',
      label: 'Posicionar para combate',
      flavor: 'Você se prepara — espada em punho, pés firmes.',
      outcome_ok: {
        flavor: 'Você ganha vantagem ao escolher o terreno.',
        tech: { label: 'COMBATE', text: 'Vantagem na iniciativa pelo terreno preparado. Iniciando…' },
        ops: [{ op: 'flag', id: 'first_attack_adv', scope: 'session' }],
        dungeon_combat: { enemy: 'orc_raider', surprise: true },
        fsm: 'cleared'
      }
    }
  ]
};

window.TILE_EVENTS_DB['broken_tower.alerted'] = {
  body: 'Algo se moveu nas ruínas — uma silhueta entre as pedras. Não está sozinho aqui.',
  tech: { label: 'PERCEPÇÃO', text: 'Presença hostil próxima — possível bandido ou criatura.' },
  script: [
    { type: 'narration', text: 'Um lampejo de movimento ao canto do olho — uma silhueta que se esgueira entre os blocos tombados da torre fendida e desaparece atrás de uma coluna caída.' },
    { type: 'narration', text: 'O ar fica subitamente atento. Um seixo rola sozinho de uma pilha de escombros; uma sombra alonga-se onde não deveria haver nada. <i>Você não está sozinho aqui</i> — e o que partilha as ruínas não se mostrou por acaso.' },
    { type: 'narration', text: 'Pode ser apenas um corvo assustado entre as pedras. Pode ser algo com mãos e intenção. Avançar com cautela revelaria a verdade; recuar deixaria o enigma intacto.' }
  ],
  voiceLines: {
    martial:    '"Inimigo. Pronto."',
    specialist: '"Movimento atrás dos blocos caídos."',
    spiritual:  '"Espírito ou vivo? Não sei ainda."',
    arcane:     '"Algo arcano permanece. E não está em paz."'
  },
  choices: [
    {
      id: 'investigate_alerted',
      label: 'Avançar com cautela',
      skill: 'wis', dc: 13,
      outcome_ok: {
        flavor: 'Apenas um corvo sobre uma pilha de pedras. Você relaxa.',
        ops: [{ op: 'xp', delta: 8 }],
        fsm: 'cleared'
      },
      outcome_fail: {
        flavor: 'Era um saqueador escondido. Ele viu você.',
        tech: { label: 'COMBATE', text: 'Bandido em emboscada. Sem vantagem inicial. Iniciando…' },
        ops: [{ op: 'flag', id: 'tower_combat', scope: 'session' }],
        dungeon_combat: { enemy: 'orc_raider', surprise: false },
        fsm: 'alerted'
      }
    },
    {
      id: 'retreat_tower',
      label: 'Recuar e seguir caminho',
      flavor: 'Você prefere não testar o destino.',
      outcome_ok: { ops: [], fsm: null, flavor: 'Você prossegue, mantendo distância.' }
    }
  ]
};

window.TILE_EVENTS_DB['fresh_tracks.alerted'] = {
  body: 'As pegadas levam a um animal grande, agora a poucos metros. Ele ergueu a cabeça — viu você.',
  tech: { label: 'AMEAÇA', text: 'Animal selvagem alerta. Movimento errado dispara investida.' },
  script: [
    { type: 'narration', text: 'A trilha de patas funda termina ali, a poucos metros: uma criatura grande, de pelo eriçado, parada entre os fetos. O cheiro almiscarado de fera chega forte no vento.' },
    { type: 'narration', text: 'Ela ergue a cabeça num movimento brusco. Olhos âmbar travam nos seus, e o corpo inteiro tensiona — músculos preparados, narinas dilatadas. <i>Te viu.</i> A respiração dela sai em nuvens lentas pelo focinho.' },
    { type: 'narration', text: 'Um movimento brusco demais e ela investe. Há um fio invisível de tensão entre vocês dois — gestos calmos talvez o desfaçam em paz, ou um recuo cuidadoso talvez evite o confronto por completo.' }
  ],
  voiceLines: {
    martial:    '"Caça ou luta. Decida rápido."',
    specialist: '"Postura defensiva da fera."',
    spiritual:  '"Animal que sente algo errado em você."',
    arcane:     '"Aura selvagem. Instintos no comando."'
  },
  choices: [
    {
      id: 'calm_animal',
      label: 'Tentar acalmar (Lidar com Animais)',
      skill: 'animal_handling', dc: 14,
      outcome_ok: {
        flavor: 'Você se aproxima devagar, mãos abertas. O animal segue seu rumo.',
        ops: [{ op: 'xp', delta: 12 }],
        fsm: 'cleared'
      },
      outcome_fail: {
        flavor: 'Movimento brusco demais. O animal investe contra você!',
        tech: { label: 'COMBATE', text: 'Animal hostil em investida. Você sofre 4 dano antes do combate. Iniciando…' },
        ops: [{ op: 'hp', delta: -4 }],
        dungeon_combat: { enemy: 'gray_wolf', surprise: false },
        fsm: 'alerted'
      }
    },
    {
      id: 'flee_animal',
      label: 'Recuar lentamente',
      flavor: 'Você dá meia-volta sem tirar os olhos.',
      outcome_ok: { ops: [], fsm: 'cleared', flavor: 'Você se afasta sem incidentes.' }
    }
  ]
};

window.TILE_EVENTS_DB['abandoned_camp.alerted'] = {
  body: 'O acampamento parecia abandonado — mas alguém estava escondido. Uma figura se levanta de trás de uma carroça quebrada.',
  tech: { label: 'AMEAÇA', text: 'Humano armado em postura defensiva. Diplomacia ou combate.' },
  script: [
    { type: 'narration', text: 'O acampamento parecia morto — tendas em farrapos, fogueira fria. Até que um som de raspagem quebra a quietude e uma figura se ergue de trás de uma carroça quebrada, surpreendendo a ambos.' },
    { type: 'narration', text: 'É um vulto magro, de roupas em frangalhos e olhos fundos. Uma mão trêmula segura uma adaga improvisada; a outra se ergue num gesto que é meio defesa, meio súplica. <i>Há mais terror do que ameaça naquele rosto</i> — alguém que se escondia, e foi encontrado.' },
    { type: 'narration', text: 'A tensão pesa. Uma palavra mal escolhida pode transformar medo em violência; um gesto calmo pode desarmar o desespero. Ou você pode simplesmente recuar e deixá-lo com seu esconderijo.' }
  ],
  voiceLines: {
    martial:    '"Postura agressiva. Identifique-se ou ataque."',
    specialist: '"Não estava abandonado. Armadilha clássica."',
    spiritual:  '"Ele teme você mais do que você o teme."',
    arcane:     '"Sem aura mágica. Apenas humano desesperado."'
  },
  choices: [
    {
      id: 'parley_camp',
      label: 'Conversar (Persuasão)',
      skill: 'persuasion', dc: 12,
      outcome_ok: {
        flavor: 'Era um sobrevivente assustado. Ele compartilha rações e dá direções a você.',
        ops: [
          { op: 'xp', delta: 10 },
          { op: 'gold', delta: 4 }
        ],
        fsm: 'cleared'
      },
      outcome_fail: {
        flavor: 'Ele saca uma adaga.',
        tech: { label: 'COMBATE', text: 'Sobrevivente em pânico ataca por desespero. Iniciando…' },
        ops: [{ op: 'flag', id: 'camp_combat', scope: 'session' }],
        dungeon_combat: { enemy: 'orc_raider', surprise: false },
        fsm: 'alerted'
      }
    },
    {
      id: 'leave_camp',
      label: 'Sair sem provocar',
      flavor: 'Você levanta as mãos, dá meia-volta.',
      outcome_ok: { ops: [], fsm: 'cleared', flavor: 'Você se afasta com calma.' }
    }
  ]
};

window.TILE_EVENTS_DB['sentinel_post.alerted'] = {
  body: 'A sentinela viu você. O grito de alarme já saiu — outras vozes respondem ao longe. Combate ou fuga, em segundos.',
  tech: { label: 'AMEAÇA', text: 'Alarme disparado. Reforços chegando em 1-2 turnos. Janela tática curta.' },
  script: [
    { type: 'narration', text: 'O grito rasga o ar antes que você possa reagir — a sentinela apontou na sua direção e berrou o alarme, a voz quebrando de urgência sobre o telhado do posto.' },
    { type: 'narration', text: 'Ao longe, outras vozes respondem. Cornetas, gritos, o tropel de botas que se organizam. <i>Reforços a caminho</i> — questão de um ou dois fôlegos até chegarem. A janela para agir está se fechando depressa.' },
    { type: 'narration', text: 'O coração dispara. Cair sobre a sentinela agora, enquanto está sozinha, daria vantagem antes do reforço; mergulhar na mata enquanto a confusão reina poderia abrir caminho de fuga. <b>Não há terceira respiração para pensar.</b>' }
  ],
  voiceLines: {
    martial:    '"Eles vêm. Aço pronto."',
    specialist: '"Reforços a 30 passos. Janela curta."',
    spiritual:  '"Vidas em jogo. Faça-as contarem."',
    arcane:     '"Sem tempo para magia complexa. Reaja."'
  },
  choices: [
    {
      id: 'fight_sentinel',
      label: 'Atacar antes que reforços cheguem',
      flavor: 'Você avança decidido com vantagem da iniciativa.',
      outcome_ok: {
        flavor: 'Você abate a sentinela em segundos, mas reforços já vêm correndo.',
        tech: { label: 'COMBATE', text: 'Vantagem na iniciativa + atacante com surpresa. Iniciando…' },
        ops: [
          { op: 'xp', delta: 20 },
          { op: 'flag', id: 'sentinel_killed', scope: 'session' }
        ],
        dungeon_combat: { enemy: 'orc_raider', surprise: true },
        fsm: 'alerted'
      }
    },
    {
      id: 'flee_sentinel',
      label: 'Fugir pela mata',
      skill: 'dex', dc: 14,
      outcome_ok: {
        flavor: 'Você se enfia na vegetação densa.',
        ops: [{ op: 'xp', delta: 8 }],
        fsm: 'cleared'
      },
      outcome_fail: {
        flavor: 'Galho estala — eles veem você.',
        tech: { label: 'COMBATE', text: 'Fuga falha — combate em desvantagem. Iniciando…' },
        ops: [{ op: 'flag', id: 'sentinel_combat', scope: 'session' }],
        dungeon_combat: { enemy: 'orc_raider', surprise: false },
        fsm: 'alerted'
      }
    }
  ]
};

if (window.TileLog) window.TileLog.info('TILE-EVT', 'tile_events_data_loaded', {
  entries: Object.keys(window.TILE_EVENTS_DB).length
});
