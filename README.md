# Modamym: Sistema Web de Gestão Integrada

> Projeto de Trabalho de Conclusão de Curso (TCC)  
> **Curso:** Desenvolvimento de Sistemas Integrado ao Ensino Médio  
> **Instituição:** Escola Técnica Fernando Prestes (Sorocaba-SP)  

Um ecossistema web completo desenvolvido para a **Modamym - Moda e Cosméticos**. O projeto unifica a gestão de estoque, emissão de notas fiscais (Sefaz) integração com o Mercado Livre para gestão de vendas e dados financeiros em uma única plataforma centralizada.

---

## Índice
- [Sobre o Projeto](#-sobre-o-projeto)
- [Arquitetura e Tecnologias](#-arquitetura-e-tecnologias)
- [Funcionalidades Principais](#-funcionalidades-principais)
- [Topologia de Integrações](#-topologia-de-integrações)
- [Equipe de Desenvolvimento](#-equipe-de-desenvolvimento)

---

## Sobre o Projeto

A Modamym enfrentava o desafio de gerenciar o inventário de forma fragmentada entre compras de fornecedores, vendas no Mercado Livre e a necessidade de expansão para uma loja virtual própria. 

Este sistema resolve esse problema atuando em duas frentes:
1. **ERP (Backoffice):** Controle de entrada de mercadorias via XML/NF-e de fornecedores e saída via vendas.
2. **Integração com Anúncios e Vendas:** Sincronização de anúncios e vendas entre o sistema e o Mercado Livre para controle de faturamento e lucro.

---

## Arquitetura e Tecnologias

A arquitetura utiliza o modelo de **separação total entre cliente e servidor**, com o Backend atuando como uma API REST e o Frontend como uma SPA (Single Page Application).

### Backend (REST API)
- **Node.js**: Runtime principal.
- **Express**: Framework para criação da API e roteamento.
- **TypeScript**: Tipagem estática para maior segurança.
- **Integrações**: Mercado Livre API e Sefaz (SOAP).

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
DB_USER=kanzas_user
DB_PASSWORD=kanzas_password
DB_ROOT_PASSWORD=root_password
DB_NAME=kanzas_bd
JWT_SECRET=troque_este_valor_em_producao
JWT_EXPIRES_IN=8h
APP_ENCRYPTION_KEY=cole_aqui_uma_chave_base64_de_32_bytes
ML_CLIENT_ID=
ML_CLIENT_SECRET=
ML_REDIRECT_URI=http://127.0.0.1:3000/api/anuncios/callback
# Opcional para usar Sefaz no Docker:
A1_CERTIFICATE_HOST_PATH=/caminho/absoluto/para/modamym.pfx
```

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
DB_USER=kanzas_user
DB_PASSWORD=kanzas_password
DB_ROOT_PASSWORD=root_password
DB_NAME=kanzas_bd
```

O banco local é criado automaticamente a partir de `banco de dados/kanzas-bd.sql` e recebe dados básicos de `banco de dados/kanzas-seed.sql`.

O certificado A1, quando configurado em `A1_CERTIFICATE_HOST_PATH`, é montado no backend em `/run/secrets/modamym.pfx`. Depois de subir o sistema, cadastre esse caminho na configuração fiscal da aplicação. Se não for usar Sefaz, pode remover `A1_CERTIFICATE_HOST_PATH` do `.env`; o Compose usa `/dev/null` como placeholder e a consulta fiscal só falhará se for chamada sem certificado real.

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

## Funcionalidades Principais

### Gestão de Estoque e Fiscal (ERP)
- [x] Entrada de produtos automatizada via leitura de NF-e (Sefaz) dos fornecedores.
- [x] Emissão de NF-e (vendas) diretamente com o CNPJ da Modamym.
- [x] Controle de inventário com baixa automática.

### Integrações (Ecossistema Mercado Livre)
- [x] **Mercado Livre API**: Sincronização de anúncios, estoque, preços e vendas.
- [x] **Automação de Logística**: Envio do PDF fiscal (NF-e Sefaz) para o Mercado Livre e retorno automatizado da **etiqueta do ponto de coleta**.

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
