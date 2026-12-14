import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { RelatorioDoTitular } from '../../api/tipos';
import { mensagemDeErro } from '../../nucleo/erro-api';
import { competenciaLonga, data, dataEHora, numero, reais } from '../../nucleo/formato';
import { SessaoService } from '../../nucleo/sessao';
import { Selo } from '../../ui/selo';
import {
  enderecoPorExtenso,
  resumoDoRelatorio,
  rotuloDaOrdem,
  rotuloDaSituacao,
  rotuloDoAviso,
  tamanhoDoArquivo,
} from './textos';

/**
 * Atendimento ao titular (LGPD, art. 18, I e II; ADR 0041 do back-end): quem atende o encarregado informa a
 * matrícula e o protocolo do pedido e recebe tudo o que a Aurora guarda daquele imóvel, para imprimir, salvar em
 * JSON e entregar as fotos. Cada emissão fica na trilha de auditoria com o protocolo.
 */
@Component({
  selector: 'aurora-titular',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
    Selo,
  ],
  templateUrl: './titular.html',
  styleUrls: ['../campanhas/campanhas.scss', '../logradouros/logradouros.scss', './titular.scss'],
})
export class Titular {
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(MatSnackBar);
  protected readonly sessao = inject(SessaoService);

  protected readonly podeAtender = computed(() => this.sessao.pode('titular:atender'));
  protected readonly fmt = { competenciaLonga, data, dataEHora, numero, reais, tamanhoDoArquivo };
  protected readonly enderecoPorExtenso = enderecoPorExtenso;
  protected readonly rotuloDaOrdem = rotuloDaOrdem;
  protected readonly rotuloDoAviso = rotuloDoAviso;
  protected readonly rotuloDaSituacao = rotuloDaSituacao;

  protected readonly form = new FormGroup({
    matricula: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40), Validators.pattern(/\S/)],
    }),
    protocolo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60), Validators.pattern(/\S/)],
    }),
  });

  protected readonly relatorio = signal<RelatorioDoTitular | null>(null);
  protected readonly resumo = computed(() => {
    const r = this.relatorio();
    return r ? resumoDoRelatorio(r) : [];
  });
  protected readonly gerando = signal(false);
  protected readonly baixando = signal<string | null>(null);
  protected readonly erro = signal<string | null>(null);

  /** O pedido que gerou o relatório na tela (as fotos são entregues com ele). */
  private pedido: { matricula: string; protocolo: string } | null = null;

  protected async gerar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const pedido = {
      matricula: this.form.controls.matricula.value.trim(),
      protocolo: this.form.controls.protocolo.value.trim(),
    };
    this.gerando.set(true);
    this.erro.set(null);
    try {
      const r = await firstValueFrom(
        this.http.post<RelatorioDoTitular>('/api/v1/titulares/relatorio', pedido),
      );
      this.pedido = pedido;
      this.relatorio.set(r);
    } catch (falha) {
      this.relatorio.set(null);
      this.erro.set(mensagemDeErro(falha));
    } finally {
      this.gerando.set(false);
    }
  }

  protected limpar(): void {
    this.form.reset();
    this.relatorio.set(null);
    this.pedido = null;
    this.erro.set(null);
  }

  protected imprimir(): void {
    window.print();
  }

  /** Cópia legível por máquina para o titular (portabilidade, art. 18, V). */
  protected baixarJson(): void {
    const r = this.relatorio();
    if (!r) {
      return;
    }
    const arquivo = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
    this.salvar(arquivo, `titular-${r.protocolo.replace(/[^\w.-]+/g, '_')}.json`);
  }

  protected async baixarFoto(foto: { id: string; tipoMidia: string }, os: number): Promise<void> {
    if (!this.pedido) {
      return;
    }
    this.baixando.set(foto.id);
    try {
      const conteudo = await firstValueFrom(
        this.http.post(`/api/v1/titulares/fotos/${foto.id}`, this.pedido, { responseType: 'blob' }),
      );
      const extensao =
        foto.tipoMidia.split('/')[1] === 'jpeg' ? 'jpg' : foto.tipoMidia.split('/')[1];
      this.salvar(conteudo, `os-${os}-${foto.id.slice(0, 8)}.${extensao}`);
    } catch (falha) {
      const texto =
        falha instanceof HttpErrorResponse && falha.status === 404
          ? 'Foto não encontrada para esta matrícula.'
          : mensagemDeErro(falha);
      this.avisos.open(texto, 'Ok', { duration: 6000 });
    } finally {
      this.baixando.set(null);
    }
  }

  private salvar(arquivo: Blob, nome: string): void {
    const endereco = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = endereco;
    link.download = nome;
    link.click();
    URL.revokeObjectURL(endereco);
  }
}
