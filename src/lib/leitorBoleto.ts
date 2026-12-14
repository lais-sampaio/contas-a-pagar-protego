export interface DadosBoletoLido {
  linhaDigitavel: string;
  valor: number | null;
  vencimento: string | null;
}

export function codigoBarrasParaLinhaDigitavel(codigo: string): string {
  const limpo = codigo.replace(/\D/g, "");
  if (limpo.length === 47 || limpo.length === 48) return limpo;
  if (limpo.length !== 44) return limpo;

  const mod10 = (bloco: string) => {
    let soma = 0;
    let peso = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
      let mult = Number(bloco[i]) * peso;
      if (mult > 9) mult = Math.floor(mult / 10) + (mult % 10);
      soma += mult;
      peso = peso === 2 ? 1 : 2;
    }
    const resto = soma % 10;
    return resto === 0 ? 0 : 10 - resto;
  };

  if (limpo.startsWith("8")) {
    const b1 = limpo.slice(0, 11);
    const b2 = limpo.slice(11, 22);
    const b3 = limpo.slice(22, 33);
    const b4 = limpo.slice(33, 44);
    return `${b1}${mod10(b1)}${b2}${mod10(b2)}${b3}${mod10(b3)}${b4}${mod10(b4)}`;
  }

  const c1 = limpo.slice(0, 4) + limpo.slice(19, 24);
  const c2 = limpo.slice(24, 34);
  const c3 = limpo.slice(34, 44);
  const dvGeral = limpo.slice(4, 5);
  const fatorEValor = limpo.slice(5, 19);

  return `${c1}${mod10(c1)}${c2}${mod10(c2)}${c3}${mod10(c3)}${dvGeral}${fatorEValor}`;
}

export function formatarLinhaDigitavel(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  if (d.length === 47) {
    return `${d.slice(0, 5)}.${d.slice(5, 10)} ${d.slice(10, 15)}.${d.slice(15, 21)} ${d.slice(21, 26)}.${d.slice(26, 32)} ${d.slice(32, 33)} ${d.slice(33)}`;
  }
  if (d.length === 48) {
    return `${d.slice(0, 12)} ${d.slice(12, 24)} ${d.slice(24, 36)} ${d.slice(36, 48)}`;
  }
  return d;
}
