/goal Crie uma aplicação web completa, moderna e responsiva para gestão de Escalas de Serviço, geração de Aditamentos ao Boletim Interno (ADT) e geração de Notas de Serviço prontas para o SISBOL, baseada nos documentos PDF anexados (padrão Exército Brasileiro / HMASP).

### 1. STACK E DESIGN (UI/UX)
- **Visual:** Design moderno de aplicativo (estilo SaaS/Dashboard limpo, com modo claro e escuro, cards bem espaçados, tipografia legível, feedback visual instantâneo e excelente usabilidade tanto em desktop quanto em mobile).
- **Identidade:** Sóbria e profissional, com toques sutis em verde-oliva/cinza-grafite que remetam ao ambiente militar sem parecer um sistema antigo.
- **Arquitetura:** Full-stack web app (ex: Next.js + TypeScript + Tailwind CSS + banco de dados relacional como SQLite/PostgreSQL com Prisma ou Drizzle) com autenticação segura (usuário e senha) e controle de acesso por perfil (RBAC).

---

### 2. ÁREA PÚBLICA VS. AUTENTICADA
- **Página Inicial Pública (sem login):**
  - Exibe de forma limpa e fácil de consultar o **Aditamento do Dia** e a **Escala de Serviço do Dia** (com opção de navegar entre dias próximos ou buscar pelo próprio nome de guerra para ver rapidamente se está escalado).
  - Botão discreto no topo para **Entrar (Login)** com nome de usuário e senha.

---

### 3. NÍVEIS DE CONTA E PERMISSÕES (RBAC)
O sistema deve possuir 3 níveis de acesso:
1. **Operador Técnico (Admin):** Acesso total (gerenciar contas de operadores, cadastrar/editar militares, configurar funções/postos de serviço, criar escalas, gerar aditamentos e notas SISBOL).
2. **Operador do Contingente:** Pode gerenciar escalas de serviço da Guarda e serviços do contingente, além de montar, editar e exportar **Aditamentos (ADT)** completos (PDF/impressão) no padrão dos arquivos anexados.
3. **Operador da Seção de Pessoal:** Pode gerenciar escalas voltadas para o Boletim Interno (BI) e usar o **Gerador de Notas SISBOL** (seleciona o dia desejado e gera o texto perfeitamente formatado com botão de "Copiar para SISBOL" — `Ctrl+C / Ctrl+V`).

---

### 4. GESTÃO DE EFETIVO (MILITARES)
- CRUD completo de militares com os campos:
  - **Posto/Graduação** (ex: 3º SGT, CB, SD EP, SD EV, etc.).
  - **Nome Completo** com marcação de **Nome de Guerra em negrito** (ex: o operador seleciona/marca qual parte do nome é o nome de guerra para que o sistema exiba automaticamente em **negrito** nas notas do SISBOL e nos documentos).
  - **Seções / Escalas pertencentes:** Relacionamento múltiplo (um mesmo militar pode pertencer a mais de uma escala ou seção simultaneamente).
  - Status (Ativo, Férias, Baixado, Impedido/Detido, etc.) para alertar o operador caso tente escalar alguém indisponível.

---

### 5. SISTEMA DE ESCALA MENSAL, PRÉ-ESCALA E SINCRONIZAÇÃO
- **Calendário/Grade Mensal:** O operador escolhe o mês/ano (ex: Janeiro) e monta a pré-escala e a escala definitiva.
- **Seleção de Função na Pré-Escala:** Ao escalar um militar (especialmente na Guarda, como SD EV ou SD EP), o operador deve poder selecionar exatamente a função/posto que ele vai tirar naquele dia (ex: *Bloqueio do 2º Andar*, *Plantão ao Ambulatório*, *Sentinela Guarda Leste*, *P2*, *Sobreaviso*, *Permanência ao Aloj CB/SD*, etc.).
- **Sincronização Centralizada (Regra Principal):** Todas as escalas (Guarda, Serviços Gerais, Motoristas, Saúde/Farmácia, Aprovisionamento, etc.) ficam sincronizadas no banco de dados por data. Ao selecionar **um dia específico (ex: dia 12)** ou **um intervalo de dias (ex: fim de semana/feriado, dias 25 a 28)**, o sistema consolida automaticamente todos os militares escalados naquelas datas em suas respectivas funções.

---

### 6. ESTRUTURA DOS DOCUMENTOS (BASEADA NOS PDFs ANEXADOS)
Use os PDFs anexados como referência exata de layout e conteúdo:

#### A) Aditamento ao Boletim Interno (ADT)
- **Cabeçalho padrão configurável:** Exército Brasileiro, CMSE, 2ª RM, Hospital Militar de Área de São Paulo, Número do Aditamento, Número do BI, Data.
- **1ª PARTE - SERVIÇOS DIÁRIOS:** Suporte para 1 dia ou múltiplos dias seguidos no mesmo documento, dividido exatamente nos 3 blocos:
  1. *PARADA DIÁRIA (PRESENÇA OBRIGATÓRIA)* (ex: Chefe de Viatura 24h / Sgt de Dia, Motorista Cat D/B, Perm. Seção de Serviços Gerais, Corneteiro de Dia, Aux. Posto de Socorro, Aux. Farmácia, Permanência à Informática, Permanência à SDM).
  2. *GUARDA HMASP (PRESENÇA OBRIGATÓRIA)* (ex: Comandante da Guarda, Cabo da Guarda, Permanência ao Aloj CB/SD, Bloqueio do 2º Andar, Plantão ao Ambulatório, Sentinela Guarda Leste).
  3. *NÃO ENTRAM EM FORMA NA PARADA DIÁRIA* (ex: Sobreaviso, Supervisor ao HMASP, Secretária do FUSEX, Permanência ao OPME, Plantão à Odontoclínica, Padioleiro de Dia, Aux. Hotelaria, Aux. do Aprovisionamento, Pérgola, Apoio ao Estacionamento do Ambulatório).
  - *Nota:* Permitir também textos fixos como "A CARGO DO 2º BSUP", "A CARGO DA 1ª SEÇÃO" ou "A CARGO DA BASE ADM" quando não houver militar específico escalado.
- **2ª PARTE - INSTRUÇÃO:** Campo de texto livre (padrão "S/A").
- **3ª PARTE - ASSUNTOS GERAIS E ADMINISTRATIVOS:** Campo editável + botão para **gerar automaticamente a relação de manutenção das 06:00h** puxando os SD EV escalados naquele dia.
- **4ª PARTE - JUSTIÇA E DISCIPLINA:** Campo de texto livre (padrão "S/A").
- **Rodapé/Assinatura:** Nome, posto e função do Comandante do Contingente (configurável).
- **Exportação:** Visualização fiel em tela + botão para Imprimir / Salvar como PDF limpo (sem menus da interface).

#### B) Gerador de Nota para SISBOL (Seção de Pessoal)
- Tela dedicada onde o operador escolhe a data (ou intervalo) e o sistema monta a nota pronta para o SISBOL, mantendo formatação limpa (HTML/Rich Text e Texto Puro) com os nomes de guerra em **negrito**, pronta para um clique em **"Copiar Nota (Ctrl+C)"** e colar direto no SISBOL.

---

### 7. ENTREGÁVEIS INICIAIS
1. Planeje a modelagem do banco de dados (Usuários, Militares, Escalas/Seções, Funções/Postos de Serviço, Alocações Diárias, Aditamentos).
2. Crie um seed inicial com dados fictícios (incluindo os 3 tipos de operadores para teste, funções padrão dos PDFs anexados e alguns militares de exemplo).
3. Implemente a aplicação completa com todas as telas funcionando de ponta a ponta.