import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Preferences } from '../../core/preferences';
import { State } from '../../core/state';
import { Icon } from '../../shared/icon';
import { Modal } from '../../shared/modal';
import { Conversation } from '../../core/models';

@Component({
  imports: [FormsModule, RouterLink, Icon, Modal], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">
    <div class="page-heading"><div><div class="page-eyebrow"><app-icon name="History" [size]="16" />{{ prefs.t('Workspace') }}</div><h1>{{ prefs.t('Query History') }}</h1><p>{{ prefs.t('Revisit previous analyses and continue the conversation.') }}</p></div>
    @if (state.can('ask')) { <a class="btn primary" routerLink="/analytics" [queryParams]="{new: '1'}"><app-icon name="Plus" [size]="17" />{{ prefs.t('New conversation') }}</a> }</div>
    <section class="surface list-card"><div class="table-tools history-tools">
      <label class="input-icon"><app-icon name="Search" [size]="17" /><input [ngModel]="search()" (ngModelChange)="search.set($event); page.set(0)" [placeholder]="prefs.t('Search questions')" /></label>
      <select [ngModel]="database()" (ngModelChange)="database.set($event); page.set(0)" [attr.aria-label]="prefs.t('Data source')"><option value="">{{ prefs.t('All data sources') }}</option>@for (item of state.connections(); track item.id) { <option [value]="item.id">{{ item.name }}</option> }</select>
      <select [ngModel]="status()" (ngModelChange)="status.set($event); page.set(0)" [attr.aria-label]="prefs.t('Status')"><option value="">{{ prefs.t('All statuses') }}</option>@for (item of ['Success', 'Empty', 'Unauthorized', 'Unavailable', 'Failed']; track item) { <option [value]="item">{{ prefs.t(item) }}</option> }</select>
      <input type="date" [ngModel]="from()" (ngModelChange)="from.set($event); page.set(0)" [attr.aria-label]="prefs.t('From date')" />
      <input type="date" [ngModel]="to()" (ngModelChange)="to.set($event); page.set(0)" [attr.aria-label]="prefs.t('To date')" />
    </div><div class="table-scroll"><table><thead><tr>
      @for (label of ['Question', 'Data source', 'User', 'Execution date', 'Status', 'Execution time', 'Rows returned', 'Feedback', 'Actions']; track label) { <th>{{ prefs.t(label) }}</th> }
    </tr></thead><tbody>
      @for (query of filtered().slice(page() * 8, (page() + 1) * 8); track query.id) {
        <tr><td><a class="table-link" routerLink="/analytics" [queryParams]="{c: query.conversation, q: query.id}">{{ prefs.t(query.question) }}</a></td><td>{{ source(query.database) }}</td><td>{{ state.session()?.name }}</td><td>{{ prefs.date(query.timestamp) }}</td><td><span class="status" [class.success]="query.status === 'Success'" [class.warning]="query.status !== 'Success'"><i></i>{{ prefs.t(query.status) }}</span></td><td>{{ prefs.number(query.duration / 1000, 2) }} s</td><td>{{ prefs.number(query.rows.length) }}</td><td>{{ query.feedback ? prefs.t('Submitted') : '—' }}</td><td><button class="icon-btn bordered" (click)="open(query.conversation)" [attr.aria-label]="prefs.t('Conversation options')"><app-icon name="Ellipsis" [size]="17" /></button></td></tr>
      } @empty { <tr><td colspan="9"><div class="empty"><app-icon name="History" /><h3>{{ prefs.t('No queries found') }}</h3><p>{{ prefs.t('Try a different search or filter.') }}</p></div></td></tr> }
    </tbody></table></div>
    <footer class="table-footer"><span>{{ prefs.number(filtered().length) }} {{ prefs.t('queries') }}</span><div class="actions"><button class="icon-btn bordered" [disabled]="page() === 0" (click)="page.update(value => value - 1)" [attr.aria-label]="prefs.t('Previous page')"><app-icon name="ChevronLeft" [size]="15" /></button><span>{{ page() + 1 }} / {{ pages() }}</span><button class="icon-btn bordered" [disabled]="page() + 1 >= pages()" (click)="page.update(value => value + 1)" [attr.aria-label]="prefs.t('Next page')"><app-icon name="ChevronRight" [size]="15" /></button></div></footer></section>
  </div>
  @if (selected(); as item) { <app-modal [title]="prefs.t(confirm() ? 'Delete conversation' : 'Conversation options')" (closed)="selected.set(null)">
    @if (confirm()) {
      <p>{{ prefs.t('Delete this conversation and its query results?') }}</p>
      <div class="form-actions"><button class="btn" (click)="confirm.set(false)">{{ prefs.t('Cancel') }}</button><button class="btn danger" (click)="remove(item)">{{ prefs.t('Delete') }}</button></div>
    } @else {
      <form (ngSubmit)="rename(item)"><label>{{ prefs.t('Name') }}<input name="title" [ngModel]="name()" (ngModelChange)="name.set($event)" required maxlength="96" /></label>
      <div class="form-actions wrap"><button type="button" class="btn danger-text" (click)="confirm.set(true)">{{ prefs.t('Delete') }}</button><a class="btn" routerLink="/analytics" [queryParams]="{c: item.id}">{{ prefs.t('Open conversation') }}</a><button class="btn primary" type="submit" [disabled]="!name().trim()">{{ prefs.t('Save') }}</button></div></form>
    }
  </app-modal> }`,
})
export class HistoryPage {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  readonly search = signal('');
  readonly database = signal('');
  readonly status = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly page = signal(0);
  readonly selected = signal<Conversation | null>(null);
  readonly confirm = signal(false);
  readonly name = signal('');
  readonly filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.state.conversations().flatMap(item => item.queries).filter(item => {
      const date = new Date(item.timestamp).toLocaleDateString('sv-SE', { timeZone: 'Africa/Cairo' });
      return this.prefs.t(item.question).toLowerCase().includes(query) && (!this.database() || item.database === this.database()) &&
        (!this.status() || item.status === this.status()) && (!this.from() || date >= this.from()) && (!this.to() || date <= this.to());
    }).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / 8)));
  source(id: string) { return this.state.connections().find(item => item.id === id)?.name ?? this.prefs.t('Unavailable'); }
  open(id: string) {
    const item = this.state.conversations().find(conversation => conversation.id === id);
    if (item) { this.selected.set(item); this.name.set(item.title); this.confirm.set(false); }
  }
  rename(item: Conversation) {
    if (!this.name().trim()) return;
    this.state.saveConversation({ ...item, title: this.name().trim() }); this.selected.set(null); this.state.notify('Changes saved');
  }
  remove(item: Conversation) {
    this.state.deleteConversation(item.id); this.page.set(0); this.selected.set(null); this.state.notify('Item deleted');
  }
}