import { ProdutoBuscaModel, ProductModel } from "../models/produtos.js";
import { db } from "../utils/banco.js";
import { StatusCode } from "../utils/http-helper.js";

// Soma uma reposição ao estoque e recalcula o custo pelo médio ponderado (#57, regra decidida):
// (qtd_atual × custo_atual + qtd_nova × custo_novo) / (qtd_atual + qtd_nova). Custo novo zerado é
// "não informado" e mantém o atual; custo atual zerado é "nunca informado" e cede ao novo — em
// nenhum dos dois casos faz sentido diluir a média com um zero que não é preço de verdade.
// O custo vem antes da quantidade no SET: o MariaDB avalia as atribuições da esquerda para a
// direita, e a média precisa da quantidade de antes da reposição.
export async function reporEstoqueProduto(
  conn: { query: (sql: string, valores: unknown[]) => Promise<unknown> },
  idProduto: number,
  quantidade: number,
  custoUnitario: number,
) {
  await conn.query(
    `UPDATE produto SET
       custo_produto = CASE
         WHEN ? <= 0 THEN custo_produto
         WHEN custo_produto = 0 OR quantidade_produto <= 0 THEN ?
         ELSE ROUND((quantidade_produto * custo_produto + ? * ?) / (quantidade_produto + ?), 2)
       END,
       quantidade_produto = quantidade_produto + ?
     WHERE id_produto = ?`,
    [custoUnitario, custoUnitario, quantidade, custoUnitario, quantidade, quantidade, idProduto],
  );
}

// Busca produtos por nome ou GTIN para o campo de SKU nas telas de cadastro (manual e NF-e): em vez
// de o usuário arriscar digitar um SKU novo para um produto que já existe, ele pesquisa por algo que
// já sabe (nome ou código de barras) e reaproveita o SKU do resultado encontrado.
export async function buscarProdutosPorTermo(termo: string): Promise<ProdutoBuscaModel[]> {
  const termoLimpo = termo.trim();
  if (!termoLimpo) return [];

  const curinga = `%${termoLimpo}%`;
  return (await db.query(
    `SELECT id_produto, nome_produto, sku_produto, gtin_produto, quantidade_produto
     FROM produto
     WHERE nome_produto LIKE ? OR gtin_produto LIKE ? OR sku_produto LIKE ?
     ORDER BY nome_produto ASC
     LIMIT 20`,
    [curinga, curinga, curinga],
  )) as ProdutoBuscaModel[];
}

// Código fiscal ou de barras: só dígitos, cortados no tamanho da coluna.
export const soDigitos = (valor: unknown, max: number): string | null =>
  String(valor ?? "").replace(/\D/g, "").slice(0, max) || null;

// Mensagem do primeiro número inválido do produto, ou null. Antes só o CHECK do banco barrava, e a
// tela recebia "Erro ao cadastrar produto" (DEF-26).
export function erroNumerosProduto(p: ProductModel): string | null {
  const quantidade = Number(p.quantidade_produto ?? 0);
  const custo = Number(p.custo_produto ?? 0);
  if (!Number.isInteger(quantidade) || quantidade < 0) {
    return `Quantidade de "${p.nome_produto}" deve ser um número inteiro, sem valor negativo.`;
  }
  if (!Number.isFinite(custo) || custo < 0) {
    return `Custo unitário de "${p.nome_produto}" deve ser um número, sem valor negativo.`;
  }
  const medidas = [p.altura_embalagem_produto, p.largura_embalagem_produto, p.comprimento_embalagem_produto, p.peso_embalagem_produto];
  if (medidas.some((m) => m != null && !(Number(m) > 0))) {
    return `Medidas da embalagem de "${p.nome_produto}" devem ser maiores que zero.`;
  }
  return null;
}

export async function serviceCadastrarProdutoManual(produtos: ProductModel[]) {
  let message = "";
  let status = StatusCode.badRequest;

  if (!Array.isArray(produtos) || produtos.length === 0) {
    return { status: StatusCode.badRequest, message: "Informe ao menos um produto" };
  }

  for (const p of produtos) {
    if (!p.id_categoria || !p.nome_produto || !p.sku_produto) {
      return {
        status: StatusCode.badRequest,
        message: "Produto manual exige id_categoria, nome_produto e sku_produto",
      };
    }
    const erro = erroNumerosProduto(p);
    if (erro) return { status: StatusCode.badRequest, message: erro };
  }

  // Lista fechada dos atributos do ML: recusa aqui, com mensagem clara, em vez de gravar um valor
  // que o Mercado Livre só rejeitaria lá na frente, na publicação do anúncio.
  for (const p of produtos) {
    try {
      await validarValoresDeLista(db, p.atributos ?? []);
    } catch (erro) {
      const e = erro as { status?: number; message?: string };
      return {
        status: e.status ?? StatusCode.badRequest,
        message: e.message ?? "Valor de atributo inválido",
      };
    }
  }

  const query = `INSERT INTO produto (
            id_familia, id_categoria, nome_produto, quantidade_produto,
            custo_produto, sku_produto, gtin_produto, ncm_produto, cest_produto, origem_produto,
            altura_embalagem_produto, largura_embalagem_produto,
            comprimento_embalagem_produto, peso_embalagem_produto
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  let conn;
  try {
    conn = await db.getConnection();

    await conn.beginTransaction();

    for (const p of produtos) {
      const quantidade = Number(p.quantidade_produto ?? 0);
      const custo = Number(p.custo_produto ?? 0);

      let idProduto: number;
      let somouEmExistente = false;

      // SKU é a identidade única do produto no banco (uk_produto_sku). Se já existe um produto com
      // este SKU, é o mesmo produto: soma a quantidade a ele em vez de tentar inserir de novo (o que
      // sempre falharia na constraint). O GTIN não entra nesta checagem — é opcional e não-único
      // (variações diferentes podem legitimamente compartilhar o código de barras do fabricante); a
      // tela de cadastro já ajuda o usuário a achar o SKU certo via busca por nome/EAN.
      const existente = (await conn.query(
        `SELECT id_produto FROM produto WHERE sku_produto = ? LIMIT 1`,
        [p.sku_produto],
      )) as any[];

      if (existente.length > 0) {
        idProduto = Number(existente[0].id_produto);
        somouEmExistente = true;
        await reporEstoqueProduto(conn, idProduto, quantidade, custo);
      } else {
        const values = [
          p.id_familia ?? null,
          p.id_categoria,
          p.nome_produto,
          quantidade,
          custo,
          p.sku_produto,
          soDigitos(p.gtin_produto, 14),
          soDigitos(p.ncm_produto, 8),
          soDigitos(p.cest_produto, 7),
          origemProduto(p.origem_produto),
          medidaEmbalagem(p.altura_embalagem_produto),
          medidaEmbalagem(p.largura_embalagem_produto),
          medidaEmbalagem(p.comprimento_embalagem_produto),
          medidaEmbalagem(p.peso_embalagem_produto),
        ];

        const resultado = (await conn.query(query, values)) as {
          affectedRows: number | bigint;
          insertId: number | bigint;
        };

        idProduto = Number(resultado.insertId);
      }

      if (idProduto && p.atributos?.length) {
        for (const attr of p.atributos) {
          if (!attr.valor?.trim()) continue;
          await conn.query(
            `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE valor_produto_atributo_opcao = VALUES(valor_produto_atributo_opcao)`,
            [idProduto, attr.id_atributo, attr.valor.trim()],
          );
          await registrarOpcaoDigitada(conn, attr.id_atributo, attr.valor);
        }
      }

      // Registra a entrada de estoque referente ao cadastro manual, para manter o histórico
      // de entradas do produto (origem MANUAL, sem chave de NF-e). Só lança item quando há
      // quantidade, pois a constraint chk_entrada_item_quantidade exige quantidade > 0.
      if (idProduto && quantidade > 0) {
        const observacao = somouEmExistente
          ? `Entrada manual de ${quantidade} unidade(s) de "${p.nome_produto}" somada ao estoque existente (SKU já cadastrado)`
          : `Entrada manual de ${quantidade} unidade(s) de "${p.nome_produto}" via cadastro manual`;

        const entradaResult = (await conn.query(
          `INSERT INTO entrada_estoque
                  (origem_entrada_estoque, chave_nfe_entrada_estoque, fornecedor_entrada_estoque, data_entrada_estoque, observacao_entrada_estoque)
               VALUES (?, ?, ?, ?, ?)`,
          ["MANUAL", null, "Cadastro manual", new Date(), observacao],
        )) as { insertId: number | bigint };

        const idEntrada = Number(entradaResult.insertId);

        await conn.query(
          `INSERT INTO entrada_estoque_item
                  (id_entrada_estoque, id_produto, quantidade_entrada_estoque_item, custo_unitario_entrada_item)
               VALUES (?, ?, ?, ?)`,
          [idEntrada, idProduto, quantidade, custo],
        );
      }
    }

    await conn.commit();

    status = StatusCode.created;
    message = "Produto criado com sucesso";
    return { status, message };
  } catch (error) {
    if (conn) await conn.rollback();
    console.log(error);
    return { status: StatusCode.serverError, message: "Erro ao cadastrar produto" };
  } finally {
    if (conn) conn.release();
  }
}

// Dados mínimos de um produto necessários para publicar um anúncio (ver services/anuncios.ts).
export type ProdutoParaAnuncio = {
    id_produto: number;
    // Família a que o produto pertence, quando pertence: é ela que descreve a modelagem, e por isso
    // é nela que fica a tabela de medidas preferida (ver grade_preferida_ml).
    id_familia: number | null;
    id_categoria: number;
    nome_produto: string;
    quantidade_produto: number;
    sku_produto: string;
    // Vai ao ML como atributo GTIN onde a categoria cobra (ver atributosGtinML em services/anuncios.ts).
    gtin_produto: string | null;
    altura_embalagem_produto: number | null;
    largura_embalagem_produto: number | null;
    comprimento_embalagem_produto: number | null;
    peso_embalagem_produto: number | null;
};

// Medida da embalagem vinda do corpo da requisição: campo em branco significa "não medido" (null),
// não zero — zero passaria pela checagem de preenchimento e o ML recusaria um pacote de 0 cm.
export function medidaEmbalagem(valor: number | null | undefined): number | null {
    if (valor === null || valor === undefined) return null;
    const numero = Number(valor);
    return Number.isFinite(numero) && numero > 0 ? numero : null;
}

export async function buscarProdutoParaAnuncio(idProduto: number): Promise<ProdutoParaAnuncio | null> {
    const linhas = (await db.query(
        `SELECT id_produto, id_familia, id_categoria, nome_produto, quantidade_produto, sku_produto,
                gtin_produto, altura_embalagem_produto, largura_embalagem_produto,
                comprimento_embalagem_produto, peso_embalagem_produto
         FROM produto WHERE id_produto = ?`,
        [idProduto],
    )) as ProdutoParaAnuncio[];
    return linhas[0] ?? null;
}

// Atributos preenchidos do produto, já com o código do atributo no ML (para montar o payload de
// criação/publicação) — mesma query usada em buscarProduto (controllers/produtos.ts).
export type AtributoProdutoML = {
    id_atributo: number;
    nome_atributo: string;
    codigo_atributo_ml: string | null;
    valor: string;
    nome_unidade: string | null;
};

export async function buscarAtributosProdutoML(idProduto: number): Promise<AtributoProdutoML[]> {
    return (await db.query(
        `SELECT a.id_atributo, a.nome_atributo, a.codigo_atributo_ml,
                pao.valor_produto_atributo_opcao AS valor,
                COALESCE(u_pao.nome_unidade, u_a.nome_unidade) AS nome_unidade
         FROM produto_atributo_opcao pao
         JOIN atributo a ON a.id_atributo = pao.id_atributo
         LEFT JOIN unidade u_pao ON u_pao.id_unidade = pao.id_unidade
         LEFT JOIN unidade u_a ON u_a.id_unidade = a.id_unidade
         WHERE pao.id_produto = ?
         ORDER BY a.nome_atributo ASC`,
        [idProduto],
    )) as AtributoProdutoML[];
}

// Atributos do ML do tipo "list" só aceitam um dos valores da própria categoria: o ML casa o
// value_name com um value_id e, quando não reconhece o texto, recusa a publicação inteira com
// "Attribute [GENDER] is not valid, item values [(null:Feminina)]" — um erro que só aparecia lá na
// frente, na hora de anunciar. Por isso a lista é fechada já no cadastro: atributo que tem código
// do ML e ao menos uma opção importada da categoria não aceita valor fora dela. Atributo local
// (sem codigo_atributo_ml) continua livre, e atributo do ML sem opção nenhuma é texto/número livre.
// value_type_ml vem da importação/vínculo da categoria. Só atributo do tipo "list" tem lista
// FECHADA no ML (GENDER, SIZE, COLOR...): valor fora é recusado na publicação. Os demais ("string",
// "number_unit" — BRAND, PERFUME_NAME, MODEL...) trazem opções apenas como SUGESTÃO, e o ML aceita
// valor fora delas (ex.: marca real "Natura" que não está na lista sugerida). Fechar a lista desses
// era o que barrava o cadastro/edição com valor legítimo. Atributo sem value_type_ml (pré-migração
// ou local) também não é fechado: a publicação ainda valida contra o ML (POST /items/validate).
export async function validarValoresDeLista(
  exec: Pick<typeof db, "query">,
  atributos: { id_atributo: number; valor: string }[],
) {
  const preenchidos = atributos.filter((a) => a.valor?.trim());
  if (preenchidos.length === 0) return;

  const ids = [...new Set(preenchidos.map((a) => a.id_atributo))];
  const linhas = (await exec.query(
    `SELECT a.id_atributo, a.nome_atributo, a.codigo_atributo_ml, a.value_type_ml, ao.valor_atributo_opcao
     FROM atributo a
     LEFT JOIN atributo_opcao ao ON ao.id_atributo = a.id_atributo
     WHERE a.id_atributo IN (${ids.map(() => "?").join(",")})`,
    ids,
  )) as {
    id_atributo: number;
    nome_atributo: string;
    codigo_atributo_ml: string | null;
    value_type_ml: string | null;
    valor_atributo_opcao: string | null;
  }[];

  const porAtributo = new Map<number, { nome: string; ml: boolean; tipo: string | null; opcoes: string[] }>();
  for (const l of linhas) {
    const id = Number(l.id_atributo);
    if (!porAtributo.has(id)) {
      porAtributo.set(id, { nome: l.nome_atributo, ml: !!l.codigo_atributo_ml, tipo: l.value_type_ml, opcoes: [] });
    }
    if (l.valor_atributo_opcao) porAtributo.get(id)!.opcoes.push(l.valor_atributo_opcao);
  }

  for (const attr of preenchidos) {
    const info = porAtributo.get(Number(attr.id_atributo));
    if (!info || !info.ml || info.tipo !== "list" || info.opcoes.length === 0) continue;

    const valor = attr.valor.trim();
    const aceito = info.opcoes.some((o) => o.trim().toLowerCase() === valor.toLowerCase());
    if (aceito) continue;

    // A lista pode ser longa (Cor tem dezenas de valores); mostrar dez já orienta sem virar um
    // parágrafo de erro.
    const amostra = info.opcoes.slice(0, 10).join(", ");
    const resto = info.opcoes.length > 10 ? `, ... (${info.opcoes.length} no total)` : "";
    throw {
      status: 400,
      message: `"${valor}" não é um valor aceito pelo Mercado Livre no atributo "${info.nome}". Escolha um da lista: ${amostra}${resto}. Se o valor certo não estiver lá, reimporte os atributos do Mercado Livre na categoria.`,
    };
  }
}

// Produto que muda de categoria perde os valores dos atributos que a categoria nova não tem (CT-20.2):
// buscarAtributosProdutoML não filtra por categoria, e o valor antigo seguiria no anúncio.
export async function limparAtributosForaDaCategoria(
  exec: Pick<typeof db, "query">,
  idProduto: number,
) {
  await exec.query(
    `DELETE pao FROM produto_atributo_opcao pao
     JOIN produto p ON p.id_produto = pao.id_produto
     WHERE p.id_produto = ?
       AND pao.id_atributo NOT IN (SELECT id_atributo FROM categoria_atributo WHERE id_categoria = p.id_categoria)`,
    [idProduto],
  );
}

// Um atributo com lista de opções descreve um conjunto de valores conhecidos — mas essa lista é um
// espelho local (importada do ML ou digitada na categoria) e envelhece. Quando alguém preenche um
// valor que não está nela, quem está incompleta é a lista: registra o valor como opção para que o
// próximo produto possa escolhê-lo em vez de redigitar, e para que a grafia não divirja.
// Só vale para atributos que JÁ têm ao menos uma opção. Num atributo de texto livre (Modelo,
// Descrição) cada produto tem um valor diferente, e promovê-los a opção encheria a lista de ruído.
export async function registrarOpcaoDigitada(
  exec: Pick<typeof db, "query">,
  idAtributo: number,
  valor: string,
) {
  const valorLimpo = valor.trim();
  if (!valorLimpo) return;

  // Atributo do ML tem lista fechada (ver validarValoresDeLista): a única fonte legítima de opções
  // é a importação da categoria. Promover o que foi digitado aqui era justamente o que deixava
  // valores inválidos ("Feminina" em GENDER) parecendo opção válida no cadastro seguinte.
  const doMl = (await exec.query(
    `SELECT codigo_atributo_ml FROM atributo WHERE id_atributo = ?`,
    [idAtributo],
  )) as { codigo_atributo_ml: string | null }[];
  if (doMl[0]?.codigo_atributo_ml) return;

  const existentes = (await exec.query(
    `SELECT valor_atributo_opcao FROM atributo_opcao WHERE id_atributo = ?`,
    [idAtributo],
  )) as { valor_atributo_opcao: string }[];

  // Nenhuma opção cadastrada: atributo de valor livre, não há lista para completar.
  if (existentes.length === 0) return;

  // Comparação sem caixa e sem espaço nas pontas para não criar "Azul" ao lado de "azul" — a
  // unique key do banco depende da collation e não garante isso sozinha.
  const jaExiste = existentes.some(
    (o) => o.valor_atributo_opcao.trim().toLowerCase() === valorLimpo.toLowerCase(),
  );
  if (jaExiste) return;

  await exec.query(
    `INSERT IGNORE INTO atributo_opcao (id_atributo, valor_atributo_opcao) VALUES (?, ?)`,
    [idAtributo, valorLimpo],
  );
}

// Atualização enxuta usada pela tela de criação de anúncio: ajusta só o que o anúncio precisa
// (valores dos atributos) e o custo unitário, que é dado interno da ferramenta. Não passa pelo
// serviceEditarProduto porque ele reescreve o produto inteiro — daqui só chegam esses campos, e o
// resto do cadastro (SKU, NCM, família...) não pode ser zerado por omissão.
// Origem da mercadoria: código da NF-e de 0 a 8, ou null. Qualquer outra coisa vira null em vez de
// estourar o CHECK do banco com uma mensagem que a tela não saberia explicar.
export const origemProduto = (valor: unknown): number | null => {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n <= 8 ? n : null;
};

export const CAMPOS_EMBALAGEM = [
  "altura_embalagem_produto",
  "largura_embalagem_produto",
  "comprimento_embalagem_produto",
  "peso_embalagem_produto",
] as const;

export type CampoEmbalagem = (typeof CAMPOS_EMBALAGEM)[number];

export async function atualizarDadosParaAnuncio(
  idProduto: number,
  dados: {
    atributos?: { id_atributo: number; valor: string }[];
    custo_produto?: number | null;
    embalagem?: Partial<Record<CampoEmbalagem, number | null>>;
    // Dados fiscais exigidos para anunciar (#61), preenchidos na própria tela de criação do anúncio.
    fiscal?: { ncm_produto?: string | null; cest_produto?: string | null; origem_produto?: number | null };
    // Código de barras: em categorias como Perfumes o ML não publica marca de catálogo sem ele.
    gtin_produto?: string | null;
    // Trocada na conferência da família, quando um produto está em outra categoria que os irmãos.
    id_categoria?: number;
  },
) {
  const existe = (await db.query(
    `SELECT id_produto, id_categoria FROM produto WHERE id_produto = ?`,
    [idProduto],
  )) as { id_produto: number; id_categoria: number }[];

  if (existe.length === 0) {
    throw { status: 404, message: "Produto não encontrado" };
  }

  if (dados.custo_produto !== undefined) {
    // Campo apagado na ficha do anúncio chega null, e a coluna não aceita: zero é "não informado".
    await db.query(`UPDATE produto SET custo_produto = ? WHERE id_produto = ?`, [
      dados.custo_produto ?? 0,
      idProduto,
    ]);
  }

  // Uma coluna por chamada, só as que vieram: a tela de anúncio grava campo a campo (autosave) e
  // enviar as quatro sempre apagaria as outras três a cada tecla.
  for (const campo of CAMPOS_EMBALAGEM) {
    const valor = dados.embalagem?.[campo];
    if (valor === undefined) continue;
    await db.query(`UPDATE produto SET ${campo} = ? WHERE id_produto = ?`, [medidaEmbalagem(valor), idProduto]);
  }

  // Campo a campo, pelo mesmo motivo da embalagem. NCM e CEST guardam só os dígitos (o que o
  // Faturador usa), cortados no tamanho da coluna.
  const fiscal = dados.fiscal ?? {};
  if (fiscal.ncm_produto !== undefined) {
    await db.query(`UPDATE produto SET ncm_produto = ? WHERE id_produto = ?`, [soDigitos(fiscal.ncm_produto, 8), idProduto]);
  }
  if (fiscal.cest_produto !== undefined) {
    await db.query(`UPDATE produto SET cest_produto = ? WHERE id_produto = ?`, [soDigitos(fiscal.cest_produto, 7), idProduto]);
  }
  if (fiscal.origem_produto !== undefined) {
    await db.query(`UPDATE produto SET origem_produto = ? WHERE id_produto = ?`, [origemProduto(fiscal.origem_produto), idProduto]);
  }
  if (dados.id_categoria !== undefined) {
    const categorias = (await db.query(`SELECT id_categoria FROM categoria WHERE id_categoria = ?`, [dados.id_categoria])) as unknown[];
    if (categorias.length === 0) throw { status: 400, message: "Categoria não encontrada" };
    await db.query(`UPDATE produto SET id_categoria = ? WHERE id_produto = ?`, [dados.id_categoria, idProduto]);
    if (Number(dados.id_categoria) !== Number(existe[0]?.id_categoria)) await limparAtributosForaDaCategoria(db, idProduto);
  }
  if (dados.gtin_produto !== undefined) {
    // Só dígitos, como o ML e a NF-e usam; o tamanho e o dígito verificador quem confere é a tela.
    await db.query(`UPDATE produto SET gtin_produto = ? WHERE id_produto = ?`, [soDigitos(dados.gtin_produto, 14), idProduto]);
  }

  await validarValoresDeLista(db, dados.atributos ?? []);

  // Upsert por atributo em vez de apagar tudo e reinserir: preserva id_unidade e id_atributo_opcao
  // das linhas que não vieram no payload. Valor vazio significa "limpar este atributo".
  for (const attr of dados.atributos ?? []) {
    const valor = attr.valor?.trim() ?? "";

    if (!valor) {
      await db.query(
        `DELETE FROM produto_atributo_opcao WHERE id_produto = ? AND id_atributo = ?`,
        [idProduto, attr.id_atributo],
      );
      continue;
    }

    await db.query(
      `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE valor_produto_atributo_opcao = VALUES(valor_produto_atributo_opcao)`,
      [idProduto, attr.id_atributo, valor],
    );
    await registrarOpcaoDigitada(db, attr.id_atributo, valor);
  }

  return buscarAtributosProdutoML(idProduto);
}

export async function serviceEditarProduto(p: ProductModel) {
  let message = "Erro";
  let status = 400;

  // Na edição os dois são obrigatórios: campo apagado na tela chega como null.
  if (p.quantidade_produto == null || p.custo_produto == null) {
    return { status, message: "Informe a quantidade e o custo unitário." };
  }
  const erroNumeros = erroNumerosProduto(p);
  if (erroNumeros) return { status, message: erroNumeros };
  if (p.quantidade_anterior !== undefined && !Number.isInteger(p.quantidade_anterior)) {
    return { status, message: "Quantidade anterior inválida." };
  }

  try {
    await validarValoresDeLista(db, p.atributos ?? []);
  } catch (erro) {
    const e = erro as { status?: number; message?: string };
    return { status: e.status ?? 400, message: e.message ?? "Valor de atributo inválido" };
  }

  try {
    const query = `UPDATE produto SET
    id_familia = ?,
    id_categoria = ?,
    nome_produto = ?,
    quantidade_produto = quantidade_produto + ?,
    custo_produto = ?,
    sku_produto = ?,
    gtin_produto = ?,
    ncm_produto = ?,
    cest_produto = ?,
    origem_produto = ?,
    altura_embalagem_produto = ?,
    largura_embalagem_produto = ?,
    comprimento_embalagem_produto = ?,
    peso_embalagem_produto = ?
    WHERE id_produto = ? AND quantidade_produto + ? >= 0`;

    const anterior = (await db.query(`SELECT id_categoria, quantidade_produto FROM produto WHERE id_produto = ?`, [
      p.id_produto,
    ])) as { id_categoria: number; quantidade_produto: number }[];

    // Grava a diferença: com o valor da tela, uma venda que entrasse durante a edição voltaria ao estoque.
    const diferenca = p.quantidade_produto - (p.quantidade_anterior ?? anterior[0]?.quantidade_produto ?? 0);

    const values = [
      p.id_familia,
      p.id_categoria,
      p.nome_produto,
      diferenca,
      p.custo_produto,
      p.sku_produto,
      soDigitos(p.gtin_produto, 14),
      soDigitos(p.ncm_produto, 8),
      soDigitos(p.cest_produto, 7),
      origemProduto(p.origem_produto),
      medidaEmbalagem(p.altura_embalagem_produto),
      medidaEmbalagem(p.largura_embalagem_produto),
      medidaEmbalagem(p.comprimento_embalagem_produto),
      medidaEmbalagem(p.peso_embalagem_produto),
      p.id_produto,
      diferenca,
    ];

    const resultado = (await db.query(query, values)) as {
      affectedRows: number | bigint;
    };

    if (Number(resultado.affectedRows) === 0 && anterior[0]) {
      message = "O estoque mudou durante a edição. Recarregue a página e ajuste de novo.";
      status = 409;
    } else if (Number(resultado.affectedRows) === 0) {
      message = "Erro ao encontrar produto";
      status = 404;
    } else {
      // Upsert por atributo em vez de apagar tudo e reinserir: a tela de edição só envia os
      // atributos obrigatórios da categoria, e o "DELETE ... WHERE id_produto" apagava os opcionais
      // (Fragrância e variações, que a tela não mostra) sem o usuário ver. Mesmo critério do fluxo
      // de anúncio (atualizarDadosParaAnuncio): valor vazio limpa o atributo; atributo que não
      // vier no payload é preservado.
      for (const attr of p.atributos ?? []) {
        const valor = attr.valor?.trim() ?? "";

        if (!valor) {
          await db.query(
            `DELETE FROM produto_atributo_opcao WHERE id_produto = ? AND id_atributo = ?`,
            [p.id_produto, attr.id_atributo],
          );
          continue;
        }

        await db.query(
          `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE valor_produto_atributo_opcao = VALUES(valor_produto_atributo_opcao)`,
          [p.id_produto, attr.id_atributo, valor],
        );
        await registrarOpcaoDigitada(db, attr.id_atributo, valor);
      }
      if (Number(anterior[0]?.id_categoria) !== Number(p.id_categoria)) {
        await limparAtributosForaDaCategoria(db, Number(p.id_produto));
      }
      message = "Produto editado com sucesso";
      status = 200;
    }
    return { status, message };
  } catch (error) {
    console.log(error);
    const e = error as { errno?: number; code?: string };
    if (e?.errno === 1062 || e?.code === "ER_DUP_ENTRY") {
      return { status: 409, message: "Já existe outro produto com este SKU." };
    }
    return { status: 500, message: "Não foi possível salvar o produto. Tente novamente." };
  }
}
