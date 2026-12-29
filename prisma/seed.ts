import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function findBoldIndices(fullName: string, warName: string): string {
  const words = fullName.trim().split(/\s+/);
  const warTokens = warName
    .toUpperCase()
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean);

  const indices: number[] = [];
  words.forEach((word, idx) => {
    const cleanWord = word.toUpperCase();
    for (const token of warTokens) {
      if (token.length === 1 && cleanWord.startsWith(token)) {
        if (!indices.includes(idx)) indices.push(idx);
      } else if (cleanWord === token) {
        if (!indices.includes(idx)) indices.push(idx);
      }
    }
  });

  if (indices.length === 0 && words.length > 0) {
    indices.push(words.length - 1);
  }
  return JSON.stringify(indices);
}

async function main() {
  console.log("Iniciando seed do banco de dados SisEscala HMASP...");

  // 1. System Config
  await prisma.systemConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      orgLine1: "EXÉRCITO BRASILEIRO",
      orgLine2: "CMSE - 2ª RM",
      orgLine3: "HOSPITAL MILITAR DE ÁREA DE SÃO PAULO",
      orgLine4: "(Hospital Militar de 3ª CL São Paulo / 1890)",
      city: "SÃO PAULO",
      defaultPreamble:
        "PARA CONHECIMENTO DESTE CONTINGENTE E DEVIDA EXECUÇÃO, PUBLICO O SEGUINTE:",
      commanderName: "RAFAEL FIORILLO",
      commanderRank: "Maj Inf",
      commanderRole: "Comandante do Contingente",
    },
  });

  // 2. Users (3 RBAC roles)
  const adminHash = await bcrypt.hash("admin123", 10);
  const contgHash = await bcrypt.hash("contg123", 10);
  const pessoalHash = await bcrypt.hash("pessoal123", 10);

  const adminUser = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      passwordHash: adminHash,
      name: "Cap Tec Marcos Oliveira",
      role: "ADMIN",
      active: true,
    },
  });

  const contgUser = await prisma.user.upsert({
    where: { username: "contingente" },
    update: {},
    create: {
      username: "contingente",
      passwordHash: contgHash,
      name: "2º Sgt Carlos Henrique",
      role: "CONTINGENTE",
      active: true,
    },
  });

  await prisma.user.upsert({
    where: { username: "pessoal" },
    update: {},
    create: {
      username: "pessoal",
      passwordHash: pessoalHash,
      name: "1º Sgt Ricardo Almeida",
      role: "PESSOAL",
      active: true,
    },
  });

  // 3. Sections
  const sectionsData = [
    {
      code: "GUARDA",
      name: "Guarda do HMASP",
      color: "#4A5D23",
      description: "Comandante da Guarda, Cabo da Guarda, Bloqueio, Plantão e Sentinelas",
    },
    {
      code: "SERV_GERAIS",
      name: "Serviços Gerais",
      color: "#3F6212",
      description: "Permanência à Seção de Serviços Gerais, Corneteiro e Permanência ao Alojamento",
    },
    {
      code: "MOTORISTAS",
      name: "Motoristas e Viatura",
      color: "#475569",
      description: "Chefe de Viatura 24h / Sargento de Dia e Motoristas Cat D e B",
    },
    {
      code: "SAUDE",
      name: "Saúde e Farmácia",
      color: "#0F766E",
      description: "Posto de Socorro, Farmácia, Padioleiro e Odontoclínica",
    },
    {
      code: "APROVISIONAMENTO",
      name: "Aprovisionamento",
      color: "#B45309",
      description: "Auxiliares do Aprovisionamento (Rancho)",
    },
    {
      code: "TI_SDM",
      name: "Informática e SDM",
      color: "#1D4ED8",
      description: "Permanência à Informática e Permanência à SDM",
    },
    {
      code: "ADM_FUSEX",
      name: "FUSEX / OPME / Supervisão",
      color: "#6D28D9",
      description: "Secretaria do FUSEX, Permanência ao OPME e Supervisor ao HMASP",
    },
    {
      code: "HOTELARIA",
      name: "Hotelaria e Apoio",
      color: "#7C2D12",
      description: "Auxiliar de Hotelaria, Pérgola, Sobreaviso e Apoio ao Estacionamento",
    },
  ];

  const sectionMap: Record<string, string> = {};
  for (const s of sectionsData) {
    const sec = await prisma.section.upsert({
      where: { code: s.code },
      update: { name: s.name, color: s.color, description: s.description },
      create: s,
    });
    sectionMap[s.code] = sec.id;
  }

  // 4. Duty Roles (matching attached HMASP PDFs)
  const rolesData = [
    // PARADA DIÁRIA (Weekday) / Weekend overrides
    {
      code: "CHEFE_VIATURA_SGT_DIA",
      name: "CHEFE DE VIATURA 24 HR'S / SARGENTO DE DIA",
      shortName: "Sgt de Dia / Ch Vtr",
      sectionCode: "MOTORISTAS",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 30,
      weekendSortOrder: 10,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "MOT_DIA_D",
      name: 'MOTORISTA DE DIA CAT "D"',
      shortName: 'Mot. Dia "D"',
      sectionCode: "MOTORISTAS",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 60,
      weekendSortOrder: 20,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "MOT_DIA_B",
      name: 'MOTORISTA DE DIA CAT "B"',
      shortName: 'Mot. Dia "B"',
      sectionCode: "MOTORISTAS",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 70,
      weekendSortOrder: 30,
      weekdayOnly: false,
      defaultFixedText: "A CARGO DA BASE ADM",
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PERM_SERV_GERAIS",
      name: "PERM. À SEÇÃO DE SERVIÇOS GERAIS",
      shortName: "Perm. Serv. Gerais",
      sectionCode: "SERV_GERAIS",
      block: "PARADA_DIARIA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 10,
      weekendSortOrder: 40,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "CORNETEIRO_DIA",
      name: "CORNETEIRO DE DIA",
      shortName: "Corneteiro",
      sectionCode: "SERV_GERAIS",
      block: "PARADA_DIARIA",
      weekendBlock: null,
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 20,
      weekendSortOrder: null,
      weekdayOnly: true,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "AUX_POSTO_SOCORRO",
      name: "AUX. DO POSTO DE SOCORRO",
      shortName: "Aux. Posto Socorro",
      sectionCode: "SAUDE",
      block: "PARADA_DIARIA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "INLINE_LIST",
      maxSlots: 2,
      sortOrder: 30,
      weekendSortOrder: 50,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "AUX_FARMACIA",
      name: "AUX. DA FARMÁCIA",
      shortName: "Aux. Farmácia",
      sectionCode: "SAUDE",
      block: "PARADA_DIARIA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 40,
      weekendSortOrder: 60,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PERM_INFORMATICA",
      name: "PERMANÊNCIA À INFORMÁTICA",
      shortName: "Perm. Informática",
      sectionCode: "TI_SDM",
      block: "PARADA_DIARIA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 50,
      weekendSortOrder: 70,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PERM_SDM",
      name: "PERMANÊNCIA À SDM",
      shortName: "Perm. SDM",
      sectionCode: "TI_SDM",
      block: "PARADA_DIARIA",
      weekendBlock: "PARADA_DIARIA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 60,
      weekendSortOrder: 80,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },

    // GUARDA HMASP
    {
      code: "CMT_GUARDA",
      name: "COMANDANTE DA GUARDA",
      shortName: "Cmt da Guarda",
      sectionCode: "GUARDA",
      block: "GUARDA_HMASP",
      weekendBlock: "GUARDA_HMASP",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 10,
      weekendSortOrder: 10,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "CB_GUARDA",
      name: "CABO DA GUARDA",
      shortName: "Cabo da Guarda",
      sectionCode: "GUARDA",
      block: "GUARDA_HMASP",
      weekendBlock: "GUARDA_HMASP",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 20,
      weekendSortOrder: 20,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PERM_ALOJ_CB_SD",
      name: "PERMANÊNCIA AO ALOJ CB/SD",
      shortName: "Perm. Aloj CB/SD",
      sectionCode: "SERV_GERAIS",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "GUARDA_HMASP",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 80,
      weekendSortOrder: 30,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "BLOQUEIO_2_ANDAR",
      name: "BLOQUEIO DO 2º ANDAR",
      shortName: "Bloqueio 2º Andar",
      sectionCode: "GUARDA",
      block: "GUARDA_HMASP",
      weekendBlock: "GUARDA_HMASP",
      displayLayout: "THREE_COL",
      maxSlots: 3,
      sortOrder: 30,
      weekendSortOrder: 40,
      weekdayOnly: false,
      isGuardMaintenanceEligible: true,
    },
    {
      code: "PLANTAO_AMBULATORIO",
      name: "PLANTÃO AO AMBULATÓRIO",
      shortName: "Plantão Ambulatório",
      sectionCode: "GUARDA",
      block: "GUARDA_HMASP",
      weekendBlock: "GUARDA_HMASP",
      displayLayout: "THREE_COL",
      maxSlots: 3,
      sortOrder: 40,
      weekendSortOrder: 50,
      weekdayOnly: false,
      isGuardMaintenanceEligible: true,
    },
    {
      code: "SENTINELA_GUARDA_LESTE",
      name: "SENTINELA À GUARDA LESTE",
      shortName: "Sentinela Gda Leste",
      sectionCode: "GUARDA",
      block: "GUARDA_HMASP",
      weekendBlock: "GUARDA_HMASP",
      displayLayout: "THREE_COL",
      maxSlots: 3,
      sortOrder: 50,
      weekendSortOrder: 60,
      weekdayOnly: false,
      isGuardMaintenanceEligible: true,
    },

    // NÃO ENTRAM EM FORMA NA PARADA DIÁRIA
    {
      code: "SOBREAVISO",
      name: "SOBREAVISO",
      shortName: "Sobreaviso",
      sectionCode: "HOTELARIA",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "THREE_COL",
      maxSlots: 3,
      sortOrder: 10,
      weekendSortOrder: 10,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "SUPERVISOR_HMASP",
      name: "SUPERVISOR AO HMASP",
      shortName: "Supervisor HMASP",
      sectionCode: "ADM_FUSEX",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: null,
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 20,
      weekendSortOrder: null,
      weekdayOnly: true,
      defaultFixedText: "A CARGO DA 1ª SEÇÃO",
      isGuardMaintenanceEligible: false,
    },
    {
      code: "SECRETARIA_FUSEX",
      name: "SECRETÁRIA DO FUSEX",
      shortName: "Secretária FUSEX",
      sectionCode: "ADM_FUSEX",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 40,
      weekendSortOrder: 20,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PERM_OPME",
      name: "PERMANÊNCIA AO OPME",
      shortName: "Perm. OPME",
      sectionCode: "ADM_FUSEX",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 50,
      weekendSortOrder: 30,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PADIOLEIRO_DIA",
      name: "PADIOLEIRO DE DIA",
      shortName: "Padioleiro",
      sectionCode: "SAUDE",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 90,
      weekendSortOrder: 50,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "AUX_HOTELARIA",
      name: "AUX. HOTELARIA",
      shortName: "Aux. Hotelaria",
      sectionCode: "HOTELARIA",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 100,
      weekendSortOrder: 60,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "AUX_APROVISIONAMENTO",
      name: "AUX. DO APROVISIONAMENTO",
      shortName: "Aux. Aprov.",
      sectionCode: "APROVISIONAMENTO",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "INLINE_LIST",
      maxSlots: 4,
      sortOrder: 110,
      weekendSortOrder: 70,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PLANTAO_ODONTOCLINICA",
      name: "PLANTÃO À ODONTOCLÍNICA",
      shortName: "Plantão Odonto",
      sectionCode: "SAUDE",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: "NAO_ENTRAM_EM_FORMA",
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 120,
      weekendSortOrder: 40,
      weekdayOnly: false,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "PERGOLA",
      name: "PÉRGOLA",
      shortName: "Pérgola",
      sectionCode: "HOTELARIA",
      block: "NAO_ENTRAM_EM_FORMA",
      weekendBlock: null,
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 130,
      weekendSortOrder: null,
      weekdayOnly: true,
      isGuardMaintenanceEligible: false,
    },
    {
      code: "APOIO_ESTACIONAMENTO",
      name: "APOIO AO ESTACIONAMENTO DO AMBULATÓRIO (06h às 19h)",
      shortName: "Apoio Estac. Amb.",
      sectionCode: "HOTELARIA",
      block: "APOIO_EXTRA",
      weekendBlock: null,
      displayLayout: "SINGLE",
      maxSlots: 1,
      sortOrder: 10,
      weekendSortOrder: null,
      weekdayOnly: true,
      isGuardMaintenanceEligible: false,
    },
  ];

  const roleMap: Record<string, string> = {};
  for (const r of rolesData) {
    const role = await prisma.dutyRole.upsert({
      where: { code: r.code },
      update: {
        name: r.name,
        shortName: r.shortName,
        sectionId: sectionMap[r.sectionCode],
        block: r.block,
        weekendBlock: r.weekendBlock,
        displayLayout: r.displayLayout,
        maxSlots: r.maxSlots,
        sortOrder: r.sortOrder,
        weekendSortOrder: r.weekendSortOrder,
        weekdayOnly: r.weekdayOnly,
        defaultFixedText: r.defaultFixedText ?? null,
        isGuardMaintenanceEligible: r.isGuardMaintenanceEligible,
      },
      create: {
        code: r.code,
        name: r.name,
        shortName: r.shortName,
        sectionId: sectionMap[r.sectionCode],
        block: r.block,
        weekendBlock: r.weekendBlock,
        displayLayout: r.displayLayout,
        maxSlots: r.maxSlots,
        sortOrder: r.sortOrder,
        weekendSortOrder: r.weekendSortOrder,
        weekdayOnly: r.weekdayOnly,
        defaultFixedText: r.defaultFixedText ?? null,
        isGuardMaintenanceEligible: r.isGuardMaintenanceEligible,
      },
    });
    roleMap[r.code] = role.id;
  }

  // 5. Military Personnel (seeded based on HMASP PDFs)
  const militarySeed = [
    // Sargentos
    { key: "DOS_SANTOS", rank: "3º SGT", fullName: "FERNANDO DOS SANTOS PEREIRA", warName: "DOS SANTOS", sections: ["MOTORISTAS", "GUARDA"], status: "ATIVO" },
    { key: "LACERDA", rank: "3º SGT", fullName: "MATHEUS LACERDA MENDES", warName: "LACERDA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "OTANI", rank: "3º SGT", fullName: "KENJI OTANI TAKAHASHI", warName: "OTANI", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "BARBOSA", rank: "3º SGT", fullName: "RODRIGO BARBOSA NOGUEIRA", warName: "BARBOSA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "DE_PAULA", rank: "3º SGT", fullName: "LUCAS DE PAULA FERREIRA", warName: "DE PAULA", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "MIKAEL", rank: "3º SGT", fullName: "MIKAEL SOUZA ROCHA", warName: "MIKAEL", sections: ["GUARDA"], status: "ATIVO" },
    { key: "ANELLI", rank: "3º SGT", fullName: "BRUNO ANELLI COSTABILE", warName: "ANELLI", sections: ["GUARDA"], status: "ATIVO" },
    { key: "CARLOS", rank: "3º SGT", fullName: "CARLOS EDUARDO MOREIRA", warName: "CARLOS", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "RAMOS", rank: "3º SGT", fullName: "RAFAEL RAMOS OLIVEIRA", warName: "RAMOS", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "LOURES", rank: "3º SGT", fullName: "GUILHERME LOURES ALMEIDA", warName: "LOURES", sections: ["ADM_FUSEX"], status: "ATIVO" },
    { key: "KAUAN", rank: "3º SGT", fullName: "KAUAN HENRIQUE BATISTA", warName: "KAUAN", sections: ["GUARDA"], status: "ATIVO" },
    { key: "DENNER", rank: "3º SGT", fullName: "DENNER AUGUSTO RIBEIRO", warName: "DENNER", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "JOAQUIM", rank: "3º SGT", fullName: "JOAQUIM ALVES NETO", warName: "JOAQUIM", sections: ["ADM_FUSEX"], status: "ATIVO" },
    { key: "ANTONIO", rank: "3º SGT", fullName: "ANTÔNIO MARCOS TEIXEIRA", warName: "ANTÔNIO", sections: ["ADM_FUSEX"], status: "ATIVO" },
    { key: "ALINE", rank: "3º SGT", fullName: "ALINE CRISTINA MONTEIRO", warName: "ALINE", sections: ["ADM_FUSEX"], status: "ATIVO" },
    { key: "JULIA", rank: "3º SGT", fullName: "JÚLIA FERNANDES COSTA", warName: "JÚLIA", sections: ["ADM_FUSEX"], status: "ATIVO" },
    { key: "JENIFER", rank: "3º SGT", fullName: "JENIFER APARECIDA LIMA", warName: "JENIFER", sections: ["SAUDE"], status: "ATIVO" },

    // Cabos
    { key: "CB_ALMEIDA", rank: "CB", fullName: "DIEGO ALMEIDA CARVALHO", warName: "ALMEIDA", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "CB_ITALO", rank: "CB", fullName: "ÍTALO SILVA NASCIMENTO", warName: "ÍTALO SILVA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "CB_FELIX", rank: "CB", fullName: "THIAGO FELIX MOURA", warName: "FELIX", sections: ["GUARDA"], status: "ATIVO" },
    { key: "CB_JESUS", rank: "CB", fullName: "DANIEL DE JESUS SANTOS", warName: "JESUS", sections: ["GUARDA"], status: "ATIVO" },
    { key: "CB_RAIMUNDO", rank: "CB", fullName: "PAULO RAIMUNDO FILHO", warName: "RAIMUNDO", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "CB_BISPO", rank: "CB", fullName: "ANDRÉ BISPO GONÇALVES", warName: "BISPO", sections: ["GUARDA"], status: "ATIVO" },
    { key: "CB_EDIMAR", rank: "CB", fullName: "EDIMAR PEREIRA DA CRUZ", warName: "EDIMAR", sections: ["GUARDA"], status: "ATIVO" },

    // Soldados EP
    { key: "DA_COSTA", rank: "SD EP", fullName: "GABRIEL DA COSTA MARTINS", warName: "DA COSTA", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "ALAPENHA", rank: "SD EP", fullName: "VITOR ALAPENHA RODRIGUES", warName: "ALAPENHA", sections: ["SAUDE", "HOTELARIA"], status: "ATIVO" },
    { key: "TRIBUTINO", rank: "SD EP", fullName: "CAIO TRIBUTINO DE SOUZA", warName: "TRIBUTINO", sections: ["SAUDE"], status: "ATIVO" },
    { key: "RYAN", rank: "SD EP", fullName: "RYAN GABRIEL FERREIRA", warName: "RYAN", sections: ["SAUDE"], status: "ATIVO" },
    { key: "LUIZAO", rank: "SD EP", fullName: "LUIZÃO HENRIQUE DA SILVA", warName: "LUIZÃO", sections: ["TI_SDM"], status: "ATIVO" },
    { key: "VICTOR_JESUS", rank: "SD EP", fullName: "VICTOR JESUS OLIVEIRA", warName: "VICTOR JESUS", sections: ["TI_SDM"], status: "ATIVO" },
    { key: "BENEDETTI", rank: "SD EP", fullName: "PEDRO BENEDETTI CAMPOS", warName: "BENEDETTI", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "ANICETO", rank: "SD EP", fullName: "MARCOS ANICETO GOMES", warName: "ANICETO", sections: ["GUARDA"], status: "ATIVO" },
    { key: "VITALE", rank: "SD EP", fullName: "BRUNO VITALE NOGUEIRA", warName: "VITALE", sections: ["GUARDA"], status: "ATIVO" },
    { key: "PELLEGRINI", rank: "SD EP", fullName: "FELIPE PELLEGRINI ROCHA", warName: "PELLEGRINI", sections: ["GUARDA", "HOTELARIA"], status: "ATIVO" },
    { key: "DOMINGUES", rank: "SD EP", fullName: "LUCAS DOMINGUES ALVES", warName: "DOMINGUES", sections: ["GUARDA"], status: "ATIVO" },
    { key: "FALAVINHA", rank: "SD EP", fullName: "MATHEUS FALAVINHA CARDOSO", warName: "FALAVINHA", sections: ["SAUDE", "HOTELARIA"], status: "ATIVO" },
    { key: "SERGIO", rank: "SD EP", fullName: "SÉRGIO AUGUSTO MENDES", warName: "SÉRGIO", sections: ["TI_SDM", "HOTELARIA"], status: "ATIVO" },
    { key: "CAMPINA", rank: "SD EP", fullName: "RENAN CAMPINA FREITAS", warName: "CAMPINA", sections: ["TI_SDM", "HOTELARIA"], status: "ATIVO" },
    { key: "LISBOA", rank: "SD EP", fullName: "IGOR LISBOA MACHADO", warName: "LISBOA", sections: ["SAUDE"], status: "ATIVO" },
    { key: "WILKER", rank: "SD EP", fullName: "WILKER SOARES DE LIMA", warName: "WILKER", sections: ["HOTELARIA"], status: "ATIVO" },
    { key: "SOARES", rank: "SD EP", fullName: "GUSTAVO SOARES TEIXEIRA", warName: "SOARES", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "SAMUEL", rank: "SD EP", fullName: "SAMUEL PEREIRA BARBOSA", warName: "SAMUEL", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "ELPIDIO", rank: "SD EP", fullName: "ELPÍDIO MARQUES VIEIRA", warName: "ELPÍDIO", sections: ["SAUDE", "HOTELARIA"], status: "ATIVO" },
    { key: "SD_BISPO", rank: "SD EP", fullName: "JONATHAN BISPO SANTANA", warName: "BISPO", sections: ["SAUDE", "HOTELARIA"], status: "ATIVO" },
    { key: "RAMON", rank: "SD EP", fullName: "RAMON DUARTE CORREIA", warName: "RAMON", sections: ["GUARDA"], status: "ATIVO" },
    { key: "MIGUEL", rank: "SD EP", fullName: "MIGUEL ÂNGELO FERRAZ", warName: "MIGUEL", sections: ["SAUDE", "HOTELARIA"], status: "ATIVO" },
    { key: "ALYSSON", rank: "SD EP", fullName: "ALYSSON MOURA DIAS", warName: "ALYSSON", sections: ["HOTELARIA"], status: "ATIVO" },
    { key: "PAIVA", rank: "SD EP", fullName: "LEONARDO PAIVA RIBEIRO", warName: "PAIVA", sections: ["GUARDA", "HOTELARIA"], status: "ATIVO" },
    { key: "TAVARES", rank: "SD EP", fullName: "EDUARDO TAVARES PINTO", warName: "TAVARES", sections: ["GUARDA", "SERV_GERAIS"], status: "ATIVO" },
    { key: "NASCIMENTO", rank: "SD EP", fullName: "CAIQUE NASCIMENTO SILVA", warName: "NASCIMENTO", sections: ["SAUDE"], status: "ATIVO" },
    { key: "SILVA_FILHO", rank: "SD EP", fullName: "JOSÉ DA SILVA FILHO", warName: "SILVA FILHO", sections: ["SAUDE"], status: "ATIVO" },
    { key: "IGOR_ALVES", rank: "SD EP", fullName: "IGOR ALVES DE CARVALHO", warName: "IGOR ALVES", sections: ["TI_SDM"], status: "ATIVO" },
    { key: "DE_LIMA", rank: "SD EP", fullName: "VINÍCIUS DE LIMA COSTA", warName: "DE LIMA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "ROCHA", rank: "SD EP", fullName: "PEDRO ROCHA VASCONCELOS", warName: "ROCHA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "WELLIGTON", rank: "SD EP", fullName: "WELLIGTON MORAES BORGES", warName: "WELLIGTON", sections: ["ADM_FUSEX", "GUARDA"], status: "ATIVO" },
    { key: "FONSECA", rank: "SD EP", fullName: "BRENO FONSECA GUEDES", warName: "FONSECA", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "MOREIRA", rank: "SD EP", fullName: "DANIEL MOREIRA LOPES", warName: "MOREIRA", sections: ["MOTORISTAS"], status: "ATIVO" },
    { key: "LINCOLN", rank: "SD EP", fullName: "LINCOLN ARAÚJO NUNES", warName: "LINCOLN", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "PORTELA", rank: "SD EP", fullName: "MATHEUS PORTELA REIS", warName: "PORTELA", sections: ["HOTELARIA"], status: "ATIVO" },
    { key: "CAMELO", rank: "SD EP", fullName: "ARTHUR CAMELO MENEZES", warName: "CAMELO", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "GALIZA", rank: "SD EP", fullName: "THIAGO GALIZA BEZERRA", warName: "GALIZA", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "PABLO", rank: "SD EP", fullName: "PABLO HENRIQUE CASTRO", warName: "PABLO", sections: ["SAUDE"], status: "ATIVO" },
    { key: "FERNANDES", rank: "SD EP", fullName: "LUCAS FERNANDES DIAS", warName: "FERNANDES", sections: ["HOTELARIA"], status: "ATIVO" },
    { key: "SANTOS", rank: "SD EP", fullName: "GABRIEL SANTOS OLIVEIRA", warName: "SANTOS", sections: ["GUARDA", "HOTELARIA"], status: "ATIVO" },

    // Soldados EV (elegíveis para manutenção das 06:00h quando escalados na Guarda)
    { key: "EV_EDER", rank: "SD EV", fullName: "EDER HENRIQUE CAMARGO", warName: "EDER", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "EV_LOPES", rank: "SD EV", fullName: "JOÃO VICTOR LOPES DA SILVA", warName: "LOPES", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_TERAHATA", rank: "SD EV", fullName: "RAFAEL TERAHATA SATO", warName: "TERAHATA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_GUEDES", rank: "SD EV", fullName: "LUCAS GUEDES FERREIRA", warName: "GUEDES", sections: ["GUARDA", "ADM_FUSEX"], status: "ATIVO" },
    { key: "EV_JPEDRO", rank: "SD EV", fullName: "JOÃO PEDRO ALMEIDA SANTOS", warName: "J. PEDRO", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_LEANDRO", rank: "SD EV", fullName: "LEANDRO OLIVEIRA SOUZA", warName: "LEANDRO", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_FRANCA", rank: "SD EV", fullName: "MATHEUS FRANÇA CORDEIRO", warName: "FRANÇA", sections: ["ADM_FUSEX"], status: "ATIVO" },
    { key: "EV_PRADO", rank: "SD EV", fullName: "GABRIEL PRADO MENDONÇA", warName: "PRADO", sections: ["SAUDE", "HOTELARIA"], status: "ATIVO" },
    { key: "EV_FALCAO", rank: "SD EV", fullName: "PEDRO FALCÃO NASCIMENTO", warName: "FALCÃO", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "EV_LUZ", rank: "SD EV", fullName: "VITOR LUZ CAVALCANTE", warName: "LUZ", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "EV_INACIO", rank: "SD EV", fullName: "KAIQUE INÁCIO PEREIRA", warName: "INÁCIO", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "EV_FUKAZAWA", rank: "SD EV", fullName: "LUCAS FUKAZAWA YAMADA", warName: "FUKAZAWA", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "EV_GUILHERME", rank: "SD EV", fullName: "GUILHERME COSTA MARQUES", warName: "GUILHERME", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_ALMEIDA", rank: "SD EV", fullName: "HENRIQUE ALMEIDA DUARTE", warName: "ALMEIDA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_ARTHUR", rank: "SD EV", fullName: "ARTHUR VINÍCIUS MOREIRA", warName: "ARTHUR", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_LOHAN", rank: "SD EV", fullName: "LOHAN GABRIEL TEIXEIRA", warName: "LOHAN", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_GONZAGA", rank: "SD EV", fullName: "LUIZ GONZAGA RIBEIRO", warName: "GONZAGA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_BASSI", rank: "SD EV", fullName: "MURILO BASSI FERREIRA", warName: "BASSI", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "EV_BRUNO", rank: "SD EV", fullName: "BRUNO HENRIQUE DIAS", warName: "BRUNO", sections: ["APROVISIONAMENTO"], status: "ATIVO" },
    { key: "EV_GOMES", rank: "SD EV", fullName: "CAIO GOMES MACHADO", warName: "GOMES", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "EV_FILIPPO", rank: "SD EV", fullName: "FILIPPO ANDRADE MARTINS", warName: "FILIPPO", sections: ["SAUDE"], status: "ATIVO" },
    { key: "EV_P_FILHO", rank: "SD EV", fullName: "PAULO ROBERTO FILHO", warName: "P. FILHO", sections: ["TI_SDM"], status: "ATIVO" },
    { key: "EV_ANDRADE", rank: "SD EV", fullName: "FELIPE ANDRADE NUNES", warName: "ANDRADE", sections: ["SERV_GERAIS"], status: "ATIVO" },
    { key: "EV_RYAN_FERREIRA", rank: "SD EV", fullName: "RYAN FERREIRA CAMPOS", warName: "RYAN FERREIRA", sections: ["TI_SDM"], status: "ATIVO" },
    { key: "EV_M_FERREIRA", rank: "SD EV", fullName: "MATEUS FERREIRA LOPES", warName: "M. FERREIRA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_MARINHO", rank: "SD EV", fullName: "GUSTAVO MARINHO SILVA", warName: "MARINHO", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_ANSELMO", rank: "SD EV", fullName: "DANIEL ANSELMO ROCHA", warName: "ANSELMO", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_ZANGROSSI", rank: "SD EV", fullName: "ENZO ZANGROSSI PEREIRA", warName: "ZANGROSSI", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_ARANHA", rank: "SD EV", fullName: "PEDRO ARANHA MONTEIRO", warName: "ARANHA", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_BORGES", rank: "SD EV", fullName: "TIAGO BORGES SANTANA", warName: "BORGES", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_CELEBRONE", rank: "SD EV", fullName: "NICOLAS CELEBRONE COSTA", warName: "CELEBRONE", sections: ["GUARDA"], status: "ATIVO" },
    { key: "EV_ALDEIR", rank: "SD EV", fullName: "ALDEIR SANTOS ALMEIDA", warName: "ALDEIR", sections: ["SAUDE"], status: "ATIVO" },
    { key: "EV_FREIRE_LIMA", rank: "SD EV", fullName: "GABRIEL FREIRE LIMA", warName: "FREIRE LIMA", sections: ["APROVISIONAMENTO"], status: "ATIVO" },

    // Militares com status especiais (para testar alertas de indisponibilidade)
    { key: "EV_GEOVANNE", rank: "SD EV", fullName: "GEOVANNE DE SOUZA SILVA", warName: "GEOVANNE", sections: ["GUARDA"], status: "IMPEDIDO", statusNotes: "Detido disciplinarmente até 27/12/2026" },
    { key: "EP_DEIVD", rank: "SD EP", fullName: "DEIVD BERNARDO DINIZ", warName: "DEIVD", sections: ["SERV_GERAIS"], status: "FERIAS", statusNotes: "Férias regulamentares 2026" },
    { key: "EV_CIRINO", rank: "SD EV", fullName: "KAIO CIRINO MENDES", warName: "CIRINO", sections: ["GUARDA"], status: "BAIXADO", statusNotes: "Baixado à Enfermaria HMASP" },
  ];

  // Clear existing military assignments & records only if empty, to keep seed idempotent
  const existingMilCount = await prisma.military.count();
  const milMap: Record<string, string> = {};

  if (existingMilCount === 0) {
    for (const m of militarySeed) {
      const created = await prisma.military.create({
        data: {
          rank: m.rank,
          fullName: m.fullName,
          warName: m.warName,
          boldIndices: findBoldIndices(m.fullName, m.warName),
          status: m.status,
          statusNotes: m.statusNotes ?? null,
          sections: {
            create: m.sections.map((sCode) => ({
              sectionId: sectionMap[sCode],
            })),
          },
        },
      });
      milMap[m.key] = created.id;
    }

    // 6. DayMeta (25 Dez 2026 = Natal / Feriado)
    await prisma.dayMeta.upsert({
      where: { date: "2026-12-25" },
      update: { isHoliday: true, holidayName: "Natal", published: true },
      create: { date: "2026-12-25", isHoliday: true, holidayName: "Natal", published: true },
    });

    // Helper to create assignments
    const assign = async (
      date: string,
      roleCode: string,
      slotIndex: number,
      milKey: string | null,
      customText?: string
    ) => {
      await prisma.dutyAssignment.create({
        data: {
          date,
          dutyRoleId: roleMap[roleCode],
          slotIndex,
          militaryId: milKey ? milMap[milKey] : null,
          customText: customText ?? null,
          isDraft: false,
        },
      });
    };

    // === DIA 25 DEZ 2026 (SEXTA-FEIRA - FERIADO NATAL) ===
    await assign("2026-12-25", "CHEFE_VIATURA_SGT_DIA", 0, "DOS_SANTOS");
    await assign("2026-12-25", "MOT_DIA_D", 0, "CB_ALMEIDA");
    await assign("2026-12-25", "MOT_DIA_B", 0, "DA_COSTA");
    await assign("2026-12-25", "PERM_SERV_GERAIS", 0, "EV_EDER");
    await assign("2026-12-25", "AUX_POSTO_SOCORRO", 0, "ALAPENHA");
    await assign("2026-12-25", "AUX_POSTO_SOCORRO", 1, "TRIBUTINO");
    await assign("2026-12-25", "AUX_FARMACIA", 0, "RYAN");
    await assign("2026-12-25", "PERM_INFORMATICA", 0, "LUIZAO");
    await assign("2026-12-25", "PERM_SDM", 0, "VICTOR_JESUS");

    await assign("2026-12-25", "CMT_GUARDA", 0, "LACERDA");
    await assign("2026-12-25", "CB_GUARDA", 0, "CB_ITALO");
    await assign("2026-12-25", "PERM_ALOJ_CB_SD", 0, "BENEDETTI");
    await assign("2026-12-25", "BLOQUEIO_2_ANDAR", 0, "EV_LOPES");
    await assign("2026-12-25", "BLOQUEIO_2_ANDAR", 1, "ANICETO");
    await assign("2026-12-25", "BLOQUEIO_2_ANDAR", 2, "VITALE");
    await assign("2026-12-25", "PLANTAO_AMBULATORIO", 0, "PELLEGRINI");
    await assign("2026-12-25", "PLANTAO_AMBULATORIO", 1, "DOMINGUES");
    await assign("2026-12-25", "PLANTAO_AMBULATORIO", 2, "EV_TERAHATA");
    await assign("2026-12-25", "SENTINELA_GUARDA_LESTE", 0, "EV_GUEDES");
    await assign("2026-12-25", "SENTINELA_GUARDA_LESTE", 1, "EV_JPEDRO");
    await assign("2026-12-25", "SENTINELA_GUARDA_LESTE", 2, "EV_LEANDRO");

    await assign("2026-12-25", "SOBREAVISO", 0, "FALAVINHA");
    await assign("2026-12-25", "SOBREAVISO", 1, "SERGIO");
    await assign("2026-12-25", "SOBREAVISO", 2, "CAMPINA");
    await assign("2026-12-25", "SECRETARIA_FUSEX", 0, "EV_FRANCA");
    await assign("2026-12-25", "PERM_OPME", 0, "JULIA");
    await assign("2026-12-25", "PLANTAO_ODONTOCLINICA", 0, "LISBOA");
    await assign("2026-12-25", "PADIOLEIRO_DIA", 0, "EV_PRADO");
    await assign("2026-12-25", "AUX_HOTELARIA", 0, "WILKER");
    await assign("2026-12-25", "AUX_APROVISIONAMENTO", 0, "EV_FALCAO");
    await assign("2026-12-25", "AUX_APROVISIONAMENTO", 1, "EV_LUZ");
    await assign("2026-12-25", "AUX_APROVISIONAMENTO", 2, "EV_INACIO");
    await assign("2026-12-25", "AUX_APROVISIONAMENTO", 3, "EV_FUKAZAWA");

    // === DIA 28 DEZ 2026 (SEGUNDA-FEIRA - HOJE!) ===
    await assign("2026-12-28", "PERM_SERV_GERAIS", 0, "SAMUEL");
    await assign("2026-12-28", "CORNETEIRO_DIA", 0, "RAMOS");
    await assign("2026-12-28", "AUX_POSTO_SOCORRO", 0, "TRIBUTINO");
    await assign("2026-12-28", "AUX_POSTO_SOCORRO", 1, "ELPIDIO");
    await assign("2026-12-28", "AUX_FARMACIA", 0, "SD_BISPO");
    await assign("2026-12-28", "PERM_INFORMATICA", 0, "EV_P_FILHO");
    await assign("2026-12-28", "PERM_SDM", 0, "CAMPINA");

    await assign("2026-12-28", "CMT_GUARDA", 0, "ANELLI");
    await assign("2026-12-28", "CB_GUARDA", 0, "CB_BISPO");
    await assign("2026-12-28", "BLOQUEIO_2_ANDAR", 0, "DOMINGUES");
    await assign("2026-12-28", "BLOQUEIO_2_ANDAR", 1, "EV_GUILHERME");
    await assign("2026-12-28", "BLOQUEIO_2_ANDAR", 2, "EV_ALMEIDA");
    await assign("2026-12-28", "PLANTAO_AMBULATORIO", 0, "RAMON");
    await assign("2026-12-28", "PLANTAO_AMBULATORIO", 1, "EV_LEANDRO");
    await assign("2026-12-28", "PLANTAO_AMBULATORIO", 2, "EV_ARTHUR");
    await assign("2026-12-28", "SENTINELA_GUARDA_LESTE", 0, "EV_LOHAN");
    await assign("2026-12-28", "SENTINELA_GUARDA_LESTE", 1, "EV_LOPES");
    await assign("2026-12-28", "SENTINELA_GUARDA_LESTE", 2, "EV_GONZAGA");

    await assign("2026-12-28", "SOBREAVISO", 0, "EV_PRADO");
    await assign("2026-12-28", "SOBREAVISO", 1, "MIGUEL");
    await assign("2026-12-28", "SOBREAVISO", 2, "ALYSSON");
    await assign("2026-12-28", "SUPERVISOR_HMASP", 0, null, "A CARGO DA 1ª SEÇÃO");
    await assign("2026-12-28", "CHEFE_VIATURA_SGT_DIA", 0, "CARLOS");
    await assign("2026-12-28", "SECRETARIA_FUSEX", 0, "EV_GUEDES");
    await assign("2026-12-28", "PERM_OPME", 0, "LOURES");
    await assign("2026-12-28", "MOT_DIA_D", 0, "SOARES");
    await assign("2026-12-28", "MOT_DIA_B", 0, null, "A CARGO DA BASE ADM");
    await assign("2026-12-28", "PERM_ALOJ_CB_SD", 0, "EV_GOMES");
    await assign("2026-12-28", "PADIOLEIRO_DIA", 0, "EV_FILIPPO");
    await assign("2026-12-28", "AUX_HOTELARIA", 0, "WILKER");
    await assign("2026-12-28", "AUX_APROVISIONAMENTO", 0, "EV_FALCAO");
    await assign("2026-12-28", "AUX_APROVISIONAMENTO", 1, "EV_BRUNO");
    await assign("2026-12-28", "AUX_APROVISIONAMENTO", 2, "EV_INACIO");
    await assign("2026-12-28", "AUX_APROVISIONAMENTO", 3, "EV_BASSI");
    await assign("2026-12-28", "PLANTAO_ODONTOCLINICA", 0, "LISBOA");
    await assign("2026-12-28", "PERGOLA", 0, "PELLEGRINI");
    await assign("2026-12-28", "APOIO_ESTACIONAMENTO", 0, "PAIVA");

    // === DIA 29 DEZ 2026 (TERÇA-FEIRA - PDF 2) ===
    await assign("2026-12-29", "PERM_SERV_GERAIS", 0, "EV_ANDRADE");
    await assign("2026-12-29", "CORNETEIRO_DIA", 0, "TAVARES");
    await assign("2026-12-29", "AUX_POSTO_SOCORRO", 0, "NASCIMENTO");
    await assign("2026-12-29", "AUX_POSTO_SOCORRO", 1, "ALAPENHA");
    await assign("2026-12-29", "AUX_FARMACIA", 0, "SILVA_FILHO");
    await assign("2026-12-29", "PERM_INFORMATICA", 0, "IGOR_ALVES");
    await assign("2026-12-29", "PERM_SDM", 0, "EV_RYAN_FERREIRA");

    await assign("2026-12-29", "CMT_GUARDA", 0, "KAUAN");
    await assign("2026-12-29", "CB_GUARDA", 0, "CB_EDIMAR");
    await assign("2026-12-29", "BLOQUEIO_2_ANDAR", 0, "EV_M_FERREIRA");
    await assign("2026-12-29", "BLOQUEIO_2_ANDAR", 1, "DE_LIMA");
    await assign("2026-12-29", "BLOQUEIO_2_ANDAR", 2, "ROCHA");
    await assign("2026-12-29", "PLANTAO_AMBULATORIO", 0, "EV_MARINHO");
    await assign("2026-12-29", "PLANTAO_AMBULATORIO", 1, "EV_ANSELMO");
    await assign("2026-12-29", "PLANTAO_AMBULATORIO", 2, "EV_ZANGROSSI");
    await assign("2026-12-29", "SENTINELA_GUARDA_LESTE", 0, "EV_ARANHA");
    await assign("2026-12-29", "SENTINELA_GUARDA_LESTE", 1, "EV_BORGES");
    await assign("2026-12-29", "SENTINELA_GUARDA_LESTE", 2, "EV_CELEBRONE");

    await assign("2026-12-29", "SUPERVISOR_HMASP", 0, null, "A CARGO DA 1ª SEÇÃO");
    await assign("2026-12-29", "CHEFE_VIATURA_SGT_DIA", 0, "DENNER");
    await assign("2026-12-29", "SECRETARIA_FUSEX", 0, "WELLIGTON");
    await assign("2026-12-29", "PERM_OPME", 0, "JOAQUIM");
    await assign("2026-12-29", "MOT_DIA_D", 0, "FONSECA");
    await assign("2026-12-29", "MOT_DIA_B", 0, "MOREIRA");
    await assign("2026-12-29", "PERM_ALOJ_CB_SD", 0, "LINCOLN");
    await assign("2026-12-29", "PADIOLEIRO_DIA", 0, "EV_ALDEIR");
    await assign("2026-12-29", "AUX_HOTELARIA", 0, "PORTELA");
    await assign("2026-12-29", "AUX_APROVISIONAMENTO", 0, "CAMELO");
    await assign("2026-12-29", "AUX_APROVISIONAMENTO", 1, "GALIZA");
    await assign("2026-12-29", "AUX_APROVISIONAMENTO", 2, "EV_FREIRE_LIMA");
    await assign("2026-12-29", "AUX_APROVISIONAMENTO", 3, "EV_FUKAZAWA");
    await assign("2026-12-29", "PLANTAO_ODONTOCLINICA", 0, "PABLO");
    await assign("2026-12-29", "PERGOLA", 0, "FERNANDES");
    await assign("2026-12-29", "APOIO_ESTACIONAMENTO", 0, "SANTOS");

    // 7. Aditamentos de exemplo
    await prisma.aditamento.create({
      data: {
        number: "234-26-CONTG",
        biNumber: "234",
        publicationDate: "2026-12-24",
        startDate: "2026-12-28",
        endDate: "2026-12-28",
        part2Instruction: "S/A",
        part3General:
          "A) OS MILITARES ABAIXO RELACIONADOS DEVERÃO SE APRESENTAR ÀS 06:00H PARA O PERMANÊNCIA AO ALOJ CB/SD PARA A MANUTENÇÃO NO DIA 28 DEZ 26:\nSD EV: GUILHERME - ALMEIDA - LEANDRO - ARTHUR - LOHAN - LOPES - GONZAGA",
        part4Justice: "S/A",
        status: "PUBLICADO",
        createdById: contgUser.id,
      },
    });

    await prisma.aditamento.create({
      data: {
        number: "235-26-CONTG",
        biNumber: "235",
        publicationDate: "2026-12-28",
        startDate: "2026-12-29",
        endDate: "2026-12-29",
        part2Instruction: "S/A",
        part3General:
          "A) OS MILITARES ABAIXO RELACIONADOS DEVERÃO SE APRESENTAR ÀS 06:00H PARA O PERMANÊNCIA AO ALOJ CB/SD PARA A MANUTENÇÃO NO DIA 29 DEZ 26:\nSD EV: M. FERREIRA - MARINHO - ANSELMO - ZANGROSSI - ARANHA - BORGES - CELEBRONE",
        part4Justice: "S/A",
        status: "PUBLICADO",
        createdById: adminUser.id,
      },
    });
  }

  console.log("Seed concluído com sucesso!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
