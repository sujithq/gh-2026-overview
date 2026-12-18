import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { timeline } from '../story/timeline'
import { transform } from '../src/data'
import { displayName, featured, modelName, year } from '../src/config/districts'
import { dayCount } from '../scripts/config'

test('play every shot, branch, answer and explore', async ({page,baseURL},testInfo) => {
  const mobile = testInfo.project.name === 'mobile'
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const capture = async (name:string) => {
    await expect(page.locator('#error')).toBeHidden()
    await page.screenshot({ path:testInfo.outputPath(`${name}.png`), animations:'disabled' })
  }
  const loaded = new Set<string>()
  page.on('response', response => {
    if (response.ok() && response.url().startsWith(baseURL!)) loaded.add(response.url().slice(baseURL!.length))
  })
  expect((await page.request.get('./missing-asset.js')).status()).toBe(404)
  await page.goto('./')
  await expect(page.locator('#runtime')).not.toBeEmpty()
  await expect(page.locator('#year')).toHaveText(String(year))
  await expect(page.locator('#owner')).toHaveText(displayName.toUpperCase())
  await expect(page.locator('canvas')).toBeVisible()
  await page.waitForTimeout(500)
  await capture('00-intro')
  const press = async (selector:string) => mobile ? page.tap(selector) : page.click(selector)
  await press('#start')
  const snapshot = await page.request.get(`./data/${year}.json`)
  const choice = Math.min(featured.length-1,mobile ? 1 : 2)
  const route = timeline(transform(await snapshot.json()),featured[choice])
  for (const [index,ch] of route.entries()) {
    for (const [part,cue] of ch.cues.entries()) {
      await expect(page.locator('#caption')).toHaveText(cue.captions[0].text,{timeout:20000})
      await expect(page.locator('#label')).toHaveText(cue.shot.label)
      await capture(`${String(index+1).padStart(2,'0')}-${ch.id}-${part}`)
      if (cue.stop) {
        await expect(page.locator('#question')).toBeVisible({ timeout:16000 })
        await capture(`stop-${cue.stop}`)
        if (cue.stop === 'route') {
          if (mobile) await press(`#question div button:nth-child(${choice+1})`)
          else {
            for (let i=0;i<choice;i++) await page.keyboard.press('Tab')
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
  await expect(page.locator('#download')).toBeVisible({timeout:30000})
  await page.waitForTimeout(3100)
  await expect(page.locator('#label')).toHaveText('Made to print')
  await capture('11-print')
  const download = page.waitForEvent('download')
  await press('#download')
  const model = await download
  expect(model.suggestedFilename()).toBe(modelName)
  expect(readFileSync(await model.path()).equals(readFileSync(`dist/${modelName}`))).toBe(true)
  expect([...loaded]).toEqual(expect.arrayContaining([
    expect.stringMatching(/^assets\/index-.*\.js$/),
    expect.stringMatching(/^assets\/index-.*\.css$/),
    expect.stringMatching(/^assets\/STLLoader-.*\.js$/),
    `data/${year}.json`, 'audio/first-0.ogg', model.suggestedFilename(),
  ]))
  await expect(page.locator('#explore')).toBeVisible({ timeout:16000 })
  await press('summary')
  await press('#explore button')
  await capture('explore')
  await press('summary')
  await page.locator('input[type=date]').fill(`${year}-01-02`)
  await expect(page.locator('#info')).toContainText('2 Jan')
  await press('#free')
  await page.keyboard.press('p')
  await expect(page.locator('#pause')).toHaveText('Play')
  await page.keyboard.press('m')
  await expect(page.locator('#mute')).toHaveText('Unmute')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#chapter')).toContainText('street plan')
  expect(errors).toEqual([])
})

test('reduced motion and MP3 fallback with muted captions', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(() => {
    const supports = HTMLMediaElement.prototype.canPlayType
    HTMLMediaElement.prototype.canPlayType = function(type) {
      return type.includes('ogg') ? '' : supports.call(this,type)
    }
  })
  await page.goto('./')
  await expect(page.locator('#runtime')).not.toBeEmpty()
  const mp3 = page.waitForResponse(r=>r.url().endsWith('/first-0.mp3'))
  await page.click('#start')
  expect((await mp3).ok()).toBe(true)
  await page.keyboard.press('c')
  await page.keyboard.press('m')
  await expect(page.locator('#caption')).toBeVisible()
  await page.keyboard.press('?')
  await page.keyboard.press('Tab')
  await expect(page.locator('#help button').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#menu')).toBeFocused()
})

test('calendar without WebGL', async ({page}) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto('./')
  await expect(page.locator('#flat tr')).toHaveCount(dayCount(year)+1)
  await page.click('#wander')
  await page.locator('#flat button').first().click()
  await expect(page.locator('#info')).toContainText('1 Jan')
})
