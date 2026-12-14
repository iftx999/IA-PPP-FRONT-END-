import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import type { ImportacaoDeContatos } from '../../api/tipos';
import { mensagemDeErro } from '../../nucleo/erro-api';
import { numero } from '../../nucleo/formato';

const MODELO = 'matricula;telefone\n1000010;(19) 99876-5432\n1000011;\n';

/**
 * Celulares dos imóveis para o "Estou chegando" do app (ADR 0052). O arquivo vem da
 * concessionária; o número fica cifrado no servidor e nunca volta para a tela.
 */
@Component({
  selector: 'aurora-importar-contatos',
  imports: [MatButtonModule, MatDialogModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./logradouros.scss'],
  template: `
    <h2 mat-dialog-title>Importar celulares dos imóveis</h2>
    <mat-dialog-content>
      <div class="formulario">
        <p class="nota">
          CSV (UTF-8, separado por ";" ou ",") com <span class="dado">matricula;telefone</span>,
          vindo da concessionária. Só celulares com DDD (o aviso é por SMS) e só imóveis com
          endereço importado. Telefone em branco tira o imóvel do aviso. O número fica cifrado e não
          aparece em nenhuma tela; o morador recebe só o aviso de que a equipe está a caminho.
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
            aria-label="Arquivo dos celulares"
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
                <dd class="dado">{{ fmt(r.linhas) }}</dd>
              </div>
              <div>
                <dt>Gravados</dt>
                <dd class="dado">{{ fmt(r.gravados) }}</dd>
              </div>
              <div>
                <dt>Tirados do aviso</dt>
                <dd class="dado">{{ fmt(r.removidos) }}</dd>
              </div>
              <div>
                <dt>Recusados</dt>
                <dd class="dado" [class.rejeitados]="r.rejeitados">{{ fmt(r.rejeitados) }}</dd>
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
export class ImportarContatos {
  private readonly http = inject(HttpClient);
  private readonly dialogo = inject(MatDialogRef<ImportarContatos, boolean>);

  protected readonly arquivo = signal<File | null>(null);
  protected readonly resultado = signal<ImportacaoDeContatos | null>(null);
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly fmt = numero;

  protected escolher(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    this.arquivo.set(campo.files?.[0] ?? null);
    campo.value = '';
    this.resultado.set(null);
    this.erro.set(null);
  }

  protected baixarModelo(): void {
    const url = URL.createObjectURL(new Blob(['﻿' + MODELO], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo-celulares.csv';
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
        await firstValueFrom(
          this.http.post<ImportacaoDeContatos>('/api/v1/contatos-dos-imoveis', corpo),
        ),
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
