import { NextResponse } from 'next/server';
import * as leitor from '@/lib/leitorBoleto';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const arquivo = (formData.get('arquivo') || formData.get('file')) as File | null;

    if (!arquivo) {
      return NextResponse.json({ erro: 'Nenhum arquivo foi enviado.' }, { status: 400 });
    }

    const buffer = Buffer.from(await arquivo.arrayBuffer());
    const lerFn = Object.values(leitor).find((v) => typeof v === 'function') as Function;
    const resultado = await lerFn(buffer, arquivo.type, arquivo.name);

    return NextResponse.json(resultado);
  } catch (err: any) {
    console.error('Erro na rota /api/ler-boleto:', err);
    return NextResponse.json(
      { erro: err?.message || 'Erro ao processar o arquivo do boleto.' },
      { status: 500 }
    );
  }
}

