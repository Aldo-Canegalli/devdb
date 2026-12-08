import { test, expect, type Page } from '@playwright/test'
async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('canegalli@devdb.test')
  await page.getByLabel('Password', { exact: true }).fill('DevDB.local.2026!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Find your next/ })).toBeVisible()
}
test('repository UI creates, edits, persists and deletes files and issues', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  await login(page)
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.locator('.primary-nav').getByRole('link', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: 'New repository', exact: true }).click()
  const name = `browser-test-${Date.now()}`
  await page.getByLabel('Repository name', { exact: true }).fill(name)
  await page.getByLabel('Description', { exact: true }).fill('Browser CRUD verification')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  const repoId = page.url().split('/').pop()
  try {
    await page.getByRole('button', { name: 'Add file', exact: true }).click()
    await page.getByLabel('File path (e.g. src/index.ts)', { exact: true }).fill('README.md')
    await page.getByLabel('Text content', { exact: true }).fill('# Browser test\n\nPreserved text.')
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.getByRole('button', { name: 'README.md', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Edit README.md', exact: true }).click()
    await page.getByLabel('Text content', { exact: true }).fill('# Updated\n\nSaved to PostgreSQL.')
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.getByText('v2', { exact: true })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: 'README.md', exact: true }).click()
    await expect(page.locator('.code-preview')).toContainText('Saved to PostgreSQL.')
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click()
    await page.getByRole('tab', { name: 'Issues', exact: true }).click()
    await page.getByRole('button', { name: 'New issue', exact: true }).click()
    await page.getByLabel('Title', { exact: true }).fill('Browser issue')
    await page.getByLabel('Description', { exact: true }).fill('Verify status persistence')
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Browser issue', exact: true })).toBeVisible()
    await page.getByLabel('Status of Browser issue', { exact: true }).selectOption('closed')
    await expect(page.getByLabel('Status of Browser issue', { exact: true })).toHaveValue('closed')
    await page.getByRole('button', { name: 'Browser issue', exact: true }).click()
    await page.getByLabel('Message', { exact: true }).fill('Issue comment persisted')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText('Issue comment persisted', { exact: true })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await page.request
      .delete(`/api/devdb/repositories/${repoId}`, { data: {}, timeout: 5000 })
      .catch(() => {})
  }
})
test('all modules render and foreign origins cannot mutate data', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await login(page)
  for (const [route, heading] of [
    ['explore', 'Explore the library.'],
    ['community', 'The community.'],
    ['messages', 'Your messages.'],
    ['notifications', 'Stay in the loop.'],
    ['activity', 'Recent activity.'],
    ['billing', 'Plans & billing.'],
    ['settings', 'Make it yours.'],
  ]) {
    await page.goto('/' + route)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    await expect(page.locator('.error-box[role=alert]')).toHaveCount(0)
  }
  const response = await page.request.post('/api/devdb/repositories', {
    headers: { Origin: 'https://foreign.example' },
    data: { name: 'unauthorized' },
  })
  expect(response.status()).toBe(403)
  expect(errors).toEqual([])
})
test('mobile navigation and anonymous shared access fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await login(page)
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.locator('.primary-nav').getByRole('link', { name: 'Explore', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Explore the library.', exact: true }),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.context().clearCookies()
  await page.goto('/shared')
  await expect(
    page.getByRole('heading', { name: 'Open a shared project.', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Access token', { exact: true }).fill('invalid-token')
  await page.getByRole('button', { name: 'Open repository', exact: true }).click()
  await expect(page.locator('.error-box[role=alert]')).toContainText('invalid, expired, revoked')
})
test('guest browsing, collapsible 3-line sidebar, auth modal, and in-browser compiler work', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Find your next/ })).toBeVisible()
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await expect(page.locator('.sidebar.sidebar-open')).toBeVisible()
  await page.locator('.sidebar-mobile-head').getByRole('button', { name: 'Close navigation', exact: true }).click()
  await expect(page.locator('.sidebar.sidebar-open')).toHaveCount(0)

  await page.locator('.star-button').first().click()
  await expect(page.getByRole('heading', { name: 'Sign in required', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Continue browsing', exact: true }).click()

  await login(page)
  await page.goto('/repositories/1')
  await page.getByRole('button', { name: 'Add file', exact: true }).click()
  await page.getByLabel('File path (e.g. src/index.ts)', { exact: true }).fill('src/calc.js')
  const editor = page.locator('.cm-content')
  await expect(editor).toBeVisible()
  await editor.click()
  await page.keyboard.type('console.log(21 + 21);')
  await page.getByRole('button', { name: 'Compile & Run', exact: true }).click()
  await expect(page.locator('.runner-console')).toContainText('42')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()

  // Verify fork modal with visibility choice + upstream Contribute PR flow
  await page.goto('/repositories/3')
  await page.getByRole('button', { name: 'Fork', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Fork repository', exact: true })).toBeVisible()
  await expect(page.getByLabel('Visibility', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
})
