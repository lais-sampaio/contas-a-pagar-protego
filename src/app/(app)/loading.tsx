export default function Carregando() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-10 w-72 rounded-lg bg-slate-200" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="h-[520px] rounded-xl bg-slate-200" />
    </div>
  );
}
