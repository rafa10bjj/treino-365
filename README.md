# Treino 365

Aplicativo web **mobile-first (PWA)**, responsivo para desktop e com **instalador Android (`.apk`)** focado na contagem anual de treinos (**X / 365**), com login exclusivo via Conta Google, modo offline com sincronização automática, registro rápido com foto, dashboards periódicos e exportação em **PDF** e **Excel (`.xlsx`)**.

- **Aplicativo ao vivo:** https://treino-365.cloud.run
- **Download direto do APK (Android):** https://treino-365.cloud.run/downloads/treino-365.apk

## Funcionalidades

- **Acesso com Conta Google:** autenticação via Firebase Auth (Google Sign-In) com dados isolados por usuário no Cloud Firestore.
- **Modo Offline & Sincronização Automática:** cache local persistente no Firestore (IndexedDB) + Service Worker (`sw.js`) permitem abrir o app e registrar treinos mesmo sem internet, sincronizando automaticamente ao reconectar.
- **Instalador Android (`.apk`):** projeto Android Trusted Web Activity (TWA) em `android/` com Digital Asset Links (`/.well-known/assetlinks.json`) para abertura em tela cheia sem barra do navegador e atualização automática.
- **Contador Anual (`X / 365`):** anel de progresso com dias únicos treinados, total de sessões, sequência atual, recorde e filtro por modalidade ou ano.
- **Modalidades:** presets prontos (**Jiu-Jitsu**, **Musculação** e **Corrida** com soma automática de **km**) + criação de modalidades personalizadas (com cor, ícone e opção de somar distância em km).
- **Registro Rápido & Fotos:** data/hora pré-preenchidos, descrição opcional e upload de foto com compressão automática no navegador.
- **Histórico & Galeria:** filtros por modalidade, mês e busca por texto, com visualização em tela cheia das fotos e edição/exclusão de treinos.
- **Dashboard Periódico & Exportação:** visões **Mensal**, **Trimestral**, **Semestral** e **Anual** com gráficos empilhados, mapa de frequência de 365 dias e exportação em **PDF** e **Excel (`.xlsx`)**.
- **Tema Claro e Escuro:** alternância instantânea com persistência local.

## Estrutura do Projeto

- `src/` — Interface React + TypeScript + Tailwind CSS v4 + Recharts + jsPDF + SheetJS (`xlsx`).
- `public/` — Manifesto PWA, ícones, Service Worker (`sw.js`) e `/.well-known/assetlinks.json`.
- `android/` — Projeto Gradle Android TWA para compilação do `.apk` assinado.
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
