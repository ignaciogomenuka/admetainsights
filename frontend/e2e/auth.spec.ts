import { test, expect } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Authentication', () => {
  test('renders login form with all fields', async ({ page }) => {
    const lp = new LoginPage(page);
    await lp.goto();

    await expect(lp.form).toBeVisible();
    await expect(lp.emailInput).toBeVisible();
    await expect(lp.passwordInput).toBeVisible();
    await expect(lp.loginButton).toBeVisible();
    await expect(lp.loginButton).toHaveText('Ingresar');
  });

  test('email input enforces email format', async ({ page }) => {
    const lp = new LoginPage(page);
    await lp.goto();
    await lp.emailInput.fill('not-an-email');
    await lp.loginButton.click();
    // HTML5 native validation prevents submission — button stays on page
    await expect(lp.form).toBeVisible();
  });

  test('shows error on invalid credentials', async ({ page }) => {
    const lp = new LoginPage(page);
    await lp.goto();

    await test.step('Fill wrong credentials', async () => {
      await lp.login('wrong@example.com', 'wrongpassword');
    });

    await test.step('Verify error message appears', async () => {
      await expect(lp.errorMessage).toBeVisible({ timeout: 10_000 });
      const msg = await lp.getErrorText();
      expect(msg.length).toBeGreaterThan(0);
    });
  });

  test('button shows loading state during submission', async ({ page }) => {
    const lp = new LoginPage(page);
    await lp.goto();

    // Slow down network so we can observe loading state
    await page.route('**/api/auth/login', route => {
      setTimeout(() => route.continue(), 1500);
    });

    await lp.emailInput.fill('test@example.com');
    await lp.passwordInput.fill('password');
    await lp.loginButton.click();

    await expect(lp.loginButton).toContainText('Ingresando');
  });

  test('login button is disabled while submitting', async ({ page }) => {
    const lp = new LoginPage(page);
    await lp.goto();

    await page.route('**/api/auth/login', route => {
      setTimeout(() => route.continue(), 2000);
    });

    await lp.emailInput.fill('test@example.com');
    await lp.passwordInput.fill('password');
    await lp.loginButton.click();

    await expect(lp.loginButton).toBeDisabled();
  });
});
