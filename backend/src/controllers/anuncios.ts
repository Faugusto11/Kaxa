import { Request, Response } from "express";
import {
    buscarAnuncioMercadoLivre,
    buscarAnunciosEmLoteMercadoLivre,
    buscarUsuarioMercadoLivre,
    enviarImagemMercadoLivre,
    gerarUrlAutorizacaoMercadoLivre,
    listarAnunciosMercadoLivre,
    obterRefreshTokenArmazenado,
    obterTokenAcessoMercadoLivre,
    renovarTokenMercadoLivre,
    trocarCodigoPorTokenMercadoLivre,
} from "../utils/mercadoLivre.js";
import { consultarDadosFiscaisAnuncio, enviarDadosFiscaisDoAnuncio, salvarDadosFiscaisAnuncio } from "../services/fiscal.js";
import { acrescentarLinhaGrade, buscarModeloLinhaGrade, adicionarVariacoesAnuncio, listarItensEmUso, listarProdutosDisponiveisParaVariacao, alterarStatusAnuncio, anuncioPossuiVenda, buscarAnuncioDetalhe, contarFamiliasUserProduct, isAnuncioFamilia, isCodigoMLB, buscarModeloGrade, buscarSituacaoGradeAnuncio, buscarVinculosDisponiveis, consultarFreteAnuncio, consultarTarifaAnuncio, consultarTarifasEmLote, criarAnuncioFamilia, criarAnuncioProduto, criarGradeDaConta, excluirGradeDaConta, listarGradesDaConta, editarAnuncio, excluirAnuncio, listarAnunciosLocais, sincronizarAnuncioIndividual, sincronizarAnunciosML, vincularAnuncio } from "../services/anuncios.js";
import { sincronizarVendasML } from "../services/vendas.js";
import { sincronizarPromocoesConta } from "../services/promocoes.js";
import { CAMPANHAS_ATIVAS } from "../models/promocoes.js";
import { CriacaoAnuncio, EdicaoAnuncio } from "../models/anuncios.js";
import type { ComboTarifa } from "../services/anuncios.js";
import type { ResultadoCriacaoAnuncio } from "../services/anuncios.js";
import { obterModoHomologacaoML } from "../services/configuracao.js";
import { ErroController } from "../models/utils.js";
import { consumirState, emitirState } from "../utils/oauthState.js";

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;

    console.error(error);

    return res.status(erro.status || 500).json({
        error: erro.message || "Erro interno",
        details: erro.details,
    });
};

// ======================= AUTH MERCADO LIVRE =======================

// O state nunca vem do cliente: é gerado aqui (rota já autenticada) e validado sozinho no
// callback, para o /callback público não poder ser chamado com o code de outra conta ML (ver
// utils/oauthState.ts).
export const gerarUrlAutorizacao = async (req: Request, res: Response) => {
    try {
        const urlAutorizacao = await gerarUrlAutorizacaoMercadoLivre(emitirState());

        return res.json({ urlAutorizacao });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const iniciarLoginMercadoLivre = async (req: Request, res: Response) => {
    try {
        const urlAutorizacao = await gerarUrlAutorizacaoMercadoLivre(emitirState());

        return res.redirect(urlAutorizacao);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Andamento da sincronização disparada ao conectar a conta, lido pela tela de Configurações.
// Fica em memória: um processo só e uma conta só; se o backend reiniciar, a sincronização também para.
type EtapaSincronizacao = { feito: number; total: number; concluida: boolean; erro: boolean };
const etapaNova = (): EtapaSincronizacao => ({ feito: 0, total: 0, concluida: false, erro: false });
let sincronizacaoInicial = { ativa: false, anuncios: etapaNova(), vendas: etapaNova() };

export const statusSincronizacaoInicial = (_req: Request, res: Response) => res.json(sincronizacaoInicial);

const iniciarSincronizacaoInicial = () => {
    const estado = { ativa: true, anuncios: etapaNova(), vendas: etapaNova() };
    sincronizacaoInicial = estado;
    const progresso = (etapa: EtapaSincronizacao) => (feito: number, total: number) => {
        etapa.feito = feito;
        etapa.total = total;
    };
    const terminar = (etapa: EtapaSincronizacao, erro: boolean) => {
        etapa.concluida = true;
        etapa.erro = erro;
        if (estado.anuncios.concluida && estado.vendas.concluida) estado.ativa = false;
    };

    // Promoções (#51) dependem dos anúncios já gravados localmente, então vêm depois deles.
    sincronizarAnunciosML(progresso(estado.anuncios))
        .then(() => terminar(estado.anuncios, false), (err) => {
            terminar(estado.anuncios, true);
            console.error("Falha na sincronização automática de anúncios após conectar o Mercado Livre:", err);
        })
        .then(() => (CAMPANHAS_ATIVAS ? sincronizarPromocoesConta() : undefined))
        .catch((err) => console.error("Falha na sincronização automática de promoções após conectar o Mercado Livre:", err));
    sincronizarVendasML(progresso(estado.vendas))
        .then(() => terminar(estado.vendas, false), (err) => {
            terminar(estado.vendas, true);
            console.error("Falha na sincronização automática de vendas após conectar o Mercado Livre:", err);
        });
};

export const autenticarMercadoLivre = async (req: Request, res: Response) => {
    // Recebe o code do callback OAuth e troca por tokens de acesso.
    const frontendUrl = process.env.FRONTEND_URL || "http://127.0.0.1:5173";

    try {
        const codigoAutorizacao = req.query.code?.toString() || req.body.codigoAutorizacao;

        // Rota pública (o ML não manda cookie de volta): sem o state emitido por gerarUrlAutorizacao/
        // iniciarLoginMercadoLivre, qualquer code de terceiro seria trocado e sobrescreveria a única
        // integração ML do sistema. Ver utils/oauthState.ts.
        if (!consumirState(req.query.state?.toString() ?? req.body?.state)) {
            if (req.method === "GET") {
                return res.redirect(`${frontendUrl}/configuracoes?ml=erro`);
            }
            return res.status(400).json({ error: "State invalido ou expirado" });
        }

        if (!codigoAutorizacao) {
            if (req.method === "GET") {
                return res.redirect(`${frontendUrl}/configuracoes?ml=erro`);
            }
            return res.status(400).json({ error: "Codigo de autorizacao nao informado" });
        }

        await trocarCodigoPorTokenMercadoLivre(codigoAutorizacao);

        // Sincronização inicial forçada, só neste fluxo de conexão manual (o usuário desconecta e
        // conecta a conta de novo) — nunca na renovação de token, que roda sozinha em segundo plano
        // sem o usuário perceber. Os botões manuais "Sincronizar ML" foram removidos das telas de
        // Anúncios e Vendas: a partir daqui a reconciliação normal é só via webhook (issue #43), e
        // esta é a única sincronização em massa que sobra, disparada uma vez por conexão. Roda sem
        // aguardar para não atrasar o redirect — falhas aqui não impedem a conexão, só ficam sem o
        // catálogo inicial até o próximo webhook ou nova conexão.
        iniciarSincronizacaoInicial();

        // Callback OAuth (GET): redireciona ao frontend com sinal de sucesso.
        if (req.method === "GET") {
            return res.redirect(`${frontendUrl}/configuracoes?ml=conectado`);
        }

        return res.json({ message: "Autenticacao realizada com sucesso. Tokens salvos no banco." });
    } catch (error) {
        if (req.method === "GET") {
            return res.redirect(`${frontendUrl}/configuracoes?ml=erro`);
        }
        return responderErro(res, error);
    }
};

// O refresh token nunca vem por query string: ele apareceria no log de acesso do proxy, no
// histórico do navegador e no Referer das requisições seguintes. Só corpo. E a resposta não devolve
// os tokens novos — quem precisa deles é o backend, que já os guardou cifrados; o front só precisa
// saber que deu certo e até quando vale.
export const renovarAutenticacaoMercadoLivre = async (req: Request, res: Response) => {
    try {
        const refreshToken: string | undefined = req.body?.refreshToken;

        const tokens = refreshToken
            ? await renovarTokenMercadoLivre(refreshToken)
            : await renovarTokenMercadoLivre(await obterRefreshTokenArmazenado());

        return res.json({
            message: "Token renovado com sucesso",
            expiraEm: tokens.expires_at,
            idUsuario: tokens.user_id,
        });
    } catch (error) {
        return responderErro(res, error);
    }
};

// ======================= ANÚNCIOS LOCAIS =======================

// Tarifa de venda do ML para um preço/tipo, consultada ao vivo pela tela de revisão.
export const consultarTarifa = async (req: Request, res: Response) => {
    try {
        const preco = Number(req.query.preco);
        const tipo = req.query.tipo?.toString();
        const categoria = req.query.categoria ? Number(req.query.categoria) : null;

        if (tipo !== "classico" && tipo !== "premium") {
            return res.status(400).json({ error: "tipo deve ser 'classico' ou 'premium'" });
        }

        return res.json(await consultarTarifaAnuncio(preco, tipo, categoria));
    } catch (error) {
        return responderErro(res, error);
    }
};

// Frete do vendedor para um preço/tipo/produto, usado no lucro estimado da criação.
export const consultarFrete = async (req: Request, res: Response) => {
    try {
        const tipo = req.query.tipo?.toString();
        if (tipo !== "classico" && tipo !== "premium") {
            return res.status(400).json({ error: "tipo deve ser 'classico' ou 'premium'" });
        }
        return res.json(await consultarFreteAnuncio(Number(req.query.preco), tipo, Number(req.query.produto)));
    } catch (error) {
        return responderErro(res, error);
    }
};

// Tarifas de uma página inteira da listagem de uma vez (ver consultarTarifasEmLote).
export const consultarTarifasLote = async (req: Request, res: Response) => {
    try {
        const combos = req.body?.combos;

        if (!Array.isArray(combos)) {
            return res.status(400).json({ error: "Envie combos: [{ preco, tipo_anuncio, id_categoria }]" });
        }

        const tarifas = await consultarTarifasEmLote(
            combos.map((combo: ComboTarifa) => ({
                preco: Number(combo.preco),
                tipo_anuncio: combo.tipo_anuncio,
                id_categoria: combo.id_categoria != null ? Number(combo.id_categoria) : null,
            })),
        );

        return res.json({ tarifas });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Retorna anúncios salvos no banco local com agregação de preço e estoque.
export const listarAnuncios = async (req: Request, res: Response) => {
    try {
        const anuncios = await listarAnunciosLocais();

        // Vai junto da listagem para a tela poder avisar que a criação não publica. Um modo que
        // muda o que o botão "Publicar" faz, sem aparecer em lugar nenhum, é armadilha para quem
        // esquecer que ligou.
        return res.json({ anuncios, total: anuncios.length, modo_homologacao: await obterModoHomologacaoML() });
    } catch (error) {
        return responderErro(res, error);
    }
};

// ======================= INTEGRAÇÃO ML =======================

// Busca anúncios diretamente da API do Mercado Livre (sem persistência).
export const listarAnunciosML = async (req: Request, res: Response) => {
    try {
        const accessToken = await obterTokenAcessoMercadoLivre();
        const idUsuario = req.query.idUsuario?.toString();

        const sellerId = (Array.isArray(idUsuario) ? idUsuario[0] : idUsuario) || (await buscarUsuarioMercadoLivre(accessToken)).id;
        const resultado = await listarAnunciosMercadoLivre(accessToken, sellerId);

        return res.json(resultado);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Sincroniza anúncios do Mercado Livre para o banco local.
export const sincronizarML = async (req: Request, res: Response) => {
    // Resposta em streaming NDJSON: uma linha JSON por evento. O front lê incrementalmente para
    // exibir a barra de progresso. Eventos: {tipo:"progresso",feito,total,percent} e, no fim,
    // {tipo:"fim",...resultado} ou {tipo:"erro",error}.
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no"); // evita buffering em proxies (ex.: nginx)

    const escrever = (evento: Record<string, unknown>) => res.write(JSON.stringify(evento) + "\n");

    try {
        const resultado = await sincronizarAnunciosML((feito, total) => {
            const percent = total > 0 ? Math.round((feito / total) * 100) : 100;
            escrever({ tipo: "progresso", feito, total, percent });
        });

        escrever({ tipo: "fim", message: "Sincronizacao concluida", ...resultado });
        return res.end();
    } catch (error) {
        const err = error as { status?: number; message?: string };
        escrever({ tipo: "erro", error: err?.message ?? "Erro ao sincronizar." });
        return res.end();
    }
};

export const listarVinculosDisponiveis = async (req: Request, res: Response) => {
    try {
        const vinculos = await buscarVinculosDisponiveis();
        return res.json(vinculos);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const vincular = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const { tipo, idFamilia, idProduto } = req.body as {
            tipo: "familia" | "produto" | "desvincular";
            idFamilia?: number;
            idProduto?: number;
        };

        if (!["familia", "produto", "desvincular"].includes(tipo)) {
            return res.status(400).json({ error: "tipo inválido" });
        }

        const idVinculo =
            tipo === "familia" ? (idFamilia ?? null) :
            tipo === "produto" ? (idProduto ?? null) :
            null;

        await vincularAnuncio(id, tipo, idVinculo);

        const acao = tipo === "desvincular" ? "desvinculado" : "vinculado";
        return res.json({ message: `Anúncio ${acao} com sucesso` });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Retorna o anúncio local com seus itens (variações) para preencher a tela de edição.
export const detalharAnuncio = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const anuncio = await buscarAnuncioDetalhe(id);

        // Info de venda + famílias User Product do grupo + a ficha que o ML tem de cada anúncio, em
        // um único multiget (mesma resposta para os três; por isso anuncioPossuiVenda aceita os
        // anúncios já buscados).
        const codigosMLB = isAnuncioFamilia(anuncio.codigo_anuncio)
            ? anuncio.itens.filter((i) => isCodigoMLB(i.codigo_anuncio_item)).map((i) => i.codigo_anuncio_item)
            : isCodigoMLB(anuncio.codigo_anuncio)
                ? [anuncio.codigo_anuncio]
                : [];

        if (codigosMLB.length > 0) {
            try {
                const anunciosML = await buscarAnunciosEmLoteMercadoLivre(await obterTokenAcessoMercadoLivre(), codigosMLB);
                const possuiVenda = await anuncioPossuiVenda(anuncio, anunciosML);
                // O ML não agrupa itens com atributos fixos diferentes (seção 6 da referência):
                // membros de um mesmo grupo local podem estar em famílias User Product diferentes,
                // cada uma com página própria de variação. Vale o aviso na tela.
                const familiasSeparadas = contarFamiliasUserProduct(anunciosML) > 1;
                // A ficha que o ML tem de cada anúncio. Para o anúncio importado — sem produto
                // vinculado — é a única ficha que a tela tem para mostrar.
                const atributosPorCodigo = new Map(
                    anunciosML.map((a) => [
                        a.id,
                        (a.attributes ?? []).map((at) => ({ id: at.id, nome: at.name ?? at.id, valor: at.value_name ?? "" })),
                    ]),
                );
                const itensComFicha = anuncio.itens.map((item) => ({
                    ...item,
                    // Variacao nativa (fila do MLB) nao tem codigo proprio no multiget: usa a ficha
                    // do anuncio.
                    atributos_ml:
                        atributosPorCodigo.get(item.codigo_anuncio_item) ??
                        atributosPorCodigo.get(anuncio.codigo_anuncio) ??
                        [],
                }));

                return res.json({ ...anuncio, itens: itensComFicha, possui_venda_anuncio: possuiVenda, familias_separadas_ml: familiasSeparadas });
            } catch (erro) {
                // Falha do ML não derruba a tela: devolve o detalhe local sem os complementos.
                console.error("Detalhar anúncio: multiget no Mercado Livre falhou:", (erro as { details?: unknown })?.details ?? erro);
                return res.json({ ...anuncio, possui_venda_anuncio: false, familias_separadas_ml: false });
            }
        }

        const possuiVenda = await anuncioPossuiVenda(anuncio);

        return res.json({ ...anuncio, possui_venda_anuncio: possuiVenda, familias_separadas_ml: false });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Cria um anúncio novo (produto individual ou família) e publica no Mercado Livre.
// Tabelas de medidas (guia de tamanhos) disponíveis para os produtos que vão virar anúncio.
// Responde exige_grade:false em categoria que não é de moda — a tela então nem mostra o campo.
// Aceita ?ids=1,2,3 (família) ou ?ids=1 (produto único).
export const listarGradesAnuncio = async (req: Request, res: Response) => {
    try {
        const ids = idsProdutosDaQuery(req);

        if (ids.length === 0) {
            return res.status(400).json({ error: "Informe ?ids= com o(s) id(s) do(s) produto(s)." });
        }

        return res.status(200).json(await buscarSituacaoGradeAnuncio(ids));
    } catch (error) {
        return responderErro(res, error);
    }
};

const idsProdutosDaQuery = (req: Request): number[] =>
    (req.query.ids || "")
        .toString()
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isInteger(v) && v > 0);

// Todas as tabelas de medidas que a conta tem no domínio destes produtos, e o modelo do formulário
// de criação (colunas do domínio, quais são obrigatórias, gêneros aceitos). Alimenta a tela
// /anuncios/tabelas-medidas, para onde o aviso de "a conta não tem tabela" manda o usuário.
export const listarTabelasMedidas = async (req: Request, res: Response) => {
    try {
        const ids = idsProdutosDaQuery(req);
        if (ids.length === 0) {
            return res.status(400).json({ error: "Informe ?ids= com o(s) id(s) do(s) produto(s)." });
        }

        const valorTemplate = (req.query.template || "").toString().trim() || undefined;
        const [existentes, modelo] = await Promise.all([
            listarGradesDaConta(ids),
            buscarModeloGrade(ids, valorTemplate),
        ]);

        return res.status(200).json({ ...existentes, modelo });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Cria a tabela na conta do Mercado Livre. Não tem volta: a API do ML não permite excluir tabela
// nem editar linha depois de criada (só acrescentar linha).
export const criarTabelaMedidas = async (req: Request, res: Response) => {
    try {
        const dados = req.body as { ids_produtos?: number[]; nome_grade?: string; valor_template?: string; linhas?: { tamanho: string; medidas: Record<string, string> }[] };

        if (!Array.isArray(dados.ids_produtos) || dados.ids_produtos.length === 0) {
            return res.status(400).json({ error: "Informe ids_produtos." });
        }

        const grade = await criarGradeDaConta({
            ids_produtos: dados.ids_produtos,
            nome_grade: dados.nome_grade ?? "",
            valor_template: dados.valor_template ?? "",
            linhas: dados.linhas ?? [],
        });

        return res.status(201).json({ message: "Tabela de medidas criada no Mercado Livre", grade });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Exclui a tabela na conta. O ML remove de forma assíncrona e só se ela não estiver em uso por um
// anúncio — o aviso dele vai inteiro para a tela, porque é ele que explica o "sumiu?" de depois.
export const excluirTabelaMedidas = async (req: Request, res: Response) => {
    try {
        const aviso = await excluirGradeDaConta(String(req.params.id ?? ""));
        return res.status(200).json({
            message: "Tabela enviada para exclusão no Mercado Livre",
            aviso_mercado_livre: aviso,
        });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Validação sob demanda, sem publicar nada: a tela de configuração chama isto antes de liberar a
// etapa de revisão, para o "Attribute [X] is missing" do Mercado Livre aparecer com o formulário
// ainda aberto, e não depois — quando o único caminho é voltar e refazer.
export const validar = async (req: Request, res: Response) => {
    try {
        const dados = req.body as CriacaoAnuncio;

        if (!dados.titulo_anuncio?.trim() || dados.titulo_anuncio.length > 60) {
            return res.status(400).json({ error: "Informe um título com até 60 caracteres." });
        }
        if (!dados.imagens || dados.imagens.length === 0) {
            return res.status(400).json({ error: "O anúncio precisa de ao menos uma imagem." });
        }

        const resultado = dados.tipo_origem_anuncio === "produto"
            ? await criarAnuncioProduto(dados, { somenteValidar: true })
            : dados.tipo_origem_anuncio === "familia"
                ? await criarAnuncioFamilia(dados, { somenteValidar: true })
                : null;

        if (!resultado) return res.status(400).json({ error: "tipo_origem_anuncio inválido" });
        if (!("validacao" in resultado)) {
            // Não deve acontecer: com somenteValidar a criação sai antes de publicar. Se saiu por
            // outro caminho, algo foi publicado sem que a tela tenha pedido — melhor gritar.
            return res.status(500).json({ error: "A validação seguiu para a publicação. Nada foi confirmado." });
        }

        return res.json({ validado: true, avisos: resultado.avisos });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const criar = async (req: Request, res: Response) => {
    try {
        const dados = req.body as CriacaoAnuncio;

        if (!dados.titulo_anuncio?.trim() || dados.titulo_anuncio.length > 60) {
            return res.status(400).json({ error: "Informe um título com até 60 caracteres." });
        }
        if (!dados.imagens || dados.imagens.length === 0) {
            return res.status(400).json({ error: "O anúncio precisa de ao menos uma imagem." });
        }

        if (dados.tipo_origem_anuncio === "produto") {
            return responderCriacao(res, await criarAnuncioProduto(dados));
        }

        if (dados.tipo_origem_anuncio === "familia") {
            return responderCriacao(res, await criarAnuncioFamilia(dados));
        }

        return res.status(400).json({ error: "tipo_origem_anuncio inválido" });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Em modo homologação nada foi criado, então não há anúncio para devolver nem "201 Created" a
// responder: 200 com homologacao:true, para o frontend dizer que passou na validação em vez de
// mandar o usuário para a tela de anúncio publicado.
const responderCriacao = async (res: Response, resultado: ResultadoCriacaoAnuncio) => {
    if ("homologacao" in resultado) {
        return res.status(200).json({ homologacao: true, message: resultado.mensagem });
    }

    // Publicado: manda os dados fiscais dos produtos e liga cada SKU ao item (#61). Falha aqui vira
    // aviso — o anúncio já está no ar e não é desfeito por isso.
    const avisosFiscais = "id_anuncio" in resultado ? await enviarDadosFiscaisDoAnuncio(resultado.id_anuncio) : [];

    // Avisos do POST /items/validate: o anúncio foi publicado, mas o ML mudou algo por conta
    // própria e a tela precisa dizer o quê.
    return res.status(201).json({ message: "Anúncio criado com sucesso", anuncio: resultado, avisos: [...(resultado.avisos ?? []), ...avisosFiscais] });
};

// Edita o anúncio: envia ao Mercado Livre (se importado) e persiste localmente.
export const editar = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const dados = req.body as EdicaoAnuncio;
        if (dados.titulo_anuncio !== undefined && dados.titulo_anuncio.length > 60) {
            return res.status(400).json({ error: "O título do anúncio deve ter no máximo 60 caracteres." });
        }

        const { anuncio, avisos } = await editarAnuncio(id, dados);
        // Só cria no ML o dado fiscal que falta e liga o SKU; não sobrescreve o que já está lá.
        avisos.push(...await enviarDadosFiscaisDoAnuncio(id));

        return res.json({ message: "Anúncio atualizado com sucesso", anuncio, avisos });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Recebe o binário da imagem (express.raw) e encaminha ao Mercado Livre, retornando a URL gerada.
export const enviarImagem = async (req: Request, res: Response) => {
    try {
        const tipoMime = (req.headers["content-type"] || "").toString();
        if (!/^image\/(jpe?g|png)$/i.test(tipoMime)) {
            return res.status(400).json({ error: "Formato inválido. Use JPG, JPEG ou PNG." });
        }

        const buffer = req.body as Buffer;
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
            return res.status(400).json({ error: "Imagem vazia" });
        }

        // O front manda o nome com encodeURIComponent (header HTTP não carrega acento nem espaço
        // cru); sem decodificar, o ML recebia "foto%20de%20produto.jpg" (#56).
        const nomeCodificado = (req.headers["x-nome-arquivo"] || "imagem.jpg").toString();
        let nomeArquivo = nomeCodificado;
        try {
            nomeArquivo = decodeURIComponent(nomeCodificado);
        } catch {
            // Sequência % inválida: segue com o valor cru em vez de recusar a imagem.
        }
        const accessToken = await obterTokenAcessoMercadoLivre();
        const imagem = await enviarImagemMercadoLivre(accessToken, buffer, nomeArquivo, tipoMime);

        if (!imagem.url) {
            return res.status(502).json({ error: "Mercado Livre não retornou URL da imagem" });
        }

        return res.json(imagem);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Altera apenas o status do anúncio (pausar / ativar / encerrar).
export const alterarStatus = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const { status } = req.body as { status: "ativo" | "pausado" | "encerrado" };
        if (!["ativo", "pausado", "encerrado"].includes(status)) {
            return res.status(400).json({ error: "status inválido" });
        }

        const avisos = await alterarStatusAnuncio(id, status);
        return res.json({ message: "Status atualizado com sucesso", status, avisos });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Sincroniza um único anúncio local com o Mercado Livre (não varre a conta inteira).
export const sincronizarUm = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const anuncio = await sincronizarAnuncioIndividual(id);

        return res.json({ message: "Anúncio sincronizado com sucesso", anuncio });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Exclui o anúncio (só encerrado ou rascunho — ver excluirAnuncio no service). Com venda
// registrada ele sai do ML e é arquivado no banco: some da listagem e o que dele resta aparece
// só no financeiro, amarrado às vendas; a resposta avisa o resultado.
export const excluir = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const { arquivadoLocal, vendas } = await excluirAnuncio(id);

        return res.json({
            message: arquivadoLocal
                ? `Anúncio removido do Mercado Livre e arquivado no sistema: ${vendas} venda(s) registrada(s) seguem vinculadas a ele no financeiro.`
                : "Anúncio excluído com sucesso",
            arquivadoLocal,
            vendas,
        });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Retorna detalhes de um anúncio específico buscando diretamente no ML.
export const buscarAnuncio = async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterTokenAcessoMercadoLivre();
        const anuncio = await buscarAnuncioMercadoLivre(accessToken, id);

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Formulário fiscal da tela de anúncios (#61): o que o sistema e o ML têm de cada produto do anúncio.
export const consultarDadosFiscais = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ error: "id inválido" });
        return res.json(await consultarDadosFiscaisAnuncio(id));
    } catch (error) {
        return responderErro(res, error);
    }
};

export const salvarDadosFiscais = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ error: "id inválido" });
        const avisos = await salvarDadosFiscaisAnuncio(id, req.body?.produtos);
        return res.json({ message: "Dados fiscais salvos", avisos, ...(await consultarDadosFiscaisAnuncio(id)) });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Produtos da família que ainda podem virar variação deste anúncio.
export const listarVariacoesDisponiveis = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ error: "id inválido" });
        return res.json(await listarProdutosDisponiveisParaVariacao(id));
    } catch (error) {
        return responderErro(res, error);
    }
};

// Publica novas variações num anúncio de família existente.
export const adicionarVariacoes = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({ error: "id inválido" });

        const anuncio = await adicionarVariacoesAnuncio(id, req.body);
        const avisosFiscais = await enviarDadosFiscaisDoAnuncio(id);
        return res.status(201).json({ message: "Variações adicionadas com sucesso", anuncio, avisos: [...anuncio.avisos, ...avisosFiscais] });
    } catch (error) {
        const erro = error as ErroController;
        if (erro?.status === 200) return res.status(200).json({ homologacao: true, message: erro.message });
        return responderErro(res, error);
    }
};

// Produtos e famílias que já estão em anúncio ativo/pausado (tela de criação).
export const listarEmUso = async (_req: Request, res: Response) => {
    try {
        return res.json(await listarItensEmUso());
    } catch (error) {
        return responderErro(res, error);
    }
};

// Colunas para acrescentar um tamanho a uma tabela existente (no gênero da própria tabela).
export const modeloLinhaTabelaMedidas = async (req: Request, res: Response) => {
    try {
        const ids = idsProdutosDaQuery(req);
        if (ids.length === 0) return res.status(400).json({ error: "Informe ?ids= com o(s) id(s) do(s) produto(s)." });
        return res.json(await buscarModeloLinhaGrade(String(req.params.id), ids));
    } catch (error) {
        return responderErro(res, error);
    }
};

// Acrescenta um tamanho à tabela na conta do ML.
export const acrescentarLinhaTabelaMedidas = async (req: Request, res: Response) => {
    try {
        const dados = req.body as { ids_produtos?: number[]; tamanho?: string; medidas?: Record<string, string> };
        if (!Array.isArray(dados.ids_produtos) || dados.ids_produtos.length === 0) {
            return res.status(400).json({ error: "Informe ids_produtos." });
        }
        if (!dados.tamanho?.trim()) return res.status(400).json({ error: "Informe o tamanho." });
        const grade = await acrescentarLinhaGrade(String(req.params.id), {
            ids_produtos: dados.ids_produtos,
            tamanho: dados.tamanho,
            medidas: dados.medidas ?? {},
        });
        return res.status(201).json(grade);
    } catch (error) {
        return responderErro(res, error);
    }
};
