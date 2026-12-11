interface QueryTextOptions {
  table: string;
  dialect: string;
  breakdown: boolean;
  fullYear: boolean;
  singleMonth: boolean;
}

export function demoSql({ table, dialect, breakdown, fullYear, singleMonth }: QueryTextOptions) {
  const monthExpression = dialect === 'Microsoft SQL Server' ? 'MONTH(posted_at)' : 'EXTRACT(MONTH FROM posted_at)';
  const period = breakdown ? 'region' : monthExpression;
  const first = singleMonth ? '06-01' : '01-01';
  const end = fullYear ? '2027-01-01' : '2026-07-01';
  const priorEnd = fullYear ? '2026-01-01' : '2025-07-01';
  const current = `posted_at >= CAST('2026-${first}' AS DATE)`;
  const prior = `posted_at >= CAST('2025-${first}' AS DATE) AND posted_at < CAST('${priorEnd}' AS DATE)`;
  return `SELECT
  ${period} AS period,
  SUM(CASE WHEN ${current} THEN net_amount ELSE 0 END) AS net_revenue,
  SUM(CASE WHEN ${prior} THEN net_amount ELSE 0 END) AS prior_revenue,
  COUNT(CASE WHEN ${current} THEN 1 END) AS transactions
FROM analytics.${table}
WHERE status = 'posted'
  AND ((${current} AND posted_at < CAST('${end}' AS DATE))
    OR (${prior}))
GROUP BY ${period}
ORDER BY period;`;
}