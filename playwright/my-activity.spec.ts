import { expect, test } from '@playwright/test';

test.describe('My Activity page', () => {
  test('mixed scenario renders section headings in the expected order', async ({
    page,
  }) => {
    await page.goto('/earn/activity?scenario=mixed');

    const sectionHeadings = page.getByRole('heading', { level: 2 });
    await expect(sectionHeadings.first()).toBeVisible();
    await expect(sectionHeadings).toHaveText([
      'Needs Attention',
      'In Progress',
      'Tracking',
      'Rewarded',
    ]);
  });

  test('needs-attention: Get support opens Ada dialog with payload', async ({
    page,
  }) => {
    await page.goto('/earn/activity?scenario=needs-attention');

    const supportButton = page.getByRole('button', { name: 'Get support' }).first();
    await expect(supportButton).toBeVisible();
    await supportButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('partner_slug');
  });

  test('in-progress: refresh swaps label to "Checking for updates…"', async ({
    page,
  }) => {
    await page.goto('/earn/activity?scenario=in-progress');

    await expect(
      page.getByRole('heading', { name: 'In Progress', level: 2 }),
    ).toBeVisible();

    // Delay subsequent tRPC responses so the transient refreshing label is observable.
    await page.route('**/api/trpc/**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    });

    await page.getByRole('button', { name: 'Refresh activity' }).click();
    await expect(page.getByText('Checking for updates…')).toBeVisible();
  });
});
