import { test, expect } from '@playwright/test';
import { DashboardPage } from './pages/DashboardPage';
import { loginAs } from './fixtures/login';

test.beforeEach(async ({ page }) => {
  await loginAs(page);
});

const TABS_WITH_DATEPICKER = [
  'analytics',
  'meta-ads',
  'google-ads',
  'search-console',
  'ecommerce',
  'erp',
];

const ALL_TABS = [
  'dashboard',
  'chat',
  'analytics',
  'meta-ads',
  'google-ads',
  'search-console',
  'ecommerce',
  'erp',
  'calendar',
];

test.describe('Navigation', () => {
  test('all nav items are present in sidebar', async ({ page }) => {
    await page.goto('/');
    const dp = new DashboardPage(page);

    for (const tab of ALL_TABS) {
      await expect(page.getByTestId(`nav-${tab}`)).toBeVisible();
    }
  });

  test('clicking each nav item changes active state', async ({ page }) => {
    await page.goto('/');
    const dp = new DashboardPage(page);

    for (const tab of ['dashboard', 'analytics', 'meta-ads']) {
      await dp.navigateTo(tab);
      const btn = page.getByTestId(`nav-${tab}`);
      await expect(btn).toHaveClass(/bg-zinc-800/);
    }
  });

  test('tabs with date-sensitive data show date range picker', async ({ page }) => {
    await page.goto('/');

    for (const tab of TABS_WITH_DATEPICKER) {
      await page.getByTestId(`nav-${tab}`).click();
      await expect(page.getByTestId('date-range-picker')).toBeVisible({ timeout: 5_000 });
    }
  });

  test('dashboard and calendar tabs hide date range picker', async ({ page }) => {
    await page.goto('/');

    for (const tab of ['dashboard', 'calendar']) {
      await page.getByTestId(`nav-${tab}`).click();
      await expect(page.getByTestId('date-range-picker')).not.toBeVisible();
    }
  });

  test('page header shows correct title per tab', async ({ page }) => {
    await page.goto('/');

    const expectations: Partial<Record<string, string>> = {
      analytics:       'Google Analytics',
      'meta-ads':      'Meta Ads',
      'google-ads':    'Google Ads',
      'search-console':'Search Console',
    };

    for (const [tab, expectedTitle] of Object.entries(expectations)) {
      await page.getByTestId(`nav-${tab}`).click();
      await expect(page.getByTestId('page-header')).toContainText(expectedTitle);
    }
  });

  test('chat tab shows AI chat interface', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('nav-chat').click();

    // Chat should show an empty state or message input
    const chatOrEmpty = page.getByTestId('empty-conversation')
      .or(page.getByTestId('empty-chat'))
      .or(page.getByTestId('chat-window'));

    await expect(chatOrEmpty.first()).toBeVisible({ timeout: 5_000 });
  });

  test('new conversation button creates conversation on chat tab', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('nav-chat').click();
    await page.getByTestId('new-conversation').click();

    await expect(page.getByTestId('message-input')).toBeVisible({ timeout: 5_000 });
  });

  test('message input accepts text and send button activates', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('nav-chat').click();
    await page.getByTestId('new-conversation').click();

    const input = page.getByTestId('message-input');
    const send  = page.getByTestId('send-button');

    await expect(input).toBeVisible();
    await expect(send).toBeDisabled();

    await input.pressSequentially('Test message');
    await expect(send).toBeEnabled();
  });

  test('date range presets are functional', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('nav-analytics').click();

    const picker = page.getByTestId('date-range-picker');
    await expect(picker).toBeVisible();

    // Click each preset
    for (const preset of ['7d', '30d', '90d']) {
      await picker.getByText(preset).click();
      await expect(picker.locator(`button:has-text("${preset}")`)).toHaveClass(/bg-brand/);
    }
  });
});
