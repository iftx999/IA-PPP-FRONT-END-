import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { BarChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import type { PrazoDoServico } from '../../api/tipos';
import { TemaService } from '../../nucleo/tema';

echarts.use([BarChart, GridComponent, LegendComponent, TooltipComponent, SVGRenderer]);

function token(nome: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
}

/** Séries na ordem da legenda; cores de status do tema (a legenda e o tooltip dizem o nome). */
const SERIES = [
  { chave: 'noPrazo', nome: 'Executadas no prazo', cor: '--ok' },
  { chave: 'foraDoPrazo', nome: 'Executadas fora do prazo', cor: '--warn' },
  { chave: 'vencidasAbertas', nome: 'Abertas vencidas', cor: '--danger' },
  { chave: 'abertasNoPrazo', nome: 'Abertas no prazo', cor: '--neutral' },
] as const;

/** RN-21 por serviço (J12): barras horizontais empilhadas, uma por serviço. */
@Component({
  selector: 'aurora-grafico-prazos',
  template: `<div
    #area
    class="area"
    role="img"
    [style.height.px]="altura()"
    [attr.aria-label]="'Prazo das OS por serviço. A tabela abaixo traz os mesmos números.'"
  ></div>`,
  styles: `
    .area {
      width: 100%;
    }
  `,
})
export class GraficoPrazos implements OnDestroy {
  readonly prazos = input.required<readonly PrazoDoServico[]>();

  protected readonly altura = computed(() => 64 + Math.max(1, this.prazos().length) * 36);
  private readonly area = viewChild.required<ElementRef<HTMLDivElement>>('area');
  private readonly tema = inject(TemaService);
  private grafico?: echarts.ECharts;
  private readonly redimensionar = () => this.grafico?.resize();

  constructor() {
    effect(() => {
      this.tema.tema();
      this.desenhar(this.prazos());
    });
    window.addEventListener('resize', this.redimensionar);
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.redimensionar);
    this.grafico?.dispose();
  }

  private desenhar(prazos: readonly PrazoDoServico[]): void {
    this.grafico ??= echarts.init(this.area().nativeElement, undefined, { renderer: 'svg' });
    queueMicrotask(() => this.grafico?.resize());
    const servicos = [...prazos].reverse();
    const superficie = token('--bg-2');
    const linha = token('--line');
    const texto = token('--text-3');
    this.grafico.setOption(
      {
        animationDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400,
        textStyle: { fontFamily: token('--font-ui') },
        grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
        legend: {
          top: 0,
          left: 0,
          textStyle: { color: token('--text-2') },
          icon: 'roundRect',
          itemWidth: 12,
          itemHeight: 12,
        },
        tooltip: {
          trigger: 'item',
          backgroundColor: token('--bg-3'),
          borderColor: linha,
          textStyle: { color: token('--text-1') },
          formatter: (p: { seriesName: string; name: string; value: number }) =>
            `${p.name}<br/>${p.seriesName}: <b>${p.value.toLocaleString('pt-BR')}</b>`,
        },
        xAxis: {
          type: 'value',
          minInterval: 1,
          axisLabel: { color: texto },
          splitLine: { lineStyle: { color: linha } },
        },
        yAxis: {
          type: 'category',
          data: servicos.map((p) => p.servico),
          axisLabel: { color: token('--text-2'), width: 180, overflow: 'truncate' },
          axisLine: { lineStyle: { color: linha } },
          axisTick: { show: false },
        },
        series: SERIES.map((s) => ({
          name: s.nome,
          type: 'bar',
          stack: 'prazo',
          barMaxWidth: 18,
          color: token(s.cor),
          itemStyle: { borderColor: superficie, borderWidth: 1, borderRadius: 2 },
          emphasis: { focus: 'series' },
          data: servicos.map((p) => p[s.chave]),
        })),
      },
      true,
    );
  }
}
