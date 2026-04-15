# Modamym: Backend (REST API)

Este é o núcleo do sistema Modamym, responsável pelo processamento de regras de negócio, persistência de dados e integrações externas.

## 🚀 Tecnologias
- **Runtime:** Node.js (v16+)
- **Framework:** Express (v5)
- **Linguagem:** TypeScript
- **Banco de Dados:** MariaDB
- **Processamento de XML:** fast-xml-parser
- **Bundler/Dev:** tsup & tsx

## 📁 Estrutura de Pastas
- `src/controllers/`: Lógica de processamento das requisições e retorno JSON.
- `src/routes/`: Definição dos endpoints da API.
- `src/services/`: Integrações externas (Sefaz SOAP e Mercado Livre REST).
- `src/utils/`: Utilitários para manipulação de XML e outros helpers.

## 🛠️ Configuração Inicial
1. Certifique-se de ter um arquivo `.env` na raiz da pasta `backend/` com as credenciais do MariaDB e chaves de API.
2. Coloque o certificado A1 (`certificado.pfx`) na raiz desta pasta para integração com o Sefaz.
3. Instale as dependências:
   ```bash
   npm install
   ```

## 📜 Scripts Disponíveis
- `npm run start`: Inicia o servidor em modo de desenvolvimento com hot-reload (`tsx watch`).
- `npm run start:dev`: Executa o servidor carregando as variáveis de ambiente do `.env`.

## 🔗 Integrações Críticas
- **Sefaz:** Consulta e download de NF-e via protocolo SOAP.
- **Mercado Livre:** Sincronização de anúncios e gestão de etiquetas de envio.
