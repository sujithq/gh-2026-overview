import { test, expect } from '@playwright/test'
import { timeline } from '../story/timeline'
import { transform } from '../src/data'

test('play every shot, branch, answer and explore', async ({page},testInfo) => {
  const mobile = testInfo.project.name === 'mobile'
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const capture = async (name:string) => {
    await expect(page.locator('#error')).toBeHidden()
    await page.screenshot({ path:testInfo.outputPath(`${name}.png`) })
  }
  await page.goto('./')
  await expect(page.locator('#runtime')).not.toBeEmpty()
  await expect(page.locator('canvas')).toBeVisible()
  await page.waitForTimeout(500)
  await capture('00-intro')
  const press = async (selector:string) => mobile ? page.tap(selector) : page.click(selector)
  await press('#start')
  const snapshot = await page.request.get('./data/2026.json')
  const route = timeline(transform(await snapshot.json()), mobile ? 'web' : 'platform')
  for (const [index,ch] of route.entries()) {
    for (const [part,cue] of ch.cues.entries()) {
      await expect(page.locator('#caption')).toHaveText(cue.captions[0].text,{timeout:20000})
      await expect(page.locator('#label')).toHaveText(cue.shot.label)
      await capture(`${String(index+1).padStart(2,'0')}-${ch.id}-${part}`)
      if (cue.stop) {
        await expect(page.locator('#question')).toBeVisible({ timeout:16000 })
        await capture(`stop-${cue.stop}`)
        if (cue.stop === 'route') {
          if (mobile) await press('#question div button:nth-child(2)')
          else {
            await page.keyboard.press('Tab')
            await page.keyboard.press('Tab')
            await page.keyboard.press('Enter')
          }
        } else if (mobile) await press('#question > button')
        else {
          await page.keyboard.press('Tab')
          await page.keyboard.press('Enter')
          await expect(page.locator('#question')).toContainText('Continue')
          await page.keyboard.press('Enter')
        }
      }
    }
  }
  await expect(page.locator('#explore')).toBeVisible({ timeout:16000 })
  await press('summary')
  await press('#explore button')
  await capture('explore')
  await press('#free')
  await page.keyboard.press('p')
  await expect(page.locator('#pause')).toHaveText('Play')
  await page.keyboard.press('m')
  await expect(page.locator('#mute')).toHaveText('Unmute')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#chapter')).toContainText('street plan')
  expect(errors).toEqual([])
})

test('calendar without WebGL', async ({page}) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto('./')
  await expect(page.locator('#flat tr')).toHaveCount(366)
  await page.click('#wander')
  await page.locator('#flat button').first().click()
  await expect(page.locator('#info')).toContainText('1 Jan')
})
