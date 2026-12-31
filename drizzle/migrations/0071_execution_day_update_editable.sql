ALTER TABLE public.execution_day_submissions
  ADD COLUMN IF NOT EXISTS updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS history jsonb NOT NULL DEFAULT '[]'::jsonb;

GRANT UPDATE (note) ON public.execution_day_submissions TO authenticated;

CREATE POLICY "execution submissions own update" ON public.execution_day_submissions
FOR UPDATE TO authenticated
USING (
  (select public.is_approved((select auth.uid())))
  AND (select public.perm_level((select auth.uid()), 'execution', 'edit')) <> 'none'
  AND (select public.user_domain((select auth.uid()))) = 'execution'
  AND engineer_id::text IN (select public.my_exec_ids((select auth.uid())))
)
WITH CHECK (
  (select public.is_approved((select auth.uid())))
  AND (select public.user_domain((select auth.uid()))) = 'execution'
  AND engineer_id::text IN (select public.my_exec_ids((select auth.uid())))
);

CREATE OR REPLACE FUNCTION public.keep_day_submission_history()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.id := OLD.id;
  NEW.engineer_id := OLD.engineer_id;
  NEW.work_date := OLD.work_date;
  NEW.submitted_at := OLD.submitted_at;
  NEW.history := OLD.history;
  NEW.updated_at := OLD.updated_at;
  IF NEW.note IS DISTINCT FROM OLD.note THEN
    NEW.history := OLD.history || jsonb_build_array(jsonb_build_object('at', now(), 'by', auth.uid(), 'previous', OLD.note));
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER keep_day_submission_history
BEFORE UPDATE ON public.execution_day_submissions
FOR EACH ROW EXECUTE FUNCTION public.keep_day_submission_history();