import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import type { ResumoDeDebitos } from '../../api/tipos';
import { dataEHora, numero, reais } from '../../nucleo/formato';
import { SessaoService } from '../../nucleo/sessao';
import { Falha } from '../../ui/falha';
import { ImportarDebitos } from './importar-debitos';
import { DIAS_POSICAO_ATUAL, posicaoDesatualizada } from './textos';

/**
 * Débitos dos imóveis cortados (ADR 0054 do back-end): a posição importada da concessionária, que o agente imprime
 * no app quando o titular quer pagar na visita.
 */
@Component({
  selector: 'aurora-debitos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, RouterLink, Falha],
  styleUrls: ['../campanhas/campanhas.scss', '../logradouros/logradouros.scss'],
  template: `
    <header class="cabecalho">
      <div class="titulo">
        <span class="rotulo">Cadastros de campo</span>
        <h1>Débitos dos imóveis</h1>
        <p class="orientacao">
          Faturas em aberto dos imóveis cortados, vindas da concessionária. Na OS de um imóvel com
          débito, o app mostra o botão "Débitos" e imprime o comprovante com o QR Code Pix e o
          código de barras. A Aurora não recebe nem confirma pagamentos: a baixa aparece na próxima
          importação.
        </p>
      </div>
      @if (podeImportar()) {
        <div class="acoes-topo">
          <button matButton="filled" type="button" (click)="importar()">
            <span class="material-symbols-rounded" aria-hidden="true">upload_file</span>
            Importar débitos
          </button>
        </div>
      }
    </header>

    @if (!sessao.usuario()) {
      <div class="esqueleto" role="status" aria-busy="true" aria-label="Carregando"></div>
    } @else if (!podeImportar()) {
      <section class="cartao aviso" role="alert">
        <p class="rotulo">Sem acesso</p>
        <p>Seu perfil não permite importar débitos.</p>
      </section>
    } @else if (resumo.error()) {
      <aurora-falha texto="Não foi possível carregar os débitos." (tentar)="resumo.reload()" />
    } @else if (resumo.hasValue()) {
      @if (resumo.value(); as r) {
        @if (desatualizada()) {
          <section class="cartao aviso" role="status">
            <p class="rotulo">Posição desatualizada</p>
            <p>
              A última importação tem mais de {{ diasAtual }} dias. O app avisa o agente, mas é
              melhor importar a posição de hoje antes de as equipes saírem.
            </p>
          </section>
        }
        <section class="indicadores" aria-label="Débitos no seu escopo">
          <div class="cartao indicador">
            <span class="rotulo">Imóveis com débito</span>
            <span class="valor">{{ fmt.numero(r.imoveis) }}</span>
            <span class="sub">nos seus municípios</span>
          </div>
          <div class="cartao indicador">
            <span class="rotulo">Faturas em aberto</span>
            <span class="valor">{{ fmt.numero(r.faturas) }}</span>
            <span class="sub">{{ fmt.reais(r.total) }} no total</span>
          </div>
          <div class="cartao indicador">
            <span class="rotulo">Posição</span>
            <span class="valor">{{ r.posicaoEm ? fmt.dataEHora(r.posicaoEm) : 'Nenhuma' }}</span>
            <span class="sub">{{
              r.posicaoEm ? 'data da última importação' : 'importe o primeiro arquivo'
            }}</span>
          </div>
        </section>
        @if (podeCadastrarRecebedor()) {
          <p class="nota">
            Os Pix do arquivo são conferidos com a chave de
            <a routerLink="/admin/recebedor-pix">Administração › Recebedor Pix</a>.
          </p>
        } @else {
          <p class="nota">
            Os Pix do arquivo são conferidos com a chave recebedora cadastrada pelo administrador.
          </p>
        }
      }
    } @else {
      <div class="esqueleto" role="status" aria-busy="true" aria-label="Carregando débitos"></div>
    }
  `,
})
export class Debitos {
  private readonly dialogos = inject(MatDialog);
  protected readonly sessao = inject(SessaoService);

  protected readonly podeImportar = computed(() => this.sessao.pode('debito:importar'));
  protected readonly podeCadastrarRecebedor = computed(() =>
    this.sessao.pode('recebedor:gerenciar'),
  );
  protected readonly fmt = { numero, reais, dataEHora };
  protected readonly diasAtual = DIAS_POSICAO_ATUAL;

  protected readonly resumo = httpResource<ResumoDeDebitos>(() =>
    this.podeImportar() ? '/api/v1/debitos' : undefined,
  );
  protected readonly desatualizada = computed(
    () => this.resumo.hasValue() && posicaoDesatualizada(this.resumo.value().posicaoEm),
  );

  protected importar(): void {
    this.dialogos
      .open(ImportarDebitos, { width: '680px', maxWidth: '96vw', autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((importou) => {
        if (importou) {
          this.resumo.reload();
        }
      });
  }
}
