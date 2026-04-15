# Modamym: Banco de Dados

Repositório da estrutura de dados do sistema, utilizando MariaDB.

## 📁 Conteúdo
- `kanzas-bd.sql`: Script SQL completo para criação das tabelas, relacionamentos e dados iniciais.
- `Modelagem.brM3`: Arquivo de modelagem lógica/física (aberto com brmodelo).

## 🛠️ Como Configurar
1. Certifique-se de ter o **MariaDB** instalado e rodando.
2. Crie um novo banco de dados (ex: `modamym_db`).
3. Importe o script SQL:
   ```bash
   mariadb -u seu_usuario -p modamym_db < kanzas-bd.sql
   ```
4. Configure as mesmas credenciais no arquivo `.env` do backend.

## 🗺️ Principais Entidades
- **Produtos:** Armazena SKU, estoque e detalhes técnicos.
- **Famílias:** Classificação lógica dos produtos.
- **Anúncios:** Vínculo entre produtos locais e IDs do Mercado Livre.
- **Vendas/Financeiro:** Registro de transações para cálculo de lucro.
