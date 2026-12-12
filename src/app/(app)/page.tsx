import { createClient } from "@/lib/supabase/server";
import { ehFimDeSemana, hojeISO, proximoDiaUtil } from "@/lib/datas";
import { formatarDataBR } from "@/lib/formatadores";

export default async function PaginaInicial() {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("boletos")
    .select("*", { count: "exact", head: true });

  const hoje = hojeISO();

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-lg font-semibold text-slate-900">Teste da Etapa 2</h1>

      {error ? (
        <p className="text-red-600">Erro no banco: {error.message}</p>
      ) : (
        <p className="text-emerald-700">
          Conexão com o Supabase OK. Boletos cadastrados: {count ?? 0}
        </p>
      )}

      <p className="text-sm text-slate-600">
        Hoje (fuso de São Paulo): {formatarDataBR(hoje)}
        {ehFimDeSemana(hoje) && " (fim de semana)"}
      </p>
      <p className="text-sm text-slate-600">
        Próximo dia útil: {formatarDataBR(proximoDiaUtil(hoje))}
      </p>
    </section>
  );
}
