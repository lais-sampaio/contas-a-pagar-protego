import Link from "next/link";
import { getDay } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { deISO, hojeISO } from "@/lib/datas";
import {
  formatarDataBR,
  formatarMoeda,
  nomeDiaSemana,
  pluralBoletos,
} from "@/lib/formatadores";
import { buscarResumoDiario } from "@/lib/queries/resumo";

type Tom = "neutro" | "hoje" | "fds" | "atraso";

const TONS: Record<
  Tom,
  { caixa: string; icone: string; valor: string; badge: string }
> = {
  neutro: {
    caixa: "border-slate-200 bg-white text-slate-900",
    icone: "bg-slate-100 text-slate-500",
    valor: "text-slate-900",
    badge: "bg-slate-100 text-slate-600",
  },
  hoje: {
    caixa: "border-[#1B2B44] bg-[#1B2B44] text-white",
    icone: "bg-emerald-500/20 text-emerald-300",
    valor: "text-white",
    badge: "bg-emerald-500/20 text-emerald-200",
  },
  fds: {
    caixa: "border-amber-300 bg-amber-50/90 text-amber-950",
    icone: "bg-amber-200/80 text-amber-800",
    valor: "text-amber-950",
    badge: "bg-amber-200/80 text-amber-900",
  },
  atraso: {
    caixa: "border-red-300 bg-red-50/90 text-red-950",
    icone: "bg-red-200/80 text-red-700",
    valor: "text-red-950",
    badge: "bg-red-200/80 text-red-900",
  },
};

interface CartaoProps {
  href: string | null;
  titulo: string;
  valor: string;
  detalhe: string;
  tom: Tom;
  Icone: LucideIcon;
}

function Cartao({ href, titulo, valor, detalhe, tom, Icone }: CartaoProps) {
  const t = TONS[tom];
  const escuro = tom === "hoje";
  const classe = cn(
    "group flex items-center justify-between gap-3 rounded-xl border p-4 shadow-sm transition",
    t.caixa,
    href && "cursor-pointer hover:-translate-y-0.5 hover:shadow-md"
  );

  const conteudo = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <div className={cn("shrink-0 rounded-xl p-2.5", t.icone)}>
          <Icone className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p
            className={cn(
              "truncate text-xs font-medium",
              escuro ? "text-slate-300" : "text-slate-600"
            )}
          >
            {titulo}
          </p>
          <p
            className={cn(
              "text-xl font-bold leading-tight tracking-tight tabular-nums",
              t.valor
            )}
          >
            {valor}
          </p>
          <p
            className={cn(
              "truncate text-xs",
              escuro ? "text-slate-300" : "text-slate-600"
            )}
          >
            {detalhe}
          </p>
        </div>
      </div>

      {href && (
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition group-hover:translate-x-0.5",
            t.badge
          )}
        >
          Abrir
          <ArrowRight className="h-3 w-3" />
        </span>
      )}
    </>
  );

  return href ? (
    <Link href={href} scroll={false} className={classe}>
      {conteudo}
    </Link>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}

const linkDia = (iso: string) => `/?mes=${iso.slice(0, 7)}&dia=${iso}`;

export default async function BannerResumoDiario() {
  const hoje = hojeISO();
  const { resumo, primeiroAtrasado, primeiroFimDeSemana, erro } =
    await buscarResumoDiario(hoje);

  if (erro) {
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        Não foi possível carregar o resumo diário: {erro}
      </p>
    );
  }

  const tudoEmDia =
    resumo.qtd_hoje === 0 &&
    resumo.qtd_fim_de_semana === 0 &&
    resumo.qtd_atrasados === 0;

  return (
    <section aria-label="Resumo diário" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span className="font-semibold text-slate-800">Resumo de hoje</span>
        <span>
          {nomeDiaSemana(getDay(deISO(hoje)))}, {formatarDataBR(hoje)}
        </span>
        {tudoEmDia && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Tudo em dia
          </span>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Cartao
          href={linkDia(hoje)}
          titulo="Total a pagar hoje"
          valor={formatarMoeda(resumo.total_a_pagar_hoje)}
          detalhe={
            resumo.qtd_hoje > 0
              ? `${pluralBoletos(resumo.qtd_hoje)} pendente${resumo.qtd_hoje === 1 ? "" : "s"}`
              : "Nada pendente para hoje"
          }
          tom={resumo.qtd_hoje > 0 ? "hoje" : "neutro"}
          Icone={CalendarCheck}
        />

        <Cartao
          href={
            resumo.qtd_fim_de_semana > 0 && primeiroFimDeSemana
              ? linkDia(primeiroFimDeSemana)
              : null
          }
          titulo="Fim de semana ou feriado aguardando"
          valor={pluralBoletos(resumo.qtd_fim_de_semana)}
          detalhe={
            resumo.qtd_fim_de_semana > 0
              ? "Clique para transferir para dia útil"
              : "Nenhum boleto em fim de semana ou feriado"
          }
          tom={resumo.qtd_fim_de_semana > 0 ? "fds" : "neutro"}
          Icone={AlertTriangle}
        />

        <Cartao
          href={
            resumo.qtd_atrasados > 0 && primeiroAtrasado
              ? linkDia(primeiroAtrasado)
              : null
          }
          titulo="Boletos em atraso"
          valor={pluralBoletos(resumo.qtd_atrasados)}
          detalhe={
            resumo.qtd_atrasados > 0
              ? `${formatarMoeda(resumo.total_atrasado)} em atraso`
              : "Nenhum boleto atrasado"
          }
          tom={resumo.qtd_atrasados > 0 ? "atraso" : "neutro"}
          Icone={AlertCircle}
        />
      </div>
    </section>
  );
}
