import { NextResponse } from 'next/server';
import { lerBoletoDeBuffer } from '@/lib/leitorBoleto';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const arquivo = (formData.get('arquivo') || formData.get('file')) as File | null;

    if (!arquivo) {
      return NextResponse.json(
        { erro: 'Nenhum arquivo foi enviado.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await arquivo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const resultado = await lerBoletoDeBuffer(buffer, arquivo.type, arquivo.name);

    return NextResponse.json(resultado);
  } catch (err: any) {
    console.error('Erro na rota /api/ler-boleto:', err);
    return NextResponse.json(
      { erro: err?.message || 'Erro ao processar o arquivo do boleto.' },
      { status: 500 }
    );
  }
}
