import { Component, afterNextRender, inject } from '@angular/core';
import { ModuleRecovery } from '../../services/module-recovery';
import { Icon } from '../../components/icon/icon';
import { refreshCwIcon } from '../../components/icon/icons/refresh-cw';

@Component({
  selector: 'app-rigby-load-error',
  imports: [Icon],
  templateUrl: './rigby-load-error.html',
})
export class RigbyLoadError {
  protected readonly icons = { refresh: refreshCwIcon };
  readonly recovery = inject(ModuleRecovery);
  constructor() {
    afterNextRender(() => this.recovery.greetingFailed());
  }
}
