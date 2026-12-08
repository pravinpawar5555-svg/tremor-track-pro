<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Contacts share public.customer_contacts, plant RLS and identity-keyed caching; MOM/comms snapshots stay unchanged. CSV exports use shown rows; imports use Papa Parse, reviewed drafts and atomic RLS inserts, never overwrite contacts.
- Auth: portal screens live under src/routes/_authenticated; the gate also requires profiles.status='approved' and reads the role from user_roles — manager approval is enforced in the database (is_approved/has_role in RLS, review_user RPC).
- Store (src/lib/store.ts) loads only after startSession(); housekeeping() carries unfinished tasks to today and generates reports from recurring_reports — keeps the client-side store pattern without a scheduler.
- Customer visits live in public.visits via src/lib/visits.ts (own small store, loaded on first use); completing an AMC visit creates the next visit row — keeps the big store untouched.
- MOM sign-off is a per-visit cloud field and is opt-in; PDF generation keeps its two-party signature section together on one page — preserves each MOM's approval requirement and print layout.
- Visits, Reports and Plants screens give engineers the same full access as the manager (user request); Engineers screen and approvals stay manager-only.
- Daily Work reminders and close-day summaries live in public.reminders / public.day_closures via src/lib/dailywork.ts (own small store); tasks keep one record across days (task_date moves, original_date and carry_forward_count preserved) — avoids duplicate carry-forward rows.
- Role domains come from the database `user_domain(uid)` helper (manager / customer_success / execution) and gate both RLS and UI: execution_* tables are visible to manager + assigned execution engineers only; visits/reports/recurring/daily_updates/tickets to manager + customer_success; tasks/reminders/day_closures/messages carry work_domain and filter by it, except plant-wise chat threads (plant:*), which every approved login reads and posts in. The login gate resolves the domain once (src/routes/_authenticated/route.tsx → src/lib/domain.ts); sidebar, top-bar pills, dashboard and route guards all read it — never re-derive role from the engineers table in the UI.
- Plant commercial ownership lives in public.ho_division_kams / branches / sales_engineers via src/lib/branches.ts; plants store only branch_id + sales_engineer_id and derive RM/KAM, with DB triggers writing public.ownership_audit — one central mapping, history never overwritten.
- Customer Communication records live in public.customer_communications via src/lib/comms.ts (own small store; manager + customer_success only in RLS); edits append to the row's history jsonb and follow-ups reuse Daily Work tasks/reminders by linked id — no parallel task system.
- Report visibility/counting goes through scopedReports / scopedRecurring / activeReports in src/lib/store.ts, covered by src/lib/__tests__/report-scoping.test.ts (bun run test) — one source for report counts.
- End-to-end role-scoping check lives in e2e/report_scoping_e2e.py (bun run test:e2e) and takes accounts from E2E_* env vars or saved session files — credentials never live in the repo.
- Leads & Opportunities live in public.opportunities / opportunity_activity via src/lib/opportunities.ts (own small store); manager sees all, others only rows they created; handovers create real execution_jobs linked by related_execution_job_id and a DB trigger moves the opportunity on job completion — one connected lifecycle, no duplicate records.
- Opportunity event details use dedicated opportunity columns with explicit store mappings, separate from customer/site fields, so editing event information never changes plant location.
- Tab access, Execution visit/lead counts and Workload site-day rules live in src/lib/access.ts and are used by AppShell, the Execution screen and Workload; covered by src/lib/__tests__/role-access.test.ts — one tested source for role scoping.
- Manager-private work: rows for a manager id get work_domain='manager' (stamp_work_domain); visits.manager_only is manager-only in RLS — engineers never read them.
- Sales Visits live in public.sales_visits via src/lib/sales-visits.ts (own store; RLS: manager all, others own rows); leads/opportunities are created only on user action into public.opportunities (sales_visit_id link) and follow-ups reuse Daily Work reminders — separate from AMC/request visits.

- src/components/console has its own AGENTS.md (dashboard, workload, execution rules) — read it before changing those areas.- Role access matrix lives in public.role_permissions/reminder_rules (src/lib/permissions.ts, Settings → Access Control): 'none' = restrictive RLS deny, 'own' = existing rules, 'all' = permissive widen via perm_level(); manager always full; changes audited in permission_audit — one central, data-enforced matrix.
- Rental billing lives in public.plant_billing (per-plant config) and public.billing_periods (handoff/invoice records only) via src/lib/billing.ts; readiness is derived live from existing reports (scheduled reports due in the period), never copied — manager writes, CS reads, execution has no access.
- Execution daily updates map client fields to database columns explicitly and enter history only after insert/read-back succeeds; the Execution store replaces its snapshot on emit so saved remarks render immediately without a reload.
- Plant technical register (areas → machines → measurement points → sensors, plus gateways) lives in public.plant_areas / plant_machines / measurement_points / plant_sensors / plant_gateways with append-only public.technical_events, via src/lib/technical.ts and PlantTechnical.tsx; RLS follows plant visibility, no deletes (status Inactive), replace/move create history instead of overwriting. Bulk CSV/Excel import goes through the import_technical RPC (one transaction, matches by name/serial, only adds) via src/lib/technical-import.ts.
- Device push: public.push_subscriptions (own rows) + notification-only public/push-sw.js; notifyNew (src/lib/push.functions.ts) sends via Web Crypto VAPID in webpush.server.ts — no Node push lib on the Worker.

- Machine analysis publication stores per-row issued snapshots in existing tickets.analysis JSON; partial issues stay in discussion, and only new/updated complete rows enable reissue — avoids holding completed recommendations or exposing subsequent drafts.
- Ticket saves are queued before publication; publishing reads back saved tickets/messages before notification — avoids stale draft writes overwriting issued analyses.
