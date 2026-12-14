import { Component, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { ModuleRecovery } from '../../services/module-recovery';
import { CookiePreferencesService } from './cookie-preferences.service';
import { Icon } from '../../components/icon/icon';
import { refreshCwIcon } from '../../components/icon/icons/refresh-cw';
import { xIcon } from '../../components/icon/icons/x';

@Component({
  selector: 'app-cookie-load-error',
  imports: [Icon],
  templateUrl: './cookie-load-error.html',
})
export class CookieLoadError {
  protected readonly icons = { refresh: refreshCwIcon, x: xIcon };
  readonly recovery = inject(ModuleRecovery);
  readonly cookies = inject(CookiePreferencesService);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    afterNextRender(() => {
      this.dialog()?.nativeElement.showModal();
      this.recovery.cookiesFailed(this.cookies.editing());
    });
  }
}
