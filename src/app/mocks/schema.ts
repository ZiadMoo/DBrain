import { schemaColumns } from './demo';

export function demoTables(transactionTable: string) {
  return [transactionTable, 'customers', 'products', 'regions', 'payments', 'revenue_summary'];
}

export function demoColumns(table: string, transactionTable: string) {
  if (table === transactionTable) return schemaColumns;
  const column = (name: string, type: string, description: string, key = '') => ({ name, type, description, key, nullable: 'No' });
  switch (table) {
    case 'customers':
      return [column('id', 'BIGINT', 'Customer identifier', 'PK'), column('region', 'VARCHAR(40)', 'Assigned territory'), column('created_at', 'DATE', 'Date the record was created')];
    case 'products':
      return [column('id', 'BIGINT', 'Product identifier', 'PK'), column('name', 'VARCHAR(100)', 'Product name'), column('category', 'VARCHAR(40)', 'Product category')];
    case 'regions':
      return [column('id', 'BIGINT', 'Region identifier', 'PK'), column('region', 'VARCHAR(40)', 'Assigned territory')];
    case 'payments':
      return [column('id', 'BIGINT', 'Payment identifier', 'PK'), column('transaction_id', 'BIGINT', 'References the transaction', 'FK'), ...schemaColumns.filter(item => ['net_amount', 'status'].includes(item.name))];
    case 'revenue_summary':
      return [column('period', 'DATE', 'Reporting period'), column('net_amount', 'DECIMAL(12,2)', 'Net revenue')];
    default:
      return [];
  }
}