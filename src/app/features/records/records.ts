import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Preferences } from '../../core/preferences';
import { RecordItem, Section, Status, Permission } from '../../core/models';
import { State } from '../../core/state';
import { Chart } from '../../shared/chart';
import { ResultsTable } from '../../shared/results-table';
import { Icon } from '../../shared/icon';
import { Modal } from '../../shared/modal';
import { PERMISSIONS, schemaColumns, totals } from '../../mocks/demo';
import { demoColumns, demoTables } from '../../mocks/schema';
import { CATALOG, Field, FREQUENCIES, PROVIDERS, STATUSES, TIME_ZONES } from './catalog';

type Editor = 'edit' | 'view' | 'delete' | 'schedule' | 'access' | null;
const titles: Record<Section, string> = {
  people: 'Employees', roles: 'Roles & Permissions', connections: 'Data Connections', rules: 'Business Rules',
  semantic: 'Semantic Layer', reports: 'Reports', alerts: 'Alerts', insights: 'Insights',
  companies: 'Company Directory', monitoring: 'Platform Monitoring',
};
@Component({
  imports: [FormsModule, ReactiveFormsModule, RouterLink, Icon, Modal, Chart, ResultsTable],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './records.html',
})
export class RecordsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  readonly section = toSignal(this.route.data.pipe(map(data => data['nav'].path as Section)), { initialValue: 'people' as Section });
  readonly title = computed(() => titles[this.section()]);
  readonly config = computed(() => CATALOG[this.section()]);
  readonly search = signal('');
  readonly status = signal('');
  readonly roleFilter = signal('');
  readonly page = signal(0);
  readonly mode = signal<Editor>(null);
  readonly record = signal<RecordItem | null>(null);
  readonly busy = signal(false);
  readonly formError = signal('');
  readonly wizard = signal(0);
  readonly tested = signal<boolean | null>(null);
  readonly draftFields = signal<Partial<Record<string, string>>>({});
  readonly selectedPermissions = signal<Permission[]>([]);
  readonly selectedAccess = signal<string[]>([]);
  readonly password = signal('');
  readonly roleAccess = signal<string[]>([]);
  readonly providers = PROVIDERS;
  readonly statuses = STATUSES;
  readonly frequencies = FREQUENCIES;
  readonly timeZones = TIME_ZONES;
  readonly schemaColumns = schemaColumns;
  readonly groups = [{ title: 'Analytics permissions', permissions: PERMISSIONS.slice(0, 7).filter(permission => permission !== 'insights') }, { title: 'Reporting permissions', permissions: PERMISSIONS.slice(7) }];
  readonly steps = ['Provider', 'Connection details', 'Test connection', 'Discover schema', 'Access', 'Review'];
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(96)] }),
    detail: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    status: new FormControl<Status>('Active', { nonNullable: true }),
    meta: new FormControl('', { nonNullable: true }),
  });
  readonly roleOptions = computed(() => this.state.workspace().records.roles);
  readonly readonlySection = computed(() => !this.config().add);
  readonly sourceRecords = computed(() => {
    const section = this.section();
    if (section === 'companies') return this.state.tenants().map(tenant => {
      const seeded = this.state.workspace().records.companies.find(item => item.id === tenant.id);
      const registration = this.state.registration();
      return seeded ?? { id: tenant.id, name: tenant.name, detail: tenant.industry, status: registration?.id === tenant.id ? registration.status : 'Approved' as Status, meta: 'New', fields: { registered: registration?.id === tenant.id ? new Date(registration.requested).toISOString() : '2026-12-11', users: '1', connections: '0' } };
    });
    const records = this.state.workspace().records[section];
    return section === 'reports' && this.state.session()?.role === 'analyst'
      ? records.filter(item => item.fields?.['owner'] === this.state.session()?.email) : records;
  });
  readonly filtered = computed(() => this.sourceRecords().filter(item => {
    const matches = [item.name, item.detail, item.meta, item.status].some(value => value.toLowerCase().includes(this.search().trim().toLowerCase()));
    return matches && (!this.status() || item.status === this.status()) && (!this.roleFilter() || item.fields?.['role'] === this.roleFilter());
  }));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / 8)));
  readonly paged = computed(() => this.filtered().slice(this.page() * 8, (this.page() + 1) * 8));
  readonly fields = computed(() => this.config().fields.filter(field => this.section() !== 'connections' || field.key !== 'port' || !['Snowflake', 'Google BigQuery'].includes(this.provider())));
  readonly provider = signal('PostgreSQL');
  readonly editingConnection = computed(() => this.section() === 'connections' && !this.record());
  readonly reportQuery = computed(() => {
    const record = this.record();
    if (this.section() !== 'reports' || !record) return undefined;
    const conversation = this.state.conversations().find(item => item.id === record.fields?.['conversation']);
    return conversation?.queries.find(item => item.id === record.fields?.['query']) ?? conversation?.queries.at(-1);
  });

  show(mode: NonNullable<Editor>, item?: RecordItem) {
    this.record.set(item ?? null); this.mode.set(mode); this.formError.set(''); this.tested.set(null); this.wizard.set(0);
    this.password.set(''); this.busy.set(false);
    const section = this.section();
    this.form.reset({
      name: item?.name ?? '', detail: item?.detail ?? (section === 'connections' ? 'PostgreSQL' : ''),
      meta: item?.meta ?? (section === 'semantic' ? 'Metric' : section === 'connections' ? 'analytics' : ''),
      status: item?.status ?? (section === 'people' ? 'Invited' : section === 'connections' ? 'Healthy' : 'Active'),
    });
    this.provider.set(item?.detail ?? 'PostgreSQL');
    const fields = { ...item?.fields };
    if (section === 'rules' && item && !fields['database']) fields['database'] = 'warehouse';
    this.draftFields.set(fields);
    this.selectedPermissions.set(item?.permissions ?? []);
    this.selectedAccess.set(item?.access ?? []);
    this.roleAccess.set(item && section === 'connections' ? this.connectionRoles(item) : []);
  }
  close() { if (!this.busy()) this.mode.set(null); }
  field(key: string, value: string) { this.draftFields.update(fields => ({ ...fields, [key]: value })); }
  fieldChange(key: string, value: string) {
    this.field(key, value);
    if (this.section() === 'rules') {
      if (key === 'database') this.field('table', '');
      if (key === 'database' || key === 'table') this.field('column', '');
    }
    if (this.section() === 'reports' && key === 'conversation') {
      const latest = this.state.conversations().find(item => item.id === value)?.queries.at(-1);
      if (latest) { this.field('query', latest.id); this.field('database', latest.database); }
    }
  }
  async uploadRule(event: Event) {
    if (!(event.target instanceof HTMLInputElement)) return;
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    if (!/\.(txt|md)$/i.test(file.name) || file.size > 32_768) {
      this.formError.set('Choose a TXT or Markdown file up to 32 KB.');
      return;
    }
    this.busy.set(true);
    try {
      const definition = (await file.text()).trim();
      if (!definition || definition.includes('\0')) {
        this.formError.set('Choose a file containing a text definition.');
        return;
      }
      this.form.controls.detail.setValue(definition);
      this.field('ruleFile', file.name);
      if (!this.form.controls.name.value.trim()) {
        this.form.controls.name.setValue(file.name.replace(/\.[^.]+$/, '').slice(0, 96));
      }
      this.formError.set('');
    } catch {
      this.formError.set('Could not read the business rule file.');
    } finally {
      this.busy.set(false);
    }
  }
  rulePreview(definition: string) {
    return definition.length > 140 ? definition.slice(0, 137) + '?' : definition;
  }
  syncRule(item: RecordItem) {
    this.state.api.save(item).pipe(takeUntilDestroyed(this.destroy)).subscribe(saved => {
      this.state.saveRecord(this.section(), { ...saved, fields: { ...saved.fields, sync: new Date().toISOString() } });
      this.state.notify('Business context synchronized');
    });
  }
  changeProvider(provider: string) { this.provider.set(provider); this.form.controls.detail.setValue(provider); this.tested.set(null); }
  roleName(item: RecordItem) { return this.roleOptions().find(role => role.id === item.fields?.['role'])?.name ?? item.meta; }
  options(field: Field): { id: string; name: string }[] {
    if (field.key === 'role') return this.roleOptions().filter(role => role.id !== 'administrator');
    if (field.key === 'database' && this.section() !== 'connections') return this.state.connections();
    if (this.section() === 'rules' && field.key === 'table') {
      return this.draftFields()['database'] ? this.tables().map(name => ({ id: name, name })) : [];
    }
    if (this.section() === 'rules' && field.key === 'column') {
      return this.columnsFor(this.draftFields()['table'] ?? '').map(({ name }) => ({ id: name, name }));
    }
    if (field.key === 'conversation') return this.state.conversations().filter(item => item.queries.length).map(item => ({ id: item.id, name: item.title }));
    return (field.options ?? []).map(value => ({ id: value, name: value }));
  }
  isSelect(field: Field) { return this.section() === 'rules' && ['table', 'column'].includes(field.key) || !!field.options || ['role', 'conversation'].includes(field.key) || field.key === 'database' && this.section() !== 'connections'; }
  activeText(item: RecordItem) { return item.status === 'Active' ? 'Pause' : 'Activate'; }
  readonly tables = computed(() => demoTables(this.state.tenant().table));
  connectionKeys(id: string) { return this.tables().flatMap(table => this.tableKeys(id, table)); }
  tableKeys(id: string, table: string) { return demoColumns(table, this.state.tenant().table).map(column => `${id}.analytics.${table}.${column.name}`); }
  columnsFor(table: string) { return demoColumns(table, this.state.tenant().table); }
  togglePermission(permission: Permission) { this.selectedPermissions.update(items => items.includes(permission) ? items.filter(item => item !== permission) : [...items, permission]); }
  hasKey(key: string) { return this.selectedAccess().includes('*') || this.selectedAccess().includes(key); }
  allKeys(keys: string[]) { return !!keys.length && keys.every(key => this.hasKey(key)); }
  someKeys(keys: string[]) { return !this.allKeys(keys) && keys.some(key => this.hasKey(key)); }
  selectKeys(keys: string[]) {
    const checked = this.allKeys(keys);
    const previous = this.selectedAccess().includes('*') ? this.state.workspace().records.connections.flatMap(item => this.connectionKeys(item.id)) : this.selectedAccess();
    this.selectedAccess.set(checked ? previous.filter(key => !keys.includes(key)) : [...new Set([...previous, ...keys])]);
  }
  toggleRole(id: string) { this.roleAccess.update(items => items.includes(id) ? items.filter(item => item !== id) : [...items, id]); }
  nextStep() {
    const stage = this.wizard();
    if (stage === 1 && (!this.form.controls.name.value.trim() || this.fields().some(field => field.required && !this.draftFields()[field.key]?.trim()))) {
      this.formError.set('Complete all required fields.'); return;
    }
    if (stage === 2 && !this.tested()) return;
    this.formError.set(''); this.wizard.update(step => step + 1);
  }
  test(item?: RecordItem) {
    if (this.busy()) return;
    this.busy.set(true);
    this.state.api.testConnection(item ? item.fields?.['host'] ?? item.name : this.draftFields()['host'] ?? '').pipe(takeUntilDestroyed(this.destroy)).subscribe(success => {
      this.busy.set(false); this.tested.set(success);
      this.state.notify(success ? 'Connection test passed' : 'Connection test failed');
      if (item) this.state.saveRecord('connections', { ...item, status: success ? 'Healthy' : 'Warning' });
    });
  }
  sync(item: RecordItem) {
    if (this.busy()) return;
    this.busy.set(true);
    this.state.api.save(item).pipe(takeUntilDestroyed(this.destroy)).subscribe(saved => {
      this.state.saveRecord('connections', { ...saved, fields: { ...saved.fields, sync: new Date().toISOString() } });
      this.busy.set(false); this.state.notify('Schema synchronized');
    });
  }
  submit() {
    const section = this.section();
    const current = this.record();
    const values = this.form.getRawValue();
    const fields = Object.fromEntries(Object.entries(this.draftFields()).flatMap(([key, value]) => value === undefined ? [] : [[key, value]]));
    const name = values.name.trim();
    const detail = values.detail.trim();
    if (!name || !detail || this.fields().some(field => field.required && !fields[field.key]?.trim())) {
      this.formError.set('Complete all required fields.'); return;
    }
    if (section === 'people' && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(detail) || this.sourceRecords().some(item => item.id !== current?.id && item.detail.toLowerCase() === detail.toLowerCase()))) {
      this.formError.set('Enter a valid and unique work email.'); return;
    }
    if (section === 'rules' && (
      !this.state.connections().some(item => item.id === fields['database']) ||
      !this.tables().includes(fields['table']) ||
      fields['column'] && !this.columnsFor(fields['table']).some(column => column.name === fields['column'])
    )) {
      this.formError.set('Select a valid database, table, and optional column.');
      return;
    }
    if (section === 'reports') {
      fields['owner'] = current?.fields?.['owner'] || this.state.session()?.email || '';
      if (this.state.can('schedule')) {
        if (!!fields['frequency'] !== !!fields['time']) {
          this.formError.set('Choose both a frequency and an execution time.');
          return;
        }
        if (fields['frequency']) fields['timezone'] ||= Intl.DateTimeFormat().resolvedOptions().timeZone;
      }
    }
    if (section === 'connections') {
      fields['authorizedRoles'] = this.roleAccess().join(',');
      if (!current) fields['sync'] = new Date().toISOString();
    }
    const saved: RecordItem = {
      id: current?.id ?? crypto.randomUUID(), name, detail, status: values.status, fields,
      meta: section === 'people' ? this.roleOptions().find(item => item.id === fields['role'])?.name ?? ''
        : section === 'roles' ? 'Custom role' : section === 'reports' ? fields['frequency'] || 'Unscheduled' : fields['frequency'] || fields['category'] || values.meta,
      ...(section === 'roles' ? { permissions: this.selectedPermissions(), access: this.selectedAccess() } : {}),
    };
    this.persist(saved);
  }
  persist(item: RecordItem) {
    const section = this.section();
    const tenant = this.state.tenant().id;
    if (this.busy()) return;
    this.busy.set(true);
    this.state.api.save(item).pipe(takeUntilDestroyed(this.destroy)).subscribe(saved => {
      this.state.saveRecord(section, saved, tenant);
      if (section === 'connections' && !this.record()) {
        for (const role of this.roleOptions().filter(role => this.roleAccess().includes(role.id) && !role.access?.includes('*'))) {
          this.state.saveRecord('roles', { ...role, access: [...(role.access ?? []), ...this.connectionKeys(saved.id)] }, tenant);
        }
      }
      this.busy.set(false); this.password.set(''); this.mode.set(null);
      this.state.notify(section === 'people' && !this.record() ? 'Invitation created' : 'Changes saved');
    });
  }
  schedule(item: RecordItem) {
    if (!this.state.can('schedule')) return;
    const fields = Object.fromEntries(Object.entries(this.draftFields()).flatMap(([key, value]) => value === undefined ? [] : [[key, value]]));
    if (!fields['frequency'] || !fields['time'] || !fields['timezone'] || !fields['recipients']?.split(',').every(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      this.formError.set('Enter a frequency, time zone, time, and valid recipients.'); return;
    }
    this.persist({ ...item, fields, meta: fields['frequency'], status: this.form.controls.status.value });
  }
  applyAccess(item: RecordItem) {
    const roles = this.roleAccess();
    for (const role of this.roleOptions()) {
      if (role.id === 'administrator' || role.access?.includes('*')) continue;
      const existing = (role.access ?? []).filter(key => !key.startsWith(item.id + '.'));
      this.state.saveRecord('roles', { ...role, access: roles.includes(role.id) ? [...existing, ...this.connectionKeys(item.id)] : existing });
    }
    this.persist({ ...item, fields: { ...item.fields, authorizedRoles: roles.join(',') } });
  }
  setStatus(item: RecordItem) {
    if (this.section() === 'people' && (item.id === 'alex' || item.id === 'owner')) return;
    this.state.saveRecord(this.section(), { ...item, status: item.status === 'Active' ? 'Paused' : 'Active' });
    this.state.notify('Changes saved');
  }
  duplicate(item: RecordItem) { this.show('edit', item); this.record.set(null); this.form.controls.name.setValue(item.name + ' copy'); }
  removable(item: RecordItem) {
    if (this.section() === 'roles') return item.id !== 'administrator' && !this.state.workspace().records.people.some(person => person.fields?.['role'] === item.id);
    if (this.section() === 'people') return !['alex', 'owner'].includes(item.id);
    return !this.readonlySection();
  }
  remove(item: RecordItem) {
    if (!this.removable(item)) return;
    this.state.deleteRecord(this.section(), item.id); this.page.set(0); this.close(); this.state.notify('Item deleted');
  }
  resend(item: RecordItem) {
    this.state.saveRecord('people', { ...item, fields: { ...item.fields, invited: new Date().toISOString() } });
    this.state.notify('Invitation refreshed');
  }
  simulate(item: RecordItem) {
    const section = this.section();
    if (!this.state.can(section === 'reports' ? 'schedule' : 'alerts')) return;
    if (item.status !== 'Active') { this.state.notify('Activate this item before running a simulation.'); return; }
    const fields = { ...item.fields };
    if (section === 'reports') {
      const query = this.reportQuery();
      if (!query) { this.state.notify('Choose a source conversation to display its results.'); return; }
      fields['simulationResult'] = 'Report preview generated';
    } else {
      const warehouse = fields['database'];
      const threshold = Number(fields['threshold']);
      const source = item.id === 'drop' ? this.state.workspace().records.insights[0] : undefined;
      const recent = this.state.workspace().conversations.flatMap(conversation => conversation.queries)
        .filter(query => query.database === warehouse && query.status === 'Success')
        .sort((left, right) => right.timestamp.localeCompare(left.timestamp))[0];
      const summary = recent && totals(recent.rows);
      const metric = fields['metric']?.toLowerCase() ?? '';
      const actual = source ? Number(source.fields?.['actual']) : metric.includes('transaction') ? summary?.orders : summary?.revenue;
      if (!Number.isFinite(threshold) || actual === undefined) { this.state.notify('No matching records for this simulation.'); return; }
      const expected = source ? Number(source.fields?.['expected']) : summary?.prior ?? 0;
      const triggered = fields['condition'] === 'Above' ? actual > threshold
        : fields['condition'] === 'Unusual change' ? expected > 0 && Math.abs(actual / expected - 1) * 100 >= threshold : actual < threshold;
      fields['observedValue'] = String(actual);
      fields['simulationResult'] = triggered ? 'Threshold triggered' : 'Threshold not triggered';
    }
    const updated = { ...item, fields: { ...fields, lastSimulation: new Date().toISOString() } };
    this.state.saveRecord(section, updated);
    if (this.mode() === 'view') this.record.set(updated);
    this.state.notify('Simulation completed');
  }
  isHealthy(status: Status) { return ['Active', 'Healthy', 'Approved'].includes(status); }
  recordFields(item: RecordItem) { return Object.entries(item.fields ?? {}).filter(([key, value]) => !!value && !['query', 'owner', 'authorizedRoles', 'conversation'].includes(key)).map(([key, value]) => [key, key === 'database' ? this.state.connections().find(connection => connection.id === value)?.name ?? value : value]); }
  connectionRoles(item: RecordItem) {
    return this.roleOptions().filter(role => role.access?.includes('*') || role.access?.some(key => key.startsWith(item.id + '.'))).map(role => role.id);
  }
}