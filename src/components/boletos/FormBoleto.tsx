'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Save,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  FilePlus2,
  Car,
  Repeat,
} from 'lucide-react';
import { Boleto } from '@/types/boleto';
import {
  criarBoleto,
  criarBoletosRecorrentes,
  atualizarBoleto,
} from '@/lib/actions/boletos';
import { uploadArquivoBoleto, removerArquivo } from '@/lib/storage';
import { UploadArquivo } from './UploadArquivo';
import { hojeISO, formatarDataBR } from '@/lib/datas';
import { juntarPdfs } from '@/lib/juntarPdfs';

interface FormBoletoProps {
  boletoInicial?: Boleto;
  dataPadrao?: string;
  onSucesso?: () => void;
  onCancelar?: () => void;
}

const CATEGORIAS_SUGERIDAS = [
  'Veículo / Frota',
  'Energia / Água / Internet',
  'Aluguel / Condomínio',
  'Impostos / Taxas',
  'Fornecedores / Produtos',
  'Folha / Serviços',
  'Outros',
];

export function FormBoleto({
  boletoInicial,
  dataPadrao,
  onSucesso,
  onCancelar,
}: FormBoletoProps) {
  const router = useRouter();
  const editando = Boolean(boletoInicial);

  const [fornecedor, setFornecedor] = useState(boletoInicial?.fornecedor || '');
  const [veiculoPlaca, setVeiculoPlaca] = useState(boletoInicial?.veiculo_placa || '');
  const [descricao, setDescricao] = useState(boletoInicial?.descricao || '');
  const [valorTexto, setValorTexto] = useState(
    boletoInicial?.valor !== undefined && boletoInicial?.valor !== null
      ? Number(boletoInicial.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
      : ''
  );
  const [dataVencimento, setDataVencimento] = useState(
    boletoInicial?.data_vencimento || dataPadrao || hojeISO()
  );
  const [dataPrevista, setDataPrevista] = useState(
    boletoInicial?.data_prevista_pagamento || dataPadrao || hojeISO()
  );
  const [dataPrevistaAlteradaManualmente, setDataPrevistaAlteradaManualmente] = useState(
    Boolean(
      boletoInicial &&
        boletoInicial.data_prevista_pagamento !== boletoInicial.data_vencimento
    )
  );
  const [codigoBarras, setCodigoBarras] = useState(boletoInicial?.codigo_barras || '');
  const [categoria, setCategoria] = useState(boletoInicial?.categoria || '');
  const [observacoes, setObservacoes] = useState(boletoInicial?.observacoes || '');

  // Recorrência mensal (conta fixa)
  const [repetirMensal, setRepetirMensal] = useState(false);
  const [quantidadeMeses, setQuantidadeMeses] = useState(12);

  // Cadastro retroativo (conta que já foi paga)
  const [jaPago, setJaPago] = useState(boletoInicial?.status === 'pago');
  const [dataPagamento, setDataPagamento] = useState(
    boletoInicial?.data_pagamento || hojeISO()
  );

  // Arquivo principal (boleto/conta)
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [arquivoExistenteNome, setArquivoExistenteNome] = useState<string | null>(
    boletoInicial?.arquivo_nome || null
  );
  const [arquivoExistentePath, setArquivoExistentePath] = useState<string | null>(
    boletoInicial?.arquivo_path || null
  );
  const [arquivoExistenteTipo, setArquivoExistenteTipo] = useState<string | null>(
    boletoInicial?.arquivo_tipo || null
  );

  // Comprovante de pagamento
  const [comprovanteSelecionado, setComprovanteSelecionado] = useState<File | null>(null);
  const [comprovanteExistenteNome, setComprovanteExistenteNome] = useState<string | null>(
    boletoInicial?.comprovante_nome || null
  );
  const [comprovanteExistentePath, setComprovanteExistentePath] = useState<string | null>(
    boletoInicial?.comprovante_path || null
  );
  const [comprovanteExistenteTipo, setComprovanteExistenteTipo] = useState<string | null>(
    boletoInicial?.comprovante_tipo || null
  );

  const [lendoBoleto, setLendoBoleto] = useState(false);
  const [mensagemLeitura, setMensagemLeitura] = useState<{
    tipo: 'sucesso' | 'aviso';
    texto: string;
  } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [juntandoPdf, setJuntandoPdf] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const handleValorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const apenasDigitos = e.target.value.replace(/\D/g, '');
    if (!apenasDigitos) {
      setValorTexto('');
      return;
    }
    const numero = parseInt(apenasDigitos, 10) / 100;
    setValorTexto(
      numero.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  };

  const converterValorParaNumero = (texto: string): number => {
    if (!texto) return 0;
    const limpo = texto.replace(/\./g, '').replace(',', '.');
    const num = parseFloat(limpo);
    return isNaN(num) ? 0 : num;
  };

  const handleVencimentoChange = (novaData: string) => {
    setDataVencimento(novaData);
    if (!dataPrevistaAlteradaManualmente) {
      setDataPrevista(novaData);
    }
  };

  const handleSelecionarArquivoBoleto = async (file: File | null) => {
    setArquivoSelecionado(file);
    setMensagemLeitura(null);

    if (!file) {
      setArquivoExistenteNome(null);
      setArquivoExistentePath(null);
      setArquivoExistenteTipo(null);
      return;
    }

    if (!fornecedor.trim()) {
      const nomeSemExtensao = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setFornecedor(nomeSemExtensao);
    }

    if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
      setLendoBoleto(true);
      try {
        const formData = new FormData();
        formData.append('arquivo', file);

        const resp = await fetch('/api/ler-boleto', {
          method: 'POST',
          body: formData,
        });

        if (resp.ok) {
          const dados = await resp.json();
          const camposEncontrados: string[] = [];

          if (dados.valor && dados.valor > 0) {
            setValorTexto(
              Number(dados.valor).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })
            );
            camposEncontrados.push('valor');
          }

          if (dados.data_vencimento) {
            setDataVencimento(dados.data_vencimento);
            if (!dataPrevistaAlteradaManualmente) {
              setDataPrevista(dados.data_vencimento);
            }
            camposEncontrados.push('vencimento');
          }

          if (dados.codigo_barras) {
            setCodigoBarras(dados.codigo_barras);
            camposEncontrados.push('código de barras');
          }

          if (dados.fornecedor && dados.fornecedor.trim().length > 2) {
            setFornecedor(dados.fornecedor.trim());
            camposEncontrados.push('pago a');
          }

          if (camposEncontrados.length > 0) {
            setMensagemLeitura({
              tipo: 'sucesso',
              texto: `Leitura automática identificou: ${camposEncontrados.join(', ')}. Confira os dados antes de salvar.`,
            });
          } else {
            setMensagemLeitura({
              tipo: 'aviso',
              texto:
                'Não foi possível extrair os dados automaticamente deste arquivo. Preencha os campos manualmente.',
            });
          }
        }
      } catch (err) {
        console.error('Falha na leitura automática:', err);
      } finally {
        setLendoBoleto(false);
      }
    }
  };

  const handleAnexarPaginaExtra = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivoExtra = e.target.files?.[0];
    e.target.value = '';
    if (!arquivoExtra) return;

    setErro(null);
    setJuntandoPdf(true);

    try {
      let arquivoBase: File | null = arquivoSelecionado;

      if (!arquivoBase && boletoInicial?.id && arquivoExistentePath) {
        const resp = await fetch(`/api/boletos/${boletoInicial.id}/arquivo?tipo=boleto`);
        if (!resp.ok) {
          throw new Error('Não foi possível baixar o arquivo atual para anexar a nova página.');
        }
        const blob = await resp.blob();
        arquivoBase = new File([blob], arquivoExistenteNome || 'boleto.pdf', {
          type: arquivoExistenteTipo || blob.type || 'application/pdf',
        });
      }

      if (!arquivoBase) {
        throw new Error('Nenhum arquivo base encontrado para juntar.');
      }

      const pdfUnificado = await juntarPdfs([arquivoBase, arquivoExtra], arquivoBase.name);
      setArquivoSelecionado(pdfUnificado);
      setMensagemLeitura({
        tipo: 'sucesso',
        texto: `Página "${arquivoExtra.name}" anexada! O arquivo agora possui todas as páginas juntas em PDF.`,
      });
    } catch (err: any) {
      console.error('Erro ao juntar páginas:', err);
      setErro(err?.message || 'Não foi possível juntar a nova página ao arquivo.');
    } finally {
      setJuntandoPdf(false);
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!fornecedor.trim()) {
      setErro('Informe a quem esta conta será paga.');
      return;
    }

    const valorNumero = converterValorParaNumero(valorTexto);
    if (valorNumero < 0) {
      setErro('Informe um valor válido.');
      return;
    }

    if (!dataVencimento) {
      setErro('Informe a data de vencimento.');
      return;
    }

    setSalvando(true);

    try {
      let arquivoPath = arquivoExistentePath;
      let arquivoNome = arquivoExistenteNome;
      let arquivoTipo = arquivoExistenteTipo;

      if (arquivoSelecionado) {
        if (boletoInicial?.arquivo_path) {
          await removerArquivo(boletoInicial.arquivo_path);
        }
        const upload = await uploadArquivoBoleto(arquivoSelecionado, 'boletos');
        if (upload.erro || !upload.path) {
          setErro(upload.erro || 'Erro ao enviar arquivo da conta.');
          setSalvando(false);
          return;
        }
        arquivoPath = upload.path;
        arquivoNome = upload.nome || arquivoSelecionado.name;
        arquivoTipo = upload.tipo || arquivoSelecionado.type;
      } else if (!arquivoExistenteNome && boletoInicial?.arquivo_path) {
        await removerArquivo(boletoInicial.arquivo_path);
        arquivoPath = null;
        arquivoNome = null;
        arquivoTipo = null;
      }

      let compPath = comprovanteExistentePath;
      let compNome = comprovanteExistenteNome;
      let compTipo = comprovanteExistenteTipo;

      if (jaPago) {
        if (comprovanteSelecionado) {
          if (boletoInicial?.comprovante_path) {
            await removerArquivo(boletoInicial.comprovante_path);
          }
          const uploadComp = await uploadArquivoBoleto(comprovanteSelecionado, 'comprovantes');
          if (uploadComp.erro || !uploadComp.path) {
            setErro(uploadComp.erro || 'Erro ao enviar comprovante.');
            setSalvando(false);
            return;
          }
          compPath = uploadComp.path;
          compNome = uploadComp.nome || comprovanteSelecionado.name;
          compTipo = uploadComp.tipo || comprovanteSelecionado.type;
        } else if (!comprovanteExistenteNome && boletoInicial?.comprovante_path) {
          await removerArquivo(boletoInicial.comprovante_path);
          compPath = null;
          compNome = null;
          compTipo = null;
        }
      } else {
        if (boletoInicial?.comprovante_path) {
          await removerArquivo(boletoInicial.comprovante_path);
        }
        compPath = null;
        compNome = null;
        compTipo = null;
      }

      const payload = {
        fornecedor: fornecedor.trim(),
        veiculo_placa: veiculoPlaca.trim(),
        descricao: descricao.trim(),
        valor: valorNumero,
        data_vencimento: dataVencimento,
        data_prevista_pagamento: dataPrevista || dataVencimento,
        codigo_barras: codigoBarras.trim(),
        categoria: categoria.trim(),
        observacoes: observacoes.trim(),
        status: jaPago ? ('pago' as const) : ('pendente' as const),
        data_pagamento: jaPago ? dataPagamento || hojeISO() : null,
        arquivo_path: arquivoPath,
        arquivo_nome: arquivoNome,
        arquivo_tipo: arquivoTipo,
        comprovante_path: compPath,
        comprovante_nome: compNome,
        comprovante_tipo: compTipo,
      };

      const resultado =
        editando && boletoInicial
          ? await atualizarBoleto(boletoInicial.id, payload)
          : repetirMensal && quantidadeMeses > 1
            ? await criarBoletosRecorrentes(payload, quantidadeMeses)
            : await criarBoleto(payload);

      if (!resultado.sucesso) {
        setErro(resultado.erro || 'Ocorreu um erro ao salvar.');
        setSalvando(false);
        return;
      }

      if (onSucesso) {
        onSucesso();
      } else {
        router.push('/');
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      setErro('Erro inesperado ao salvar a conta.');
      setSalvando(false);
    }
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Anexo do Boleto / Conta com leitura automática */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">
            Anexo da Conta ou Boleto
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Leitura automática de PDF/Foto
          </span>
        </div>

        <UploadArquivo
          label="Anexar PDF, foto ou escanear com a câmera"
          arquivoAtualNome={arquivoSelecionado ? arquivoSelecionado.name : arquivoExistenteNome}
          onSelecionarArquivo={handleSelecionarArquivoBoleto}
          permitirScanner={true}
          tituloScanner="Escanear Boleto ou Conta"
          prefixoScanner="boleto"
        />

        {(arquivoSelecionado || arquivoExistenteNome) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                juntandoPdf
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-wait'
                  : 'bg-white text-blue-700 border-blue-200 hover:bg-blue-50 shadow-sm'
              }`}
            >
              {juntandoPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Juntando páginas em PDF...
                </>
              ) : (
                <>
                  <FilePlus2 className="w-3.5 h-3.5" />
                  + Anexar outra página (PDF ou foto)
                </>
              )}
              <input
                type="file"
                accept="application/pdf,image/*"
                disabled={juntandoPdf || salvando}
                onChange={handleAnexarPaginaExtra}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-slate-500">
              Junta automaticamente frente/verso ou 2ª página no mesmo PDF
            </span>
          </div>
        )}

        {lendoBoleto && (
          <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Analisando documento para preencher valor, vencimento e código de barras...</span>
          </div>
        )}

        {mensagemLeitura && (
          <div
            className={`flex items-start gap-2 text-xs rounded-lg px-3 py-2 border ${
              mensagemLeitura.tipo === 'sucesso'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {mensagemLeitura.tipo === 'sucesso' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            )}
            <span>{mensagemLeitura.texto}</span>
          </div>
        )}
      </div>

      {/* Dados Principais: Pago a e Valor */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Pago a <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
            placeholder="Ex: Enel, Vale Refeição, Despachante..."
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
        </div>

        <div>
          <label className="flex items-center justify-between text-sm font-medium text-slate-700 mb-1">
            <span>Valor (R$)</span>
            <span className="text-[11px] font-normal text-slate-500">
              Deixe 0,00 se estiver em aberto
            </span>
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-medium">
              R$
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={valorTexto}
              onChange={handleValorChange}
              placeholder="0,00 (em aberto)"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
            />
          </div>
        </div>
      </div>

      {/* Veículo / Placa e Descrição */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1">
            <Car className="w-4 h-4 text-sky-600" />
            Veículo / Placa <span className="text-xs font-normal text-slate-400">(opcional)</span>
          </label>
          <input
            type="text"
            value={veiculoPlaca}
            onChange={(e) => setVeiculoPlaca(e.target.value.toUpperCase())}
            placeholder="Ex: CRETA - ABC1D23 ou BYD KING"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Descrição / Referência
          </label>
          <input
            type="text"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex: Conta fixa mensal, IPVA, Revisão..."
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
        </div>
      </div>
      {/* Datas: Vencimento e Previsão de Pagamento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Data de Vencimento <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            required
            value={dataVencimento}
            onChange={(e) => handleVencimentoChange(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
        </div>

        <div>
          <label className="flex items-center justify-between text-sm font-medium text-slate-700 mb-1">
            <span>Previsão de Pagamento</span>
            {dataPrevista !== dataVencimento && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                <CalendarClock className="w-3 h-3" />
                Agendado
              </span>
            )}
          </label>
          <input
            type="date"
            required
            value={dataPrevista}
            onChange={(e) => {
              setDataPrevista(e.target.value);
              setDataPrevistaAlteradaManualmente(true);
            }}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
        </div>
      </div>

      {/* Opção de Repetir todos os meses (Conta Fixa) - apenas ao criar nova conta */}
      {!editando && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={repetirMensal}
              onChange={(e) => setRepetirMensal(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
            />
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Repeat className="w-4 h-4 text-blue-600" />
              Repetir todos os meses (conta fixa)
            </span>
          </label>

          {repetirMensal && (
            <div className="pt-2 border-t border-blue-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Cria esta conta automaticamente todo mês no mesmo dia do vencimento.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <label className="text-xs font-medium text-slate-700">Por quantos meses:</label>
                <select
                  value={quantidadeMeses}
                  onChange={(e) => setQuantidadeMeses(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-blue-300 bg-white text-slate-800 focus:border-blue-500 outline-none"
                >
                  <option value={3}>3 meses</option>
                  <option value={6}>6 meses</option>
                  <option value={12}>12 meses (1 ano)</option>
                  <option value={24}>24 meses (2 anos)</option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {dataPrevista !== dataVencimento && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5 text-xs text-indigo-800 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            Esta conta aparecerá no calendário no dia{' '}
            <strong>{formatarDataBR(dataPrevista)}</strong> (vencimento original em{' '}
            <strong>{formatarDataBR(dataVencimento)}</strong>).
          </span>
        </div>
      )}

      {/* Categoria e Código de Barras */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Categoria
          </label>
          <input
            type="text"
            list="categorias-lista"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            placeholder="Selecione ou digite..."
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
          <datalist id="categorias-lista">
            {CATEGORIAS_SUGERIDAS.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Código de Barras / Linha Digitável
          </label>
          <input
            type="text"
            value={codigoBarras}
            onChange={(e) => setCodigoBarras(e.target.value)}
            placeholder="Opcional"
            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
        </div>
      </div>
      {/* Observações */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Observações
        </label>
        <textarea
          rows={2}
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
          placeholder="Anotações extras sobre esta conta..."
          className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition resize-none"
        />
      </div>

      {/* Opção de cadastrar já como paga (retroativo) */}
      <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3">
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={jaPago}
            onChange={(e) => setJaPago(e.target.checked)}
            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
          />
          <span className="text-sm font-medium text-slate-800">
            Esta conta já foi paga (cadastrar como paga)
          </span>
        </label>

        {jaPago && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-emerald-200/70">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data do Pagamento
              </label>
              <input
                type="date"
                required={jaPago}
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <UploadArquivo
                label="Comprovante de Pagamento (opcional)"
                arquivoAtualNome={
                  comprovanteSelecionado
                    ? comprovanteSelecionado.name
                    : comprovanteExistenteNome
                }
                onSelecionarArquivo={(file) => {
                  setComprovanteSelecionado(file);
                  if (!file) {
                    setComprovanteExistenteNome(null);
                    setComprovanteExistentePath(null);
                    setComprovanteExistenteTipo(null);
                  }
                }}
                permitirScanner={true}
                tituloScanner="Escanear Comprovante de Pagamento"
                prefixoScanner="comprovante"
              />
            </div>
          </div>
        )}
      </div>

      {erro && (
        <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {/* Botões de Ação */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
        {onCancelar ? (
          <button
            type="button"
            onClick={onCancelar}
            disabled={salvando}
            className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition"
          >
            Cancelar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => router.back()}
            disabled={salvando}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>
        )}

        <button
          type="submit"
          disabled={salvando || lendoBoleto || juntandoPdf}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-xl shadow-sm transition"
        >
          {salvando ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              {editando
                ? 'Salvar Alterações'
                : repetirMensal
                  ? `Gerar ${quantidadeMeses} Meses`
                  : 'Cadastrar Conta'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
