import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

/** Carga que falhou: diz o que não veio e oferece tentar de novo (sem isso, a tela ficaria carregando para sempre). */
@Component({
  selector: 'aurora-falha',
  imports: [MatButtonModule],
  template: `
    <section class="cartao" role="alert">
      <span class="material-symbols-rounded" aria-hidden="true">cloud_off</span>
      <p>{{ texto() }} Confira a conexão e tente de novo.</p>
      <button matButton="outlined" type="button" (click)="tentar.emit()">
        <span class="material-symbols-rounded" aria-hidden="true">refresh</span> Tentar de novo
      </button>
    </section>
  `,
  styles: `
    section {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
    }
    section > .material-symbols-rounded {
      font-size: 28px;
      color: var(--warn);
    }
    p {
      flex: 1 1 240px;
      margin: 0;
    }
  `,
})
export class Falha {
  readonly texto = input.required<string>();
  readonly tentar = output<void>();
}
