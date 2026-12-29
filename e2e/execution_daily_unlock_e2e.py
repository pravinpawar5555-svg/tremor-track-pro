"""Use a temporary approved Execution session with E2E_EXECUTION_NAME set to its name.
Run against an empty 2026-12-29 day for that temporary engineer. This checks the actual
submitted-day create/edit rules, read-back, history and denied reassignment. Fixture IDs
are written under E2E_OUTPUT_DIR (default /tmp/browser/execution-daily-unlock) for cleanup.
Never run against an existing employee account or remove records not created by this check.
"""
import asyncio,json,os,uuid
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

ROOT=Path(os.environ.get("E2E_OUTPUT_DIR", "/tmp/browser/execution-daily-unlock"))
ROOT.mkdir(parents=True, exist_ok=True)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await context.new_page()
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  credentials={}
  fixtures={'activities':[],'submissions':[]}
  def request_seen(r):
   if '/rest/v1/' in r.url:
    credentials.update(base=r.url.split('/rest/v1/')[0],headers={k:v for k,v in r.headers.items() if k in ['apikey','authorization']})
  page.on('request',request_seen)
  async def save_new(label):
   await page.get_by_role('button',name='Add Activity',exact=True).filter(visible=True).click()
   await expect(page.get_by_role('textbox',name='Planned work',exact=True)).to_be_enabled()
   await page.get_by_role('textbox',name='Planned work',exact=True).fill(label)
   async with page.expect_response(lambda r:'/rest/v1/execution_daily_activities' in r.url and r.request.method=='POST') as response:
    await page.get_by_role('button',name='Save activity',exact=True).click()
   r=await response.value
   assert r.ok, await r.text()
   row=await r.json()
   fixtures['activities'].append(row['id'])
   (ROOT/'fixtures.json').write_text(json.dumps(fixtures))
   await expect(page.get_by_role('dialog')).to_have_count(0)
   await expect(page.get_by_role('article').filter(has_text=label).filter(visible=True)).to_be_visible()
   return row
  async def edit(label,output,mobile=False):
   card=page.get_by_role('article').filter(has_text=label).filter(visible=True)
   await card.get_by_role('button',name='Update' if mobile else 'Update activity',exact=True).click()
   await expect(page.get_by_role('textbox',name='Planned work',exact=True)).to_be_enabled()
   await expect(page.get_by_role('combobox',name='Activity engineer',exact=True)).to_be_disabled()
   if mobile: await page.get_by_role('button',name='Add output, timing & follow-up details',exact=True).click()
   await page.get_by_role('textbox',name='Actual work completed / output',exact=True).fill(output)
   await page.get_by_role('combobox',name='Activity status',exact=True).select_option('completed')
   async with page.expect_response(lambda r:'/rest/v1/execution_daily_activities' in r.url and r.request.method=='PATCH') as response:
    await page.get_by_role('button',name='Save activity',exact=True).click()
   r=await response.value
   assert r.ok,await r.text()
   row=await r.json()
   assert row['status']=='completed' and row['actual_output']==output and row['correction_note']==''
   assert row['original_date']=='2026-12-29' and row['history'][-1]['previous']['actual_output']==''
   await expect(page.get_by_role('dialog')).to_have_count(0)
   await expect(page.get_by_role('article').filter(has_text=label).filter(visible=True)).to_be_visible()
   return row
  try:
   await page.goto('http://localhost:8080/execution?tab=daily&date=2026-12-29',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Add Activity',exact=True).filter(visible=True)).to_be_visible()
   await expect(page.get_by_text(os.environ['E2E_EXECUTION_NAME'],exact=True).filter(visible=True)).to_be_visible()
   first=await save_new('E2E desktop work without approval')
   await page.get_by_role('button',name='Submit day',exact=True).click()
   async with page.expect_response(lambda r:'/rest/v1/execution_day_submissions' in r.url and r.request.method=='POST') as response:
    await page.get_by_role('button',name='Confirm submission',exact=True).click()
   r=await response.value
   assert r.ok,await r.text()
   submission=await r.json()
   fixtures['submissions'].append(submission['id'])
   (ROOT/'fixtures.json').write_text(json.dumps(fixtures))
   await expect(page.get_by_text('You can still add and edit activities; changes are recorded in history.',exact=False)).to_be_visible()
   edited=await edit('E2E desktop work without approval','E2E desktop output saved')
   assert edited['created_at']==first['created_at']
   await save_new('E2E added after day submission')
   await page.reload(wait_until='domcontentloaded')
   await expect(page.get_by_text('E2E desktop output saved',exact=False).filter(visible=True)).to_be_visible()
   await expect(page.get_by_text('E2E added after day submission',exact=True).filter(visible=True)).to_be_visible()
   await page.screenshot(path=str(ROOT/'desktop.png'))
   print('PASS desktop: add, submit, edit without approval, add after submission, reload, audit history')
   await page.set_viewport_size({'width':390,'height':844})
   await expect(page.get_by_role('button',name='Add Activity',exact=True).filter(visible=True)).to_be_visible()
   await save_new('E2E phone work after submission')
   await edit('E2E phone work after submission','E2E phone output saved',True)
   await page.reload(wait_until='domcontentloaded')
   await expect(page.get_by_role('article').filter(has_text='E2E phone work after submission').filter(visible=True)).to_be_visible()
   await page.screenshot(path=str(ROOT/'phone.png'))
   print('PASS phone: submitted-day add and complete without approval; reload confirms saved output')
   # Read and test only this check's records using the same authenticated browser session.
   api=credentials['base']+'/rest/v1/execution_daily_activities'
   own=await context.request.get(api+'?select=*&id=eq.'+first['id'],headers=credentials['headers'])
   assert own.ok
   assert (await own.json())[0]['history'][0]['previous']['planned_work']=='E2E desktop work without approval'
   denied=await context.request.patch(api+'?id=eq.'+first['id'],headers={**credentials['headers'],'Prefer':'return=representation'},data={'engineer_id':str(uuid.uuid4())})
   assert not denied.ok, 'Engineer reassignment must stay denied'
   assert not errors,errors
   print('PASS live access: engineer cannot reassign own work to another engineer; no page errors')
  except Exception:
   print('FAILED at',page.url)
   print(await page.locator('body').aria_snapshot())
   await page.screenshot(path=str(ROOT/'failure.png'))
   raise
  finally: await browser.close()
asyncio.run(main())
