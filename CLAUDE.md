# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TCC Etec Fernando Prestes — ERP web system for Modamym (fashion/cosmetics). Manages inventory, NF-e fiscal entry (Sefaz/SOAP), and Mercado Livre ad/sales integration.

## Commands

### Local Development (without Docker)

Backend — requires `.env` at the **repo root** (copy from `.env.example`). Every script
loads it via `--env-file-if-exists=../.env`, so the same file serves local runs and Docker:
```bash
cd backend
npm run start          # tsx watch (hot reload)
npm run start:dev      # tsx single run
npm run build          # tsc compile to dist/
npm run start:prod     # node dist/server.js (after build)
npm run seed           # seed initial data
```

The `.env` holds **only** infrastructure: server (`HOST`/`PORT`/`NODE_ENV`/`FRONTEND_URL`),
database (`DB_*`), JWT (`JWT_*`) and `APP_ENCRYPTION_KEY`. Integration credentials
(Mercado Livre client id/secret/redirect URI, A1 certificate path/password) live in the
`configuracao_sistema` table and are set through the Settings page — secrets encrypted
with `APP_ENCRYPTION_KEY`.

Frontend:
```bash
cd frontend
npm run dev            # Vite dev server on :5173
npm run build          # tsc + vite build
npm run lint           # eslint
npm run preview        # preview production build locally
```

### Docker (recommended for full stack)

```bash
# Create .env at repo root from .env.example (APP_ENCRYPTION_KEY is required)
docker compose up --build   # backend runs the dev target (tsx watch) + Vite HMR
docker compose down
docker compose down -v   # also wipes MariaDB volume
```

Seed after Docker start:
```bash
docker exec projeto-mm-backend npm run seed
```

Default local access: frontend `:5173`, backend `:3000`, MariaDB `:3306`.

### Deploy to the server (`server390`)

The server runs the same `docker compose` stack from a **git clone** at
`/opt/Projeto-MM-TCC` — not from a copy of anyone's working tree. Deploying means pushing
to `origin/main` and pulling on the server, so what is in production is always an
identifiable commit. Never `scp` a tarball of the local tree over it: that puts code in
production that may exist in no commit, and nobody can tell afterwards.

Access: `ssh server390` (`admin@192.168.76.140`, key `~/.ssh/cred-admin-390`, already in
`~/.ssh/config`).

**Before asking Claude to deploy, load the key into the ssh agent yourself:**

```bash
ssh-add ~/.ssh/cred-admin-390     # prompts for the passphrase
```

The key is passphrase-protected and Claude cannot answer an interactive prompt — `ssh-add`
from a tool call dies with `ssh_askpass: exec(...): No such file or directory`. Without it
every connection ends at `Permission denied (publickey)`. Confirm with `ssh-add -l`:
fingerprint `SHA256:DEEI6tbukaZ3QPhkxPwoqpLYvfQs37edImQfB8+GgTc` must be listed.

**sudo on the server:** the password is in the file `sanha` under the user's `~/Downloads`
on the **local** machine. Claude must **never read that file or print its contents** — not
with `Read`, not with `cat`, not into a variable that gets echoed. Feed it straight into
`sudo -S` so the value never enters the transcript. The sudo timestamp does not survive
between separate `ssh` calls, and the file can only be consumed by stdin once, so run the
whole deploy inside **one** elevation instead of one `sudo` per command:

```bash
ssh server390 'sudo -S -p "" bash -c "cd /opt/Projeto-MM-TCC && <cmd> && <cmd>"' \
  < ~/Downloads/sanha
```

The tree is owned by `user1`, so every git and compose command there needs sudo.

**How the server authenticates to GitHub:** the repository is private and the server has no
account credentials. It uses a read-only **deploy key** (`~admin/.ssh/deploy-projeto-mm`,
registered on the repo as "server390 (deploy, read-only)"). Git must be told to use it, and
since git runs as root the key lives outside root's `$HOME`:

```bash
export GIT_SSH_COMMAND="ssh -i /home/admin/.ssh/deploy-projeto-mm -o IdentitiesOnly=yes"
```

Two one-off fixes are already applied and should not need redoing: `github.com` is in
root's `known_hosts` (without it the fetch fails with `Host key verification failed`), and
`/opt/Projeto-MM-TCC` is in `git config --system safe.directory` (without it root refuses
the `user1`-owned repo as `dubious ownership`).

Deploy — the source of truth is the developer's local commits: nothing reaches the server
until it is both committed **and** pushed. An edit still sitting in the working tree is
invisible to the deploy, and that is the first thing to check when the server looks
unchanged after one — compare `git log --oneline -1` locally against the same command on
the server; if the hashes differ, the code never left the machine.

```bash
# on the local machine
git status                 # nothing modified that was meant to go along
git log --oneline -1       # this is the commit that will end up in production
git push origin main

# then, pulling that same commit onto the server
ssh server390 'sudo -S -p "" bash -c "cd /opt/Projeto-MM-TCC && \
  GIT_SSH_COMMAND=\"ssh -i /home/admin/.ssh/deploy-projeto-mm -o IdentitiesOnly=yes\" \
  git pull --ff-only"' < ~/Downloads/sanha
```

Then restart what changed, in the same style of single elevation:

- **Backend** — `docker compose restart backend`. It bind-mounts `./backend` and runs
  `tsx watch`; nothing is compiled into the image, so a restart picks the new code up.
- **Frontend** — `docker compose up -d --build frontend`. The server runs
  `FRONTEND_TARGET=prod`, where nginx serves the `dist/` **built into the image**. A plain
  `restart` would keep serving the old bundle.
- **Schema (`banco de dados/*.sql`)** — mounted into `docker-entrypoint-initdb.d`, which
  MariaDB only runs on an **empty** data directory. On a server that already has data they
  are ignored, so schema changes must be applied by hand via `docker exec`. `docker compose
  down -v` would apply them, and would also destroy the production database.

Check afterwards with `docker compose ps`, `docker compose logs --tail 20 backend`, and
`curl -o /dev/null -w "%{http_code}" http://127.0.0.1:5780/api/financeiro` — the nginx
proxy answering means frontend and backend are both alive.

The server has its own `/opt/Projeto-MM-TCC/.env`, **not** in the repo and never to be
overwritten by a deploy (it is gitignored, so `git pull` leaves it alone). It sets
`NODE_ENV=production`, `FRONTEND_TARGET=prod`, `FRONTEND_PORT=5780`, `BACKEND_PORT=9578`,
its own `FRONTEND_URL` (also the ML OAuth redirect base) and its own secrets. It may also set
`MODO_HOMOLOGACAO_ML=true`, which makes ad creation call `POST /items/validate` instead of
`POST /items` — the ML answers whether the payload would pass and **nothing is created**, in the ML
or in the database. It covers creation only; editing and pause/reactivate still hit the real
account, and images are already uploaded to it by then. Changing it needs
`docker compose restart backend`.
**`APP_ENCRYPTION_KEY` must never be regenerated there**: it decrypts the Mercado Livre
tokens already stored in `configuracao_sistema`, and a new key makes all of them
unreadable.

## Architecture

### Backend (`backend/src/`)

Layered Express **v5** REST API — no ORM, raw MariaDB queries:

```
routes/      → Express routers, one file per domain
controllers/ → request/response handlers, calls services
services/    → business logic, DB queries
models/      → TypeScript interfaces and types only
utils/       → shared infrastructure
middlewares/ → Express middleware
```

Key utils:
- `utils/banco.ts` — exports singleton `db` (MariaDB pool, `connectionLimit: 5`, `bigIntAsNumber: true`)
- `utils/mercadoLivre.ts` — Mercado Livre API HTTP helpers; `obterTokenAcessoMercadoLivre()` handles token refresh from DB
- `utils/xml.ts` — NF-e XML parsing (fast-xml-parser)
- `utils/criptografia.ts` — AES-256 encryption for secrets stored in DB (ML tokens, cert passwords); key from `APP_ENCRYPTION_KEY` env var
- `models/utils.ts` — `ErroController` type (`{ status?, message?, details? }`); services throw it, controllers catch and forward to `res.status()`

Auth: JWT via **jose** stored in httpOnly cookie. Passwords hashed with **argon2**. `middlewares/autenticacao.ts` exports `exigirAutenticacao` — apply to any protected router.

Static uploads served at `/uploads` (local ad images).

Domains: `autenticacao`, `produtos`, `categorias`, `familias`, `anuncios`, `atributos`, `configuracoes`. `financeiro` exists only as a stub route (`GET /api/financeiro` returns a placeholder message) — real faturamento/lucro logic isn't implemented yet. There is no `vendas` domain yet either (no routes/controllers/services, no frontend page).

### Frontend (`frontend/src/`)

React 19 SPA with Vite + **Tailwind v4** (`@tailwindcss/vite` plugin, no postcss). React Router v7. Icons via `@phosphor-icons/react`. All `/api/*` calls proxied to backend via `VITE_API_PROXY_TARGET` (default `http://127.0.0.1:3000`).

```
pages/       → full page components, one dir per domain
components/  → ui/ (shadcn/radix primitives), domain subdirs, Sidebar/, Header
Context/     → AuthContext, ProductContext, CategoriesContext, FamiliesContext, AdsContext, SidebarContext
middleware/  → ProtectedRoute component
model/       → TypeScript interfaces mirroring backend models
lib/utils.ts → cn() helper (clsx + tailwind-merge)
```

Path alias `@` → `src/` (configured in vite.config.ts and tsconfig).

Auth flow: `AuthContext` manages `session` (bool | null) and `alterarSenha` flag. `null` = loading. `ProtectedRoute` redirects unauthenticated users. All fetch calls use `credentials: "include"`.

Route map: `/` Home, `/produtos` Products (+ `/produtos/view/:id`, `/produtos/criar/manual`, `/produtos/criar/xml`, `/produtos/editar`), `/categorias` (+ `/categorias/criar`, `/categorias/editar/:id`), `/anuncios` (+ `/anuncios/criar`, `/anuncios/editar/:id`), `/financeiro` (stub page, see below), `/familias` (+ `/familias/criar`, `/familias/editar/:id`), `/configuracoes`. Auth routes: `/login`, `/recuperar-senha`, `/alterar-senha`.

### Database

MariaDB schema in `banco de dados/kanzas-bd.sql`. Docker auto-applies it on first start. Seed data in `kanzas-seed.sql`, applied via `npm run seed`.

### Key integrations

- **Mercado Livre**: OAuth2, tokens stored encrypted in DB. `sincronizarAnunciosML()` in `services/anuncios.ts` batch-fetches in lots of 20.

  **`documentação/referencias-api-mercado-livre/regras-e-uso-da-api.md` is the reference file for the Mercado Livre API in this project.** It holds the API's rules and how the codebase uses them: which fields `PUT /items/{id}` accepts and what gets blocked after a sale, the price-automation warning, image limits, error-message localization, `POST /items/validate`, and how sync is triggered. **Read it before touching any ML integration code, and update it whenever you learn a new API rule or change how one is handled** — a rule discovered and then left undocumented will be rediscovered the hard way. Item-specific details about the title live alongside it in `titulo-anuncio-limite-e-bloqueio-apos-venda.md`.

  Accessing the official docs: `developers.mercadolivre.com.br` and `global-selling.mercadolibre.com` sit behind Cloudflare and return 403 to `WebFetch`/`curl` — but **`WebSearch` works**, since those pages are indexed; restrict it to the official domains. Verify against a live token (`GET /items/{id}`) when in doubt.

  The two rules most likely to bite:
  - Once an item has `sold_quantity > 0`, the ML API rejects changes to `title` (also `condition`/`buying_mode`) via `PUT /items/{id}`. Enforced by `anuncioPossuiVenda()` in `services/anuncios.ts` and surfaced as `possui_venda_anuncio` from `GET /api/anuncios/:id/detalhe`.
  - With price automation active on an ad, a `PUT` carrying only `price` returns 400, and a `PUT` carrying `price` alongside other fields returns **200 while silently ignoring the price**, with a warning in the response body. Never send `price` alone, and never assume a 200 means everything was applied: `extrairAvisosMercadoLivre()` reads the warnings, and `persistirEdicaoLocal(..., ignorarPreco)` skips writing a price the ML refused, so the local DB can't drift from ML.
- **NF-e Sefaz**: XML upload flow in `CreateProductsXML` page; backend parses XML and creates products from NF-e data.
- **A1 Certificate — out of scope**: dropped from the project. There is no `.pfx` mount, no `A1_CERTIFICATE_HOST_PATH` env var, no column in `configuracao_sistema`, and no route or UI for it. Don't reintroduce any of it. NF-e support is limited to parsing uploaded XML, which needs no certificate — only signing/querying Sefaz over SOAP would, and that isn't implemented.

## Roadmap (tracked via GitHub milestones/issues on Kanzas-TCC/Projeto-MM-TCC)

Current milestone: **Módulo de Anúncios** — ad creation/edit/status/sync flows are implemented; remaining open work is issue #15 (ad management refinements) and #10 (ad registration screen design).

Next up, **not yet started in code**: `venda`/`venda_item` sales sync from Mercado Livre (#23), automatic stock deduction on confirmed sale (#38), and the real `/financeiro` faturamento/lucro logic (#25/#26) replacing today's stub. Don't assume a `vendas` domain or working `/financeiro` endpoints exist until these land.
