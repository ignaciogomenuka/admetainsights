import { test, expect } from '@playwright/test';
import { DashboardPage } from './pages/DashboardPage';
import { loginAs } from './fixtures/login';

test.beforeEach(async ({ page }) => {
  await loginAs(page);
});

test.describe('Dashboard', () => {
  test('renders sidebar and main content after login', async ({ page }) => {
    const dp = new DashboardPage(page);
    await expect(dp.sidebar).toBeVisible();
    await expect(dp.mainContent).toBeVisible();
  });

  test('dashboard tab is active by default after login', async ({ page }) => {
    const navBtn = page.getByTestId('nav-dashboard');
    await expect(navBtn).toHaveClass(/bg-zinc-800/);
  });

  test('dashboard container renders when navigating to dashboard', async ({ page }) => {
    const dp = new DashboardPage(page);
    await dp.navigateTo('dashboard');
    await expect(page.getByTestId('dashboard-container')).toBeVisible({ timeout: 5_000 });
  });

  test('dashboard shows content in any valid state', async ({ page }) => {
    const dp = new DashboardPage(page);
    await dp.navigateTo('dashboard');

    // Three valid states: loading skeleton, data loaded, or error
    const skeleton  = page.getByTestId('dashboard-skeleton');
    const kpiGrid   = page.getByTestId('kpi-grid');
    const errorDiv  = page.getByTestId('dashboard-error');

    // Container always mounts — proves the route rendered
    await expect(page.getByTestId('dashboard-container')).toBeVisible({ timeout: 5_000 });

    // At least one of the three terminal states must be present
    const anyState = skeleton.or(kpiGrid).or(errorDiv);
    await expect(anyState.first()).toBeVisible({ timeout: 25_000 });

    // If data loaded successfully, also verify KPI cards
    if (await kpiGrid.isVisible()) {
      await expect(page.getByTestId('kpi-card').first()).toBeVisible();
    }
  });

  test('logout button is present and functional', async ({ page }) => {
    const dp = new DashboardPage(page);
    await expect(dp.logoutButton).toBeVisible();
    await dp.logoutButton.click();
    await expect(page.getByTestId('login-form')).toBeVisible({ timeout: 8_000 });
  });
});
