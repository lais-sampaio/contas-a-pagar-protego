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
  Layers,
  Trash2,
  Split,
  Plus,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { Boleto } from '@/types/boleto';
import {
  criarBoleto,
  criarBoletosRecorrentes,
  atualizarBoleto,
} from '@/lib/actions/boletos';
import { enviarArquivo, removerArquivoEnviado } from '@/lib/storage';
import UploadArquivo from './UploadArquivo';
import { hojeISO } from '@/lib/datas';
import {
  DadosBoletoLido,
  extrairDadosDePDF,
  extrairDadosDeImagem,
} from '@/lib/leitorBoleto';

interface ItemLoteBoleto {
  id: string;
  arquivo: File;
  fornecedor: string;
  descricao: string;
  valorTexto: string;
  dataVencimento: string;
  codigoBarras: string;
  categoria: string;
  lendo: boolean;
  lidoComSucesso: boolean;
}

interface ItemRateio {
  id: string;
  veiculo: string;
  valorTexto: string;
}

function parsearRateioExistente(veiculoPlaca?: string | null): ItemRateio | null {
  if (!veiculoPlaca || !veiculoPlaca.includes('|')) return null;
  const partes = veiculoPlaca
    .split(/\s*\|\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (partes.length < 2) return null;

  return partes.map((parte, idx) => {
    const m = parte.match(/^(.+?)\s*•\s*R\$\s*([\d\.,]+)$/i);
    if (m) {
      return {
        id: `r-init-${idx}`,
        veiculo: m.trim(),
        valorTexto: m.trim(),
      };
    }
    return {
      id: `r-init-${idx}`,
      veiculo: parte,
      valorTexto: '',
    };
  });
}

function nomeArquivoParaDescricao(nomeArquivo: string): string {
  return nomeArquivo
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatarDataBR(iso: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

async function lerArquivoBoletoCompleto(
  file: File,
  imagemLeitura?: File
): Promise<DadosBoletoLido | null> {
  const ehPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const ehImagem =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|heic)$/i.test(file.name);

  if (imagemLeitura) {
    const dadosScanner = await extrairDadosDeImagem(imagemLeitura);
    if (
      dadosScanner &&
      (dadosScanner.valor || dadosScanner.vencimento || dadosScanner.linhaDigitavel)
    ) {
      return dadosScanner;
    }
  }

  if (!ehPdf && !ehImagem) return null;

  let dados = ehPdf
    ? await extrairDadosDePDF(file)
    : await extrairDadosDeImagem(file);

  if (
    ehPdf &&
    (!dados || (!dados.valor && !dados.vencimento && !dados.linhaDigitavel))
  ) {
    try {
      const formData = new FormData();
      formData.append('arquivo', file);
      const resp = await fetch('/api/ler-boleto', {
        method: 'POST',
        body: formData,
      });
      if (resp.ok) {
        const json = await resp.json();
        if (json?.dados) {
          dados = {
            linhaDigitavel:
              dados?.linhaDigitavel || json.dados.linhaDigitavel || '',
            valor: dados?.valor ?? json.dados.valor ?? null,
            vencimento: dados?.vencimento ?? json.dados.vencimento ?? null,
            beneficiario:
              dados?.beneficiario || json.dados.beneficiario || null,
          };
        }
      }
    } catch (errApi) {
      console.error('Fallback /api/ler-boleto falhou:', errApi);
    }
  }

  return dados;
}

async function unirArquivosPdf(arquivos: File, nomeFinal: string): Promise<File> {
  const pdfFinal = await PDFDocument.create();

  for (const arq of arquivos) {
    const bytes = await arq.arrayBuffer();
    if (arq.type === 'application/pdf' || arq.name.toLowerCase().endsWith('.pdf')) {
      const doc = await PDFDocument.load(bytes);
      const paginas = await pdfFinal.copyPages(doc, doc.getPageIndices());
      paginas.forEach((p) => pdfFinal.addPage(p));
    } else if (arq.type.startsWith('image/')) {
      const img =
        arq.type === 'image/png'
          ? await pdfFinal.embedPng(bytes)
          : await pdfFinal.embedJpg(bytes);
      const pageW = 595.28;
      const pageH = 841.89;
      const margem = 20;
      const ratio = Math.min(
        (pageW - margem * 2) / img.width,
        (pageH - margem * 2) / img.height
      );
      const w = img.width * ratio;
      const h = img.height * ratio;
      const pagina = pdfFinal.addPage([pageW, pageH]);
      pagina.drawImage(img, {
        x: (pageW - w) / 2,
        y: (pageH - h) / 2,
        width: w,
        height: h,
      });
    }
  }

  const pdfBytes = await pdfFinal.save();
  const nomeLimpo = nomeFinal.replace(/\.[^/.]+$/, '') + '.pdf';
  return new File([pdfBytes as BlobPart], nomeLimpo, { type: 'application/pdf' });
}

interface FormBoletoProps {
  boletoInicial?: Boleto;
  dataPadrao?: string;
  vencimentoInicial?: string;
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
  vencimentoInicial,
  onSucesso,
  onCancelar,
}: FormBoletoProps) {
  const router = useRouter();
  const editando = Boolean(boletoInicial);
  const dataBase =
    boletoInicial?.data_vencimento || dataPadrao || vencimentoInicial || hojeISO();

  const rateioInicial = parsearRateioExistente(boletoInicial?.veiculo_placa);

  const [fornecedor, setFornecedor] = useState(boletoInicial?.fornecedor || '');
  const [veiculoPlaca, setVeiculoPlaca] = useState(
    rateioInicial ? '' : boletoInicial?.veiculo_placa || ''
  );
  const [descricao, setDescricao] = useState(boletoInicial?.descricao || '');
  const [valorTexto, setValorTexto] = useState(
    boletoInicial?.valor !== undefined && boletoInicial?.valor !== null
      ? Number(boletoInicial.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
      : ''
  );
  const [dataVencimento, setDataVencimento] = useState(dataBase);
  const [dataPrevista, setDataPrevista] = useState(
    boletoInicial?.data_pagamento_prevista || dataBase
  );
  const [dataPrevistaAlteradaManualmente, setDataPrevistaAlteradaManualmente] = useState(
    Boolean(
      boletoInicial &&
        boletoInicial.data_pagamento_prevista !== boletoInicial.data_vencimento
    )
  );
  const [codigoBarras, setCodigoBarras] = useState(boletoInicial?.codigo_barras || '');
  const [categoria, setCategoria] = useState(boletoInicial?.categoria || '');
  const [observacoes, setObservacoes] = useState(boletoInicial?.observacoes || '');

  const [dividirCarros, setDividirCarros] = useState(Boolean(rateioInicial));
  const [itensRateio, setItensRateio] = useState<ItemRateio[]>(
    rateioInicial || [
      { id: 'r-1', veiculo: '', valorTexto: '' },
      { id: 'r-2', veiculo: '', valorTexto: '' },
    ]
  );

  const [repetirMensal, setRepetirMensal] = useState(false);
  const [quantidadeMeses, setQuantidadeMeses] = useState(12);
  const [mesesSeguintesEmAberto, setMesesSeguintesEmAberto] = useState(false);

  const [jaPago, setJaPago] = useState(boletoInicial?.status === 'pago');
  const [dataPagamento, setDataPagamento] = useState(
    boletoInicial?.data_pagamento || hojeISO()
  );

  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [arquivoExistenteNome, setArquivoExistenteNome] = useState<string | null>(
    boletoInicial?.boleto_nome || null
  );
  const [arquivoExistentePath, setArquivoExistentePath] = useState<string | null>(
    boletoInicial?.boleto_path || null
  );

  const [comprovanteSelecionado, setComprovanteSelecionado] = useState<File | null>(null);
  const [comprovanteExistenteNome, setComprovanteExistenteNome] = useState<string | null>(
    boletoInicial?.comprovante_nome || null
  );
  const [comprovanteExistentePath, setComprovanteExistentePath] = useState<string | null>(
    boletoInicial?.comprovante_path || null
  );

  const [loteBoletos, setLoteBoletos] = useState<ItemLoteBoleto[]>();
  const [salvandoLote, setSalvandoLote] = useState(false);

  const [lendoBoleto, setLendoBoleto] = useState(false);
  const [mensagemLeitura, setMensagemLeitura] = useState<{
    tipo: 'sucesso' | 'aviso';
    texto: string;
  } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [juntandoPdf, setJuntandoPdf] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const formatarMoedaDigitada = (valorBruto: string): string => {
    const apenasDigitos = valorBruto.replace(/\D/g, '');
    if (!apenasDigitos) return '';
    const numero = parseInt(apenasDigitos, 10) / 100;
    return numero.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const handleValorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValorTexto(formatarMoedaDigitada(e.target.value));
  };

  const converterValorParaNumero = (texto: string): number => {
    if (!texto) return 0;
    const limpo = texto.replace(/\./g, '').replace(',', '.');
    const num = parseFloat(limpo);
    return isNaN(num) ? 0 : Math.round(num * 100) / 100;
  };

  const ativarDivisaoCarros = () => {
    setDividirCarros(true);
    setItensRateio([
      { id: `r-${Date.now()}-1`, veiculo: veiculoPlaca || '', valorTexto: '' },
      { id: `r-${Date.now()}-2`, veiculo: '', valorTexto: '' },
    ]);
  };

  const adicionarLinhaRateio = () => {
    setItensRateio((prev) => [
      ...prev,
      { id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, veiculo: '', valorTexto: '' },
    ]);
  };

  const removerLinhaRateio = (id: string) => {
    setItensRateio((prev) => (prev.length > 2 ? prev.filter((i) => i.id !== id) : prev));
  };

  const atualizarLinhaRateio = (
    id: string,
    campo: 'veiculo' | 'valorTexto',
    valor: string
  ) => {
    setItensRateio((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              [campo]:
                campo === 'valorTexto'
                  ? formatarMoedaDigitada(valor)
                  : valor.toUpperCase(),
            }
          : item
      )
    );
  };

  const dividirIgualmenteRateio = () => {
    const total = converterValorParaNumero(valorTexto);
    if (total <= 0 || itensRateio.length === 0) return;

    const totalCentavos = Math.round(total * 100);
    const qtd = itensRateio.length;
    const baseCentavos = Math.floor(totalCentavos / qtd);
    const resto = totalCentavos - baseCentavos * qtd;

    setItensRateio((prev) =>
      prev.map((item, idx) => {
        const centavosLinha = baseCentavos + (idx < resto ? 1 : 0);
        return {
          ...item,
          valorTexto: (centavosLinha / 100).toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
        };
      })
    );
  };

  const handleVencimentoChange = (novaData: string) => {
    setDataVencimento(novaData);
    if (!dataPrevistaAlteradaManualmente) {
      setDataPrevista(novaData);
    }
  };

  const handleSelecionarArquivoBoleto = async (
    file: File | null,
    imagemLeitura?: File
  ) => {
    setArquivoSelecionado(file);
    setMensagemLeitura(null);

    if (!file) {
      setArquivoExistenteNome(null);
      setArquivoExistentePath(null);
      return;
    }

    const nomeLimpo = nomeArquivoParaDescricao(file.name);
    if (!descricao.trim() && nomeLimpo) {
      setDescricao(nomeLimpo);
    }

    const fornecedorEstavaVazio = !fornecedor.trim();

    setLendoBoleto(true);
    try {
      const dados = await lerArquivoBoletoCompleto(file, imagemLeitura);
      const camposEncontrados: string[] = [];

      if (dados?.beneficiario && fornecedorEstavaVazio) {
        setFornecedor(dados.beneficiario);
        camposEncontrados.push('pago a');
      }

      if (dados?.valor && dados.valor > 0) {
        setValorTexto(
          Number(dados.valor).toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
        );
        camposEncontrados.push('valor');
      }

      if (dados?.vencimento) {
        setDataVencimento(dados.vencimento);
        if (!dataPrevistaAlteradaManualmente) {
          setDataPrevista(dados.vencimento);
        }
        camposEncontrados.push('vencimento');
      }

      if (dados?.linhaDigitavel) {
        setCodigoBarras(dados.linhaDigitavel);
        camposEncontrados.push('código de barras');
      }

      if (camposEncontrados.length > 0) {
        setMensagemLeitura({
          tipo: 'sucesso',
          texto: `Leitura automática identificou: ${camposEncontrados.join(', ')}. Nome do arquivo colocado na descrição.`,
        });
      } else {
        setMensagemLeitura({
          tipo: 'aviso',
          texto:
            'Nome do arquivo preenchido na descrição. Preencha o campo "Pago a" e os demais dados.',
        });
      }
    } catch (err) {
      console.error('Falha na leitura automática:', err);
      setMensagemLeitura({
        tipo: 'aviso',
        texto:
          'Nome do arquivo preenchido na descrição. Preencha o campo "Pago a" e os demais dados.',
      });
    } finally {
      setLendoBoleto(false);
    }
  };

  const handleSelecionarVariosBoletos = async (files: File[]) => {
    setErro(null);
    setMensagemLeitura(null);

    const itensIniciais: ItemLoteBoleto[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      arquivo: file,
      fornecedor: '',
      descricao: nomeArquivoParaDescricao(file.name),
      valorTexto: '',
      dataVencimento: dataBase,
      codigoBarras: '',
      categoria: categoria || '',
      lendo: true,
      lidoComSucesso: false,
    }));

    setLoteBoletos(itensIniciais);

    for (const item of itensIniciais) {
      try {
        const dados = await lerArquivoBoletoCompleto(item.arquivo);
        const achouAlgo = Boolean(
          dados &&
            (dados.beneficiario ||
              (dados.valor && dados.valor > 0) ||
              dados.vencimento ||
              dados.linhaDigitavel)
        );

        setLoteBoletos((prev) =>
          prev.map((atual) => {
            if (atual.id !== item.id) return atual;
            return {
              ...atual,
              fornecedor: dados?.beneficiario || atual.fornecedor,
              valorTexto:
                dados?.valor && dados.valor > 0
                  ? Number(dados.valor).toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })
                  : atual.valorTexto,
              dataVencimento: dados?.vencimento || atual.dataVencimento,
              codigoBarras: dados?.linhaDigitavel || atual.codigoBarras,
              lendo: false,
              lidoComSucesso: achouAlgo,
            };
          })
        );
      } catch {
        setLoteBoletos((prev) =>
          prev.map((atual) =>
            atual.id === item.id ? { ...atual, lendo: false } : atual
          )
        );
      }
    }
  };

  const atualizarItemLote = (
    id: string,
    campo: keyof Pick<
      ItemLoteBoleto,
      | 'fornecedor'
      | 'descricao'
      | 'valorTexto'
      | 'dataVencimento'
      | 'codigoBarras'
      | 'categoria'
    >,
    valor: string
  ) => {
    setLoteBoletos((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              [campo]:
                campo === 'valorTexto' ? formatarMoedaDigitada(valor) : valor,
            }
          : item
      )
    );
  };

  const removerItemLote = (id: string) => {
    setLoteBoletos((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSalvarLote = async () => {
    setErro(null);

    if (loteBoletos.length === 0) return;

    const semFornecedor = loteBoletos.find((item) => !item.fornecedor.trim());
    if (semFornecedor) {
      setErro(`Informe o campo "Pago a" do arquivo "${semFornecedor.arquivo.name}".`);
      return;
    }

    const semVencimento = loteBoletos.find((item) => !item.dataVencimento);
    if (semVencimento) {
      setErro(`Informe o vencimento do arquivo "${semVencimento.arquivo.name}".`);
      return;
    }

    setSalvandoLote(true);

    try {
      for (const item of loteBoletos) {
        const upload = await enviarArquivo(item.arquivo, 'boletos');
        const descricaoFinal =
          item.descricao.trim() || nomeArquivoParaDescricao(item.arquivo.name);

        const payload = {
          fornecedor: item.fornecedor.trim(),
          veiculo_placa: veiculoPlaca.trim(),
          descricao: descricaoFinal,
          valor: converterValorParaNumero(item.valorTexto),
          data_vencimento: item.dataVencimento,
          data_pagamento_prevista: item.dataVencimento,
          codigo_barras: item.codigoBarras.trim(),
          categoria: (item.categoria || categoria).trim(),
          observacoes: observacoes.trim(),
          status: 'pendente' as const,
          data_pagamento: null,
          boleto_path: upload.path,
          boleto_nome: upload.nome,
          comprovante_path: null,
          comprovante_nome: null,
        };

        const resultado = await criarBoleto(payload);
        if (!resultado.ok) {
          throw new Error(
            resultado.erro || `Falha ao salvar "${item.arquivo.name}".`
          );
        }
      }

      if (onSucesso) {
        onSucesso();
      } else {
        router.push('/');
        router.refresh();
      }
    } catch (err: any) {
      console.error('Erro ao distribuir lote:', err);
      setErro(err?.message || 'Erro ao salvar os boletos do lote.');
      setSalvandoLote(false);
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
          type: blob.type || 'application/pdf',
        });
      }

      if (!arquivoBase) {
        throw new Error('Nenhum arquivo base encontrado para juntar.');
      }

      const pdfUnificado = await unirArquivosPdf([arquivoBase, arquivoExtra], arquivoBase.name);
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

    let veiculoFinal = veiculoPlaca.trim();

    if (dividirCarros) {
      const linhasValidas = itensRateio.filter(
        (i) => i.veiculo.trim() || converterValorParaNumero(i.valorTexto) > 0
      );
      if (linhasValidas.length < 2) {
        setErro('Preencha pelo menos 2 carros/setores para dividir o valor.');
        return;
      }
      const semNome = linhasValidas.find((i) => !i.veiculo.trim());
      if (semNome) {
        setErro('Informe o carro/placa em todas as linhas do rateio.');
        return;
      }
      const semValor = linhasValidas.find(
        (i) => converterValorParaNumero(i.valorTexto) <= 0
      );
      if (semValor) {
        setErro(`Informe o valor de "${semValor.veiculo}".`);
        return;
      }
      const somaRateio =
        Math.round(
          linhasValidas.reduce(
            (acc, i) => acc + converterValorParaNumero(i.valorTexto),
            0
          ) * 100
        ) / 100;
      if (valorNumero > 0 && Math.abs(somaRateio - valorNumero) > 0.01) {
        setErro(
          `A soma do rateio (R$ ${somaRateio.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })}) está diferente do valor total do boleto (R$ ${valorNumero.toLocaleString(
            'pt-BR',
            { minimumFractionDigits: 2 }
          )}).`
        );
        return;
      }

      veiculoFinal = linhasValidas
        .map(
          (i) =>
            `${i.veiculo.trim()} • R$ ${converterValorParaNumero(i.valorTexto).toLocaleString(
              'pt-BR',
              { minimumFractionDigits: 2 }
            )}`
        )
        .join(' | ');
    }

    setSalvando(true);

    try {
      let boletoPath = arquivoExistentePath;
      let boletoNome = arquivoExistenteNome;

      if (arquivoSelecionado) {
        if (boletoInicial?.boleto_path) {
          await removerArquivoEnviado(boletoInicial.boleto_path);
        }
        const upload = await enviarArquivo(arquivoSelecionado, 'boletos');
        boletoPath = upload.path;
        boletoNome = upload.nome;
      } else if (!arquivoExistenteNome && boletoInicial?.boleto_path) {
        await removerArquivoEnviado(boletoInicial.boleto_path);
        boletoPath = null;
        boletoNome = null;
      }

      let compPath = comprovanteExistentePath;
      let compNome = comprovanteExistenteNome;

      if (jaPago) {
        if (comprovanteSelecionado) {
          if (boletoInicial?.comprovante_path) {
            await removerArquivoEnviado(boletoInicial.comprovante_path);
          }
          const uploadComp = await enviarArquivo(comprovanteSelecionado, 'comprovantes');
          compPath = uploadComp.path;
          compNome = uploadComp.nome;
        } else if (!comprovanteExistenteNome && boletoInicial?.comprovante_path) {
          await removerArquivoEnviado(boletoInicial.comprovante_path);
          compPath = null;
          compNome = null;
        }
      } else {
        if (boletoInicial?.comprovante_path) {
          await removerArquivoEnviado(boletoInicial.comprovante_path);
        }
        compPath = null;
        compNome = null;
      }

      const descricaoFinal =
        descricao.trim() ||
        (arquivoSelecionado ? nomeArquivoParaDescricao(arquivoSelecionado.name) : '') ||
        fornecedor.trim();

      const payload = {
        fornecedor: fornecedor.trim(),
        veiculo_placa: veiculoFinal,
        descricao: descricaoFinal,
        valor: valorNumero,
        data_vencimento: dataVencimento,
        data_pagamento_prevista: dataPrevista || dataVencimento,
        codigo_barras: codigoBarras.trim(),
        categoria: categoria.trim(),
        observacoes: observacoes.trim(),
        status: jaPago ? ('pago' as const) : ('pendente' as const),
        data_pagamento: jaPago ? dataPagamento || hojeISO() : null,
        boleto_path: boletoPath,
        boleto_nome: boletoNome,
        comprovante_path: compPath,
        comprovante_nome: compNome,
      };

      const resultado =
        editando && boletoInicial
          ? await atualizarBoleto(boletoInicial.id, payload)
          : repetirMensal && quantidadeMeses > 1
            ? await criarBoletosRecorrentes(
                payload,
                quantidadeMeses,
                mesesSeguintesEmAberto
              )
            : await criarBoleto(payload);

      if (!resultado.ok) {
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
    } catch (err: any) {
      console.error(err);
      setErro(err?.message || 'Erro inesperado ao salvar a conta.');
      setSalvando(false);
    }
  };
  const algumItemLendo = loteBoletos.some((i) => i.lendo);
  const valorTotalBoleto = converterValorParaNumero(valorTexto);
  const somaTotalRateio =
    Math.round(
      itensRateio.reduce((acc, i) => acc + converterValorParaNumero(i.valorTexto), 0) * 100
    ) / 100;
  const diferencaRateio = Math.round((valorTotalBoleto - somaTotalRateio) * 100) / 100;

  if (loteBoletos.length > 0) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
          <div className="flex items-center gap-2 text-blue-900">
            <Layers className="h-5 w-5 text-blue-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                {loteBoletos.length} boletos selecionados para distribuir no calendário
              </p>
              <p className="text-xs text-blue-700">
                A descrição já foi preenchida com o nome de cada arquivo. Informe apenas &quot;Pago a&quot; onde estiver vazio.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={salvandoLote}
            onClick={() => setLoteBoletos([])}
            className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
          >
            Voltar ao modo individual
          </button>
        </div>

        <div className="space-y-3">
          {loteBoletos.map((item, index) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    {index + 1}
                  </span>
                  <span className="truncate text-xs font-medium text-slate-700">
                    {item.arquivo.name}
                  </span>
                  {item.lendo ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Lendo...
                    </span>
                  ) : item.lidoComSucesso ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Lido
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      <AlertCircle className="h-3 w-3" />
                      Conferir
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={salvandoLote}
                  onClick={() => removerItemLote(item.id)}
                  aria-label="Remover item do lote"
                  className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Descrição (nome do arquivo)
                  </label>
                  <input
                    type="text"
                    value={item.descricao}
                    onChange={(e) =>
                      atualizarItemLote(item.id, 'descricao', e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Pago a *
                  </label>
                  <input
                    type="text"
                    value={item.fornecedor}
                    onChange={(e) =>
                      atualizarItemLote(item.id, 'fornecedor', e.target.value)
                    }
                    placeholder="Digite quem vai receber..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Valor (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={item.valorTexto}
                    onChange={(e) =>
                      atualizarItemLote(item.id, 'valorTexto', e.target.value)
                    }
                    placeholder="0,00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Vencimento *
                  </label>
                  <input
                    type="date"
                    value={item.dataVencimento}
                    onChange={(e) =>
                      atualizarItemLote(item.id, 'dataVencimento', e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Código de Barras / Linha Digitável
                  </label>
                  <input
                    type="text"
                    value={item.codigoBarras}
                    onChange={(e) =>
                      atualizarItemLote(item.id, 'codigoBarras', e.target.value)
                    }
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {erro && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{erro}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={salvandoLote}
            onClick={() => setLoteBoletos([])}
            className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
          >
            Cancelar Lote
          </button>
          <button
            type="button"
            disabled={salvandoLote || algumItemLendo}
            onClick={() => void handleSalvarLote()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-xl shadow-sm transition"
          >
            {salvandoLote ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Distribuindo boletos...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Distribuir {loteBoletos.length} Boletos no Calendário
              </>
            )}
          </button>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">
            Anexo da Conta ou Boleto
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Leitura automática (1 ou vários PDFs/Fotos)
          </span>
        </div>

        <UploadArquivo
          label="Anexar 1 ou vários PDFs, fotos ou escanear"
          arquivoAtualNome={arquivoSelecionado ? arquivoSelecionado.name : arquivoExistenteNome}
          onSelecionarArquivo={handleSelecionarArquivoBoleto}
          multiplos={!editando}
          onSelecionarVariosArquivos={handleSelecionarVariosBoletos}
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
            <span>Valor Total (R$)</span>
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
      {!dividirCarros ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                <span>🚗 Veículo / Placa</span>
                <span className="text-xs font-normal text-slate-400">(opcional)</span>
              </label>
              <button
                type="button"
                onClick={ativarDivisaoCarros}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2 py-0.5 rounded-md transition"
              >
                <Split className="w-3 h-3" />
                Dividir entre carros
              </button>
            </div>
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
              placeholder="Preenchido pelo nome do arquivo..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Descrição / Referência
            </label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Preenchido pelo nome do arquivo..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
            />
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-sky-950">
                <Split className="w-4 h-4 text-sky-600" />
                <span>Divisão de valor por carro / setor</span>
              </div>
              <div className="flex items-center gap-2">
                {valorTotalBoleto > 0 && (
                  <button
                    type="button"
                    onClick={dividirIgualmenteRateio}
                    className="rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                  >
                    Dividir igual
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDividirCarros(false)}
                  className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-white/80"
                >
                  Cancelar divisão
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {itensRateio.map((linha, idx) => (
                <div key={linha.id} className="flex items-center gap-2">
                  <span className="w-5 text-xs font-bold text-sky-800">{idx + 1}.</span>
                  <input
                    type="text"
                    value={linha.veiculo}
                    onChange={(e) =>
                      atualizarLinhaRateio(linha.id, 'veiculo', e.target.value)
                    }
                    placeholder="Carro / Placa ou Loja (ex: DENZA - VBC5C74)"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold focus:border-sky-500 outline-none"
                  />
                  <div className="relative w-36 shrink-0">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={linha.valorTexto}
                      onChange={(e) =>
                        atualizarLinhaRateio(linha.id, 'valorTexto', e.target.value)
                      }
                      placeholder="0,00"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-2 text-xs font-bold text-right focus:border-sky-500 outline-none"
                    />
                  </div>
                  {itensRateio.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removerLinhaRateio(linha.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remover linha"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-200/70">
              <button
                type="button"
                onClick={adicionarLinhaRateio}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-sky-300 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar outro carro
              </button>

              <div className="text-xs text-slate-700">
                <span>Soma do rateio: </span>
                <strong className="text-slate-900">
                  R$ {somaTotalRateio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </strong>
                {valorTotalBoleto > 0 && (
                  <span
                    className={`ml-2 font-semibold ${
                      Math.abs(diferencaRateio) < 0.01
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {Math.abs(diferencaRateio) < 0.01
                      ? '(Batendo certinho ✓)'
                      : diferencaRateio > 0
                        ? `(Faltam R$ ${diferencaRateio.toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                          })})`
                        : `(Passou R$ ${Math.abs(diferencaRateio).toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                          })})`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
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

      {!editando && !dividirCarros && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={repetirMensal}
              onChange={(e) => {
                setRepetirMensal(e.target.checked);
                if (!e.target.checked) setMesesSeguintesEmAberto(false);
              }}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
            />
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              🔄 Repetir todos os meses (conta fixa)
            </span>
          </label>

          {repetirMensal && (
            <div className="pt-2 border-t border-blue-200/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

              <label className="flex items-start gap-2.5 cursor-pointer select-none rounded-lg bg-white/80 border border-blue-200/80 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={mesesSeguintesEmAberto}
                  onChange={(e) => setMesesSeguintesEmAberto(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 block">
                    Deixar meses seguintes com valor em aberto (R$ 0,00)
                  </span>
                  <span className="text-slate-500">
                    Ideal para contas fixas com valor variável (luz, água, internet): mantém o valor atual apenas no 1º mês e cria os próximos em aberto para preencher quando a fatura chegar.
                  </span>
                </div>
              </label>
            </div>
          )}
        </div>
      )}

      {dataPrevista !== dataVencimento && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5 text-xs text-indigo-800 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            Esta conta aparecerá no calendário no dia{" "}
            <strong>{formatarDataBR(dataPrevista)}</strong> (vencimento original em{" "}
            <strong>{formatarDataBR(dataVencimento)}</strong>).
          </span>
        </div>
      )}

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

export default FormBoleto;

