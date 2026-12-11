import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  ...(process.env.ANALYTICS_BROWSER_PATH ? { executablePath: process.env.ANALYTICS_BROWSER_PATH } : { channel: 'msedge' }),
  headless: true,
});
const url = process.env.ANALYTICS_BASE_URL || 'http://127.0.0.1:4200';
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(12000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const heading = text => page.getByRole('heading', { name: text, exact: true });
const button = name => page.getByRole('button', { name, exact: true });
const tab = name => page.getByRole('button', { name, exact: true });
async function open(path, title) {
  await page.goto(url + path);
  await heading(title).waitFor();
}
async function closeModal() {
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
}
async function switchRole(role) {
  await page.locator('.workspace-select').click();
  await page.getByLabel('Demo role').selectOption(role);
}
try {
  await open('/', 'Revenue performance');
  await page.locator('canvas').first().waitFor();
  if (process.env.ANALYTICS_SCREENSHOT) await page.screenshot({ path: process.env.ANALYTICS_SCREENSHOT });
  await tab('Data table').click();
  await page.locator('.result-card tbody tr').first().waitFor({ timeout: 6000 });
  assert.equal(await page.locator('.result-card tbody tr').count(), 6);
  const filters = page.locator('.result-card details').filter({ hasText: 'Filters' });
  await filters.locator('summary').click();
  await page.getByLabel('Minimum net revenue').fill('400000');
  await page.waitForFunction(() => document.querySelectorAll('.result-card tbody tr').length === 1);
  await button('Clear filter').click();
  await filters.locator('summary').click();
  await page.getByPlaceholder('Search rows').fill('Jun');
  await page.waitForFunction(() => document.querySelectorAll('.result-card tbody tr').length === 1);
  for (const [format, extension] of [['CSV', '.csv'], ['Excel', '.xlsx'], ['JSON', '.json']]) {
    console.log('Checking ' + format + ' export');
    const menu = page.locator('.result-card details').filter({ hasText: 'Export' });
    if ((await menu.getAttribute('open')) === null) await menu.locator('summary').click();
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), button(format).click()]);
    assert.ok(file.suggestedFilename().endsWith(extension));
  }
  await button('SQL').click();
  await page.locator('.sql-box').waitFor();
  await button('Expand SQL').click();
  await page.getByRole('dialog').waitFor();
  await closeModal();
  await button('Lineage').click();
  await page.locator('.graph-canvas canvas').first().waitFor();
  await button('Details').click();
  await button('Unhelpful answer').click();
  await page.getByLabel('Comments').fill('Please include the prior period.');
  await button('Submit feedback').click();
  await page.getByRole('status').getByText('Thanks for your feedback').waitFor();
  await page.getByLabel('Your question').fill('Show 12 months and repair the query');
  await button('Send question').click();
  await button('Stop generating').waitFor();
  await page.getByText('Retries', { exact: true }).waitFor();
  await page.getByLabel('Your question').fill('Show payroll data');
  await button('Send question').click();
  await page.getByText('Your role does not have access', { exact: false }).waitFor();
  await page.getByLabel('Your question').fill('Show an empty result');
  await button('Send question').click();
  await page.getByText('No matching rows were found.', { exact: false }).waitFor();
  await page.getByLabel('Your question').fill('Show revenue with retry fail');
  await button('Send question').click();
  await page.getByText('The query could not be completed after two retries.', { exact: false }).waitFor();
  await page.getByLabel('Your question').fill('Compare revenue across regions');
  await button('Send question').click();
  await button('Stop generating').click();
  await page.waitForFunction(() => document.querySelector('textarea[name="question"]')?.value.includes('Compare revenue'));
  await page.getByLabel('Your question').fill('كم بلغت إيراداتنا هذا الشهر؟');
  await button('Send question').click();
  await page.getByText('بلغ صافي الإيرادات', { exact: false }).waitFor();
  await button('Switch language').click();
  await page.locator('html[dir="rtl"]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'تبديل المظهر', exact: true }).click();
  await page.locator('html[data-theme="dark"]').waitFor({ state: 'attached' });
  await page.reload();
  await page.locator('html[dir="rtl"]').waitFor({ state: 'attached' });
  await page.locator('html[data-theme="dark"]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'تبديل اللغة', exact: true }).click();
  await button('Toggle theme').click();
  await page.locator('html[dir="ltr"]').waitFor({ state: 'attached' });

  await open('/people', 'Employees');
  await button('Invite employee').click();
  await page.getByLabel('Name', { exact: true }).fill('Amina Soliman');
  await page.getByLabel('Work email').fill('amina@meridian.demo');
  await page.getByLabel('Assigned role').selectOption('analyst');
  await button('Save').click();
  await page.getByRole('button', { name: 'Amina Soliman', exact: true }).waitFor();
  await page.getByPlaceholder('Search records').fill('Amina');
  assert.equal(await page.locator('tbody tr').count(), 1);

  await open('/roles', 'Roles & Permissions');
  await button('Create role').click();
  await page.getByLabel('Name', { exact: true }).fill('Operations review');
  await page.getByLabel('Description').fill('Review approved results');
  await page.getByLabel('Ask AI questions').check();
  const warehouse = page.getByLabel('Commerce Warehouse', { exact: true });
  await warehouse.check();
  const orders = page.locator('.permission-tree > details').filter({ hasText: 'Commerce Warehouse' }).getByLabel('orders', { exact: true });
  await page.waitForFunction(() => document.querySelector('.permission-tree > details:first-child > details > details:first-of-type > summary input')?.checked);
  await orders.uncheck();
  await page.waitForFunction(() => document.querySelector('.permission-tree > details > summary input')?.indeterminate);
  await orders.check();
  await button('Save').click();
  await button('Operations review').waitFor();

  await open('/connections', 'Data Connections');
  await button('Add connection').click();
  await button('Google BigQuery').click();
  await button('Continue').click();
  await page.getByLabel('Name', { exact: true }).fill('Finance data');
  await page.getByLabel('Host or account ID').fill('demo-project');
  await page.getByLabel('Database or project name').fill('finance');
  await button('Continue').click();
  await button('Test connection').click();
  await page.getByText('Connection test passed', { exact: true }).first().waitFor();
  await button('Continue').click();
  await button('Continue').click();
  await button('Continue').click();
  await button('Save').click();
  await button('Finance data').waitFor();
  await open('/schema', 'Schema Explorer');
  await button('Relationships').click();
  await page.locator('.graph-canvas canvas').first().waitFor();
  await open('/rules', 'Business Rules');
  await open('/semantic', 'Semantic Layer');
  await open('/overview', 'Workspace Overview');
  await open('/reports', 'Reports');
  await button('Revenue pulse').click();
  await button('Schedule').click();
  await page.getByLabel('Frequency').selectOption('Monthly');
  await button('Save schedule').click();
  await page.getByText('Monthly', { exact: true }).first().waitFor();
  await open('/alerts', 'Alerts');
  await button('North revenue decline').click();
  await button('Simulate evaluation').click();
  await page.getByText('Threshold triggered', { exact: true }).waitFor();
  await closeModal();
  await open('/insights', 'Insights');
  await open('/history', 'Query History');

  await switchRole('analyst');
  await heading('Revenue performance').waitFor();
  assert.equal(await button('SQL').count(), 0);
  assert.equal(await button('Lineage').count(), 0);
  assert.equal(await page.getByRole('link', { name: 'Employees', exact: true }).count(), 0);
  await tab('Data table').click();
  assert.equal(await page.getByText('Export', { exact: true }).count(), 0);
  await open('/people', 'Personal Settings');
  await page.locator('.workspace-select').click();
  await page.getByLabel('Demo tenant').selectOption('atlas');
  await heading('Revenue performance').waitFor();
  assert.equal(await page.locator('.composer select').inputValue(), 'warehouse');
  await page.locator('.composer option[value="warehouse"]').waitFor({ state: 'attached' });
  assert.equal(await page.locator('.composer option[value="warehouse"]').textContent(), 'Freight Warehouse');
  await switchRole('platform');
  await heading('Platform Overview').waitFor();
  await open('/companies', 'Company Directory');
  await open('/monitoring', 'Platform Monitoring');
  await open('/analytics', 'Platform Overview');

  await open('/register', 'Register your company');
  await page.getByLabel('Company name').fill('Juniper Research');
  await page.getByLabel('Industry').selectOption('Technology');
  await page.getByLabel('Company size').selectOption('26–100');
  await page.getByLabel('Administrator name').fill('Dina Saleh');
  await page.getByLabel('Work email').fill('dina@juniper.demo');
  await page.getByLabel('Password', { exact: true }).fill('demo-password');
  await button('Register company').click();
  await button('Start onboarding').click();
  await heading('Set up your workspace').waitFor();

  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(url + '/analytics');
  await mobile.getByRole('heading', { name: 'AI Analytics Workspace', exact: true }).waitFor();
  await mobile.getByRole('button', { name: 'Open navigation' }).click();
  await mobile.getByRole('link', { name: 'Query History' }).click();
  await mobile.getByRole('heading', { name: 'Query History', exact: true }).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Browser smoke passed: admin, analyst, platform, tenant switch, registration, permissions, queries, feedback, exports, charts, graph, Arabic, theme, and mobile navigation.');
} catch (error) {
  console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
