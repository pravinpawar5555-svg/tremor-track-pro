# Customer Allocation control view
- [x] Add engineer ownership cards, equipment totals, workload comparison, actionable gaps, searchable customer register and scoped history.
- [x] Reuse protected individual/bulk reviewed reassignment; preserve backup/contact settings unless explicitly edited.
- [x] Verify filters, review/cancel, counts, desktop/phone and access boundaries; run regression tests.

- [x] All 269 regression tests pass; clean build. Temporary manager checks verified engineer drilldown, filter/reload persistence, detail/history, filtered CSV, review/cancel and individual/bulk/phone cloud saves. Backup/contact retention and append-only history confirmed from saved rows. Execution and Customer Success checks denied manager totals/reassignment and hid allocation on desktop/phone. Screenshots inspected; all temporary plant/history/alert/engineer/profile/role counts are zero.

# Execution operations control center
- [x] Separate management exceptions/commitments from operational assignments, pipeline, equipment progress and engineer planning; reuse saved records and existing access rules.
- [x] Temporary manager checks verify total/overdue/week/plant drilldowns, date/engineer persistence and desktop/phone layouts. Browser-only sample records verify populated exception/progress states; temporary Execution engineer checks verify own assignments, full daily note, URL scoping and phone reload. No sample jobs were saved; temporary profile/role/staff entry removed. 261 regression tests pass; clean build.

# Execution meeting review
- [x] Add weekly/monthly/quarterly/custom review with scoped engineer data and MOM branding; keep Excel unchanged, no sign-off.
- [x] 252 tests pass, clean build. Temporary manager/engineer checks verify date presets/custom/invalid dates, engineer scoping, reload, phone navigation, downloaded PDFs and print. Six generated PDF pages and printed page inspected; repeated headers fixed, no overlap or clipped data found. Temporary test data removed.

# Workload types and missing daily updates
- [x] Show every recorded work location in planner day cards, with leave/WFH/holiday labels on desktop and phone.
- [x] Derive working-day pending updates without requiring activity rows; engineer banner and bell count clear after submission, manager can open days and manually remind through WhatsApp.
- [x] 240 tests pass; temporary manager/engineer checks at simulated afternoon timing verify banners, bell, manual WhatsApp links, phone review/submission clearing and reload; desktop/phone Schedule planner checked, temporary records removed.
- [x] User chose 5 PM India time; timing and displayed reminder text updated together.

# Direct Execution assignment in Plant Edit
- [x] Manager selects an existing Execution engineer for the exact edited plant, reviews the change and saves with a reason and effective date; backup/contact settings and other work stay untouched.
- [x] Desktop/phone assignment and reload verified with temporary records; assignment history confirmed, test records removed; 227 regression tests passed.

# Daily updates visible to the manager, customer list assigned
- [x] Engineers can edit their submitted daily update (history kept); manager sees every engineer's update in Execution daily/overview/history/export, Daily Work and the dashboard. 225 tests pass; temporary engineer and manager checks passed on desktop and phone; temporary rows removed.
- [x] 26 exact-match customers from the uploaded list assigned to their Execution engineers with history.
- [ ] 11 list names still unassigned — waits on the manager: 5 close spellings (NOCIL, Dhariwal, Welspun, Aarti Drugs, BMM Ispat Hospet), MLD Pumping Station (two list names, one plant), Laxmi Organic U#1 and U#1 Utility, GHWR Pumping Station, Amoli Organics (no plant).

# Execution daily work without approval
- [x] Remove submitted-day locks in the activity validator and desktop/phone entry forms; preserve access and history.
- [x] All 222 regression tests pass; temporary Execution login verified desktop/phone add/edit after submission, completion/reload, audit history, denied reassignment and ordinary Daily Work task create/complete/reload. Temporary records removed.

# Customer ownership & technical support integration
- [x] Protected independent SPOC/backup allocation, reviewed 37-name mapping and append-only history; no credential import.
- [x] My Customers, shared technical communication, configurable contact cycles, support lifecycle and private attachments.
- [x] Cross-team in-app alerts, Today/history/summary integration, manager coverage and scoped CSV/Excel exports.
- [x] Regression, live role/save/reload/lifecycle/export and desktop/mobile checks; leave unconfirmed allocation rows unsaved.

- [x] All 221 tests and build pass. Temporary manager/Execution/CS checks exercised independent allocation, monthly contact cycles, untransferred historical follow-ups, backup actions, resolution/independent verification/reopen, private file failures/retry/opening, in-app alerts, exports and Plant Master SPOC filtering at desktop/phone sizes. Temporary records and private files removed; initial real customer allocations remain manager-reviewed, not automatically applied.

# Execution access review
- [x] Tighten Execution role, assignment and child-record access; prevent cross-job updates/history, cross-role broad-access bypass and unauthorized staff-identity lookup without changing real records.
- [x] Clear Execution records on account changes/sign-out and discard prior-account late reads/saves; missing engineer identities no longer receive manager controls. All 209 regression tests pass.
- [x] Enforce genuine authors/save/submission/completion times and preserve advanced opportunity stages on repeated job completion. Retained live tests cover assigned/unrelated/unassigned jobs, allowed comments, denied writes/reparenting, private identity lookup, audit integrity, safe handoffs and suspended-manager staff protection; manager visibility/sign-out and Customer Success isolation also verified.
- [x] Deep scan reviewed; eight confirmed Execution findings fixed and marked resolved. Other portal findings remain active and unchanged per user's explicit Execution-only scope; existing team directory/technical visibility and completion-confirmation rules were not narrowed. Basic checks and build pass. Temporary fixtures/profile/role removed and all cleanup counts verified zero.

# Partial machine analysis publishing
- [x] Allow completed machines to publish independently, preserve issued snapshots, and keep outstanding machines in discussion.
- [x] Forty-two focused tests pass, including mixed-machine publishing, final reissue, preserved issued snapshots, saved chat notification and failed-save protection; temporary test data removed.
- [x] Signed-in temporary manager published one complete machine while another required information; saved ticket remained in discussion after reload. Temporary Customer Success engineer verified issued observations/recommendations, remaining spectrum request, hidden drafts and no overflow at 1280px/390px; reload passed with no runtime errors. Browser checks filtered unrelated historical chat alerts only; real ticket/message saves and RLS remained active. All test records removed.
- [ ] Physical notification banners require a recipient device; browser verification does not establish OS delivery.

# Billing sample cleanup
- [x] Add manager-only confirmed invoice deletion; eight tests pass. Signed-in cancellation/delete/reload verified on desktop/phone; removed only LAXMI ORGANIC UNIT#1 sample ysaxbdb (Aug–Oct 2026), database confirms removal with plant/config retained and report unchanged; no runtime errors, clean build.

# Reports Control Center
- [x] Add an interactive Delivery Horizon bar, selectable weekly calendar dates and focused overdue view over existing scoped records.
- [x] Twenty-eight report/access regression tests pass; signed-in manager checked nine next-week deliveries, date selection, overdue empty state, K-1 filtering and register access; desktop/390px phone verified without overflow or runtime errors, build clean. Existing report actions and generation rules unchanged; no real report statuses edited.

# Demo plant lifecycle
- [x] Add persistent Active / Sales follow-up / Lost archive views, actual demo removal date, sales follow-up date, loss reason and append-only dated status history; confirmed orders return immediately as active Order. No automatic sensor moves or customer deletion.
- [x] Thirty-nine regression tests pass; signed-in temporary plant verified removal/save/reload, lost archive, reopening and confirmed-order return with four history entries, then deleted only the temporary test. Desktop/390px phone checked with no overflow/runtime errors and clean build. Existing customer statuses, report schedules, opportunities and equipment records unchanged; lifecycle is explicit, not inferred from execution or opportunity stages.

# Report delivery monitoring
- [x] Add a delivery overview with overdue, remaining this-week and next-week lanes, two-week date distribution and owner/status cards; include labelled not-yet-generated recurring schedules without double-counting, preserving existing report actions.
- [x] Share plant/engineer/type/status filters with the register; 28 regression tests pass including calendar boundaries and forecast deduplication. Signed-in manager checks show nine November 16 deliveries, K-1 search returns one, empty search returns none, all 167 register rows and recurring settings remain accessible. Desktop and 552/390px phones verified without overflow/runtime errors; build clean. No report dates/statuses or access policies changed; live status-save flow not re-exercised.

# Dashboard monitoring presentation
- [x] Replace divider-style metrics with consistent icon-led, status-accented cards across Management Overview, Customer Success and Execution; neutral zero states, navy planned work, attention accents and green ready-to-close. Thirty-six regression tests pass; signed-in checks confirm five cards per view, report-filter action preserved, 552/390px phone layouts without overflow, no runtime errors and clean build. Counts and permissions unchanged.
- [x] Improve the manager dashboard hierarchy, searchable/expandable action queue, stored deadlines/owners and mobile layout using existing data only; retain customer-risk, delivery, execution, upcoming work, pipeline and AMC monitoring.
- [x] Thirty-six regression tests pass; signed-in manager checks cover nine real report actions, search/clear, risk filters, show-all, report navigation, Today/Month and all three views; desktop and 552/390px phone layouts have no page overflow or runtime errors, and build is clean. Engineer dashboards and live records unchanged; physical device alerts remain blocked separately below.

# Engineers monitoring presentation
- [x] Add team overview, searchable role-specific monitoring, focused account management and clearer activity views; fleet/report detail remains expandable.
- [x] Preserve non-manager Workload-only access and existing approval/work rules; reuse execScope for multi-engineer jobs and standalone site visits.
- [x] Twenty-five regression tests pass; real manager checks show four engineer cards, two Execution cards, search filtering, 80 activity entries, approved account search, edit cancellation and Workload; desktop/phone checked without runtime errors. No account or work records changed.

# Access Control presentation
- [x] Reorganize existing dashboard, module, reminder, handoff and history settings with role-focused views and phone-friendly controls.
- [x] Add permission summary, search/status filtering and review-before-save without changing enforcement rules.
- [x] Sixteen regression tests pass; signed-in manager checks cover all categories, real draft review/discard, role/search filtering and handoff reversal; desktop/phone checked with no runtime errors and clean build. No live permissions changed.

# Device notifications
- [x] Move device controls to Settings for every approved account; automatically reconnect allowed devices without prompting again.
- [x] Send saved ticket/reminder/message alerts to authorized recipients; signed-in test alert and real saved plant message each accepted by one device service, without errors; test message removed.
- [x] Twenty-five focused tests pass; manager desktop/phone Settings and Bell checked, clean build. Isha, Laxmi and Abhisek have no registered devices.
- [ ] Confirm physical phone/laptop banners for every account — requires each unregistered device to grant permission in the published portal, publication of these changes, and recipient confirmation. Engineer live Settings views remain unverified.

# Ticket status filter
- [x] Default to exact Open status, remove duplicate Open option and keep details within the filtered list.
- [x] Fifteen regression tests pass; signed-in checks confirm one Open option, 6 Responded tickets, 41 Closed tickets, 47 under All, no out-of-filter details, and Open after reopening; desktop/mobile checked with no runtime errors.

# Exhibition opportunities
- [x] Add Exhibition type and save exhibition name/location with each opportunity; show in details and search.
- [x] Verify storage columns, mapping tests (7 checks passed), and clean build.
- [ ] Signed-in form/save/read-back check — blocked: no portal account matches the requesting user's email; user must sign in to the preview.

# Approved WFH workload
- [x] Diagnose Isha and Laxmi's approved requests and overlapping leave.
- [x] Make approved WFH replace leave on overlapping working days without removing unrelated leave dates; preserve original requests for history.
- [x] 32 regression tests passed; signed-in desktop/reload/phone checks show both WFH on November 13, 2 WFH days and 0 leave days, with no runtime errors.

# Demo expiry and AMC separation
- [x] Exclude demo plants from AMC renewal indicators and dashboard counts.
- [x] Add demo-end reminders through existing Daily Work, with quotation/order follow-up links.
- [x] Eleven tests pass; signed-in save, reload, Upcoming read-back, duplicate prevention, mobile display and test-reminder cleanup verified.

# Customer contacts
- [x] Add plant-linked contact storage with protected access.
- [x] Add searchable phonebook and plant contact management.
- [x] Connect saved contacts to MOM attendees and communications.
- [x] Run tests and verify saving and reading contacts; desktop/mobile checks passed. Separate MOM/communication walkthrough remains unverified.

# Contact list export
- [x] Export the contacts currently shown as a CSV file.
- [x] Verify the downloaded file matches the on-screen filter and stays readable in Excel.

# Contact CSV import
- [x] Add upload, column matching and editable record preview.
- [x] Flag duplicates and missing details before protected batch saving.
- [x] Test parsing and validation (48 tests pass); signed-in save/read-back and duplicate warnings verified; temporary contact removed.

# Plant technical register
- [x] Areas, machines, measurement points, sensors, gateways with history (issue / resolve / replace / move), search, totals, CSV export, fault history from tickets.
- [ ] Bulk import (CSV/XLSX) with validation preview.
- [ ] Ticket form picking machine/point/sensor from the register; "View previous analysis" in tickets.
- [ ] Execution job → "Update Plant Technical Register".

# Execution multiple engineers
- [x] Database stores several engineers per job; all of them can edit.
- [ ] Multi-select in job form and counts across lists/workload.

# DFPCL K-1 import timeout
- [x] Reproduce the uploaded 152-row import with the requesting account.
- [x] Replace repeated row-by-row database operations with atomic bulk inserts, preserving access rules and history.
- [x] Verify the exact file saves, reads back, and safely skips existing sensors on repeat import; 7 areas, 43 machines and 152 points/sensors confirmed; 11 focused tests pass.

# Holiday names and dates persistence
- [x] Reproduce named-holiday save, reopen and reload behavior with a manager login.
- [x] Fix date/name persistence without changing workload access rules.
- [x] Add regression coverage and verify add, save, reload, rename, second reload and cleanup in the real settings screen; 119 tests pass.

# Execution field service
- [x] Add protected daily activities, day submission, audit history and visit output fields.
- [x] Connect Daily Work, manager Overview, weekly/monthly planner and job coordination.
- [x] Add filtered Work History, monthly/yearly output summaries and four-sheet Excel/CSV export.
- [x] All 186 tests pass; temporary manager/Execution/CS checks verified save/reload, carry-forward, correction protection, access separation, visit reuse, clipboard, job coordination and phone/desktop layouts. Test records removed.

# Execution mobile redesign
- [x] Dedicated Today / Jobs / Schedule / History / More phone navigation; Today quick actions, progress, status cards and submitted-work protection; desktop retained.
- [x] Full-screen activity and customer-call forms, identity-keyed device drafts, explicit offline state, daily review and copied WhatsApp summaries; four-step visits reuse original records.
- [x] Private compressed photo/PDF uploads with engineer-keyed RLS and short-lived opening links; permitted technical lookup and existing replacement/register workflow reused without equipment changes.
- [x] Manager Control Center and period filters, expanded job types, assigned-job cards, contact dialer and expandable details; existing notification preferences plus linked Execution attention.
- [x] 194 tests pass and fresh build is clean. Temporary engineer/manager/CS checks exercised draft recovery, real saves/reloads, start/complete, day submission, read-only submitted work, calls/dialer, photo compression/opening, visit outputs/clipboard, job assignment/readiness, technical lookups, filtered CSV and valid four-sheet Excel. Today/Jobs/Schedule/History/Visits checked at 320/360/375/390/414/430/768/1024/1280px; manager all widths checked. All temporary records/files removed.
- [ ] Physical phone keyboard/home-screen/OS notification delivery and timing usability targets require actual field-device testing; no automatic offline synchronization is claimed.

# Execution phone deeper review
- [x] Fix date-edited and attachment-only activity drafts, selection-only visit drafts, malformed drafts and new-job recovery across regenerated IDs; account-keyed job-output drafts restore explicitly and clear after confirmed saves.
- [x] Warn when device storage is unavailable; protect offline submissions/output saves and cancellation during uploads/saves. Job saves and reassignment use confirmed returned records, never failed optimistic state.
- [x] 204 regression tests pass; clean build. Temporary engineer/manager checks exercised upload and save failures/retries, private compressed image opening, recovery/reload, submitted-day protection, output history, and phone/desktop layouts. Customer Success redirected away from Execution and read zero activities/submissions/jobs/visits. All temporary work, profiles, roles and files removed and zero counts verified; real-device checks remain listed under Execution mobile redesign.
