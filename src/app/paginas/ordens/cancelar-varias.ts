import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import type {
  MotivoDaOrdem,
  OrdemServico,
  PedidoCancelamento,
  ResultadoCancelamento,
} from '../../api/tipos';
import { mensagemDeErro } from '../../nucleo/erro-api';
import { numero } from '../../nucleo/formato';
import { motivosDeTodas } from '../campanhas/textos';

export interface DadosCancelamento {
  ordens: readonly OrdemServico[];
  motivos: readonly MotivoDaOrdem[];
}

/** Cancela as OS marcadas com um motivo só (RN-22): valem os motivos que servem para todos os serviços delas. */
@Component({
  selector: 'aurora-cancelar-varias',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>Cancelar {{ quantas }} OS</h2>
    <mat-dialog-content>
      <form id="form-cancelar" [formGroup]="form" (ngSubmit)="salvar()" class="formulario">
        <p class="nota">
          As OS saem da programação e não podem ser reabertas. As que a equipe já começou ficam como
          estão.
        </p>
        <mat-form-field>
          <mat-label>Motivo</mat-label>
          <mat-select formControlName="motivoId">
            @for (m of motivos; track m.id) {
              <mat-option [value]="m.id">{{ m.nome }}</mat-option>
            }
          </mat-select>
          <mat-error>Escolha o motivo.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Observação {{ exigeObservacao() ? '' : '(opcional)' }}</mat-label>
          <textarea matInput formControlName="observacao" rows="3" maxlength="500"></textarea>
          <mat-hint>Vale para todas.</mat-hint>
        </mat-form-field>
        @if (erro()) {
          <p class="erro" role="alert">
            <span class="material-symbols-rounded" aria-hidden="true">error</span>{{ erro() }}
          </p>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Voltar</button>
      <button
        matButton="filled"
        type="submit"
        class="perigo"
        form="form-cancelar"
        [disabled]="salvando()"
      >
        @if (salvando()) {
          <mat-spinner diameter="18" />
        }
        Cancelar {{ quantas }} OS
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .nota {
      margin: 0;
      color: var(--text-2);
      font-size: var(--fs-small);
    }
  `,
})
export class CancelarVariasDialogo {
  private readonly dados = inject<DadosCancelamento>(MAT_DIALOG_DATA);
  private readonly http = inject(HttpClient);
  private readonly referencia = inject(MatDialogRef<CancelarVariasDialogo, ResultadoCancelamento>);

  protected readonly quantas = numero(this.dados.ordens.length);
  protected readonly motivos = motivosDeTodas(
    this.dados.motivos,
    'CANCELAMENTO',
    this.dados.ordens.map((o) => o.servicoId),
  );
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly form = new FormGroup({
    motivoId: new FormControl<string | null>(null, Validators.required),
    observacao: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
  });
  private readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  protected readonly exigeObservacao = computed(
    () => !!this.motivos.find((m) => m.id === this.valores().motivoId)?.exigeObservacao,
  );

  protected async salvar(): Promise<void> {
    const v = this.form.getRawValue();
    if (!v.motivoId) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.exigeObservacao() && !v.observacao.trim()) {
      this.erro.set('Descreva o motivo na observação.');
      return;
    }
    const pedido: PedidoCancelamento = {
      ordens: this.dados.ordens.map((o) => o.id),
      motivoId: v.motivoId,
      observacao: v.observacao.trim() || null,
    };
    this.salvando.set(true);
    this.erro.set(null);
    try {
      this.referencia.close(
        await firstValueFrom(
          this.http.post<ResultadoCancelamento>('/api/v1/ordens/cancelar', pedido),
        ),
      );
    } catch (falha) {
      this.erro.set(mensagemDeErro(falha));
    } finally {
      this.salvando.set(false);
    }
  }
}
