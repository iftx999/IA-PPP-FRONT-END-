import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  MatAutocompleteModule,
  type MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import type { Contrato, Unidade } from '../api/tipos';
import { SessaoService } from '../nucleo/sessao';
import { secoesPermitidas } from '../nucleo/telas';
import { arvoreDeUnidades } from '../nucleo/unidades-arvore';
import { type Destino, buscarDestinos } from './destinos';

/** Busca geral (Ctrl+K): digitar, escolher com as setas e Enter. Só mostra o que o perfil pode abrir. */
@Component({
  selector: 'aurora-busca-geral',
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <mat-dialog-content data-sem-rascunho>
      <mat-form-field class="campo" subscriptSizing="dynamic">
        <span matPrefix class="material-symbols-rounded prefixo" aria-hidden="true">search</span>
        <input
          matInput
          [formControl]="termo"
          [matAutocomplete]="lista"
          placeholder="Tela, unidade, contrato, OS ou matrícula"
          aria-label="Buscar em toda a Aurora"
          cdkFocusInitial
        />
        <mat-autocomplete
          #lista="matAutocomplete"
          autoActiveFirstOption
          [displayWith]="semTexto"
          (optionSelected)="ir($event)"
        >
          @for (g of grupos(); track g.titulo) {
            <mat-optgroup [label]="g.titulo">
              @for (d of g.destinos; track d.titulo + d.rota) {
                <mat-option [value]="d">
                  <span class="material-symbols-rounded opcao-icone" aria-hidden="true">{{
                    d.icone
                  }}</span>
                  {{ d.titulo }}
                  @if (d.detalhe) {
                    <span class="detalhe">· {{ d.detalhe }}</span>
                  }
                </mat-option>
              }
            </mat-optgroup>
          }
        </mat-autocomplete>
      </mat-form-field>
      @if (vazio()) {
        <p class="nota" role="status">Nada encontrado para “{{ texto() }}”.</p>
      } @else {
        <p class="nota">Setas para escolher, Enter para abrir, Esc para fechar.</p>
      }
    </mat-dialog-content>
  `,
  styles: `
    .campo {
      width: 100%;
    }
    .prefixo {
      margin: 0 4px 0 10px;
      color: var(--text-3);
    }
    .opcao-icone {
      margin-right: 10px;
      color: var(--text-3);
    }
    .detalhe {
      color: var(--text-3);
    }
    .nota {
      margin: var(--space-2) 0 0;
      color: var(--text-2);
      font-size: var(--fs-small);
    }
  `,
})
export class BuscaGeral {
  private readonly roteador = inject(Router);
  private readonly dialogo = inject(MatDialogRef<BuscaGeral>);
  private readonly sessao = inject(SessaoService);

  private readonly unidades = httpResource<Unidade[]>(() =>
    this.sessao.pode('unidade:ler') && this.sessao.pode('indicador:ler')
      ? '/api/v1/unidades'
      : undefined,
  );
  private readonly contratos = httpResource<Contrato[]>(() =>
    this.sessao.pode('contrato:ler') ? '/api/v1/contratos' : undefined,
  );

  protected readonly termo = new FormControl<string | Destino>('', { nonNullable: true });
  private readonly digitado = toSignal(this.termo.valueChanges, { initialValue: '' });
  protected readonly texto = computed(() => {
    const v = this.digitado();
    return typeof v === 'string' ? v.trim() : '';
  });
  protected readonly grupos = computed(() =>
    buscarDestinos(this.texto(), {
      permissoes: this.sessao.usuario()?.permissoes ?? [],
      telas: secoesPermitidas(this.sessao.usuario()?.permissoes ?? []),
      unidades: this.unidades.hasValue() ? arvoreDeUnidades(this.unidades.value()) : [],
      contratos: this.contratos.hasValue() ? this.contratos.value() : [],
    }),
  );
  protected readonly vazio = computed(() => this.texto() !== '' && this.grupos().length === 0);
  protected readonly semTexto = () => '';

  protected ir(evento: MatAutocompleteSelectedEvent): void {
    const destino = evento.option.value as Destino;
    this.dialogo.close();
    void this.roteador.navigate([destino.rota], { queryParams: destino.filtros ?? {} });
  }
}
