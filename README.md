# Treino 365

Aplicativo web **mobile-first (PWA)** e responsivo para desktop focado na contagem anual de treinos (**X / 365**), com login exclusivo via Conta Google, registro rápido com foto, dashboards periódicos e exportação em **PDF** e **Excel (`.xlsx`)**.

**Aplicativo ao vivo:** https://treino-365.cloud.run

## Funcionalidades

- **Acesso com Conta Google:** autenticação via Firebase Auth (Google Sign-In) com dados isolados por usuário no Cloud Firestore.
- **Contador Anual (`X / 365`):** anel de progresso com dias únicos treinados, total de sessões, sequência atual, recorde e filtro por modalidade ou ano.
- **Modalidades:** presets prontos (**Jiu-Jitsu**, **Musculação** e **Corrida** com soma automática de **km**) + criação de modalidades personalizadas (com cor, ícone e opção de somar distância em km).
- **Registro Rápido & Fotos:** data/hora pré-preenchidos, descrição opcional e upload de foto com compressão automática no navegador.
- **Histórico & Galeria:** filtros por modalidade, mês e busca por texto, com visualização em tela cheia das fotos e edição/exclusão de treinos.
- **Dashboard Periódico & Exportação:** visões **Mensal**, **Trimestral**, **Semestral** e **Anual** com gráficos empilhados, mapa de frequência de 365 dias e exportação em **PDF** e **Excel (`.xlsx`)**.
- **Tema Claro e Escuro:** alternância instantânea com persistência local.

## Estrutura do Projeto

- `src/` — Interface React + TypeScript + Tailwind CSS v4 + Recharts + jsPDF + SheetJS (`xlsx`).
- `public/` — Manifesto PWA (`manifest.webmanifest`) e ícones para Android, iOS e navegador.
- `server.js` — Servidor HTTP Node.js de produção para Cloud Run.
- `firestore.rules` — Regras de segurança por dono (`ownerId == request.auth.uid`) com validação estrita de schema.
- `firebase-blueprint.json` — Modelo de dados das coleções `workouts` e `modalities`.

## Rodando Localmente

```bash
bun install
bun run dev
```

Build de produção:

```bash
bun run build
npm start
```
