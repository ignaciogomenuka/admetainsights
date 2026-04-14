import { test as setup, expect } from '@playwright/test';
import path from 'path';

const AUTH_FILE = path.resolve('e2e/.auth/state.json');

setup('authenticate', async ({ page }) => {
  const email    = process.env.E2E_EMAIL    ?? 'admin@example.com';
  const password = process.env.E2E_PASSWORD ?? 'password';

  await page.goto('/');

  await expect(page.getByTestId('login-form')).toBeVisible();

  await page.getByTestId('email-input').fill(email);
  await page.getByTestId('password-input').fill(password);
  await page.getByTestId('login-button').click();

  await expect(page.getByTestId('sidebar')).toBeVisible({ timeout: 10_000 });

  await page.context().storageState({ path: AUTH_FILE });
});
