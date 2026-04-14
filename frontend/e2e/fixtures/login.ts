import type { Page } from '@playwright/test';

export async function loginAs(page: Page, email?: string, password?: string) {
  await page.goto('/');
  await page.getByTestId('email-input').fill(email ?? process.env.E2E_EMAIL ?? '');
  await page.getByTestId('password-input').fill(password ?? process.env.E2E_PASSWORD ?? '');
  await page.getByTestId('login-button').click();
  await page.getByTestId('sidebar').waitFor({ timeout: 10_000 });
}
