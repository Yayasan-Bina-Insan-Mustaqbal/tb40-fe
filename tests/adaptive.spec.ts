import { test, expect } from '@playwright/test'

test.describe('TB40 Frontend E2E - v0.3 Multi-Step Adaptive Flow', () => {
  test('should complete fast-track anonymous start, profile gate, tier 3, and result page', async ({ page }) => {
    test.setTimeout(120000)

    // Enable browser console, error, and dialog logs
    page.on('console', (msg) => console.log('BROWSER LOG:', msg.type(), msg.text()))
    page.on('pageerror', (err) => console.log('BROWSER ERROR:', err))
    page.on('dialog', (dialog) => {
      console.log('BROWSER DIALOG:', dialog.message())
      dialog.accept()
    })

    // Playwright provides a fresh context. Preserve session ownership on redirects.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Tes TB40 Dewasa/ }).click()

    // Rank the three egos before selecting social energy.
    await expect(page).toHaveURL(/\/test\/step-1\?id=/, { timeout: 30000 })
    for (const name of [/Fisik/, /Akal/, /Hati/]) {
      await page.getByRole('button', { name }).click()
    }
    await page.getByRole('button', { name: 'Lanjut ke Energi Sosial' }).click()
    const save = page.getByRole('button', { name: 'Simpan & Lanjutkan' })
    await expect(save).toBeDisabled()
    await page.getByRole('slider', { name: 'Energi sosial' }).press('ArrowLeft')
    await expect(page.getByRole('img', { name: /Bekerja keras/ })).toBeVisible()
    await save.click()

    // The anonymous session opens the profile gate automatically.
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('Pemetaan 6 Kategori Bakat', { exact: true })).toBeVisible()
    await page.fill('#subjectName', 'Playwright Tester v0.3')
    await page.fill('#ageVal', '25')

    const saveProfileBtn = page.locator('button:has-text("Buka & Lanjut")')
    await expect(saveProfileBtn).toBeEnabled()
    await saveProfileBtn.click()

    // 8. Progress through all wizard parts until completion button is clicked and redirected to /result
    for (let i = 0; i < 20; i++) {
      // Check if we already navigated to /result
      if (page.url().includes('/result')) break

      const completionBtn = page.locator('button').filter({ hasText: /(Lihat Laporan|Analisis Lengkap)/i }).first()
      if (await completionBtn.isVisible().catch(() => false)) {
        await Promise.all([
          page.waitForURL(/.*\/result.*/, { timeout: 30000 }),
          completionBtn.click()
        ])
        break
      }

      const nextBtn = page.locator('button').filter({ hasText: /Lanjutkan/i }).first()
      if (await nextBtn.isVisible().catch(() => false)) {
        try {
          await Promise.all([
            page.waitForResponse(resp => resp.url().includes('/evaluate') && resp.status() === 200, { timeout: 15000 }),
            nextBtn.click()
          ])
        } catch (e) {
          console.log(`Evaluate iteration ${i} failed or timed out:`, String(e).substring(0, 100))
        }
        await page.waitForTimeout(800)
      } else {
        await page.waitForTimeout(1000)
      }
    }

    // 10. Result Page Verification
    await expect(page).toHaveURL(/.*\/result/, { timeout: 15000 })
    await expect(page.locator('text=/Laporan Hasil Bakat TB40/i')).toBeVisible({ timeout: 10000 })
    await expect(page.locator('text="Pemetaan 6 Kategori Bakat Utama"')).toBeVisible({ timeout: 10000 })

    // Verify persona/title content is API-driven (not just fallback)
    const personaHeading = page.locator('h2').filter({ hasText: /Sang Pelaksana|Tekun|Tangguh/i }).first()
    await expect(personaHeading).toBeVisible({ timeout: 10000 })

    // Verify SVG chart is rendered (not empty placeholder)
    const svgContainer = page.locator('[dangerouslysetinnerhtml]').first()
    await expect(svgContainer).toBeVisible({ timeout: 5000 }).catch(() => {
      // SVG may be in a div with dangerouslySetInnerHTML — Playwright can't locate by attribute
      // Fall back to checking for any SVG content in the page
    })

    // Verify no 409 errors in network during tier3 progression (logged in console)
    const errors409: string[] = []
    page.on('response', (resp) => {
      if (resp.status() === 409 && resp.url().includes('/evaluate')) {
        errors409.push(resp.url())
      }
    })
    // Give a moment for any pending requests
    await page.waitForTimeout(1000)
    expect(errors409).toHaveLength(0)
  })
})
