import type { RelatorioDoTitular } from '../../api/tipos';
import {
  enderecoPorExtenso,
  resumoDoRelatorio,
  rotuloDaOrdem,
  rotuloDaSituacao,
  tamanhoDoArquivo,
} from './textos';

const vazio: RelatorioDoTitular = {
  matricula: '2001002',
  protocolo: 'P-1',
  emitidoEm: '2026-11-30T12:00:00Z',
  encontrado: false,
  situacoes: [],
  localizacao: null,
  endereco: null,
  contato: null,
  ordens: [],
  avisosDeChegada: [],
  debito: null,
};

describe('textos do atendimento ao titular', () => {
  it('escreve o endereço por extenso, com s/n e sem partes vazias', () => {
    const e = {
      tipo: 'Rua',
      logradouro: 'das Flores',
      bairro: 'Centro',
      numero: '10',
      complemento: 'Fundos',
      unidadeNome: 'Limeira',
      atualizadoEm: '2026-11-01T00:00:00Z',
    };
    expect(enderecoPorExtenso(e)).toBe('Rua das Flores, 10 – Fundos – Centro');
    expect(
      enderecoPorExtenso({
        ...e,
        tipo: null,
        numero: null,
        complemento: null,
        bairro: null,
      }),
    ).toBe('das Flores, s/n');
  });

  it('resume o relatório com plural e só o final do celular', () => {
    const r: RelatorioDoTitular = {
      ...vazio,
      encontrado: true,
      contato: { finalTelefone: '5432', atualizadoEm: '2026-11-01T00:00:00Z' },
      ordens: [
        {
          id: 'o1',
          numero: 7,
          servico: 'Vistoria',
          status: 'ENCERRADA',
          prazo: '2026-11-10T00:00:00Z',
          campanha: null,
          equipe: null,
          motivo: null,
          observacao: null,
          resultadoEm: null,
          criadaEm: '2026-11-01T00:00:00Z',
          fotos: [
            {
              id: 'f1',
              parametro: null,
              tipoMidia: 'image/jpeg',
              tamanho: 10,
              tiradaEm: '2026-11-02T00:00:00Z',
            },
            {
              id: 'f2',
              parametro: null,
              tipoMidia: 'image/jpeg',
              tamanho: 10,
              tiradaEm: '2026-11-02T00:00:00Z',
            },
          ],
        },
      ],
    };
    const resumo = Object.fromEntries(resumoDoRelatorio(r).map((l) => [l.rotulo, l.valor]));
    expect(resumo['Celular']).toBe('Final 5432');
    expect(resumo['Ordens de serviço']).toBe('1 ordem');
    expect(resumo['Fotos do imóvel']).toBe('2 fotos');
    expect(resumo['Situação mensal']).toBe('0 competências');
    expect(resumo['Endereço']).toBe('Não');
    expect(resumo['Débito']).toBe('Não');
  });

  it('resume o débito com o total', () => {
    const r: RelatorioDoTitular = {
      ...vazio,
      debito: {
        nomeTitular: 'Maria da Silva',
        total: 274.2,
        posicaoEm: '2026-12-14T10:00:00Z',
        faturas: [],
        impressoes: 1,
      },
    };
    const resumo = Object.fromEntries(resumoDoRelatorio(r).map((l) => [l.rotulo, l.valor]));
    expect(resumo['Débito']).toBe('R$ 274,20');
  });

  it('rotula status desconhecido sem quebrar e mostra tamanhos legíveis', () => {
    expect(rotuloDaOrdem('ENCERRADA')).toEqual({ texto: 'Encerrada', tom: 'ok' });
    expect(rotuloDaSituacao('FACTIVEL')).toEqual({ texto: 'Factível', tom: 'atencao' });
    expect(rotuloDaOrdem('NOVO')).toEqual({ texto: 'NOVO', tom: 'neutro' });
    expect(tamanhoDoArquivo(500)).toBe('500 B');
    expect(tamanhoDoArquivo(2048)).toBe('2 KB');
    expect(tamanhoDoArquivo(1.5 * 1024 * 1024)).toBe('1,5 MB');
  });
});
