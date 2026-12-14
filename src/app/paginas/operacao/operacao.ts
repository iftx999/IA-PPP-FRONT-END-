import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import {
  type GeoJSONSource,
  LngLatBounds,
  Map as MapaLibre,
  NavigationControl,
  Popup,
  ScaleControl,
} from 'maplibre-gl';
import { firstValueFrom } from 'rxjs';
import type {
  EquipeNoDia,
  IndicadoresDaOperacao,
  MapaDoDia,
  OrdemNoDia,
  SugestaoReotimizacao,
  Unidade,
} from '../../api/tipos';
import { deIso, paraIso } from '../../nucleo/datas';
import { AvisosDaOperacao } from '../../nucleo/avisos-da-operacao';
import { mensagemDeErro } from '../../nucleo/erro-api';
import { filtrosNaUrl } from '../../nucleo/filtros';
import { numero } from '../../nucleo/formato';
import { FUNDO_DO_MAPA } from '../../nucleo/fundo-mapa';
import { prepararMaplibre } from '../../nucleo/maplibre';
import { SessaoService } from '../../nucleo/sessao';
import { TemaService } from '../../nucleo/tema';
import { FiltroUnidade } from '../../ui/filtro-unidade';
import { Selo, type Tom } from '../../ui/selo';
import { Falha } from '../../ui/falha';
import { estiloBase } from '../mapa/estilo-mapa';
import { hora } from '../roteirizacao/textos';
import { GraficoPrazos } from './grafico-prazos';
import {
  GATILHO,
  ORDEM_DAS_SITUACOES,
  SITUACAO_DA_OS,
  SITUACAO_DA_SUGESTAO,
  TIPO_DO_MOTIVO,
  type Gatilho,
  atraso,
  desde,
  diferenca,
  duracao,
  minutos,
  porcentagem,
  tempoPadrao,
  umaCasa,
} from './textos';

/** Atualização do mapa e das sugestões de hoje. */
const ATUALIZAR_MS = 30_000;

type Aba = 'mapa' | 'indicadores';

/**
 * Operação do dia (J12, J7; ADR 0049): mapa com as equipes (última posição, atraso
 * estimado) e as OS por situação, sugestões automáticas de reotimização para aceitar ou
 * ignorar, e os indicadores do período. Tempos e atrasos são estimativas (RN-25).
 */
@Component({
  selector: 'aurora-operacao',
  imports: [
    Falha,
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatTooltipModule,
    FiltroUnidade,
    GraficoPrazos,
    Selo,
  ],
  templateUrl: './operacao.html',
  styleUrls: ['../campanhas/campanhas.scss', './operacao.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Operacao {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);
  private readonly fundo = inject(FUNDO_DO_MAPA);
  private readonly tema = inject(TemaService);
  protected readonly sessao = inject(SessaoService);
  protected readonly avisosDaOperacao = inject(AvisosDaOperacao);

  protected readonly podeProgramar = computed(() => this.sessao.pode('os:programar'));
  protected readonly filtros = filtrosNaUrl(['unidade', 'data', 'aba', 'de', 'ate']);
  protected readonly fmt = {
    numero,
    hora,
    atraso,
    desde,
    diferenca,
    duracao,
    minutos,
    porcentagem,
    tempoPadrao,
    umaCasa,
  };
  protected readonly gatilho = GATILHO;
  protected readonly situacaoDaSugestao = SITUACAO_DA_SUGESTAO;
  protected readonly situacaoDaOs = SITUACAO_DA_OS;
  protected readonly tipoDoMotivo = TIPO_DO_MOTIVO;
  protected readonly colunasTempos = [
    'servico',
    'amostras',
    'real',
    'padrao',
    'diferenca',
    'sugerido',
  ];
  protected readonly colunasEquipes = [
    'equipe',
    'executadas',
    'naoExecutadas',
    'devolvidas',
    'horas',
    'osPorHora',
    'km',
    'deslocamento',
  ];
  protected readonly colunasPrazos = ['servico', 'noPrazo', 'foraDoPrazo', 'vencidas', 'abertas'];

  protected readonly unidades = httpResource<Unidade[]>(() =>
    this.podeProgramar() ? '/api/v1/unidades' : undefined,
  );
  /** Unidade escolhida; sem escolha, a mais alta do escopo. */
  protected readonly unidade = computed(() => {
    const escolhida = this.filtros.valor('unidade');
    if (escolhida) {
      return escolhida;
    }
    const lista = this.unidades.hasValue() ? this.unidades.value() : [];
    const ids = new Set(lista.map((u) => u.id));
    return lista.find((u) => !u.unidadePaiId || !ids.has(u.unidadePaiId))?.id ?? null;
  });
  protected readonly aba = computed<Aba>(() =>
    this.filtros.valor('aba') === 'indicadores' ? 'indicadores' : 'mapa',
  );
  protected readonly data = computed(() => this.filtros.valor('data') ?? paraIso(new Date())!);
  protected readonly hoje = computed(() => this.data() === paraIso(new Date()));
  protected readonly campoData = new FormControl<Date | null>(new Date());
  protected readonly periodo = new FormGroup({
    de: new FormControl<Date | null>(null),
    ate: new FormControl<Date | null>(null),
  });

  protected readonly mapaDoDia = httpResource<MapaDoDia>(() => {
    const unidade = this.unidade();
    return this.podeProgramar() && unidade && this.aba() === 'mapa'
      ? { url: '/api/v1/operacao/dia', params: { unidade, data: this.data() } }
      : undefined;
  });
  protected readonly sugestoes = httpResource<SugestaoReotimizacao[]>(() => {
    const unidade = this.unidade();
    return this.podeProgramar() && unidade && this.aba() === 'mapa'
      ? { url: '/api/v1/operacao/sugestoes', params: { unidade, data: this.data() } }
      : undefined;
  });
  protected readonly indicadores = httpResource<IndicadoresDaOperacao>(() => {
    const unidade = this.unidade();
    if (!this.podeProgramar() || !unidade || this.aba() !== 'indicadores') {
      return undefined;
    }
    const params: Record<string, string> = { unidade };
    const de = this.filtros.valor('de');
    const ate = this.filtros.valor('ate');
    if (de) {
      params['de'] = de;
    }
    if (ate) {
      params['ate'] = ate;
    }
    return { url: '/api/v1/operacao/indicadores', params };
  });

  protected readonly abertas = computed(() =>
    (this.sugestoes.hasValue() ? this.sugestoes.value() : []).filter(
      (s) => s.situacao === 'ABERTA',
    ),
  );
  protected readonly decididas = computed(() =>
    (this.sugestoes.hasValue() ? this.sugestoes.value() : []).filter(
      (s) => s.situacao !== 'ABERTA',
    ),
  );
  protected readonly decidindo = signal<string | null>(null);

  protected readonly equipes = computed(() =>
    this.mapaDoDia.hasValue() ? this.mapaDoDia.value().equipes : [],
  );
  protected readonly emJornada = computed(() => this.equipes().filter((e) => e.emJornada).length);
  protected readonly atrasadas = computed(
    () => this.equipes().filter((e) => (e.atrasoMin ?? 0) >= 30).length,
  );
  protected readonly ordens = computed(() =>
    this.mapaDoDia.hasValue() ? this.mapaDoDia.value().ordens : [],
  );
  protected readonly legenda = computed(() => {
    const contagem = new Map<string, number>();
    for (const o of this.ordens()) {
      contagem.set(o.status, (contagem.get(o.status) ?? 0) + 1);
    }
    return ORDEM_DAS_SITUACOES.map((s) => ({
      situacao: s,
      ...SITUACAO_DA_OS[s]!,
      quantidade: contagem.get(s) ?? 0,
    })).filter((s) => s.quantidade > 0);
  });
  protected readonly vencidas = computed(() => this.ordens().filter((o) => o.vencida).length);
  protected readonly semLocal = computed(() => this.ordens().filter((o) => !o.ponto).length);
  protected readonly motivosPorTipo = computed(() => {
    const ind = this.indicadores.hasValue() ? this.indicadores.value() : null;
    const grupos = new Map<string, { nome: string; quantidade: number }[]>();
    for (const m of ind?.motivos ?? []) {
      grupos.set(m.tipo, [
        ...(grupos.get(m.tipo) ?? []),
        { nome: m.nome, quantidade: m.quantidade },
      ]);
    }
    return [...grupos.entries()].map(([tipo, itens]) => ({
      tipo,
      itens,
      maior: Math.max(...itens.map((i) => i.quantidade)),
    }));
  });

  private readonly elementoMapa = viewChild<ElementRef<HTMLElement>>('mapa');
  private mapa?: MapaLibre;
  private enquadrado = false;
  private mapaPronto = false;

  constructor() {
    effect(() => this.campoData.setValue(deIso(this.data()), { emitEvent: false }));
    effect(() => {
      const ind = this.indicadores.hasValue() ? this.indicadores.value() : null;
      if (ind) {
        this.periodo.setValue({ de: deIso(ind.de), ate: deIso(ind.ate) }, { emitEvent: false });
      }
    });
    effect(() => {
      const elemento = this.elementoMapa()?.nativeElement;
      const escuro = this.tema.tema() === 'dark';
      const mapa = this.mapaDoDia.hasValue() ? this.mapaDoDia.value() : null;
      if (!elemento || !mapa) {
        if (!elemento) {
          this.mapa?.remove();
          this.mapa = undefined;
        }
        return;
      }
      if (!this.mapa || this.mapa.getContainer() !== elemento || this.escuro !== escuro) {
        this.mapa?.remove();
        this.criarMapa(elemento, escuro);
        this.enquadrado = false;
      }
      this.desenhar(mapa.ordens, mapa.equipes);
    });
    // Unidade ou dia novos: enquadra de novo.
    effect(() => {
      this.unidade();
      this.data();
      this.enquadrado = false;
    });
    // Sugestão nova vista pelos avisos (menu): a lista da tela acompanha.
    effect(() => {
      this.avisosDaOperacao.abertas();
      if (this.hoje() && this.aba() === 'mapa') {
        this.sugestoes.reload();
      }
    });
    const relogio = setInterval(() => {
      if (this.hoje() && this.aba() === 'mapa' && document.visibilityState === 'visible') {
        this.mapaDoDia.reload();
        this.sugestoes.reload();
      }
    }, ATUALIZAR_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(relogio);
      this.mapa?.remove();
    });
  }

  private escuro = false;

  protected escolherUnidade(id: string | null): void {
    this.filtros.aplicar({ unidade: id });
  }

  protected escolherData(data: Date | null): void {
    if (data) {
      this.filtros.aplicar({ data: paraIso(data) });
    }
  }

  protected escolherAba(aba: Aba): void {
    this.filtros.aplicar({ aba: aba === 'mapa' ? null : aba });
  }

  protected escolherPeriodo(): void {
    const { de, ate } = this.periodo.value;
    if (de && ate) {
      this.filtros.aplicar({ de: paraIso(de), ate: paraIso(ate) });
    }
  }

  protected rotuloGatilho(g: string): { texto: string; icone: string; tom: Tom } {
    return GATILHO[g as Gatilho] ?? { texto: g, icone: 'info', tom: 'neutro' };
  }

  protected rotuloSituacaoSugestao(s: string): { texto: string; tom: Tom } {
    return SITUACAO_DA_SUGESTAO[s] ?? { texto: s, tom: 'neutro' };
  }

  protected rotuloOs(status: string): { texto: string; tom: Tom } {
    return SITUACAO_DA_OS[status] ?? { texto: status, tom: 'neutro' };
  }

  /** J7: aceitar pede a reotimização; o programador confere e publica na roteirização. */
  protected async aceitar(s: SugestaoReotimizacao): Promise<void> {
    this.decidindo.set(s.id);
    try {
      const aceita = await firstValueFrom(
        this.http.post<SugestaoReotimizacao>(`/api/v1/operacao/sugestoes/${s.id}/aceitar`, {}),
      );
      this.avisos.open('Reotimização pedida. Confira as rotas e publique para as equipes.', 'Ok', {
        duration: 6000,
      });
      this.avisosDaOperacao.atualizar();
      await this.router.navigate(['/roteirizacao'], {
        queryParams: { id: aceita.roteirizacaoId, unidade: aceita.unidadeId, data: aceita.data },
      });
    } catch (falha) {
      this.avisos.open(mensagemDeErro(falha), 'Ok', { duration: 8000 });
      this.sugestoes.reload();
    } finally {
      this.decidindo.set(null);
    }
  }

  protected async ignorar(s: SugestaoReotimizacao): Promise<void> {
    this.decidindo.set(s.id);
    try {
      await firstValueFrom(this.http.post(`/api/v1/operacao/sugestoes/${s.id}/ignorar`, {}));
    } catch (falha) {
      this.avisos.open(mensagemDeErro(falha), 'Ok', { duration: 8000 });
    } finally {
      this.decidindo.set(null);
      this.sugestoes.reload();
      this.mapaDoDia.reload();
      this.avisosDaOperacao.atualizar();
    }
  }

  protected focarEquipe(e: EquipeNoDia): void {
    if (this.mapa && e.posicao) {
      this.mapa.flyTo({
        center: [e.posicao.longitude, e.posicao.latitude],
        zoom: Math.max(this.mapa.getZoom(), 15),
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600,
      });
    }
  }

  protected ordensDaEquipe(id: string): {
    abertas: number;
    encerradas: number;
    atual: OrdemNoDia | null;
  } {
    const daEquipe = this.ordens().filter((o) => o.equipeId === id);
    return {
      abertas: daEquipe.filter((o) =>
        ['PROGRAMADA', 'EM_EXECUCAO', 'PARALISADA'].includes(o.status),
      ).length,
      encerradas: daEquipe.filter((o) => o.status === 'ENCERRADA').length,
      atual: daEquipe.find((o) => o.status === 'EM_EXECUCAO' || o.status === 'PARALISADA') ?? null,
    };
  }

  private criarMapa(elemento: HTMLElement, escuro: boolean): void {
    prepararMaplibre();
    const mapa = new MapaLibre({
      container: elemento,
      style: estiloBase(this.fundo, escuro),
      center: [-47.4, -22.6],
      zoom: 11,
      attributionControl: { compact: true },
    });
    mapa.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    mapa.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');
    new ResizeObserver(() => mapa.resize()).observe(elemento);
    const popup = new Popup({ closeButton: false, closeOnClick: true, offset: 12 });
    mapa.on('click', 'ordens', (ev) => {
      const p = ev.features?.[0]?.properties as Record<string, string> | undefined;
      if (p && ev.features?.[0]?.geometry.type === 'Point') {
        popup
          .setLngLat(ev.features[0].geometry.coordinates as [number, number])
          .setHTML(
            `<strong>OS ${escapar(p['numero'] ?? '')}</strong><br>${escapar(p['servico'] ?? '')}<br>${escapar(p['situacao'] ?? '')}`,
          )
          .addTo(mapa);
      }
    });
    for (const camada of ['ordens', 'equipes']) {
      mapa.on('mouseenter', camada, () => (mapa.getCanvas().style.cursor = 'pointer'));
      mapa.on('mouseleave', camada, () => (mapa.getCanvas().style.cursor = ''));
    }
    this.mapa = mapa;
    this.mapaPronto = false;
    this.escuro = escuro;
  }

  private desenhar(ordens: readonly OrdemNoDia[], equipes: readonly EquipeNoDia[]): void {
    const mapa = this.mapa!;
    const aplicar = () => {
      const estilo = getComputedStyle(document.documentElement);
      const cor = (t: string) => estilo.getPropertyValue(t).trim() || '#888888';
      const fundo = cor('--bg-0');
      const pontosDasOrdens = colecao(
        ordens
          .filter((o) => o.ponto)
          .map((o) => ({
            type: 'Feature' as const,
            properties: {
              cor: cor(SITUACAO_DA_OS[o.status]?.cor ?? '--neutral'),
              emergencial: o.prioridade === 'EMERGENCIAL',
              vencida: o.vencida,
              numero: String(o.numero),
              servico: o.servicoNome,
              situacao: SITUACAO_DA_OS[o.status]?.texto ?? o.status,
            },
            geometry: {
              type: 'Point' as const,
              coordinates: [o.ponto!.longitude, o.ponto!.latitude],
            },
          })),
      );
      const pontosDasEquipes = colecao(
        equipes
          .filter((e) => e.posicao && e.emJornada)
          .map((e) => ({
            type: 'Feature' as const,
            properties: {
              rotulo: e.nome,
              cor: cor(
                atraso(e.atrasoMin).tom === 'perigo'
                  ? '--danger'
                  : atraso(e.atrasoMin).tom === 'atencao'
                    ? '--warn'
                    : '--accent',
              ),
            },
            geometry: {
              type: 'Point' as const,
              coordinates: [e.posicao!.longitude, e.posicao!.latitude],
            },
          })),
      );
      const fonte = mapa.getSource('ordens') as GeoJSONSource | undefined;
      if (fonte) {
        fonte.setData(pontosDasOrdens);
        (mapa.getSource('equipes') as GeoJSONSource).setData(pontosDasEquipes);
      } else {
        mapa.addSource('ordens', { type: 'geojson', data: pontosDasOrdens });
        mapa.addSource('equipes', { type: 'geojson', data: pontosDasEquipes });
        mapa.addLayer({
          id: 'ordens-emergenciais',
          type: 'circle',
          source: 'ordens',
          filter: ['==', ['get', 'emergencial'], true],
          paint: {
            'circle-radius': 13,
            'circle-color': 'transparent',
            'circle-stroke-color': cor('--danger'),
            'circle-stroke-width': 2,
          },
        });
        mapa.addLayer({
          id: 'ordens',
          type: 'circle',
          source: 'ordens',
          paint: {
            'circle-radius': 7,
            'circle-color': ['get', 'cor'],
            'circle-stroke-color': fundo,
            'circle-stroke-width': 2,
          },
        });
        mapa.addLayer({
          id: 'equipes',
          type: 'circle',
          source: 'equipes',
          paint: {
            'circle-radius': 10,
            'circle-color': fundo,
            'circle-stroke-color': ['get', 'cor'],
            'circle-stroke-width': 4,
          },
        });
        mapa.addLayer({
          id: 'equipes-rotulo',
          type: 'symbol',
          source: 'equipes',
          layout: {
            'text-field': ['get', 'rotulo'],
            'text-size': 12,
            'text-offset': [0, 1.6],
            'text-anchor': 'top',
          },
          paint: {
            'text-color': cor('--text-1'),
            'text-halo-color': fundo,
            'text-halo-width': 2,
          },
        });
      }
      if (!this.enquadrado) {
        const pontos: [number, number][] = [
          ...pontosDasOrdens.features.map((f) => f.geometry.coordinates as [number, number]),
          ...pontosDasEquipes.features.map((f) => f.geometry.coordinates as [number, number]),
        ];
        if (pontos.length) {
          mapa.fitBounds(
            pontos.reduce((b, p) => b.extend(p), new LngLatBounds(pontos[0]!, pontos[0]!)),
            { padding: 48, maxZoom: 15, duration: 0 },
          );
          this.enquadrado = true;
        }
      }
    };
    // Depois do primeiro "load", isStyleLoaded() volta a ser falso enquanto uma fonte carrega e o evento não se repete:
    // esperar por ele de novo perderia a atualização (e o enquadramento).
    if (this.mapaPronto) {
      aplicar();
    } else {
      mapa.once('load', () => {
        this.mapaPronto = true;
        aplicar();
      });
    }
  }
}

function colecao<F>(features: F[]): { type: 'FeatureCollection'; features: F[] } {
  return { type: 'FeatureCollection', features };
}

function escapar(texto: string): string {
  return texto.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
