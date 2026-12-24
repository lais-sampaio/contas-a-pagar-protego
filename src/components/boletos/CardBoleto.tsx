'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  CalendarClock,
  Pencil,
  Trash2,
  Copy,
  Check,
  FileText,
  Receipt,
  Undo2,
  CopyPlus,
  Loader2,
  AlertTriangle,
  Share2,
} from 'lucide-react';
import { Boleto } from '@/types/boleto';
import { formatarMoeda } from '@/lib/formatadores';
import { situacaoBoleto, hojeISO } from '@/lib/datas';
import { desfazerPagamento, excluirBoleto, duplicarParaProximoMes } from '@/lib/actions/boletos';
import ModalPagamento from './ModalPagamento';
import ModalTransferir from './ModalTransferir';
import Modal from '@/components/ui/Modal';
import { FormBoleto } from './FormBoleto';

function formatarDataBR(iso: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function extrairTagsVeiculos(veiculoPlaca?: string | null): string[] {
  if (!veiculoPlaca) return [];
  return veiculoPlaca
    .split(/\s*\|\s*/)
    .map((item) => item.trim())
    .filter(Boolean);
}

interface CardBoletoProps {
  boleto: Boleto;
  hoje?: string;
}

export function CardBoleto({ boleto, hoje }: CardBoletoProps) {
  const router = useRouter();
  const dataHoje = hoje || hojeISO();
  const statusVisual = situacaoBoleto(boleto);

  const [modalPagamentoAberto, setModalPagamentoAberto] = useState(false);
  const [modalTransferirAberto, setModalTransferirAberto] = useState(false);
  const [modalEditarAberto, setModalEditarAberto] = useState(false);
  const [modalExcluirAberto, setModalExcluirAberto] = useState(false);

  const [copiado, setCopiado] = useState(false);
  const [processandoAcao, setProcessandoAcao] = useState<string | null>(null);
  const [compartilhando, setCompartilhando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const foiTransferido = boleto.data_pagamento_prevista !== boleto.data_vencimento;
  const tagsCarros = extrairTagsVeiculos(boleto.veiculo_placa);

  const badgeStatus = () => {
    switch (statusVisual) {
      case 'pago':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Pago {boleto.data_pagamento ? `em ${formatarDataBR(boleto.data_pagamento)}` : ''}
          </span>
        );
      case 'atrasado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            <AlertTriangle className="w-3.5 h-3.5" />
            Atrasado
          </span>
        );
      case 'hoje':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            Vence hoje
          </span>
        );
      case 'fim_de_semana':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
            <CalendarClock className="w-3.5 h-3.5" />
            Fim de semana / Feriado
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            A vencer
          </span>
        );
    }
  };

  const bordaLateral = () => {
    switch (statusVisual) {
      case 'pago':
        return 'border-l-4 border-l-emerald-500';
      case 'atrasado':
        return 'border-l-4 border-l-red-500';
      case 'hoje':
        return 'border-l-4 border-l-amber-500';
      case 'fim_de_semana':
        return 'border-l-4 border-l-indigo-500';
      default:
        return 'border-l-4 border-l-blue-500';
    }
  };

  const copiarCodigoBarras = async () => {
    if (!boleto.codigo_barras) return;
    try {
      await navigator.clipboard.writeText(boleto.codigo_barras);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErroAcao('Não foi possível copiar o código.');
    }
  };

  const handleDesfazerPagamento = async () => {
    setErroAcao(null);
    setProcessandoAcao('desfazer');
    const res = await desfazerPagamento(boleto);
    setProcessandoAcao(null);
    if (!res.ok) {
      setErroAcao(res.erro || 'Erro ao desfazer pagamento.');
    } else {
      router.refresh();
    }
  };

  const handleDuplicar = async () => {
    setErroAcao(null);
    setProcessandoAcao('duplicar');
    const res = await duplicarParaProximoMes(boleto);
    setProcessandoAcao(null);
    if (!res.ok) {
      setErroAcao(res.erro || 'Erro ao duplicar conta.');
    } else {
      router.refresh();
    }
  };

  const handleExcluir = async () => {
    setErroAcao(null);
    setProcessandoAcao('excluir');
    const res = await excluirBoleto(boleto);
    setProcessandoAcao(null);
    if (!res.ok) {
      setErroAcao(res.erro || 'Erro ao excluir conta.');
    } else {
      setModalExcluirAberto(false);
      router.refresh();
    }
  };
  const handleCompartilharWhatsapp = async () => {
    setErroAcao(null);
    setCompartilhando(true);

    const statusTexto =
      boleto.status === 'pago'
        ? `✅ Pago${boleto.data_pagamento ? ` em ${formatarDataBR(boleto.data_pagamento)}` : ''}`
        : statusVisual === 'atrasado'
          ? '🚨 Atrasado'
          : '⏳ Pendente';

    const valorTexto =
      Number(boleto.valor) === 0 ? 'Em aberto' : formatarMoeda(Number(boleto.valor));

    const linhas = [
      `*Conta - ${boleto.descricao || boleto.fornecedor}*`,
      boleto.descricao && boleto.fornecedor ? `🏢 Pago a: *${boleto.fornecedor}*` : null,
      boleto.veiculo_placa ? `🚗 Veículo/Rateio: *${boleto.veiculo_placa}*` : null,
      `💰 Valor: *${valorTexto}*`,
      `📅 Vencimento: ${formatarDataBR(boleto.data_vencimento)}`,
      foiTransferido ? `🔄 Previsão de pagamento: ${formatarDataBR(boleto.data_pagamento_prevista)}` : null,
      `📌 Status: ${statusTexto}`,
      boleto.codigo_barras ? `🔢 Código de barras:\n${boleto.codigo_barras}` : null,
    ].filter(Boolean);

    const textoMensagem = linhas.join('\n');
    const tituloShare = `Conta - ${boleto.descricao || boleto.fornecedor}`;

    try {
      const arquivosParaEnviar: File[] = [];

      const baixarAnexo = async (tipo: 'boleto' | 'comprovante', nomePadrao: string) => {
        const resp = await fetch(`/api/boletos/${boleto.id}/arquivo?tipo=${tipo}`);
        if (!resp.ok) return null;
        const blob = await resp.blob();
        const nomeLimpo = nomePadrao.replace(/[^\w.\-() ]+/g, '_');
        return new File([blob], nomeLimpo, { type: blob.type || 'application/pdf' });
      };

      if (boleto.boleto_path) {
        const arqBoleto = await baixarAnexo(
          'boleto',
          boleto.boleto_nome || `boleto-${boleto.fornecedor}.pdf`
        );
        if (arqBoleto) arquivosParaEnviar.push(arqBoleto);
      }

      if (boleto.comprovante_path) {
        const arqComp = await baixarAnexo(
          'comprovante',
          boleto.comprovante_nome || `comprovante-${boleto.fornecedor}.pdf`
        );
        if (arqComp) arquivosParaEnviar.push(arqComp);
      }

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        if (
          arquivosParaEnviar.length > 0 &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: arquivosParaEnviar })
        ) {
          try {
            await navigator.share({
              files: arquivosParaEnviar,
              title: tituloShare,
              text: textoMensagem,
            });
            return;
          } catch (err: any) {
            if (err?.name === 'AbortError') return;
          }
        }

        try {
          await navigator.share({
            title: tituloShare,
            text: textoMensagem,
          });
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }

      const textoCodificado = encodeURIComponent(textoMensagem);
      const ehCelular =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

      if (ehCelular) {
        const baseWa = 'https://' + 'https://whatsapp.com';
        window.open(baseWa + textoCodificado, '_blank', 'noopener,noreferrer');
      } else {
        const linkApp = document.createElement('a');
        linkApp.href = `whatsapp://send?text=${textoCodificado}`;
        document.body.appendChild(linkApp);
        linkApp.click();
        document.body.removeChild(linkApp);
      }
    } catch (err) {
      console.error('Erro ao compartilhar:', err);
      setErroAcao('Não foi possível compartilhar no WhatsApp.');
    } finally {
      setCompartilhando(false);
    }
  };
  return (
    <>
      <div
        className={`bg-white rounded-xl border border-slate-200 ${bordaLateral()} p-4 shadow-sm hover:shadow-md transition space-y-3`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold text-slate-900 text-base truncate">{boleto.fornecedor}</h4>
              {badgeStatus()}
              {tagsCarros.map((tag, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200"
                >
                  🚗 {tag}
                </span>
              ))}
              {boleto.categoria && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                  {boleto.categoria}
                </span>
              )}
            </div>
            {boleto.descricao && (
              <p className="text-sm text-slate-600 mt-0.5">{boleto.descricao}</p>
            )}
          </div>

          <div className="text-right shrink-0">
            {Number(boleto.valor) === 0 ? (
              <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                Valor em aberto
              </span>
            ) : (
              <p className="text-lg font-extrabold text-slate-900">
                {formatarMoeda(Number(boleto.valor))}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
          <span>
            Vencimento: <strong className="text-slate-800">{formatarDataBR(boleto.data_vencimento)}</strong>
          </span>

          {foiTransferido && (
            <span className="text-indigo-700 font-medium">
              • Previsão de pagamento:{' '}
              <strong>{formatarDataBR(boleto.data_pagamento_prevista)}</strong>
            </span>
          )}
        </div>

        {boleto.codigo_barras && (
          <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
            <span className="text-xs font-mono text-slate-700 truncate">
              {boleto.codigo_barras}
            </span>
            <button
              type="button"
              onClick={copiarCodigoBarras}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 shrink-0 px-2 py-1 rounded hover:bg-blue-50 transition"
            >
              {copiado ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar
                </>
              )}
            </button>
          </div>
        )}

        {boleto.observacoes && (
          <p className="text-xs text-slate-600 bg-amber-50/60 border border-amber-100 rounded-lg px-3 py-2 whitespace-pre-line">
            {boleto.observacoes}
          </p>
        )}

        {(boleto.boleto_path || boleto.comprovante_path) && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {boleto.boleto_path && (
              <a
                href={`/api/boletos/${boleto.id}/arquivo?tipo=boleto`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-lg transition"
              >
                <FileText className="w-3.5 h-3.5" />
                Ver Boleto / Conta
              </a>
            )}

            {boleto.comprovante_path && (
              <a
                href={`/api/boletos/${boleto.id}/arquivo?tipo=comprovante`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-lg transition"
              >
                <Receipt className="w-3.5 h-3.5" />
                Ver Comprovante
              </a>
            )}
          </div>
        )}

        {erroAcao && (
          <p className="text-xs text-red-600 bg-red-50 px-3 py-1.5 rounded-lg">{erroAcao}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            {boleto.status !== 'pago' ? (
              <>
                <button
                  type="button"
                  onClick={() => setModalPagamentoAberto(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Dar Baixa
                </button>

                <button
                  type="button"
                  onClick={() => setModalTransferirAberto(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  Transferir Data
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleDesfazerPagamento}
                disabled={processandoAcao === 'desfazer'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition"
              >
                {processandoAcao === 'desfazer' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Undo2 className="w-3.5 h-3.5" />
                )}
                Desfazer Baixa
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCompartilharWhatsapp}
              disabled={compartilhando}
              title="Compartilhar no WhatsApp"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-lg transition disabled:opacity-50"
            >
              {compartilhando ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleDuplicar}
              disabled={processandoAcao === 'duplicar'}
              title="Repetir no próximo mês"
              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition"
            >
              {processandoAcao === 'duplicar' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CopyPlus className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setModalEditarAberto(true)}
              title="Editar conta"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
            >
              <Pencil className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setModalExcluirAberto(true)}
              title="Excluir conta"
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {modalPagamentoAberto && (
        <ModalPagamento
          boleto={boleto}
          hoje={dataHoje}
          onFechar={() => {
            setModalPagamentoAberto(false);
            router.refresh();
          }}
        />
      )}

      {modalTransferirAberto && (
        <ModalTransferir
          boleto={boleto}
          hoje={dataHoje}
          onFechar={() => {
            setModalTransferirAberto(false);
            router.refresh();
          }}
        />
      )}

      {modalEditarAberto && (
        <Modal
          aberto={true}
          onClose={() => setModalEditarAberto(false)}
          onFechar={() => setModalEditarAberto(false)}
          titulo="Editar Conta"
          largura="lg"
        >
          <FormBoleto
            boletoInicial={boleto}
            onSucesso={() => {
              setModalEditarAberto(false);
              router.refresh();
            }}
            onCancelar={() => setModalEditarAberto(false)}
          />
        </Modal>
      )}

      {modalExcluirAberto && (
        <Modal
          aberto={true}
          onClose={() => setModalExcluirAberto(false)}
          onFechar={() => setModalExcluirAberto(false)}
          titulo="Excluir Conta"
          largura="sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Tem certeza que deseja excluir a conta de{' '}
              <strong className="text-slate-900">{boleto.fornecedor}</strong> no valor de{' '}
              <strong className="text-slate-900">{formatarMoeda(Number(boleto.valor))}</strong>?
              Esta ação não pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalExcluirAberto(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExcluir}
                disabled={processandoAcao === 'excluir'}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl"
              >
                {processandoAcao === 'excluir' && <Loader2 className="w-4 h-4 animate-spin" />}
                Excluir
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

export default CardBoleto;
