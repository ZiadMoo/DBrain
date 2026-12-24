import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { FREQUENCIES } from '../records/catalog';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Conversation, Query } from '../../core/models';
import { Preferences } from '../../core/preferences';
import { State } from '../../core/state';
import { BRAND, money, SAMPLE_QUESTION, totals } from '../../mocks/demo';
import { Chart } from '../../shared/chart';
import { Graph } from '../../shared/graph';
import { Icon } from '../../shared/icon';
import { Modal } from '../../shared/modal';
import { Permit } from '../../shared/permission';
import { download, downloadResultsCsv, ResultsTable } from '../../shared/results-table';
import { SqlViewer } from '../../shared/sql';

@Component({
  imports: [FormsModule, RouterLink, Icon, Chart, Graph, Modal, ResultsTable, SqlViewer, Permit],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './analytics.html',
})
export class AnalyticsPage {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  readonly timeline = viewChild<ElementRef<HTMLElement>>('timeline');
  readonly composer = viewChild<ElementRef<HTMLTextAreaElement>>('composer');
  readonly selected = signal<string | null | undefined>(undefined);
  readonly conversation = computed(() => {
    const id = this.selected();
    const items = this.state.conversations();
    return id === undefined ? items[0] : items.find(item => item.id === id);
  });
  readonly question = signal('');
  readonly database = signal('');
  readonly effectiveDb = computed(() => this.state.connections().find(item => item.id === this.database())?.id ?? this.state.connections()[0]?.id ?? '');
  readonly pending = signal<{ question: string; stage: string; preview?: string } | null>(null);
  readonly panel = signal(typeof window === 'undefined' || window.innerWidth > 995);
  readonly panelWidth = signal(302);
  readonly tab = signal<'Details' | 'SQL' | 'Lineage'>('SQL');
  readonly activeTab = computed(() => {
    const tab = this.tab();
    return tab === 'SQL' && !this.state.can('sql') || tab === 'Lineage' && !this.state.can('lineage') ? 'Details' : tab;
  });
  readonly resultTabs = signal<Record<string, 'Visualization' | 'Data table'>>({});
  readonly picked = signal<string | null>(null);
  readonly latest = computed(() => this.conversation()?.queries.find(query => query.id === this.picked()) ?? this.conversation()?.queries.at(-1));
  readonly dialog = signal<'feedback' | 'sql' | 'rename' | 'report' | 'delete' | null>(null);
  readonly feedbackQuery = signal<Query | null>(null);
  readonly feedbackVote = signal<'down' | 'correction'>('down');
  readonly reason = signal('Incorrect answer');
  readonly note = signal('');
  readonly brand = BRAND;
  readonly draftName = signal('');
  readonly reportFrequency = signal('');
  readonly reportTime = signal('');
  readonly reportFrequencies = FREQUENCIES;
  readonly canned = [SAMPLE_QUESTION, 'Compare revenue across regions.', 'What was our revenue this month?', 'Show monthly revenue for the last 12 months.'];
  readonly followUps = ['Break this down by region', 'Show the last 12 months'];
  private task?: Subscription;
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.has('new') || params.has('ask') ? null : params.get('c') ?? undefined;
      if (id && id === this.selected() && params.get('q') === this.picked()) return;
      this.stop();
      this.selected.set(id);
      this.picked.set(params.get('q'));
      this.question.set(params.get('ask') ?? '');
      this.database.set(this.conversation()?.queries.at(-1)?.database ?? '');
      this.timeline()?.nativeElement.scrollTo({ top: 0 });
      if (params.has('ask')) setTimeout(() => this.composer()?.nativeElement.focus());
    });
    effect(() => {
      this.state.session();
      untracked(() => this.stop());
    });
    this.destroy.onDestroy(() => this.task?.unsubscribe());
  }
  hints(query?: Query) {
    if (!query) return this.canned;
    return query.breakdown ? ['Show the last 12 months', 'What was our revenue this month?'] : this.followUps;
  }
  promptText(text: string) { return this.prefs.t(text); }
  submit(text = this.question()) {
    const question = text.trim();
    const session = this.state.session();
    const db = this.effectiveDb();
    if (!question || !session || !db || this.pending() || !this.state.can('ask')) return;
    const tenant = this.state.tenant();
    const dialect = this.databaseEngine(db) ?? 'PostgreSQL';
    const rules = this.state.workspace().records.rules.filter(rule => rule.status === 'Active' && (rule.fields?.['database'] ?? 'warehouse') === db && rule.fields?.['table'] === tenant.table).map(rule => rule.name);
    const current = this.conversation();
    const conversation: Conversation = current ?? { id: crypto.randomUUID(), owner: session.email, title: question.length > 45 ? question.slice(0, 45) + '…' : question, saved: false, queries: [] };
    this.question.set('');
    this.pending.set({ question, stage: 'Understanding your question' });
    this.scrollToBottom();
    this.task = this.state.api.ask({
      tenant, session, conversation: conversation.id, question, database: db,
      allowed: this.state.canQuery(db, question),
      unavailable: this.state.connections().find(item => item.id === db)?.status === 'Warning',
      trendContext: !!current?.queries.length, dialect, rules,
    }).subscribe({
      next: event => {
        if ('stage' in event) this.pending.set({ question, stage: event.stage });
        else if ('preview' in event) this.pending.set({ question, stage: 'Preparing visualization', preview: event.preview });
        else {
          this.state.appendQuery(conversation, event.result, tenant.id);
          this.selected.set(conversation.id);
          this.picked.set(event.result.id);
          this.pending.set(null);
          this.scrollToBottom(true);
          void this.router.navigate([], { relativeTo: this.route, queryParams: { c: conversation.id, q: event.result.id }, replaceUrl: true });
        }
      },
      error: () => { this.pending.set(null); this.state.notify('The query could not be completed'); },
    });
  }
  stop(restore = false) {
    const pending = restore ? this.pending() : null;
    this.task?.unsubscribe();
    if (restore && pending) this.question.set(pending.question);
    this.pending.set(null);
  }
  keyboard(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault(); this.submit();
    }
  }
  scrollToBottom(answer = false) {
    requestAnimationFrame(() => {
      const timeline = this.timeline()?.nativeElement;
      if (!timeline) return;
      const last = timeline.querySelector<HTMLElement>('.turn:last-child');
      timeline.scrollTo({ top: answer && last ? last.offsetTop - timeline.offsetTop - 24 : timeline.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  }
  formatted(value: number, compact = true) { return money(value, this.prefs.language(), compact); }
  downloadCsv(query: Query) {
    if (this.state.can('export') && this.state.can('answers')) downloadResultsCsv(query.rows);
  }
  downloadSql(query: Query) {
    if (this.state.can('export') && this.state.can('sql') && this.selectedTable(query)) {
      download(query.sql, 'analytics.sql', 'text/plain;charset=utf-8');
    }
  }
  readonly totals = totals;
  readonly columnName = (column: { name: string }) => column.name;
  view(query: Query) { this.picked.set(query.id); this.panel.set(true); this.tab.set('Details'); }
  selectedTable(query: Query) {
    const connection = this.state.connections().some(item => item.id === query.database);
    return connection && query.sql ? this.state.tenant().table : '';
  }
  showRows(id: string) {
    this.changeResult(id, 'Data table');
    if (matchMedia('(max-width: 995px)').matches) this.panel.set(false);
    this.timeline()?.nativeElement.querySelector(`[data-query-id="${CSS.escape(id)}"] .result-card`)?.scrollIntoView({ block: 'nearest' });
  }
  changeResult(id: string, view: 'Visualization' | 'Data table') { this.resultTabs.update(tabs => ({ ...tabs, [id]: view })); }
  databaseEngine(id: string) { return this.state.connections().find(item => item.id === id)?.detail; }
  databaseName(id: string) { return this.state.connections().find(item => item.id === id)?.name ?? this.prefs.t('Unavailable'); }
  feedback(query: Query, vote: 'up' | 'down' | 'correction') {
    if (vote === 'up') {
      this.state.feedback(query, { vote }); this.state.notify('Thanks for your feedback');
    } else {
      this.feedbackQuery.set(query); this.feedbackVote.set(vote); this.note.set(''); this.reason.set('Incorrect answer'); this.dialog.set('feedback');
    }
  }
  saveFeedback() {
    const query = this.feedbackQuery();
    if (!query) return;
    this.state.feedback(query, { vote: this.feedbackVote(), reason: this.reason(), note: this.note() });
    this.dialog.set(null); this.state.notify('Thanks for your feedback');
  }
  favorite() {
    const conversation = this.conversation();
    if (conversation) this.state.saveConversation({ ...conversation, saved: !conversation.saved });
  }
  openName(kind: 'rename' | 'report', query?: Query) {
    this.feedbackQuery.set(query ?? null);
    this.draftName.set(kind === 'rename' ? this.conversation()?.title ?? '' : 'Revenue analysis');
    this.reportFrequency.set('');
    this.reportTime.set('');
    this.dialog.set(kind);
  }
  confirmName() {
    const name = this.draftName().trim();
    const conversation = this.conversation();
    if (!name || !conversation) return;
    if (this.dialog() === 'rename') this.state.saveConversation({ ...conversation, title: name });
    if (this.dialog() === 'report' && this.state.can('reports')) {
      const query = this.feedbackQuery();
      const frequency = this.state.can('schedule') ? this.reportFrequency() : '';
      const time = this.state.can('schedule') ? this.reportTime() : '';
      if (!!frequency !== !!time) return;
      const fields = { conversation: conversation.id, query: query?.id ?? '', database: query?.database ?? '', owner: conversation.owner };
      this.state.saveRecord('reports', {
        id: crypto.randomUUID(), name, detail: query?.question ?? '', status: 'Active', meta: frequency || 'Unscheduled',
        fields: frequency ? { ...fields, frequency, time, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : fields,
      });
      this.state.notify('Report saved');
    }
    this.dialog.set(null);
  }
  remove() {
    const id = this.conversation()?.id;
    if (id) this.state.deleteConversation(id);
    this.dialog.set(null);
    void this.router.navigate(['/analytics'], { queryParams: { new: '1' } });
  }

  resize(event: PointerEvent) {
    const element = event.currentTarget as HTMLElement;
    const start = event.clientX;
    const width = this.panelWidth();
    const multiplier = this.prefs.language() === 'ar' ? 1 : -1;
    element.setPointerCapture(event.pointerId);
    element.onpointermove = move => this.panelWidth.set(Math.max(260, Math.min(460, width + (move.clientX - start) * multiplier)));
    element.onlostpointercapture = () => { element.onpointermove = null; };
  }
}
