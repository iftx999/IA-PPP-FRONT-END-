import { Component, computed, input } from '@angular/core';
import { partesDoAlvo, type OndeDaOrdem } from './textos';

/** Onde a OS acontece: a fonte de dados só no código; o endereço fica na fonte de leitura. */
@Component({
  selector: 'aurora-alvo-da-ordem',
  template: `{{ partes().tipo }} <span class="dado">{{ partes().codigo }}</span>
    @if (partes().endereco; as endereco) {
      <span> · {{ endereco }}</span>
    }`,
})
export class AlvoDaOrdem {
  readonly ordem = input.required<OndeDaOrdem>();
  protected readonly partes = computed(() => partesDoAlvo(this.ordem()));
}
