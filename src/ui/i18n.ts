import type { BuildingId, BuildingStatus, EnemyId, ItemId } from '../core/types';

export type Locale = 'pt-BR' | 'en';
export type ColorblindMode = 'default' | 'protanopia' | 'deuteranopia' | 'tritanopia';
export type UiScale = 1 | 1.15 | 1.3 | 1.5;

export interface LocalizationBundle {
  page_title: string;
  title_sub: string;
  btn_new_factory: string;
  btn_continue: string;
  btn_demo: string;
  btn_colorblind: string;
  btn_color_mode: string;
  cb_modes: Record<ColorblindMode, string>;
  btn_scale: string;
  btn_reduced_motion: string;
  state_on: string;
  state_off: string;
  btn_lang: string;
  btn_close: string;
  phase_label: string;
  phase_complete: string;
  load_stockpile: string;
  skip_launch: string;
  tech_label: string;
  no_active_tech: string;
  tech_focus_lab: string;
  power_gen: string;
  power_use: string;
  power_stored: string;
  core_hp_label: string;
  suit_hp_label: string;
  suit_energy_label: string;
  bag_separate_badge: string;
  bag_uplink_badge: string;
  btn_pull_core: string;
  btn_push_core: string;
  btn_handcraft: string;
  btn_use_repair: string;
  btn_fire_blaster: string;
  btn_feed_machine: string;
  btn_withdraw_storage: string;
  wave_day_label: string;
  wave_dusk_label: string;
  wave_night_label: string;
  daytime: string;
  nighttime: string;
  btn_tech: string;
  btn_stats: string;
  btn_blueprints: string;
  btn_tweak: string;
  btn_alt: string;
  btn_power_overlay: string;
  btn_save: string;
  btn_mute: string;
  audio_off_suffix: string;
  btn_help: string;
  cat_all: string;
  cat_logistics: string;
  cat_extraction: string;
  cat_production: string;
  cat_power: string;
  cat_defense: string;
  tool_cursor: string;
  tool_mine: string;
  tool_deconstruct: string;
  tool_blueprint_copy: string;
  inspector_title: string;
  inspector_recipe: string;
  inspector_recipe_auto: string;
  inspector_overclock: string;
  inspector_overclock_locked: string;
  inspector_buffers: string;
  buf_in: string;
  buf_out: string;
  inspector_rotate: string;
  inspector_dismantle: string;
  btn_unlock_stockpile: string;
  unlocked: string;
  locked_prereq: string;
  status_locked_short: string;
  status_unaffordable_short: string;
  stats_bag: string;
  stats_stockpile: string;
  stats_rates: string;
  stats_diagnostics: string;
  stats_produced: string;
  stats_consumed: string;
  unit_per_min: string;
  bp_capture: string;
  bp_starters: string;
  bp_saved: string;
  bp_import_export: string;
  bp_import_btn: string;
  bp_copy_btn: string;
  bp_stamp_btn: string;
  bp_prefix: string;
  bp_default_name: string;
  bp_imported_name: string;
  bp_starter_names: Record<string, string>;
  tweak_title: string;
  a11y_section_title: string;
  audio_section_title: string;
  audio_master: string;
  audio_sfx: string;
  audio_ui: string;
  audio_ambient: string;
  audio_mono: string;
  figures_title: string;
  figures_items_heading: string;
  figures_buildings_heading: string;
  tweak_reset: string;
  save_title: string;
  save_local: string;
  save_export: string;
  save_import: string;
  save_new_seed: string;
  handcraft_title: string;
  handcraft_hint: string;
  victory_title: string;
  victory_desc: string;
  victory_continue: string;
  gameover_title: string;
  gameover_desc: string;
  gameover_restart: string;
  victory_metric_ticks: string;
  victory_metric_launches: string;
  victory_metric_power: string;
  victory_metric_buildings: string;
  victory_metric_kills: string;
  help_title: string;
  help_lines: string[];
  msg_saved: string;
  msg_loaded: string;
  msg_bp_copied: string;
  msg_bp_imported: string;
  msg_bp_invalid: string;
  msg_save_invalid: string;
  msg_save_too_large: string;
  msg_save_storage_failed: string;
  msg_no_save_found: string;
  msg_no_materials: string;
  msg_out_of_range: string;
  msg_walking_to_target: string;
  msg_core_pulled: string;
  msg_core_pushed: string;
  msg_need_near_core: string;
  msg_repaired: string;
  msg_wave_warning: string;
  msg_wave_start: string;
  msg_tech_locked: string;
  msg_tech_unlocked: string;
  msg_needs_ore: string;
  msg_phase_loaded: string;
  msg_rocket_launch: string;
  msg_launch_skipped: string;
  msg_power_low: string;
  msg_power_restored: string;
  msg_gamepad_connected: string;
  msg_gamepad_disconnected: string;
  title_hint: string;
  statuses: Record<BuildingStatus, string>;
  items: Record<ItemId, string>;
  enemies: Record<EnemyId | 'survivor', string>;
  buildings: Record<BuildingId, { name: string; desc: string }>;
  recipes: Record<string, string>;
  techs: Record<string, { name: string; desc: string }>;
  phases: Record<string, string>;
  tweak_labels: Record<string, string>;
  tweak_descs: Record<string, string>;
}

const PT_BR: LocalizationBundle = {
  page_title: 'Scrapline — Automação Industrial & Sobrevivência',
  title_sub: 'Automação Industrial Top-Down, Logística de Esteiras & Defesa de Outpost',
  btn_new_factory: 'Novo Setor (Sobrevivência)',
  btn_continue: 'Continuar Save',
  btn_demo: 'Outpost de Demonstração (Ação)',
  btn_colorblind: 'Modo de Cores',
  btn_color_mode: 'Cores',
  cb_modes: {
    default: 'Padrão',
    protanopia: 'Protanopia',
    deuteranopia: 'Deuteranopia',
    tritanopia: 'Tritanopia',
  },
  btn_scale: 'Texto',
  btn_reduced_motion: 'Mov. Reduzido',
  state_on: 'Lig',
  state_off: 'Desl',
  btn_lang: 'PT-BR',
  btn_close: 'Fechar',
  phase_label: 'Marco do Setor',
  phase_complete: 'Setor Estabilizado!',
  load_stockpile: 'Entregar ao Núcleo',
  skip_launch: 'Pular Pulso [Espaço]',
  tech_label: 'Pesquisa',
  no_active_tech: 'Árvore Completa',
  tech_focus_lab: 'Ver Tech',
  power_gen: 'Geração',
  power_use: 'Demanda',
  power_stored: 'Bateria',
  core_hp_label: 'Núcleo',
  suit_hp_label: 'Vida',
  suit_energy_label: 'Traje',
  bag_separate_badge: 'Mochila Isolada (Saque no Núcleo [C])',
  bag_uplink_badge: 'Uplink Ativo (Estoque Compartilhado)',
  btn_pull_core: 'Sacar Núcleo [C]',
  btn_push_core: 'Depositar',
  btn_handcraft: 'Craft Manual [K]',
  btn_use_repair: 'Reparar [X]',
  btn_fire_blaster: 'Blaster [F]',
  btn_feed_machine: 'Abastecer da Mochila',
  btn_withdraw_storage: 'Coletar Tudo p/ Mochila',
  wave_day_label: 'Dia',
  wave_dusk_label: 'Alerta Crepúsculo',
  wave_night_label: 'Onda Hostil',
  daytime: 'Dia',
  nighttime: 'Noite',
  btn_tech: 'Tech [T]',
  btn_stats: 'Estoque [P]',
  btn_blueprints: 'Blueprints [B]',
  btn_tweak: 'Config [G]',
  btn_alt: 'Alt-Mode',
  btn_power_overlay: 'Rede [V]',
  btn_save: 'Salvar',
  btn_mute: 'Som [M]',
  audio_off_suffix: ' (MUDO)',
  btn_help: 'Ajuda [H]',
  cat_all: 'Tudo',
  cat_logistics: 'Logística',
  cat_extraction: 'Extração',
  cat_production: 'Produção',
  cat_power: 'Energia',
  cat_defense: 'Defesa',
  tool_cursor: 'Mover / Interagir / Minerar [Esc]',
  tool_mine: 'Feixe Minerador [E]',
  tool_deconstruct: 'Desmontar [Botão Dir.]',
  tool_blueprint_copy: 'Copiar Blueprint [Ctrl+C]',
  inspector_title: 'Inspetor de Estrutura',
  inspector_recipe: 'Receita',
  inspector_recipe_auto: 'Auto (Detectar por Insumo)',
  inspector_overclock: 'Overclock',
  inspector_overclock_locked: 'Requer Tier 4: Indústria Pesada',
  inspector_buffers: 'Buffers & Carregador',
  buf_in: 'ENT',
  buf_out: 'SAÍ',
  inspector_rotate: 'Girar [R]',
  inspector_dismantle: 'Desmontar (100% Reembolso)',
  btn_unlock_stockpile: 'Pesquisar Agora',
  unlocked: 'Desbloqueado',
  locked_prereq: 'Requer Tier anterior',
  status_locked_short: 'Bloqueado',
  status_unaffordable_short: 'Falta recurso na mochila',
  stats_bag: 'Mochila do Sobrevivente (Inventário Pessoal)',
  stats_stockpile: 'Estoque Central do Núcleo (Outpost Core)',
  stats_rates: 'Fluxo Industrial (Últimos 60s / min)',
  stats_diagnostics: 'Diagnóstico de Linha & Defesa',
  stats_produced: 'Produzido/min',
  stats_consumed: 'Consumido/min',
  unit_per_min: '/min',
  bp_capture: 'Capturar Área do Mapa [Ctrl+C]',
  bp_starters: 'Blueprints Táticos de Outpost',
  bp_saved: 'Seus Blueprints Capturados',
  bp_import_export: 'Compartilhar String Base64 (SLBP1:)',
  bp_import_btn: 'Importar Blueprint',
  bp_copy_btn: 'Copiar Texto',
  bp_stamp_btn: 'Carimbar',
  bp_prefix: 'SL',
  bp_default_name: 'Projeto',
  bp_imported_name: 'Importado',
  bp_starter_names: {
    'Reciclagem Dupla de Sucata': 'Reciclagem Dupla de Sucata',
    'Linha de Munição + 2 Torres': 'Linha de Munição + 2 Torres',
    'Usina Dupla + Acumulador': 'Usina Dupla + Acumulador',
    Projeto: 'Projeto',
    Importado: 'Importado',
  },
  tweak_title: 'Calibração de Simulação & Sobrevivência',
  a11y_section_title: 'Acessibilidade & Exibição',
  audio_section_title: 'Mistura de Áudio & Acessibilidade',
  audio_master: 'Volume Geral',
  audio_sfx: 'Efeitos (SFX)',
  audio_ui: 'Interface (UI)',
  audio_ambient: 'Ambiente Industrial',
  audio_mono: 'Áudio Mono',
  figures_title: 'SCRAPLINE — Catálogo de Sprites Pixel Art (SpriteForge) & Entidades',
  figures_items_heading: 'ITENS & MUNIÇÕES',
  figures_buildings_heading: 'MÁQUINAS & DEFESAS',
  tweak_reset: 'Restaurar Padrões',
  save_title: 'Gerenciador de Save & Setor',
  save_local: 'Salvar no Navegador',
  save_export: 'Baixar Save (.json)',
  save_import: 'Importar Save (.json)',
  save_new_seed: 'Gerar Novo Setor',
  handcraft_title: 'Fabricação Manual do Traje [K]',
  handcraft_hint: 'Transforme sucata e minérios coletados manualmente para erguer suas primeiras máquinas e munições.',
  victory_title: 'Setor Hostil Estabilizado!',
  victory_desc:
    'Todos os 3 Marcos de Estabilização do Núcleo foram concluídos! Sua malha de reciclagem, energia e defesa automatizada domina o setor.',
  victory_continue: 'Continuar Sobrevivência (Modo Infinito)',
  gameover_title: 'Núcleo Central Destruído!',
  gameover_desc:
    'As ondas hostis romperam o perímetro e destruíram o Outpost Core. Reajuste sua produção de munição e fortifique as rotas de ataque!',
  gameover_restart: 'Iniciar Novo Outpost',
  victory_metric_ticks: 'Ticks',
  victory_metric_launches: 'Marcos',
  victory_metric_power: 'Energia',
  victory_metric_buildings: 'Estruturas',
  victory_metric_kills: 'Hostis Abatidos',
  help_title: 'Guia de Sobrevivência & Automação — Scrapline',
  help_lines: [
    'WASD / Setas: Movimenta o Sobrevivente | Shift: Sprint | Scroll: Zoom da câmera',
    'Clique Esq. / Toque (no chão ou recurso): Move até o alcance, coleta sucata/minério ou inspeciona máquina',
    'Inventário Progressivo: No início sua Mochila é separada do Núcleo (use [C] perto do Núcleo para sacar itens). Desbloqueie Tier 3 (Uplink Logístico) para compartilhar o estoque automaticamente!',
    'K: Abre/fecha Fabricação Manual de Bolso | F: Dispara Blaster de Plasma do Traje | X: Usa Kit de Reparo',
    'Torres de Defesa (Turrets): Só atiram quando abastecidas com Munição via Esteiras/Inserters (ou botão Abastecer)',
    'Arrastar Esteira (Clique Esq.): Cria linhas e curvas contínuas | R: Gira | Botão Direito: Desmonta (100% reembolso)',
    'T: Tecnologias & Marcos | P: Mochila & Estoque | B: Blueprints | G: Calibração & Modo Pacífico',
  ],
  msg_saved: 'Progresso salvo no navegador.',
  msg_loaded: 'Save carregado com sucesso.',
  msg_bp_copied: 'Blueprint copiado! Clique no mapa para carimbar (R gira).',
  msg_bp_imported: 'Blueprint validado e carregado para carimbo.',
  msg_bp_invalid: 'Blueprint inválido ou corrompido.',
  msg_save_invalid: 'Arquivo de save inválido ou versão incompatível.',
  msg_save_too_large: 'Arquivo excede o limite de 4 MB.',
  msg_save_storage_failed: 'Falha ao salvar no navegador.',
  msg_no_save_found: 'Nenhum save encontrado no navegador.',
  msg_no_materials: 'Recursos insuficientes na Mochila (saque no Núcleo [C] ou desbloqueie o Uplink Tier 3).',
  msg_out_of_range: 'Fora do alcance do traje — aproxime o Sobrevivente.',
  msg_walking_to_target: 'Movendo Sobrevivente até o local...',
  msg_core_pulled: 'Recursos transferidos do Núcleo para sua Mochila!',
  msg_core_pushed: 'Excedente depositado no Núcleo Central!',
  msg_need_near_core: 'Aproxime-se do Núcleo Central para transferir itens (ou pesquise o Uplink Tier 3).',
  msg_repaired: 'Kit de Reparo aplicado!',
  msg_wave_warning: 'ALERTA: Assinaturas hostis detectadas na borda do setor! Verifique a munição das torres!',
  msg_wave_start: 'ONDA HOSTIL EM CURSO! Defenda o Núcleo Central!',
  msg_tech_locked: 'Desbloqueie a tecnologia correspondente primeiro.',
  msg_tech_unlocked: 'Tecnologia desbloqueada',
  msg_needs_ore: 'Extratores precisam ser posicionados sobre Sucata, Ferro, Carvão ou Cristal.',
  msg_phase_loaded: 'Carga entregue ao Núcleo Central.',
  msg_rocket_launch: 'MARCO DO NÚCLEO CONCLUÍDO! +250 HP restaurados no Outpost Core!',
  msg_launch_skipped: 'Animação de estabilização avançada.',
  msg_power_low: 'Alerta: Sobrecarga elétrica (<100%) — abasteça Geradores com Carvão ou Sucata!',
  msg_power_restored: 'Rede elétrica estabilizada em 100%.',
  msg_gamepad_connected: 'Controle conectado',
  msg_gamepad_disconnected: 'Controle desconectado',
  title_hint: 'WASD Move Sobrevivente | Mouse/Toque Constrói & Minera | Esteiras Abastecem Torres',
  statuses: {
    working: 'Operando',
    idle: 'Em Espera',
    no_power: 'Sem Energia',
    input_starved: 'Sem Insumo / Munição',
    output_full: 'Saída Cheia',
    no_resource: 'Sem Jazida',
    unpaired: 'Sem Par',
  },
  items: {
    scrap: 'Sucata Metálica',
    iron_ore: 'Minério de Ferro',
    coal: 'Carvão Mineral',
    energy_crystal: 'Cristal Energético',
    iron_plate: 'Placa de Ferro',
    steel_plate: 'Placa de Aço',
    power_cell: 'Célula de Energia',
    iron_gear: 'Engrenagem de Ferro',
    scrap_wire: 'Cabo Condutor',
    circuit: 'Circuito Industrial',
    ammo_round: 'Munição Balística',
    piercing_ammo: 'Munição Perfurante',
    repair_kit: 'Kit de Reparo',
    defense_core: 'Núcleo de Defesa',
  },
  enemies: {
    survivor: 'Sobrevivente (Jogador)',
    drone_scout: 'Drone Batedor Corrompido',
    scrap_crawler: 'Crawler de Sucata',
    drone_heavy: 'Drone Pesado de Cerco',
  },
  buildings: {
    belt_mk1: { name: 'Esteira Mk.I', desc: 'Move 2.2 itens/s. Leva minérios, combustível e munição às torres.' },
    belt_mk2: { name: 'Esteira Mk.II', desc: 'Esteira reforçada de alta vazão (4.5 itens/s).' },
    tunnel: { name: 'Túnel Subterrâneo', desc: 'Cruza até 5 tiles por baixo de muros e esteiras.' },
    splitter: { name: 'Divisor 1->3', desc: 'Divide munição ou placas igualmente entre até 3 linhas.' },
    merger: { name: 'Junção 3->1', desc: 'Unifica até 3 esteiras em 1 saída contínua.' },
    inserter: { name: 'Braço Inserter', desc: 'Transfere itens entre armazéns, esteiras, máquinas e torres.' },
    storage: { name: 'Armazém / Buffer', desc: 'Guarda até 200 itens para reserva de munição ou combustível.' },
    miner: { name: 'Extrator Mk.I', desc: 'Extrai Sucata, Ferro, Carvão ou Cristal (0.85/s, 2 MW).' },
    miner_mk2: { name: 'Extrator Mk.II', desc: 'Mineração pesada de alta rotação (2.0/s, 5 MW).' },
    smelter: { name: 'Fornalha', desc: 'Recicla sucata e funde ferro, aço e células de energia (3 MW).' },
    assembler: { name: 'Montador', desc: 'Fabrica engrenagens, cabos, circuitos, kits e munições (4 MW).' },
    generator: { name: 'Gerador Térmico', desc: 'Gera +25 MW queimando Carvão, Sucata ou Células de Energia.' },
    accumulator: { name: 'Acumulador', desc: 'Armazena 180 MJ para segurar picos das torres à noite.' },
    turret: { name: 'Torre de Defesa', desc: 'Atira automaticamente em hostis se abastecida com Munição (1.2 MW).' },
    wall: { name: 'Muro de Sucata', desc: 'Barricada blindada (320 HP) para conter ondas inimigas.' },
    research_lab: { name: 'Lab. de Pesquisa', desc: 'Consome insumos por esteira com eficiência 2x para Techs.' },
    outpost_core: { name: 'Núcleo Central (3x3)', desc: 'Coração do Outpost (+18 MW, 1000 HP). Recarrega o traje.' },
  },
  recipes: {
    recycle_scrap: 'Placa de Ferro (2 Sucatas)',
    smelt_iron: 'Placa de Ferro (1 Minério)',
    forge_steel: 'Placa de Aço (2 Placas + 1 Carvão)',
    refine_power_cell: 'Célula Energia (2 Cristais + 1 Placa)',
    craft_gear: 'Engrenagem (2 Placas)',
    craft_wire: '2x Cabo (1 Sucata + 1 Placa)',
    craft_ammo: '4x Munição (2 Placas + 1 Carvão)',
    craft_repair_kit: 'Kit Reparo (2 Placas + 2 Cabos)',
    craft_circuit: 'Circuito (1 Placa + 2 Cabos + 1 Cristal)',
    craft_piercing_ammo: '4x Munição Perf. (1 Aço + 1 Cristal + 2 Mun.)',
    craft_defense_core: 'Núcleo Defesa (2 Aço + 2 Circ. + 1 Célula)',
  },
  techs: {
    tier_1_logistics: {
      name: 'Tier 1: Logística Tática',
      desc: 'Desbloqueia Esteira Mk.II, Túnel, Divisor, Junção e Inserter.',
    },
    tier_2_fortification: {
      name: 'Tier 2: Metalurgia de Aço & Fortificação',
      desc: 'Desbloqueia Placa de Aço, Munição Perfurante, Acumulador e Lab. de Pesquisa.',
    },
    tier_3_suit_uplink: {
      name: 'Tier 3: Uplink Logístico do Traje',
      desc: 'EVOLUÇÃO DO TRAJE: Unifica sua Mochila ao Estoque do Núcleo Central em todo o mapa + Núcleo de Defesa!',
    },
    tier_4_heavy_industry: {
      name: 'Tier 4: Indústria Pesada & Overclock',
      desc: 'Desbloqueia Extrator Mk.II e controle de Overclock (50%–250%).',
    },
    sector_stabilization: {
      name: 'Tier 5: Sobrecarga do Setor',
      desc: 'Concede +50% de velocidade global para toda a fábrica.',
    },
  },
  phases: {
    phase_1: 'Marco 1: Perímetro Balístico Inicial',
    phase_2: 'Marco 2: Rede de Alta Tensão & Aço',
    phase_3: 'Marco 3: Matriz de Defesa Planetária',
  },
  tweak_labels: {
    seed: 'Semente do Setor',
    mining_speed_mult: 'Velocidade de Extração',
    belt_speed_mult: 'Velocidade das Esteiras',
    craft_speed_mult: 'Velocidade de Fabricação',
    power_output_mult: 'Geração Elétrica',
    day_cycle_seconds: 'Ciclo Dia/Noite (s)',
    threat_mult: 'Intensidade das Ondas Hostis',
    free_build: 'Construção Livre (Sandbox)',
  },
  tweak_descs: {
    seed: 'Semente determinística para patches de sucata, ferro, carvão e cristais',
    mining_speed_mult: 'Multiplicador global de velocidade dos Extratores',
    belt_speed_mult: 'Multiplicador global de velocidade das Esteiras e Roteadores',
    craft_speed_mult: 'Multiplicador global das Fornalhas e Montadores',
    power_output_mult: 'Multiplicador de energia do Núcleo e Geradores',
    day_cycle_seconds: 'Duração completa do ciclo Dia/Crepúsculo/Noite em segundos',
    threat_mult: 'Escala de inimigos à noite (0 = Modo Pacífico sem ataques)',
    free_build: 'Modo Sandbox (1 = construir e fabricar sem consumir recursos)',
  },
};

const EN: LocalizationBundle = {
  page_title: 'Scrapline — Industrial Automation & Survival',
  title_sub: 'Top-Down Industrial Automation, Conveyor Logistics & Outpost Defense',
  btn_new_factory: 'New Sector (Survival)',
  btn_continue: 'Continue Save',
  btn_demo: 'Demo Outpost (Live Action)',
  btn_colorblind: 'Color Mode',
  btn_color_mode: 'Colors',
  cb_modes: {
    default: 'Default',
    protanopia: 'Protanopia',
    deuteranopia: 'Deuteranopia',
    tritanopia: 'Tritanopia',
  },
  btn_scale: 'Text',
  btn_reduced_motion: 'Reduced Motion',
  state_on: 'On',
  state_off: 'Off',
  btn_lang: 'EN',
  btn_close: 'Close',
  phase_label: 'Sector Milestone',
  phase_complete: 'Sector Stabilized!',
  load_stockpile: 'Deliver to Core',
  skip_launch: 'Skip Pulse [Space]',
  tech_label: 'Research',
  no_active_tech: 'All Researched',
  tech_focus_lab: 'View Tech',
  power_gen: 'Output',
  power_use: 'Demand',
  power_stored: 'Battery',
  core_hp_label: 'Core HP',
  suit_hp_label: 'Health',
  suit_energy_label: 'Suit EN',
  bag_separate_badge: 'Separate Bag (Withdraw at Core [C])',
  bag_uplink_badge: 'Suit Uplink Active (Shared Core Stock)',
  btn_pull_core: 'Pull Core [C]',
  btn_push_core: 'Deposit',
  btn_handcraft: 'Hand Craft [K]',
  btn_use_repair: 'Repair [X]',
  btn_fire_blaster: 'Blaster [F]',
  btn_feed_machine: 'Load from Bag',
  btn_withdraw_storage: 'Take All to Bag',
  wave_day_label: 'Daylight',
  wave_dusk_label: 'Dusk Alert',
  wave_night_label: 'Hostile Wave',
  daytime: 'Day',
  nighttime: 'Night',
  btn_tech: 'Tech [T]',
  btn_stats: 'Stock [P]',
  btn_blueprints: 'Blueprints [B]',
  btn_tweak: 'Tweak [G]',
  btn_alt: 'Alt-Mode',
  btn_power_overlay: 'Power [V]',
  btn_save: 'Save',
  btn_mute: 'Audio [M]',
  audio_off_suffix: ' (OFF)',
  btn_help: 'Help [H]',
  cat_all: 'All',
  cat_logistics: 'Logistics',
  cat_extraction: 'Extraction',
  cat_production: 'Production',
  cat_power: 'Power',
  cat_defense: 'Defense',
  tool_cursor: 'Move / Interact / Mine [Esc]',
  tool_mine: 'Mining Beam [E]',
  tool_deconstruct: 'Dismantle [Right Click]',
  tool_blueprint_copy: 'Copy Blueprint [Ctrl+C]',
  inspector_title: 'Structure Inspector',
  inspector_recipe: 'Recipe',
  inspector_recipe_auto: 'Auto (Match Input)',
  inspector_overclock: 'Overclock',
  inspector_overclock_locked: 'Requires Tier 4: Heavy Industry',
  inspector_buffers: 'Buffers & Magazine',
  buf_in: 'IN',
  buf_out: 'OUT',
  inspector_rotate: 'Rotate [R]',
  inspector_dismantle: 'Dismantle (100% Refund)',
  btn_unlock_stockpile: 'Research Now',
  unlocked: 'Unlocked',
  locked_prereq: 'Requires previous Tier',
  status_locked_short: 'Locked',
  status_unaffordable_short: 'Missing in bag',
  stats_bag: 'Survivor Personal Backpack',
  stats_stockpile: 'Outpost Core Central Stockpile',
  stats_rates: 'Industrial Throughput (Rolling 60s / min)',
  stats_diagnostics: 'Factory & Defense Diagnostics',
  stats_produced: 'Produced/min',
  stats_consumed: 'Consumed/min',
  unit_per_min: '/min',
  bp_capture: 'Capture Map Region [Ctrl+C]',
  bp_starters: 'Tactical Outpost Blueprints',
  bp_saved: 'Your Captured Blueprints',
  bp_import_export: 'Share Base64 String (SLBP1:)',
  bp_import_btn: 'Import Blueprint',
  bp_copy_btn: 'Copy String',
  bp_stamp_btn: 'Stamp',
  bp_prefix: 'SL',
  bp_default_name: 'Blueprint',
  bp_imported_name: 'Imported',
  bp_starter_names: {
    'Reciclagem Dupla de Sucata': 'Dual Scrap Recycling Line',
    'Linha de Munição + 2 Torres': 'Ammo Assembler + 2 Turrets',
    'Usina Dupla + Acumulador': 'Dual Generator + Accumulator',
    Projeto: 'Blueprint',
    Importado: 'Imported',
  },
  tweak_title: 'Simulation & Survival Tuning',
  a11y_section_title: 'Accessibility & Display',
  audio_section_title: 'Audio Mix & Accessibility',
  audio_master: 'Master Volume',
  audio_sfx: 'SFX Volume',
  audio_ui: 'UI Volume',
  audio_ambient: 'Ambient Volume',
  audio_mono: 'Mono Audio',
  figures_title: 'SCRAPLINE — SpriteForge Pixel-Art Asset & Entity Catalog',
  figures_items_heading: 'ITEMS & AMMO',
  figures_buildings_heading: 'MACHINES & DEFENSES',
  tweak_reset: 'Reset Defaults',
  save_title: 'Save & Sector Manager',
  save_local: 'Save to Browser',
  save_export: 'Download Save (.json)',
  save_import: 'Import Save (.json)',
  save_new_seed: 'Generate New Sector',
  handcraft_title: 'Suit Pocket Crafting [K]',
  handcraft_hint: 'Recycle manually gathered scrap and ore to bootstrap your first machines and turret ammo.',
  victory_title: 'Hostile Sector Stabilized!',
  victory_desc:
    'All 3 Outpost Core Stabilization Milestones are complete! Your automated recycling, power, and defense network rules the sector.',
  victory_continue: 'Continue Survival (Endless Mode)',
  gameover_title: 'Outpost Core Destroyed!',
  gameover_desc:
    'Hostile night waves breached your perimeter and destroyed the Outpost Core. Expand your automated ammo lines and try again!',
  gameover_restart: 'Deploy New Outpost',
  victory_metric_ticks: 'Ticks',
  victory_metric_launches: 'Milestones',
  victory_metric_power: 'Power',
  victory_metric_buildings: 'Structures',
  victory_metric_kills: 'Hostiles Killed',
  help_title: 'Survival & Automation Guide — Scrapline',
  help_lines: [
    'WASD / Arrows: Move Survivor | Shift: Sprint | Mouse Wheel: Camera Zoom',
    'Left Click / Tap (ground or deposit): Walk into range, mine scrap/ore manually, or inspect structure',
    'Progressive Inventory: Early on, your Backpack is separate from the Core (press [C] near the Core to withdraw items). Unlock Tier 3 (Suit Logistics Uplink) to share Core stockpile globally!',
    'K: Toggle Pocket Hand-Crafting | F: Fire Suit Plasma Blaster | X: Use Repair Kit',
    'Defense Turrets: Only fire when supplied with Ammo via Conveyors/Inserters (or manual Load button)',
    'Drag Conveyor (Left Click): Auto-corner belt lines | R: Rotate | Right Click: Dismantle (100% refund)',
    'T: Tech & Milestones | P: Backpack & Stockpile | B: Blueprints | G: Tuning & Peaceful Mode',
  ],
  msg_saved: 'Progress saved to browser.',
  msg_loaded: 'Save loaded.',
  msg_bp_copied: 'Blueprint copied! Click map to stamp (R rotates).',
  msg_bp_imported: 'Blueprint validated and ready to stamp.',
  msg_bp_invalid: 'Invalid or corrupted blueprint.',
  msg_save_invalid: 'Invalid or incompatible save file.',
  msg_save_too_large: 'Save file exceeds 4 MB limit.',
  msg_save_storage_failed: 'Browser storage quota exceeded.',
  msg_no_save_found: 'No saved game found in browser.',
  msg_no_materials: 'Insufficient materials in Backpack (withdraw at Core [C] or unlock Tier 3 Suit Uplink).',
  msg_out_of_range: 'Out of suit reach — move Survivor closer.',
  msg_walking_to_target: 'Moving Survivor into range...',
  msg_core_pulled: 'Withdrew stockpile items from Outpost Core into Backpack!',
  msg_core_pushed: 'Deposited excess items into Outpost Core!',
  msg_need_near_core: 'Move closer to the Outpost Core to transfer items (or unlock Tier 3 Suit Uplink).',
  msg_repaired: 'Repair Kit applied!',
  msg_wave_warning: 'WARNING: Hostile signatures approaching sector edge! Check turret ammo!',
  msg_wave_start: 'HOSTILE WAVE INBOUND! Defend the Outpost Core!',
  msg_tech_locked: 'Research the required technology first.',
  msg_tech_unlocked: 'Technology unlocked',
  msg_needs_ore: 'Miners must be placed on Scrap, Iron, Coal, or Crystal patches.',
  msg_phase_loaded: 'Cargo delivered to Outpost Core.',
  msg_rocket_launch: 'SECTOR MILESTONE COMPLETE! +250 HP restored to Outpost Core!',
  msg_launch_skipped: 'Stabilization pulse skipped.',
  msg_power_low: 'Warning: Power grid brownout (<100%) — feed Coal or Scrap to Generators!',
  msg_power_restored: 'Power grid stabilized at 100%.',
  msg_gamepad_connected: 'Controller connected',
  msg_gamepad_disconnected: 'Controller disconnected',
  title_hint: 'WASD Moves Survivor | Click/Tap Builds & Mines | Conveyors Feed Turrets',
  statuses: {
    working: 'Working',
    idle: 'Idle',
    no_power: 'No Power',
    input_starved: 'No Input / Ammo',
    output_full: 'Output Full',
    no_resource: 'No Deposit',
    unpaired: 'Unpaired',
  },
  items: {
    scrap: 'Metal Scrap',
    iron_ore: 'Iron Ore',
    coal: 'Mineral Coal',
    energy_crystal: 'Energy Crystal',
    iron_plate: 'Iron Plate',
    steel_plate: 'Steel Plate',
    power_cell: 'Power Cell',
    iron_gear: 'Iron Gear',
    scrap_wire: 'Conductive Wire',
    circuit: 'Industrial Circuit',
    ammo_round: 'Ballistic Ammo',
    piercing_ammo: 'Piercing Ammo',
    repair_kit: 'Repair Kit',
    defense_core: 'Defense Core',
  },
  enemies: {
    survivor: 'Survivor (Player)',
    drone_scout: 'Corrupted Scout Drone',
    scrap_crawler: 'Scrap Crawler',
    drone_heavy: 'Heavy Siege Drone',
  },
  buildings: {
    belt_mk1: { name: 'Conveyor Mk.I', desc: 'Moves 2.2 items/s. Feeds ores, fuel, and turret ammo.' },
    belt_mk2: { name: 'Conveyor Mk.II', desc: 'Reinforced high-speed conveyor (4.5 items/s).' },
    tunnel: { name: 'Underground Tunnel', desc: 'Crosses up to 5 tiles beneath walls and belts.' },
    splitter: { name: 'Splitter 1->3', desc: 'Splits ammo or plates evenly across up to 3 outputs.' },
    merger: { name: 'Merger 3->1', desc: 'Merges up to 3 belts into 1 continuous line.' },
    inserter: { name: 'Inserter Arm', desc: 'Transfers items between storage, belts, machines, and turrets.' },
    storage: { name: 'Storage Buffer', desc: 'Stores up to 200 items to buffer turret ammo or fuel.' },
    miner: { name: 'Extractor Mk.I', desc: 'Extracts Scrap, Iron, Coal, or Crystal (0.85/s, 2 MW).' },
    miner_mk2: { name: 'Extractor Mk.II', desc: 'High-torque heavy extractor (2.0/s, 5 MW).' },
    smelter: { name: 'Smelter / Furnace', desc: 'Recycles scrap and smelts iron, steel, and power cells (3 MW).' },
    assembler: { name: 'Assembler', desc: 'Crafts gears, wire, circuits, repair kits, and ammo (4 MW).' },
    generator: { name: 'Fuel Generator', desc: 'Generates +25 MW burning Coal, Scrap, or Power Cells.' },
    accumulator: { name: 'Accumulator', desc: 'Stores 180 MJ to sustain night turret fire peaks.' },
    turret: { name: 'Defense Turret', desc: 'Fires automatically at hostiles when fed with Ammo (1.2 MW).' },
    wall: { name: 'Scrap Barricade', desc: 'Armored scrap wall (320 HP) to hold back hostile waves.' },
    research_lab: { name: 'Research Lab', desc: 'Consumes belted items at 2x science efficiency.' },
    outpost_core: { name: 'Outpost Core (3x3)', desc: 'Central base (+18 MW, 1000 HP). Recharges suit nearby.' },
  },
  recipes: {
    recycle_scrap: 'Iron Plate (2 Scrap)',
    smelt_iron: 'Iron Plate (1 Iron Ore)',
    forge_steel: 'Steel Plate (2 Plates + 1 Coal)',
    refine_power_cell: 'Power Cell (2 Crystal + 1 Plate)',
    craft_gear: 'Iron Gear (2 Plates)',
    craft_wire: '2x Wire (1 Scrap + 1 Plate)',
    craft_ammo: '4x Ammo (2 Plates + 1 Coal)',
    craft_repair_kit: 'Repair Kit (2 Plates + 2 Wire)',
    craft_circuit: 'Circuit (1 Plate + 2 Wire + 1 Crystal)',
    craft_piercing_ammo: '4x Piercing Ammo (1 Steel + 1 Crystal + 2 Ammo)',
    craft_defense_core: 'Defense Core (2 Steel + 2 Circuit + 1 Cell)',
  },
  techs: {
    tier_1_logistics: {
      name: 'Tier 1: Tactical Logistics',
      desc: 'Unlocks Conveyor Mk.II, Tunnel, Splitter, Merger, and Inserter.',
    },
    tier_2_fortification: {
      name: 'Tier 2: Steel Metallurgy & Fortification',
      desc: 'Unlocks Steel Plate, Piercing Ammo, Accumulator, and Research Lab.',
    },
    tier_3_suit_uplink: {
      name: 'Tier 3: Suit Logistics Uplink',
      desc: 'SUIT UPGRADE: Shares Outpost Core stockpile directly with your Backpack across the entire map + Defense Core!',
    },
    tier_4_heavy_industry: {
      name: 'Tier 4: Heavy Industry & Overclock',
      desc: 'Unlocks Extractor Mk.II and machine Overclocking (50%–250%).',
    },
    sector_stabilization: {
      name: 'Tier 5: Sector Overdrive',
      desc: 'Grants +50% global factory production and logistics speed.',
    },
  },
  phases: {
    phase_1: 'Milestone 1: Ballistic Perimeter',
    phase_2: 'Milestone 2: Steel & High-Voltage Grid',
    phase_3: 'Milestone 3: Planetary Defense Matrix',
  },
  tweak_labels: {
    seed: 'Sector Seed',
    mining_speed_mult: 'Extraction Speed',
    belt_speed_mult: 'Conveyor Speed',
    craft_speed_mult: 'Crafting Speed',
    power_output_mult: 'Power Output',
    day_cycle_seconds: 'Day/Night Cycle (s)',
    threat_mult: 'Hostile Wave Intensity',
    free_build: 'Free Build (Sandbox)',
  },
  tweak_descs: {
    seed: 'Deterministic seed for scrap piles, iron, coal, and crystal patches',
    mining_speed_mult: 'Global speed multiplier for Extractors',
    belt_speed_mult: 'Global speed multiplier for Conveyors and Routers',
    craft_speed_mult: 'Global speed multiplier for Smelters and Assemblers',
    power_output_mult: 'Global power multiplier for Outpost Core and Generators',
    day_cycle_seconds: 'Full sector Day/Dusk/Night cycle duration in seconds',
    threat_mult: 'Night enemy wave multiplier (0 = Peaceful factory mode)',
    free_build: 'Sandbox toggle (1 = build and craft without consuming resources)',
  },
};

export function getBundle(locale: Locale): LocalizationBundle {
  return locale === 'en' ? EN : PT_BR;
}
