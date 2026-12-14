import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { EMPTY } from 'rxjs';
import type { SugestaoReotimizacao } from '../api/tipos';
import { AvisosDaOperacao } from './avisos-da-operacao';
import { SessaoService } from './sessao';

function sugestao(id: string, descricao: string): SugestaoReotimizacao {
  return {
    id,
    unidadeId: 'u',
    data: '2026-11-21',
    gatilho: 'ATRASO',
    descricao,
    situacao: 'ABERTA',
    criadaEm: '2026-11-21T12:00:00Z',
  } as SugestaoReotimizacao;
}

describe('AvisosDaOperacao', () => {
  let avisos: { open: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    avisos = { open: vi.fn(() => ({ onAction: () => EMPTY })) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessaoService, useValue: { pode: (p: string) => p === 'os:programar' } },
        { provide: MatSnackBar, useValue: avisos },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    });
  });

  async function responder(abertas: number, recentes: SugestaoReotimizacao[]): Promise<void> {
    const http = TestBed.inject(HttpTestingController);
    let pedidos = http.match('/api/v1/operacao/sugestoes/resumo');
    for (let i = 0; i < 20 && pedidos.length === 0; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r));
      pedidos = http.match('/api/v1/operacao/sugestoes/resumo');
    }
    expect(pedidos).toHaveLength(1);
    pedidos[0]!.flush({ abertas, recentes });
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
  }

  it('conta as abertas e só avisa as que surgem depois de abrir a Aurora', async () => {
    const servico = TestBed.inject(AvisosDaOperacao);
    await responder(1, [sugestao('s1', 'Equipe A com atraso estimado de 40 min.')]);
    expect(servico.abertas()).toBe(1);
    expect(avisos.open).not.toHaveBeenCalled();

    servico.atualizar();
    await responder(2, [
      sugestao('s2', 'OS emergencial nº 7 aberta fora das rotas do dia.'),
      sugestao('s1', 'Equipe A com atraso estimado de 40 min.'),
    ]);
    expect(servico.abertas()).toBe(2);
    expect(avisos.open).toHaveBeenCalledTimes(1);
    expect(avisos.open.mock.calls[0]![0]).toBe(
      'Sugestão de reotimização: OS emergencial nº 7 aberta fora das rotas do dia.',
    );

    // A mesma lista de novo: nada a avisar.
    servico.atualizar();
    await responder(2, [
      sugestao('s2', 'OS emergencial nº 7 aberta fora das rotas do dia.'),
      sugestao('s1', 'Equipe A com atraso estimado de 40 min.'),
    ]);
    expect(avisos.open).toHaveBeenCalledTimes(1);
  });
});
