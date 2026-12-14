import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import type { CanDeactivateFn } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { Confirmacao, type DadosConfirmacao } from '../ui/confirmacao';

/** Tela com formulário que pode ter alterações ainda não salvas. */
export interface ComAlteracoes {
  temAlteracoes(): boolean;
}

/** Pergunta antes de perder o que foi digitado; `true` só quando a pessoa confirma. */
export function confirmarDescarte(dialogos: MatDialog, dados: DadosConfirmacao): Promise<boolean> {
  return firstValueFrom(
    dialogos
      .open<Confirmacao, DadosConfirmacao, boolean>(Confirmacao, { data: dados, width: '440px' })
      .afterClosed()
      .pipe(map((resposta) => resposta === true)),
  );
}

/**
 * Sair da tela (menu, voltar, link) com alterações não salvas pede confirmação. Fechar ou recarregar a aba fica com o
 * `beforeunload` da própria tela, porque ali só o navegador pode perguntar.
 */
export const avisarAlteracoes: CanDeactivateFn<ComAlteracoes> = (tela) =>
  !tela?.temAlteracoes?.() ||
  confirmarDescarte(inject(MatDialog), {
    titulo: 'Sair sem salvar?',
    texto: 'As alterações desta tela ainda não foram salvas e serão perdidas.',
    confirmar: 'Sair sem salvar',
    voltar: 'Continuar editando',
  });
