import type { BuildingId, BuildingStatus, ItemId } from '../core/types';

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
  tool_cursor: string;
  tool_mine: string;
  tool_deconstruct: string;
  tool_blueprint_copy: string;
  inspector_title: string;
  inspector_recipe: string;
  inspector_recipe_auto: string;
  inspector_overclock: string;
  inspector_overclock_locked: string;
  inspector_geo_bonus: string;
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
  victory_title: string;
  victory_desc: string;
  victory_continue: string;
  victory_metric_ticks: string;
  victory_metric_launches: string;
  victory_metric_power: string;
  victory_metric_buildings: string;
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
  msg_tech_locked: string;
  msg_tech_unlocked: string;
  msg_needs_ore: string;
  msg_needs_vent: string;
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
  buildings: Record<BuildingId, { name: string; desc: string }>;
  recipes: Record<string, string>;
  techs: Record<string, { name: string; desc: string }>;
  phases: Record<string, string>;
  tweak_labels: Record<string, string>;
  tweak_descs: Record<string, string>;
}

const PT_BR: LocalizationBundle = {
  page_title: 'Scrapline — Automação Industrial & Sobrevivência',
  title_sub: 'Automação Industrial Top-Down & Defesa de Outpost',
  btn_new_factory: 'Nova Fábrica',
  btn_continue: 'Continuar Save',
  btn_demo: 'Fábrica de Demonstração (Showcase)',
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
  phase_label: 'Elevador Orbital',
  phase_complete: 'Todas as Fases Concluídas!',
  load_stockpile: 'Carregar Foguete',
  skip_launch: 'Pular Animação [Espaço/Enter]',
  tech_label: 'Pesquisa',
  no_active_tech: 'Pesquisas Concluídas',
  tech_focus_lab: 'Focar Lab',
  power_gen: 'Geração',
  power_use: 'Demanda',
  power_stored: 'Bateria',
  daytime: 'Dia',
  nighttime: 'Noite',
  btn_tech: 'Tech [T]',
  btn_stats: 'Produção [P]',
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
  cat_extraction: 'Mineração',
  cat_production: 'Indústria',
  cat_power: 'Energia',
  tool_cursor: 'Inspecionar / Minerar [Esc]',
  tool_mine: 'Laser de Mineração',
  tool_deconstruct: 'Desmontar [Botão Dir.]',
  tool_blueprint_copy: 'Copiar Blueprint [Ctrl+C]',
  inspector_title: 'Inspetor de Máquina',
  inspector_recipe: 'Receita',
  inspector_recipe_auto: 'Auto (Detectar por Insumo)',
  inspector_overclock: 'Overclock',
  inspector_overclock_locked: 'Requer Tier 4: Controle de Overclock',
  inspector_geo_bonus: 'Ressonância Geotérmica: +35% Velocidade Grátis',
  inspector_buffers: 'Buffers & Estoque',
  buf_in: 'ENT',
  buf_out: 'SAÍ',
  inspector_rotate: 'Girar [R]',
  inspector_dismantle: 'Desmontar (100% Reembolso)',
  btn_unlock_stockpile: 'Desbloquear com Estoque',
  unlocked: 'Desbloqueado',
  locked_prereq: 'Requer Tier anterior',
  status_locked_short: 'Bloqueado',
  status_unaffordable_short: 'Falta recurso',
  stats_stockpile: 'Estoque Global do Hub Orbital',
  stats_rates: 'Fluxo Industrial (Últimos 60s / min)',
  stats_diagnostics: 'Diagnóstico de Gargalos',
  stats_produced: 'Produzido/min',
  stats_consumed: 'Consumido/min',
  unit_per_min: '/min',
  bp_capture: 'Capturar Área do Mapa [Ctrl+C]',
  bp_starters: 'Blueprints Iniciais do Estúdio',
  bp_saved: 'Seus Blueprints Capturados',
  bp_import_export: 'Compartilhar String Base64 (SLBP1:)',
  bp_import_btn: 'Importar Blueprint',
  bp_copy_btn: 'Copiar Texto',
  bp_stamp_btn: 'Carimbar',
  bp_prefix: 'BP',
  bp_default_name: 'Projeto',
  bp_imported_name: 'Importado',
  bp_starter_names: {
    'Linha Fundição + Prensa 2x': 'Linha Fundição + Prensa 2x',
    'Manifold de Circuitos': 'Manifold de Circuitos',
    'Bloco Solar + Acumulador': 'Bloco Solar + Acumulador',
    Projeto: 'Projeto',
    Importado: 'Importado',
  },
  tweak_title: 'Configurações & Calibração',
  a11y_section_title: 'Acessibilidade & Exibição',
  audio_section_title: 'Mistura de Áudio & Acessibilidade',
  audio_master: 'Volume Geral',
  audio_sfx: 'Efeitos (SFX)',
  audio_ui: 'Interface (UI)',
  audio_ambient: 'Ambiente Industrial',
  audio_mono: 'Áudio Mono',
  figures_title: 'SCRAPLINE — Catálogo de Sprites Pixel Art & Entidades',
  figures_items_heading: 'ITENS',
  figures_buildings_heading: 'ESTRUTURAS',
  tweak_reset: 'Restaurar Padrões',
  save_title: 'Gerenciador de Save & Mundo',
  save_local: 'Salvar no Navegador',
  save_export: 'Baixar Save (.json)',
  save_import: 'Importar Save (.json)',
  save_new_seed: 'Gerar Novo Planeta',
  victory_title: 'Ascensão Orbital Concluída!',
  victory_desc:
    'Todas as 5 Fases do Elevador Orbital foram lançadas com sucesso. Sua linha de produção automatizada domina o planeta.',
  victory_continue: 'Continuar Megafábrica (Sandbox)',
  victory_metric_ticks: 'Ticks',
  victory_metric_launches: 'Lançamentos',
  victory_metric_power: 'Energia',
  victory_metric_buildings: 'Construções',
  help_title: 'Guia de Controle & Cadeias Produtivas',
  help_lines: [
    'WASD / Setas / Botão do Meio: Mover câmera | Scroll: Zoom | Home: Centralizar no Hub',
    'Cursor por Teclado: I/J/K/L move o cursor | Enter constrói/minera/inspeciona | Delete/Backspace desmonta',
    'Clique Esq. e Arraste (com Esteira): Cria curvas automáticas contínuas',
    'Clique Esq. (Cursor livre ou Laser sobre jazida): Mineração manual',
    'Botão Direito (ou arraste): Desmontar com 100% de reembolso',
    'R / Shift+R: Girar construção ou blueprint | Q: Pipeta sob o cursor',
    '1-9, 0: Barra rápida | [ / ]: Trocar categoria | Esc: Limpar ferramenta / fechar modal',
    'Alt: Alt-Mode | V: Camada da Rede Elétrica | Espaço: Pausar ou pular lançamento',
    'T: Tech & Elevador | P: Estatísticas | B / Ctrl+C: Blueprints | G: Config & Acessibilidade',
    'Controle (Gamepad): Analógico Esq. move câmera | Dir./D-Pad cursor (ou navega menus) | LT/RT zoom | A confirma | B desmonta/fecha | X gira | Y pipeta | LB/RB barra rápida | Select Alt-Mode | Start Ajuda',
    'Ressonância Geotérmica: Máquinas ao lado de fissuras ganham +35% velocidade grátis',
  ],
  msg_saved: 'Progresso salvo no navegador.',
  msg_loaded: 'Save carregado com sucesso.',
  msg_bp_copied: 'Blueprint copiado! Clique no mapa para carimbar (R gira).',
  msg_bp_imported: 'Blueprint validado e carregado para carimbo.',
  msg_bp_invalid: 'Blueprint inválido ou corrompido.',
  msg_save_invalid: 'Arquivo de save inválido ou corrompido.',
  msg_save_too_large: 'Arquivo excede o limite de 4 MB.',
  msg_save_storage_failed: 'Falha ao salvar no navegador (limite de espaço).',
  msg_no_save_found: 'Nenhum save salvo encontrado no navegador.',
  msg_no_materials: 'Recursos insuficientes no estoque do Hub.',
  msg_tech_locked: 'Desbloqueie a tecnologia correspondente primeiro.',
  msg_tech_unlocked: 'Tecnologia desbloqueada',
  msg_needs_ore: 'Extratores precisam ser posicionados sobre uma jazida mineral.',
  msg_needs_vent: 'Usina Geotérmica exige uma fissura de magma.',
  msg_phase_loaded: 'Carga transferida para o módulo orbital.',
  msg_rocket_launch: 'LANÇAMENTO ORBITAL CONFIRMADO! Próxima fase desbloqueada.',
  msg_launch_skipped: 'Animação de lançamento avançada.',
  msg_power_low: 'Alerta: Demanda elétrica excede geração (<100%).',
  msg_power_restored: 'Rede elétrica estabilizada em 100%.',
  msg_gamepad_connected: 'Controle conectado',
  msg_gamepad_disconnected: 'Controle desconectado',
  title_hint: 'Mouse/Esteiras | Teclado: WASD + IJKL + Enter | Controle compatível',
  statuses: {
    working: 'Operando',
    idle: 'Em Espera',
    no_power: 'Sem Energia',
    input_starved: 'Falta Insumo',
    output_full: 'Saída Cheia',
    no_resource: 'Sem Jazida',
    unpaired: 'Sem Par',
  },
  items: {
    iron_ore: 'Minério de Ferro',
    copper_ore: 'Minério de Cobre',
    coal: 'Carvão Mineral',
    stone: 'Rocha Bruta',
    quartz: 'Cristal de Quartzo',
    iron_ingot: 'Lingote de Ferro',
    copper_ingot: 'Lingote de Cobre',
    concrete: 'Concreto Industrial',
    glass_crystal: 'Vidro de Quartzo',
    steel_beam: 'Viga de Aço',
    silicon_wafer: 'Wafer de Silício',
    iron_plate: 'Chapa de Ferro',
    iron_gear: 'Engrenagem de Ferro',
    copper_wire: 'Fio de Cobre',
    circuit: 'Circuito Lógico',
    rotor: 'Rotor Eletromagnético',
    modular_frame: 'Estrutura Modular',
    processor: 'Processador Quântico',
    quantum_core: 'Núcleo Quântico',
  },
  buildings: {
    belt_mk1: { name: 'Esteira Mk.I', desc: 'Transporta 2.0 itens/s. Arraste para fazer curvas.' },
    belt_mk2: { name: 'Esteira Mk.II', desc: 'Alta vazão: 4.0 itens/s.' },
    belt_mk3: { name: 'Esteira Mk.III', desc: 'Transporte hiper-rápido: 8.0 itens/s.' },
    tunnel: { name: 'Túnel Subterrâneo', desc: 'Cruza até 5 blocos sob obstáculos (entrada -> saída).' },
    splitter: { name: 'Divisor 1->3', desc: 'Balanceia 1 entrada igualmente entre até 3 saídas.' },
    merger: { name: 'Junção 3->1', desc: 'Combina até 3 esteiras em 1 saída sem travamentos.' },
    inserter: { name: 'Braço Inserter', desc: 'Move itens entre baús, esteiras e máquinas (1.5/s).' },
    storage: { name: 'Baú Logístico', desc: 'Armazena até 200 itens com buffer direto.' },
    miner_mk1: { name: 'Extrator Mk.I', desc: 'Minera 0.75/s sobre jazidas. Consome 2 MW.' },
    miner_mk2: { name: 'Extrator Mk.II', desc: 'Mineração pesada de 1.8/s. Consome 5 MW.' },
    smelter: { name: 'Fornalha', desc: 'Funde minérios em lingotes, vidro e concreto (3 MW).' },
    constructor: { name: 'Prensa / Construtor', desc: 'Fabrica chapas, engrenagens e fios (4 MW).' },
    foundry: { name: 'Alto-Forno', desc: 'Ligas avançadas de 2 insumos: Aço e Silício (8 MW).' },
    assembler: { name: 'Montadora', desc: 'Monta Circuitos, Rotores, Processadores e Núcleos (12 MW).' },
    coal_generator: { name: 'Termelétrica', desc: 'Gera +25 MW queimando 1 Carvão a cada 4s.' },
    solar_panel: { name: 'Painel Solar', desc: 'Gera até +14 MW durante o ciclo diurno.' },
    accumulator: { name: 'Acumulador', desc: 'Armazena 180 MJ para suprir picos e a noite (15 MW).' },
    geothermal_plant: { name: 'Usina Geotérmica', desc: 'Gera +60 MW contínuos sobre fissuras vulcânicas.' },
    research_lab: { name: 'Lab. de Pesquisa', desc: 'Dobra a eficiência (2x) de itens enviados à pesquisa.' },
    orbital_hub: { name: 'Hub Orbital (3x3)', desc: 'Núcleo central indestrutível (+20 MW RTG) e elevador de carga.' },
  },
  recipes: {
    smelt_iron: 'Lingote de Ferro (1 Minério)',
    smelt_copper: 'Lingote de Cobre (1 Minério)',
    kiln_concrete: 'Concreto (2 Rochas)',
    smelt_glass: 'Vidro de Quartzo (1 Quartzo)',
    press_plate: 'Chapa de Ferro (1 Lingote)',
    cut_gear: 'Engrenagem (2 Lingotes)',
    draw_wire: '2x Fio de Cobre (1 Lingote)',
    forge_steel: 'Viga de Aço (2 Ferro + 1 Carvão)',
    dope_silicon: 'Wafer Silício (1 Vidro + 1 Carvão)',
    assemble_circuit: 'Circuito (1 Chapa + 2 Fios)',
    assemble_rotor: 'Rotor (2 Chapas + 2 Engren.)',
    assemble_frame: 'Estrutura Mod. (2 Aço + 1 Rotor)',
    assemble_processor: 'Processador (2 Circ. + 1 Wafer)',
    assemble_quantum: 'Núcleo Quântico (1 Est. + 2 Proc.)',
  },
  techs: {
    tier_1_logistics: { name: 'Tier 1: Logística Avançada', desc: 'Esteira Mk.II, Túnel, Divisor, Junção e Inserter.' },
    tier_2_metallurgy: { name: 'Tier 2: Metalurgia & Energia', desc: 'Alto-Forno, Termelétrica a Carvão e Lab. de Pesquisa.' },
    tier_3_electronics: { name: 'Tier 3: Eletrônica & Solar', desc: 'Montadora, Painel Solar e Acumulador.' },
    tier_4_overclock: { name: 'Tier 4: Overclock & Geotermia', desc: 'Overclock (50%-250%), Esteira Mk.III, Extrator Mk.II e Geotérmica.' },
    tier_5_quantum: { name: 'Tier 5: Computação Quântica', desc: 'Desbloqueia Processadores e Núcleos Quânticos de ponta.' },
    orbital_ascension: { name: 'Tier 6: Ascensão Orbital', desc: 'Concede Sobrecarga Orbital (+50% velocidade global).' },
  },
  phases: {
    phase_1: 'Fase 1: Estrutura do Elevador',
    phase_2: 'Fase 2: Cabos & Eletromagnetismo',
    phase_3: 'Fase 3: Matriz Estrutural',
    phase_4: 'Fase 4: Telemetria de Silício',
    phase_5: 'Fase 5: Núcleo de Propulsão Quântica',
  },
  tweak_labels: {
    seed: 'Semente do Planeta',
    mining_speed_mult: 'Velocidade de Mineração',
    belt_speed_mult: 'Velocidade das Esteiras',
    craft_speed_mult: 'Velocidade de Fabricação',
    power_output_mult: 'Geração de Energia',
    day_cycle_seconds: 'Duração do Ciclo Dia/Noite (s)',
    free_build: 'Construção Livre (Sandbox)',
  },
  tweak_descs: {
    seed: 'Semente determinística para geração de jazidas e fissuras geotérmicas',
    mining_speed_mult: 'Multiplicador global de velocidade dos Extratores Mk.I e Mk.II',
    belt_speed_mult: 'Multiplicador global das Esteiras, Túneis, Divisores e Junções',
    craft_speed_mult: 'Multiplicador global de fabricação nas máquinas industriais',
    power_output_mult: 'Multiplicador global de geração de energia (RTG, Carvão, Solar, Geotérmica)',
    day_cycle_seconds: 'Duração completa do ciclo dia/noite em segundos de simulação',
    free_build: 'Modo Sandbox (1 = construir livremente sem custo de estoque ou bloqueio de Tech)',
  },
};

const EN: LocalizationBundle = {
  page_title: 'Scrapline — Industrial Automation & Survival',
  title_sub: 'Top-Down Industrial Automation & Outpost Survival',
  btn_new_factory: 'New Factory',
  btn_continue: 'Continue Save',
  btn_demo: 'Demo Factory (Showcase)',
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
  phase_label: 'Orbital Elevator',
  phase_complete: 'All Orbital Phases Launched!',
  load_stockpile: 'Load Rocket',
  skip_launch: 'Skip Launch [Space/Enter]',
  tech_label: 'Research',
  no_active_tech: 'All Techs Researched',
  tech_focus_lab: 'Focus Lab',
  power_gen: 'Output',
  power_use: 'Demand',
  power_stored: 'Battery',
  daytime: 'Day',
  nighttime: 'Night',
  btn_tech: 'Tech [T]',
  btn_stats: 'Stats [P]',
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
  cat_extraction: 'Mining',
  cat_production: 'Production',
  cat_power: 'Power',
  tool_cursor: 'Inspect / Mine [Esc]',
  tool_mine: 'Mining Laser',
  tool_deconstruct: 'Dismantle [Right Click]',
  tool_blueprint_copy: 'Copy Blueprint [Ctrl+C]',
  inspector_title: 'Machine Inspector',
  inspector_recipe: 'Recipe',
  inspector_recipe_auto: 'Auto (Match Input)',
  inspector_overclock: 'Overclock',
  inspector_overclock_locked: 'Requires Tier 4: Overclock Control',
  inspector_geo_bonus: 'Geothermal Resonance: +35% Free Speed',
  inspector_buffers: 'Buffers & Inventory',
  buf_in: 'IN',
  buf_out: 'OUT',
  inspector_rotate: 'Rotate [R]',
  inspector_dismantle: 'Dismantle (100% Refund)',
  btn_unlock_stockpile: 'Unlock from Stockpile',
  unlocked: 'Unlocked',
  locked_prereq: 'Requires previous Tier',
  status_locked_short: 'Locked',
  status_unaffordable_short: 'Insufficient stock',
  stats_stockpile: 'Global Orbital Hub Stockpile',
  stats_rates: 'Industrial Throughput (Rolling 60s / min)',
  stats_diagnostics: 'Bottleneck Diagnostics',
  stats_produced: 'Produced/min',
  stats_consumed: 'Consumed/min',
  unit_per_min: '/min',
  bp_capture: 'Capture Map Region [Ctrl+C]',
  bp_starters: 'Studio Starter Blueprints',
  bp_saved: 'Your Captured Blueprints',
  bp_import_export: 'Share Base64 String (SLBP1:)',
  bp_import_btn: 'Import Blueprint',
  bp_copy_btn: 'Copy String',
  bp_stamp_btn: 'Stamp',
  bp_prefix: 'BP',
  bp_default_name: 'Blueprint',
  bp_imported_name: 'Imported',
  bp_starter_names: {
    'Linha Fundição + Prensa 2x': '2x Smelter + Constructor Line',
    'Manifold de Circuitos': 'Circuit Manifold',
    'Bloco Solar + Acumulador': 'Solar + Accumulator Block',
    Projeto: 'Blueprint',
    Importado: 'Imported',
  },
  tweak_title: 'Settings & Studio Tuning',
  a11y_section_title: 'Accessibility & Display',
  audio_section_title: 'Audio Mix & Accessibility',
  audio_master: 'Master Volume',
  audio_sfx: 'SFX Volume',
  audio_ui: 'UI Volume',
  audio_ambient: 'Ambient Volume',
  audio_mono: 'Mono Audio',
  figures_title: 'SCRAPLINE — Pixel-Art Sprite & Entity Catalog',
  figures_items_heading: 'ITEMS',
  figures_buildings_heading: 'BUILDINGS',
  tweak_reset: 'Reset Defaults',
  save_title: 'Save & World Manager',
  save_local: 'Save to Browser',
  save_export: 'Download Save (.json)',
  save_import: 'Import Save (.json)',
  save_new_seed: 'New Planet Seed',
  victory_title: 'Orbital Ascension Complete!',
  victory_desc:
    'All 5 Orbital Cargo Phases have launched successfully. Your automated foundry spans the exoplanet.',
  victory_continue: 'Continue Megafactory (Sandbox)',
  victory_metric_ticks: 'Ticks',
  victory_metric_launches: 'Launches',
  victory_metric_power: 'Power',
  victory_metric_buildings: 'Buildings',
  help_title: 'Controls & Production Chain Guide',
  help_lines: [
    'WASD / Arrows / Middle-Drag: Pan camera | Wheel: Zoom | Home: Center on Hub',
    'Keyboard Cursor: I/J/K/L moves tile cursor | Enter places/mines/inspects | Delete/Backspace dismantles',
    'Left Click & Drag (Belt selected): Auto-orient conveyor line & corners',
    'Left Click (Empty Cursor or Mining Laser on Ore): Manual Mining Laser',
    'Right Click / Drag: Dismantle building with 100% refund',
    'R / Shift+R: Rotate building or blueprint | Q: Pipette tool from hovered building',
    '1-9, 0: Quick select hotbar slot | [ / ]: Switch category | Esc: Clear tool / close modal',
    'Alt: Alt-Mode | V: Power Overlay | Space: Pause or skip rocket animation',
    'T: Tech & Orbital Phases | P: Stats | B / Ctrl+C: Blueprints | G: Settings & Accessibility',
    'Gamepad: Left Stick pan | Right Stick/D-Pad cursor (or modal nav) | LT/RT zoom | A confirm | B dismantle/close | X rotate | Y pipette | LB/RB cycle slots | Select Alt-Mode | Start Help',
    'Geothermal Resonance: Machines adjacent to magma vents run +35% faster for free',
  ],
  msg_saved: 'Factory saved to browser storage.',
  msg_loaded: 'Save loaded successfully.',
  msg_bp_copied: 'Blueprint ready! Click map to stamp (R rotates).',
  msg_bp_imported: 'Blueprint validated and ready to stamp.',
  msg_bp_invalid: 'Invalid or corrupted blueprint string.',
  msg_save_invalid: 'Invalid or corrupted save file.',
  msg_save_too_large: 'Save file exceeds the 4 MB size limit.',
  msg_save_storage_failed: 'Failed to save to browser storage (quota exceeded).',
  msg_no_save_found: 'No saved factory found in browser storage.',
  msg_no_materials: 'Insufficient materials in Hub stockpile.',
  msg_tech_locked: 'Research the required technology tier first.',
  msg_tech_unlocked: 'Technology unlocked',
  msg_needs_ore: 'Miners must be placed on an ore deposit.',
  msg_needs_vent: 'Geothermal Plant requires a magma vent tile.',
  msg_phase_loaded: 'Cargo loaded into orbital rocket pod.',
  msg_rocket_launch: 'ORBITAL LAUNCH CONFIRMED! Next cargo phase unlocked.',
  msg_launch_skipped: 'Rocket launch animation skipped.',
  msg_power_low: 'Warning: Power demand exceeds generation (<100%).',
  msg_power_restored: 'Power grid stabilized at 100%.',
  msg_gamepad_connected: 'Gamepad connected',
  msg_gamepad_disconnected: 'Gamepad disconnected',
  title_hint: 'Mouse/Belts | Keyboard: WASD + IJKL + Enter | Gamepad supported',
  statuses: {
    working: 'Working',
    idle: 'Idle',
    no_power: 'No Power',
    input_starved: 'Input Starved',
    output_full: 'Output Full',
    no_resource: 'No Deposit',
    unpaired: 'Unpaired',
  },
  items: {
    iron_ore: 'Iron Ore',
    copper_ore: 'Copper Ore',
    coal: 'Coal',
    stone: 'Raw Stone',
    quartz: 'Quartz Crystal',
    iron_ingot: 'Iron Ingot',
    copper_ingot: 'Copper Ingot',
    concrete: 'Concrete',
    glass_crystal: 'Quartz Glass',
    steel_beam: 'Steel Beam',
    silicon_wafer: 'Silicon Wafer',
    iron_plate: 'Iron Plate',
    iron_gear: 'Iron Gear',
    copper_wire: 'Copper Wire',
    circuit: 'Logic Circuit',
    rotor: 'Rotor',
    modular_frame: 'Modular Frame',
    processor: 'Quantum Processor',
    quantum_core: 'Quantum Core',
  },
  buildings: {
    belt_mk1: { name: 'Belt Mk.I', desc: 'Moves 2.0 items/s. Drag to curve.' },
    belt_mk2: { name: 'Belt Mk.II', desc: 'Fast belt: 4.0 items/s.' },
    belt_mk3: { name: 'Belt Mk.III', desc: 'Hyper belt: 8.0 items/s.' },
    tunnel: { name: 'Underground Tunnel', desc: 'Crosses up to 5 tiles under obstacles.' },
    splitter: { name: 'Splitter 1->3', desc: 'Splits 1 input evenly across up to 3 exits.' },
    merger: { name: 'Merger 3->1', desc: 'Merges up to 3 belts cleanly into 1 exit.' },
    inserter: { name: 'Inserter Arm', desc: 'Transfers items between chests, belts & machines (1.5/s).' },
    storage: { name: 'Storage Chest', desc: 'Stores up to 200 items with direct belt buffer.' },
    miner_mk1: { name: 'Miner Mk.I', desc: 'Extracts 0.75/s on ore deposits (2 MW).' },
    miner_mk2: { name: 'Miner Mk.II', desc: 'Heavy mining at 1.8/s (5 MW).' },
    smelter: { name: 'Smelter', desc: 'Smelts ores into ingots, glass, and concrete (3 MW).' },
    constructor: { name: 'Constructor', desc: 'Presses plates, cuts gears, and draws wire (4 MW).' },
    foundry: { name: 'Foundry', desc: 'Dual-input alloys: Steel Beams & Silicon (8 MW).' },
    assembler: { name: 'Assembler', desc: 'Builds Circuits, Rotors, Frames, Processors & Cores (12 MW).' },
    coal_generator: { name: 'Coal Generator', desc: 'Generates +25 MW burning 1 Coal every 4s.' },
    solar_panel: { name: 'Solar Panel', desc: 'Generates up to +14 MW during daylight.' },
    accumulator: { name: 'Accumulator', desc: 'Stores 180 MJ for night & peak demand (15 MW).' },
    geothermal_plant: { name: 'Geothermal Plant', desc: 'Generates +60 MW continuously on magma vents.' },
    research_lab: { name: 'Research Lab', desc: 'Doubles (2x) science value of delivered items.' },
    orbital_hub: { name: 'Orbital Hub (3x3)', desc: 'Indestructible core (+20 MW RTG) & cargo elevator.' },
  },
  recipes: {
    smelt_iron: 'Iron Ingot (1 Ore)',
    smelt_copper: 'Copper Ingot (1 Ore)',
    kiln_concrete: 'Concrete (2 Stone)',
    smelt_glass: 'Quartz Glass (1 Quartz)',
    press_plate: 'Iron Plate (1 Ingot)',
    cut_gear: 'Iron Gear (2 Ingots)',
    draw_wire: '2x Copper Wire (1 Ingot)',
    forge_steel: 'Steel Beam (2 Iron + 1 Coal)',
    dope_silicon: 'Silicon Wafer (1 Glass + 1 Coal)',
    assemble_circuit: 'Circuit (1 Plate + 2 Wire)',
    assemble_rotor: 'Rotor (2 Plates + 2 Gears)',
    assemble_frame: 'Modular Frame (2 Steel + 1 Rotor)',
    assemble_processor: 'Processor (2 Circ. + 1 Wafer)',
    assemble_quantum: 'Quantum Core (1 Frame + 2 Proc.)',
  },
  techs: {
    tier_1_logistics: { name: 'Tier 1: Advanced Logistics', desc: 'Unlocks Belt Mk.II, Tunnel, Splitter, Merger & Inserter.' },
    tier_2_metallurgy: { name: 'Tier 2: Metallurgy & Coal', desc: 'Unlocks Foundry, Coal Generator & Research Lab.' },
    tier_3_electronics: { name: 'Tier 3: Electronics & Solar', desc: 'Unlocks Assembler, Solar Panel & Accumulator.' },
    tier_4_overclock: { name: 'Tier 4: Overclock & Geothermal', desc: 'Unlocks Overclock (50%-250%), Belt Mk.III, Miner Mk.II & Geothermal.' },
    tier_5_quantum: { name: 'Tier 5: Quantum Computing', desc: 'Unlocks end-game Processors and Quantum Cores.' },
    orbital_ascension: { name: 'Tier 6: Orbital Ascension', desc: 'Grants Orbital Overdrive (+50% global speed boost).' },
  },
  phases: {
    phase_1: 'Phase 1: Elevator Anchor',
    phase_2: 'Phase 2: Electromagnetics',
    phase_3: 'Phase 3: Structural Matrix',
    phase_4: 'Phase 4: Silicon Telemetry',
    phase_5: 'Phase 5: Quantum Propulsion Core',
  },
  tweak_labels: {
    seed: 'Planet Seed',
    mining_speed_mult: 'Mining Speed Multiplier',
    belt_speed_mult: 'Belt Speed Multiplier',
    craft_speed_mult: 'Crafting Speed Multiplier',
    power_output_mult: 'Power Output Multiplier',
    day_cycle_seconds: 'Day/Night Cycle Duration (s)',
    free_build: 'Free Build (Sandbox)',
  },
  tweak_descs: {
    seed: 'Deterministic PRNG seed for exoplanet vein and geothermal rift generation',
    mining_speed_mult: 'Global extraction speed multiplier for Mk.I and Mk.II miners',
    belt_speed_mult: 'Global speed multiplier for belts, underground tunnels, splitters, and mergers',
    craft_speed_mult: 'Global crafting speed multiplier for smelters, constructors, foundries, and assemblers',
    power_output_mult: 'Global power generation multiplier for RTG, coal, solar, and geothermal plants',
    day_cycle_seconds: 'Full planet day/night rotation duration in simulation seconds',
    free_build: 'Sandbox toggle (1 = construct buildings without stockpile cost or tech locks)',
  },
};

export function getBundle(locale: Locale): LocalizationBundle {
  return locale === 'en' ? EN : PT_BR;
}
