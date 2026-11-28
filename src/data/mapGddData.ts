export interface GddZoneSpec {
  id: 'downtown' | 'condos' | 'corporate' | 'shops' | 'residential' | 'school' | 'beach' | 'morro' | 'plaza' | 'river';
  name: string;
  shortLabel: string;
  boundsLabel: string;
  colorHex: string;
  svgRect: { x: number; z: number; w: number; d: number };
  summary: string;
  blocks: string[];
  assets: string[];
  unityRules: string[];
}

export interface GddMorroFix {
  id: string;
  area: string;
  bugBefore: string;
  fixApplied: string;
  unityPortRule: string;
}

export interface GddSeparationRule {
  district: string;
  coordinates: string;
  borderRule: string;
  whatRemoved: string;
  whatAdded: string;
}

export interface GddExplicitRule {
  code: string;
  title: string;
  scope: string;
  rule: string;
  unityRequirement: string;
}

export const GDD_MAP_METRICS = [
  { label: 'Desnível Total', value: '-0,85m → +13,8m', note: 'Cais/Praia (-0,85m), Baixada (0m), Alta (+9m), Mirante (+13,8m)' },
  { label: 'Malha Viária Expandida', value: 'X ∈ [-153, +153]', note: 'Avenidas externas X=±148 + 6 quadras largas de 33m × 23m' },
  { label: 'Prédios 2-em-1 & Vendas', value: '6 Complexos Novos', note: '3 residenciais largos 2-em-1 + 3 vendas c/ outdoors & estacionamento' },
  { label: 'Residencial & Escola', value: '10 Quadras + E.M.', note: '40 lotes murados, E.M. Cidade Nova (-17,-85) & Mirante (+13,8m)' },
  { label: 'Shopping, Comida & Moda', value: '7 Quadras + Quiosques', note: 'Shopping, Gastronomia (+51), Moda (+85) & Quiosques da Praia' },
  { label: 'Hidrologia & Botânica', value: 'Rio + Baía + Ilha', note: 'Nascente (84,114) → Rio (5 barcos) + Praia Oeste, Ilha do Sol & Reflorestamento' },
];

export interface GddSupremePillar {
  code: string;
  title: string;
  description: string;
  unityStandard: string;
}

export const GDD_SUPREME_RULE: GddSupremePillar[] = [
  {
    code: 'PILAR 01',
    title: 'Separe Tudo em Partes e Grupos Nomeados',
    description:
      'Mantenha rodas (5 raios duplos com disco/pinça), portas (com maçanetas, frisos e retrovisores), capô, faróis/lanternas/neblina, vidros e interior/volante em grupos separados e claramente nomeados.',
    unityStandard: 'Grupo_Chassi (c/ Panel Gaps, Grade, Antena, Limpadores) · Grupo_Rodas · Grupo_Portas · Grupo_Capo · Grupo_Farois_Lanternas · Grupo_Vidros · Grupo_Interior',
  },
  {
    code: 'PILAR 02',
    title: 'Padronize Pivôs e Centros de Rotação',
    description:
      'Garanta que peças que giram ou abrem (rodas vazadas de 5 raios duplos, portas articuladas, capô, porta-malas e volante/guidão) nasçam com o ponto de rotação exatamente na dobradiça ou centro geométrico real.',
    unityStandard: 'Roda_* no centro do pneu · Porta_* na dobradiça dianteira · Capo_Pivo na dobradiça do para-brisa · Volante_Pivo no eixo da coluna',
  },
  {
    code: 'PILAR 03',
    title: 'AI Studio como Protótipo de Visual, Acabamento e Código',
    description:
      'Use o AI Studio como protótipo ágil de visual, acabamento externo (grade texturizada com filetes, entrada inferior e neblina, frisos pretos nas janelas, antena e linhas de recorte) e lógica C# nativa para o Unity.',
    unityStandard: 'ControleVeiculo50.cs · InteragirVeiculo50.cs · Fabrica50Veiculos.cs · TrafegoCidade50.cs · Gerador_<Veiculo>.cs',
  },
  {
    code: 'PILAR 04',
    title: 'Modelagem Orgânica: Bevel, Alta Segmentação, Lathe/Tube & PBR',
    description:
      'Na criação de qualquer modelo 3D: use Bevel / Chamfer (chanfro) para arredondar quinas da fuselagem e portas; High segment count / Mais segmentos (32–40 segs + computeVertexNormals) em rotores, turbinas e esquis; LatheGeometry / TubeGeometry (e ExtrudeGeometry chanfrado) substituindo BoxGeometry no corpo; e PBR Materials (MeshStandardMaterial / MeshPhysicalMaterial) para brilho metálico, vidro reflexivo na cabine e sombras suaves.',
    unityStandard: 'Bevel/Chamfer · 32–40 Segs + Smooth Shading · Lathe/Tube/ExtrudeGeometry (Zero BoxGeometry) · PBR Standard/Physical (URP Lit)',
  },
];

export const GDD_EXPLICIT_RULES: GddExplicitRule[] = [
  {
    code: 'REGRA-00 [SUPREMA]',
    title: 'Partes Nomeadas, Pivôs Padronizados, Modelagem Orgânica/PBR & Protótipo Unity',
    scope: 'Regra Suprema Permanente · Web 3D + Scripts C# + Toda Atualização Nova',
    rule: 'Todo veículo e atualização nova deve: (1) manter rodas (vazadas em 5 raios duplos mostrando disco e pinça), portas (c/ maçanetas, frisos pretos e retrovisores aerodinâmicos), capô, faróis/lanternas/neblina, vidros e interior/volante separados em grupos bem nomeados; (2) posicionar pivôs exatamente no ponto real de rotação/abertura; (3) manter o acabamento externo completo (grade preta texturizada com filetes horizontais, entrada de ar inferior, limpadores articulados, frisos pretos nas janelas, antena no teto e linhas finas de recorte panel gaps); e (4) seguir a regra suprema de modelagem 3D: Bevel / Chamfer (chanfro) nas quinas de fuselagem e portas, High segment count / Mais segmentos (32–40 segmentos radiais + computeVertexNormals / smooth shading) em rotores, turbinas e esquis, LatheGeometry / TubeGeometry (e ExtrudeGeometry chanfrado) criando curvas orgânicas e aerodinâmicas no lugar de BoxGeometry, e PBR Materials (MeshStandardMaterial / MeshPhysicalMaterial) garantindo brilho metálico na lataria, vidro transparente reflexivo na cabine e sombras suaves.',
    unityRequirement: 'Preservar Grupo_Rodas (5 raios duplos + Disco_Freio + Pinca_Freio), Grupo_Portas, Grupo_Capo, Grupo_Farois_Lanternas, Grupo_Vidros e Grupo_Interior fora do batch estático de Grupo_Chassi; aplicar malhas suaves chanfradas (sem caixas low-poly blocadas), alta tesselação radial, normais suavizadas e shaders PBR URP Lit (Metallic/Smoothness + vidro transparente reflexivo) em Fabrica50Veiculos.cs e Gerador_<Veiculo>.cs.',
  },
  {
    code: 'REGRA-01',
    title: 'Relevo Escalonado com Parte Mais Baixa (-0,85m) e Parte Mais Alta (+13,8m)',
    scope: 'cityElevation · Cais Baixo, Baixada, Ladeiras & Mirante Sul',
    rule: 'Todo o mapa urbano deve respeitar a curva altimétrica unificada: leito do Rio (-1,25m) e Cais Baixo com píer náutico (-0,85m) formando a parte mais baixa; Baixada (0,00m); Terraço Comercial (+2,25m); Av. Panorâmica Média (+4,50m); Residencial 1 (+6,75m); Cidade Alta (+9,00m); e o platô do Mirante Alto da Serra Sul (+13,80m) formando a parte urbana mais alta conectada por rampa pavimentada em X = 0.',
    unityRequirement: 'Replicar cityRoadY(z), blockTerraceY(z) e cityBasinTerrainY(x,z) no C# mantendo saias de arrimo (≥2,8m) em todos os platôs elevados e inclinação de pitch nos veículos nas duas ladeiras.',
  },
  {
    code: 'REGRA-02',
    title: 'Hidrologia Contínua: Nascente na Serra + Córrego Sinuoso + Rio com Barcos',
    scope: 'Morro Norte (84,114) · Galeria Marginal (Z=34) · Rio Central (Z=8..26)',
    rule: 'A água nasce obrigatoriamente na Nascente rochosa com cachoeira na Serra Norte (X=+84, Z=+114), percorre o Córrego sinuoso (creekCenterX) entre pedras musgosas, corredeiras espumantes e pinguela de madeira (Z=62), passa por galeria sob a Marginal Norte (Z=34) e deságua no Rio Central navegável, onde operam embarcações reais do catálogo (4 navegando + 1 atracada no píer do Cais Baixo).',
    unityRequirement: 'Usar shader único de água corrente (UV scroll X/Y sincronizado), CidadeAguaAnimada e CidadeTriggerAgua no canal principal + colisor de ponte/galeria em Z=34.',
  },
  {
    code: 'REGRA-03',
    title: 'Vegetação Botânica Multi-Polígono (Proibido Árvore ou Arbusto de 1 Polígono)',
    scope: 'cityVegetation · Ipês, Árvores Urbanas, Mata Atlântica, Coqueiros & Arbustos',
    rule: 'Nenhuma árvore ou arbusto pode ser modelado como um único cilindro/cone/esfera. Árvores folhosas exigem raízes sapopembas, tronco curvado em segmentos, 4 galhos primários bifurcados, 4 sub-ramos e copa de 13 aglomerados de folhagem orgânica; palmeiras e coqueiros da praia exigem tronco curvo anelado em 9 segmentos, palmito, cacho de cocos e 14 frondes pinadas arqueadas com folíolos; arbustos exigem 7 moitas orgânicas com botões florais coloridos.',
    unityRequirement: 'Usar prefabs LOD0 com meshes fundidas por espécie (tronco + cocos + frondes instanciadas com shader de vento sincronizado à Bandeira) e manter o leito do córrego livre de troncos.',
  },
  {
    code: 'REGRA-04',
    title: 'Sinalização Viária Rica & Pontos de Ônibus Modernos Fora da Pista',
    scope: 'Pórticos Viários · Placas de Esquina · Mapas · Abrigos Linha 50',
    rule: 'A cidade deve conter pórticos metálicos aéreos sobre avenidas arteriais (vão livre ≥5,6m), placas azuis de nome de rua nas esquinas, totens iluminados de mapa guia, placas regulamentares/advertência (PARE, 60 km/h, Ladeira 11%, Faixa de Pedestre, Proibido Estacionar, Placas Turísticas de Nascente e Mirante) e abrigos de ônibus completos (4 pilares, teto iluminado, vidro, banco apoiado em 3 pés, painel MUPI e totem Linha 50 sempre sobre a calçada).',
    unityRequirement: 'Nunca posicionar abrigos, bancos ou placas dentro da caixa de rolamento (10,4m); manter clearance mínimo de 5,3m sob pórticos e passarela.',
  },
  {
    code: 'REGRA-05',
    title: 'Coerência Espacial: Zero Lojas Sem Sentido no Morro ou Viradas Contra Muros',
    scope: 'Base do Morro (Z=38,8) · Terraço Z=-51 · Rua das Lojas Z=-23,5',
    rule: 'Lojas não podem invadir o leito de avenidas (ex.: X=-34) nem olhar contra muros de arrimo ou fundos de prédios. Na base do Morro da Esperança são permitidos exclusivamente comércios comunitários autênticos (Mercearia Esperança, Espetinho da Laje, Açaí do Morro, Corte Real Barber) posicionados nos intervalos livres entre avenidas e escadões; no Terraço Z=-51, fachadas da face sul devem abrir para avenidas transversais ou escadas traseiras.',
    unityRequirement: 'Validar orientação (forward vector voltado para calçada pública acessível na NavMesh) e testar AABB contra a malha viária antes do Bake no Unity.',
  },
  {
    code: 'REGRA-06',
    title: 'Contraste Brasileiro: Escola Pública, Praia Oeste Ponta Negra & Ilha do Sol',
    scope: 'E.M. Cidade Nova (-17,-85) · Praia Oeste (X < -176) · Ilha do Sol (-252,-10)',
    rule: 'A cidade integra contraste urbano legível: Morro da Esperança no maciço Norte; setor financeiro e Cidade Alta; Escola Pública E.M. Cidade Nova (-17,-85 @ +6,75m) com escada/rampa e Área Escolar; e no flanco esquerdo (-X) a Praia Oeste estilo Ponta Negra ligada pela Av. Beira-Mar (-162), grande calçadão de 9m (+0,30m) com 3 escadarias, praça semicircular com arco em onda, caminho sinuoso na areia, 7 lojas/quiosques, cadeiras/espreguiçadeiras e Ponte em Arco até a Ilha do Sol (-252,-10).',
    unityRequirement: 'Manter a muralha sul do rio contínua até X = -176,2, gerar terreno contínuo da Praia Oeste/Baía/Ilha via cityBasinTerrainY e InstancedMesh botânico nas zonas de reflorestamento.',
  },
  {
    code: 'REGRA-07',
    title: 'Padrão 3D de Frota Pesada & Carga (Parabrisa Aberto, Grade Saliente & Zero Caixas)',
    scope: 'heavyVehicles · Ônibus, BRT, Caminhões, Furgões, Ambulância & Utilitários',
    rule: 'Todo veículo pesado ou de carga exige cabine dividida em capô inferior + parede traseira + testeira + colunas A deixando o parabrisa 100% visível com painel e bancos internos (proibido bloco sólido cobrindo o vidro), para-lamas dianteiros contornados ao ângulo do capô (zero orelhas quadradas em vans/ambulâncias) e grade frontal + faróis posicionados à frente do chanfro do nariz (frontZ >= noseMaxZ - 0.005m). Inclui chassi em longarinas com cardã/diferencial, sanfona de 9 dobras no BRT, pistão hidráulico na caçamba, funil/escada na betoneira, manômetros/escada 15 degraus nos bombeiros, teto médico/estrobos na ambulância, exaustor no food truck e ciclone na varredeira.',
    unityRequirement: 'Espelhar exatamente heavyVehicles.ts em Fabrica50Veiculos.MontarVeiculoTerrestre com Cabine_Inferior + Teto_Cabine + Parabrisa aberto e grade/faróis salientes (+0.02f).',
  },
  {
    code: 'REGRA-08',
    title: 'Conversíveis Padrão VHC-52, Motos/ATV Cyberquad & Regra Única Anti-Bug',
    scope: 'specialVehicles + wheeledVehicles + wheelsAndInterior · Portas, Bancos, Guidões & Retrovisores',
    rule: 'Regra única anti-bug para todos os veículos na Web e Unity: (1) Portas 100% rentes em X = ±(larg*0.495 - 0.034) sobre núcleo recuado (0,84×larg) com soleira, para-lama e pilar B; (2) Altura mínima sobre rodas wheelRadius*2 + 0.042m; (3) Todos os carros sem teto usam banco concha multi-peça padrão VHC-52 diferenciado por modelo (styleId % 5), twin_rollbar ancorado em rearY, retrovisor interno preso na moldura superior do parabrisa e buggy em cockpit tubular aberto; (4) Motos, scooters, trike, jetski e ATV Cyberquad exigem guidão conectado por risers/clip-ons/coluna de direção à mesa superior + retrovisores presos diretamente no manete (zero peças flutuantes) e suspensão A-arm aparente no ATV.',
    unityRequirement: 'Validar corpoH >= (raioRoda * 2 + 0.042 - vao), Bancos/Santantonio/Retrovisor_Interno ancorados, Riser_Guidao/Coluna_Direcao conectados e ATV angular em Fabrica50Veiculos.cs antes do port Unity.',
  },
  {
    code: 'REGRA-09',
    title: 'Frota Aérea pelo Mapa Mental: Helicópteros Sem Bolha Flutuante & Aviões/Jatos Únicos',
    scope: 'airVehicles · VHC-48, VHC-49 e VHC-87..100 (Helicópteros, Aviões & Caças)',
    rule: 'Helicópteros abandonam a esfera flutuante no nariz para adotar fuselagem vazada com para-brisa envolvente embutido em colunas A, montante central, janelas inferiores de queixo, interior visível (bancos, manche cíclico e tela MFD), turbinas gêmeas superiores com exaustores, rotor com swashplate/pitch-links, estabilizador horizontal com endplates e kits únicos: Apache (cabine tandem, radar Longbow, canhão 30mm, TADS e stub-wings recuadas com foguetes/Hellfire), Stealth (casco facetado + V-tail + Fenestron), VIP (Fenestron + degraus), Polícia (FLIR + holofote) e Resgate/Skycrane (guincho + gancho inferior). Aviões e jatos usam fuselagens esculpidas e asas afiladas distintas para Cessna, Hidroavião, Biplano radial, King Air T-Tail, Cargueiro com rampa, Lear VIP, F-22, F-16, Acrobático e Concorde.',
    unityRequirement: 'Sincronizar MontarHelicoptero e MontarAviaoOuJato em Fabrica50Veiculos.cs garantindo zero esfera protuberante fora do contorno da fuselagem e mantendo escotilhas/portas livres das asas no Apache.',
  },
  {
    code: 'REGRA-10',
    title: 'Nova Categoria Bicicletas: Normal Trail, BMX, Speed & Track Aero',
    scope: 'bicycleVehicles + wheelsAndInterior · VHC-101..103 & 105 (Categoria Bicicletas)',
    rule: 'Nova categoria oficial de veículos leves para ciclovias, orla da Praia Oeste, Escola e Morro da Esperança com 4 variações fiéis ao mapa mental (sem faróis ou lanternas): Normal Trail/Urbana (VHC-101 com garfo de suspensão), BMX Freestyle (VHC-102 aro 20 com guidão em U + barra transversal e 4 pegs), Speed/Velocidade (VHC-103 road 700c com drop-bar e manetes STI) e Track Aero GP (VHC-105 aro profundo bike_aero). Todas exigem rodas raiadas finas (bike_spoke/bike_aero), corrente + cassete e 3 animações sincronizadas: pedivela rotativo com pedais contra-rotativos horizontais, giro contínuo das rodas e pivô de direção inclinado no ângulo do head-tube girando guidão, garfo e roda dianteira.',
    unityRequirement: 'Classificar na Tier "Bicicletas Urbanas, BMX & Speed" e espelhar em Fabrica50Veiculos.MontarBicicleta com guiderPivo/pedivelaPivo/pedais animados em ControleVeiculo50.',
  },
];

export const GDD_ZONES: GddZoneSpec[] = [
  {
    id: 'downtown',
    name: 'Área de Prédios · Torres & Complexos Duplos',
    shortLabel: 'Prédios (Oeste)',
    boundsLabel: 'X ∈ [-102, -34] · Z ∈ [-62.5, +7.5] · Y = 0m / +2,25m',
    colorHex: '#38bdf8',
    svgRect: { x: -102, z: -62.5, w: 68, d: 70 },
    summary:
      'Setor vertical detalhado no quadrante Centro-Oeste em dois patamares (0,0m e +2,25m). Abandona caixas simples para adotar prédios maiores escalonados, prédios duplos ligados por passarelas, fundações em granito, portas duplas de vidro, sacadas e condensadores de ar-condicionado 3D.',
    blocks: [
      'Supertall Horizonte Brasil (-85,-17 @ 0m): Torre maior 80m+antena com exo-colunas, sky-terrace em 49m, anexo corporativo e 2 portarias',
      'Edifício Gêmeo Paulista (-51,-17 @ 0m): Prédios duplos (50m) unidos por núcleo de elevadores e passarelas + 13 andares de sacadas + guarita',
      'Residencial Vista Alta (-51,-51 @ +2,25m): Molduras brancas em C/L envolvendo sacadas de vidro + pilhas laterais de AC',
      'Complexo Duplo Atlântico (-85,-51 @ +2,25m): Duas torres escalonadas (52m & 38m) sobre portal vermelho estilo Paulista + passarela',
    ],
    assets: [
      'Fundações escalonadas em granito ancoradas abaixo da calçada + pilotis, marquises iluminadas e portas duplas de vidro',
      'Centenas de unidades condensadoras de ar-condicionado (caixa + ventoinha + duto vertical) nas laterais e casas de máquinas/chillers no topo',
      'Gradis frontais, portões de garagem com balizadores e canteiros de arbustos na entrada',
    ],
    unityRules: [
      'Layer dedicada "Edificios" com BoxCollider separado para fundação/pódio e corpo das torres',
      'GPU Instancing obrigatório para sacadas, vidros, molduras em C, portas de lobby, condensadores de AC e chillers de cobertura',
      'Separada do Shopping pela Praça da Bandeira (-17,-17) e da Cidade Alta pela Ladeira 1',
    ],
  },
  {
    id: 'condos',
    name: 'Prédios Largos de Moradia · 2 em 1',
    shortLabel: 'Moradia Larga (2-em-1)',
    boundsLabel: 'X = ±125 (33m × 23m) · (-125,-51/-85) e (+125,-85)',
    colorHex: '#a855f7',
    svgRect: { x: -141.5, z: -96.5, w: 33, d: 57 },
    summary:
      'Três condomínios residenciais largos (~30m de largura) assentados em quadras expandidas de 33m × 23m nas avenidas externas X = ±148. Cada complexo une duas alas habitacionais completas através de átrio envidraçado central e três passarelas aéreas.',
    blocks: [
      'Residencial Duplo Alvorada (-125, -51 @ +2,25m): Duas alas ligadas por 3 passarelas de vidro, 9 andares de sacadas N/S e 2 portarias',
      'Condomínio Largo Serra Bela (-125, -85 @ +6,75m): Fachada quente com molduras escuras, guarita, gradil e garagens duplas',
      'Residencial Duplo Mirante Leste (+125, -85 @ +6,75m): Torres gêmeas envidraçadas no flanco leste com pilhas de AC e chillers',
    ],
    assets: [
      'Fundações em granito contínuo (-1,4m abaixo da calçada), pódios compartilhados e duas portarias de vidro duplo com marquise',
      'Dezenas de sacadas largas com guarda-corpo de vidro nas fachadas Norte/Sul + pilhas laterais de condensadores 3D de ar-condicionado',
      'Gradis frontais com guarita, portões de garagem duplos, caixas d’água azuis e heliponto/antena na cobertura',
    ],
    unityRules: [
      'Manter espaçamento livre de 1,3m nas calçadas entre X = ±107,2 e os bulevares externos X = ±148',
      'Consolidar sacadas, molduras e pilhas de ar-condicionado via GPU Instancing com único BoxCollider composto por ala',
    ],
  },
  {
    id: 'corporate',
    name: 'Prédios de Vendas, Outdoors & Estacionamentos',
    shortLabel: 'Vendas & Outdoors',
    boundsLabel: 'X = ±125 (33m × 23m) · (-125,-17) e (+125,-17/-51)',
    colorHex: '#22d3ee',
    svgRect: { x: 108.5, z: -62.5, w: 33, d: 57 },
    summary:
      'Três complexos empresariais de vendas em quadras de 33m × 23m servidos pelas avenidas perimetrais X = ±148. Combinam torres corporativas com showrooms em vidro duplo, grandes outdoors iluminados (topo e esquina) e estacionamentos pavimentados completos.',
    blocks: [
      'Complexo Empresarial Oeste (-125, -17 @ 0,0m): Torre Nexus (30m) + anexo, outdoor de topo + outdoor viário e estacionamento Leste',
      'Centro de Vendas Leste (+125, -17 @ 0,0m): Estacionamento frontal ao Shopping + torre envidraçada (33,5m) com outdoors Metrópole/Alvorada',
      'Hub de Vendas Sul-Leste (+125, -51 @ +2,25m): Showroom de 2 andares + torre com brises + estacionamento lateral com outdoor',
    ],
    assets: [
      '6 outdoors metálicos em treliça iluminados com holofotes (Nexus B2B, Vanguarda Business, Alvorada Trade e Metrópole Prime)',
      '3 estacionamentos completos com asfalto escuro, guias, faixas brancas, bate-rodas amarelos, guarita, cancela vermelho-branca e postes LED',
      'Frota de carros instanciados estacionados nas vagas + portas de vidro duplo, fundações em granito e pilhas de AC',
    ],
    unityRules: [
      'Manter os outdoors com shader Unlit/Emission controlado por ciclo Dia/Noite e fora da faixa de rolamento das avenidas',
      'Adicionar NavMeshObstacle na cancela e BoxCollider leve nas vagas ocupadas dos estacionamentos',
    ],
  },
  {
    id: 'plaza',
    name: 'Praça da Bandeira · Marco Cívico',
    shortLabel: 'Praça (-17, -17)',
    boundsLabel: 'X ∈ [-28.5, -5.5] · Z ∈ [-28.5, -5.5] · Y = 0,0m',
    colorHex: '#f59e0b',
    svgRect: { x: -28.5, z: -28.5, w: 23, d: 23 },
    summary:
      'Quadra cívica 100% desobstruída na Cidade Baixa (0,0m) que funciona como respiro urbano e transição entre os Prédios a Oeste e o Shopping/Comércio a Leste, agora equipada com totem iluminado de Guia da Cidade.',
    blocks: ['Quadra única central (-17, -17) com calçamento Rosa dos Ventos e sem lojas invasoras'],
    assets: [
      'Pedestal octogonal de 3 degraus + mastro telescópico 19,6m + totem Mapa Guia (-17, -9,4)',
      'Bandeira 3D de alta malha (56×34 vértices) com simulação de vento',
      '4 Ipês botânicos multi-galho nos cantos, 4 bancos em madeira/ferro e pares de NPCs',
    ],
    unityRules: [
      'Bandeira com Cloth ou Vertex Shader compartilhando parâmetro global de vento das árvores',
      'Área totalmente Walkable na NavMesh para NPCs sentados e em conversa',
    ],
  },
  {
    id: 'shops',
    name: 'Shopping, Comida & Lojas de Roupa',
    shortLabel: 'Shopping & Lojas (Leste)',
    boundsLabel: 'X ∈ [-28.5, +102] · Z ∈ [-62.5, +7.5] · Y = 0m / +2,25m',
    colorHex: '#fb923c',
    svgRect: { x: -28.5, z: -62.5, w: 130.5, d: 70 },
    summary:
      'Corredor comercial completo em dois níveis: âncoras na Baixada (0,0m) e três polos temáticos no Terraço (+2,25m), com todas as vitrines voltadas para ruas/avenidas abertas e pontos de ônibus modernos com mapa de rota.',
    blocks: [
      'Baixada (Z = -17, Y = 0,0m): Shopping Metrópole (+17), Passarela (+34), Estacionamento (+51), Galeria Moda & Multiplex (+85) + Açaí Tropical & Eletrônicos BR voltados para Z = -34',
      'Terraço Café & Tech (-17, -51 @ +2,25m): Café Carioca, Cyber 50 (Norte) + Express 24H e Barbearia (laterais Leste/Oeste)',
      'Terraço Automotivo (+17, -51 @ +2,25m): Motors 50 (vitrine giratória) e Oficina Turbo (face lateral aberta)',
      'Polo Gastronômico (+51, -51 @ +2,25m): Burger 50, Pizzaria Nobile, Churrascaria Brasa (Oeste) e Padaria Pão Quente (Leste)',
      'Polo Moda & Roupa (+85, -51 @ +2,25m): Moda Urbana, Atelier Vestir, Tênis & Sneakers (Oeste) e Farmácia Popular (Leste)',
    ],
    assets: [
      'Vitrines 2.5D temáticas: araras e manequins nas lojas de roupa; balcões e guarda-sóis nas lojas de comida',
      'Escadarias frontais (Z = -39,5) + escadas de serviço traseiras (Z = -59,8) no terraço +2,25m',
      'Abrigos de ônibus com 4 pilares, vidro, painel MUPI iluminado, banco com 3 pés e totem Linha 50',
    ],
    unityRules: [
      'Pé-direito livre de 5,3m sob a Passarela (+34) e 5,6m sob os pórticos viários',
      'OffMeshLinks na Passarela (+34,-17) e nas escadarias Z = -39,5 e Z = -59,8',
      'Zero lojas olhando contra o barranco da Ladeira 1 (Z = -62,5)',
    ],
  },
  {
    id: 'residential',
    name: 'Área de Residência · Cidade Alta & Mirante Sul',
    shortLabel: 'Residencial + Mirante (+13,8m)',
    boundsLabel: 'X ∈ [-102, +102] · Z ∈ [-152, -68] · Y = +6,75m / +9m / +13,8m',
    colorHex: '#34d399',
    svgRect: { x: -102, z: -150, w: 204, d: 82 },
    summary:
      'Bairro residencial elevado na Cidade Alta (+6,75m e +9,0m) coroado ao Sul pela parte urbana mais alta do mapa: o Mirante Alto da Serra Sul (+13,8m) com rampa asfaltada, guarda-corpo de vidro e vista panorâmica até o Rio e o Morro.',
    blocks: [
      'Av. Panorâmica Média (Z = -68, Y = +4,50m) com 2 rotatórias arborizadas (-68,-68 e +68,-68)',
      'Patamar Intermediário (Z = -85, Y = +6,75m): 4 quadras residenciais, Escola Pública E.M. (-17,-85) e Parque do Bairro (+17,-85)',
      'Platô Cidade Alta (Z = -119, Y = +9,00m): 6 quadras residenciais simétricas (40 lotes murados nos 4 lados)',
      'Mirante Alto da Serra Sul (X = 0, Z = -144, Y = +13,80m): Rampa panorâmica, terraço em granito, obelisco, lunetas e Ipês',
    ],
    assets: [
      '40 lotes murados com quintal, varanda, garagem, telha cerâmica e caixa d’água alinhada',
      'Avenidas N–S inclinadas (~11°) com placas de advertência de ladeira e pórtico direcional',
      'Arbustos floridos e árvores multi-galho envolvendo calçadas, rotatórias e o Mirante Sul',
    ],
    unityRules: [
      'Veículos aplicam pitch dinâmico proporcional a cityRoadSlopeDZ(z) entre 0m e +9,0m',
      'Rampa do Mirante Sul (Z = -124..-144) usa cityBasinTerrainY(0, z) com MeshCollider contínuo',
      'Nenhuma construção residencial fora de X ∈ [-102, +102]',
    ],
  },
  {
    id: 'school',
    name: 'Escola Pública E.M. Cidade Nova',
    shortLabel: 'Escola (-17, -85)',
    boundsLabel: 'X ∈ [-28.5, -5.5] · Z ∈ [-96.5, -73.5] · Y = +6,75m',
    colorHex: '#facc15',
    svgRect: { x: -28.5, z: -96.5, w: 23, d: 23 },
    summary:
      'Equipamento público integrado à malha residencial em frente ao Parque do Bairro (+17,-85), com acesso por escadaria e rampa à Av. Panorâmica Média (+4,5m), pátio com quadra poliesportiva, papelaria de esquina e transporte escolar.',
    blocks: [
      'Quadra Escolar (-17,-85 @ +6,75m): Bloco de aulas em L com 2 pavimentos, varanda coberta e telhado cerâmico',
      'Frente Viária (Z = -68 @ +4,5m): Escadaria em granito + rampa acessível, faixa amarela escolar e Escolar Amarelinho (VHC-33)',
      'Esquina Leste: Quiosque Papelaria do Estudante voltado à Av. Central (X = 0)',
    ],
    assets: [
      'Muro baixo com gradil metálico, pórtico de entrada iluminado e bandeira no pátio',
      'Quadra poliesportiva pintada em azul/terracota com tabelas e Ipê/árvore frondosa na entrada',
      'Duas placas de advertência Área Escolar e NPCs conversando no portão, pátio e papelaria',
    ],
    unityRules: [
      'Conectar calçada da Av. Panorâmica (+4,5m) ao pátio (+6,75m) via OffMeshLinks na escada e rampa',
      'Manter Escolar Amarelinho estacionado fora da faixa de rolamento principal (-71,8)',
    ],
  },
  {
    id: 'beach',
    name: 'Praia Oeste Ponta Negra, Calçadão & Ilha do Sol',
    shortLabel: 'Praia Oeste & Ilha (-252,-10)',
    boundsLabel: 'X ∈ [-284, -162] · Z ∈ [-54.5, +11.5] · Y = -2,65m → +6,4m',
    colorHex: '#fde047',
    svgRect: { x: -280, z: -52, w: 118, d: 64 },
    summary:
      'Orla balneária completa estilo Ponta Negra no flanco esquerdo (-X): Av. Beira-Mar Oeste (-162), grande calçadão de 9m (+0,30m) em pedra portuguesa com ilhas geométricas azuis, praça semicircular com arco em onda, 3 escadarias descendo à areia dourada, caminho sinuoso iluminado, 7 lojas/quiosques, cadeiras/espreguiçadeiras, coqueiros botânicos curvos e Ponte em Arco até a Ilha do Sol (-252,-10).',
    blocks: [
      'Grande Calçadão Superior (-167,2..-176,2 @ +0,30m): Pedra portuguesa Copacabana, praça semicircular Ponta Negra com 4 degraus e arco branco, ilhas azuis, 3 escadarias e 6 lojas/quiosques',
      'Areia Dourada & Caminho Sinuoso (-176,2..-195 @ -0,74m→-0,90m): Caminho curvo iluminado, Aluguel de Caiaques, 14 conjuntos de espreguiçadeiras/cadeiras, futevôlei e posto salva-vidas',
      'Mar Turquesa, Ponte & Ilha do Sol (-200..-284): 3 ondas animadas, ponte em arco com píer náutico (-209) e trilha perimetral na Ilha do Sol (-252,-10)',
      'Botânica & Reflorestamento: Coqueiros curvos de 14 frondes pinadas + cocos na areia/calçadão, Ipês e Mata Atlântica cobrindo a ilha e encostas',
    ],
    assets: [
      '7 comércios na orla: Quiosque Água de Coco, Restaurante Maré Alta, Sorveteria & Açaí Praia, Surf & Moda Praia, Quiosque Brisa do Mar, Bar do Leme e Caiaque & Stand-Up',
      'Espreguiçadeiras com toalha/almofada, cadeiras dobráveis de praia, mesas de bistrô com guarda-sóis no calçadão e bancos em madeira/aço',
      'Malha de areia esculpida com gradiente seco→molhado→turquesa, espuma em movimento e dezenas de coqueiros multi-parte instanciados',
    ],
    unityRules: [
      'Usar westMainlandBeachY (-0,74m→-0,90m) e westIslandTerrainY integrados ao TerrainCollider sem invadir o calçadão (+0,30m)',
      'Conectar Calçadão (-171,7) → 3 Escadarias / Anfiteatro → Caminho Sinuoso → Ponte (-176,2..-225,2) → Trilha da Ilha via NavMeshLinks',
    ],
  },
  {
    id: 'river',
    name: 'Cais Baixo (-0,85m), Rio & 5 Pontes',
    shortLabel: 'Cais Baixo & Rio (-1,25m)',
    boundsLabel: 'X ∈ [-108, +108] · Z ∈ [5.0, 26.5] · Y = -1,25m / -0,85m',
    colorHex: '#0ea5e9',
    svgRect: { x: -108, z: 5, w: 216, d: 21.5 },
    summary:
      'Parte mais baixa da metrópole: canal fluvial navegável (-1,25m) com Cais Baixo (-0,85m) em degraus de granito, píer náutico em madeira com embarcação atracada e 4 barcos do catálogo navegando sob 5 pontes niveladas.',
    blocks: [
      'Cais Baixo (-0,85m): Dois terraços em granito flanqueando a Ponte Central (X = -18 e +18, Z = 6,6..9,6) com escadarias e balizadores',
      'Píer Náutico Oeste (-18, Z = 10,6): Estacas submersas, boia salva-vidas, cabeços de amarração e anfíbio/lancha atracada',
      '5 Pontes N–S niveladas (Y = 0,04m): Estaiada Oeste (-68), Arco (-34), Estaiada Central (0), Concreto (+34), Estaiada Leste (+68)',
    ],
    assets: [
      'Água reflexiva com escoamento animado em U/V (CidadeAguaAnimada + CidadeTriggerAgua)',
      '4 embarcações reais navegando (VHC-44 Lancha Ipanema, VHC-45 Jet Ski, VHC-46 Bote Resgate, VHC-47 Rebocador) + VHC-50 atracado',
      'Calçadões com palmeiras segmentadas de 11 frondes arqueadas e arbustos floridos',
    ],
    unityRules: [
      'Tabuleiros das 5 pontes nivelados em Y = 0,04m; Cais Baixo acessível por OffMeshLink nas escadas Z = 5,4..6,8',
      'Manter faixas de navegação dos barcos (Z = 14..21) desobstruídas do píer (Z <= 13)',
    ],
  },
  {
    id: 'morro',
    name: 'Morro da Esperança · Nascente & Córrego',
    shortLabel: 'Morro & Nascente (Norte)',
    boundsLabel: 'X ∈ [-66, +66] · Nascente (84,114) · Z ∈ [41.5, 134]',
    colorHex: '#fb7185',
    svgRect: { x: -104, z: 41.5, w: 208, d: 92 },
    summary:
      'Maciço Norte com favelas concentradas (|X| <= 66), 4 comércios comunitários autênticos fora das avenidas, e no flanco Leste a Nascente da Serra (+84, +114) formando o Córrego da Esperança até desaguar no Rio.',
    blocks: [
      'Nascente (+84, +114) & Córrego Sinuoso (X ≈ 84..86): Poço rochoso com cascata, pedras musgosas, corredeiras, ponte de madeira (Z=62) e galeria sob a Marginal (Z=34)',
      'Base Comercial Autêntica (Z = 38,8): Mercearia Esperança (-56,0), Espetinho da Laje (-24,8), Açaí do Morro (+24,4) e Corte Real Barber (+52,0)',
      'Muro Grafiteado Segmentado (Z = 41,9): 5 trechos com vãos para Escadões (-46, -16, +34), Estrada (+14) e Córrego (+86)',
      'Platôs internos: Campinho iluminado (0, 75) e Mirante com Igrejinha (10, 104)',
    ],
    assets: [
      'Casas com janelas em +Z/-Z, fundações hMin..hMax e varais fixados entre hastes na laje',
      'Mata Atlântica com troncos multi-galho cercando o maciço e emoldurando ambas as margens do Córrego',
      'Placa turística marrom sinalizando Nascente & Córrego da Serra + ponto de ônibus Linha 50 em (-9,2, 39,2)',
    ],
    unityRules: [
      'Esculpir o leito do córrego (dCreek < 5,6m) e da nascente (dSpring < 10,5m) diretamente na malha do Morro e da Marginal',
      'Excluir spawn de casas e troncos de árvores dentro de dCreek < 4,6m ou dSpring < 7,2m',
      'NavMeshLinks conectando Marginal Norte (Z = 34) aos 3 escadões (-46, -16, +34) e pinguela do córrego (Z = 62)',
    ],
  },
];

export const GDD_MORRO_FIXES: GddMorroFix[] = [
  {
    id: 'morro-shops',
    area: 'Lojas Sem Sentido na Base do Morro & Ponto de Ônibus na Pista',
    bugBefore:
      'Havia lojas de shopping repetidas na base do Morro (incluindo uma em X = -34 bem no meio da avenida!) e um ponto de ônibus sobre a pista central X = 0.',
    fixApplied:
      'Criadas 4 lojas comunitárias autênticas (Mercearia Esperança, Espetinho da Laje, Açaí do Morro, Corte Real Barber) em X = -56,0 / -24,8 / +24,4 / +52,0 fora das avenidas e vãos; ponto da Marginal movido para a calçada (-9,2, 39,2).',
    unityPortRule:
      'Usar lista exclusiva de fachadas comunitárias no Morro e validar que nenhum comércio ou abrigo intercepte os corredores roadX[] ou vãos dos escadões.',
  },
  {
    id: 'nascente-corrego',
    area: 'Nascente da Serra, Córrego Sinuoso & Galeria Fluvial',
    bugBefore:
      'Faltava uma origem natural de água ligada ao rio principal, deixando o flanco Leste apenas como encosta seca.',
    fixApplied:
      'Esculpida Nascente rochosa com cachoeira em (+84, +114), córrego sinuoso contínuo com corredeiras, pinguela (Z = 62), mata ciliar nas margens e galeria em ponte sob a Marginal (Z = 34) desaguando no Rio.',
    unityPortRule:
      'Gerar spline creekCenterX(z) antes do terreno e recortar valeta na Marginal Norte mantendo MeshCollider da via sobre a galeria.',
  },
  {
    id: 'scope-windows',
    area: 'Espalhamento Lateral & Fachadas Cegas',
    bugBefore:
      'Barracos invadiam X = ±102 e todas as janelas apontavam só para -Z, deixando a face voltada à cidade sem vida.',
    fixApplied:
      'Maciço concentrado em |X| <= 66 com janelas emissivas em +Z e -Z e Mata Atlântica botânica multi-galho nos flancos.',
    unityPortRule:
      'Restringir gerador de lotes do Morro a Math.Abs(x) <= 66f com janelas nas duas faces longitudinais.',
  },
  {
    id: 'foundation',
    area: 'Flutuação, Muros & Varais',
    bugBefore:
      'Casas flutuavam no declive, muros tapavam escadões e varais ficavam no ar.',
    fixApplied:
      'Amostragem de 5 pontos (piso hMax + 0,14m; fundação hMin - 1,4m), 5 segmentos de muro liberando vãos + saída do córrego, e varais fixados entre hastes na laje.',
    unityPortRule:
      'Calcular yPiso = hMax + 0.14f, escalar BaseFundacao até hMin - 1.4f e agrupar degraus dos escadões em Mesh contínua.',
  },
];

export const GDD_SEPARATION_RULES: GddSeparationRule[] = [
  {
    district: 'Área de Prédios (Centro Financeiro)',
    coordinates: 'X ∈ [-102, -34] · Z ∈ [-62.5, +7.5]',
    borderRule:
      'Delimitada a Leste pela Av. X = -34 e Praça da Bandeira (-17,-17); a Sul pela Ladeira 1 e Av. Z = -68; a Norte pelo Cais/Rio.',
    whatRemoved:
      'Removidas torres periféricas em X = ±119, removidos blocos cinzas do horizonte e eliminada qualquer torre invasora na Cidade Alta ou Marginal Norte.',
    whatAdded:
      '4 quadras financeiras escalonadas (0,0m na orla e +2,25m no terraço) com 4 torres principais, 3 secundárias e helipontos limpos.',
  },
  {
    district: 'Shopping, Comida & Moda (Leste)',
    coordinates: 'X ∈ [-28.5, +102] · Z ∈ [-62.5, +7.5]',
    borderRule:
      'Inicia após a Praça da Bandeira (-17,-17) e segue até X = +102, conectando Baixada (0,0m) e Terraço Comercial (+2,25m) por escadarias em Z = -39,5 e Z = -59,8.',
    whatRemoved:
      'Corrigidas lojas em Z = -23,5 que olhavam para a parede do Multiplex e lojas da face sul em Z = -56,8 que olhavam direto para o barranco da Ladeira 1.',
    whatAdded:
      'Shopping Metrópole, Estacionamento, Multiplex, Polo Gastronômico (+51), Polo Moda (+85), abrigos de ônibus modernos com mapa MUPI e pórticos aéreos.',
  },
  {
    district: 'Área de Residência & Mirante Sul (Cidade Alta)',
    coordinates: 'X ∈ [-102, +102] · Z ∈ [-152, -68]',
    borderRule:
      'Elevada acima da Av. Z = -68 (+4,50m), ocupando patamares (+6,75m e +9,00m) até o Mirante Alto da Serra Sul (+13,80m).',
    whatRemoved:
      'Eliminadas todas as casas perdidas nos extremos laterais (X = ±119) e viaduto que bloqueava cruzamentos.',
    whatAdded:
      '10 quadras residenciais limpas (40 lotes murados), Escola Pública E.M. Cidade Nova (-17,-85), Parque do Bairro e o Mirante Sul (+13,8m).',
  },
];

export const GDD_UNITY_CHECKLIST = [
  {
    phase: '00 · REGRA SUPREMA: Partes Nomeadas, Pivôs, Modelagem Orgânica/PBR & Fluxo Unity',
    script: 'ControleVeiculo50.cs · Fabrica50Veiculos.cs · Gerador_<Veiculo>.cs',
    tasks: [
      'Separar todo veículo em grupos nomeados (Grupo_Chassi, Grupo_Rodas, Grupo_Portas, Grupo_Capo, Grupo_Farois_Lanternas, Grupo_Vidros e Grupo_Interior) sem fundir peças animáveis ou funcionais',
      'Padronizar pivôs de rotação/abertura: rodas no centro geométrico, portas na dobradiça frontal, capô na dobradiça junto ao para-brisa e Volante_Pivo / Guidao_Pivo no eixo da coluna',
      'Aplicar o padrão supremo de modelagem 3D: Bevel / Chamfer nas quinas de fuselagem e portas, High segment count (32–40 segs + computeVertexNormals) em rotores/turbinas/esquis, LatheGeometry / TubeGeometry no lugar de BoxGeometry e PBR Materials (MeshStandardMaterial / MeshPhysicalMaterial / URP Lit) com lataria metálica, vidro reflexivo e sombras suaves',
      'Manter scripts C# estruturados nativamente para Unity URP tratando o AI Studio como protótipo rápido de visual, proporções e lógica',
    ],
  },
  {
    phase: '01 · Relevo Extremo (-0,85m → +13,8m) & Hidrologia',
    script: 'GeradorCidadeInicial.Rio.cs / cityElevation',
    tasks: [
      'Implementar cityRoadY(z) (0m → +4,5m → +9m) e platôs Cais Baixo (-0,85m) e Mirante Sul (+13,8m)',
      'Esculpir Nascente (+84, +114), Córrego sinuoso e galeria sob a Marginal Norte (Z = 34) ligando ao Rio (-1,25m)',
      'Instanciar 4 barcos navegando (VHC-44..47) + 1 atracado no píer (VHC-50) integrados ao CidadeTriggerAgua',
    ],
  },
  {
    phase: '02 · Shopping, Comida, Moda, Sinalização & Pontos de Ônibus',
    script: 'GeradorCidadeInicial.Shopping.cs / .Fachadas.cs',
    tasks: [
      'Instanciar 3 pórticos metálicos aéreos (vão ≥5,6m), placas azuis de esquina/Área Escolar, 2 totens de mapa e placas regulamentares',
      'Atualizar abrigos de ônibus com 4 pilares, vidro, banco com 3 pés, painel MUPI Linha 50 e placa fora da pista',
      'Construir E.M. Cidade Nova (-17,-85) com escada/rampa, quadra, papelaria e Praia Oeste Ponta Negra (-162..-284) com 7 lojas, escadarias, cadeiras e Ilha do Sol',
    ],
  },
  {
    phase: '03 · Vegetação Botânica, Morro Limpo & NavMesh',
    script: 'GeradorCidadeInicial.Morro.cs · GeradorVegetacao.cs',
    tasks: [
      'Substituir árvores/arbustos simples por prefabs multi-galho (raízes + ramos + 13 clusters) e arbustos floridos',
      'Manter 4 comércios autênticos na base do Morro fora das pistas e excluir árvores/casas do leito do Córrego',
      'Bake de NavMesh Humanoid com OffMeshLinks nas escadas do Cais Baixo, Passarela (+34), Escadões e Pinguela (Z = 62)',
    ],
  },
  {
    phase: '04 · Frota 3D Pesada, Conversíveis VHC-52, Motos/ATV Cyberquad & Zero-Bug',
    script: 'Fabrica50Veiculos.cs (MontarVeiculoTerrestre & MontarMotoOuAtv)',
    tasks: [
      'Validar portas 100% rentes em X = ±(larg*0.495 - 0.034), caixas de roda com clearance wheelRadius*2 + 0.042m e parabrisa aberto visível com grade/faróis salientes em todos os veículos',
      'Verificar bancos padrão VHC-52 diferenciados nos conversíveis/roadsters/buggys, santantonio ancorado em rearY, retrovisor preso na moldura e buggy em cockpit tubular aberto',
      'Confirmar motos (5 arquétipos), trike, jetski e ATV Cyberquad com guidões conectados por risers/coluna de direção, retrovisores presos no manete e suspensão A-arm aparente',
      'Validar os 6 helicópteros pelo mapa mental (para-brisa embutido sem bolha flutuante, interior visível, swashplate, Fenestron/V-tail, Apache tandem/Longbow/stub-wings) e os 10 aviões/jatos com fuselagem e asas diferenciadas em MontarHelicoptero e MontarAviaoOuJato',
      'Validar a categoria Bicicletas (VHC-101, 102, 103 e 105: Normal Trail, BMX com barra transversal e pegs, Speed drop-bar e Track Aero, sem luzes) com animação sincronizada de pedais horizontais, rodas raiadas finas e guidão esterçante',
    ],
  },
];

export function buildGddMarkdown(): string {
  const lines: string[] = [
    '# GDD — Mapa 3D Metrópole Cidade Nova (Port para Unity URP)',
    '',
    '**Projeto:** Garagem Conceito 50 · Cidade Nova (Mundo Aberto Estilo GTA)',
    '**Escala:** `1 unidade = 1 metro` (`1u = 1m`) · Malha Expandida `X ∈ [-153, +153]` · Bulevares Externos `X = ±148` · Quadras `23m × 23m` & `33m × 23m`',
    '**Relevo Urbano Completo:** Cais Baixo (`-0,85m`) / Rio (`-1,25m`) → Baixada (`0,0m`) → Terraço (`+2,25m`) → Av. Média (`+4,5m`) → Cidade Alta (`+6,75m` / `+9,0m`) → **Mirante Alto da Serra Sul (`+13,8m`)** e **Morro Norte (`+26m`)**',
    '',
    '## 0. REGRA SUPREMA — Arquitetura Modular, Pivôs, Modelagem Orgânica/PBR & Fluxo AI Studio → Unity',
    ...GDD_SUPREME_RULE.map((p) => `- **${p.code} — ${p.title}:** ${p.description} (\`${p.unityStandard}\`)`),
    '',
    '## 1. Métricas Gerais do Mapa',
    ...GDD_MAP_METRICS.map((m) => `- **${m.label}:** ${m.value} (${m.note})`),
    '',
    '## 2. Regras Explícitas de Projeto (Obrigatórias no Port Unity)',
  ];

  GDD_EXPLICIT_RULES.forEach((r) => {
    lines.push(`### ${r.code} — ${r.title}`);
    lines.push(`- **Escopo:** \`${r.scope}\``);
    lines.push(`- **Regra Explícita:** ${r.rule}`);
    lines.push(`- **Exigência no Unity:** ${r.unityRequirement}`);
    lines.push('');
  });

  lines.push('## 3. Zoneamento Estrito, Hidrologia e Separação de Distritos');
  GDD_ZONES.forEach((z) => {
    lines.push(`### ${z.name}`);
    lines.push(`- **Limites:** \`${z.boundsLabel}\``);
    lines.push(`- **Resumo:** ${z.summary}`);
    lines.push('- **Quadras e Marcos:**');
    z.blocks.forEach((b) => lines.push(`  - ${b}`));
    lines.push('- **Regras para Unity:**');
    z.unityRules.forEach((r) => lines.push(`  - ${r}`));
    lines.push('');
  });

  lines.push('## 4. Separação: Residência × Shopping/Comércio × Prédios');
  GDD_SEPARATION_RULES.forEach((s) => {
    lines.push(`### ${s.district} (\`${s.coordinates}\`)`);
    lines.push(`- **Fronteira:** ${s.borderRule}`);
    lines.push(`- **Conflitos corrigidos:** ${s.whatRemoved}`);
    lines.push(`- **Consolidado:** ${s.whatAdded}`);
    lines.push('');
  });

  lines.push('## 5. Correções das Favelas, Comércios, Pontos & Hidrologia');
  GDD_MORRO_FIXES.forEach((f) => {
    lines.push(`### ${f.area}`);
    lines.push(`- **Problema anterior:** ${f.bugBefore}`);
    lines.push(`- **Correção aplicada:** ${f.fixApplied}`);
    lines.push(`- **Regra no Unity:** ${f.unityPortRule}`);
    lines.push('');
  });

  lines.push('## 6. Checklist de Port para Unity');
  GDD_UNITY_CHECKLIST.forEach((c) => {
    lines.push(`### ${c.phase} (${c.script})`);
    c.tasks.forEach((t) => lines.push(`- [ ] ${t}`));
    lines.push('');
  });

  return lines.join('\n');
}
