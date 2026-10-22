# Prompt para o Claude Code no terminal (com o MCP do Canva conectado)

Copie tudo o que está entre as linhas `---8<---` e cole numa sessão do `claude` rodando em
`/home/faugusto11/Documentos/Github/Projeto-MM-TCC`.

---8<---

Use o MCP do Canva para editar um slide de uma apresentação minha.

## Arquivos de referência (leia antes de começar)

- **Layout alvo do gráfico** (print de um Gantt em planilha, é o modelo a copiar):
  `documentação/cronograma/referencia-canva/referencia-gantt-layout.png`
  Leia essa imagem com a ferramenta Read — ela mostra exatamente a estrutura que eu quero.
- **Cronograma histórico do projeto** (contexto, não precisa reproduzir):
  `documentação/cronograma/*.png`

## Design no Canva

- URL: https://www.canva.com/design/DAHV9nVJmsA/d79LY5ssJGpmOmEx8AVvPQ/edit
- O slide a editar é o que usa um **modelo de gráfico de Gantt com o nome "Escola Monte Verde"**.
  Percorra as páginas do design até achar esse slide; confirme comigo antes de alterar se
  houver mais de um candidato.

## O que fazer no slide

1. **Cores**: refazer a paleta para ter bom contraste (texto legível sobre as barras e sobre o
   cabeçalho) e ficar coerente com o restante da apresentação. Não invente uma paleta nova —
   **leia as cores já usadas nos outros slides do mesmo design** e derive daí.
2. **Fontes**: usar exatamente as mesmas famílias tipográficas dos outros slides do design.
   Verifique num slide vizinho antes de aplicar.
3. **Layout do gráfico** (conforme a imagem de referência):
   - Faixa de dias no topo, **colunas bem estreitas**, agrupadas por mês (Set/26, Out/26).
   - À esquerda, a tabela de atividades com **apenas estas quatro colunas**:
     `Descrição do Marco` | `Progresso (%)` | `Início` | `Dias`
   - **Remover** a coluna `Nº` e a coluna `Prioridade`.
   - **Remover** qualquer marcação do dia atual (a coluna vermelha "Hoje (22/09)" e sua
     entrada na legenda).
   - Manter a legenda apenas com: **Concluído**, **Em andamento**, **Planejado**.
   - As barras continuam posicionadas por data de início + duração, com o rótulo de
     porcentagem dentro da barra.

## Dados a usar (já sem Nº e sem Prioridade)

Título do quadro: **ERP Modamym — Integração Mercado Livre (TCC Kanzas)**

| Descrição do Marco | Progresso (%) | Início | Dias |
|---|---|---|---|
| Gestão de anúncios e integração com o Mercado Livre | 90% | 8-Jun | 101 |
| Documentação — Fase 7: estratégias, testes, segurança, treinamento e manutenção | 90% | 17-Sep | 3 |
| Execução do roteiro de testes e correção dos defeitos encontrados | 40% | 17-Sep | 8 |
| Treinamento do cliente (três encontros) | 0% | 25-Sep | 3 |
| Documentação — elementos pós-textuais | 0% | 21-Sep | 5 |
| Nota fiscal (Faturador) e etiqueta de envio na venda | 0% | 28-Sep | 12 |
| Tokens de integração externa (vitrine e MCP/IA) | 0% | 1-Oct | 14 |
| Design — tela de visibilidade de anúncios na vitrine | 0% | 5-Oct | 7 |
| Integração de visibilidade de anúncios com a vitrine externa | 0% | 12-Oct | 10 |
| API de integração v1 e documentação OpenAPI (MCP/IA) | 0% | 12-Oct | 14 |
| Proteção do endpoint público de notificações do Mercado Livre | 0% | 19-Oct | 8 |
| Documentação — atualização com os itens extras | 0% | 22-Oct | 8 |
| Revisão final e entrega do TCC | 0% | 27-Oct | 6 |

Classificação das barras para a legenda: tudo com 90% ou 40% entra como **Em andamento**;
tudo com 0% entra como **Planejado**; nada está **Concluído** hoje, mas mantenha a cor de
Concluído definida na legenda.

## Se o MCP do Canva não permitir editar elementos internos do slide

A API do Canva costuma operar em nível de arquivo (criar, listar, exportar, autofill de
template) e pode não expor edição fina de formas e tabelas já existentes. **Não force nem
recrie o design inteiro.** Nesse caso:

1. Me diga explicitamente qual operação não está disponível.
2. Gere o gráfico no layout acima como uma **imagem PNG em alta resolução** (por exemplo via
   HTML + screenshot, ou matplotlib), já usando as fontes e cores lidas do design, e salve em
   `documentação/cronograma/referencia-canva/gantt-slide-final.png`.
3. Eu colo essa imagem por cima do slide no Canva.

Não altere nenhum outro slide do design.

---8<---
