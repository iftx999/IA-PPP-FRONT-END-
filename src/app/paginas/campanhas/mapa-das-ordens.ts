import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { LngLatBounds, Map as MapaLibre, Marker, NavigationControl } from 'maplibre-gl';
import type { OrdemServico } from '../../api/tipos';
import { FUNDO_DO_MAPA } from '../../nucleo/fundo-mapa';
import { prepararMaplibre } from '../../nucleo/maplibre';
import { TemaService } from '../../nucleo/tema';
import { estiloBase } from '../mapa/estilo-mapa';
import { COR_DA_PRIORIDADE } from './minhas-ordens-textos';

export interface PontoNoMapa {
  ordem: OrdemServico;
  /** Número mostrado no cartão e no marcador. */
  posicao: number;
}

/** Mapa das OS a fazer: um marcador numerado por OS, com o mesmo número do cartão; tocar nele escolhe a OS. */
@Component({
  selector: 'aurora-mapa-das-ordens',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #mapa class="mapa" role="region" aria-label="Mapa das OS a fazer"></div>`,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .mapa {
      height: 100%;
      min-height: 320px;
      border: var(--border);
      border-radius: var(--radius-m);
      overflow: hidden;
    }
    ::ng-deep .marcador-os {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 3px solid var(--cor);
      border-radius: 50%;
      background: var(--bg-2);
      color: var(--text-1);
      cursor: pointer;
      font: 700 var(--fs-small) var(--font-ui);
    }
    ::ng-deep .marcador-os.escolhida {
      background: var(--cor);
      color: var(--bg-0);
      z-index: 2;
    }
  `,
})
export class MapaDasOrdens {
  readonly pontos = input.required<readonly PontoNoMapa[]>();
  readonly escolhida = input<string | null>(null);
  readonly escolher = output<string>();

  private readonly elemento = viewChild.required<ElementRef<HTMLElement>>('mapa');
  private readonly fundo = inject(FUNDO_DO_MAPA);
  private readonly tema = inject(TemaService);
  private mapa?: MapaLibre;
  private escuro?: boolean;
  private enquadrados = '';
  private marcadores = new Map<string, Marker>();

  constructor() {
    effect(() => {
      const escuro = this.tema.tema() === 'dark';
      const elemento = this.elemento().nativeElement;
      if (!this.mapa || this.escuro !== escuro) {
        this.criar(elemento, escuro);
      }
      this.desenhar(this.pontos());
    });
    effect(() => {
      const id = this.escolhida();
      for (const [ordem, m] of this.marcadores) {
        m.getElement().classList.toggle('escolhida', ordem === id);
      }
      const ponto = this.pontos().find((p) => p.ordem.id === id)?.ordem;
      if (this.mapa && ponto?.latitude != null && ponto.longitude != null) {
        this.mapa.flyTo({
          center: [ponto.longitude, ponto.latitude],
          zoom: Math.max(this.mapa.getZoom(), 15),
          duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
        });
      }
    });
    inject(DestroyRef).onDestroy(() => this.mapa?.remove());
  }

  private criar(elemento: HTMLElement, escuro: boolean): void {
    this.mapa?.remove();
    this.marcadores.clear();
    this.enquadrados = '';
    prepararMaplibre();
    this.mapa = new MapaLibre({
      container: elemento,
      style: estiloBase(this.fundo, escuro),
      center: [-47.4, -22.6],
      zoom: 11,
      attributionControl: { compact: true },
    });
    this.mapa.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    const mapa = this.mapa;
    new ResizeObserver(() => mapa.resize()).observe(elemento);
    this.escuro = escuro;
  }

  private desenhar(pontos: readonly PontoNoMapa[]): void {
    this.marcadores.forEach((m) => m.remove());
    this.marcadores.clear();
    const limites = new LngLatBounds();
    for (const { ordem, posicao } of pontos) {
      if (ordem.latitude == null || ordem.longitude == null) {
        continue;
      }
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'marcador-os';
      botao.textContent = String(posicao);
      botao.style.setProperty('--cor', `var(${COR_DA_PRIORIDADE[ordem.prioridade]})`);
      botao.setAttribute(
        'aria-label',
        `OS ${ordem.numero}, ${ordem.servicoNome}: mostrar na lista`,
      );
      botao.addEventListener('click', () => this.escolher.emit(ordem.id));
      const local: [number, number] = [ordem.longitude, ordem.latitude];
      this.marcadores.set(
        ordem.id,
        new Marker({ element: botao }).setLngLat(local).addTo(this.mapa!),
      );
      limites.extend(local);
    }
    // Enquadra quando as OS mudam, não a cada recarga com as mesmas.
    const chave = [...this.marcadores.keys()].sort().join();
    if (chave && chave !== this.enquadrados) {
      this.enquadrados = chave;
      this.mapa!.fitBounds(limites, { padding: 56, maxZoom: 15, duration: 0 });
    }
  }
}
