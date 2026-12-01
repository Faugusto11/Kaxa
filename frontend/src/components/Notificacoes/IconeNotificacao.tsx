import {
  BellRinging,
  CheckCircle,
  CurrencyCircleDollar,
  Info,
  MagnifyingGlass,
  Package,
  PauseCircle,
  PlayCircle,
  ShoppingBag,
  Target,
  TrendDown,
  Warning,
  XCircle,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { NotificacaoModel } from "@/model/notificacaoModel";

const ICONES: Record<string, Icon> = {
  nova_venda: ShoppingBag,
  envio_pronto: Package,
  venda_cancelada: XCircle,
  estorno: XCircle,
  estoque_conferir: Warning,
  anuncio_pausado: PauseCircle,
  anuncio_encerrado: XCircle,
  anuncio_em_analise: MagnifyingGlass,
  anuncio_ativo: PlayCircle,
  preco_alterado: CurrencyCircleDollar,
  alerta_teto: BellRinging,
  alerta_piso: TrendDown,
  alerta_meta: Target,
  pagamento_aprovado: CheckCircle,
};

const COR = (n: NotificacaoModel) => {
  if (n.grupo === "alertas") return n.tipo === "alerta_meta" ? "bg-primary-soft text-primary-soft-foreground" : "bg-warning text-warning-foreground";
  if (["venda_cancelada", "estorno", "anuncio_encerrado"].includes(n.tipo)) return "bg-destructive/10 text-destructive";
  if (n.tipo === "estoque_conferir") return "bg-warning text-warning-foreground";
  if (["nova_venda", "envio_pronto"].includes(n.tipo)) return "bg-primary-soft text-primary-soft-foreground";
  return "bg-muted text-muted-foreground";
};

export function IconeNotificacao({ notificacao, pequeno }: { notificacao: NotificacaoModel; pequeno?: boolean }) {
  const Icone = ICONES[notificacao.tipo] ?? Info;
  return (
    <span className={cn("rounded-lg flex items-center justify-center shrink-0", pequeno ? "size-7" : "size-8", COR(notificacao))}>
      <Icone size={pequeno ? 14 : 16} />
    </span>
  );
}
