import { httpResource } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DomSanitizer, type SafeUrl } from '@angular/platform-browser';
import type { MotivoDaOrdem, OrdemServico } from '../../api/tipos';
import { filtrosNaUrl } from '../../nucleo/filtros';
import { data } from '../../nucleo/formato';
import { SessaoService } from '../../nucleo/sessao';
import { Falha } from '../../ui/falha';
import { Selo } from '../../ui/selo';
import { JustificativaOrdemDialogo, type DadosJustificativa } from './justificativa-ordem';
import { MapaDasOrdens } from './mapa-das-ordens';
import {
  COR_DA_PRIORIDADE,
  concluidasFiltradas,
  gruposParaFazer,
  horaDe,
  prazoEmPalavras,
} from './minhas-ordens-textos';
import { ResultadoOrdemDialogo, type DadosResultado } from './resultado-ordem';
import {
  ROTULO_CONFERENCIA,
  ROTULO_PRIORIDADE,
  ROTULO_STATUS,
  agruparPorDia,
  alvoDaOrdem,
  comEquipe,
  linkDoPonto,
  partesDoAlvo,
  podeEncerrar,
  quantidadeComUnidade,
} from './textos';

const PRIMEIRAS = 20;

/**
 * OS das equipes de que a pessoa faz parte (ADR 0036, 0044). "Para fazer" vem primeiro, na ordem de atendimento e com
 * o mapa ao lado em tela larga; as concluídas e devolvidas dos últimos 30 dias ficam em outra aba, com busca. No
 * celular, botões grandes e "Como chegar" no aplicativo de mapas.
 */
@Component({
  selector: 'aurora-minhas-ordens',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    Falha,
    MapaDasOrdens,
    Selo,
  ],
  templateUrl: './minhas-ordens.html',
  styleUrl: './minhas-ordens.scss',
})
export class MinhasOrdens {
  private readonly dialogos = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly sanitizador = inject(DomSanitizer);
  protected readonly sessao = inject(SessaoService);

  protected readonly podeExecutar = computed(() => this.sessao.pode('os:executar'));
  protected readonly dados = httpResource<OrdemServico[]>(() =>
    this.podeExecutar() ? '/api/v1/minhas-ordens' : undefined,
  );
  private readonly motivos = httpResource<MotivoDaOrdem[]>(() =>
    this.podeExecutar() ? '/api/v1/minhas-ordens/motivos' : undefined,
  );
  protected readonly emCampo = computed(() =>
    this.dados.hasValue() ? this.dados.value().filter((o) => comEquipe(o.status)) : [],
  );
  protected readonly concluidas = computed(() =>
    this.dados.hasValue() ? this.dados.value().filter((o) => !comEquipe(o.status)) : [],
  );

  private readonly filtros = filtrosNaUrl(['aba']);
  protected readonly aba = computed(() =>
    this.filtros.valor('aba') === 'concluidas' ? 'concluidas' : 'fazer',
  );

  // ----- Para fazer -----
  private readonly agora = new Date();
  protected readonly grupos = computed(() => gruposParaFazer(this.emCampo(), this.agora));
  /** Número de cada OS na ordem da tela: o mesmo no cartão e no mapa. */
  protected readonly posicoes = computed(
    () =>
      new Map(
        this.grupos()
          .flatMap((g) => g.ordens)
          .map((o, i) => [o.id, i + 1]),
      ),
  );
  protected readonly pontos = computed(() =>
    this.grupos()
      .flatMap((g) => g.ordens)
      .filter((o) => o.latitude != null && o.longitude != null)
      .map((ordem) => ({ ordem, posicao: this.posicoes().get(ordem.id)! })),
  );
  protected readonly escolhida = signal<string | null>(null);
  private readonly largo = signal(false);
  protected readonly comMapa = computed(() => this.largo() && this.pontos().length > 0);
  /** Tela de toque: o link geo: abre o aplicativo de mapas (no computador ele não abre nada). */
  protected readonly noCelular = matchMedia('(pointer: coarse)').matches;

  // ----- Concluídas -----
  protected readonly busca = new FormControl('', { nonNullable: true });
  protected readonly textoBuscado = toSignal(this.busca.valueChanges, { initialValue: '' });
  protected readonly encontradas = computed(() =>
    concluidasFiltradas(this.concluidas(), this.textoBuscado()),
  );
  protected readonly mostradas = signal(PRIMEIRAS);
  protected readonly concluidasPorDia = computed(() =>
    agruparPorDia(this.encontradas().slice(0, this.mostradas()), (o) => o.movimentadaEm),
  );

  protected readonly fmt = { data, quantidade: quantidadeComUnidade };
  protected readonly cor = COR_DA_PRIORIDADE;
  protected readonly rotulos = {
    status: ROTULO_STATUS,
    prioridade: ROTULO_PRIORIDADE,
    conferencia: ROTULO_CONFERENCIA,
  };
  protected readonly podeEncerrar = podeEncerrar;
  protected readonly hora = horaDe;

  constructor() {
    const consulta = matchMedia('(min-width: 1100px)');
    const ajustar = () => this.largo.set(consulta.matches);
    ajustar();
    consulta.addEventListener('change', ajustar);
    inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', ajustar));
  }

  /** O endereço é o que a equipe procura; sem ele, a matrícula ou o trecho. */
  protected onde(o: OrdemServico): string {
    return o.alvo === 'IMOVEL' ? (partesDoAlvo(o).endereco ?? alvoDaOrdem(o)) : alvoDaOrdem(o);
  }

  protected prazo(o: OrdemServico): { texto: string; vencido: boolean } {
    return prazoEmPalavras(o.prazoEm, this.agora);
  }

  protected escolherAba(aba: string): void {
    this.filtros.aplicar({ aba: aba === 'concluidas' ? aba : null });
  }

  /** Tocou no marcador: destaca o cartão e o traz para a vista. */
  protected mostrarNaLista(id: string): void {
    this.escolhida.set(id);
    document.getElementById(`os-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /** URI geo: (o Angular bloqueia esquemas desconhecidos; o texto vem só de dois números). */
  protected ponto(o: OrdemServico): SafeUrl | null {
    const link = linkDoPonto(o);
    return link ? this.sanitizador.bypassSecurityTrustUrl(link) : null;
  }

  protected verMais(): void {
    this.mostradas.update((n) => n + PRIMEIRAS * 2);
  }

  protected encerrar(ordem: OrdemServico): void {
    const dados: DadosResultado = {
      ordem,
      base: '/api/v1/minhas-ordens',
      motivos: this.motivos.value() ?? [],
    };
    this.depois(
      this.dialogos.open(ResultadoOrdemDialogo, { data: dados, width: '560px', maxWidth: '96vw' }),
    );
  }

  protected devolver(ordem: OrdemServico): void {
    const dados: DadosJustificativa = {
      ordem,
      acao: 'DEVOLUCAO',
      url: `/api/v1/minhas-ordens/${ordem.id}/devolver`,
      motivos: this.motivos.value() ?? [],
    };
    this.depois(
      this.dialogos.open(JustificativaOrdemDialogo, {
        data: dados,
        width: '520px',
        maxWidth: '96vw',
      }),
    );
  }

  private depois(dialogo: MatDialogRef<unknown, OrdemServico>): void {
    dialogo.afterClosed().subscribe((atualizada) => {
      if (atualizada) {
        this.avisos.open(
          `OS ${atualizada.numero}: ${ROTULO_STATUS[atualizada.status].texto.toLowerCase()}.`,
          'Ok',
          { duration: 4000 },
        );
        this.dados.reload();
      }
    });
  }
}
