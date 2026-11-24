import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export interface DadosConfirmacao {
  titulo: string;
  texto: string;
  /** Verbo da ação confirmada ("Descartar", "Sair sem salvar"). */
  confirmar: string;
  /** Saída segura, que recebe o foco ao abrir. */
  voltar: string;
}

/** Pergunta de sim ou não antes de uma ação que perde trabalho; fechar equivale a voltar. */
@Component({
  selector: 'aurora-confirmacao',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>
    <mat-dialog-content>{{ dados.texto }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" [mat-dialog-close]="true">{{ dados.confirmar }}</button>
      <button matButton="filled" type="button" [mat-dialog-close]="false" cdkFocusInitial>
        {{ dados.voltar }}
      </button>
    </mat-dialog-actions>
  `,
})
export class Confirmacao {
  protected readonly dados = inject<DadosConfirmacao>(MAT_DIALOG_DATA);
}
