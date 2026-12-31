"""Run with a temporary approved Execution session on an empty 2026-12-29 day: submits a daily update,
edits it after submitting (desktop and phone) and checks history and reload. Remove the created
submission afterwards; never run against a real employee account."""
import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/execution-day-update')
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  ctx=await signed_in_context(b,viewport={'width':1280,'height':1800})
  page=await ctx.new_page(); errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.goto('http://localhost:8080/execution?tab=daily&date=2026-12-29',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Add Activity',exact=True).filter(visible=True)).to_be_visible()
   await page.get_by_role('textbox',name='Day submission note',exact=True).fill('TEMP morning plan')
   await page.get_by_role('button',name='Submit day',exact=True).click()
   async with page.expect_response(lambda r:'/rest/v1/execution_day_submissions' in r.url and r.request.method=='POST') as resp:
    await page.get_by_role('button',name='Confirm submission',exact=True).click()
   r=await resp.value; assert r.ok, await r.text()
   sub=await r.json(); (ROOT/'fixture.json').write_text(json.dumps(sub['id']))
   box=page.get_by_test_id('submitted-day-update')
   await expect(box).to_contain_text('TEMP morning plan')
   await box.get_by_role('button',name='Edit daily update',exact=True).click()
   await box.get_by_role('textbox',name='Edit daily update',exact=True).fill('TEMP morning plan\nTEMP evening output added after submitting')
   async with page.expect_response(lambda r:'/rest/v1/execution_day_submissions' in r.url and r.request.method=='PATCH') as resp:
    await box.get_by_role('button',name='Save daily update',exact=True).click()
   r=await resp.value; assert r.ok, await r.text()
   row=await r.json()
   assert row['submitted_at']==sub['submitted_at'] and row['updated_at'] and row['history'][0]['previous']=='TEMP morning plan', row
   await page.reload(wait_until='domcontentloaded')
   box=page.get_by_test_id('submitted-day-update')
   await expect(box).to_contain_text('TEMP evening output added after submitting')
   await box.screenshot(path=str(ROOT/'engineer-desktop.png'))
   print('PASS desktop: submit, edit after submitting, history kept, reload shows new text')
   await page.set_viewport_size({'width':390,'height':844})
   box=page.get_by_test_id('submitted-day-update')
   await expect(box).to_be_visible()
   await box.get_by_role('button',name='Edit daily update',exact=True).click()
   await box.get_by_role('textbox',name='Edit daily update',exact=True).fill('TEMP phone edit of the daily update')
   async with page.expect_response(lambda r:'/rest/v1/execution_day_submissions' in r.url and r.request.method=='PATCH') as resp:
    await box.get_by_role('button',name='Save daily update',exact=True).click()
   r=await resp.value; assert r.ok, await r.text()
   await expect(box).to_contain_text('TEMP phone edit of the daily update')
   await page.screenshot(path=str(ROOT/'engineer-phone.png'))
   print('PASS phone: edit after submitting')
   await page.set_viewport_size({'width':1280,'height':1800})
   await page.goto('http://localhost:8080/execution?tab=customers',wait_until='domcontentloaded')
   await expect(page.get_by_test_id('customer-support')).to_be_visible()
   print('PASS My Customers opens for an engineer')
   assert not errors,errors
  except Exception:
   print('FAILED at',page.url); print((await page.locator('body').aria_snapshot())[:6000]); raise
  finally: await b.close()
asyncio.run(main())
