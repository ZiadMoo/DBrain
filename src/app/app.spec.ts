import { describe, expect, it } from 'vitest';
import { makeQuery, seed, totals, TENANTS, DEFAULT_SESSION } from './mocks/demo';

describe('analytics demo fixtures', () => {
  it('derives summary statistics from the same rows used by the chart and table', () => {
    const tenant = TENANTS[0];
    const query = seed(tenant).conversations[0].queries[0];
    const summary = totals(query.rows);
    expect(summary.revenue).toBe(1_995_000);
    expect(summary.orders).toBe(17_084);
    expect(query.rows).toHaveLength(6);
    expect(query.answer).toContain(summary.growth.toFixed(1));
  });

  it('returns tenant-specific data and generates an Arabic answer for Arabic questions', () => {
    const tenant = TENANTS[1];
    const query = makeQuery(tenant, DEFAULT_SESSION, 'test', 'كم بلغت إيراداتنا هذا الشهر؟', 'warehouse');
    expect(query.sql).toContain('analytics.shipments');
    expect(query.answer).toContain('صافي الإيرادات');
    expect(query.rows).toHaveLength(1);
  });

  it('keeps data and SQL out of denied responses', () => {
    const query = makeQuery(TENANTS[0], DEFAULT_SESSION, 'test', 'Show payroll data', 'warehouse', { status: 'Unauthorized' });
    expect(query.rows).toEqual([]);
    expect(query.sql).toBe('');
  });
});