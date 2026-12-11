import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Preferences } from './core/preferences';
import { State } from './core/state';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root', imports: [RouterOutlet, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet />
    @if (state.toast(); as message) {
      <div class="toast" role="status"><app-icon name="Check" [size]="18" />{{ prefs.t(message) }}</div>
    }`,
})
export class App {
  readonly prefs = inject(Preferences);
  readonly state = inject(State);
}