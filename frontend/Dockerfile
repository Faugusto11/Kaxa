# Dois alvos: "dev" roda o Vite com HMR (uso local) e "prod" serve o build estático por trás do
# nginx. O alvo é escolhido no compose por FRONTEND_TARGET.
#
# Nunca exponha o alvo "dev" publicamente: o dev server do Vite trata qualquer caminho pedido como
# um módulo a transformar, então varredura de bot em /.aws/credentials, /Dockerfile e afins vira
# erro de import-analysis, e esse erro é transmitido pelo WebSocket do HMR para todas as abas
# abertas — quem estiver usando o site leva um overlay de erro na cara. Além disso o dev server
# serve o código-fonte (/src, /vite.config.ts, /package-lock.json). O alvo "prod" não tem nenhum
# dos dois problemas: serve só o conteúdo de dist/.

# ---- dependências (compartilhado pelos dois alvos) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm install

# ---- dev: Vite dev server com HMR ----
FROM deps AS dev
COPY . .
ENV FRONTEND_PORT=5173
EXPOSE ${FRONTEND_PORT}
# Shell form para que FRONTEND_PORT seja expandida em tempo de execucao.
CMD npm run dev -- --host 0.0.0.0 --port ${FRONTEND_PORT}

# ---- build estático ----
FROM deps AS build
COPY . .
RUN npm run build

# ---- prod: nginx servindo dist/ ----
FROM nginx:1.27-alpine AS prod
COPY --from=build /app/dist /usr/share/nginx/html
# A imagem do nginx roda envsubst nos arquivos de /etc/nginx/templates na subida, gerando
# /etc/nginx/conf.d/default.conf. O filtro evita que as variáveis do próprio nginx ($uri, $host,
# $remote_addr...) sejam substituídas por vazio.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
ENV NGINX_ENVSUBST_FILTER="^(FRONTEND_PORT|BACKEND_HOST|BACKEND_PORT)$"
ENV FRONTEND_PORT=5173
ENV BACKEND_HOST=backend
ENV BACKEND_PORT=3000
EXPOSE ${FRONTEND_PORT}
