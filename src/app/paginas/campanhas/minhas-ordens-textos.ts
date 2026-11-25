import type { OrdemServico, Prioridade } from '../../api/tipos';
import { paraIso } from '../../nucleo/datas';
import { data, dataEHora } from '../../nucleo/formato';
import { semAcento } from '../../nucleo/unidades-arvore';
import { alvoDaOrdem } from './textos';

/** Textos e regras da tela Minhas OS, sem estado. */

export interface GrupoDeOrdens {
  titulo: string;
  tom: 'perigo' | 'destaque' | 'neutro';
  ordens: OrdemServico[];
}

/**
 * O que a equipe tem para fazer, na ordem em que deve olhar: o que já começou, o que está atrasado, o de hoje e os
 * próximos dias. Dentro de cada grupo vale a ordem do servidor (rota, prioridade e prazo).
 */
export function gruposParaFazer(ordens: readonly OrdemServico[], agora: Date): GrupoDeOrdens[] {
  const hoje = paraIso(agora)!;
  const andamento: OrdemServico[] = [];
  const atrasadas: OrdemServico[] = [];
  const deHoje: OrdemServico[] = [];
  const proximas: OrdemServico[] = [];
  for (const o of ordens) {
    const dia = o.dataProgramada ?? hoje;
    if (o.status === 'EM_EXECUCAO' || o.status === 'PARALISADA') {
      andamento.push(o);
    } else if (o.atrasada || dia < hoje) {
      atrasadas.push(o);
    } else if (dia === hoje) {
      deHoje.push(o);
    } else {
      proximas.push(o);
    }
  }
  const grupos: GrupoDeOrdens[] = [
    { titulo: 'Em andamento', tom: 'destaque', ordens: andamento },
    { titulo: 'Atrasadas', tom: 'perigo', ordens: atrasadas },
    { titulo: 'Hoje', tom: 'destaque', ordens: deHoje },
    { titulo: 'Próximos dias', tom: 'neutro', ordens: proximas },
  ];
  return grupos.filter((g) => g.ordens.length > 0);
}

/** Prazo em palavras: "Prazo hoje às 23:59", "Prazo amanhã", "Venceu ontem", "Prazo em 28/11/2026". */
export function prazoEmPalavras(iso: string, agora: Date): { texto: string; vencido: boolean } {
  const prazo = new Date(iso);
  const dias = Math.round(
    (inicioDoDia(prazo).getTime() - inicioDoDia(agora).getTime()) / 86_400_000,
  );
  const hora = prazo.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const vencido = prazo.getTime() < agora.getTime();
  if (vencido) {
    const quando = dias === 0 ? `hoje às ${hora}` : dias === -1 ? 'ontem' : `há ${-dias} dias`;
    return { texto: `Venceu ${quando}`, vencido };
  }
  const quando =
    dias === 0
      ? `hoje às ${hora}`
      : dias === 1
        ? `amanhã${hora === '23:59' ? '' : ` às ${hora}`}`
        : `em ${data(iso)}`;
  return { texto: `Prazo ${quando}`, vencido };
}

function inicioDoDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Da mais recente para a mais antiga, só as que combinam com a busca (número, serviço, endereço ou matrícula). */
export function concluidasFiltradas(
  ordens: readonly OrdemServico[],
  busca: string,
): OrdemServico[] {
  const t = semAcento(busca.trim());
  return ordens
    .filter((o) => !t || semAcento(`${o.numero} ${o.servicoNome} ${alvoDaOrdem(o)}`).includes(t))
    .sort((a, b) => (b.movimentadaEm ?? '').localeCompare(a.movimentadaEm ?? ''));
}

/** Só a hora; o dia já está no título do grupo. */
export function horaDe(iso: string | null | undefined): string {
  return iso ? dataEHora(iso).split(', ').at(-1)! : '—';
}

/** Cor do número da OS, na lista e no mapa. */
export const COR_DA_PRIORIDADE: Record<Prioridade, string> = {
  EMERGENCIAL: '--danger',
  ALTA: '--danger',
  MEDIA: '--warn',
  BAIXA: '--neutral',
};
