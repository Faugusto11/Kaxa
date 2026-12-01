import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { mostrarAvisosML } from "@/lib/avisosML";
import { ArrowClockwise, ArrowSquareOut, FloppyDisk, Megaphone, Plus, Receipt, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CLASSE_CAMPO_FICHA, CLASSE_ROTULO } from "@/components/ui/form-styles";
import AdicionarVariacao from "@/components/Ads/AdicionarVariacao";
import { useAnuncioContext } from "@/Context/AdsContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AnuncioDetalheModel, AnuncioItemDetalhe, ImagemAnuncioModel, LinhaGradeModel, SituacaoGradeModel, StatusAnuncio } from "@/model/anuncioModel";
import InformacoesGerais from "@/components/Ads/Edicao/InformacoesGerais";
import CartaoVariacao from "@/components/Ads/Edicao/CartaoVariacao";
import SecaoIndividual from "@/components/Ads/Edicao/SecaoIndividual";
import ModalDadosFiscais from "@/components/Ads/ModalDadosFiscais";
import CartaoDadosProduto, { CAMPOS_EMBALAGEM, type AtributoCategoriaCard, type CampoEmbalagem, type DadosFiscais, fiscalDoProduto, semUnidade } from "@/components/Products/CartaoDadosProduto";
import AcrescentarTamanhoTabela from "@/components/Ads/AcrescentarTamanhoTabela";
import { chaveAtributo, chaveCusto, chaveEmbalagem, chaveFiscal, chaveGtin, useAutoSalvarDadosProduto } from "@/hooks/useAutoSalvarDadosProduto";
import { agruparItens, badgesAtributos } from "@/components/Ads/Edicao/variacoes";
import { useVoltar } from "@/lib/useVoltar";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const MAX_IMAGEM_BYTES = 10 * 1024 * 1024; // 10MB (limite do ML)
const TIPOS_IMAGEM = ["image/jpeg", "image/png"];

// O ML pode responder 200 e ainda assim não aplicar parte do que foi enviado (ver
// extrairAvisosMercadoLivre no backend). Duração longa porque o usuário sai da tela em seguida.
const mostrarAvisos = (avisos: string[]) => mostrarAvisosML(avisos);

// Ficha do produto que originou a variação: é dela que sai o que vai ao Mercado Livre (marca,
// modelo, material, medidas da embalagem, GTIN). Vem de GET /api/produtos/:id.
type ProdutoDoAnuncio = {
  id_produto: number;
  nome_produto: string;
  sku_produto: string;
  id_categoria: number;
  nome_categoria: string | null;
  gtin_produto: string | null;
  altura_embalagem_produto: number | null;
  largura_embalagem_produto: number | null;
  comprimento_embalagem_produto: number | null;
  peso_embalagem_produto: number | null;
  ncm_produto: string | null;
  cest_produto: string | null;
  origem_produto: number | null;
  custo_produto: number | null;
};

type AtributoDoProduto = { id_atributo: number; nome_atributo: string; valor: string; nome_unidade: string | null };

const AdsEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const voltar = useVoltar("/anuncios");
  const { buscarDetalheAnuncio, editarAnuncio, enviarImagemAnuncio } = useAnuncioContext();
  const { setDirty } = useUnsavedChanges();
  const inputImagemRef = useRef<HTMLInputElement>(null);

  const [anuncio, setAnuncio] = useState<AnuncioDetalheModel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  // Campos editáveis
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [status, setStatus] = useState<StatusAnuncio>("ativo");
  const [itens, setItens] = useState<AnuncioItemDetalhe[]>([]);
  const [adicionando, setAdicionando] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<Record<string, number>>({});
  // Cartões recolhidos por chave de grupo. Sem entrada, o grupo começa recolhido.
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});

  // Imagem sendo enviada agora: qual item é o destino (galeria própria) e se está em andamento.
  const [idItemUpload, setIdItemUpload] = useState<number | null>(null);
  const [enviandoImagemItem, setEnviandoImagemItem] = useState<number | null>(null);

  // Ficha do produto de cada variação: é dela que sai o que o Mercado Livre recebe (marca, modelo,
  // material, medidas da embalagem, GTIN). Anúncio importado não tem produto — a ficha dele só
  // existe no ML, e aparece para leitura.
  const [produtos, setProdutos] = useState<ProdutoDoAnuncio[]>([]);
  const [atributosCategoria, setAtributosCategoria] = useState<AtributoCategoriaCard[]>([]);
  const [valoresAtributos, setValoresAtributos] = useState<Record<number, Record<number, string>>>({});
  const [gtins, setGtins] = useState<Record<number, string>>({});
  const [custos, setCustos] = useState<Record<number, string>>({});
  const [embalagens, setEmbalagens] = useState<Record<number, Record<CampoEmbalagem, string>>>({});
  const [fiscais, setFiscais] = useState<Record<number, DadosFiscais>>({});
  const [modalFiscal, setModalFiscal] = useState(false);

  // Cor e tamanho editados por item, e a linha da tabela de medidas escolhida. Ficam na tela até
  // o "Salvar": o produto e o anúncio mudam juntos, e o cadastro do produto só é gravado depois
  // que o Mercado Livre aceita.
  const [variacaoEditada, setVariacaoEditada] = useState<Record<number, Record<number, string>>>({});
  const [linhaEditada, setLinhaEditada] = useState<Record<number, string>>({});
  const [situacaoGrade, setSituacaoGrade] = useState<SituacaoGradeModel | null>(null);
  // Tabela de medidas escolhida para o anuncio. Nulo = a que o anuncio ja usa.
  const [tabelaEscolhida, setTabelaEscolhida] = useState<string | null>(null);
  const [acrescentarTamanho, setAcrescentarTamanho] = useState<{ idItem: number; idProduto: number } | null>(null);

  // Gravação automática da ficha no cadastro do produto — o mesmo caminho da tela de cadastro.
  const { status: statusSalvamento, agendar, descarregar } = useAutoSalvarDadosProduto();

  // Busca a ficha de cada produto do anúncio e os atributos da categoria (a definição dos campos
  // e a lista de valores que o ML aceita). Falha aqui não impede a edição: o cartão só não aparece.
  async function carregarFichasDosProdutos(itensAnuncio: AnuncioItemDetalhe[]) {
    const idsProdutos = [...new Set(itensAnuncio.map((i) => i.id_produto).filter((p): p is number => !!p))];
    if (idsProdutos.length === 0) {
      setProdutos([]);
      return;
    }

    try {
      const fichas = await Promise.all(
        idsProdutos.map(async (idProduto) => {
          const res = await fetch(`/api/produtos/${idProduto}`, { credentials: "include" });
          if (!res.ok) return null;
          const dados = await res.json();
          return { produto: dados.produto as ProdutoDoAnuncio, atributos: (dados.atributos ?? []) as AtributoDoProduto[] };
        }),
      );

      const validos = fichas.filter((f): f is { produto: ProdutoDoAnuncio; atributos: AtributoDoProduto[] } => !!f);
      setProdutos(validos.map((f) => f.produto));
      setValoresAtributos(
        Object.fromEntries(
          validos.map((f) => [
            f.produto.id_produto,
            Object.fromEntries(f.atributos.map((a) => [a.id_atributo, a.valor ?? ""])),
          ]),
        ),
      );
      setGtins(Object.fromEntries(validos.map((f) => [f.produto.id_produto, f.produto.gtin_produto ?? ""])));
      setCustos(Object.fromEntries(validos.map((f) => [f.produto.id_produto, f.produto.custo_produto == null ? "" : String(f.produto.custo_produto)])));
      setEmbalagens(
        Object.fromEntries(
          validos.map((f) => [
            f.produto.id_produto,
            Object.fromEntries(
              CAMPOS_EMBALAGEM.map(({ campo }) => [
                campo,
                f.produto[campo] == null ? "" : String(f.produto[campo]),
              ]),
            ) as Record<CampoEmbalagem, string>,
          ]),
        ),
      );
      setFiscais(Object.fromEntries(validos.map((f) => [f.produto.id_produto, fiscalDoProduto(f.produto)])));

      const idCategoria = validos[0]?.produto.id_categoria;
      if (idCategoria) {
        const res = await fetch(`/api/categorias/${idCategoria}`, { credentials: "include" });
        if (res.ok) {
          const dados = await res.json();
          setAtributosCategoria((dados.atributos ?? []) as AtributoCategoriaCard[]);
        }
      }

      // Tabela de medidas do anúncio: as linhas dela são os tamanhos possíveis na hora de trocar o
      // tamanho de uma variação.
      const res = await fetch(`/api/anuncios/grades?ids=${idsProdutos.join(",")}`, { credentials: "include" });
      if (res.ok) {
        setSituacaoGrade((await res.json()) as SituacaoGradeModel);
      }
    } catch {
      // Sem a ficha do produto a edição continua funcionando (preço, estoque, imagens, nome).
      setProdutos([]);
    }
  }

  async function carregar() {
    if (!id) return;
    try {
      setCarregando(true);
      const det = await buscarDetalheAnuncio(id);
      setAnuncio(det);
      setTitulo(det.titulo_anuncio);
      setDescricao(det.descricao_anuncio ?? "");
      setStatus(det.status_anuncio === "rascunho" ? "ativo" : det.status_anuncio);
      setItens(
        det.itens.map((i) => ({
          ...i,
          valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item),
          imagens: [...i.imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem),
        })),
      );
      await carregarFichasDosProdutos(det.itens);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar anúncio.");
      navigate("/anuncios", { replace: true });
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    return () => setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Depois de publicar variações novas, acrescenta só elas à tela: recarregar tudo descartaria o que
  // o usuário editou e ainda não salvou. O status do anúncio-pai vem junto porque pode ter passado de
  // pausado a ativo — manter o antigo e salvar depois pausaria a família inteira.
  async function incorporarNovasVariacoes() {
    if (!id) return;
    try {
      const det = await buscarDetalheAnuncio(id);
      setAnuncio(det);
      if (det.status_anuncio !== "rascunho") setStatus(det.status_anuncio);
      setItens((prev) => {
        const conhecidos = new Set(prev.map((i) => i.id_anuncio_item));
        const novos = det.itens
          .filter((i) => !conhecidos.has(i.id_anuncio_item))
          .map((i) => ({
            ...i,
            valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item),
            imagens: [...i.imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem),
          }));
        return [...prev, ...novos];
      });
      await carregarFichasDosProdutos(det.itens);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao recarregar as variações.");
    }
  }

  // Ficha do produto: a gravacao e a mesma da tela de cadastro (PATCH no produto, campo a campo).
  // O Mercado Livre recebe o que mudou quando o anuncio e salvo.
  function definirValorAtributo(attr: AtributoCategoriaCard, idProduto: number, valor: string) {
    const anterior = valoresAtributos[idProduto]?.[attr.id_atributo] ?? "";
    setValoresAtributos((prev) => ({ ...prev, [idProduto]: { ...(prev[idProduto] ?? {}), [attr.id_atributo]: valor } }));

    const limpo = semUnidade(valor.trim(), attr.nome_unidade);
    agendar(
      chaveAtributo(idProduto, attr.id_atributo),
      {
        idProduto,
        corpo: { atributos: [{ id_atributo: attr.id_atributo, valor: limpo }] },
        valor: limpo,
        reverter: (valorAnterior) =>
          setValoresAtributos((prev) => ({ ...prev, [idProduto]: { ...(prev[idProduto] ?? {}), [attr.id_atributo]: valorAnterior } })),
      },
      semUnidade(anterior.trim(), attr.nome_unidade),
    );
  }

  function definirCusto(idProduto: number, valor: string) {
    const anterior = custos[idProduto] ?? "";
    setCustos((prev) => ({ ...prev, [idProduto]: valor }));

    const texto = valor.replace(",", ".").trim();
    if (texto && !(Number(texto) >= 0)) return;

    agendar(
      chaveCusto(idProduto),
      {
        idProduto,
        corpo: { custo_produto: texto ? Number(texto) : null },
        valor,
        reverter: (valorAnterior) => setCustos((prev) => ({ ...prev, [idProduto]: valorAnterior })),
      },
      anterior.replace(",", ".").trim(),
    );
  }

  function definirMedida(idProduto: number, campo: CampoEmbalagem, valor: string) {
    const anterior = embalagens[idProduto]?.[campo] ?? "";
    setEmbalagens((prev) => ({ ...prev, [idProduto]: { ...(prev[idProduto] ?? {}), [campo]: valor } }));

    const texto = valor.replace(",", ".").trim();
    if (texto && !(Number(texto) > 0)) return;

    agendar(
      chaveEmbalagem(idProduto, campo),
      {
        idProduto,
        corpo: { embalagem: { [campo]: texto ? Number(texto) : null } },
        valor,
        reverter: (valorAnterior) => setEmbalagens((prev) => ({ ...prev, [idProduto]: { ...(prev[idProduto] ?? {}), [campo]: valorAnterior } })),
      },
      anterior,
    );
  }

  function definirFiscal(idProduto: number, campo: keyof DadosFiscais, valor: string | number | null) {
    const atual = fiscais[idProduto] ?? fiscalDoProduto(undefined);
    const anterior = atual[campo];
    setFiscais((prev) => ({ ...prev, [idProduto]: { ...(prev[idProduto] ?? fiscalDoProduto(undefined)), [campo]: valor } }));

    const coluna = campo === "ncm" ? "ncm_produto" : campo === "cest" ? "cest_produto" : "origem_produto";
    if (campo !== "origem") {
      const digitos = String(valor ?? "").replace(/\D/g, "");
      if (digitos && digitos.length !== (campo === "ncm" ? 8 : 7)) return;
    }

    agendar(
      chaveFiscal(idProduto, campo),
      {
        idProduto,
        corpo: { fiscal: { [coluna]: campo === "origem" ? valor : String(valor ?? "") || null } },
        valor: String(valor ?? ""),
        reverter: (valorAnterior) =>
          setFiscais((prev) => ({
            ...prev,
            [idProduto]: {
              ...(prev[idProduto] ?? fiscalDoProduto(undefined)),
              [campo]: campo === "origem" ? (valorAnterior === "" ? null : Number(valorAnterior)) : valorAnterior,
            },
          })),
      },
      String(anterior ?? ""),
    );
  }

  function definirGtin(idProduto: number, valor: string) {
    const anterior = gtins[idProduto] ?? "";
    const digitos = valor.replace(/\D/g, "");
    setGtins((prev) => ({ ...prev, [idProduto]: digitos }));

    agendar(
      chaveGtin(idProduto),
      {
        idProduto,
        corpo: { gtin_produto: digitos || null },
        valor: digitos,
        reverter: (valorAnterior) => setGtins((prev) => ({ ...prev, [idProduto]: valorAnterior })),
      },
      anterior.replace(/\D/g, ""),
    );
  }

  // Tabela de medidas do anuncio e a que esta em uso na edicao. As linhas mostradas na variacao sao
  // as da tabela em uso: trocar a tabela troca as linhas que cada variacao pode apontar.
  const tabelaDoAnuncio = itens.find((i) => i.codigo_grade_ml)?.codigo_grade_ml ?? null;
  const codigoTabelaEmUso = tabelaEscolhida ?? tabelaDoAnuncio;
  const gradeEmUso = situacaoGrade?.grades.find((g) => g.codigo_grade_ml === codigoTabelaEmUso) ?? null;
  const linhasGrade: LinhaGradeModel[] = gradeEmUso?.linhas ?? [];
  const trocandoTabela = !!tabelaEscolhida && tabelaEscolhida !== tabelaDoAnuncio;
  // Fora de moda o ML não pede tabela; a que o anúncio já tiver continua visível.
  const mostrarTabela = situacaoGrade?.exige_grade === true || !!tabelaDoAnuncio;

  // Atributos que a categoria deixa variar: cor, tamanho, desenho do tecido.
  const atributosVariacao = atributosCategoria.filter((a) => a.permite_variacao_categoria_atributo && a.codigo_atributo_ml);
  const idAtributoTamanho = atributosVariacao.find((a) => a.codigo_atributo_ml === "SIZE")?.id_atributo ?? null;

  function editarVariacao(idItem: number, idAtributo: number, valor: string) {
    setVariacaoEditada((prev) => ({ ...prev, [idItem]: { ...(prev[idItem] ?? {}), [idAtributo]: valor } }));
  }

  // Escolher a linha da tabela de medidas troca o tamanho junto: e a linha que diz qual e.
  function editarLinhaGrade(idItem: number, linha: string, tamanho: string) {
    setLinhaEditada((prev) => ({ ...prev, [idItem]: linha }));
    if (idAtributoTamanho !== null && tamanho) editarVariacao(idItem, idAtributoTamanho, tamanho);
  }

  function atualizarItem(idItem: number, campo: "valor_venda_anuncio_item" | "quantidade_anuncio_item", valor: number) {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, [campo]: valor } : i)));
  }

  function atualizarStatusItem(idItem: number, statusItem: "ativo" | "pausado") {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, status_anuncio_item: statusItem } : i)));
    setDirty(true);
  }

  function atualizarImagensItem(idItem: number, atualizador: (imgs: ImagemAnuncioModel[]) => ImagemAnuncioModel[]) {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, imagens: atualizador(i.imagens) } : i)));
    setDirty(true);
  }

  async function adicionarImagensItem(idItem: number, arquivos: FileList | null) {
    if (!arquivos || arquivos.length === 0) return;

    setEnviandoImagemItem(idItem);
    try {
      for (const arquivo of Array.from(arquivos)) {
        if (!TIPOS_IMAGEM.includes(arquivo.type)) {
          toast.error(`"${arquivo.name}": use JPG, JPEG ou PNG.`);
          continue;
        }
        if (arquivo.size > MAX_IMAGEM_BYTES) {
          toast.error(`"${arquivo.name}": máximo 10MB.`);
          continue;
        }
        const { url } = await enviarImagemAnuncio(arquivo);
        atualizarImagensItem(idItem, (imgs) => [
          ...imgs,
          { id_imagem: -Date.now(), url_imagem: url, ordem_exibicao_imagem: imgs.length },
        ]);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setEnviandoImagemItem(null);
      if (inputImagemRef.current) inputImagemRef.current.value = "";
    }
  }

  function definirCapaItem(idItem: number, indice: number) {
    atualizarImagensItem(idItem, (imgs) => {
      const copia = [...imgs];
      const [img] = copia.splice(indice, 1);
      copia.unshift(img);
      return copia.map((im, i) => ({ ...im, ordem_exibicao_imagem: i }));
    });
  }

  function moverImagemItem(idItem: number, indice: number, direcao: -1 | 1) {
    atualizarImagensItem(idItem, (imgs) => {
      const destino = indice + direcao;
      if (destino < 0 || destino >= imgs.length) return imgs;
      const copia = [...imgs];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia.map((im, i) => ({ ...im, ordem_exibicao_imagem: i }));
    });
  }

  function removerImagemItem(idItem: number, indice: number) {
    atualizarImagensItem(idItem, (imgs) => imgs.filter((_, i) => i !== indice).map((im, i) => ({ ...im, ordem_exibicao_imagem: i })));
  }

  async function salvar() {
    if (!anuncio || !id) return;

    if (!titulo.trim()) {
      toast.error("O título não pode ficar vazio.");
      return;
    }
    if (itens.some((i) => !Number.isFinite(i.valor_venda_anuncio_item) || !Number.isInteger(i.quantidade_anuncio_item))) {
      toast.error("Informe o preço e o estoque.");
      return;
    }
    if (itens.some((i) => i.status_anuncio_item === "ativo" && i.quantidade_anuncio_item === 0)) {
      toast.error("Informe uma quantidade em estoque antes de ativar uma variação.");
      return;
    }
    if (itens.some((i) => i.status_anuncio_item !== "encerrado" && i.imagens.length === 0)) {
      toast.error("Cada variação precisa de ao menos uma imagem.");
      return;
    }

    // Duas variações com a mesma combinação viram o mesmo anúncio: a tela recusa antes de mandar.
    const combinacoes = new Map<string, string[]>();
    for (const i of itens.filter((x) => x.status_anuncio_item !== "encerrado")) {
      const chave = atributosVariacao
        .map((attr) => {
          const editado = variacaoEditada[i.id_anuncio_item]?.[attr.id_atributo];
          const atual = valoresAtributos[i.id_produto ?? 0]?.[attr.id_atributo] ?? "";
          return `${attr.nome_atributo}: ${(editado ?? atual).trim().toLowerCase()}`;
        })
        .join(" / ");
      combinacoes.set(chave, [...(combinacoes.get(chave) ?? []), i.nome_anuncio_item ?? i.codigo_anuncio_item]);
    }
    if ([...combinacoes.values()].some((v) => v.length > 1)) {
      toast.error("Duas variações ficaram iguais. Mude a cor ou o tamanho.");
      return;
    }

    // Tabela nova: cada variacao precisa apontar para a linha correspondente da nova tabela.
    if (trocandoTabela && itens.some((i) => !linhaEditada[i.id_anuncio_item])) {
      toast.error("Escolha o tamanho de cada variação na nova tabela de medidas.");
      return;
    }

    // Tamanho novo sem a linha da tabela de medidas: o Mercado Livre recusa o anúncio.
    if (gradeEmUso && idAtributoTamanho !== null) {
      for (const i of itens) {
        const tamanho = variacaoEditada[i.id_anuncio_item]?.[idAtributoTamanho];
        const atual = valoresAtributos[i.id_produto ?? 0]?.[idAtributoTamanho] ?? "";
        if (tamanho && tamanho !== atual && !linhaEditada[i.id_anuncio_item]) {
          toast.error("Escolha um tamanho da tabela de medidas.");
          return;
        }
      }
    }

    setSalvando(true);
    const toastId = toast.loading("Salvando alterações...");
    try {
      // A ficha do produto e gravada campo a campo: o que o ML recebe e lido do cadastro do
      // produto, entao as gravacoes pendentes precisam ter chegado antes do PUT.
      await descarregar();
      const { avisos } = await editarAnuncio(id, {
        titulo_anuncio: titulo.trim(),
        descricao_anuncio: descricao,
        status_anuncio: status,
        codigo_grade_ml: tabelaEscolhida ?? undefined,
        itens: itens.map((i) => ({
          id_anuncio_item: i.id_anuncio_item,
          valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item),
          quantidade_anuncio_item: Number(i.quantidade_anuncio_item),
          status_anuncio_item: i.status_anuncio_item === "encerrado" ? undefined : i.status_anuncio_item,
          imagens: i.imagens.map((img, ordem) => ({ url_imagem: img.url_imagem, ordem_exibicao_imagem: ordem })),
          atributos_variacao: variacaoEditada[i.id_anuncio_item]
            ? Object.entries(variacaoEditada[i.id_anuncio_item]).map(([id, valor]) => ({ id_atributo: Number(id), valor }))
            : undefined,
          codigo_linha_grade_ml: linhaEditada[i.id_anuncio_item],
        })),
      });

      toast.success("Anúncio atualizado com sucesso.", { id: toastId });
      setDirty(false);
      mostrarAvisos(avisos);
      voltar({ semConfirmar: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.", { id: toastId });
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <div className={CLASSE_PAGINA}>
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground py-24">
          <ArrowClockwise className="h-6 w-6 animate-spin" />
          <span className="text-sm">Carregando anúncio...</span>
        </div>
      </div>
    );
  }

  if (!anuncio) return null;

  const ehFamilia = anuncio.codigo_anuncio.startsWith("FAM-");
  const grupos = agruparItens(itens);
  // Anúncio de um item só dispensa o cartão de variação. Um MLB legado com várias variações (sem FAM-)
  // continua com os cartões, senão as demais sumiriam da tela.
  const itemUnico = !ehFamilia && itens.length === 1 ? itens[0] : null;
  const estaColapsado = (chave: string) => colapsados[chave] ?? true;

  return (
    <div className={CLASSE_PAGINA} onChangeCapture={() => setDirty(true)}>
      <input
        ref={inputImagemRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        className="hidden"
        onChange={(e) => idItemUpload !== null && adicionarImagensItem(idItemUpload, e.target.files)}
      />

      <header className="mb-6 md:mb-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <BotaoVoltar rotaReserva="/anuncios" />
          <div className="min-w-0">
            <p className="text-lg font-semibold text-foreground truncate">{anuncio.titulo_anuncio}</p>
            <p className="text-sm text-muted-foreground mt-0.5 truncate">
              <span className="font-mono">{anuncio.codigo_anuncio}</span>
              <span className="mx-1.5">·</span>
              {itemUnico ? "Anúncio único" : `${itens.length} ${itens.length === 1 ? "variação" : "variações"}`}
            </p>
          </div>
        </div>
        {anuncio.permalink_anuncio && (
          <Button variant="outline" asChild className="gap-2 flex-shrink-0">
            <a href={anuncio.permalink_anuncio} target="_blank" rel="noopener noreferrer">
              <ArrowSquareOut size={15} />
              <span className="hidden sm:inline">Ver no ML</span>
            </a>
          </Button>
        )}
      </header>

      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-2.5">
          <div className="rounded-lg bg-primary/10 p-1.5">
            <Megaphone className="size-4 text-primary" />
          </div>
          <div>
            <div className="text-base font-bold text-foreground">Editar anúncio</div>
            <div className="text-sm text-muted-foreground mt-0.5">
              {itemUnico ? "Nome, status, descrição, preço, estoque e imagens." : "Nome e descrição valem para todas as variações."}
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-6">
          {anuncio.familias_separadas_ml && (
            <div className="flex items-center gap-2 rounded-xl px-3 py-2 bg-warning border border-warning-foreground/25 text-warning-foreground text-xs">
              <WarningCircle size={14} weight="fill" className="flex-shrink-0" />
              <span>Estas variações estão em páginas separadas no Mercado Livre.</span>
            </div>
          )}

          <InformacoesGerais
            ehFamilia={ehFamilia}
            itens={itens}
            titulo={titulo}
            onTitulo={setTitulo}
            descricao={descricao}
            onDescricao={setDescricao}
            status={status}
            onStatus={setStatus}
          />

          {/* O Mercado Livre nao deixa trocar tipo de anuncio, categoria nem tabela de medidas
              depois de publicado: ficam para leitura. */}
          <div className={`grid grid-cols-1 gap-4 ${mostrarTabela ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            <div>
              <p className="text-xs font-bold text-foreground/80 mb-1">Tipo de anúncio</p>
              <p className="text-sm text-muted-foreground">{anuncio.tipo_anuncio === "premium" ? "Premium" : "Clássico"}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-foreground/80 mb-1">Categoria</p>
              <p className="text-sm text-muted-foreground">{produtos[0]?.nome_categoria ?? "—"}</p>
            </div>
            {mostrarTabela && (
              <div className="space-y-1.5">
                <Label htmlFor="tabela-medidas" className={CLASSE_ROTULO}>
                  Tabela de medidas
                </Label>
                <select
                  id="tabela-medidas"
                  value={codigoTabelaEmUso ?? ""}
                  onChange={(e) => setTabelaEscolhida(e.target.value || null)}
                  className={CLASSE_CAMPO_FICHA}
                >
                  {tabelaDoAnuncio && !situacaoGrade?.grades.some((g) => g.codigo_grade_ml === tabelaDoAnuncio) && (
                    <option value={tabelaDoAnuncio}>Atual ({tabelaDoAnuncio})</option>
                  )}
                  {(situacaoGrade?.grades ?? []).map((g) => (
                    <option key={g.codigo_grade_ml} value={g.codigo_grade_ml}>
                      {g.nome_grade}
                    </option>
                  ))}
                </select>
                {trocandoTabela && (
                  <p className="text-xs text-warning-foreground mt-1">Escolha o tamanho de cada variação na nova tabela.</p>
                )}
              </div>
            )}
          </div>

          {/* Anuncio importado nao tem produto vinculado: a ficha que o ML tem e mostrada para
              leitura, e a dica diz o que fazer para poder editar. */}
          {itens.some((i) => !i.id_produto) && (
            <div className="rounded-xl border border-border bg-muted/40 p-4 flex flex-col gap-3">
              {itens.filter((i) => !i.id_produto).map((item) => (
                <div key={item.id_anuncio_item}>
                  <p className="text-xs font-bold text-foreground/80">
                    Ficha no Mercado Livre — {item.nome_anuncio_item ?? item.codigo_anuncio_item}
                  </p>
                  <p className="text-xs text-muted-foreground mb-2">Vincule a um produto para editar.</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {(item.atributos_ml ?? []).map((a) => (
                      <span key={a.id} className="text-xs text-muted-foreground">
                        {a.nome}: <span className="font-semibold text-foreground">{a.valor}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Ficha do produto: o que o Mercado Livre recebe no anuncio. Em familia, o que e fixo
              vale para todos os membros, entao o valor editado vai para todos os produtos. */}
          {produtos.length > 0 && (
            <CartaoDadosProduto
              modoEdicao
              produtos={produtos.map((p) => ({ id_produto: p.id_produto, nome_produto: p.nome_produto }))}
              atributosCategoria={atributosCategoria}
              valoresAtributos={valoresAtributos}
              gtins={gtins}
              skus={Object.fromEntries(produtos.map((p) => [p.id_produto, p.sku_produto ?? ""]))}
              custos={custos}
              embalagens={embalagens}
              fiscais={fiscais}
              statusSalvamento={statusSalvamento}
              onValorAtributo={definirValorAtributo}
              onGtin={definirGtin}
              onCusto={definirCusto}
              onMedida={definirMedida}
              onFiscal={definirFiscal}
            />
          )}

          {/* Dados fiscais: o modal mostra o que falta e manda ao Mercado Livre. */}
          <div>
            <Button variant="outline" onClick={() => setModalFiscal(true)} className="gap-2">
              <Receipt size={15} />
              Dados fiscais
            </Button>
          </div>

          <div className="border-t border-border" />

          {itemUnico ? (
            <SecaoIndividual
              item={itemUnico}
              onAtualizarItem={atualizarItem}
              enviandoImagem={enviandoImagemItem === itemUnico.id_anuncio_item}
              onAdicionarImagem={() => { setIdItemUpload(itemUnico.id_anuncio_item); inputImagemRef.current?.click(); }}
              onRemoverImagem={(i) => removerImagemItem(itemUnico.id_anuncio_item, i)}
              onMoverImagem={(i, d) => moverImagemItem(itemUnico.id_anuncio_item, i, d)}
              onDefinirCapa={(i) => definirCapaItem(itemUnico.id_anuncio_item, i)}
            />
          ) : (
            /* Cada variação é dona da própria galeria no Mercado Livre; o anúncio em si não tem
               imagens. As que só diferem por tamanho (mesma cor) ficam num cartão só, com abas. */
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-foreground">Variações</h2>
                {ehFamilia && !adicionando && (
                  <Button variant="outline" className="gap-1.5 flex-shrink-0" onClick={() => setAdicionando(true)}>
                    <Plus size={16} /> Adicionar variação
                  </Button>
                )}
              </div>

              {ehFamilia && adicionando && (
                <AdicionarVariacao
                  idAnuncio={id!}
                  precoSugerido={itens[0] ? Number(itens[0].valor_venda_anuncio_item) : 0}
                  fontesFotos={itens
                    .filter((i) => i.imagens.length > 0)
                    .map((i) => ({
                      rotulo: badgesAtributos(i.atributos_anuncio_item).map((b) => b.valor).join(" / ") || i.nome_anuncio_item || i.codigo_anuncio_item,
                      imagens: i.imagens.map((img) => img.url_imagem),
                    }))}
                  codigoGradeAnuncio={itens.find((i) => i.codigo_grade_ml)?.codigo_grade_ml ?? null}
                  onFechar={() => setAdicionando(false)}
                  onAdicionado={(avisos) => { setAdicionando(false); mostrarAvisos(avisos); incorporarNovasVariacoes(); }}
                />
              )}

              {itens.length === 0 ? (
                <div className="flex flex-col items-center gap-2 text-muted-foreground py-8">
                  <Megaphone className="h-5 w-5" />
                  <span className="text-sm">Nenhum item neste anúncio.</span>
                </div>
              ) : (
                grupos.map(([chave, grupoItens]) => {
                  const idAtivo = abaAtiva[chave] ?? grupoItens[0].id_anuncio_item;
                  const itemAtivo = grupoItens.find((i) => i.id_anuncio_item === idAtivo) ?? grupoItens[0];
                  return (
                  <CartaoVariacao
                    key={chave}
                    grupoItens={grupoItens}
                    idAtivo={idAtivo}
                    onTrocarAba={(idItem) => {
                      setAbaAtiva((prev) => ({ ...prev, [chave]: idItem }));
                      setColapsados((prev) => ({ ...prev, [chave]: false }));
                    }}
                    colapsado={estaColapsado(chave)}
                    onAlternar={() => setColapsados((prev) => ({ ...prev, [chave]: !estaColapsado(chave) }))}
                    ehFamilia={ehFamilia}
                    onAtualizarItem={atualizarItem}
                    onAtualizarStatus={atualizarStatusItem}
                    idItemEnviandoImagem={enviandoImagemItem}
                    onAdicionarImagem={(idItem) => { setIdItemUpload(idItem); inputImagemRef.current?.click(); }}
                    onRemoverImagem={removerImagemItem}
                    onMoverImagem={moverImagemItem}
                    onDefinirCapa={definirCapaItem}
                    atributosVariacao={atributosVariacao}
                    valoresVariacao={valoresAtributos[itemAtivo.id_produto ?? 0] ?? {}}
                    variacaoEditada={variacaoEditada[idAtivo] ?? {}}
                    linhaEditada={linhaEditada[idAtivo] ?? null}
                    linhasGrade={linhasGrade}
                    onVariacao={editarVariacao}
                    onLinhaGrade={editarLinhaGrade}
                    onAcrescentarTamanho={(idItem) => {
                      const item = itens.find((i) => i.id_anuncio_item === idItem);
                      if (item?.id_produto) setAcrescentarTamanho({ idItem, idProduto: item.id_produto });
                    }}
                    gtins={gtins}
                    skus={Object.fromEntries(produtos.map((p) => [p.id_produto, p.sku_produto ?? ""]))}
                    custos={custos}
                    embalagens={embalagens}
                    statusSalvamento={statusSalvamento}
                    onGtin={definirGtin}
                    onCusto={definirCusto}
                    onMedida={definirMedida}
                  />
                  );
                })
              )}
            </section>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border bg-muted flex flex-col sm:flex-row sm:items-center justify-end gap-3 *:w-full sm:*:w-auto">
          <Button onClick={salvar} disabled={salvando} className="gap-2 px-6">
            <FloppyDisk size={16} />
            {salvando ? "Salvando..." : "Salvar alterações"}
          </Button>
          <Button variant="outline" onClick={() => voltar({ semConfirmar: true })} disabled={salvando}>
            Cancelar
          </Button>
        </div>
      </div>

      {acrescentarTamanho && gradeEmUso && (
        <AcrescentarTamanhoTabela
          aberto
          codigoGrade={gradeEmUso.codigo_grade_ml}
          nomeGrade={gradeEmUso.nome_grade}
          idsProdutos={[acrescentarTamanho.idProduto]}
          tamanhoInicial=""
          onFechar={() => setAcrescentarTamanho(null)}
          onAcrescentado={(grade, tamanho) => {
            const item = acrescentarTamanho;
            setAcrescentarTamanho(null);
            setSituacaoGrade((prev) =>
              prev ? { ...prev, grades: prev.grades.map((g) => (g.codigo_grade_ml === grade.codigo_grade_ml ? grade : g)) } : prev,
            );
            const linha = grade.linhas.find((l) => (l.tamanho ?? "").trim().toLowerCase() === tamanho.trim().toLowerCase());
            if (linha) editarLinhaGrade(item.idItem, linha.codigo_linha_grade_ml, linha.tamanho ?? tamanho);
          }}
        />
      )}

      {modalFiscal && anuncio && (
        <ModalDadosFiscais
          idAnuncio={anuncio.id_anuncio}
          titulo={anuncio.titulo_anuncio}
          onFechar={() => setModalFiscal(false)}
          onSalvo={() => setModalFiscal(false)}
        />
      )}
    </div>
  );
};

export default AdsEdit;
