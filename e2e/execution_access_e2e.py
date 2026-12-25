"""Run with a temporary approved Execution session and E2E_EXECUTION_FIXTURES JSON.
Fixture IDs must belong only to records created for this test. No real data is edited.
Set E2E_EXECUTION_SUSPENDED=1 with a suspended temporary manager for revocation checks.
"""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

async def main():
    fixtures = json.loads(Path(os.environ['E2E_EXECUTION_FIXTURES']).read_text())
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser, viewport={'width': 1280, 'height': 1800})
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            if os.environ.get('E2E_EXECUTION_SUSPENDED') == '1':
                await page.goto('http://localhost:8080/auth', wait_until='domcontentloaded')
                await expect(page.get_by_role('textbox', name='Password', exact=True)).to_be_visible()
                result = await page.evaluate('''async f => {
                  const {supabase: db} = await import('/src/integrations/supabase/client.ts');
                  const jobs = await db.from('execution_jobs').select('id');
                  const engineers = await db.from('execution_engineers').select('id');
                  const edit = await db.from('execution_engineers').update({name:'Denied suspended edit'}).eq('id',f.own_engineer).select('id');
                  const insert = await db.from('execution_engineers').insert({id:f.denied.engineer,name:'Denied suspended creation'}).select('id');
                  const ids = await db.rpc('my_exec_ids', {_uid:f.user});
                  return {jobs:jobs.data?.length,engineers:engineers.data?.length,edit:!!edit.error||edit.data?.length===0,insert:!!insert.error,ids:ids.data?.length};
                }''', fixtures)
                assert result == {'jobs':0,'engineers':0,'edit':True,'insert':True,'ids':0}, result
                assert not errors, errors
                print('PASS suspended manager cannot read Execution records, modify staff or resolve staff identities')
                return
            await page.goto('http://localhost:8080/execution?tab=jobs', wait_until='domcontentloaded')
            await expect(page.get_by_role('table').get_by_text('Review assigned', exact=True)).to_be_visible()
            await expect(page.get_by_text('Review unrelated', exact=True)).to_have_count(0)
            result = await page.evaluate('''async (f) => {
              const {supabase: db} = await import('/src/integrations/supabase/client.ts');
              const results = {};
              const self = await db.rpc('my_exec_ids', {_uid:f.user});
              const other = await db.rpc('my_exec_ids', {_uid:f.other_user});
              results.lookup = !self.error && self.data.length===1 && self.data[0]===f.own_engineer && !other.error && other.data.length===0;
              const anon = await fetch(db.supabaseUrl+'/rest/v1/rpc/my_exec_ids', {method:'POST',headers:{apikey:db.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({_uid:f.user})});
              results.anon_lookup_denied = !anon.ok;
              for (const table of ['execution_jobs','execution_daily_updates','execution_activity']) {
                const r = await db.from(table).select('id').in('id', f[table]);
                if(r.error) throw r.error;
                results[table] = r.data.map(row=>row.id);
              }
              for (const table of ['execution_daily_updates','execution_activity']) {
                const fields = table==='execution_activity' ? {kind:'comment', text:'Denied review'} : {work_date:'2026-12-25',remark:'Denied review'};
                const r = await db.from(table).insert({id:f.denied[table],job_id:f.other,...fields}).select('id');
                results[table+'_denied'] = !!r.error;
              }
              const own = await db.from('execution_activity').insert({id:f.allowed,job_id:f.own,kind:'comment',text:'Allowed review',by_user:'Forged author',created_at:'2000-01-01T00:00:00Z'}).select('*').single();
              results.allowed = !own.error && own.data?.id === f.allowed;
              results.author_stamped = own.data?.by_user === f.actor && own.data?.created_at.slice(0,4) !== '2000';
              const move = await db.from('execution_daily_updates').update({job_id:f.other}).eq('id',f.execution_daily_updates[0]).select('id');
              results.move_denied = !!move.error;
              const unassigned = await db.from('execution_jobs').update({notes:'Denied review'}).eq('id',f.unassigned).select('id');
              results.unassigned_denied = !!unassigned.error || unassigned.data.length===0;
              const create = await db.from('execution_jobs').insert({id:f.denied.job,assigned_engineer_id:f.other_engineer}).select('id');
              results.create_denied = !!create.error;
              return results;
            }''', fixtures)
            for table in ['execution_jobs', 'execution_daily_updates', 'execution_activity']:
                assert result[table] == [fixtures[table][0]], result
            assert all(result[key] for key in ['execution_daily_updates_denied', 'execution_activity_denied', 'allowed', 'move_denied', 'unassigned_denied', 'create_denied']), result
            print('PASS assigned work visible; unrelated/unassigned work hidden; unrelated inserts, reassignment and updates denied; own comment saved')
            assert result['author_stamped'], result
            assert result['lookup'] and result['anon_lookup_denied'], result
            print('PASS own staff identity resolves; other-account and anonymous lookups denied')
            audit = await page.evaluate('''async f => {
              const {supabase: db} = await import('/src/integrations/supabase/client.ts');
              const check = r => {if(r.error) throw r.error; return r.data};
              const visit = check(await db.from('execution_site_visits').insert({id:f.audit_visit,visit_date:'2026-12-25',engineer_ids:[f.own_engineer],created_by:'Forged author',created_at:'2000-01-01T00:00:00Z'}).select('*').single());
              const edited = check(await db.from('execution_site_visits').update({created_by:'Other author',created_at:'2000-01-01T00:00:00Z'}).eq('id',f.audit_visit).select('*').single());
              const submission = check(await db.from('execution_day_submissions').insert({id:f.audit_submission,engineer_id:f.own_engineer,work_date:'2026-12-24',submitted_at:'2000-01-01T00:00:00Z'}).select('*').single());
              const complete = check(await db.from('execution_jobs').update({status:'completed',completed_at:'2000-01-01T00:00:00Z',completed_by:'Forged author'}).eq('id',f.own).select('*').single());
              const forged = check(await db.from('execution_jobs').update({completed_at:'2000-01-01T00:00:00Z',completed_by:'Other author'}).eq('id',f.own).select('*').single());
              check(await db.from('execution_jobs').update({status:'in_progress'}).eq('id',f.own).select('id').single());
              check(await db.from('execution_jobs').update({status:'completed'}).eq('id',f.own).select('id').single());
              const opportunities = check(await db.from('opportunities').select('id,stage').in('id',f.opportunities));
              const history = check(await db.from('opportunity_activity').select('id').in('opportunity_id',f.opportunities));
              return {
                visit:visit.created_by===f.actor && edited.created_by===f.actor && visit.created_at===edited.created_at && visit.created_at.slice(0,4)!=='2000',
                submission:submission.submitted_at.slice(0,4)!=='2000',
                completion:complete.completed_by===f.actor && complete.completed_at.slice(0,4)!=='2000' && forged.completed_at===complete.completed_at && forged.completed_by===complete.completed_by,
                handoff:opportunities.find(o=>o.id===f.opportunities[0])?.stage==='demo_completed' && opportunities.find(o=>o.id===f.opportunities[1])?.stage==='order_won' && history.length===1
              };
            }''', fixtures)
            assert all(audit.values()), audit
            print('PASS actual authors and save/submission/completion times enforced; original visit author retained; repeated completion preserves advanced opportunity stages')
            assert not errors, errors
        except Exception:
            print('FAILED at', page.url)
            print(await page.locator('body').aria_snapshot())
            raise
        finally:
            await browser.close()

asyncio.run(main())