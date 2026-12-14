/** Dias depois dos quais a posição dos débitos é tratada como desatualizada (ADR 0054). */
export const DIAS_POSICAO_ATUAL = 3;

/** A última importação tem mais de 3 dias: o agente pode imprimir débito já pago. */
export function posicaoDesatualizada(
  posicaoEm: string | null | undefined,
  agora = new Date(),
): boolean {
  if (!posicaoEm) {
    return false;
  }
  return agora.getTime() - new Date(posicaoEm).getTime() > DIAS_POSICAO_ATUAL * 24 * 60 * 60 * 1000;
}

/** Modelo do arquivo: uma linha por fatura, Pix opcional. */
export const MODELO_DEBITOS =
  'matricula;nome_titular;referencia;vencimento;valor;codigo_barras;pix\n' +
  '1000010;Maria da Silva;10/2026;15/11/2026;123,45;82680000001234500012026110000000001234567000;\n';
