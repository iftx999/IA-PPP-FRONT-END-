import type { TipoChavePix } from '../../api/tipos';

export const TIPOS_DE_CHAVE: { valor: TipoChavePix; rotulo: string; exemplo: string }[] = [
  { valor: 'CNPJ', rotulo: 'CNPJ', exemplo: '11.222.333/0001-81' },
  { valor: 'CPF', rotulo: 'CPF', exemplo: '529.982.247-25' },
  { valor: 'EMAIL', rotulo: 'E-mail', exemplo: 'pix@empresa.com.br' },
  { valor: 'TELEFONE', rotulo: 'Telefone', exemplo: '(19) 99876-5432' },
  {
    valor: 'ALEATORIA',
    rotulo: 'Chave aleatória',
    exemplo: '123e4567-e12b-12d1-a456-426655440000',
  },
];

export function rotuloDoTipo(tipo: TipoChavePix): string {
  return TIPOS_DE_CHAVE.find((t) => t.valor === tipo)?.rotulo ?? tipo;
}

/** Chave para exibir: CPF e CNPJ com a pontuação de costume. */
export function chaveFormatada(tipo: TipoChavePix, chave: string): string {
  if (tipo === 'CNPJ' && chave.length === 14) {
    return `${chave.slice(0, 2)}.${chave.slice(2, 5)}.${chave.slice(5, 8)}/${chave.slice(8, 12)}-${chave.slice(12)}`;
  }
  if (tipo === 'CPF' && chave.length === 11) {
    return `${chave.slice(0, 3)}.${chave.slice(3, 6)}.${chave.slice(6, 9)}-${chave.slice(9)}`;
  }
  return chave;
}
