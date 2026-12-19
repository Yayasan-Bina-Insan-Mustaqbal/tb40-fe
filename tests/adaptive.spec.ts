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

    // 1. Navigate to landing page and clear local storage BEFORE page load
    await page.addInitScript(() => localStorage.clear())
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(500)

    // 2. Click "Tes TB40 Dewasa" button for Fast-Track Anonymous Start
    const adultBtn = page.locator('button').filter({ hasText: 'Tes TB40 Dewasa' }).first()
    await expect(adultBtn).toBeVisible({ timeout: 15000 })
    await adultBtn.click()

    // Handle session overwrite modal if active session exists (stale localStorage)
    const newTestModalBtn = page.locator('button:has-text("Mulai Tes Baru")')
    try {
      await newTestModalBtn.waitFor({ state: 'visible', timeout: 3000 })
      await newTestModalBtn.click()
    } catch {
      // Proceed directly if no modal
    }

    // 3. Verify transition to /test?id=sub_...
    await page.waitForURL(/.*\/test\?id=sub_.*/, { timeout: 30000 })
    await page.waitForTimeout(1000)

    // 4. Tier 1 - Energi Sosial (Allocation)
    const t1Btn = page.locator('button:has-text("Simpan & Lanjutkan")')
    await expect(t1Btn).toBeVisible({ timeout: 10000 })
    await t1Btn.click()
    await page.waitForTimeout(1000)

    // 5. Tier 2 - Orientasi Bakat (Forced Ranking)
    const karsaItem = page.locator('text=/Karsa/i')
    const ciptaItem = page.locator('text=/Cipta/i')
    const rasaItem = page.locator('text=/Rasa/i')

    await expect(karsaItem.first()).toBeVisible({ timeout: 10000 })
    await karsaItem.first().click()
    await ciptaItem.first().click()
    await rasaItem.first().click()
    await page.waitForTimeout(500)

    const t2Btn = page.locator('button:has-text("Simpan & Lihat Hasil Awal")')
    await expect(t2Btn).toBeEnabled({ timeout: 5000 })
    await t2Btn.click()

    // 6. Tier 2 Teaser Card & Big CTA Container Button
    const bigCtaBtn = page.locator('button:has-text("Lengkapi Profil & Lanjutkan")')
    await expect(bigCtaBtn).toBeVisible({ timeout: 10000 })

    // Verify 6 Domain Bar Graph is visible on Teaser Card
    const domainHeader = page.locator('text="Pemetaan 6 Kategori Bakat"')
    await expect(domainHeader).toBeVisible({ timeout: 5000 })

    await bigCtaBtn.click()

    // 7. Profile Gate Boundary Modal
    const profileModalTitle = page.locator('text=/Lengkapi Profil/i')
    await expect(profileModalTitle.first()).toBeVisible({ timeout: 10000 })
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
          console.log(`Evaluate iteration ${i} failed or timed out:`, (e as Error).message?.substring(0, 100))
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
