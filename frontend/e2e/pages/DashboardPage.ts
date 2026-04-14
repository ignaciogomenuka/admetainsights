import type { Page, Locator } from '@playwright/test';

export class DashboardPage {
  readonly page: Page;
  readonly sidebar: Locator;
  readonly mainContent: Locator;
  readonly pageHeader: Locator;
  readonly dashboardHome: Locator;
  readonly kpiGrid: Locator;
  readonly charts: Locator;
  readonly logoutButton: Locator;

  constructor(page: Page) {
    this.page         = page;
    this.sidebar      = page.getByTestId('sidebar');
    this.mainContent  = page.getByTestId('main-content');
    this.pageHeader   = page.getByTestId('page-header');
    this.dashboardHome = page.getByTestId('dashboard-home');
    this.kpiGrid      = page.getByTestId('kpi-grid');
    this.charts       = page.getByTestId('dashboard-charts');
    this.logoutButton = page.getByTestId('logout-button');
  }

  async navigateTo(tab: string) {
    await this.page.getByTestId(`nav-${tab}`).click();
  }

  async getActiveDateRangePreset(): Promise<string | null> {
    const active = this.page.locator('[data-testid="date-range-picker"] button.bg-brand');
    return active.textContent();
  }
}
