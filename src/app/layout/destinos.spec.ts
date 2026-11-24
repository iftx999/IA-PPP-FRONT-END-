import { secoesPermitidas } from '../nucleo/telas';
import { buscarDestinos } from './destinos';

describe('Busca geral', () => {
  const permissoes = ['indicador:ler', 'contrato:ler', 'os:programar'];
  const dados = {
    permissoes,
    telas: secoesPermitidas(permissoes),
    unidades: [
      {
        id: 'u1',
        nome: 'Cidade A',
        tipo: 'MUNICIPIO',
        profundidade: 1,
        caminho: 'Concessão A › Cidade A',
      },
    ],
    contratos: [{ id: 'c1', numero: '001/2025', unidadeNome: 'Concessão A' }],
  };
  const titulos = (texto: string) => buscarDestinos(texto, dados).map((g) => g.titulo);

  it('sem texto mostra só as telas que a pessoa pode abrir', () => {
    const [telas, ...resto] = buscarDestinos('', dados);
    expect(resto).toEqual([]);
    expect(telas!.destinos.map((d) => d.rota)).toContain('/ordens');
    expect(telas!.destinos.map((d) => d.rota)).not.toContain('/admin/usuarios');
  });

  it('acha tela, unidade e contrato sem diferenciar acentos', () => {
    expect(buscarDestinos('roteirizacao', dados)[0]!.destinos[0]!.rota).toBe('/roteirizacao');
    expect(titulos('concessao')).toEqual(['Unidades', 'Contratos']);
    expect(titulos('zzz')).toEqual([]);
  });

  it('número leva à OS e à matrícula, conforme a permissão', () => {
    expect(buscarDestinos('1000001', dados)[0]).toMatchObject({
      titulo: 'Número',
      destinos: [
        { rota: '/ordens', filtros: { busca: '1000001' } },
        { rota: '/sem-ligacao', filtros: { matricula: '1000001' } },
      ],
    });
    const semOs = buscarDestinos('10', { ...dados, permissoes: ['indicador:ler'] });
    expect(semOs[0]!.destinos).toHaveLength(1);
  });
});
