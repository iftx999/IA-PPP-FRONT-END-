import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import type { Painel, ResumoOrdens } from '../../api/tipos';
import { AlertasService } from '../../nucleo/alertas';
import { AvisosDaOperacao } from '../../nucleo/avisos-da-operacao';
import { paraIso } from '../../nucleo/datas';
import { competenciaLonga, numero, percentual } from '../../nucleo/formato';
import { SessaoService } from '../../nucleo/sessao';
import { Falha } from '../../ui/falha';
import { SeloSituacao } from '../../ui/selo-situacao';
import { pendencias, saudacao } from './textos';

const dataPorExtenso = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/**
 * Página inicial de quem programa OS: o que pede ação agora (cada número abre a lista já filtrada), o dia da operação,
 * a adesão (para quem a acompanha) e os atalhos do que mais se faz.
 */
@Component({
  selector: 'aurora-inicio',
  imports: [RouterLink, MatButtonModule, Falha, SeloSituacao],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  protected readonly sessao = inject(SessaoService);
  protected readonly alertas = inject(AlertasService);
  protected readonly operacao = inject(AvisosDaOperacao);

  protected readonly podeProgramar = computed(() => this.sessao.pode('os:programar'));
  protected readonly resumo = httpResource<ResumoOrdens>(() =>
    this.podeProgramar() ? '/api/v1/ordens/resumo' : undefined,
  );
  protected readonly painel = httpResource<Painel>(() =>
    this.sessao.pode('indicador:ler') ? '/api/v1/painel' : undefined,
  );
  protected readonly pendencias = computed(() =>
    this.resumo.hasValue() ? pendencias(this.resumo.value(), this.operacao.abertas()) : [],
  );

  private readonly agora = new Date();
  protected readonly hoje = paraIso(this.agora)!;
  protected readonly hojePorExtenso = dataPorExtenso.format(this.agora);
  protected readonly saudacao = computed(() => {
    const nome = this.sessao.usuario()?.nome.split(' ')[0];
    return nome ? `${saudacao(this.agora)}, ${nome}` : saudacao(this.agora);
  });
  protected readonly fmt = { numero, percentual, competenciaLonga };
}
