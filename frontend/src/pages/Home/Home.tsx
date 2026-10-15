import { Link } from "react-router-dom";
import {
  Package,
  Megaphone,
  CurrencyDollar,
  Tag,
  SquaresFour,
} from "@phosphor-icons/react";
import { OnboardingML } from "@/components/OnboardingML";
import { CLASSE_PAGINA } from "@/lib/layout";
import { cn } from "@/lib/utils";

const cards = [
  {
    to: "/produtos",
    label: "Produtos",
    icon: Package,
    description: "Gerenciar estoque e cadastros",
  },
  {
    to: "/categorias",
    label: "Categorias",
    icon: SquaresFour,
    description: "Classificação por categoria",
  },
  {
    to: "/familias",
    label: "Famílias",
    icon: Tag,
    description: "Agrupamento de produtos",
  },
  {
    to: "/anuncios",
    label: "Anúncios",
    icon: Megaphone,
    description: "Publicações no Mercado Livre",
  },
  {
    to: "/financeiro",
    label: "Financeiro",
    icon: CurrencyDollar,
    description: "Relatórios e movimentações",
  },
];

function Home() {
  return (
    <div className={cn(CLASSE_PAGINA, "flex flex-col")}>
      <OnboardingML />

      <div className="flex flex-wrap justify-center gap-4">
        {cards.map(({ to, label, icon: Icon, description }) => (
          <Link
            key={to}
            to={to}
            className="group w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
          >
            <div className="rounded-xl border border-border bg-card p-6 flex flex-col gap-4 shadow-sm hover:shadow-md hover:border-primary/40 transition-all h-full">
              <div className="rounded-full bg-primary/10 w-12 h-12 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <Icon className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-base">{label}</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {description}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default Home;
