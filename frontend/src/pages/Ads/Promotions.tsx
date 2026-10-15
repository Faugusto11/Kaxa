import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Lightning, Plus, Tag, Trash, X } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import AderirOfertaRelampago from "@/components/Promotions/AderirOfertaRelampago";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import { useAnuncioContext } from "@/Context/AdsContext";
import type {
  CampanhaModel,
  CampanhasEPromocoesModel,
  ItemAnuncioPromocaoModel,
  ItemCampanhaModel,
  StatusPromocao,
} from "@/model/promocaoModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";
import { CLASSE_CAMPO, CLASSE_CAMPO_COMPACTO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import { cn } from "@/lib/utils";
import { useConfirmar } from "@/Context/ConfirmacaoContext";

type Confirmar = ReturnType<typeof useConfirmar>;

// Campanhas e promoções do Mercado Livre (#51): descontos próprios do vendedor e campanhas do ML
// para as quais os anúncios foram convidados. Tudo é aplicado direto no ML; a tela só reflete o que
// ele devolve. Preço abaixo do custo é permitido, mas pede confirmação (o backend responde 409 com
// MARGEM_NEGATIVA e a tela repete o pedido confirmado).

const TIPO_LABEL: Record<string, string> = {
  PRICE_DISCOUNT: "Desconto próprio",
  DEAL: "Campanha tradicional",
  MARKETPLACE_CAMPAIGN: "Campanha co-participada",
  SELLER_CAMPAIGN: "Campanha do vendedor",
  LIGHTNING: "Oferta relâmpago",
  DOD: "Oferta do dia",
  SMART: "Co-participação automática",
  PRICE_MATCHING: "Preço competitivo",
  PRE_NEGOTIATED: "Desconto pré-negociado",
  UNHEALTHY_STOCK: "Estoque parado",
  VOLUME: "Desconto por volume",
  SELLER_COUPON_CAMPAIGN: "Cupom do vendedor",
};

const STATUS_LABEL: Record<StatusPromocao, string> = {
  candidato: "Convidado",
  programado: "Programado",
  ativo: "Ativo",
};

const STATUS_CLASS: Record<StatusPromocao, string> = {
  candidato: "bg-muted text-muted-foreground",
  programado: "bg-warning text-warning-foreground",
  ativo: "bg-primary/15 text-primary dark:bg-primary/40 dark:text-primary-foreground",
};

const formatarPreco = (valor: number | null) =>
  valor === null ? "—" : valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarData = (valor: string | null) =>
  valor ? new Date(valor).toLocaleDateString("pt-BR") : "—";

const hojeISO = () => new Date().toISOString().slice(0, 10);
const somarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
};

// Margem bruta (preço − custo). Sem a tarifa do ML: é o aviso de prejuízo que a issue pede, e a
// margem com tarifa já aparece na listagem de anúncios.
const Margem = ({ preco, custo }: { preco: number | null; custo: number | null }) => {
  if (preco === null || custo === null) return <span className="text-muted-foreground">—</span>;
  const lucro = preco - custo;
  const percentual = preco > 0 ? (lucro / preco) * 100 : 0;
  return (
    <span className={lucro < 0 ? "text-destructive font-semibold" : "text-primary"}>
      {formatarPreco(lucro)} ({percentual.toFixed(0)}%)
    </span>
  );
};

// POST/DELETE com a confirmação de margem negativa embutida: se o backend recusar por prejuízo,
// pergunta e manda de novo com a confirmação.
async function enviar(
  confirmar: Confirmar,
  url: string,
  metodo: "POST" | "DELETE",
  corpo?: Record<string, unknown>,
): Promise<void> {
  const tentar = async (confirmado: boolean) => {
    const res = await fetch(url, {
      method: metodo,
      credentials: "include",
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify({ ...corpo, confirmar_margem_negativa: confirmado }) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  let { res, data } = await tentar(false);
  if (res.status === 409 && data.details?.codigo === "MARGEM_NEGATIVA") {
    const seguir = await confirmar({ titulo: "Vender com prejuízo?", mensagem: data.error, rotuloConfirmar: "Continuar" });
    if (!seguir) throw new Error("Cancelado.");
    ({ res, data } = await tentar(true));
  }
  if (!res.ok) throw new Error(data.details?.message || data.error || "Erro no Mercado Livre.");
}

// ---------------------------------------------------------------------------
// Novo desconto próprio

const NovoDesconto = ({
  idAnuncioInicial,
  onFechar,
  onCriado,
}: {
  idAnuncioInicial: number | null;
  onFechar: () => void;
  onCriado: () => void;
}) => {
  const confirmar = useConfirmar();
  const { allAnuncios } = useAnuncioContext();
  const ativos = allAnuncios.filter((a) => a.status_anuncio === "ativo");

  const [idAnuncio, setIdAnuncio] = useState<number | null>(idAnuncioInicial);
  const [itens, setItens] = useState<ItemAnuncioPromocaoModel[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [inicio, setInicio] = useState(hojeISO());
  const [fim, setFim] = useState(somarDias(hojeISO(), 7));
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!idAnuncio) return;
    let cancelado = false;
    (async () => {
      setCarregando(true);
      setItens(null);
      try {
        const res = await fetch(`/api/promocoes/anuncios/${idAnuncio}`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar o anúncio.");
        if (!cancelado) setItens(data as ItemAnuncioPromocaoModel[]);
      } catch (err) {
        if (!cancelado) toast.error(err instanceof Error ? err.message : "Erro ao carregar o anúncio.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => { cancelado = true; };
  }, [idAnuncio]);

  async function salvar() {
    const pedidos = (itens ?? [])
      .filter((i) => precos[i.codigo_item_ml]?.trim())
      .map((i) => ({ item: i, preco: Number(precos[i.codigo_item_ml].replace(",", ".")) }));

    if (pedidos.length === 0) {
      toast.error("Informe o preço promocional.");
      return;
    }

    setSalvando(true);
    let criados = 0;
    for (const { item, preco } of pedidos) {
      try {
        await enviar(confirmar, `/api/promocoes/itens/${item.codigo_item_ml}/desconto`, "POST", {
          preco_promocional: preco,
          inicio,
          fim,
        });
        criados++;
      } catch (err) {
        const mensagem = err instanceof Error ? err.message : "Erro ao criar o desconto.";
        if (mensagem !== "Cancelado.") toast.error(`${item.codigo_item_ml}: ${mensagem}`);
      }
    }
    setSalvando(false);

    if (criados > 0) {
      toast.success(criados === 1 ? "Desconto criado." : `${criados} descontos criados.`);
      onCriado();
    }
  }

  return (
    <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div className="text-sm font-bold text-foreground">Novo desconto</div>
        <button type="button" onClick={onFechar} className="p-1 rounded text-muted-foreground hover:bg-muted" title="Fechar">
          <X size={16} />
        </button>
      </div>

      <div className="p-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-3">
            <label className={cn(CLASSE_ROTULO, "block mb-1.5")}>Anúncio</label>
            <select
              value={idAnuncio ?? ""}
              onChange={(e) => { setIdAnuncio(e.target.value ? Number(e.target.value) : null); setPrecos({}); }}
              className={CLASSE_CAMPO}
            >
              <option value="">Escolha um anúncio ativo</option>
              {ativos.map((a) => (
                <option key={a.id_anuncio} value={a.id_anuncio}>{a.titulo_anuncio}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={cn(CLASSE_ROTULO, "block mb-1.5")}>Início</label>
            <input
              type="date"
              value={inicio}
              min={hojeISO()}
              onChange={(e) => setInicio(e.target.value)}
              className={CLASSE_CAMPO}
            />
          </div>
          <div>
            <label className={cn(CLASSE_ROTULO, "block mb-1.5")}>Fim</label>
            <input
              type="date"
              value={fim}
              min={inicio}
              onChange={(e) => setFim(e.target.value)}
              className={CLASSE_CAMPO}
            />
          </div>
          <p className="text-xs text-muted-foreground self-end pb-2">Até 14 dias. Desconto de 5% a 80%.</p>
        </div>

        {idAnuncio && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase text-muted-foreground border-b border-border">
                  <th className="text-left font-semibold px-2 py-2">Item</th>
                  <th className="text-right font-semibold px-2 py-2">Preço</th>
                  <th className="text-right font-semibold px-2 py-2">Custo</th>
                  <th className="text-right font-semibold px-2 py-2">Preço promocional</th>
                  <th className="text-right font-semibold px-2 py-2">Margem</th>
                </tr>
              </thead>
              <tbody>
                {carregando ? (
                  <TableLoadingRow colSpan={5} texto="Carregando..." />
                ) : (
                  (itens ?? []).map((item) => {
                    const descontoAtual = item.promocoes.find((p) => p.tipo === "PRICE_DISCOUNT");
                    const digitado = precos[item.codigo_item_ml] ?? "";
                    const preco = digitado.trim() ? Number(digitado.replace(",", ".")) : null;
                    return (
                      <tr key={item.codigo_item_ml} className="border-b border-border/50">
                        <td className="px-2 py-2">
                          <div className="font-medium text-foreground">{item.nome || item.codigo_item_ml}</div>
                          <div className="text-[11px] text-muted-foreground">{item.codigo_item_ml}</div>
                        </td>
                        <td className="px-2 py-2 text-right">{formatarPreco(item.preco)}</td>
                        <td className="px-2 py-2 text-right">{formatarPreco(item.custo)}</td>
                        <td className="px-2 py-2 text-right">
                          {descontoAtual ? (
                            <span className="text-xs text-muted-foreground">Já tem desconto</span>
                          ) : (
                            <input
                              type="text"
                              inputMode="decimal"
                              value={digitado}
                              onChange={(e) => setPrecos((p) => ({ ...p, [item.codigo_item_ml]: e.target.value }))}
                              placeholder="0,00"
                              className={cn(CLASSE_CAMPO_COMPACTO, "w-28 text-right")}
                            />
                          )}
                        </td>
                        <td className="px-2 py-2 text-right text-xs">
                          <Margem preco={preco} custo={item.custo} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button onClick={salvar} disabled={salvando || !itens || itens.length === 0} className="rounded-xl">
            {salvando ? "Criando..." : "Criar desconto"}
          </Button>
          <Button variant="outline" onClick={onFechar} className="rounded-xl">
            Cancelar
          </Button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Uma linha de item dentro de uma campanha

const LinhaItemCampanha = ({
  campanha,
  item,
  onAlterado,
}: {
  campanha: CampanhaModel;
  item: ItemCampanhaModel;
  onAlterado: () => void;
}) => {
  const confirmar = useConfirmar();
  // Oferta relâmpago pede preço e unidades reservadas: a adesão é feita no modal próprio.
  const relampago = campanha.tipo === "LIGHTNING";
  const [modalRelampago, setModalRelampago] = useState(false);
  // Campanha de oferta pronta: o preço vem do ML, não há o que digitar.
  const precoFixo = !relampago && !!item.codigo_oferta && item.preco_minimo === null && item.preco_maximo === null;
  const [preco, setPreco] = useState(item.preco_sugerido !== null ? item.preco_sugerido.toFixed(2).replace(".", ",") : "");
  const [enviando, setEnviando] = useState(false);

  const precoDigitado = preco.trim() ? Number(preco.replace(",", ".")) : null;
  const precoParaMargem = item.status === "candidato" ? (precoFixo ? item.preco_sugerido : precoDigitado) : item.preco_promocional;
  const url = `/api/promocoes/itens/${item.codigo_item_ml}/campanhas/${encodeURIComponent(campanha.codigo)}`;

  async function aderir() {
    setEnviando(true);
    try {
      await enviar(confirmar, url, "POST", {
        tipo: campanha.tipo,
        ...(precoFixo ? {} : { preco_promocional: precoDigitado }),
      });
      toast.success("Anúncio incluído na campanha.");
      onAlterado();
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : "Erro ao aderir.";
      if (mensagem !== "Cancelado.") toast.error(mensagem);
    } finally {
      setEnviando(false);
    }
  }

  async function sair() {
    const sairDaCampanha = await confirmar({
      titulo: "Sair da campanha",
      mensagem: "O anúncio volta ao preço normal.",
      rotuloConfirmar: "Sair",
      destrutivo: true,
    });
    if (!sairDaCampanha) return;
    setEnviando(true);
    try {
      await enviar(confirmar, `${url}?tipo=${encodeURIComponent(campanha.tipo)}`, "DELETE");
      toast.success("Anúncio retirado da campanha.");
      onAlterado();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao sair da campanha.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <tr className="border-b border-border/50">
      <td className="px-4 py-2">
        <div className="font-medium text-foreground truncate max-w-[260px]" title={item.titulo_anuncio ?? undefined}>
          {item.titulo_anuncio ?? "Anúncio fora do sistema"}
        </div>
        <div className="text-[11px] text-muted-foreground">{item.codigo_item_ml}</div>
      </td>
      <td className="px-4 py-2">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${STATUS_CLASS[item.status]}`}>
          {STATUS_LABEL[item.status]}
        </span>
      </td>
      <td className="px-4 py-2 text-right">{formatarPreco(item.preco_original)}</td>
      <td className="px-4 py-2 text-right">
        {item.status !== "candidato" ? (
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-semibold">{formatarPreco(item.preco_promocional)}</span>
            {relampago && item.estoque_reservado !== null && (
              <span className="text-[10px] text-muted-foreground">{item.estoque_reservado} un. reservadas</span>
            )}
          </div>
        ) : relampago ? (
          <span className="text-xs text-muted-foreground">
            {formatarPreco(item.preco_minimo)} a {formatarPreco(item.preco_maximo)}
          </span>
        ) : precoFixo ? (
          <span className="font-semibold">{formatarPreco(item.preco_sugerido)}</span>
        ) : (
          <div className="flex flex-col items-end gap-0.5">
            <input
              type="text"
              inputMode="decimal"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
              placeholder="0,00"
              className={cn(CLASSE_CAMPO_COMPACTO, "w-28 text-right")}
            />
            {(item.preco_minimo !== null || item.preco_maximo !== null) && (
              <span className="text-[10px] text-muted-foreground">
                {formatarPreco(item.preco_minimo)} a {formatarPreco(item.preco_maximo)}
              </span>
            )}
          </div>
        )}
      </td>
      <td className="px-4 py-2 text-right text-xs">
        <Margem preco={precoParaMargem} custo={item.custo} />
      </td>
      <td className="px-4 py-2 text-right">
        {!item.id_anuncio ? null : item.status === "candidato" && relampago ? (
          <>
            <Button size="sm" className="rounded-lg" onClick={() => setModalRelampago(true)}>
              <Lightning size={14} weight="fill" /> Aderir
            </Button>
            {modalRelampago && (
              <AderirOfertaRelampago
                campanha={campanha}
                item={item}
                aberto={modalRelampago}
                onFechar={() => setModalRelampago(false)}
                onAderido={() => { setModalRelampago(false); onAlterado(); }}
              />
            )}
          </>
        ) : item.status === "candidato" ? (
          <Button size="sm" className="rounded-lg" disabled={enviando || (!precoFixo && precoDigitado === null)} onClick={aderir}>
            Aderir
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="rounded-lg" disabled={enviando} onClick={sair}>
            Sair
          </Button>
        )}
      </td>
    </tr>
  );
};

// ---------------------------------------------------------------------------

const Promotions = () => {
  const confirmar = useConfirmar();
  const [params, setParams] = useSearchParams();
  const idAnuncioParam = params.get("anuncio") ? Number(params.get("anuncio")) : null;

  const [dados, setDados] = useState<CampanhasEPromocoesModel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [novoDesconto, setNovoDesconto] = useState(idAnuncioParam !== null);

  async function buscar(): Promise<CampanhasEPromocoesModel> {
    const res = await fetch("/api/promocoes", { credentials: "include" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Erro ao carregar as promoções.");
    return data as CampanhasEPromocoesModel;
  }

  async function carregar() {
    setCarregando(true);
    try {
      setDados(await buscar());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar as promoções.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const data = await buscar();
        if (!cancelado) setDados(data);
      } catch (err) {
        if (!cancelado) toast.error(err instanceof Error ? err.message : "Erro ao carregar as promoções.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => { cancelado = true; };
  }, []);

  function fecharNovoDesconto() {
    setNovoDesconto(false);
    if (idAnuncioParam !== null) setParams({}, { replace: true });
  }

  async function removerDesconto(codigoItem: string) {
    const remover = await confirmar({
      titulo: "Remover desconto",
      mensagem: "O anúncio volta ao preço normal no Mercado Livre.",
      rotuloConfirmar: "Remover",
      destrutivo: true,
    });
    if (!remover) return;
    const toastId = toast.loading("Removendo no Mercado Livre...");
    try {
      await enviar(confirmar, `/api/promocoes/itens/${codigoItem}/desconto`, "DELETE");
      toast.success("Desconto removido.", { id: toastId });
      carregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover o desconto.", { id: toastId });
    }
  }

  const campanhas = dados?.campanhas ?? [];
  const descontos = dados?.descontos ?? [];

  return (
    <div className={CLASSE_PAGINA}>
      <div className="mb-5 flex items-center gap-3">
        <BotaoVoltar rotaReserva="/anuncios" />
        <div className="flex-1">
          <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Tag size={20} /> Campanhas e Promoções
          </h1>
          <p className="text-xs text-muted-foreground">Descontos e campanhas dos seus anúncios no Mercado Livre.</p>
        </div>
        {!novoDesconto && (
          <Button className="rounded-xl" onClick={() => setNovoDesconto(true)}>
            <Plus size={16} /> Novo desconto
          </Button>
        )}
      </div>

      {novoDesconto && (
        <NovoDesconto
          idAnuncioInicial={idAnuncioParam}
          onFechar={fecharNovoDesconto}
          onCriado={() => { fecharNovoDesconto(); carregar(); }}
        />
      )}

      {/* Descontos próprios */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-5 py-4 border-b border-border">
          <div className="text-sm font-bold text-foreground">Descontos próprios</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-muted/50">
              <tr className="text-[11px] uppercase text-muted-foreground">
                <th className="text-left font-semibold px-4 py-2">Anúncio</th>
                <th className="text-left font-semibold px-4 py-2">Status</th>
                <th className="text-right font-semibold px-4 py-2">De</th>
                <th className="text-right font-semibold px-4 py-2">Por</th>
                <th className="text-right font-semibold px-4 py-2">Margem</th>
                <th className="text-left font-semibold px-4 py-2">Período</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                <TableLoadingRow colSpan={7} texto="Carregando..." />
              ) : descontos.length === 0 ? (
                <TableEmptyRow colSpan={7} icone={Tag} titulo="Nenhum desconto ativo." />
              ) : (
                descontos.map((d) => (
                  <tr key={d.codigo_item_ml} className="border-b border-border/50">
                    <td className="px-4 py-2">
                      <div className="font-medium text-foreground truncate max-w-[260px]" title={d.titulo_anuncio}>{d.titulo_anuncio}</div>
                      <div className="text-[11px] text-muted-foreground">{d.codigo_item_ml}</div>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${STATUS_CLASS[d.status]}`}>
                        {STATUS_LABEL[d.status]}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right text-muted-foreground line-through">{formatarPreco(d.preco_original)}</td>
                    <td className="px-4 py-2 text-right font-semibold">{formatarPreco(d.preco_promocional)}</td>
                    <td className="px-4 py-2 text-right text-xs"><Margem preco={d.preco_promocional} custo={d.custo} /></td>
                    <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">
                      {formatarData(d.inicio)} a {formatarData(d.fim)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removerDesconto(d.codigo_item_ml)}
                        className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg"
                        title="Remover desconto"
                      >
                        <Trash size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Campanhas do Mercado Livre */}
      <div className="mb-2 text-sm font-bold text-foreground">Campanhas do Mercado Livre</div>
      {carregando ? null : campanhas.length === 0 ? (
        <div className="bg-card rounded-2xl border-[1.5px] border-border p-6 text-sm text-muted-foreground">
          Nenhuma campanha disponível para a sua conta.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {campanhas.map((campanha) => (
            <div key={`${campanha.tipo}-${campanha.codigo}`} className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-foreground">{campanha.nome || campanha.codigo}</div>
                  <div className="text-xs text-muted-foreground">
                    {TIPO_LABEL[campanha.tipo] ?? campanha.tipo} · {formatarData(campanha.inicio)} a {formatarData(campanha.fim)}
                  </div>
                </div>
                {campanha.prazo_adesao && (
                  <div className="text-xs text-muted-foreground">Aderir até {formatarData(campanha.prazo_adesao)}</div>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[640px]">
                  <thead className="bg-muted/50">
                    <tr className="text-[11px] uppercase text-muted-foreground">
                      <th className="text-left font-semibold px-4 py-2">Anúncio</th>
                      <th className="text-left font-semibold px-4 py-2">Status</th>
                      <th className="text-right font-semibold px-4 py-2">Preço</th>
                      <th className="text-right font-semibold px-4 py-2">Promocional</th>
                      <th className="text-right font-semibold px-4 py-2">Margem</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {campanha.itens.length === 0 ? (
                      <TableEmptyRow colSpan={6} icone={Tag} titulo="Nenhum anúncio convidado." />
                    ) : (
                      campanha.itens.map((item) => (
                        <LinhaItemCampanha key={item.codigo_item_ml} campanha={campanha} item={item} onAlterado={carregar} />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Promotions;
