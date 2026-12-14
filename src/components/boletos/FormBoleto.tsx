{
  "name": "contas-a-pagar",
  "version": "1.0.0",
  "private": true,
  "engines": {
    "node": ">=20.0.0"
  },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "@supabase/ssr": "^0.6.1",
    "@supabase/supabase-js": "^2.49.0",
    "clsx": "^2.1.1",
    "date-fns": "^4.1.0",
    "html5-qrcode": "^2.3.8",
    "jspdf": "^2.5.2",
    "lucide-react": "^0.468.0",
    "next": "^15.1.0",
    "pdf-parse": "^1.1.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "tailwind-merge": "^2.6.0",
    "tesseract.js": "^5.1.1"
  },
  "devDependencies": {
    "@types/node": "^20.17.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.0"
  }
}
  function aoDigitarCodigo(novoCodigo: string) {
    setCodigo(novoCodigo);
    const dig = novoCodigo.replace(/\D/g, "");
    if (dig.length === 44 || dig.length === 47 || dig.length === 48) {
      const dados = decodificarBoleto(dig);
      if (dados) {
        if (dados.valor !== null && !valor) setValor(formatarValorInput(dados.valor));
        if (dados.vencimento && !vencimento) {
          setVencimento(dados.vencimento);
          setAgendarDiaUtil(false);
        }
      }
    }
  }

  function limpar() {
    setDescricao("");
    setFornecedor("");
    setValor("");
    setVencimento("");
    setCodigo("");
    setObservacoes("");
    setArquivo(null);
    setAgendarDiaUtil(false);
    setAvisoLeitura(null);
  }

  async function salvar(cadastrarOutro: boolean) {
    setErro(null);
    setSucesso(null);

    const valorNumero = parseMoeda(valor);
    if (!descricao.trim()) return setErro("Informe a descrição do boleto.");
    if (valorNumero === null || valorNumero < 0)
      return setErro("Informe um valor válido, por exemplo 1.250,90.");
    if (!vencimento) return setErro("Informe a data de vencimento.");

    setSalvando(true);
    let anexo: { path: string; nome: string } | null = null;

    try {
      if (arquivo) anexo = await enviarArquivo(arquivo, "boletos");

      const resultado = await criarBoleto({
        descricao,
        fornecedor,
        valor: valorNumero,
        codigo_barras: codigo,
        observacoes,
        data_vencimento: vencimento,
        data_pagamento_prevista:
          agendarDiaUtil && dataSugerida ? dataSugerida : undefined,
        boleto: anexo,
      });

      if (!resultado.ok) {
        if (anexo) await removerArquivoEnviado(anexo.path);
        return setErro(resultado.erro);
      }

      if (cadastrarOutro) {
        limpar();
        setSucesso("Boleto cadastrado! Pode lançar o próximo.");
      } else {
        router.push("/");
      }
    } catch (e) {
      if (anexo) await removerArquivoEnviado(anexo.path);
      setErro(e instanceof Error ? e.message : "Erro inesperado ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void salvar(false);
        }}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-700">
              Arquivo do boleto (PDF ou Scanner)
            </span>
            <button
              type="button"
              onClick={() => setScannerAberto(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#131F33]"
            >
              <Camera className="h-4 w-4" />
              Escanear documento (PDF)
            </button>
          </div>

          <UploadArquivo
            rotulo="Clique ou arraste um PDF / imagem já pronta"
            arquivo={arquivo}
            onChange={(file) => void aoEscolherArquivo(file, false)}
          />
        </div>

        {lendoArquivo && (
          <p className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
            <Loader2 className="h-4 w-4 animate-spin text-[#1B2B44]" />
            Lendo dados do documento...
          </p>
        )}

        {avisoLeitura && (
          <p className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
            <Sparkles className="h-4 w-4 shrink-0 text-sky-600" />
            {avisoLeitura}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">Descrição *</span>
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Vidro blindado - lote 12"
              className={inputClasse}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Fornecedor</span>
            <input
              value={fornecedor}
              onChange={(e) => setFornecedor(e.target.value)}
              placeholder="Ex.: AGP"
              className={inputClasse}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Valor (R$) *</span>
            <input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className={inputClasse}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Data de vencimento *</span>
            <input
              type="date"
              value={vencimento}
              onChange={(e) => {
                setVencimento(e.target.value);
                setAgendarDiaUtil(false);
              }}
              className={inputClasse}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Linha digitável / código</span>
            <input
              value={codigo}
              onChange={(e) => aoDigitarCodigo(e.target.value)}
              placeholder="Preenchido automaticamente pelo PDF"
              className={inputClasse}
            />
          </label>
        </div>

        {fimDeSemana && dataSugerida && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-2">
                <p className="font-medium">
                  Este vencimento cai em um fim de semana ({nomeDiaSemana(getDay(deISO(vencimento)))}).
                </p>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={agendarDiaUtil}
                    onChange={(e) => setAgendarDiaUtil(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-400 text-[#1B2B44] focus:ring-[#1B2B44]"
                  />
                  <span>
                    Agendar pagamento no próximo dia útil (<strong>{formatarDataBR(dataSugerida)}</strong>)
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Observações</span>
          <textarea
            rows={2}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Anotações internas opcionais"
            className={inputClasse}
          />
        </label>

        {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}

        {sucesso && (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            {sucesso}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={salvando}
            onClick={() => router.push("/")}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={salvando}
            onClick={() => void salvar(true)}
            className="rounded-lg border border-[#1B2B44] bg-white px-4 py-2 text-sm font-medium text-[#1B2B44] hover:bg-slate-50 disabled:opacity-60"
          >
            Salvar e lançar outro
          </button>

          <button
            type="submit"
            disabled={salvando}
            className="flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-4 py-2 text-sm font-medium text-white hover:bg-[#131F33] disabled:opacity-60"
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar boleto
          </button>
        </div>
      </form>

      <ScannerDocumentoModal
        aberto={scannerAberto}
        onFechar={() => setScannerAberto(false)}
        onConcluir={(pdfFile) => void aoEscolherArquivo(pdfFile, true)}
      />
    </>
  );
}
