import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ANALYTICS_API } from './api';
import { ANALYST_PERMISSIONS, DEFAULT_SESSION, PERMISSIONS, schemaColumns, TENANTS } from '../mocks/demo';
import { Conversation, Permission, Query, RecordItem, Role, Section, Session, Tenant, Workspace } from './models';

export function readLocal<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(`ma.${key}`) ?? 'null') ?? fallback; }
  catch { return fallback; }
}
export function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(`ma.${key}`, JSON.stringify(value)); }
  catch { /* Storage can be disabled by the browser. */ }
}

@Injectable({ providedIn: 'root' })
export class State {
  readonly api = inject(ANALYTICS_API);
  private readonly router = inject(Router);
  readonly session = signal<Session | null>(readLocal('signedOut', false) ? null : readLocal('session', DEFAULT_SESSION));
  readonly tenants = signal<Tenant[]>(readLocal('tenants', TENANTS));
  readonly tenant = computed(() => this.tenants().find(tenant => tenant.id === this.session()?.tenant) ?? TENANTS[0]);
  private readonly workspaces = signal<Record<string, Workspace>>(readLocal('workspaces.v1', {}));
  private readonly seeds = new Map<string, Workspace>();
  readonly workspace = computed(() => this.workspaces()[this.tenant().id] ?? this.initial(this.tenant()));
  readonly actor = computed(() => this.workspace().records.people.find(person => person.detail === this.session()?.email));
  readonly orgRole = computed(() => this.workspace().records.roles.find(role => role.id === this.actor()?.fields?.['role']));
  readonly permissions = computed(() => {
    const role = this.session()?.role;
    if (role === 'admin') return PERMISSIONS;
    if (role !== 'analyst' || this.actor()?.status === 'Paused') return [];
    return this.orgRole()?.permissions ?? ANALYST_PERMISSIONS;
  });
  readonly connections = computed(() => {
    if (this.session()?.role === 'admin') return this.workspace().records.connections;
    if (this.session()?.role !== 'analyst' || !this.can('ask')) return [];
    return this.workspace().records.connections.filter(connection => {
      const access = this.orgRole()?.access ?? [];
      return access.includes('*') || access.some(key => key.startsWith(`${connection.id}.`));
    });
  });
  readonly conversations = computed(() => this.workspace().conversations.filter(item => item.owner === this.session()?.email));
  readonly toast = signal('');
  readonly registration = signal(readLocal<{ id: string; status: 'Under review' | 'Approved' | 'Rejected'; requested: number; email: string; name: string } | null>('registration', null));
  readonly notificationRead = signal<Record<string, boolean>>(readLocal('notifications', {}));
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => writeLocal('workspaces.v1', this.workspaces()));
    effect(() => writeLocal('tenants', this.tenants()));
    effect(() => writeLocal('registration', this.registration()));
    effect(() => writeLocal('notifications', this.notificationRead()));
  }

  workspaceFor(id: string): Workspace | undefined {
    const tenant = this.tenants().find(item => item.id === id);
    return tenant ? this.workspaces()[id] ?? this.initial(tenant) : undefined;
  }
  private initial(tenant: Tenant): Workspace {
    const stored = this.seeds.get(tenant.id);
    if (stored) return stored;
    const workspace = this.api.initialWorkspace(tenant);
    this.seeds.set(tenant.id, workspace);
    return workspace;
  }
  can(permission: Permission) { return this.permissions().includes(permission); }
  canQuery(connection: string, question: string) {
    if (!this.connections().some(item => item.id === connection)) return false;
    if (this.session()?.role === 'admin' || this.orgRole()?.access?.includes('*')) return true;
    const access = this.orgRole()?.access ?? [];
    const columns = ['posted_at', 'status', 'net_amount', ...(/region|منطق/i.test(question) ? ['region'] : [])];
    return columns.every(column => access.includes(`${connection}.analytics.${this.tenant().table}.${column}`));
  }
  visibleColumns(connection: string) {
    if (this.session()?.role === 'admin' || this.orgRole()?.access?.includes('*')) return schemaColumns;
    return schemaColumns.filter(column => this.orgRole()?.access?.includes(`${connection}.analytics.${this.tenant().table}.${column.name}`));
  }
  notify(message: string) {
    this.toast.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 3600);
  }
  changeSession(session: Session | null, go = true) {
    this.session.set(session);
    writeLocal('signedOut', !session);
    writeLocal('session', session);
    if (go) void this.router.navigateByUrl(!session ? '/signin' : session.role === 'platform' ? '/platform' : '/analytics');
  }
  demo(role: Role, tenant = this.tenant().id, go = true) {
    this.changeSession({
      role, tenant, name: role === 'platform' ? 'Taylor Brooks' : role === 'admin' ? 'Alex Morgan' : 'Jordan Lee',
      email: role === 'platform' ? 'taylor@platform.demo' : `${role === 'admin' ? 'alex' : 'jordan'}@${tenant}.demo`,
    }, go);
  }
  mutate(callback: (workspace: Workspace) => Workspace, tenant = this.tenant().id) {
    const entry = this.tenants().find(item => item.id === tenant);
    if (entry) this.workspaces.update(workspaces => ({ ...workspaces, [tenant]: callback(workspaces[tenant] ?? this.initial(entry)) }));
  }
  saveRecord(section: Section, record: RecordItem, tenant = this.tenant().id) {
    this.mutate(workspace => {
      const records = workspace.records[section];
      const updated = records.some(item => item.id === record.id) ? records.map(item => item.id === record.id ? record : item) : [...records, record];
      return { ...workspace, records: { ...workspace.records, [section]: updated } };
    }, tenant);
  }
  deleteRecord(section: Section, id: string) {
    this.mutate(workspace => ({ ...workspace, records: {
      ...workspace.records, [section]: workspace.records[section].filter(item => item.id !== id),
    } }));
  }
  saveConversation(conversation: Conversation, tenant = this.tenant().id) {
    this.mutate(workspace => ({ ...workspace, conversations: workspace.conversations.some(item => item.id === conversation.id)
      ? workspace.conversations.map(item => item.id === conversation.id ? conversation : item)
      : [conversation, ...workspace.conversations] }), tenant);
  }
  appendQuery(conversation: Conversation, query: Query, tenant: string) {
    this.mutate(workspace => {
      const current = workspace.conversations.find(item => item.id === conversation.id) ?? conversation;
      const updated = { ...current, queries: [...current.queries, query] };
      return { ...workspace, conversations: [updated, ...workspace.conversations.filter(item => item.id !== updated.id)] };
    }, tenant);
  }
  feedback(query: Query, feedback: NonNullable<Query['feedback']>) {
    const conversation = this.conversations().find(item => item.id === query.conversation);
    if (conversation) this.saveConversation({ ...conversation, queries: conversation.queries.map(item => item.id === query.id ? { ...item, feedback } : item) });
  }
  deleteConversation(id: string) {
    this.mutate(workspace => ({ ...workspace, conversations: workspace.conversations.filter(item => item.id !== id || item.owner !== this.session()?.email) }));
  }
  register(name: string, industry: string, admin: string, email: string) {
    const id = `org-${crypto.randomUUID().slice(0, 8)}`;
    const tenant: Tenant = { id, name, industry, initials: name.split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join(''), table: 'transactions', metric: 'Revenue', factor: 1 };
    this.tenants.update(items => [...items, tenant]);
    const workspace = this.initial(tenant);
    this.mutate(() => ({ records: { ...workspace.records, people: [{ id: 'owner', name: admin, detail: email, status: 'Active', meta: 'Workspace administrator', fields: { role: 'administrator' } }], connections: [], rules: [], semantic: [], reports: [], alerts: [], insights: [] }, conversations: [] }), id);
    this.registration.set({ id, status: 'Under review', requested: Date.now(), name: admin, email });
  }
  resolveRegistration() {
    const registration = this.registration();
    if (registration?.status === 'Under review' && Date.now() - registration.requested >= 1800) {
      const status = /@(?:gmail|yahoo|example)\./i.test(registration.email) ? 'Rejected' : 'Approved';
      this.registration.set({ ...registration, status });
    }
  }
}