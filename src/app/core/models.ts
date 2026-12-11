export type Role = 'platform' | 'admin' | 'analyst';
export type Permission = 'ask' | 'answers' | 'history' | 'sql' | 'details' | 'insights' | 'lineage' | 'export' | 'reports' | 'schedule' | 'alerts';
export type Section = 'people' | 'roles' | 'connections' | 'rules' | 'semantic' | 'reports' | 'alerts' | 'insights' | 'companies' | 'monitoring';
export type Status = 'Active' | 'Paused' | 'Invited' | 'Healthy' | 'Approved' | 'Under review' | 'Rejected' | 'Warning';
export interface RecordItem {
  id: string;
  name: string;
  detail: string;
  status: Status;
  meta: string;
  fields?: Record<string, string>;
  permissions?: Permission[];
  access?: string[];
}
export interface Tenant {
  id: string; name: string; initials: string; industry: string; table: string; metric: string; factor: number; profileComplete?: boolean; defaultLanguage?: 'en' | 'ar'; branding?: string;
}
export interface Session { role: Role; tenant: string; name: string; email: string; }
export interface ResultRow { period: string; revenue: number; orders: number; previous: number; }
export type QueryStatus = 'Success' | 'Empty' | 'Unauthorized' | 'Unavailable' | 'Failed';
export interface Query {
  id: string; conversation: string; question: string; database: string; owner: string; timestamp: string;
  answer: string; rows: ResultRow[]; sql: string; status: QueryStatus; retries: number; duration: number;
  feedback?: { vote: 'up' | 'down' | 'correction'; reason?: string; note?: string };
  breakdown?: boolean;
  dialect?: string;
  rules?: string[];
}
export interface Conversation { id: string; title: string; owner: string; saved: boolean; queries: Query[]; }
export type Records = Record<Section, RecordItem[]>;
export interface Workspace { records: Records; conversations: Conversation[]; }
export type QueryEvent = { stage: string } | { preview: string } | { result: Query };