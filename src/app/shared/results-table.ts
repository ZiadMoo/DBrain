import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { ResultRow } from '../core/models';
import { Preferences } from '../core/preferences';
import { State } from '../core/state';
import { Icon } from './icon';
import { Modal } from './modal';
import { money } from '../mocks/demo';

type Key = keyof ResultRow;
const columns: { key: Key; label: string }[] = [
  { key: 'period', label: 'Period' }, { key: 'revenue', label: 'Net revenue' }, { key: 'previous', label: 'Prior revenue' }, { key: 'orders', label: 'Transactions' },
];
export function download(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadResultsCsv(results: ResultRow[], keys = columns.map(column => column.key)) {
  const rows = results.map(row => keys.map(key => row[key]));
  const csv = [keys, ...rows].map(row => row.map(cell => '"' + String(cell).replaceAll('"', '""') + '"').join(',')).join('\r\n');
  download(csv, 'analytics.csv', 'text/csv;charset=utf-8');
}

@Component({
  selector: 'app-results-table', imports: [FormsModule, Icon, Modal, MatTableModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="table-tools">
    <label class="input-icon compact-input"><app-icon name="Search" [size]="15" /><input [ngModel]="search()" (ngModelChange)="search.set($event); page.set(0)" [placeholder]="prefs.t('Search rows')" /></label>
    <div class="actions">
      <details class="details-menu"><summary class="btn"><app-icon name="ListFilter" [size]="15" />{{ prefs.t('Filters') }}@if (minimum() !== null) { <span class="status success">1</span> }</summary><div class="menu-panel table-filter">
        <label>{{ prefs.t('Minimum net revenue') }}<input type="number" min="0" [ngModel]="minimum()" (ngModelChange)="minimum.set($event); page.set(0)" /></label>
        <button class="btn" (click)="minimum.set(null); page.set(0)">{{ prefs.t('Clear filter') }}</button>
      </div></details>
      <details class="details-menu"><summary class="btn"><app-icon name="ListFilter" [size]="15" />{{ prefs.t('Columns') }}</summary><div class="menu-panel">@for (column of columns; track column.key) { <label class="checkbox"><input type="checkbox" [checked]="visible().includes(column.key)" (change)="toggle(column.key)" />{{ prefs.t(column.label) }}</label> }</div></details>
      @if (!embedded()) { <button class="icon-btn bordered" (click)="full.set(true)" [attr.aria-label]="prefs.t('Expand table')"><app-icon name="Expand" [size]="16" /></button> }
      @if (state.can('export')) { <details class="details-menu"><summary class="btn"><app-icon name="Download" [size]="15" />{{ prefs.t('Export') }}</summary><div class="menu-panel">
        @for (format of ['CSV', 'Excel', 'JSON']; track format) { <button class="menu-item" (click)="export(format)">{{ format }}</button> }
      </div></details> }
    </div>
  </div>
  <div class="table-scroll"><table mat-table [dataSource]="paged()" [trackBy]="trackRow" [attr.aria-label]="prefs.t('Result table')">
    @for (column of columns; track column.key) {
      <ng-container [matColumnDef]="column.key">
        <th mat-header-cell *matHeaderCellDef [style.width.px]="widths()[column.key]" [attr.aria-sort]="sort().key === column.key ? sort().reverse ? 'descending' : 'ascending' : 'none'">
          <button (click)="sortBy(column.key)">{{ prefs.t(column.label) }} @if (sort().key === column.key) { <app-icon [name]="sort().reverse ? 'ArrowDown' : 'ArrowUp'" [size]="13" /> }</button>
          <button class="column-resizer" (pointerdown)="resize($event, column.key)" [attr.aria-label]="prefs.t('Resize column')" [title]="prefs.t('Resize column')"></button>
        </th>
        <td mat-cell *matCellDef="let row"><button class="cell" (click)="copy(format(row, column.key))" [title]="prefs.t('Copy value')">{{ format(row, column.key) }}</button></td>
      </ng-container>
    }
    <tr mat-header-row *matHeaderRowDef="displayed(); sticky: true"></tr>
    <tr mat-row *matRowDef="let row; columns: displayed()"></tr>
    <tr *matNoDataRow><td [attr.colspan]="shown().length">{{ prefs.t('No results found.') }}</td></tr>
  </table></div>
  <footer class="table-footer"><span>{{ prefs.number(filtered().length) }} {{ prefs.t('rows') }}</span><div class="actions"><button class="icon-btn bordered" [disabled]="page() === 0" (click)="page.update(value => value - 1)" [attr.aria-label]="prefs.t('Previous page')"><app-icon name="ChevronLeft" [size]="16" /></button><span>{{ prefs.number(page() + 1) }} / {{ prefs.number(pageCount()) }}</span><button class="icon-btn bordered" [disabled]="page() + 1 >= pageCount()" (click)="page.update(value => value + 1)" [attr.aria-label]="prefs.t('Next page')"><app-icon name="ChevronRight" [size]="16" /></button></div></footer>
  @if (full()) { <app-modal [title]="prefs.t('Result table')" [wide]="true" (closed)="full.set(false)"><app-results-table [rows]="rows()" [embedded]="true" /></app-modal> }`,
})
export class ResultsTable {
  readonly rows = input.required<ResultRow[]>();
  readonly embedded = input(false);
  readonly prefs = inject(Preferences);
  readonly state = inject(State);
  readonly columns = columns;
  readonly search = signal('');
  readonly minimum = signal<number | null>(null);
  readonly page = signal(0);
  readonly full = signal(false);
  readonly visible = signal<Key[]>(columns.map(column => column.key));
  readonly widths = signal<Partial<Record<Key, number>>>({});
  readonly sort = signal<{ key: Key; reverse: boolean } | { key: null; reverse: false }>({ key: null, reverse: false });
  readonly shown = computed(() => columns.filter(column => this.visible().includes(column.key)));
  readonly displayed = computed(() => this.shown().map(column => column.key));
  readonly trackRow = (_index: number, row: ResultRow) => row.period;
  readonly filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    const minimum = this.minimum();
    const rows = this.rows().filter(row => (minimum === null || row.revenue >= minimum)
      && this.shown().some(column => this.format(row, column.key).toLowerCase().includes(query)));
    const { key, reverse } = this.sort();
    return key ? [...rows].sort((a, b) => (typeof a[key] === 'number' ? Number(a[key]) - Number(b[key]) : String(a[key]).localeCompare(String(b[key]))) * (reverse ? -1 : 1)) : rows;
  });
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / 6)));
  readonly paged = computed(() => this.filtered().slice(this.page() * 6, (this.page() + 1) * 6));
  format(row: ResultRow, key: Key) {
    if (key === 'period') return this.prefs.t(row.period);
    return key === 'orders' ? this.prefs.number(row[key]) : money(row[key], this.prefs.language());
  }
  sortBy(key: Key) { this.sort.update(old => ({ key, reverse: old.key === key && !old.reverse })); this.page.set(0); }
  toggle(key: Key) {
    if (this.visible().length === 1 && this.visible().includes(key)) return;
    this.visible.update(old => old.includes(key) ? old.filter(item => item !== key) : [...old, key]);
    this.page.set(0);
  }
  resize(event: PointerEvent, key: Key) {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    const start = event.clientX;
    const width = target.parentElement?.offsetWidth ?? 130;
    target.setPointerCapture(event.pointerId);
    const direction = this.prefs.language() === 'ar' ? -1 : 1;
    target.onpointermove = move => this.widths.update(old => ({ ...old, [key]: Math.max(75, width + (move.clientX - start) * direction) }));
    target.onlostpointercapture = () => { target.onpointermove = null; };
  }
  async copy(value: string) {
    try { await navigator.clipboard.writeText(value); this.state.notify('Copied to clipboard'); }
    catch { this.state.notify('Clipboard unavailable'); }
  }
  async export(format: string) {
    if (!this.state.can('export')) return;
    const keys = this.shown().map(column => column.key);
    const rows = this.filtered().map(row => keys.map(key => row[key]));
    if (format === 'JSON') {
      download(JSON.stringify(rows.map(row => Object.fromEntries(keys.map((key, index) => [key, row[index]]))), null, 2), 'analytics.json', 'application/json');
    } else if (format === 'Excel') {
      try {
        const { Workbook } = await import('exceljs');
        const workbook = new Workbook();
        const sheet = workbook.addWorksheet('Results');
        sheet.addRow(keys);
        sheet.addRows(rows);
        download(await workbook.xlsx.writeBuffer() as ArrayBuffer, 'analytics.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      } catch { this.state.notify('Export failed'); }
    } else {
      downloadResultsCsv(this.filtered(), keys);
    }
  }
}