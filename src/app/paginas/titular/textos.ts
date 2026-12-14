import type { RelatorioDoTitular } from '../../api/tipos';
import { reais } from '../../nucleo/formato';
import type { Tom } from '../../ui/selo';

type Endereco = NonNullable<RelatorioDoTitular['endereco']>;

/** "Rua das Flores, 10 – Fundos – Centro". */
export function enderecoPorExtenso(e: Endereco): string {
  const rua = [e.tipo, e.logradouro].filter(Boolean).join(' ');
  const numero = e.numero ? `${rua}, ${e.numero}` : `${rua}, s/n`;
  return [numero, e.complemento, e.bairro].filter(Boolean).join(' – ');
}

const STATUS: Record<string, { texto: string; tom: Tom }> = {
  PLANEJADA: { texto: 'Planejada', tom: 'neutro' },
  PROGRAMADA: { texto: 'Programada', tom: 'atencao' },
  EM_EXECUCAO: { texto: 'Em execução', tom: 'atencao' },
  PARALISADA: { texto: 'Paralisada', tom: 'perigo' },
  DEVOLVIDA: { texto: 'Devolvida', tom: 'perigo' },
  ENCERRADA: { texto: 'Encerrada', tom: 'ok' },
  CANCELADA: { texto: 'Cancelada', tom: 'neutro' },
};

export function rotuloDaOrdem(status: string): { texto: string; tom: Tom } {
  return STATUS[status] ?? { texto: status, tom: 'neutro' };
}

const SITUACAO_DO_IMOVEL: Record<string, { texto: string; tom: Tom }> = {
  LIGADO: { texto: 'Ligado', tom: 'ok' },
  FACTIVEL: { texto: 'Factível', tom: 'atencao' },
  CORTADO: { texto: 'Cortado', tom: 'perigo' },
  POTENCIAL: { texto: 'Potencial', tom: 'neutro' },
};

/** Situação do imóvel na carga mensal (RN-01). */
export function rotuloDaSituacao(situacao: string): { texto: string; tom: Tom } {
  return SITUACAO_DO_IMOVEL[situacao] ?? { texto: situacao, tom: 'neutro' };
}

const AVISO: Record<string, string> = {
  ENVIADO: 'SMS enviado',
  REGISTRADO: 'Registrado, sem envio de SMS',
  FALHOU: 'Falhou, não enviado',
};

export function rotuloDoAviso(situacao: string): string {
  return AVISO[situacao] ?? situacao;
}

export function tamanhoDoArquivo(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

/** Linhas do quadro "O que a Aurora guarda", na ordem do relatório. */
export function resumoDoRelatorio(r: RelatorioDoTitular): { rotulo: string; valor: string }[] {
  const fotos = r.ordens.reduce((n, o) => n + o.fotos.length, 0);
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  return [
    { rotulo: 'Situação mensal', valor: plural(r.situacoes.length, 'competência', 'competências') },
    { rotulo: 'Ponto no mapa', valor: r.localizacao ? 'Sim' : 'Não' },
    { rotulo: 'Endereço', valor: r.endereco ? 'Sim' : 'Não' },
    { rotulo: 'Celular', valor: r.contato ? `Final ${r.contato.finalTelefone}` : 'Não' },
    { rotulo: 'Ordens de serviço', valor: plural(r.ordens.length, 'ordem', 'ordens') },
    { rotulo: 'Fotos do imóvel', valor: plural(fotos, 'foto', 'fotos') },
    { rotulo: 'Avisos por SMS', valor: plural(r.avisosDeChegada.length, 'aviso', 'avisos') },
    { rotulo: 'Débito', valor: r.debito ? reais(r.debito.total) : 'Não' },
  ];
}
