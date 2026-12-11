import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { Preferences } from '../../core/preferences';
import { State } from '../../core/state';
import { Icon } from '../../shared/icon';
import { Graph } from '../../shared/graph';
import { demoColumns, demoTables } from '../../mocks/schema';

@Component({
  imports: [FormsModule, Icon, Graph], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="page-heading"><div><div class="page-eyebrow"><app-icon name="GitFork" [size]="16" />{{ prefs.t('Administration') }}</div><h1>{{ prefs.t('Schema Explorer') }}</h1><p>{{ prefs.t('Explore available schemas, table metadata, and relationships.') }}</p></div></div>
  <div class="schema-layout">
    <aside class="surface schema-tree"><label class="input-icon"><app-icon name="Search" [size]="15" /><input [ngModel]="search()" (ngModelChange)="search.set($event)" [placeholder]="prefs.t('Search tables or columns')" /></label>
      @for (connection of state.connections(); track connection.id) {
        <details [open]="connection.id === active()"><summary><app-icon name="Database" [size]="15" />{{ connection.name }}</summary>
          <details open><summary dir="ltr"><app-icon name="GitFork" [size]="15" />analytics</summary>
            @for (item of tables(); track item) { <button class="tree-item" [class.selected]="item === table() && connection.id === active()" (click)="choose(connection.id, item)" dir="ltr"><app-icon name="Table2" [size]="15" />{{ item }}</button> }
          </details>
        </details>
      } @empty { <p class="muted">{{ prefs.t('No data source is available.') }}</p> }
    </aside>
    @if (source(); as data) {
      <section class="surface schema-detail"><div class="chart-toolbar"><div><h2 dir="ltr">analytics.{{ table() }}</h2><p>{{ data.name }} · {{ data.detail }} · {{ prefs.t('Last synchronized') }} {{ data.fields?.['sync'] ? prefs.date(data.fields!['sync']) : '—' }}</p></div><span class="status success"><i></i>{{ prefs.t('Authorized') }}</span></div>
        <div class="result-tabs"><button [class.active]="tab() === 'Columns'" (click)="tab.set('Columns')">{{ prefs.t('Columns') }}</button><button [class.active]="tab() === 'Sample data'" (click)="tab.set('Sample data')">{{ prefs.t('Sample data') }}</button><button [class.active]="tab() === 'Relationships'" (click)="tab.set('Relationships')">{{ prefs.t('Relationships') }}</button></div>
        @if (tab() === 'Relationships') { <app-graph [table]="state.tenant().table" /> }
        @else {
          <div class="table-scroll">
          @if (tab() === 'Columns') {
            <table><thead><tr>@for (item of ['Column', 'Data type', 'Nullable', 'Key', 'Description']; track item) { <th>{{ prefs.t(item) }}</th> }</tr></thead><tbody>
              @for (column of columns(); track column.name) { <tr><td><code dir="ltr">{{ column.name }}</code></td><td dir="ltr">{{ column.type }}</td><td>{{ prefs.t(column.nullable) }}</td><td>{{ column.key || '—' }}</td><td>{{ prefs.t(column.description) }}</td></tr> }
              @empty { <tr><td colspan="5">{{ prefs.t('No results found.') }}</td></tr> }
            </tbody></table>
          } @else {
            <table><thead><tr>@for (column of columns(); track column.name) { <th dir="ltr">{{ column.name }}</th> }</tr></thead><tbody>@for (row of [1, 2, 3, 4, 5]; track row) { <tr>@for (column of columns(); track column.name) { <td dir="ltr">{{ sample(column.name, row) }}</td> }</tr> }</tbody></table>
          }
          </div>
        }
      </section>
    }
  </div></div>`,
})
export class SchemaPage {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  private readonly route = inject(ActivatedRoute);
  private readonly routedSource = toSignal(this.route.queryParamMap.pipe(map(params => params.get('source'))));
  readonly activeSource = signal('');
  readonly active = computed(() => this.activeSource() || this.routedSource() || this.state.connections()[0]?.id || '');
  readonly source = computed(() => this.state.connections().find(item => item.id === this.active()));
  readonly selectedTable = signal('');
  readonly table = computed(() => this.selectedTable() || this.state.tenant().table);
  readonly search = signal('');
  readonly tab = signal('Columns');
  readonly tables = computed(() => demoTables(this.state.tenant().table).filter(table => !this.search() || table.includes(this.search().toLowerCase()) || this.forTable(table).some(column => column.name.includes(this.search().toLowerCase()))));
  readonly columns = computed(() => this.forTable(this.table()).filter(column => !this.search() || this.table().includes(this.search().toLowerCase()) || column.name.includes(this.search().toLowerCase())));
  choose(source: string, table: string) { this.activeSource.set(source); this.selectedTable.set(table); }
  forTable(table: string) {
    return demoColumns(table, this.state.tenant().table);
  }
  sample(column: string, row: number) {
    const values: Record<string, string | number> = { name: ['Desk lamp', 'Canvas tote', 'Travel mug', 'Floor mat', 'Carry case'][row - 1], category: ['Home', 'Accessories', 'Kitchen', 'Home', 'Travel'][row - 1], id: 4280 + row, transaction_id: 5740 + row, customer_id: 1240 + row, posted_at: `2026-06-0${row} 09:30:00`, created_at: `2025-11-0${row}`, period: `2026-0${row}-01`, net_amount: (85.30 + row * 30.2).toFixed(2), status: 'posted', region: ['North', 'South', 'East', 'West'][row % 4] };
    return values[column] ?? '—';
  }
}