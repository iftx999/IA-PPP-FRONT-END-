import { chaveFormatada, rotuloDoTipo } from './textos';

describe('textos do recebedor Pix', () => {
  it('formata CNPJ e CPF e deixa as outras chaves como estão', () => {
    expect(chaveFormatada('CNPJ', '11222333000181')).toBe('11.222.333/0001-81');
    expect(chaveFormatada('CNPJ', '12ABC34501DE35')).toBe('12.ABC.345/01DE-35');
    expect(chaveFormatada('CPF', '52998224725')).toBe('529.982.247-25');
    expect(chaveFormatada('EMAIL', 'pix@empresa.com.br')).toBe('pix@empresa.com.br');
  });

  it('dá o rótulo do tipo', () => {
    expect(rotuloDoTipo('ALEATORIA')).toBe('Chave aleatória');
  });
});
