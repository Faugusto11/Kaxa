import { ConflitoDuplicidadeModel, ProductModel } from "../models/produtos.js";
import { db } from "../utils/banco.js";
import { StatusCode } from "../utils/http-helper.js";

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
  }

  const query = `INSERT INTO produto (
            id_familia, id_categoria, nome_produto, quantidade_produto,
            custo_produto, sku_produto, gtin_produto, ncm_produto, cest_produto
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  let conn;
  try {
    conn = await db.getConnection();

    // Detecta, antes de qualquer escrita, produtos com o mesmo SKU ou GTIN já cadastrados. Quando o
    // item não trouxe uma resolução do usuário (acao_duplicidade), interrompe sem alterar nada e
    // devolve os conflitos para o front perguntar: somar ao produto existente ou cadastrar mesmo
    // assim. SKU vem primeiro porque é a identidade única do produto no banco (uk_produto_sku) — o
    // GTIN é opcional e não-único (variações diferentes podem ter o mesmo código de barras do
    // fabricante), então só é checado quando o SKU do item não bateu com nada.
    const conflitos: ConflitoDuplicidadeModel[] = [];
    for (let i = 0; i < produtos.length; i++) {
      const p = produtos[i];
      if (p.acao_duplicidade) continue;

      const porSku = (await conn.query(
        `SELECT id_produto, nome_produto, sku_produto, quantidade_produto
         FROM produto WHERE sku_produto = ? LIMIT 1`,
        [p.sku_produto],
      )) as any[];

      if (porSku.length > 0) {
        conflitos.push({
          index: i,
          tipo: "sku",
          valor: p.sku_produto,
          produto_existente: {
            id_produto: Number(porSku[0].id_produto),
            nome_produto: porSku[0].nome_produto,
            sku_produto: porSku[0].sku_produto,
            quantidade_produto: Number(porSku[0].quantidade_produto),
          },
        });
        continue;
      }

      if (!p.gtin_produto) continue;

      const existentes = (await conn.query(
        `SELECT id_produto, nome_produto, sku_produto, quantidade_produto
         FROM produto WHERE gtin_produto = ? LIMIT 1`,
        [p.gtin_produto],
      )) as any[];

      if (existentes.length > 0) {
        conflitos.push({
          index: i,
          tipo: "gtin",
          valor: p.gtin_produto,
          produto_existente: {
            id_produto: Number(existentes[0].id_produto),
            nome_produto: existentes[0].nome_produto,
            sku_produto: existentes[0].sku_produto,
            quantidade_produto: Number(existentes[0].quantidade_produto),
          },
        });
      }
    }

    if (conflitos.length > 0) {
      return { status: StatusCode.conflict, message: "", conflitos };
    }

    await conn.beginTransaction();

    for (const p of produtos) {
      const quantidade = Number(p.quantidade_produto ?? 0);
      const custo = Number(p.custo_produto ?? 0);

      let idProduto: number;

      if (p.acao_duplicidade === "somar" && p.id_produto_duplicado) {
        idProduto = p.id_produto_duplicado;
        await conn.query(
          "UPDATE produto SET quantidade_produto = quantidade_produto + ? WHERE id_produto = ?",
          [quantidade, idProduto],
        );
      } else {
        const values = [
          p.id_familia ?? null,
          p.id_categoria,
          p.nome_produto,
          quantidade,
          custo,
          p.sku_produto,
          p.gtin_produto ?? null,
          p.ncm_produto ?? null,
          p.cest_produto ?? null,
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
        const observacao =
          p.acao_duplicidade === "somar"
            ? `Entrada manual de ${quantidade} unidade(s) de "${p.nome_produto}" somada ao estoque existente (SKU/GTIN duplicado)`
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
    id_categoria: number;
    nome_produto: string;
    quantidade_produto: number;
    sku_produto: string;
};

export async function buscarProdutoParaAnuncio(idProduto: number): Promise<ProdutoParaAnuncio | null> {
    const linhas = (await db.query(
        `SELECT id_produto, id_categoria, nome_produto, quantidade_produto, sku_produto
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
export async function atualizarDadosParaAnuncio(
  idProduto: number,
  dados: { atributos?: { id_atributo: number; valor: string }[]; custo_produto?: number | null },
) {
  const existe = (await db.query(
    `SELECT id_produto FROM produto WHERE id_produto = ?`,
    [idProduto],
  )) as { id_produto: number }[];

  if (existe.length === 0) {
    throw { status: 404, message: "Produto não encontrado" };
  }

  if (dados.custo_produto !== undefined) {
    await db.query(`UPDATE produto SET custo_produto = ? WHERE id_produto = ?`, [
      dados.custo_produto,
      idProduto,
    ]);
  }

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
  try {
    const query = `UPDATE produto SET
    id_familia = ?,
    id_categoria = ?,
    nome_produto = ?,
    quantidade_produto = ?,
    custo_produto = ?,
    sku_produto = ?,
    gtin_produto = ?,
    ncm_produto = ?,
    cest_produto = ?
    WHERE id_produto = ?`;

    const values = [
      p.id_familia,
      p.id_categoria,
      p.nome_produto,
      p.quantidade_produto,
      p.custo_produto,
      p.sku_produto,
      p.gtin_produto,
      p.ncm_produto,
      p.cest_produto,
      p.id_produto,
    ];

    const resultado = (await db.query(query, values)) as {
      affectedRows: number | bigint;
    };

    if (Number(resultado.affectedRows) === 0) {
      message = "Erro ao encontrar produto";
      status = 404;
    } else {
      await db.query(
        `DELETE FROM produto_atributo_opcao WHERE id_produto = ?`,
        [p.id_produto],
      );
      if (p.atributos?.length) {
        for (const attr of p.atributos) {
          if (!attr.valor?.trim()) continue;
          await db.query(
            `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
             VALUES (?, ?, ?)`,
            [p.id_produto, attr.id_atributo, attr.valor.trim()],
          );
          await registrarOpcaoDigitada(db, attr.id_atributo, attr.valor);
        }
      }
      message = "Produto editado com sucesso";
      status = 200;
    }
    return { status, message };
  } catch (error) {
    console.log(error);
    return { status, message };
  }
}
