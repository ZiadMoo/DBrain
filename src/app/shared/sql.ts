import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Preferences } from '../core/preferences';
import { State } from '../core/state';
import { Icon } from './icon';

@Component({
  selector: 'app-sql', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="sql-box" dir="ltr"><div class="sql-header"><span>SQL</span><button class="icon-btn" (click)="copy()" [attr.aria-label]="prefs.t('Copy SQL')"><app-icon name="Copy" [size]="14" /></button></div>
  <pre><code>@for (line of lines(); track $index) {<span class="sql-line"><span class="line-no" aria-hidden="true">{{ $index + 1 }}</span>@for (part of line; track $index) {<span [class.sql-keyword]="part.keyword">{{ part.text }}</span>}</span>}</code></pre></div>`,
})
export class SqlViewer {
  readonly sql = input.required<string>();
  readonly prefs = inject(Preferences);
  private readonly state = inject(State);
  readonly lines = computed(() => this.sql().split('\n').map(line => line.split(/\b(SELECT|SUM|COUNT|FROM|WHERE|GROUP BY|ORDER BY|AS|AND|OR|CASE|WHEN|THEN|ELSE|END|EXTRACT|MONTH|CAST|DATE)\b/).map((text, index) => ({ text, keyword: index % 2 === 1 }))));
  async copy() {
    if (!this.state.can('sql')) return;
    try { await navigator.clipboard.writeText(this.sql()); this.state.notify('Copied to clipboard'); }
    catch { this.state.notify('Clipboard unavailable'); }
  }
}