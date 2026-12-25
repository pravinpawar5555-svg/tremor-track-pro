DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['execution_engineers','execution_jobs','execution_site_visits','execution_activity','execution_daily_updates','execution_daily_activities','execution_day_submissions'] LOOP
  EXECUTE format('CREATE POLICY "execution role boundary" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_approved(auth.uid()) AND public.user_domain(auth.uid()) IN (''manager'',''execution'')) WITH CHECK (public.is_approved(auth.uid()) AND public.user_domain(auth.uid()) IN (''manager'',''execution''))',t);
 END LOOP;
END $$;
CREATE POLICY "execution job scope read" ON public.execution_jobs AS RESTRICTIVE FOR SELECT TO authenticated USING (
 public.user_domain(auth.uid())='manager' OR public.perm_level(auth.uid(),'execution','view')='all' OR assigned_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR secondary_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR engineer_ids && ARRAY(SELECT public.my_exec_ids(auth.uid()))
);
CREATE POLICY "execution job scope create" ON public.execution_jobs AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (
 public.user_domain(auth.uid())='manager' OR assigned_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR secondary_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR engineer_ids && ARRAY(SELECT public.my_exec_ids(auth.uid()))
);
CREATE POLICY "execution job scope edit" ON public.execution_jobs AS RESTRICTIVE FOR UPDATE TO authenticated USING (
 public.user_domain(auth.uid())='manager' OR public.perm_level(auth.uid(),'execution','edit')='all' OR assigned_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR secondary_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR engineer_ids && ARRAY(SELECT public.my_exec_ids(auth.uid()))
) WITH CHECK (
 public.user_domain(auth.uid())='manager' OR public.perm_level(auth.uid(),'execution','edit')='all' OR assigned_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR secondary_engineer_id IN (SELECT public.my_exec_ids(auth.uid())) OR engineer_ids && ARRAY(SELECT public.my_exec_ids(auth.uid()))
);
CREATE POLICY "execution visit scope edit" ON public.execution_site_visits AS RESTRICTIVE FOR UPDATE TO authenticated USING (
 public.user_domain(auth.uid())='manager' OR public.perm_level(auth.uid(),'execution','edit')='all' OR engineer_ids && ARRAY(SELECT public.my_exec_ids(auth.uid()))
) WITH CHECK (
 public.user_domain(auth.uid())='manager' OR public.perm_level(auth.uid(),'execution','edit')='all' OR engineer_ids && ARRAY(SELECT public.my_exec_ids(auth.uid()))
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['execution_activity','execution_daily_updates'] LOOP
  EXECUTE format('CREATE POLICY "execution parent scope" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (EXISTS(SELECT 1 FROM public.execution_jobs j WHERE j.id=job_id)) WITH CHECK (EXISTS(SELECT 1 FROM public.execution_jobs j WHERE j.id=job_id))',t);
  EXECUTE format('CREATE POLICY "execution child view" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (public.perm_level(auth.uid(),''execution'',''view'')<>''none'')',t);
  EXECUTE format('CREATE POLICY "execution child create" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.perm_level(auth.uid(),''execution'',''create'')<>''none'')',t);
  EXECUTE format('CREATE POLICY "execution child edit" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.perm_level(auth.uid(),''execution'',''edit'')<>''none'') WITH CHECK (public.perm_level(auth.uid(),''execution'',''edit'')<>''none'')',t);
  EXECUTE format('CREATE POLICY "execution child delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.perm_level(auth.uid(),''execution'',''edit'')<>''none'')',t);
 END LOOP;
END $$;