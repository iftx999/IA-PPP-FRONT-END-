import { Component, type ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AlertasService } from '../nucleo/alertas';
import { AvisosDaOperacao } from '../nucleo/avisos-da-operacao';
import { CONFIGURACAO } from '../nucleo/configuracao';
import { SessaoService } from '../nucleo/sessao';
import { type Tela, recolhidasDeInicio, secoesPermitidas } from '../nucleo/telas';
import { TemaService } from '../nucleo/tema';


/** Estrutura da aplicação: barra lateral fixa + cabeçalho + conteúdo (docs/07, seções 7.4 e 7.5). */
const CHAVE_DO_MENU = 'aurora.menu';

function lerRecolhidas(): string[] | null {
  try {
    const lido: unknown = JSON.parse(localStorage.getItem(CHAVE_DO_MENU) ?? 'null');
    return Array.isArray(lido) ? lido.filter((t): t is string => typeof t === 'string') : null;
  } catch {
    return null;
  }
}

function semFiltros(url: string): string {
  return url.split(/[?#]/)[0]!;
}

@Component({
  selector: 'aurora-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatMenuModule, MatTooltipModule],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: {
    '(document:keydown.control.j)': 'abrirAssistente($event)',
    '(document:keydown.control.k)': 'abrirBusca($event)',
    '(document:keydown.escape)': 'menuAberto.set(false)',
  },
})
export class Shell {
  /** Gaveta do menu em telas estreitas (≤ 860px); fecha ao navegar e com Esc. */
  protected readonly menuAberto = signal(false);
  protected readonly tema = inject(TemaService);
  protected readonly sessao = inject(SessaoService);
  /** ADR 0027: instalação com vários clientes (tela do código da empresa). */
  protected readonly variosClientes = inject(CONFIGURACAO).escolherCliente === true;
  protected readonly alertas = inject(AlertasService);
  protected readonly avisosDaOperacao = inject(AvisosDaOperacao);
  private readonly roteador = inject(Router);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogos = inject(MatDialog);
  private readonly conteudo = viewChild.required<ElementRef<HTMLElement>>('conteudo');
  /** Tela atual, sem filtros. */
  private readonly caminho = signal(semFiltros(this.roteador.url));

  constructor() {
    this.roteador.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (!(e instanceof NavigationEnd)) {
        return;
      }
      this.menuAberto.set(false);
      const caminho = semFiltros(e.urlAfterRedirects);
      if (caminho !== this.caminho()) {
        this.caminho.set(caminho);
        // Quem usa teclado ou leitor de tela começa no conteúdo da tela nova, não no link do menu.
        this.irParaConteudo();
      }
    });
  }

  protected irParaConteudo(): void {
    this.conteudo().nativeElement.focus({ preventScroll: true });
  }

  // ----- Grupos do menu -----
  /** Escolha da pessoa, guardada no navegador; null enquanto vale o padrão. */
  private readonly recolhidas = signal<string[] | null>(lerRecolhidas());

  protected aberta(secao: { titulo: string; telas: Tela[] }): boolean {
    const recolhidas = this.recolhidas() ?? recolhidasDeInicio(this.secoes());
    // O grupo da tela atual fica sempre aberto: a pessoa vê onde está.
    return !secao.titulo || !recolhidas.includes(secao.titulo) || secao.telas.some((t) => this.caminho().startsWith(t.rota));
  }

  protected alternarSecao(secao: { titulo: string; telas: Tela[] }): void {
    const atuais = this.recolhidas() ?? recolhidasDeInicio(this.secoes());
    const novas = atuais.includes(secao.titulo)
      ? atuais.filter((t) => t !== secao.titulo)
      : [...atuais, secao.titulo];
    this.recolhidas.set(novas);
    try {
      localStorage.setItem(CHAVE_DO_MENU, JSON.stringify(novas));
    } catch {
      // Sem armazenamento, a escolha vale até recarregar.
    }
  }

  /** Ctrl+K: ir para uma tela, unidade, contrato, OS ou matrícula. */
  protected async abrirBusca(evento?: Event): Promise<void> {
    evento?.preventDefault();
    if (!this.sessao.usuario() || this.dialogos.openDialogs.length) {
      return;
    }
    // Carregada só quando usada: não pesa na abertura da Aurora.
    const { BuscaGeral } = await import('./busca-geral');
    if (!this.dialogos.openDialogs.length) {
      this.dialogos.open(BuscaGeral, { width: '640px', position: { top: '12vh' }, ariaLabel: 'Buscar' });
    }
  }

  protected async sairDeTodosOsDispositivos(): Promise<void> {
    if (!(await this.sessao.sairDeTodosOsDispositivos())) {
      this.avisos.open('Não foi possível encerrar as sessões agora. Tente de novo em instantes.', 'Fechar', {
        duration: 8000,
      });
    }
  }

  /** Ctrl+J abre o assistente (doc 05, 5.9). */
  protected abrirAssistente(evento?: Event): void {
    evento?.preventDefault();
    if (this.sessao.pode('assistente:usar')) {
      void this.roteador.navigate(['/assistente']);
    }
  }

  /** Doc 08, 8.4: só as telas que o perfil permite abrir. */
  protected readonly secoes = computed(() => secoesPermitidas(this.sessao.usuario()?.permissoes ?? []));
}
