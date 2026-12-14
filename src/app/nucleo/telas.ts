import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao';

/**
 * Telas da barra lateral e a permissão que cada uma exige (doc 08, 8.4). O menu mostra só o que a pessoa pode abrir,
 * e a entrada leva à primeira tela permitida (ex.: o perfil Auditor não cai num Painel sem acesso).
 */
export interface Tela {
  rota: string;
  rotulo: string;
  /** Material Symbols. */
  icone: string;
  permissao: string;
}

export const SECOES: { titulo: string; telas: Tela[] }[] = [
  {
    // Sem título: a página inicial de quem programa fica solta no topo do menu.
    titulo: '',
    telas: [
      {
        rota: '/inicio',
        rotulo: 'Início',
        icone: 'home',
        permissao: 'os:programar',
      },
    ],
  },
  {
    titulo: 'Adesão',
    telas: [
      { rota: '/painel', rotulo: 'Painel', icone: 'monitoring', permissao: 'indicador:ler' },
      { rota: '/metas', rotulo: 'Metas', icone: 'flag', permissao: 'indicador:ler' },
      {
        rota: '/sem-ligacao',
        rotulo: 'Sem ligação',
        icone: 'link_off',
        permissao: 'indicador:ler',
      },
      { rota: '/mapa', rotulo: 'Mapa', icone: 'map', permissao: 'indicador:ler' },
      { rota: '/alertas', rotulo: 'Alertas', icone: 'notifications', permissao: 'indicador:ler' },
    ],
  },
  {
    titulo: 'Contrato',
    telas: [
      { rota: '/contratos', rotulo: 'Contratos', icone: 'description', permissao: 'contrato:ler' },
      { rota: '/simulador', rotulo: 'Simulador', icone: 'calculate', permissao: 'indicador:ler' },
      {
        rota: '/assistente',
        rotulo: 'Assistente',
        icone: 'auto_awesome',
        permissao: 'assistente:usar',
      },
    ],
  },
  {
    // Ordem do dia a dia de quem programa: montar as OS, calcular as rotas, acompanhar.
    titulo: 'Operação de campo',
    telas: [
      {
        rota: '/ordens',
        rotulo: 'Programação de OS',
        icone: 'assignment',
        permissao: 'os:programar',
      },
      { rota: '/roteirizacao', rotulo: 'Roteirização', icone: 'route', permissao: 'os:programar' },
      {
        rota: '/operacao',
        rotulo: 'Operação do dia',
        icone: 'local_shipping',
        permissao: 'os:programar',
      },
      {
        rota: '/campanhas',
        rotulo: 'Campanhas',
        icone: 'campaign',
        permissao: 'campanha:gerenciar',
      },
    ],
  },
  {
    // O que se configura uma vez e muda pouco.
    titulo: 'Cadastros de campo',
    telas: [
      {
        rota: '/servicos',
        rotulo: 'Catálogo de serviços',
        icone: 'home_repair_service',
        permissao: 'servico:gerenciar',
      },
      {
        rota: '/logradouros',
        rotulo: 'Logradouros',
        icone: 'signpost',
        permissao: 'logradouro:gerenciar',
      },
      {
        rota: '/debitos',
        rotulo: 'Débitos dos imóveis',
        icone: 'receipt_long',
        permissao: 'debito:importar',
      },
      { rota: '/equipes', rotulo: 'Equipes', icone: 'groups', permissao: 'campanha:gerenciar' },
      {
        rota: '/celulares',
        rotulo: 'Celulares do app',
        icone: 'smartphone',
        permissao: 'dispositivo:gerenciar',
      },
    ],
  },
  {
    // Tela de quem executa; separada das telas de gestão.
    titulo: 'Equipe de campo',
    telas: [
      {
        rota: '/minhas-ordens',
        rotulo: 'Minhas OS',
        icone: 'assignment_ind',
        permissao: 'os:executar',
      },
    ],
  },
  {
    titulo: 'Administração',
    telas: [
      {
        rota: '/admin/unidades',
        rotulo: 'Unidades',
        icone: 'account_tree',
        permissao: 'unidade:ler',
      },
      {
        rota: '/admin/usuarios',
        rotulo: 'Usuários',
        icone: 'person',
        permissao: 'usuario:gerenciar',
      },
      { rota: '/admin/perfis', rotulo: 'Perfis', icone: 'badge', permissao: 'usuario:gerenciar' },
      {
        rota: '/admin/auditoria',
        rotulo: 'Auditoria',
        icone: 'history',
        permissao: 'auditoria:ler',
      },
      {
        rota: '/admin/titular',
        rotulo: 'Atendimento ao titular',
        icone: 'privacy_tip',
        permissao: 'titular:atender',
      },
      {
        rota: '/admin/recebedor-pix',
        rotulo: 'Recebedor Pix',
        icone: 'qr_code_2',
        permissao: 'recebedor:gerenciar',
      },
      {
        rota: '/admin/integracoes',
        rotulo: 'Integrações',
        icone: 'sync_alt',
        permissao: 'integracao:gerenciar',
      },
    ],
  },
];

/**
 * Grupos que começam recolhidos para quem tem muitas telas: são cadastros de uso raro, e o menu inteiro não cabe num
 * notebook. Quem abre um grupo o encontra aberto da próxima vez.
 */
export const RECOLHIDAS_DE_INICIO = ['Cadastros de campo', 'Administração'];
const CABEM_NO_MENU = 14;

export function recolhidasDeInicio(secoes: readonly { titulo: string; telas: Tela[] }[]): string[] {
  const telas = secoes.reduce((n, s) => n + s.telas.length, 0);
  return telas > CABEM_NO_MENU ? RECOLHIDAS_DE_INICIO : [];
}

/** Seções com só as telas permitidas; seção vazia some. */
export function secoesPermitidas(
  permissoes: readonly string[],
): { titulo: string; telas: Tela[] }[] {
  return SECOES.map((s) => ({
    titulo: s.titulo,
    telas: s.telas.filter((t) => permissoes.includes(t.permissao)),
  })).filter((s) => s.telas.length > 0);
}

/**
 * Tela de entrada: o Início para quem programa OS, o Painel para quem acompanha a adesão; senão, a primeira permitida. Sem nenhuma, o Painel (que
 * explica a falta de acesso).
 */
export function telaInicial(permissoes: readonly string[]): string {
  return secoesPermitidas(permissoes)[0]?.telas[0]?.rota ?? '/painel';
}

/** Rota vazia: leva à tela inicial do perfil. */
export const irParaTelaInicial: CanActivateFn = async () => {
  // inject() só vale antes do primeiro await.
  const sessao = inject(SessaoService);
  const roteador = inject(Router);
  const usuario = await sessao.aguardarUsuario();
  return roteador.parseUrl(telaInicial(usuario?.permissoes ?? ['indicador:ler']));
};
