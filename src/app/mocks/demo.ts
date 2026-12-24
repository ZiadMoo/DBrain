import { Permission, Query, RecordItem, ResultRow, Session, Tenant, Workspace } from '../core/models';
import { demoSql } from './query-text';

export const BRAND = { name: 'Retex', tagline: 'Intelligence workspace' };
export const TENANTS: Tenant[] = [
  { id: 'meridian', name: 'Meridian Retail', initials: 'MR', industry: 'Retail & e-commerce', table: 'orders', metric: 'Revenue', factor: 1 },
  { id: 'atlas', name: 'Atlas Logistics', initials: 'AL', industry: 'Logistics', table: 'shipments', metric: 'Freight revenue', factor: 0.74 },
  { id: 'haven', name: 'Haven Health', initials: 'HH', industry: 'Healthcare', table: 'encounters', metric: 'Service revenue', factor: 0.57 },
];
export const PERMISSIONS: Permission[] = ['ask', 'answers', 'history', 'sql', 'details', 'insights', 'lineage', 'export', 'reports', 'schedule', 'alerts'];
export const DEFAULT_SESSION: Session = { role: 'admin', tenant: 'meridian', name: 'Alex Morgan', email: 'alex@meridian.demo' };
export const ANALYST_PERMISSIONS: Permission[] = ['ask', 'answers', 'history', 'insights', 'details'];
export const STAGES = ['Understanding your question', 'Checking data access', 'Finding relevant data', 'Applying business rules', 'Preparing your query', 'Validating query', 'Analyzing results', 'Preparing visualization'];
export const SAMPLE_QUESTION = 'How did our revenue perform over the last 6 months?';
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const current = [252000, 298000, 278000, 350000, 391000, 426000];
const previous = [216000, 230000, 250000, 269000, 309000, 363000];
export const schemaColumns = [
  { name: 'id', type: 'BIGINT', key: 'PK', nullable: 'No', description: 'Unique transaction identifier' },
  { name: 'customer_id', type: 'BIGINT', key: 'FK', nullable: 'No', description: 'References the customer dimension' },
  { name: 'posted_at', type: 'TIMESTAMP', key: '', nullable: 'No', description: 'Date the transaction was posted' },
  { name: 'net_amount', type: 'DECIMAL(12,2)', key: '', nullable: 'No', description: 'Amount after discounts and refunds' },
  { name: 'status', type: 'VARCHAR(30)', key: '', nullable: 'No', description: 'Posting status' },
  { name: 'region', type: 'VARCHAR(40)', key: '', nullable: 'Yes', description: 'Region assigned to the transaction' },
];
export function money(value: number, locale = 'en', compact = false): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', notation: compact ? 'compact' : 'standard', maximumFractionDigits: compact ? 2 : 0 }).format(value);
}
export function totals(rows: ResultRow[]) {
  const revenue = rows.reduce((sum, row) => sum + row.revenue, 0);
  const prior = rows.reduce((sum, row) => sum + row.previous, 0);
  const orders = rows.reduce((sum, row) => sum + row.orders, 0);
  return { revenue, prior, orders, growth: prior ? (revenue / prior - 1) * 100 : 0, average: orders ? revenue / orders : 0 };
}
export function makeQuery(tenant: Tenant, session: Session, conversation: string, question: string, database: string, options: { status?: Query['status']; trendContext?: boolean; dialect?: string; rules?: string[] } = {}): Query {
  const arabic = /[\u0600-\u06ff]/.test(question);
  const locale = arabic ? 'ar' : 'en';
  const status = options.status ?? 'Success';
  const fullYear = /12 months|year|سنة|عام/.test(question);
  const breakdown = /region|منطق/.test(question.toLowerCase()) || (!!options.trendContext && /where|أين/.test(question));
  const single = !fullYear && !breakdown && /this month|هذا الشهر/.test(question);
  const regions = arabic ? ['الشمال', 'الجنوب', 'الشرق', 'الغرب'] : ['North', 'South', 'East', 'West'];
  const weights = [0.29, 0.18, 0.31, 0.22];
  const periods = breakdown ? regions : single ? ['Jun'] : fullYear ? months : months.slice(0, 6);
  const rows = status === 'Success' ? periods.map((period, index) => {
    const month = single ? 5 : index % 6;
    const revenue = breakdown ? current.reduce((a, b) => a + b, 0) * weights[index] : current[month] * (index < 6 ? 1 : 1.13);
    const prior = breakdown ? previous.reduce((a, b) => a + b, 0) * weights[(index + 1) % 4] : previous[month] * (index < 6 ? 1 : 1.09);
    return { period, revenue: Math.round(revenue * tenant.factor), previous: Math.round(prior * tenant.factor), orders: Math.round(revenue * tenant.factor / (114 + month)) };
  }) : [];
  const summary = totals(rows);
  const peak = rows.reduce<ResultRow | undefined>((highest, row) => !highest || row.revenue > highest.revenue ? row : highest, undefined);
  const periodLabel = peak && !breakdown ? new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, months.indexOf(peak.period)))) : peak?.period;
  const messages = {
    Empty: ['No matching rows were found. Try a wider date range.', 'لم يتم العثور على نتائج. جرّب نطاقًا زمنيًا أوسع.'],
    Unauthorized: ['Your role does not have access to the requested data. Try asking about an authorized dataset.', 'لا يملك دورك صلاحية الوصول إلى البيانات المطلوبة.'],
    Unavailable: ['This data source is unavailable. Try another connection or try again later.', 'مصدر البيانات غير متوفر. جرّب اتصالاً آخر أو أعد المحاولة لاحقًا.'],
    Failed: ['The query could not be completed after two retries. Try a more specific question.', 'تعذّر إكمال الاستعلام بعد محاولتين. جرّب سؤالًا أكثر تحديدًا.'],
  };
  const answer = status !== 'Success' ? messages[status][arabic ? 1 : 0] : arabic
    ? `بلغ صافي الإيرادات ${money(summary.revenue, locale)}، بتغير قدره ${summary.growth.toFixed(1)}٪ مقارنة بالفترة السابقة. سجل ${periodLabel} أعلى إيرادات بقيمة ${money(peak!.revenue, locale)}.`
    : `Net revenue reached ${money(summary.revenue, locale, true)}, up ${summary.growth.toFixed(1)}% versus the comparable prior period. ${periodLabel} led with ${money(peak!.revenue, locale, true)} in net revenue.`;
  const dialect = options.dialect ?? 'PostgreSQL';
  const sql = status === 'Success' || status === 'Empty'
    ? demoSql({ table: tenant.table, dialect, breakdown, fullYear, singleMonth: single }) : '';
  return { id: crypto.randomUUID(), conversation, question, database, owner: session.email, timestamp: new Date().toISOString(), answer, rows, sql, status, retries: status === 'Failed' ? 2 : /repair|إصلاح/i.test(question) ? 1 : 0, duration: status === 'Failed' ? 2400 : 1240, breakdown, dialect, rules: options.rules ?? ['Net revenue', 'Posted transactions'] };
}
export function seed(tenant: Tenant): Workspace {
  const item = (id: string, name: string, detail: string, status: RecordItem['status'], meta: string): RecordItem => ({ id, name, detail, status, meta });
  const database = tenant.id === 'meridian' ? 'Commerce Warehouse' : tenant.id === 'atlas' ? 'Freight Warehouse' : 'Care Operations';
  const admin = { ...DEFAULT_SESSION, tenant: tenant.id, email: `alex@${tenant.id}.demo` };
  const analyst: Session = { ...admin, role: 'analyst', name: 'Jordan Lee', email: `jordan@${tenant.id}.demo` };
  const createConversation = (id: string, title: string, question: string, owner: Session, saved = false) => ({
    id, title, owner: owner.email, saved, queries: [{ ...makeQuery(tenant, owner, id, question, 'warehouse'), timestamp: '2026-12-11T10:30:00Z' }],
  });
  return {
    conversations: [
      createConversation('overview', 'Revenue performance', SAMPLE_QUESTION, admin),
      createConversation('regions', 'Regional sales comparison', 'Compare revenue across regions.', admin),
      createConversation('monthly', 'Monthly revenue snapshot', 'What was our revenue this month?', admin, true),
      createConversation('analysis', 'Revenue performance', SAMPLE_QUESTION, analyst),
    ],
    records: {
      people: [
        { ...item('alex', 'Alex Morgan', admin.email, 'Active', 'Workspace administrator'), fields: { role: 'administrator' } },
        { ...item('jordan', 'Jordan Lee', analyst.email, 'Active', 'Business analyst'), fields: { role: 'analyst' } },
        { ...item('samira', 'Samira Hassan', `samira@${tenant.id}.demo`, 'Invited', 'Business analyst'), fields: { role: 'analyst' } },
      ],
      roles: [
        { ...item('administrator', 'Workspace administrator', 'Manage workspace and analytics', 'Active', 'System role'), permissions: PERMISSIONS, access: ['*'] },
        { ...item('analyst', 'Business analyst', 'Ask questions and explore authorized results', 'Active', 'Custom role'), permissions: ANALYST_PERMISSIONS, access: schemaColumns.map(column => `warehouse.analytics.${tenant.table}.${column.name}`) },
        { ...item('finance', 'Finance lead', 'Analyze, export and schedule revenue reports', 'Active', 'Custom role'), permissions: PERMISSIONS, access: ['*'] },
      ],
      connections: [
        item('warehouse', database, 'PostgreSQL', 'Healthy', 'analytics'),
        item('archive', tenant.id === 'meridian' ? 'Retail Archive' : `${tenant.name} Archive`, 'Snowflake', 'Warning', 'archive'),
      ],
      rules: [
        { ...item('net', 'Net revenue', 'Gross revenue less discounts and refunds for posted transactions.', 'Active', 'Financial calculation'), fields: { database: 'warehouse', table: tenant.table, column: 'net_amount', category: 'Finance' } },
        { ...item('posted', 'Posted transactions', 'Include only transactions with a posted status.', 'Active', 'Data restriction'), fields: { database: 'warehouse', table: tenant.table, column: 'status', category: 'Governance' } },
      ],
      semantic: [
        { ...item('metric', tenant.metric, 'Sum of net amounts for posted transactions.', 'Active', 'Metric'), fields: { table: tenant.table, column: 'net_amount', synonyms: 'net sales, turnover' } },
        { ...item('region', 'Region', 'Sales territory associated with the transaction.', 'Active', 'Dimension'), fields: { table: tenant.table, column: 'region', synonyms: 'territory, market' } },
      ],
      reports: [{ ...item('weekly', 'Revenue pulse', 'Monthly revenue and prior-period comparison', 'Active', 'Weekly'), fields: { conversation: 'overview', frequency: 'Weekly', time: '09:00', timezone: 'Africa/Cairo', recipients: admin.email } }],
      alerts: [{ ...item('drop', 'North revenue decline', 'Revenue below threshold', 'Active', 'Daily'), fields: { database: 'warehouse', metric: 'Net revenue', condition: 'Below', threshold: String(Math.round(480000 * tenant.factor)), frequency: 'Daily', notification: 'In-app' } }],
      insights: [{ ...item('north', 'North region revenue shortfall', 'North revenue was 14% below its recent baseline.', 'Warning', 'Net revenue'), fields: { actual: String(Math.round(430000 * tenant.factor)), expected: String(Math.round(500000 * tenant.factor)), detection: '2026-12-11', investigation: 'Compare revenue across regions.' } }],
      companies: TENANTS.map((entry, index) => ({ ...item(entry.id, entry.name, entry.industry, index === 2 ? 'Under review' : 'Approved', index === 2 ? 'Inactive' : 'Active'), fields: { registered: `2026-0${index + 4}-12`, users: '3', connections: '2' } })),
      monitoring: [
        item('api', 'Platform API', '99.98% availability', 'Healthy', 'All regions'),
        item('ai', 'AI analytics', '1.24 s median response', 'Healthy', 'Primary region'),
        item('incident', 'Warehouse synchronization delay', 'Archive connection responding slowly', 'Warning', 'Investigating'),
      ],
    },
  };
}