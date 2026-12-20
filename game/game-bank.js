/* ============================================================================
 * game-bank.js — Banco AAA renderer (FULL PADRAO_TAVERNA canonical)
 * ============================================================================
 *
 * Task #23 sessão #13 (2026-05-19) — REFATORADO p/ usar PADRAO_TAVERNA canonical:
 * classes .cenario, .row-npc, .rep-bar, .services, .svc (sem mais bnk-* custom).
 *
 * User mandato: "todas as telas da cidade DEVEM ficar no PADRAO_TAVERNA".
 * CSS canonical em shared/padrao-taverna.css (extraído do mockup banco-cofre-final.html).
 *
 * MAPA_IA:
 *   ~30    _SVC_CONFIG_BANK (faction + reactions canonical)
 *   ~55    ALDWIN_DIALOGUE (greeting principal)
 *   ~90    SERVICE_DIALOGUES_BANK (10 dialogues PADRAO_ALDRIC inline)
 *   ~260   BANK_CB_TO_DIALOGUE (backend cb → dialogue key map)
 *   ~290   BANK_SVC_META (svc icon path + meta text canonical)
 *   ~320   _bnkBuildCenario(data) — cenário canonical PADRAO_TAVERNA
 *   ~370   _bnkBuildNpcRow(data) — .row-npc canonical PADRAO_TAVERNA
 *   ~420   _bnkBuildServices(services) — .services + .svc canonical
 *   ~490   renderBankHub(container, data) — entry point
 *
 * Doc canonical:
 *   memory/feedback_centralize_in_canonical_webapps.md (porting pattern)
 *   memory/reference_npc_personalities_canonical.md §2 Aldwin
 *   memory/reference_npc_living_system.md (NPC Living API)
 *   simuladores/banco-cofre-final.html (mockup source)
 *   shared/padrao-taverna.css (CSS canonical compartilhado)
 * ============================================================================ */

'use strict';

/* === Per-renderer SVC config — passa pra svc-interactions._dispatchSvcChoice. */
(function() {
  if (!window._SVC_CONFIG_BANK) {
    window._SVC_CONFIG_BANK = {
      faction: 'bank',
      factionLabel: 'Casa de Tholram',
      reactions: {
        very_negative: 'Aldwin fecha o livro-razão com som seco. Os óculos meia-lua descem pelo nariz. <i>(voz cortante)</i> "Você escolheu como tratar a Casa de Tholram. Eu não esquecerei."',
        negative: 'Aldwin pausa, tamborila os dedos sobre o balcão. <i>(sorri sem calor)</i> "Cada um tem sua opinião. Mas o preço é o preço."',
        neutral: 'Aldwin mantém o olhar neutro, indecifrável. <i>(volta ao livro-razão)</i> "Anotado."',
        positive: 'Aldwin acena com aprovação contida. <i>(ajusta óculos)</i> "Cliente prudente. Aventureiros que poupam vivem mais — e clientes que respeitam, recebem reciprocidade."',
        very_positive: 'Aldwin curva-se levemente, primeira vez em meses. <i>(sorri com cortesia rara)</i> "Palavras como essas honram a Casa. Você sempre será bem-vindo."'
      },
      confirmMsgs: {
        narration: 'Aldwin anota o valor no livro-razão com caligrafia impecável. <i>(passa o monóculo pelos números)</i>',
        generic: '"Registrado e selado." <i>(guarda a pena no tinteiro)</i> A Casa de Tholram honra todo selo que entra por aquela porta. Que você tenha uma jornada próspera.'
      }
    };
  }
})();

/* === ALDWIN_DIALOGUE (greeting principal — opens on NPC row click) ====== */
var ALDWIN_DIALOGUE = {
  npc: {
    name: 'Aldwin de Tholram',
    desc: 'Banqueiro · vinte e dois anos atrás do balcão de mármore do Cofre Real',
    portrait: '../shared/img/npcs/banqueiro.webp'
  },
  script: [
    { type: 'narration', text: 'O salão principal do Banco de Valdoria respira em silêncio. Lustres de ferro forjado sustentam velas de cera virgem que pingam lentas sobre bandejas de bronze. Atrás de um balcão de mogno escuro, Aldwin — vestes de veludo azul-marinho debruadas a fio de ouro, monóculo pendurado no peito, dedos finos manchados de tinta sépia — ergue os olhos do livro de tarja com a precisão de quem soma fortunas há vinte e dois anos.' },
    { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Bem-vindo. <i>(fecha o livro com um clique de fivela de prata)</i> Sente-se, por favor. O cofre está aberto até o cair da noite, e a Casa de Tholram honra todo selo que entra por aquela porta.' },
    { type: 'speech', speaker: 'Aldwin de Tholram', text: 'O Cofre Real opera pelo padrão Tholram. <i>(passa o monóculo pelos números do livro)</i> Cem peças de cobre fazem dez de prata; dez de prata, uma de ouro; cem de ouro, uma de platina. <i>(sorri com cortesia medida)</i> Os números são velhos. As pessoas, não.' },
    { type: 'speech', speaker: 'Aldwin de Tholram', text: 'O que traz você à Casa de Tholram? <i>(entrelaça os dedos sobre o balcão)</i> Depósito, retirada, ou negócio de maior peso? Tudo passa por aqui — só uma coisa nunca sai: a discrição.' }
  ],
  choices: [
    { id: 'deposit', label: '"Quero depositar Valdoritas."', cb: 'deposit' },
    { id: 'withdraw', label: '"Preciso retirar do meu cofre."', cb: 'withdraw' },
    { id: 'loan',   label: '"Vim falar sobre um empréstimo."', cb: 'loan' },
    { id: 'leave',  label: '"Volto outra hora, Mestre Aldwin."', cb: 'close' }
  ]
};

/* === SERVICE_DIALOGUES_BANK — 10 svc dialogues PADRAO_ALDRIC ============ */
var SERVICE_DIALOGUES_BANK = {
  deposit: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin abre uma gaveta interna do balcão e retira uma caixa de bronze polido, forrada de veludo púrpura. Pousa-a entre vocês com cuidado litúrgico — é nela que as moedas serão pesadas antes de ir ao cofre.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Depósito é direito de cidadão, não favor. <i>(prepara a balança de prato)</i> Guardar é gratuito — a Casa cobra apenas na retirada, dois por cento que mantêm o cofre selado, os guardas pagos e o ferro das portas afiado. Quanto você deseja confiar a nós hoje?' }
    ],
    choices: [
      // task #64 (2026-05-20): backend canonical bank.py:298-307 "bank_deposit_gold_<amount>"
      // task #84 (2026-05-20): resultText específico por valor (cohesão).
      { id: 'd_50',   label: 'Depositar 50 V · taxa 0V',  cb: 'deposit-confirm',
        backend_cb: 'bank_deposit_gold_50', backend_intent: 'service.bank_deposit', backend_payload: { amount: 50 }, renownDelta: +1,
        resultNarration: 'Aldwin pesa as cinquenta Valdoritas na balança de prato. <i>(anota o lance no livro-razão com caligrafia precisa)</i>',
        resultText: '"Cinquenta depositadas sem taxa. <i>(carimba o lacre)</i> A Casa mantém o depósito gratuito para todo cidadão. <b>+1 Renome.</b>"' },
      { id: 'd_100',  label: 'Depositar 100 V · taxa 0V', cb: 'deposit-confirm',
        backend_cb: 'bank_deposit_gold_100', backend_intent: 'service.bank_deposit', backend_payload: { amount: 100 }, renownDelta: +1,
        resultNarration: 'Aldwin abre a gaveta superior e deposita integralmente as cem Valdoritas no cofre.',
        resultText: '"Cem depositadas, sem qualquer taxa na entrada. <i>(sorri ligeiro)</i> Recibo selado e lacrado."' },
      { id: 'd_500',  label: 'Depositar 500 V · taxa 0V', cb: 'deposit-confirm',
        backend_cb: 'bank_deposit_gold_500', backend_intent: 'service.bank_deposit', backend_payload: { amount: 500 }, renownDelta: +2,
        resultNarration: 'Aldwin chama um segundo banqueiro pra pesar quinhentas moedas. <i>(rituais maiores exigem testemunha)</i>',
        resultText: '"Quinhentas recolhidas ao cofre, isentas de taxa no depósito. <i>(carimba duplo)</i> Só a retirada cobra dois por cento."' },
      { id: 'd_1000', label: 'Depositar 1000 V · taxa 0V', cb: 'deposit-confirm',
        backend_cb: 'bank_deposit_gold_1000', backend_intent: 'service.bank_deposit', backend_payload: { amount: 1000 }, renownDelta: +3,
        resultNarration: 'Aldwin sai detrás do balcão pessoalmente. Dois guardas escoltam o cofre interno.',
        resultText: '"Mil Valdoritas guardadas integralmente. <i>(ajeita os óculos)</i> Lembre-se apenas dos dois por cento quando vier retirá-las."' },
      { id: 'd_persuade', label: '"Por que a retirada cobra taxa?" · Persuasão CD 14', check: { skill: 'persuasion', dc: 14 },
        resultNarration: 'Aldwin ergue o monóculo e aponta com o dedo para as vigas reforçadas de ferro e os guardas na porta.',
        resultText: '"Guardar não custa nada para incentivar a prudência. Mas ferro, vigília armada e pergaminho de lacre se pagam com dois por cento na saída."',
        resultNarrationFail: 'Aldwin nem ergue os olhos do livro-razão. <i>(continua anotando com caligrafia precisa)</i>',
        resultTextFail: '"Dois por cento na retirada é o que mantém o cofre selado e os guardas acordados, amigo. Nenhuma exceção."' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back',   label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  withdraw: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin puxa o grande livro de retiradas para o centro do balcão de mármore, destrava a gaveta de mogno com uma chave presa ao colete e posiciona o sinete oficial da Casa ao lado do tinteiro.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Retirada exige selo e contra-selo. <i>(estende a mão, palma pra cima)</i> O selo que você possui — o anel da Casa, marcado quando da abertura da conta. O contra-selo está aqui, na minha gaveta.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Dois por cento de taxa em retiradas — política da Casa, não decisão minha. <i>(coloca o carimbo sobre o lacre)</i> Quanto você precisa hoje? O cofre não fecha até o cair da noite.' }
    ],
    choices: [
      // task #64: backend canonical bank.py:361-372 "bank_withdraw_gold_<amount>"
      // task #84: resultText específico por valor (cohesão).
      { id: 'w_50',   label: 'Retirar 50 V · taxa 1V',   cb: 'withdraw-confirm',
        backend_cb: 'bank_withdraw_gold_50', backend_intent: 'service.bank_withdraw', backend_payload: { amount: 50 }, renownDelta: 0,
        resultNarration: 'Aldwin retira do cofre uma bolsa de couro selada com o brasão da Casa. <i>(conta 50 Valdoritas em silêncio)</i>',
        resultText: '"Cinquenta menos uma de taxa. <i>(empurra a bolsa pelo balcão)</i> Confira antes de quebrar o selo."' },
      { id: 'w_100',  label: 'Retirar 100 V · taxa 2V',  cb: 'withdraw-confirm',
        backend_cb: 'bank_withdraw_gold_100', backend_intent: 'service.bank_withdraw', backend_payload: { amount: 100 }, renownDelta: 0,
        resultNarration: 'Aldwin conta as moedas em pilhas de dez. Anota no livro-razão com tinta sépia.',
        resultText: '"Cem menos dois — noventa e oito Valdoritas em mão. <i>(carimba o lacre da bolsa)</i> Selo da Casa garante o peso."' },
      { id: 'w_500',  label: 'Retirar 500 V · taxa 10V', cb: 'withdraw-confirm',
        backend_cb: 'bank_withdraw_gold_500', backend_intent: 'service.bank_withdraw', backend_payload: { amount: 500 }, renownDelta: 0,
        resultNarration: 'Aldwin chama o guarda da entrada e pede testemunha pra retirada. Quinhentas moedas ocupam meia gaveta interna.',
        resultText: '"Quatrocentas e noventa nas mãos. <i>(testemunha assinada)</i> Cuidado na estrada com tanto ouro na bolsa."' },
      { id: 'w_max',  label: 'Retirar saldo total · taxa 2%', cb: 'withdraw-confirm',
        backend_cb: 'bank_withdraw_gold_all', backend_intent: 'service.bank_withdraw', backend_payload: { all: true }, renownDelta: 0,
        resultNarration: 'Aldwin pausa um momento. <i>(olha por cima dos óculos meia-lua)</i>',
        resultText: '"Saldo total retirado, descontados dois por cento da Casa. Boa jornada, viajante."' },
      { id: 'w_persuade', label: '"Taxa menor pra cliente fiel?" · Persuasão CD 15', check: { skill: 'persuasion', dc: 15 },
        resultNarration: 'Aldwin considera por um momento, olhando para você com atenção na balança. <i>(assente devagar)</i>',
        resultText: '"Fidelidade tem seu valor, admito — ainda que a tabela da Casa siga rígida hoje, anotarei seu nome para futuras concessões." <i>(faz uma marca no livro)</i> "A Casa de Tholram lembra de quem volta."',
        resultNarrationFail: 'Aldwin pousa o carimbo e olha por cima dos óculos meia-lua. <i>(paciente, mas firme)</i>',
        resultTextFail: '"Fidelidade se mede em anos, amigo, não em visitas. <i>(sela a bolsa)</i> A taxa é dois por cento — para o mendigo e para o Conde, igual. É o que mantém a Casa de pé."' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back',   label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  loan: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin para, monóculo já na mão. Pousa-o lentamente sobre o livro de tarja, abre uma gaveta inferior do balcão, retira três contratos lacrados em pergaminho amarelado. Aldwin tem o olhar de quem já viu cada tipo de aventureiro entrar pela porta jurando que pagaria.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Empréstimo é coisa séria, viajante. <i>(separa os três contratos sobre o mármore)</i> Temos o Adiantamento (50 V, dez por cento por quarenta turnos), o Crédito Mercantil (200 V, quinze por cento por oitenta turnos) e o Acordo da Guilda (500 V, vinte por cento no prazo de cento e vinte turnos).' }
    ],
    choices: [
      { id: 'l_100',  label: 'Adiantamento · 50 V · juros 10% (40 turnos)',   cb: 'loan-confirm',
        backend_cb: 'bank_loan_take_pequeno', backend_intent: 'service.bank_loan_take', backend_payload: { tier_id: 'pequeno' }, renownDelta: 0,
        resultNarration: 'Aldwin escolhe o primeiro contrato — o Adiantamento do Viajante. <i>(carimba duas vezes)</i>',
        resultText: '"Cinquenta Valdoritas emprestadas, total de cinquenta e cinco a quitar em quarenta turnos." <b>Empréstimo registrado.</b>' },
      { id: 'l_500',  label: 'Crédito Mercantil · 200 V · juros 15% (Nv 3+)',   cb: 'loan-confirm',
        backend_cb: 'bank_loan_take_medio', backend_intent: 'service.bank_loan_take', backend_payload: { tier_id: 'medio' }, renownDelta: 0,
        resultNarration: 'Aldwin escolhe o segundo contrato — o Crédito Mercantil. <i>(pede testemunha)</i>',
        resultText: '"Duzentas Valdoritas, duzentas e trinta a quitar em oitenta turnos." <b>Empréstimo registrado.</b>' },
      { id: 'l_1000', label: 'Acordo da Guilda · 500 V · juros 20% (Nv 5+)', cb: 'loan-confirm',
        backend_cb: 'bank_loan_take_grande', backend_intent: 'service.bank_loan_take', backend_payload: { tier_id: 'grande' }, renownDelta: 0,
        resultNarration: 'Aldwin traz o contrato selado em cera vermelha para o Acordo da Guilda.',
        resultText: '"Quinhentas Valdoritas, seiscentas a quitar em cento e vinte turnos." <b>Empréstimo registrado.</b>' },
      // sessão #76 FIX: choices de dado precisam de resultNarration/resultText —
      // senão svc-interactions.js fecha o encounter ao clicar "Continuar" (bug
      // reportado: rolagem → Continuar → sai do diálogo sem mostrar nada).
      { id: 'l_insight', label: '"Quais os termos exatos?" · Intuição CD 13', check: { skill: 'insight', dc: 13 },
        resultNarration: 'Você observa os olhos de Aldwin enquanto ele fala — e percebe que ele não esconde nada. Cada cláusula está exatamente como dita.',
        resultText: '"Dez por cento ao mês, juros simples — nunca compostos. Atraso cobra vinte por cento de multa sobre o saldo. Na terceira falta, o brasão da Casa vai à sua porta com dois guardas e um oficial do Conde." <i>(bate o indicador no contrato)</i> "Está tudo aqui. Leia antes de assinar — eu insisto."',
        resultNarrationFail: 'Aldwin recosta-se e fecha o monóculo. <i>(o olhar fica ilegível)</i>',
        resultTextFail: '"Os termos estão no contrato, viajante — cada palavra escrita pela pena da Casa. Não cabe a mim resumir o que o pergaminho já diz com clareza." <i>(empurra o contrato pela mesa)</i> "Leia com calma."' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back',   label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  store_item: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin levanta-se com gesto lento e caminha até uma das três portas de aço polido atrás do balcão. Cada porta tem fechadura de seis cilindros e fenda pra carta selada. Ele gira uma chave de bronze pesado e a porta abre com ranger lento — dentro, um cofre vazio aguardando.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Guardar item é diferente de guardar ouro. <i>(ajusta o monóculo)</i> Item ocupa espaço — cinco Valdoritas por semana, independente do valor. <i>(tamborila dedos)</i> O cofre é selado com o anel da Casa. Apenas você, portando o selo correspondente, pode abri-lo.' }
    ],
    choices: [
      // task #84: resultText específico por prazo (cohesão).
      { id: 's_short', label: 'Guardar 1 semana · 5V', cb: 'store-confirm', renownDelta: 0,
        resultNarration: 'Aldwin gira a chave de bronze na porta do cofre menor. <i>(deposita o item na bandeja de veludo)</i>',
        resultText: '"Uma semana, cinco Valdoritas. <i>(sela a porta)</i> O item fica guardado até o sétimo dia. Após isso, você pode renovar ou retirar." <b>Item armazenado no Cofre Comum.</b>' },
      { id: 's_month', label: 'Guardar 1 mês · 18V (10% desconto)', cb: 'store-confirm', renownDelta: +1,
        resultNarration: 'Aldwin escolhe um cofre médio, no segundo nível. <i>(testa as três fechaduras antes de selar)</i>',
        resultText: '"Trinta dias, dezoito Valdoritas — desconto da fidelidade. <i>(carimba o recibo)</i> O item fica em cofre mais seguro, com duas chaves auxiliares." <b>Item armazenado. +1 Renome.</b>' },
      { id: 's_year',  label: 'Guardar 1 ano · 200V (Honrado+)', cb: 'store-confirm', renownDelta: +3,
        resultNarration: 'Aldwin curva-se levemente. Conduz você à câmara dos cofres principais, no andar de cima. Quatro guardas postados.',
        resultText: '"Trezentos e sessenta dias, duzentas Valdoritas. <i>(seleciona o cofre nobre)</i> A Casa de Tholram garante a salvaguarda. Quem deposita por um ano, recebe o anel auxiliar para acesso de emergência." <b>Item armazenado no Cofre Real. +3 Renome.</b>' },
      { id: 's_persuade', label: '"Sou cliente antigo, dispense a primeira semana" · Persuasão CD 16', check: { skill: 'persuasion', dc: 16 },
        resultNarration: 'Aldwin ergue o monóculo e percorre o livro-razão até encontrar seu nome. O dedo para sobre uma coluna de depósitos antigos.',
        resultText: '"De fato, seu nome consta destas páginas há tempo. <i>(anota uma marca discreta ao lado do seu nome)</i> A Casa lembrará desta lealdade quando os prazos apertarem. Cortesia que vira regra deixa de ser cortesia — mas fidelidade tem peso no meu livro."',
        resultNarrationFail: 'O monóculo desce devagar. Aldwin tamborila uma única vez no balcão — o som seco de quem já ouviu esse pedido mil vezes.',
        resultTextFail: '"Antiguidade conta histórias, não abate taxas. <i>(reabre o livro-razão)</i> O preço é o preço, amigo. A Casa não faria diferente nem pelo Conde."' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back', label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  retrieve_item: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin consulta o catálogo de custódia encadernado em couro escuro, confere o número do cofre com a ponta da pena de prata e posiciona a bandeja de veludo sobre o balcão.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Retirada de item requer selo, contra-selo e identidade verificada. <i>(estende a mão calejada)</i> Você possui o selo — o anel; eu tenho o contra-selo. A identidade, o tempo me ensinou a reconhecer.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'A taxa de retirada é uma Valdorita por item — política da Casa, não decisão minha. <i>(sorri com cortesia medida)</i> Se há mais de um item, posso fazer combo de cinco itens por três Valdoritas.' }
    ],
    choices: [
      // task #84: resultText específico (cohesão).
      { id: 'r_single', label: 'Retirar 1 item · 1V', cb: 'retrieve-confirm', renownDelta: 0,
        resultNarration: 'Aldwin destrava o cofre correspondente. <i>(devolve o item em bandeja de veludo)</i>',
        resultText: '"Item retirado, uma Valdorita de taxa. <i>(confere o lacre)</i> Você deseja inspecionar antes de selar a operação?" <b>Item devolvido.</b>' },
      { id: 'r_bundle', label: 'Retirar até 5 itens · 3V', cb: 'retrieve-confirm', renownDelta: +1,
        resultNarration: 'Aldwin abre dois cofres pequenos lado a lado. <i>(organiza os itens em bandeja maior)</i>',
        resultText: '"Cinco itens, três Valdoritas — combo da Casa. <i>(carimba a folha de retirada)</i> Pode conferir cada um antes de sair. +1 Renome pela operação." <b>Itens devolvidos.</b>' },
      { id: 'r_all',    label: 'Esvaziar cofre · 2% do valor total', cb: 'retrieve-confirm', renownDelta: 0,
        resultNarration: 'Aldwin escolta você pessoalmente à câmara dos cofres. Dois guardas testemunham.',
        resultText: '"Cofre esvaziado, dois por cento do valor total como taxa final. <i>(sela o cofre vazio)</i> A Casa de Tholram lembrará desta data. Você fica livre para reabrir conta nova quando quiser." <b>Cofre desocupado.</b>' },
      { id: 'r_insight', label: '"Você confere por dentro também?" · Intuição CD 12', check: { skill: 'insight', dc: 12 },
        resultNarration: 'Você observa as mãos de Aldwin enquanto ele destrava o cofre — três giros, uma pausa, um quarto giro que ele não anuncia. Nada escapa ao seu olhar.',
        resultText: '"Olho clínico, amigo. <i>(inclina o cofre para a luz)</i> Selo interno, forro intacto, nenhum dedo além dos meus. A Casa confere duas vezes para que o cliente não precise conferir nenhuma."',
        resultNarrationFail: 'Aldwin move as mãos rápido demais — entre um giro e outro, você perde o fio do que ele fez.',
        resultTextFail: '"Confiança é como juro composto: cresce devagar e desaba de uma vez. <i>(entrega o item sem pressa)</i> Confira por fora, se desejar. Por dentro, a palavra da Casa terá de bastar."' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back', label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  invest: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin abre uma gaveta lateral do balcão e retira um pequeno livro encadernado em couro verde-musgo — não é o livro-razão comum, é o registro de Investimentos da Casa de Tholram. Folheia até a página onde estão listadas as oportunidades de mês. Algumas têm marcas pequenas de cera dourada — pré-aprovadas.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Investir é confiar prudência ao tempo. <i>(ajusta óculos meia-lua)</i> A Casa oferece três modalidades: rendimento conservador (cinco por cento ao mês, sem risco), médio (dez por cento, risco moderado — caravana de comércio), e alto (vinte por cento, mas com risco real).' }
    ],
    choices: [
      // task #84: resultText específico por tier de investimento (cohesão).
      { id: 'i_safe', label: 'Conservador · 100V × 5% mês',  cb: 'invest-confirm', renownDelta: +1,
        resultNarration: 'Aldwin assina o contrato Conservador. <i>(carimba duas vezes — uma vermelha, uma dourada)</i>',
        resultText: '"Cem Valdoritas em Conservador, cinco por cento ao mês — pago em moeda viva, no primeiro de cada mês. <i>(arquiva o contrato)</i> Sem risco. Sem promessas de riqueza. Apenas certeza." <b>+5V/mês em renda passiva. +1 Renome.</b>' },
      { id: 'i_med',  label: 'Médio · 500V × 10% (caravana)', cb: 'invest-confirm', renownDelta: +2,
        resultNarration: 'Aldwin chama um banqueiro júnior pra preparar o contrato Médio — caravana de comércio Sul-Vale. <i>(seleciona pergaminho específico)</i>',
        resultText: '"Quinhentas Valdoritas, dez por cento ao mês — atrelado à caravana de Marin Albert. <i>(assina junto)</i> Há risco de atraso ou perda parcial. Cinquenta Valdoritas mensais quando tudo corre bem." <b>+50V/mês esperados. +2 Renome.</b>' },
      { id: 'i_high', label: 'Alto · 1000V × 20% (risco real)', cb: 'invest-confirm', renownDelta: +2,
        resultNarration: 'Aldwin pausa antes de pegar o contrato Alto. <i>(estuda você com calma)</i> Volta com pergaminho selado em cera vermelha-sangue.',
        resultText: '"Mil Valdoritas, vinte por cento ao mês — explora rota das Marcas, primeiro mês com expedição experimental. <i>(coloca a pena)</i> Pode duplicar capital em três meses, ou perder tudo se a expedição falhar." <b>+200V/mês potencial · risco substancial. +2 Renome.</b>' },
      { id: 'i_persuade', label: '"Posso ter taxa preferencial?" · Persuasão CD 16', check: { skill: 'persuasion', dc: 16 },
        resultNarration: 'Aldwin recosta-se. Pela primeira vez na conversa, os óculos meia-lua sobem em vez de descer.',
        resultText: '"Taxa preferencial é privilégio de quem movimenta a Casa. <i>(faz uma anotação à margem)</i> Você acaba de entrar nessa lista. No próximo contrato, os números serão... mais simpáticos."',
        resultNarrationFail: 'A pena de Aldwin nem chega a tocar o pergaminho. O silêncio dura o bastante para a resposta ficar óbvia.',
        resultTextFail: '"Todos pedem. <i>(sorri sem calor)</i> Os que recebem são os que não precisaram pedir. Cinco por cento, amigo — pegar ou largar."' },
      { id: 'about_tavira', label: '"E os bons clientes antigos? Como a Mestra Tavira?"', cb: 'about_tavira' },
      { id: 'i_rude', label: '"Cinco por cento é miséria. Você está roubando."', cb: 'opinion-rude', renownDelta: -2 },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back', label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  insurance: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin desenrola um pergaminho oficial selado com a marca do Conde de Valdoria. É um Seguro de Aventureiros — documento legal que garante compensação aos herdeiros, ou ressurreição patrocinada, caso o portador morra em missão.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'O Seguro de Aventureiros protege seu ouro contra derrotas por cinquenta turnos. <i>(toca o lacre real)</i> Requer ao menos cinquenta Valdoritas no cofre, e o prêmio de dois por cento do saldo — mínimo de cinco — é debitado direto do próprio cofre.' }
    ],
    choices: [
      { id: 'in_buy', label: 'Ativar Seguro · 2% do cofre (mín. 5V) · 50 turnos', cb: 'insurance-confirm',
        backend_cb: 'bank_insure_activate', backend_intent: 'service.bank_insurance_activate', backend_payload: {}, renownDelta: +3,
        resultNarration: 'Aldwin pega o pergaminho selado com a marca da Casa e registra a apólice sobre seu saldo bancário.',
        resultText: '"Seguro de Aventureiros ativo pelos próximos cinquenta turnos. Em caso de derrota, o cofre garante a cobertura contratada."' },
      { id: 'in_test', label: '"Confio em você, não em papéis" · Engano CD 15', check: { skill: 'deception', dc: 15 },
        resultNarration: 'Aldwin estuda seu rosto por um longo instante. O que quer que procurasse ali, não encontrou.',
        resultText: '"Palavras tocantes. <i>(guarda o pergaminho na gaveta)</i> Raros são os que dispensam o papel — e mais raros os que o dizem com os olhos limpos. A Casa aprecia... a intenção."',
        resultNarrationFail: 'O monóculo de Aldwin brilha. Banqueiros envelhecem ouvindo mentiras — e a sua não foi das melhores.',
        resultTextFail: '"Confiança sem papel é poesia, amigo. E a Casa de Tholram não financia poetas. <i>(empurra o contrato de volta)</i> Assine, ou a porta é aquela."' },
      { id: 'in_insight', label: '"Já houve fraude com este Seguro?" · Intuição CD 14', check: { skill: 'insight', dc: 14 },
        resultNarration: 'A pausa de Aldwin antes de responder dura meio segundo a mais que o habitual. É resposta suficiente.',
        resultText: '"Uma vez. <i>(baixa a voz)</i> Um suposto morto que voltou a respirar quando o herdeiro veio cobrar. A Casa pagou a ressurreição... e depois cobrou dele em juízo cada moeda, com juros. Não houve segunda vez."',
        resultNarrationFail: 'O rosto de Aldwin é um livro-razão fechado. Nenhuma linha se move.',
        resultTextFail: '"A Casa de Tholram honra seus contratos desde antes do seu avô nascer. <i>(ajusta os óculos)</i> Se houve percalços, morreram nos arquivos. Próxima pergunta."' },
      { id: 'in_rude', label: '"Vocês banqueiros só vendem medo."', cb: 'opinion-rude', renownDelta: -3 },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back', label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  estate: {
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin pousa o livro de tarja, abre uma gaveta lateral, retira um mapa enrolado com fita carmesim. Desenrola-o sobre o balcão de mármore — Valdoria e seus arredores, marcados em tinta sépia, com pequenos selos vermelhos indicando propriedades disponíveis.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Comprar terreno é investir em pedra que dura mais que a memória. <i>(aponta quatro regiões marcadas)</i> Casa modesta na cidade baixa, mil Valdoritas. Quinta nas margens, cinco mil. Torre fortificada, quinze mil — leva cem dias. Fortaleza completa no Quarteirão dos Cravos, cinquenta mil, quatrocentos dias.' }
    ],
    choices: [
      // task #84: resultText específico por tipo de propriedade (cohesão).
      { id: 'e_house',  label: 'Casa Modesta · 1000V', cb: 'estate-confirm', renownDelta: +2,
        resultNarration: 'Aldwin marca no mapa a Casa modesta na cidade baixa — duas portas, lareira pequena, jardim de ervas. <i>(passa a escritura assinada pelo Conde)</i>',
        resultText: '"Mil Valdoritas, Casa registrada em seu nome. <i>(carimba o pergaminho)</i> Cidade baixa, perto do mercado. <b>Casebre: lareira modesta, dois cômodos. Renda: 1 prata/dia. +2 Renome da Casa.</b>"' },
      { id: 'e_farm',   label: 'Quinta · 5000V', cb: 'estate-confirm', renownDelta: +3,
        resultNarration: 'Aldwin marca a Quinta nas margens do rio — três hectares, casa principal, celeiro, dois empregados inclusos.',
        resultText: '"Cinco mil Valdoritas. Quinta nas margens do Vale do Cervo. <i>(entrega escritura selada)</i> Empregados pagos, colheita garantida. <b>Quinta: 5 cômodos. Renda: 2 pratas/dia. +3 Renome da Casa.</b>"' },
      { id: 'e_tower',  label: 'Torre · 15000V · 100 dias', cb: 'estate-confirm', renownDelta: +3,
        resultNarration: 'Aldwin entrega plantas arquitetônicas — torre fortificada com porão de cofre, três andares, salão de audiência. <i>(prazo de cem dias de construção)</i>',
        resultText: '"Quinze mil Valdoritas, mais cem dias de construção. <i>(carimba o contrato)</i> A Casa supervisiona obras. Quando concluída, gera 1 Valdorita/dia + base de operações fortificada. <b>Torre +3 Renome da Casa.</b>"' },
      { id: 'e_stronghold', label: 'Fortaleza · 50000V · 400 dias · CD 20 Persuasão', check: { skill: 'persuasion', dc: 20 },
        resultNarration: 'Aldwin desce do banco e abre um armário trancado a chave dupla. Lá dentro, plantas que poucos clientes da Casa já viram.',
        resultText: '"Cinquenta mil, quatrocentos dias, e um pedaço do mapa com seu nome. <i>(desenrola a planta da fortaleza)</i> A Casa raramente apresenta este portfólio. Reúna o capital, amigo — a papelada estará pronta quando o ouro estiver."',
        resultNarrationFail: 'Aldwin sequer se move na direção do armário. O monóculo permanece fixo no livro-razão.',
        resultTextFail: '"Fortaleza não se ergue com entusiasmo, ergue-se com lastro. <i>(vira a página)</i> Volte quando o seu cofre impressionar mais que o seu discurso."' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'back',     label: 'Encerrar conversa', cb: 'close' }
    ]
  },
  /* Cascade demo NPC Living System — Aldwin reminisces about Tavira */
  about_tavira: {
    npcId: 'aldwin',
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin pausa, ajusta os óculos meia-lua com gesto vagaroso e olha para um ponto no balcão de carvalho — não para você, mas para uma marca de pena antiga incrustada na madeira, como se rememorasse a assinatura de outra época.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Tavira veio aqui antes da Guilda dos Aventureiros ter aquele nome. <i>(toque suave de melancolia)</i> Uma aventureira de couro queimado, olhar de aço, cicatriz vertical no olho direito que ainda não tinha. Bom cliente. Pagava todas as dívidas no prazo.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Hoje ela é Mestra da Guilda. Se a procurar, mencione que <i>velhos clientes guardam memórias</i>. <i>(volta o monóculo ao bolso)</i> Ela vai entender.' }
    ],
    choices: [
      { id: 'thank',  label: '"Obrigado. Vou procurá-la."',                  cb: 'cascade:tavira:gossip_aldwin_aventureira', renownDelta: +1 },
      { id: 'corvus', label: '"E o livreiro Corvus? Ouvi que ele deve à Casa."', cb: 'about_corvus' },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'leave',  label: 'Encerrar conversa',                            cb: 'close' }
    ]
  },
  about_corvus: {
    npcId: 'aldwin',
    npc: ALDWIN_DIALOGUE.npc,
    script: [
      { type: 'narration', text: 'Aldwin guarda o livro-razão devagar. O ranger das fivelas de prata soa mais firme que de costume. Há uma sombra fina cruzando seu rosto — algo entre desgosto e contenção profissional.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Corvus é educado. Livros raros levam tempo para vender — eu entendo. <i>(ajusta colete)</i> Mas a Casa de Tholram não opera por simpatia. Ele deve, e os números não esquecem o que a paciência tenta apagar.' },
      { type: 'speech', speaker: 'Aldwin de Tholram', text: 'Se o vir no Mercado, não mencione nosso assunto. <i>(meia pausa)</i> A discrição, viajante, é metade do crédito.' }
    ],
    choices: [
      { id: 'discrete', label: '"Serei discreto."',          cb: 'cascade:corvus:gossip_aldwin_loan', renownDelta: +1 },
      { id: 'press',    label: '"Por que não o pressiona?"', cb: 'opinion-rude',                      renownDelta: -1 },
      { id: 'back_aldwin', label: '↩ "Voltar aos outros serviços do banco."', cb: 'return_venue_root' },
      { id: 'leave',    label: 'Encerrar conversa',          cb: 'close' }
    ]
  }
};

/* === Backend cb → dialogue key ============================================ */
var BANK_CB_TO_DIALOGUE = {
  'bank_deposit_menu':       'deposit',
  'bank_withdraw_menu':      'withdraw',
  'bank_deposit_item_menu':  'store_item',
  'bank_withdraw_item_menu': 'retrieve_item',
  'bank_insurance_menu':     'insurance',
  'bank_invest_menu':        'invest',
  'bank_loans_menu':         'loan',
  'bank_property_menu':      'estate'
};

/* === Svc icon + meta canonical (PADRAO_TAVERNA — mockup banco-cofre-final) === */
var BANK_SVC_META = {
  'bank_deposit_menu':       { icon: '../shared/img/services/svc-depositar.webp',  meta: 'Cofre Real' },
  'bank_withdraw_menu':      { icon: '../shared/img/services/svc-retirar.webp',    meta: '2% taxa' },
  'bank_deposit_item_menu':  { icon: '../shared/img/services/svc-guardar.webp',    meta: '5V/semana' },
  'bank_withdraw_item_menu': { icon: '../shared/img/services/svc-recuperar.webp',  meta: 'Chave + selo' },
  'bank_insurance_menu':     { icon: '../shared/img/services/svc-seguro.webp',     meta: 'Carta selada' },
  'bank_invest_menu':        { icon: '../shared/img/services/svc-investir.webp',   meta: 'Juros mensais', badge: '5%' },
  'bank_loans_menu':         { icon: '../shared/img/services/svc-emprestimo.webp', meta: '10% ao mês' },
  'bank_property_menu':      { icon: '../shared/img/services/svc-terreno.webp',    meta: '' }
};

/* === Cenário canonical (PADRAO_TAVERNA — usa .cenario CSS classes) ===
 * Estrutura: .cenario > .cenario-bg img + .candle-glow.l/r + .cenario-brasao img + .cenario-titulo
 * CSS canonical em shared/padrao-taverna.css. */
function _bnkBuildCenario(data) {
  var cenarioEl = vCity.el('div', 'cenario');

  // Banner background (PNG canonical do mockup — /banco/ não /bank/)
  var bg = vCity.el('img', 'cenario-bg');
  bg.src = '../shared/img/banco/banco-banner.webp';
  bg.alt = '';
  bg.loading = 'lazy';
  bg.onerror = function(){ this.style.display = 'none'; };
  cenarioEl.appendChild(bg);

  // Candle glows (atmosfera)
  cenarioEl.appendChild(vCity.el('div', 'candle-glow l'));
  cenarioEl.appendChild(vCity.el('div', 'candle-glow r'));

  // Brasão (crest)
  var crest = vCity.el('img', 'cenario-brasao');
  crest.src = '../shared/img/banco/banco-crest.webp';
  crest.alt = 'Brasão do Banco de Valdoria';
  crest.loading = 'lazy';
  crest.onerror = function(){ this.style.display = 'none'; };
  cenarioEl.appendChild(crest);

  // Título
  var titulo = vCity.el('div', 'cenario-titulo');
  var nameEl = vCity.el('div', 'name');
  nameEl.textContent = 'Banco de Valdoria';
  titulo.appendChild(nameEl);
  var subEl = vCity.el('div', 'sub');
  subEl.textContent = 'Casa de Tholram · Cofre Real';
  titulo.appendChild(subEl);
  cenarioEl.appendChild(titulo);

  return cenarioEl;
}

/* === NPC row canonical (PADRAO_TAVERNA — .row-npc CSS) ====================
 * Estrutura: .row-npc > .npc-portrait img + .npc-info (.name, .quote) + .npc-chev
 * Click abre ALDWIN_DIALOGUE encounter PADRAO_ALDRIC. */
function _bnkBuildNpcRow(data) {
  var row = vCity.el('div', 'row-npc');

  // Portrait
  var portraitWrap = vCity.el('div', 'npc-portrait');
  var img = vCity.el('img');
  img.src = '../shared/img/npcs/banqueiro.webp';
  img.alt = 'Aldwin de Tholram';
  img.loading = 'lazy';
  img.onerror = function(){ this.style.display = 'none'; };
  portraitWrap.appendChild(img);
  row.appendChild(portraitWrap);

  // Info (nome + quote)
  var info = vCity.el('div', 'npc-info');
  var name = vCity.el('div', 'name');
  name.textContent = 'Aldwin de Tholram';
  info.appendChild(name);
  var quote = vCity.el('div', 'quote');
  var _rawQuote = '"Bem-vindo, cliente. O cofre real abre ao romper do dia."';
  quote.textContent = (typeof window._adaptPlayerGenderText === 'function') ? window._adaptPlayerGenderText(_rawQuote) : _rawQuote;
  info.appendChild(quote);
  row.appendChild(info);

  // Chevron
  var chev = vCity.el('div', 'npc-chev');
  chev.textContent = '›';
  row.appendChild(chev);
  var _bReady = (typeof _getReadyQuestDeliveryLocations === 'function') ? _getReadyQuestDeliveryLocations() : null;
  if ((data && data.hasQuestTurnin) || (_bReady && ((_bReady.venueKeys && _bReady.venueKeys.bank) || (_bReady.npcNames && (_bReady.npcNames['aldwin de tholram'] || _bReady.npcNames.aldwin))))) {
    row.classList.add('has-quest-turnin');
    var _bQb = vCity.el('div', 'hlc-quest-turnin-badge');
    _bQb.textContent = '?';
    _bQb.title = 'Missão pronta para entrega';
    row.appendChild(_bQb);
  }

  // Click → diálogo do Aldwin.
  // PADRAO_SERVIDOR (#10 Fase 2): REMOTE usa o diálogo SERVER-DRIVEN (venue=bank,
  // node=aldwin) — as escolhas roteiam pelas TELAS reais do BankManager via
  // screen-bridge. LOCAL (file://) cai no ALDWIN_DIALOGUE client (dev tool).
  row.addEventListener('click', function(){
    if (typeof window._openCityDialogue === 'function'
        && typeof _isRemote === 'function' && _isRemote()) {
      window._openCityDialogue('bank', 'aldwin');
      return;
    }
    if (typeof window.vEncounter === 'object' && window.vEncounter.render) {
      window._SVC_CONFIG = window._SVC_CONFIG_BANK;
      var _bkP = window.CITY_MOCK_PLAYER || {};
      var _bkKey = 'vld_bnk_vis_' + (_bkP.char_id || _bkP.id || 'default') + '_aldwin';
      var _bkSeen = false;
      try { _bkSeen = localStorage.getItem(_bkKey) === '1'; } catch (_) {}
      var _bkDlg = Object.assign({ venue: 'bank' }, ALDWIN_DIALOGUE);
      if (_bkSeen && Array.isArray(ALDWIN_DIALOGUE.script)) {
        var _bkSp = ALDWIN_DIALOGUE.script.filter(function (l) { return l && l.type === 'speech'; });
        _bkDlg.script = _bkSp.length ? _bkSp : [{ type: 'speech', speaker: 'Aldwin de Tholram', text: 'De volta ao balcão da Casa de Tholram. Como posso servi-lo?' }];
      } else {
        try { localStorage.setItem(_bkKey, '1'); } catch (_) {}
      }
      window.vEncounter.render(_bkDlg, { venue: 'bank', dialogues: SERVICE_DIALOGUES_BANK, autoOpenChoices: _bkSeen });
    }
  });

  return row;
}

/* === Reputation bar canonical (.rep-bar — D&D 5e Renome ======== */
function _bnkBuildRepBar(data) {
  // Compute renome
  var renome = 0;
  if (data && data.renome && typeof data.renome.bank === 'number') renome = data.renome.bank;
  else if (window._PLAYER_RENOWN && typeof window._PLAYER_RENOWN.bank === 'number') renome = window._PLAYER_RENOWN.bank;

  // Tier label
  var tier = 'NEUTRO';
  if (renome >= 25) tier = 'AMIGÁVEL';
  else if (renome >= 10) tier = 'CORDIAL';
  else if (renome < 0 && renome >= -10) tier = 'FRIO';
  else if (renome < -10) tier = 'HOSTIL';

  // Bar fill % (clamp 0-100, mapping [-10, +30] → [0, 100])
  var pct = Math.max(0, Math.min(100, Math.round((renome + 10) / 40 * 100)));

  var bar = vCity.el('div', 'rep-bar');
  var lbl = vCity.el('span', 'label');
  lbl.textContent = 'Reputação';
  bar.appendChild(lbl);
  var track = vCity.el('div', 'bar');
  var fill = vCity.el('div', 'fill');
  fill.style.width = pct + '%';
  track.appendChild(fill);
  bar.appendChild(track);
  var val = vCity.el('span', 'value');
  val.textContent = tier + ' · ' + renome;
  bar.appendChild(val);
  return bar;
}

/* === Services canonical (.services + .svc PADRAO_TAVERNA) ================
 * Click no svc abre PADRAO_ALDRIC dialogue via vEncounter.render. */
function _bnkBuildServices(services) {
  var grid = vCity.el('div', 'services');
  (services || []).forEach(function(svc) {
    var card = vCity.el('div', 'svc');
    if (svc.disabled) card.classList.add('disabled');
    card.setAttribute('data-svc', svc.cb || '');
    if (svc.hasQuestTurnin || (typeof _isServiceQuestTurnin === 'function' && _isServiceQuestTurnin('bank', svc))) {
      card.classList.add('has-quest-turnin');
      var qb = vCity.el('div', 'hlc-quest-turnin-badge');
      qb.textContent = '?';
      qb.title = 'Missão pronta para entrega';
      card.appendChild(qb);
    }

    // Lookup meta canonical
    var meta = BANK_SVC_META[svc.cb] || {};

    // Badge (top-right)
    if (meta.badge) {
      var badge = vCity.el('div', 'svc-badge');
      badge.textContent = meta.badge;
      card.appendChild(badge);
    }

    // Icon (.svc-ico)
    var ico = vCity.el('div', 'svc-ico');
    if (meta.icon) {
      var img = vCity.el('img');
      img.src = meta.icon;
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = function(){ this.style.display = 'none'; };
      ico.appendChild(img);
    }
    card.appendChild(ico);

    // Text block (.svc-text > .svc-name + .svc-meta)
    var txt = vCity.el('div', 'svc-text');
    var name = vCity.el('div', 'svc-name');
    name.textContent = svc.label || '';
    txt.appendChild(name);
    var metaTxt = vCity.el('div', 'svc-meta');
    metaTxt.textContent = meta.meta || (svc.cost !== undefined ? (svc.cost === 0 ? 'Grátis' : String(svc.cost) + ' V') : '');
    txt.appendChild(metaTxt);
    card.appendChild(txt);

    // Click handler — abre PADRAO_ALDRIC dialogue ou fallback vCity.act
    if (svc.cb && !svc.disabled) {
      card.addEventListener('click', function(){
        // PADRAO_SERVIDOR (#10 Fase 2): REMOTE roda a TELA real do BankManager
        // via screen-bridge (dialogue.screen) — mostra saldo/taxa REAIS e aplica
        // o efeito pelo handler de verdade (gold-safe). LOCAL cai no diálogo client.
        if (typeof window._openCityScreen === 'function'
            && typeof _isRemote === 'function' && _isRemote()) {
          window._SVC_CONFIG = window._SVC_CONFIG_BANK;
          window._openCityScreen('bank', svc.cb);
          return;
        }
        var dialogueKey = BANK_CB_TO_DIALOGUE[svc.cb] || svc.cb;
        var dialogue = SERVICE_DIALOGUES_BANK[dialogueKey];
        if (dialogue && typeof window.vEncounter === 'object' && window.vEncounter.render) {
          window._SVC_CONFIG = window._SVC_CONFIG_BANK;
          var _bsP = window.CITY_MOCK_PLAYER || {};
          var _bsKey = 'vld_bnk_vis_' + (_bsP.char_id || _bsP.id || 'default') + '_' + dialogueKey;
          var _bsSeen = false;
          try { _bsSeen = localStorage.getItem(_bsKey) === '1'; } catch (_) {}
          var _bsDlg = Object.assign({ venue: 'bank' }, dialogue);
          if (_bsSeen && Array.isArray(dialogue.script)) {
            var _bsSp = dialogue.script.filter(function (l) { return l && l.type === 'speech'; });
            _bsDlg.script = _bsSp.length ? _bsSp : [{ type: 'speech', speaker: 'Aldwin de Tholram', text: 'Qual operação deseja realizar?' }];
          } else {
            try { localStorage.setItem(_bsKey, '1'); } catch (_) {}
          }
          window.vEncounter.render(_bsDlg, { venue: 'bank', dialogues: SERVICE_DIALOGUES_BANK, autoOpenChoices: _bsSeen });
        } else if (typeof vCity.act === 'function') {
          console.warn('[BANK] no dialogue mapped for cb=' + svc.cb + ', fallback vCity.act');
          vCity.act(svc.cb);
        }
      });
    }

    grid.appendChild(card);
  });
  return grid;
}

/* === renderBankHub — entry point canonical ===============================
 * Estrutura PADRAO_TAVERNA: .cenario + .row-npc + .rep-bar + .pt-section-label + .services */
function renderBankHub(container, data) {
  if (!container || !data) return;
  console.warn('[CITY-BANK] renderBankHub (PADRAO_TAVERNA) gold=' + (data.gold || 0)
    + ' bank=' + (data.bank_gold || 0)
    + ' services=' + (data.services ? data.services.length : 0));
  while (container.firstChild) container.removeChild(container.firstChild);

  /* NPC Living: registra visita ao Banco */
  try {
    if (typeof window._npcMarkVisit === 'function') {
      window._npcMarkVisit('aldwin', 'enter_bank');
    }
  } catch (e) { console.warn('[CITY-BANK] _npcMarkVisit fail:', e); }

  var root = vCity.el('div', 'bnk-hub');

  /* 1. Cenário canonical (PADRAO_TAVERNA) */
  root.appendChild(_bnkBuildCenario(data));

  /* 2. Body container (PADRAO_TAVERNA — padding + gap canonical) */
  var body = vCity.el('div', 'bnk-body');
  body.style.cssText = 'padding:8px 12px 0;display:flex;flex-direction:column;gap:7px;';

  /* 2a. NPC row */
  body.appendChild(_bnkBuildNpcRow(data));

  /* 2b. Rep bar (Reputação canonical) */
  body.appendChild(_bnkBuildRepBar(data));

  /* 2c. Loan overdue alert (se houver) */
  if (data.loan_overdue && data.loan_debt > 0) {
    body.appendChild(vCity.statusAlert(
      'Empréstimo vencido: ' + data.loan_debt + ' <span class="vi vi-coin sm"></span> — serviços bloqueados',
      'danger'
    ));
  }

  /* 2d. Section label */
  var sectionLbl = vCity.el('div', 'pt-section-label');
  sectionLbl.textContent = 'Serviços do Banco';
  body.appendChild(sectionLbl);

  /* 2e. Services grid (PADRAO_TAVERNA canonical) */
  if (data.services && data.services.length) {
    body.appendChild(_bnkBuildServices(data.services));
  }

  /* 2f. Loan debt indicator (non-overdue) */
  if (data.loan_debt > 0 && !data.loan_overdue) {
    body.appendChild(vCity.statusAlert(
      'Empréstimo ativo: ' + data.loan_debt + ' <span class="vi vi-coin sm"></span> restantes',
      'warn'
    ));
  }

  root.appendChild(body);
  container.appendChild(root);
}
