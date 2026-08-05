FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

ENV FRONTEND_PORT=5173

EXPOSE ${FRONTEND_PORT}

# Shell form para que FRONTEND_PORT seja expandida em tempo de execucao.
CMD npm run dev -- --host 0.0.0.0 --port ${FRONTEND_PORT}
