# Modamym: Frontend (SPA)

Interface do usuário construída como uma Single Page Application (SPA) para proporcionar uma experiência fluida de gestão de ERP.

## 🚀 Tecnologias
- **React**: Biblioteca para interfaces declarativas.
- **Tailwind CSS**: Estilização rápida e responsiva.
- **Axios**: Consumo da REST API do Backend.

## ⚠️ Nota de Migração
O projeto está em fase de transição. Os arquivos `.ejs` encontrados na pasta `src/pages/` e `src/components/` são **legados** da versão inicial de prototipação. 
- **Novo Frontend:** Será implementado utilizando componentes React.
- **Integração:** Toda a interface se comunicará com o Backend exclusivamente via JSON (endpoints `/api/*`).

## 🛠️ Desenvolvimento
1. Após a inicialização do ambiente React:
   ```bash
   npm install
   npm run dev
   ```
2. O frontend deve ser configurado para apontar para a URL da API (padrão: `http://localhost:3000`).
