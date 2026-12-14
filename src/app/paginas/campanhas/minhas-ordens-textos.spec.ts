import type { OrdemServico } from '../../api/tipos';
import {
  concluidasFiltradas,
  gruposParaFazer,
  horaDe,
  prazoEmPalavras,
} from './minhas-ordens-textos';

const agora = new Date(2026, 10, 24, 10, 0);
const os = (parcial: Partial<OrdemServico>): OrdemServico =>
  ({
    numero: 1,
    status: 'PROGRAMADA',
    atrasada: false,
    dataProgramada: '2026-11-24',
    servicoNome: 'Vistoria',
    alvo: 'IMOVEL',
    matricula: '100',
    logradouroNome: 'Rua das Flores',
    numeroImovel: '10',
    complemento: null,
    trechoCodigo: null,
    movimentadaEm: null,
    ...parcial,
  }) as OrdemServico;

describe('Minhas OS', () => {
  it('agrupa na ordem em que a equipe deve olhar', () => {
    const grupos = gruposParaFazer(
      [
        os({ numero: 1 }),
        os({ numero: 2, dataProgramada: '2026-11-25' }),
        os({ numero: 3, status: 'PARALISADA', atrasada: true }),
        os({ numero: 4, atrasada: true }),
        os({ numero: 5, dataProgramada: '2026-11-23' }),
        os({ numero: 6, dataProgramada: null }),
      ],
      agora,
    );
    expect(grupos.map((g) => [g.titulo, g.ordens.map((o) => o.numero)])).toEqual([
      ['Em andamento', [3]],
      ['Atrasadas', [4, 5]],
      ['Hoje', [1, 6]],
      ['Próximos dias', [2]],
    ]);
    expect(gruposParaFazer([], agora)).toEqual([]);
  });

  it('prazo em palavras', () => {
    const prazo = (dia: number, h: number) =>
      prazoEmPalavras(new Date(2026, 10, dia, h).toISOString(), agora);
    expect(prazo(24, 18)).toEqual({ texto: 'Prazo hoje às 18:00', vencido: false });
    expect(prazo(24, 9)).toEqual({ texto: 'Venceu hoje às 09:00', vencido: true });
    expect(prazo(25, 1).texto).toBe('Prazo amanhã às 01:00');
    expect(prazoEmPalavras(new Date(2026, 10, 25, 23, 59).toISOString(), agora).texto).toBe(
      'Prazo amanhã',
    );
    expect(prazo(28, 1).texto).toBe('Prazo em 28/11/2026');
    expect(prazo(23, 23).texto).toBe('Venceu ontem');
    expect(prazo(20, 23).texto).toBe('Venceu há 4 dias');
  });

  it('concluídas: mais recente primeiro e busca sem acento', () => {
    const lista = [
      os({ numero: 10, movimentadaEm: '2026-11-20T10:00:00Z', servicoNome: 'Religação' }),
      os({ numero: 11, movimentadaEm: '2026-11-22T10:00:00Z' }),
    ];
    expect(concluidasFiltradas(lista, '').map((o) => o.numero)).toEqual([11, 10]);
    expect(concluidasFiltradas(lista, 'religacao').map((o) => o.numero)).toEqual([10]);
    expect(concluidasFiltradas(lista, 'flores, 10')).toHaveLength(2);
    expect(concluidasFiltradas(lista, '11').map((o) => o.numero)).toEqual([11]);
  });

  it('hora sem a data', () => {
    expect(horaDe(new Date(2026, 10, 24, 9, 5).toISOString())).toBe('09:05');
    expect(horaDe(null)).toBe('—');
  });
});
