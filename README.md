# Modamym: Sistema Web de Gestão Integrada

> Projeto de Trabalho de Conclusão de Curso (TCC)  
> **Curso:** Desenvolvimento de Sistemas Integrado ao Ensino Médio  
> **Instituição:** Escola Técnica Fernando Prestes (Sorocaba-SP)  

**Kaxa** é o sistema web de gestão desenvolvido para a **Modamym - Moda e Cosméticos**. Reúne em uma só plataforma o cadastro de produtos e estoque, a entrada de mercadorias por XML de NF-e, os anúncios e vendas do Mercado Livre e o acompanhamento financeiro da loja.

---

## Índice
- [Arquitetura e Tecnologias](#arquitetura-e-tecnologias)
- [Rodando com Docker](#rodando-com-docker)
- [Funcionalidades](#funcionalidades)
- [Equipe de Desenvolvimento](#equipe-de-desenvolvimento)

---

## Arquitetura e Tecnologias

A arquitetura utiliza o modelo de **separação total entre cliente e servidor**, com o Backend atuando como uma API REST e o Frontend como uma SPA (Single Page Application).

### Backend (REST API)
- **Node.js**: Runtime principal.
- **Express**: Framework para criação da API e roteamento.
- **TypeScript**: Tipagem estática para maior segurança.
- **Integrações**: API do Mercado Livre (OAuth, notificações por webhook) e API de integração própria documentada em OpenAPI.

### Frontend (SPA)
- **React**: Biblioteca para construção de interfaces dinâmicas.
- **Tailwind CSS**: Estilização baseada em utilitários.

### Banco de Dados
- **MariaDB**: Banco de dados relacional usado pelo backend.

---

## Rodando com Docker

Use este modo em computadores da escola ou máquinas sem Node.js, frontend ou MariaDB configurados.

Pré-requisito:
- Docker com Docker Compose instalado.

Opcional, mas recomendado: crie um arquivo `.env` na raiz do repositório para trocar senhas e chaves padrão de desenvolvimento:

```env
DB_USER=kaxa_user
DB_PASSWORD=kaxa_password
DB_ROOT_PASSWORD=root_password
DB_NAME=kaxa_bd
JWT_SECRET=troque_este_valor_em_producao
JWT_EXPIRES_IN=8h
APP_ENCRYPTION_KEY=cole_aqui_uma_chave_base64_de_32_bytes
FRONTEND_URL=http://127.0.0.1:5173
```

As credenciais do Mercado Livre (Client ID, Client Secret e Redirect URI)
**não ficam no `.env`** — são cadastradas na tela de Configurações do sistema e
guardadas no banco, com o Client Secret criptografado por `APP_ENCRYPTION_KEY`.

Gere `APP_ENCRYPTION_KEY` com:

```bash
openssl rand -base64 32
```

Subir projeto completo:

```bash
docker compose up --build
```

Se a instalação usar Compose antigo:

```bash
docker-compose up --build
```

Acessos:
- Frontend: `http://127.0.0.1:5173`
- Backend: `http://127.0.0.1:3000/api/status`
- MariaDB: `127.0.0.1:3306`

Credenciais locais do banco criado pelo Docker:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=kaxa_user
DB_PASSWORD=kaxa_password
DB_ROOT_PASSWORD=root_password
DB_NAME=kaxa_bd
```

O banco local é criado automaticamente a partir de `banco de dados/kaxa-bd.sql` e recebe dados básicos de `banco de dados/kaxa-seed.sql`.

Para alterar credenciais do Docker, edite o `.env` da raiz do repositório.

Parar containers:

```bash
docker compose down
```

Apagar banco local e recriar do zero:

```bash
docker compose down -v
docker compose up --build
```

---

## Funcionalidades

### Produtos e estoque
- Cadastro de produtos, categorias (com atributos importados do Mercado Livre) e famílias de variações.
- Entrada de mercadorias por upload do XML da NF-e do fornecedor, com cadastro dos produtos e registro da compra.
- Baixa e reposição automática do estoque conforme as vendas e cancelamentos.
- Dados fiscais do produto (NCM, origem) enviados ao Mercado Livre.

### Anúncios no Mercado Livre
- Conexão da conta por OAuth e sincronização inicial de anúncios e vendas.
- Criação, edição, pausa e exclusão de anúncios, com variações, atributos e tabelas de medidas.
- Simulação de tarifa e frete na criação do anúncio.
- Vínculo de anúncios existentes a produtos do sistema.
- Descontos e participação em campanhas de promoção.

### Vendas e envios
- Vendas do Mercado Livre recebidas por notificação e sincronização, além de vendas manuais.
- Emissão da NF-e pelo Faturador do Mercado Livre e download da nota e da etiqueta de envio.
- Acompanhamento da situação dos envios.

### Financeiro
- Visão geral de faturamento, custos, lucro e vendas por região.
- Detalhe de vendas e compras, com aplicação de custos aos produtos.
- Alertas de metas e limites por dia, mês ou ano.

### Notificações e configurações
- Central de notificações em tempo real, com preferências por tipo.
- Configuração das credenciais do Mercado Livre, troca de senha e recuperação de acesso.
- Tokens de integração com permissão por área, usados pela API externa (`/api/integracao/v1`) e pela extensão do Claude Desktop em `integracoes/claude-desktop`.

---

## Equipe de Desenvolvimento

Projeto idealizado, projetado e desenvolvido por:

* **Alain Claus Vieira Ferreira**
* **Brendon Antunes Leal**
* **Felipe Augusto Lopes Pereira da Silva**
* **Marco Antônio de Oliveira Pereira**
* **Samuel Trontino Batista**

---

*Projeto desenvolvido para fins acadêmicos - Etec Fernando Prestes.*
