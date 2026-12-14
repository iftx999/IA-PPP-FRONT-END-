import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import type { ImportacaoDeDebitos } from '../../api/tipos';
import { mensagemDeErro } from '../../nucleo/erro-api';
import { numero, reais } from '../../nucleo/formato';
import { MODELO_DEBITOS } from './textos';

/**
 * Débitos dos imóveis cortados (ADR 0054 do back-end): o arquivo da concessionária substitui a posição. O nome do
 * titular fica cifrado no servidor e não volta para a tela.
 */
@Component({
  selector: 'aurora-importar-debitos',
  imports: [MatButtonModule, MatDialogModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../logradouros/logradouros.scss'],
  template: `
    <h2 mat-dialog-title>Importar débitos dos imóveis</h2>
    <mat-dialog-content>
      <div class="formulario">
        <p class="nota">
          CSV (UTF-8, separado por ";") com uma linha por fatura em aberto:
          <span class="dado"
            >matricula;nome_titular;referencia;vencimento;valor;codigo_barras;pix</span
          >. O código de barras e o Pix copia-e-cola vêm do sistema da concessionária; o Pix pode
          ficar em branco (a Aurora gera um com a chave recebedora cadastrada).
        </p>
        <p class="nota">
          Cada importação <strong>substitui</strong> a anterior: imóvel que não vier no arquivo sai
          da lista (pago ou negociado). Se uma linha de uma matrícula for recusada, a matrícula
          inteira fica de fora. Todo Pix precisa ser da chave cadastrada em Administração ›
          Recebedor Pix.
        </p>
        <div class="arquivo">
          <button matButton="outlined" type="button" (click)="seletor.click()">
            <span class="material-symbols-rounded" aria-hidden="true">attach_file</span>
            {{ arquivo()?.name ?? 'Escolher arquivo' }}
          </button>
          <input
            #seletor
            type="file"
            accept=".csv,text/csv"
            hidden
            (change)="escolher($event)"
            aria-label="Arquivo dos débitos"
          />
          <button matButton type="button" (click)="baixarModelo()">Baixar modelo</button>
        </div>
        @if (resultado(); as r) {
          <div class="resultado" role="status">
            <p class="resultado-titulo">
              <span class="material-symbols-rounded" aria-hidden="true">task_alt</span>
              Importação concluída
            </p>
            <dl class="numeros">
              <div>
                <dt>Linhas</dt>
                <dd class="dado">{{ fmt.numero(r.linhas) }}</dd>
              </div>
              <div>
                <dt>Imóveis com débito</dt>
                <dd class="dado">{{ fmt.numero(r.imoveis) }}</dd>
              </div>
              <div>
                <dt>Faturas</dt>
                <dd class="dado">{{ fmt.numero(r.faturas) }}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd class="dado">{{ fmt.reais(r.total) }}</dd>
              </div>
              <div>
                <dt>Saíram da lista</dt>
                <dd class="dado">{{ fmt.numero(r.substituidos) }}</dd>
              </div>
              <div>
                <dt>Linhas recusadas</dt>
                <dd class="dado" [class.rejeitados]="r.rejeitadas">
                  {{ fmt.numero(r.rejeitadas) }}
                </dd>
              </div>
            </dl>
            @if (r.rejeicoes.length) {
              <table class="tabela-rejeicoes" aria-label="Linhas recusadas">
                <thead>
                  <tr>
                    <th scope="col">Linha</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  @for (rej of r.rejeicoes; track $index) {
                    <tr>
                      <td class="dado">{{ rej.linha }}</td>
                      <td>{{ rej.motivo }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>
        }
        @if (erro()) {
          <p class="erro" role="alert">
            <span class="material-symbols-rounded" aria-hidden="true">error</span>{{ erro() }}
          </p>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" (click)="fechar()">Fechar</button>
      <button
        matButton="filled"
        type="button"
        [disabled]="enviando() || !arquivo()"
        (click)="enviar()"
      >
        @if (enviando()) {
          <mat-spinner diameter="18" />
        }
        Importar
      </button>
    </mat-dialog-actions>
  `,
})
export class ImportarDebitos {
  private readonly http = inject(HttpClient);
  private readonly dialogo = inject(MatDialogRef<ImportarDebitos, boolean>);

  protected readonly arquivo = signal<File | null>(null);
  protected readonly resultado = signal<ImportacaoDeDebitos | null>(null);
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly fmt = { numero, reais };

  protected escolher(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    this.arquivo.set(campo.files?.[0] ?? null);
    campo.value = '';
    this.resultado.set(null);
    this.erro.set(null);
  }

  protected baixarModelo(): void {
    const url = URL.createObjectURL(
      new Blob(['﻿' + MODELO_DEBITOS], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo-debitos.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  protected async enviar(): Promise<void> {
    const arquivo = this.arquivo();
    if (!arquivo) {
      return;
    }
    const corpo = new FormData();
    corpo.append('arquivo', arquivo, arquivo.name);
    this.enviando.set(true);
    this.erro.set(null);
    try {
      this.resultado.set(
        await firstValueFrom(this.http.post<ImportacaoDeDebitos>('/api/v1/debitos', corpo)),
      );
      this.arquivo.set(null);
    } catch (falha) {
      this.erro.set(mensagemDeErro(falha));
    } finally {
      this.enviando.set(false);
    }
  }

  protected fechar(): void {
    this.dialogo.close(this.resultado() !== null);
  }
}
