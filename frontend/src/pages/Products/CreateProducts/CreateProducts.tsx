import { useNavigate } from "react-router-dom";
import { PencilSimple, FileArrowUp } from "@phosphor-icons/react";

const options = [
  {
    to: "/produtos/criar/manual",
    icon: <PencilSimple size={32} />,
    title: "Cadastro Manual",
    description: "Adicione produtos um a um preenchendo os dados manualmente.",
  },
  {
    to: "/produtos/criar/xml",
    icon: <FileArrowUp size={32} />,
    title: "Entrada por NF-e",
    description: "Importe produtos automaticamente a partir de um arquivo XML de nota fiscal.",
  },
];

const CreateProducts = () => {
  const navigate = useNavigate();

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 w-full mx-auto max-w-7xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        {options.map(({ to, icon, title, description }) => (
          <button
            key={to}
            onClick={() => navigate(to)}
            className="flex flex-col items-start gap-4 p-6 bg-card rounded-xl border border-border
              hover:border-primary/40 hover:bg-primary/[0.03] transition-colors duration-150 text-left group"
          >
            <span className="p-3 rounded-lg bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors">
              {icon}
            </span>
            <div>
              <div className="text-base font-semibold text-foreground mb-1">{title}</div>
              <div className="text-sm text-muted-foreground leading-relaxed">{description}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default CreateProducts;
