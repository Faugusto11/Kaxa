import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { OpcaoCombobox } from "@/components/OpcaoCombobox";
import SelectOrigem from "@/components/Products/SelectOrigem";
import { useDemoMode } from "@/Context/DemoModeContext";
import { chaveAtributo, chaveCusto, chaveEmbalagem, chaveFiscal, chaveGtin, type StatusSalvamento } from "@/hooks/useAutoSalvarDadosProduto";
import type { AtributoOpcaoModel } from "@/model/categoriaModel";

// Cartão "Dados do Produto" — a ficha do produto que vai ao Mercado Livre junto do anúncio:
// atributos da categoria, código de barras, medidas da embalagem e dados fiscais. Vive aqui, e não
// na tela de cadastro, porque a tela de edição do anúncio usa a mesma ficha: no ML o anúncio é
// publicado com os atributos do produto, e corrigir a ficha depois de publicado é um PUT /items
// com "attributes" (testado em 21/10/2026).
//
// O salvamento é o mesmo dos dois lugares: a gravação é automática, campo a campo, no cadastro do
// produto (PATCH /api/produtos/:id/dados-anuncio, via useAutoSalvarDadosProduto).

// Medidas da embalagem: colunas do produto, não atributos da categoria — o pacote é do produto
// físico. O Mercado Livre as exige só em parte das categorias (o fluxo Mercado Envios que pede
// dimensão), então nada aqui bloqueia; quem cobra é a validação do anúncio no ML.
export const CAMPOS_EMBALAGEM = [
    { campo: "altura_embalagem_produto", rotulo: "Altura", unidade: "cm" },
    { campo: "largura_embalagem_produto", rotulo: "Largura", unidade: "cm" },
    { campo: "comprimento_embalagem_produto", rotulo: "Comprimento", unidade: "cm" },
    { campo: "peso_embalagem_produto", rotulo: "Peso", unidade: "g" },
] as const;

export type CampoEmbalagem = (typeof CAMPOS_EMBALAGEM)[number]["campo"];

// Dados fiscais que o Faturador do ML exige para emitir a nota da primeira venda (#61).
export type DadosFiscais = { ncm: string; cest: string; origem: number | null };

export const fiscalDoProduto = (produto: { ncm_produto?: string | null; cest_produto?: string | null; origem_produto?: number | null } | undefined): DadosFiscais => ({
    ncm: produto?.ncm_produto ?? "",
    cest: produto?.cest_produto ?? "",
    origem: produto?.origem_produto ?? null,
});

export const pendenciasFiscais = (f: DadosFiscais | undefined): string[] => {
    const faltando: string[] = [];
    if ((f?.ncm ?? "").replace(/\D/g, "").length !== 8) faltando.push("NCM");
    if (f?.origem === null || f?.origem === undefined) faltando.push("origem");
    return faltando;
};

// Quem escreve a unidade no valor enviado ao ML é o backend (formatarValorAtributoML, em
// services/anuncios.ts), que só a acrescenta se ainda não estiver lá. O campo aqui guarda apenas o
// número — mas valores antigos podem ter sido digitados com a unidade junto, e devolvê-los assim
// deixaria o usuário editando "100 mL" num campo que promete só o número.
export function semUnidade(valor: string, nomeUnidade: string | null): string {
    if (!nomeUnidade) return valor;
    const limpo = valor.trim();
    if (!limpo.toLowerCase().endsWith(nomeUnidade.toLowerCase())) return valor;
    return limpo.slice(0, limpo.length - nomeUnidade.length).trim();
}

export type AtributoCategoriaCard = {
    id_atributo: number;
    nome_atributo: string;
    codigo_atributo_ml: string | null;
    nome_unidade: string | null;
    opcoes: AtributoOpcaoModel[];
    obrigatorio_categoria_atributo: boolean | number;
    // O ML marca o atributo como "variante" quando ele é o que diferencia os produtos (Cor, Tamanho).
    variante_categoria_atributo?: boolean | number;
    // allow_variations do ML: o que pode diferir entre variações. O resto precisa ser igual em todas
    // para o ML agrupá-las numa página só.
    permite_variacao_categoria_atributo?: boolean | number;
};

export type ProdutoCard = { id_produto: number; nome_produto: string };

type Props = {
    produtos: ProdutoCard[];
    atributosCategoria: AtributoCategoriaCard[];
    valoresAtributos: Record<number, Record<number, string>>;
    gtins: Record<number, string>;
    skus: Record<number, string>;
    custos: Record<number, string>;
    embalagens: Record<number, Record<CampoEmbalagem, string>>;
    fiscais: Record<number, DadosFiscais>;
    statusSalvamento: Record<string, StatusSalvamento>;
    onValorAtributo: (attr: AtributoCategoriaCard, idProduto: number, valor: string) => void;
    onGtin: (idProduto: number, valor: string) => void;
    onCusto: (idProduto: number, valor: string) => void;
    onMedida: (idProduto: number, campo: CampoEmbalagem, valor: string) => void;
    onFiscal: (idProduto: number, campo: keyof DadosFiscais, valor: string | number | null) => void;
    // Edição de anúncio: um valor por atributo fixo, aplicado a todos os produtos do grupo, e os
    // dados fiscais ficam com o modal (que também manda ao ML).
    modoEdicao?: boolean;
    // Conteúdo extra de cada produto (as fotos de cada variação, na tela de cadastro).
    conteudoExtra?: (produto: ProdutoCard) => ReactNode;
};

const RotuloSalvamento = ({ chave, status }: { chave: string; status: Record<string, StatusSalvamento> }) => {
    const estado = status[chave];
    if (!estado) return null;
    const texto = estado === "salvando" ? "Salvando..." : estado === "salvo" ? "Salvo" : "Não salvo";
    const cor = estado === "erro" ? "text-destructive" : estado === "salvo" ? "text-emerald-700" : "text-muted-foreground";
    return <span className={`normal-case text-[10px] font-medium ${cor}`}>{texto}</span>;
};

// Selo verde "ML: ..." que mostra o código interno do Mercado Livre para o campo (GTIN,
// SELLER_SKU, o atributo da categoria...). No modo apresentação ele some: é nomenclatura técnica
// interna, ruído diante da banca — o campo continua o mesmo.
// Exceção deliberada: as telas de Categorias MANTÊM os selos (LinhaAtributo e a listagem em
// Categories.tsx não passam por aqui nem têm ocultação própria) — não propagar esta lógica para
// componentes compartilhados com elas.
const EtiquetaML = ({ children }: { children: ReactNode }) => {
    const { demoMode } = useDemoMode();
    if (demoMode) return null;
    return (
        <span className="normal-case text-[10px] font-medium text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
            ML: {children}
        </span>
    );
};

// Rótulo de grupo dentro do cartão "Dados do Produto": separa visualmente os blocos (atributos,
// identificação e custo, embalagem, dados fiscais) que antes ficavam colados um no outro.
const RotuloSecao = ({ children }: { children: ReactNode }) => (
    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {children}
    </p>
);

// Campos que são de cada produto: código de barras, SKU, custo e medidas da embalagem. Vêm
// exportados porque os dois usos são diferentes — na criação, dentro do cartão "Dados do
// Produto"; na edição, no cartão de cada variação, porque GTIN e embalagem são atributos de cada
// variação no Mercado Livre (tag variation_attribute) e não podem ser copiados de um para outro.
export function CamposDoProduto({
    prod,
    gtins,
    skus,
    custos,
    embalagens,
    statusSalvamento,
    onGtin,
    onCusto,
    onMedida,
}: {
    prod: ProdutoCard;
    gtins: Record<number, string>;
    skus: Record<number, string>;
    custos: Record<number, string>;
    embalagens: Record<number, Record<CampoEmbalagem, string>>;
    statusSalvamento: Record<string, StatusSalvamento>;
    onGtin: (idProduto: number, valor: string) => void;
    onCusto: (idProduto: number, valor: string) => void;
    onMedida: (idProduto: number, campo: CampoEmbalagem, valor: string) => void;
}) {
    return (
        <div className="flex flex-col gap-5">
            <div>
                <RotuloSecao>Identificação e custo</RotuloSecao>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                        <span>Código de barras (GTIN/EAN)</span>
                        <EtiquetaML>GTIN</EtiquetaML>
                        <RotuloSalvamento chave={chaveGtin(prod.id_produto)} status={statusSalvamento} />
                    </label>
                    <input
                        type="text"
                        inputMode="numeric"
                        maxLength={14}
                        value={gtins[prod.id_produto] ?? ""}
                        onChange={(e) => onGtin(prod.id_produto, e.target.value)}
                        placeholder="Número abaixo do código de barras"
                        className="w-full px-4 py-2.5 border border-border rounded-lg text-sm font-mono bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Opcional.</p>
                </div>

                <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                        <span>SKU</span>
                        <EtiquetaML>SELLER_SKU</EtiquetaML>
                    </label>
                    <input
                        type="text"
                        readOnly
                        value={skus[prod.id_produto] ?? ""}
                        className="w-full px-4 py-2.5 border border-border rounded-lg text-sm font-mono bg-muted/50 text-muted-foreground cursor-default"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Editável no cadastro do produto.</p>
                </div>

                <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                        <span>Custo Unitário</span>
                        <span className="normal-case text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                            Local
                        </span>
                        <RotuloSalvamento chave={chaveCusto(prod.id_produto)} status={statusSalvamento} />
                    </label>
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">R$</span>
                        <input
                            type="text"
                            value={custos[prod.id_produto] ?? ""}
                            onChange={(e) => onCusto(prod.id_produto, e.target.value)}
                            placeholder="0,00"
                            className="w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                        />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Opcional. Não vai para o Mercado Livre — serve ao cálculo de lucro.</p>
                </div>
                </div>
            </div>

            <div className="border-t border-border pt-5">
                <RotuloSecao>Embalagem para envio</RotuloSecao>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {CAMPOS_EMBALAGEM.map(({ campo, rotulo, unidade }) => (
                    <div key={campo}>
                        <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                            <span>{rotulo} da embalagem</span>
                            <EtiquetaML>envio</EtiquetaML>
                            <RotuloSalvamento chave={chaveEmbalagem(prod.id_produto, campo)} status={statusSalvamento} />
                        </label>
                        <div className="relative">
                            <input
                                type="text"
                                inputMode="decimal"
                                value={embalagens[prod.id_produto]?.[campo] ?? ""}
                                onChange={(e) => onMedida(prod.id_produto, campo, e.target.value)}
                                placeholder="Do pacote pronto para envio"
                                className="w-full pl-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">
                                {unidade}
                            </span>
                        </div>
                    </div>
                            ))}
                </div>
            </div>
        </div>
    );
}

export default function CartaoDadosProduto({
    produtos,
    atributosCategoria,
    valoresAtributos,
    gtins,
    skus,
    custos,
    embalagens,
    fiscais,
    statusSalvamento,
    onValorAtributo,
    onGtin,
    onCusto,
    onMedida,
    onFiscal,
    modoEdicao = false,
    conteudoExtra,
}: Props) {
    // Na edição do anúncio o grupo inteiro aparece num bloco só: o que é fixo vale para todos os
    // membros, e editar uma vez evita o grupo quebrar em duas páginas no ML.
    // No cadastro de família cada variação é uma etapa: a ficha de todas de uma vez deixava a página longa demais.
    const emEtapas = !modoEdicao && produtos.length > 1;
    const [etapa, setEtapa] = useState(0);
    const atual = Math.min(etapa, produtos.length - 1);
    const topoRef = useRef<HTMLDivElement>(null);
    const irPara = (i: number) => {
        setEtapa(i);
        topoRef.current?.scrollIntoView({ block: "start" });
    };
    const alvos = modoEdicao ? produtos.slice(0, 1) : emEtapas ? [produtos[atual]] : produtos;

    const atributosVisiveis = modoEdicao
        ? atributosCategoria.filter((a) => !a.permite_variacao_categoria_atributo)
        : atributosCategoria;

    return (
        <div ref={topoRef} className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-5 scroll-mt-4">
            <div className="px-5 py-4 border-b border-border">
                <div className="text-sm font-bold text-foreground">Dados do Produto</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                    Editável aqui e gravado no cadastro do produto automaticamente, campo a campo. <span className="text-emerald-700 font-semibold">ML</span> vai junto do anúncio;
                    <span className="text-muted-foreground font-semibold"> Local</span> fica só na ferramenta.
                </div>
            </div>

            <div className="p-6 flex flex-col">
                {emEtapas && (
                    <div className="flex flex-wrap gap-2 mb-5">
                        {produtos.map((p, i) => (
                            <button
                                key={p.id_produto}
                                type="button"
                                onClick={() => irPara(i)}
                                aria-current={i === atual ? "step" : undefined}
                                className={cn(
                                    "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                                    i === atual ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
                                )}
                            >
                                <span className="tabular-nums opacity-70">{i + 1}</span>
                                {p.nome_produto}
                            </button>
                        ))}
                    </div>
                )}
                {alvos.map((prod) => (
                    <div key={prod.id_produto} className="flex flex-col">

                        <section className="py-5 border-t border-border first:border-t-0 first:pt-0">
                            <RotuloSecao>Atributos da categoria</RotuloSecao>
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {atributosVisiveis.map((attr) => (
                                <div key={attr.id_atributo}>
                                    <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                                        <span>
                                            {attr.nome_atributo}
                                            {attr.obrigatorio_categoria_atributo && attr.codigo_atributo_ml ? <span className="text-destructive"> *</span> : null}
                                        </span>
                                        {attr.codigo_atributo_ml ? (
                                            <EtiquetaML>{attr.codigo_atributo_ml}</EtiquetaML>
                                        ) : (
                                            <span className="normal-case text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                                Local
                                            </span>
                                        )}
                                        <RotuloSalvamento chave={chaveAtributo(prod.id_produto, attr.id_atributo)} status={statusSalvamento} />
                                    </label>
                                    {attr.opcoes.length > 0 ? (
                                        <OpcaoCombobox
                                            opcoes={attr.opcoes}
                                            restrito={!!attr.codigo_atributo_ml}
                                            value={valoresAtributos[prod.id_produto]?.[attr.id_atributo] ?? ""}
                                            onChange={(valor) => {
                                                const attrib = attr;
                                                if (modoEdicao) {
                                                    for (const p of produtos) onValorAtributo(attrib, p.id_produto, valor);
                                                } else {
                                                    onValorAtributo(attrib, prod.id_produto, valor);
                                                }
                                            }}
                                            placeholder={attr.codigo_atributo_ml ? "Escolha um valor da lista" : "Escolha ou digite um valor"}
                                            inputClassName="w-full px-4 py-2.5 border border-borda-campo rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                                        />
                                    ) : (
                                        <div className="relative">
                                            <input
                                                type="text"
                                                inputMode={attr.nome_unidade ? "decimal" : undefined}
                                                value={semUnidade(valoresAtributos[prod.id_produto]?.[attr.id_atributo] ?? "", attr.nome_unidade)}
                                                onChange={(e) => {
                                                    const attrib = attr;
                                                    if (modoEdicao) {
                                                        for (const p of produtos) onValorAtributo(attrib, p.id_produto, e.target.value);
                                                    } else {
                                                        onValorAtributo(attrib, prod.id_produto, e.target.value);
                                                    }
                                                }}
                                                placeholder={
                                                    attr.nome_unidade
                                                        ? `Somente o número, em ${attr.nome_unidade}`
                                                        : attr.codigo_atributo_ml
                                                            ? "Valor enviado ao Mercado Livre"
                                                            : "Uso interno"
                                                }
                                                className={`w-full pl-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all ${attr.nome_unidade ? "pr-14" : "pr-4"}`}
                                            />
                                            {attr.nome_unidade && (
                                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">
                                                    {attr.nome_unidade}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                            </div>
                        </section>

                        {/* Na edição do anúncio os campos fixos ficam aqui, num bloco para o grupo
                            inteiro; na criação eles vêm do CamposDoProduto logo abaixo — sem separar
                            os dois, GTIN, custo e embalagem apareceriam em dobro na tela de criar. */}
                        {modoEdicao && (
                        <section className="py-5 border-t border-border">
                            <RotuloSecao>Identificação e embalagem</RotuloSecao>
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                                    <span>Código de barras (GTIN/EAN)</span>
                                    <EtiquetaML>GTIN</EtiquetaML>
                                    <RotuloSalvamento chave={chaveGtin(prod.id_produto)} status={statusSalvamento} />
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={14}
                                    value={gtins[prod.id_produto] ?? ""}
                                    onChange={(e) => {
                                        if (modoEdicao) {
                                            for (const p of produtos) onGtin(p.id_produto, e.target.value);
                                        } else {
                                            onGtin(prod.id_produto, e.target.value);
                                        }
                                    }}
                                    placeholder="Número abaixo do código de barras"
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm font-mono bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                                />
                                <p className="text-xs text-muted-foreground mt-1">Opcional.</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                                    <span>SKU</span>
                                    <EtiquetaML>SELLER_SKU</EtiquetaML>
                                </label>
                                <input
                                    type="text"
                                    readOnly
                                    value={skus[prod.id_produto] ?? ""}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm font-mono bg-muted/50 text-muted-foreground cursor-default"
                                />
                                <p className="text-xs text-muted-foreground mt-1">Editável no cadastro do produto.</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                                    <span>Custo Unitário</span>
                                    <span className="normal-case text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                        Local
                                    </span>
                                    <RotuloSalvamento chave={chaveCusto(prod.id_produto)} status={statusSalvamento} />
                                </label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">R$</span>
                                    <input
                                        type="text"
                                        value={custos[prod.id_produto] ?? ""}
                                        onChange={(e) => {
                                            if (modoEdicao) {
                                                for (const p of produtos) onCusto(p.id_produto, e.target.value);
                                            } else {
                                                onCusto(prod.id_produto, e.target.value);
                                            }
                                        }}
                                        placeholder="0,00"
                                        className="w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                                    />
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">Opcional. Não vai para o Mercado Livre — serve ao cálculo de lucro.</p>
                            </div>

                            {CAMPOS_EMBALAGEM.map(({ campo, rotulo, unidade }) => (
                                <div key={campo}>
                                    <label className="flex items-center gap-2 text-xs font-bold text-foreground/80 mb-1.5">
                                        <span>{rotulo} da embalagem</span>
                                        <EtiquetaML>envio</EtiquetaML>
                                        <RotuloSalvamento chave={chaveEmbalagem(prod.id_produto, campo)} status={statusSalvamento} />
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            value={embalagens[prod.id_produto]?.[campo] ?? ""}
                                            onChange={(e) => {
                                                if (modoEdicao) {
                                                    for (const p of produtos) onMedida(p.id_produto, campo, e.target.value);
                                                } else {
                                                    onMedida(prod.id_produto, campo, e.target.value);
                                                }
                                            }}
                                            placeholder="Do pacote pronto para envio"
                                            className="w-full pl-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">
                                            {unidade}
                                        </span>
                                    </div>
                                </div>
                            ))}
                            </div>
                        </section>
                        )}

                        {/* Na edição do anúncio os campos de cada produto ficam no cartão de cada
                            variação (ver CartaoVariacao): GTIN e embalagem são de cada variação. */}
                        {!modoEdicao && (
                            <section className="py-5 border-t border-border">
                            <CamposDoProduto
                                prod={prod}
                                gtins={gtins}
                                skus={skus}
                                custos={custos}
                                embalagens={embalagens}
                                statusSalvamento={statusSalvamento}
                                onGtin={onGtin}
                                onCusto={onCusto}
                                onMedida={onMedida}
                            />
                            </section>
                        )}

                        {/* Dados fiscais: exigidos para anunciar (#61). Na tela de edição quem cuida
                            deles é o modal de dados fiscais, que também manda ao ML. */}
                        {!modoEdicao && (
                            <section className="py-5 border-t border-border">
                                <RotuloSecao>
                                    Dados fiscais
                                    <EtiquetaML>nota fiscal</EtiquetaML>
                                </RotuloSecao>
                                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {([
                                        ["ncm", "NCM", "8 dígitos", 10],
                                        ["cest", "CEST (opcional)", "7 dígitos", 9],
                                    ] as const).map(([campo, rotulo, dica, max]) => (
                                        <div key={campo}>
                                            <label className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground mb-1">
                                                {rotulo}
                                                <RotuloSalvamento chave={chaveFiscal(prod.id_produto, campo)} status={statusSalvamento} />
                                            </label>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={max}
                                                value={fiscais[prod.id_produto]?.[campo] ?? ""}
                                                onChange={(e) => onFiscal(prod.id_produto, campo, e.target.value)}
                                                placeholder={dica}
                                                className={`w-full px-3 py-2.5 border rounded-lg text-sm font-mono bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all ${
                                                    campo === "ncm" && pendenciasFiscais(fiscais[prod.id_produto]).includes("NCM") ? "border-destructive/60" : "border-border"
                                                }`}
                                            />
                                        </div>
                                    ))}
                                    <div>
                                        <label className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground mb-1">
                                            Origem da mercadoria
                                            <RotuloSalvamento chave={chaveFiscal(prod.id_produto, "origem")} status={statusSalvamento} />
                                        </label>
                                        <SelectOrigem
                                            valor={fiscais[prod.id_produto]?.origem}
                                            onChange={(v) => onFiscal(prod.id_produto, "origem", v)}
                                            className={`w-full px-3 py-2.5 border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all ${
                                                pendenciasFiscais(fiscais[prod.id_produto]).includes("origem") ? "border-destructive/60" : "border-border"
                                            }`}
                                        />
                                    </div>
                                </div>
                                {pendenciasFiscais(fiscais[prod.id_produto]).length > 0 && (
                                    <p className="text-xs text-destructive mt-1">
                                        Obrigatório para anunciar: falta {pendenciasFiscais(fiscais[prod.id_produto]).join(" e ")}.
                                    </p>
                                )}
                            </section>
                        )}

                        {conteudoExtra?.(prod)}
                    </div>
                ))}
                {emEtapas && (
                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="outline" size="sm" disabled={atual === 0} onClick={() => irPara(atual - 1)}>
                            Anterior
                        </Button>
                        <span className="text-xs text-muted-foreground tabular-nums">Variação {atual + 1} de {produtos.length}</span>
                        <Button type="button" variant="outline" size="sm" disabled={atual === produtos.length - 1} onClick={() => irPara(atual + 1)}>
                            Próxima
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
