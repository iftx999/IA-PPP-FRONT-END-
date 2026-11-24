import type { ResumoOrdens } from '../../api/tipos';

/** Cartão da página inicial: um número e para onde ele leva. */
export interface Cartao {
  rotulo: string;
  valor: number;
  detalhe: string;
  icone: string;
  tom: 'perigo' | 'atencao' | 'neutro';
  rota: string;
  filtros: Record<string, string>;
}

/** O que pede ação agora, do mais urgente ao menos; quem está zerado fica de fora. */
export function pendencias(r: ResumoOrdens, sugestoes: number): Cartao[] {
  const todos: Cartao[] = [
    {
      rotulo: 'Emergenciais',
      valor: r.emergenciais,
      detalhe: 'em aberto',
      icone: 'emergency',
      tom: 'perigo',
      rota: '/ordens',
      filtros: { prioridade: 'EMERGENCIAL' },
    },
    {
      rotulo: 'Atrasadas',
      valor: r.atrasadas,
      detalhe: 'passaram do prazo',
      icone: 'schedule',
      tom: 'perigo',
      rota: '/ordens',
      filtros: { atrasadas: 'true' },
    },
    {
      rotulo: 'Conflitos de campo',
      valor: r.conflitos,
      detalhe: 'esperam a sua decisão',
      icone: 'sync_problem',
      tom: 'perigo',
      rota: '/ordens',
      filtros: { conflitos: 'abertos' },
    },
    {
      rotulo: 'Devolvidas',
      valor: r.devolvidas,
      detalhe: 'pela equipe, para reprogramar',
      icone: 'undo',
      tom: 'atencao',
      rota: '/ordens',
      filtros: { status: 'DEVOLVIDA' },
    },
    {
      rotulo: 'Nova rota sugerida',
      valor: sugestoes,
      detalhe: 'para aceitar ou ignorar',
      icone: 'alt_route',
      tom: 'atencao',
      rota: '/operacao',
      filtros: {},
    },
    {
      rotulo: 'A programar',
      valor: r.planejadas,
      detalhe: 'ainda sem equipe e data',
      icone: 'event_upcoming',
      tom: 'neutro',
      rota: '/ordens',
      filtros: { status: 'PLANEJADA' },
    },
  ];
  return todos.filter((c) => c.valor > 0);
}

/** "Bom dia", "Boa tarde", "Boa noite". */
export function saudacao(agora: Date): string {
  const h = agora.getHours();
  return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
}
