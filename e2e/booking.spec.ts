import { expect, test, type Page } from '@playwright/test';

// Later tests use the appointment made by the first one.
test.describe.configure({ mode: 'serial' });

async function logIn(page: Page, username: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('pass1234');
  await page.getByRole('button', { name: 'Log in' }).click();
}

test('student1 logs in, books a clinic slot and sees it in the list', async ({ page }) => {
  await logIn(page, 'student1');
  await expect(page).toHaveURL(/\/dashboard/);

  const select = page.getByLabel('Clinic slot');
  const option = select.locator('option:not([value=""]):not(:has-text("(taken)"))').first();
  const label = (await option.textContent())!;
  const [clinic, date, time] = label.split(/, (?=\w{3},|\d{2}:)/);
  await select.selectOption({ label });
  const saved = page.waitForResponse(r => r.url().endsWith('/api/bookings') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Book appointment' }).click();
  expect((await saved).status()).toBe(201);

  // Reload so the list can only come from the API, not the optimistic update.
  await page.reload();
  const row = page.getByRole('list', { name: 'My appointments' }).getByRole('listitem').first();
  await expect(row).toContainText(clinic);
  await expect(row).toContainText(`${date}, ${time}`);
  await expect(row).toContainText('pending');
});

test('a taken slot appears optimistically, is rolled back and shows the API message', async ({ page }) => {
  await logIn(page, 'student1');
  const select = page.getByLabel('Clinic slot');
  await select.selectOption({ label: (await select.locator('option', { hasText: '(taken)' }).first().textContent())! });
  const rows = page.getByRole('list', { name: 'My appointments' }).getByRole('listitem');
  await expect(rows.first()).toBeVisible();
  const before = await rows.count();

  // Hold the request so the optimistic row can be observed.
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/bookings', async route => { await held; await route.continue(); });
  await page.getByRole('button', { name: 'Book appointment' }).click();
  await expect(rows).toHaveCount(before + 1);
  await expect(rows.first()).toContainText('Saving…');
  release();

  await expect(page.getByRole('region', { name: 'Booking form' }).getByRole('alert')).toContainText('Slot already taken');
  await expect(rows).toHaveCount(before);
});

test('roles are enforced on pages and route handlers', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard/);
  expect((await page.request.get('/api/bookings/mine')).status()).toBe(401);
  const confirm = () => page.request.patch('/api/staff/bookings/1/status', { data: { status: 'confirmed' } });
  expect((await confirm()).status()).toBe(401);

  await logIn(page, 'student1');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/staff');
  await expect(page).toHaveURL(/\/dashboard\?denied=staff/);
  expect((await confirm()).status()).toBe(403);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await logIn(page, 'staff1');
  await expect(page.getByRole('heading', { name: 'Staff dashboard' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm appointment 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mark completed appointment 1', exact: true })).toBeVisible();
});
