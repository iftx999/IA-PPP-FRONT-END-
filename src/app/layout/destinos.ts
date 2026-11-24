import type { Tela } from '../nucleo/telas';
import { type OpcaoUnidade, filtrarUnidades, semAcento } from '../nucleo/unidades-arvore';

/** Para onde a busca geral leva. */
export interface Destino {
  titulo: string;
  detalhe?: string;
  icone: string;
  rota: string;
  filtros?: Record<string, string>;
}

const POR_GRUPO = 6;

/** Resultados da busca geral, por grupo; sem texto, as telas. Grupo sem resultado não aparece. */
export function buscarDestinos(
  texto: string,
  dados: {
    permissoes: readonly string[];
    telas: readonly { titulo: string; telas: Tela[] }[];
    unidades: OpcaoUnidade[];
    contratos: readonly { id: string; numero: string; unidadeNome: string }[];
  },
): { titulo: string; destinos: Destino[] }[] {
  const t = semAcento(texto.trim());
  const combina = (valor: string) => semAcento(valor).includes(t);
  const telas = dados.telas.flatMap((s) =>
    s.telas
      .filter((tela) => combina(tela.rotulo) || combina(s.titulo))
      .map((tela) => ({
        titulo: tela.rotulo,
        detalhe: s.titulo || undefined,
        icone: tela.icone,
        rota: tela.rota,
      })),
  );
  const grupos: { titulo: string; destinos: Destino[] }[] = [];
  // Só números: quase sempre é uma OS ou uma matrícula.
  if (/^\d{1,20}$/.test(t)) {
    const numero: Destino[] = [];
    if (dados.permissoes.includes('os:programar')) {
      numero.push({
        titulo: `OS ou matrícula ${t}`,
        detalhe: 'na Programação de OS',
        icone: 'assignment',
        rota: '/ordens',
        filtros: { busca: t },
      });
    }
    if (dados.permissoes.includes('indicador:ler')) {
      numero.push({
        titulo: `Matrícula ${t}`,
        detalhe: 'nos imóveis sem ligação',
        icone: 'link_off',
        rota: '/sem-ligacao',
        filtros: { matricula: t },
      });
    }
    grupos.push({ titulo: 'Número', destinos: numero });
  }
  grupos.push({ titulo: 'Telas', destinos: t ? telas.slice(0, POR_GRUPO) : telas });
  if (t) {
    grupos.push({
      titulo: 'Unidades',
      destinos: filtrarUnidades(dados.unidades, texto)
        .slice(0, POR_GRUPO)
        .map((u) => ({
          titulo: u.nome,
          detalhe: u.caminho.split(' › ').slice(0, -1).join(' › ') || undefined,
          icone: 'account_tree',
          rota: '/painel',
          filtros: { unidade: u.id },
        })),
    });
    grupos.push({
      titulo: 'Contratos',
      destinos: dados.contratos
        .filter((c) => combina(c.numero) || combina(c.unidadeNome))
        .slice(0, POR_GRUPO)
        .map((c) => ({
          titulo: c.numero,
          detalhe: c.unidadeNome,
          icone: 'description',
          rota: `/contratos/${c.id}`,
        })),
    });
  }
  return grupos.filter((g) => g.destinos.length > 0);
}
