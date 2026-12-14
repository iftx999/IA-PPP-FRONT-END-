import type { Tom } from '../../ui/selo';

/** Operação do dia (J12, J7; ADR 0049): textos e regras da tela, sem estado. */

export type Gatilho = 'EMERGENCIAL' | 'PARALISACAO_LONGA' | 'DEVOLUCAO' | 'ATRASO';

export const GATILHO: Record<Gatilho, { texto: string; icone: string; tom: Tom }> = {
  EMERGENCIAL: { texto: 'Emergencial nova', icone: 'emergency', tom: 'perigo' },
  PARALISACAO_LONGA: { texto: 'Paralisação longa', icone: 'pause_circle', tom: 'atencao' },
  DEVOLUCAO: { texto: 'Devolução', icone: 'undo', tom: 'atencao' },
  ATRASO: { texto: 'Equipe atrasada', icone: 'schedule', tom: 'atencao' },
};

export const SITUACAO_DA_SUGESTAO: Record<string, { texto: string; tom: Tom }> = {
  ABERTA: { texto: 'Aberta', tom: 'atencao' },
  ACEITA: { texto: 'Reotimização pedida', tom: 'ok' },
  IGNORADA: { texto: 'Ignorada', tom: 'neutro' },
  EXPIRADA: { texto: 'Expirou', tom: 'neutro' },
};

/** Situação da OS no mapa: texto, tom do selo e token da cor do ponto. */
export const SITUACAO_DA_OS: Record<string, { texto: string; tom: Tom; cor: string }> = {
  PLANEJADA: { texto: 'Sem programação', tom: 'neutro', cor: '--neutral' },
  PROGRAMADA: { texto: 'Programada', tom: 'neutro', cor: '--accent-3' },
  EM_EXECUCAO: { texto: 'Em execução', tom: 'ok', cor: '--accent' },
  PARALISADA: { texto: 'Paralisada', tom: 'atencao', cor: '--warn' },
  DEVOLVIDA: { texto: 'Devolvida', tom: 'perigo', cor: '--danger' },
  ENCERRADA: { texto: 'Encerrada', tom: 'ok', cor: '--ok' },
};

/** Ordem da legenda do mapa. */
export const ORDEM_DAS_SITUACOES = [
  'PLANEJADA',
  'PROGRAMADA',
  'EM_EXECUCAO',
  'PARALISADA',
  'DEVOLVIDA',
  'ENCERRADA',
] as const;

/** Atraso estimado: até 10 min conta como no horário (estimativa, RN-25). */
export function atraso(minutos: number | null | undefined): { texto: string; tom: Tom } {
  if (minutos == null) {
    return { texto: 'Sem estimativa', tom: 'neutro' };
  }
  if (minutos <= 10) {
    return {
      texto: minutos < -10 ? `Adiantada ${duracao(-minutos)}` : 'No horário',
      tom: 'ok',
    };
  }
  return { texto: `Atraso de ${duracao(minutos)}`, tom: minutos >= 30 ? 'perigo' : 'atencao' };
}

/** 45 min, 1 h, 2 h 10 min. */
export function duracao(minutos: number): string {
  const m = Math.round(minutos);
  if (m < 60) {
    return `${m} min`;
  }
  const h = Math.floor(m / 60);
  const resto = m % 60;
  return resto ? `${h} h ${resto} min` : `${h} h`;
}

/** Minutos com uma casa (tempos médios). */
export function minutos(valor: number | null | undefined): string {
  return valor == null ? '—' : `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} min`;
}

/** Até uma casa decimal; as demais só dariam falsa precisão a uma média. */
export function umaCasa(valor: number | null | undefined): string {
  return valor == null ? '—' : valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

export function porcentagem(parte: number, total: number): string {
  return total > 0
    ? `${((parte / total) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`
    : '—';
}

/** "há 12 min" desde o instante, ou a hora quando passou de 1 h. */
export function desde(instante: string | null | undefined, agora: Date = new Date()): string {
  if (!instante) {
    return 'sem posição';
  }
  const data = new Date(instante);
  const m = Math.round((agora.getTime() - data.getTime()) / 60000);
  if (m < 1) {
    return 'agora';
  }
  if (m < 60) {
    return `há ${m} min`;
  }
  return `às ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

/** Unidade do tempo padrão: por OS ou por unidade de medida. */
const UNIDADE: Record<string, string> = { UN: 'un', M: 'm', M2: 'm²', M3: 'm³' };

export function tempoPadrao(valor: number, porUnidade: boolean, unidade: string): string {
  const numero = valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return porUnidade ? `${numero} min/${UNIDADE[unidade] ?? unidade}` : `${numero} min`;
}

/** Real ÷ padrão como diferença: "50% mais rápido", "20% mais lento". */
export function diferenca(razao: number | null | undefined): { texto: string; tom: Tom } {
  if (razao == null) {
    return { texto: '—', tom: 'neutro' };
  }
  const p = Math.round((razao - 1) * 100);
  if (Math.abs(p) < 15) {
    return { texto: 'Dentro do padrão', tom: 'ok' };
  }
  return p > 0
    ? { texto: `${p}% mais lento`, tom: 'atencao' }
    : { texto: `${-p}% mais rápido`, tom: 'neutro' };
}

export const TIPO_DO_MOTIVO: Record<string, string> = {
  PARALISACAO: 'Paralisações',
  DEVOLUCAO: 'Devoluções',
  NAO_EXECUCAO: 'Não execuções',
  CANCELAMENTO: 'Cancelamentos',
};
