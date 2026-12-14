import { HttpClient, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { RecebedorPix, RecebedorPixPedido, TipoChavePix, Unidade } from '../../api/tipos';
import { mensagemDeErro } from '../../nucleo/erro-api';
import { dataEHora } from '../../nucleo/formato';
import { SessaoService } from '../../nucleo/sessao';
import { arvoreDeUnidades } from '../../nucleo/unidades-arvore';
import { Confirmacao, type DadosConfirmacao } from '../../ui/confirmacao';
import { Falha } from '../../ui/falha';
import { TIPOS_DE_CHAVE, chaveFormatada, rotuloDoTipo } from './textos';

/**
 * Chave Pix recebedora da empresa (ADR 0054 do back-end), por unidade: vale para ela e as de baixo. Confere os Pix
 * do arquivo de débitos (um arquivo adulterado não leva o pagamento para outra conta) e gera o Pix das faturas que
 * vêm sem ele. Cada troca fica na auditoria.
 */
@Component({
  selector: 'aurora-recebedor-pix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Falha,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  styleUrls: ['../campanhas/campanhas.scss', '../logradouros/logradouros.scss'],
  styles: `
    .formulario-recebedor {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 0 var(--space-4);
    }
    .botoes {
      display: flex;
      gap: var(--space-2);
      justify-content: flex-end;
    }
    td.acoes-linha {
      white-space: nowrap;
      text-align: right;
    }
  `,
  template: `
    <header class="cabecalho">
      <div class="titulo">
        <span class="rotulo">Administração</span>
        <h1>Recebedor Pix</h1>
        <p class="orientacao">
          A chave Pix da empresa que recebe os débitos impressos no campo. Vale para a unidade
          escolhida e para as de baixo dela. Todo Pix do arquivo de débitos precisa ser desta chave
          (ou, no Pix dinâmico, do domínio do PSP informado); a fatura que vier sem Pix ganha um
          gerado com ela.
        </p>
      </div>
    </header>

    @if (!sessao.usuario()) {
      <div class="esqueleto" role="status" aria-busy="true" aria-label="Carregando"></div>
    } @else if (!podeGerir()) {
      <section class="cartao aviso" role="alert">
        <p class="rotulo">Sem acesso</p>
        <p>Seu perfil não permite cadastrar a chave recebedora.</p>
      </section>
    } @else {
      <section class="cartao" aria-label="Cadastrar chave">
        <h2>{{ editando() ? 'Alterar chave' : 'Cadastrar chave' }}</h2>
        <form [formGroup]="form" (ngSubmit)="salvar()">
          <div class="formulario-recebedor">
            <mat-form-field>
              <mat-label>Unidade</mat-label>
              <mat-select formControlName="unidadeId">
                @for (u of unidades(); track u.id) {
                  <mat-option [value]="u.id">{{ u.caminho }}</mat-option>
                }
              </mat-select>
              <mat-hint>Em geral a concessão.</mat-hint>
              <mat-error>Escolha a unidade.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Tipo de chave</mat-label>
              <mat-select formControlName="tipoChave">
                @for (t of tipos; track t.valor) {
                  <mat-option [value]="t.valor">{{ t.rotulo }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Chave</mat-label>
              <input matInput formControlName="chave" maxlength="100" autocomplete="off" />
              <mat-hint>Ex.: {{ exemplo() }}</mat-hint>
              <mat-error>Informe a chave.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Nome do recebedor</mat-label>
              <input matInput formControlName="nome" maxlength="60" autocomplete="off" />
              <mat-hint>Como aparece no app do banco (até 25 letras, sem acento).</mat-hint>
              <mat-error>Informe o nome.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Cidade do recebedor</mat-label>
              <input matInput formControlName="cidade" maxlength="60" autocomplete="off" />
              <mat-error>Informe a cidade.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Domínio do PSP (Pix dinâmico)</mat-label>
              <input matInput formControlName="dominioPsp" maxlength="120" autocomplete="off" />
              <mat-hint>Opcional. Ex.: pix.banco.com.br</mat-hint>
            </mat-form-field>
          </div>
          @if (erro()) {
            <p class="erro" role="alert">
              <span class="material-symbols-rounded" aria-hidden="true">error</span>{{ erro() }}
            </p>
          }
          <div class="botoes">
            @if (editando()) {
              <button matButton type="button" (click)="limpar()">Cancelar</button>
            }
            <button matButton="filled" type="submit" [disabled]="salvando()">
              @if (salvando()) {
                <mat-spinner diameter="18" />
              }
              Salvar
            </button>
          </div>
        </form>
      </section>

      @if (lista.error()) {
        <aurora-falha texto="Não foi possível carregar as chaves." (tentar)="lista.reload()" />
      } @else if (lista.hasValue()) {
        @if (lista.value().length) {
          <section class="cartao tabela" aria-label="Chaves cadastradas">
            <table>
              <thead>
                <tr>
                  <th scope="col">Unidade</th>
                  <th scope="col">Chave</th>
                  <th scope="col">Recebedor</th>
                  <th scope="col">PSP</th>
                  <th scope="col">Atualizada em</th>
                  <th scope="col"><span class="cdk-visually-hidden">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                @for (r of lista.value(); track r.unidadeId) {
                  <tr>
                    <td>{{ r.unidadeNome }}</td>
                    <td>
                      {{ rotuloDoTipo(r.tipoChave) }}
                      <span class="dado">{{ chaveFormatada(r.tipoChave, r.chave) }}</span>
                    </td>
                    <td>{{ r.nome }} · {{ r.cidade }}</td>
                    <td>{{ r.dominioPsp ?? '—' }}</td>
                    <td>{{ fmt.dataEHora(r.atualizadoEm) }}</td>
                    <td class="acoes-linha">
                      <button
                        matButton
                        type="button"
                        (click)="editar(r)"
                        [attr.aria-label]="'Alterar a chave de ' + r.unidadeNome"
                      >
                        Alterar
                      </button>
                      <button
                        matButton
                        type="button"
                        (click)="remover(r)"
                        [attr.aria-label]="'Remover a chave de ' + r.unidadeNome"
                      >
                        Remover
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        } @else {
          <section class="cartao vazio" role="status">
            <p>
              Nenhuma chave cadastrada. Sem ela, arquivos de débito com Pix são recusados e o
              comprovante sai só com o código de barras.
            </p>
          </section>
        }
      } @else {
        <div class="esqueleto" role="status" aria-busy="true" aria-label="Carregando chaves"></div>
      }
    }
  `,
})
export class RecebedorPixPagina {
  private readonly http = inject(HttpClient);
  private readonly dialogos = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  protected readonly sessao = inject(SessaoService);

  protected readonly podeGerir = computed(() => this.sessao.pode('recebedor:gerenciar'));
  protected readonly fmt = { dataEHora };
  protected readonly tipos = TIPOS_DE_CHAVE;
  protected readonly rotuloDoTipo = rotuloDoTipo;
  protected readonly chaveFormatada = chaveFormatada;

  protected readonly lista = httpResource<RecebedorPix[]>(() =>
    this.podeGerir() ? '/api/v1/recebedores-pix' : undefined,
  );
  private readonly dadosUnidades = httpResource<Unidade[]>(() =>
    this.podeGerir() && this.sessao.pode('unidade:ler') ? '/api/v1/unidades' : undefined,
  );
  protected readonly unidades = computed(() =>
    this.dadosUnidades.hasValue() ? arvoreDeUnidades(this.dadosUnidades.value()) : [],
  );

  protected readonly form = new FormGroup({
    unidadeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    tipoChave: new FormControl<TipoChavePix>('CNPJ', { nonNullable: true }),
    chave: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    nome: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    cidade: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    dominioPsp: new FormControl('', { nonNullable: true }),
  });

  private readonly tipoEscolhido = signal<TipoChavePix>('CNPJ');
  protected readonly exemplo = computed(
    () => TIPOS_DE_CHAVE.find((t) => t.valor === this.tipoEscolhido())?.exemplo ?? '',
  );
  protected readonly editando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    this.form.controls.tipoChave.valueChanges.subscribe((t) => this.tipoEscolhido.set(t));
  }

  protected editar(r: RecebedorPix): void {
    this.form.setValue({
      unidadeId: r.unidadeId,
      tipoChave: r.tipoChave,
      chave: chaveFormatada(r.tipoChave, r.chave),
      nome: r.nome,
      cidade: r.cidade,
      dominioPsp: r.dominioPsp ?? '',
    });
    this.form.controls.unidadeId.disable();
    this.editando.set(true);
    this.erro.set(null);
  }

  protected limpar(): void {
    this.form.reset();
    this.form.controls.unidadeId.enable();
    this.editando.set(false);
    this.erro.set(null);
  }

  protected async salvar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const pedido: RecebedorPixPedido = {
      tipoChave: v.tipoChave,
      chave: v.chave.trim(),
      nome: v.nome.trim(),
      cidade: v.cidade.trim(),
      dominioPsp: v.dominioPsp.trim() || null,
    };
    this.salvando.set(true);
    this.erro.set(null);
    try {
      await firstValueFrom(
        this.http.put<RecebedorPix>(`/api/v1/recebedores-pix/${v.unidadeId}`, pedido),
      );
      this.avisos.open('Chave recebedora salva.', 'OK', { duration: 4000 });
      this.limpar();
      this.lista.reload();
    } catch (falha) {
      this.erro.set(mensagemDeErro(falha));
    } finally {
      this.salvando.set(false);
    }
  }

  protected remover(r: RecebedorPix): void {
    const dados: DadosConfirmacao = {
      titulo: 'Remover a chave recebedora?',
      texto: `Sem chave em ${r.unidadeNome} (nem numa unidade acima), arquivos de débito com Pix serão recusados e o comprovante sairá só com o código de barras.`,
      confirmar: 'Remover',
      voltar: 'Manter',
    };
    this.dialogos
      .open(Confirmacao, { data: dados })
      .afterClosed()
      .subscribe(async (confirmou) => {
        if (!confirmou) {
          return;
        }
        try {
          await firstValueFrom(this.http.delete(`/api/v1/recebedores-pix/${r.unidadeId}`));
          this.avisos.open('Chave removida.', 'OK', { duration: 4000 });
          this.lista.reload();
        } catch (falha) {
          this.avisos.open(mensagemDeErro(falha), 'OK', { duration: 6000 });
        }
      });
  }
}
