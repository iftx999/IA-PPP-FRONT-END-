import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AlertasService } from '../nucleo/alertas';
import { AvisosDaOperacao } from '../nucleo/avisos-da-operacao';
import { CONFIGURACAO } from '../nucleo/configuracao';
import { SessaoService } from '../nucleo/sessao';
import { secoesPermitidas } from '../nucleo/telas';
import { TemaService } from '../nucleo/tema';


/** Estrutura da aplicação: barra lateral fixa + cabeçalho + conteúdo (docs/07, seções 7.4 e 7.5). */
@Component({
  selector: 'aurora-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatMenuModule, MatTooltipModule],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: {
    '(document:keydown.control.j)': 'abrirAssistente($event)',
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

  constructor() {
    this.roteador.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationEnd) this.menuAberto.set(false);
    });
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
    void this.roteador.navigate(['/assistente']);
  }

  /** Doc 08, 8.4: só as telas que o perfil permite abrir. */
  protected readonly secoes = computed(() => secoesPermitidas(this.sessao.usuario()?.permissoes ?? []));
}
