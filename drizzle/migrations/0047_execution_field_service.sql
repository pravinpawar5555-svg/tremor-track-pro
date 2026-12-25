CREATE TABLE public.execution_daily_activities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), activity_date date NOT NULL DEFAULT current_date, original_date date NOT NULL DEFAULT current_date,
 engineer_id uuid NOT NULL REFERENCES public.execution_engineers(id), category text NOT NULL DEFAULT 'technical', activity_type text NOT NULL DEFAULT 'remote_support',
 plant_id text REFERENCES public.plants(id), customer_name text NOT NULL DEFAULT '', related_job_id uuid REFERENCES public.execution_jobs(id),
 location_type text NOT NULL DEFAULT 'office', planned_work text NOT NULL DEFAULT '', actual_output text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'planned',
 pending_points text NOT NULL DEFAULT '', next_action text NOT NULL DEFAULT '', follow_up_date date, start_time text NOT NULL DEFAULT '', end_time text NOT NULL DEFAULT '', attachments text NOT NULL DEFAULT '',
 correction_note text NOT NULL DEFAULT '', history jsonb NOT NULL DEFAULT '[]'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.execution_daily_activities TO authenticated;
GRANT ALL ON public.execution_daily_activities TO service_role;
ALTER TABLE public.execution_daily_activities ENABLE ROW LEVEL SECURITY;
CREATE INDEX execution_daily_engineer_date_idx ON public.execution_daily_activities(engineer_id,activity_date DESC,id);
CREATE INDEX execution_daily_plant_idx ON public.execution_daily_activities(plant_id);
CREATE INDEX execution_daily_job_idx ON public.execution_daily_activities(related_job_id);
CREATE POLICY "execution daily read" ON public.execution_daily_activities FOR SELECT TO authenticated USING ((select public.is_approved((select auth.uid()))) AND (select public.perm_level((select auth.uid()),'execution','view')) <> 'none' AND ((select public.user_domain((select auth.uid())))='manager' OR ((select public.user_domain((select auth.uid())))='execution' AND engineer_id::text IN (select public.my_exec_ids((select auth.uid()))))));
CREATE POLICY "execution daily create" ON public.execution_daily_activities FOR INSERT TO authenticated WITH CHECK ((select public.is_approved((select auth.uid()))) AND (select public.perm_level((select auth.uid()),'execution','create')) <> 'none' AND ((select public.user_domain((select auth.uid())))='manager' OR ((select public.user_domain((select auth.uid())))='execution' AND engineer_id::text IN (select public.my_exec_ids((select auth.uid()))))));
CREATE POLICY "execution daily edit" ON public.execution_daily_activities FOR UPDATE TO authenticated USING ((select public.is_approved((select auth.uid()))) AND (select public.perm_level((select auth.uid()),'execution','edit')) <> 'none' AND ((select public.user_domain((select auth.uid())))='manager' OR ((select public.user_domain((select auth.uid())))='execution' AND engineer_id::text IN (select public.my_exec_ids((select auth.uid())))))) WITH CHECK ((select public.is_approved((select auth.uid()))) AND ((select public.user_domain((select auth.uid())))='manager' OR ((select public.user_domain((select auth.uid())))='execution' AND engineer_id::text IN (select public.my_exec_ids((select auth.uid()))))));
CREATE TABLE public.execution_day_submissions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), engineer_id uuid NOT NULL REFERENCES public.execution_engineers(id), work_date date NOT NULL DEFAULT current_date, note text NOT NULL DEFAULT '', submitted_at timestamptz NOT NULL DEFAULT now(), UNIQUE(engineer_id,work_date));
GRANT SELECT,INSERT ON public.execution_day_submissions TO authenticated;
GRANT ALL ON public.execution_day_submissions TO service_role;
ALTER TABLE public.execution_day_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "execution submissions read" ON public.execution_day_submissions FOR SELECT TO authenticated USING ((select public.is_approved((select auth.uid()))) AND (select public.perm_level((select auth.uid()),'execution','view')) <> 'none' AND ((select public.user_domain((select auth.uid())))='manager' OR ((select public.user_domain((select auth.uid())))='execution' AND engineer_id::text IN (select public.my_exec_ids((select auth.uid()))))));
CREATE POLICY "execution submissions create" ON public.execution_day_submissions FOR INSERT TO authenticated WITH CHECK ((select public.is_approved((select auth.uid()))) AND (select public.perm_level((select auth.uid()),'execution','edit')) <> 'none' AND ((select public.user_domain((select auth.uid())))='manager' OR ((select public.user_domain((select auth.uid())))='execution' AND engineer_id::text IN (select public.my_exec_ids((select auth.uid()))))));
CREATE FUNCTION public.validate_execution_daily() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE locked boolean; BEGIN
 IF NEW.planned_work='' OR NEW.status NOT IN ('planned','in_progress','completed','pending','rescheduled') OR NEW.location_type NOT IN ('site','office','remote','travel') THEN RAISE EXCEPTION 'Enter a work plan and valid status/location'; END IF;
 IF NEW.status='completed' AND trim(NEW.actual_output)='' THEN RAISE EXCEPTION 'Completed activities require actual output'; END IF;
 IF NEW.start_time<>'' AND NEW.end_time<>'' AND NEW.end_time<NEW.start_time THEN RAISE EXCEPTION 'End time must follow start time'; END IF;
 IF NEW.related_job_id IS NOT NULL AND NOT EXISTS(select 1 from public.execution_jobs where id=NEW.related_job_id) THEN RAISE EXCEPTION 'Linked job is not accessible'; END IF;
 SELECT EXISTS(select 1 from public.execution_day_submissions where engineer_id=NEW.engineer_id AND work_date=NEW.activity_date) INTO locked;
 IF TG_OP='UPDATE' THEN
 locked := locked OR EXISTS(select 1 from public.execution_day_submissions where engineer_id=OLD.engineer_id AND work_date=OLD.activity_date);
 NEW.original_date:=OLD.original_date;
 IF NEW.engineer_id<>OLD.engineer_id AND public.user_domain(auth.uid())<>'manager' THEN RAISE EXCEPTION 'Only managers can reassign activities'; END IF;
 IF locked AND (public.user_domain(auth.uid())<>'manager' OR trim(NEW.correction_note)='') THEN RAISE EXCEPTION 'Submitted work requires a manager correction reason'; END IF;
 NEW.history:=OLD.history || jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'from_date',OLD.activity_date,'to_date',NEW.activity_date,'status',NEW.status,'note',NEW.correction_note,'previous',to_jsonb(OLD)-'history'));
 ELSE
 NEW.original_date:=NEW.activity_date; NEW.history:='[]'::jsonb;
 IF locked THEN RAISE EXCEPTION 'This day has already been submitted'; END IF;
 END IF;
 NEW.updated_at:=now(); RETURN NEW; END $$;
CREATE TRIGGER validate_execution_daily BEFORE INSERT OR UPDATE ON public.execution_daily_activities FOR EACH ROW EXECUTE FUNCTION public.validate_execution_daily();
ALTER TABLE public.execution_site_visits ADD COLUMN machines_covered integer NOT NULL DEFAULT 0, ADD COLUMN sensors_installed integer NOT NULL DEFAULT 0, ADD COLUMN sensors_removed integer NOT NULL DEFAULT 0, ADD COLUMN sensors_replaced integer NOT NULL DEFAULT 0, ADD COLUMN gateways_installed integer NOT NULL DEFAULT 0, ADD COLUMN issues_resolved integer NOT NULL DEFAULT 0, ADD COLUMN actual_output text NOT NULL DEFAULT '', ADD COLUMN pending_points text NOT NULL DEFAULT '', ADD COLUMN next_action text NOT NULL DEFAULT '';
ALTER TABLE public.execution_jobs ADD COLUMN customer_confirmation text NOT NULL DEFAULT 'pending', ADD COLUMN material_readiness text NOT NULL DEFAULT 'pending', ADD COLUMN coordination_notes text NOT NULL DEFAULT '';
