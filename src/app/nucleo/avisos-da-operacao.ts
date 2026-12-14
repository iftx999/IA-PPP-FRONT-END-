import { httpResource } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import type { ResumoDasSugestoes, SugestaoReotimizacao } from '../api/tipos';
import { SessaoService } from './sessao';

/** Intervalo da consulta: o detector do servidor roda a cada 2 min. */
const INTERVALO_MS = 60_000;

/** Permissão de notificação do navegador; 'indisponivel' quando o navegador não oferece. */
export type PermissaoDeAviso = NotificationPermission | 'indisponivel';

/**
 * Avisos da operação de campo (ADR 0050) para quem programa OS: contador das sugestões de reotimização abertas
 * no menu, aviso na tela quando surge uma nova e, se o programador permitir, notificação do navegador (útil com a
 * Aurora em outra aba). Só avisa o que apareceu depois de abrir a Aurora; as já abertas ficam no contador.
 */
@Injectable({ providedIn: 'root' })
export class AvisosDaOperacao {
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(MatSnackBar);
  private readonly router = inject(Router);

  readonly resumo = httpResource<ResumoDasSugestoes>(() =>
    this.sessao.pode('os:programar') ? '/api/v1/operacao/sugestoes/resumo' : undefined,
  );
  readonly abertas = computed(() => (this.resumo.hasValue() ? this.resumo.value().abertas : 0));
  readonly permissao = signal<PermissaoDeAviso>(permissaoAtual());

  private vistas: Set<string> | null = null;

  constructor() {
    effect(() => {
      if (!this.resumo.hasValue()) {
        return;
      }
      const recentes = this.resumo.value().recentes;
      if (this.vistas === null) {
        this.vistas = new Set(recentes.map((s) => s.id));
        return;
      }
      const novas = recentes.filter((s) => !this.vistas!.has(s.id));
      novas.forEach((s) => this.vistas!.add(s.id));
      if (novas.length) {
        this.avisar(novas);
      }
    });
    const intervalo = setInterval(() => {
      if (this.sessao.pode('os:programar') && !this.resumo.isLoading()) {
        this.resumo.reload();
      }
    }, INTERVALO_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(intervalo));
  }

  /** Pede ao navegador para mostrar as notificações (só a partir de um clique do programador). */
  async permitirNoNavegador(): Promise<void> {
    if (typeof Notification === 'undefined') {
      return;
    }
    this.permissao.set(await Notification.requestPermission());
  }

  /** Recarrega já (ex.: depois de aceitar ou ignorar na tela). */
  atualizar(): void {
    this.resumo.reload();
  }

  private avisar(novas: SugestaoReotimizacao[]): void {
    const primeira = novas[0]!;
    const texto =
      novas.length === 1
        ? `Sugestão de reotimização: ${primeira.descricao}`
        : `${novas.length} novas sugestões de reotimização. A mais recente: ${primeira.descricao}`;
    this.avisos
      .open(texto, 'Ver', { duration: 12_000 })
      .onAction()
      .subscribe(() => void this.router.navigate(['/operacao']));
    if (this.permissao() === 'granted' && document.visibilityState !== 'visible') {
      const aviso = new Notification('Aurora · nova rota sugerida', {
        body: novas.length === 1 ? primeira.descricao : texto,
        tag: 'aurora-reotimizacao',
      });
      aviso.onclick = () => {
        window.focus();
        void this.router.navigate(['/operacao']);
        aviso.close();
      };
    }
  }
}

function permissaoAtual(): PermissaoDeAviso {
  return typeof Notification === 'undefined' ? 'indisponivel' : Notification.permission;
}
