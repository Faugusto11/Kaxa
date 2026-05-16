import { Link } from "react-router-dom";
import { Package, Megaphone, DollarSign, Tag, Settings, LayoutGrid } from "lucide-react";

const cards = [
  { to: "/produtos", label: "Produtos", icon: Package, description: "Gerenciar estoque e cadastros" },
  { to: "/anuncios", label: "Anúncios", icon: Megaphone, description: "Publicações no Mercado Livre" },
  { to: "/financeiro", label: "Financeiro", icon: DollarSign, description: "Relatórios e movimentações" },
  { to: "/familias", label: "Famílias", icon: Tag, description: "Agrupamento de produtos" },
  { to: "/categorias", label: "Categorias", icon: LayoutGrid, description: "Classificação por categoria" },
];

function Home() {
  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 flex flex-col w-full mx-auto max-w-5xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Painel de Controle</h1>
            <p className="text-muted-foreground text-sm mt-1">Selecione uma área para começar</p>
          </div>
          <Link
            to="/configuracoes"
            className="group"
            title="Configurações"
          >
            <div className="rounded-full bg-muted border border-border w-11 h-11 flex items-center justify-center shadow-sm group-hover:bg-primary/10 group-hover:border-primary/40 transition-colors">
              <Settings className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
          </Link>
        </div>

        <div className="flex flex-wrap justify-center gap-4 mt-15">
          {cards.map(({ to, label, icon: Icon, description }) => (
            <Link key={to} to={to} className="group w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]">
              <div className="rounded-xl border border-border bg-card p-6 flex flex-col gap-4 shadow-sm hover:shadow-md hover:border-primary/40 transition-all h-full">
                <div className="rounded-full bg-primary/10 w-12 h-12 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-base">{label}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
    </div>
  );
}

export default Home;
