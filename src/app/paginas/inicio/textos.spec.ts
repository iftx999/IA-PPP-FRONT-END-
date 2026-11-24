import type { ResumoOrdens } from '../../api/tipos';
import { pendencias, saudacao } from './textos';

describe('Página inicial', () => {
  const zerado: ResumoOrdens = {
    abertas: 3,
    emergenciais: 0,
    atrasadas: 0,
    devolvidas: 0,
    planejadas: 0,
    programadasHoje: 2,
    conflitos: 0,
  };

  it('só mostra o que pede ação, do mais urgente ao menos', () => {
    expect(pendencias(zerado, 0)).toEqual([]);
    const cartoes = pendencias({ ...zerado, planejadas: 5, atrasadas: 1, conflitos: 2 }, 1);
    expect(cartoes.map((c) => c.rotulo)).toEqual([
      'Atrasadas',
      'Conflitos de campo',
      'Nova rota sugerida',
      'A programar',
    ]);
    expect(cartoes[0]).toMatchObject({ valor: 1, rota: '/ordens', filtros: { atrasadas: 'true' } });
  });

  it('cumprimenta pela hora', () => {
    const as = (h: number) => saudacao(new Date(2026, 10, 24, h));
    expect([as(8), as(12), as(17), as(18), as(3)]).toEqual([
      'Bom dia',
      'Boa tarde',
      'Boa tarde',
      'Boa noite',
      'Boa noite',
    ]);
  });
});
