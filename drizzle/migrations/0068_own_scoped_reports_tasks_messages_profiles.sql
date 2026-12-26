CREATE OR REPLACE FUNCTION public.is_my_plant(p_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.plants p WHERE p.id = p_id AND p.engineer_id <> ''
    AND p.engineer_id IN (SELECT public.my_person_ids(auth.uid())))
$$;
CREATE OR REPLACE FUNCTION public.in_ticket_thread(p_thread text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.tickets t WHERE 'ticket:' || t.id = p_thread
    AND (t.raised_by IN (SELECT public.my_person_ids(auth.uid()))
      OR t.assigned_to IN (SELECT public.my_person_ids(auth.uid()))))
$$;
REVOKE EXECUTE ON FUNCTION public.is_my_plant(text), public.in_ticket_thread(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_my_plant(text), public.in_ticket_thread(text) TO authenticated;

DROP POLICY "cs reports" ON public.reports;
CREATE POLICY "cs own reports" ON public.reports FOR ALL TO authenticated
USING ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = 'customer_success'
    AND (by_engineer_id IN (SELECT public.my_person_ids(auth.uid())) OR public.is_my_plant(plant_id))))
WITH CHECK ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = 'customer_success'
    AND (by_engineer_id IN (SELECT public.my_person_ids(auth.uid())) OR public.is_my_plant(plant_id))));

DROP POLICY "cs recurring" ON public.recurring_reports;
CREATE POLICY "cs own recurring" ON public.recurring_reports FOR ALL TO authenticated
USING ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = 'customer_success'
    AND (engineer_id IN (SELECT public.my_person_ids(auth.uid())) OR public.is_my_plant(plant_id))))
WITH CHECK ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = 'customer_success'
    AND (engineer_id IN (SELECT public.my_person_ids(auth.uid())) OR public.is_my_plant(plant_id))));

DROP POLICY "domain tasks" ON public.tasks;
CREATE POLICY "own domain tasks" ON public.tasks FOR ALL TO authenticated
USING ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = work_domain
    AND engineer_id IN (SELECT public.my_person_ids(auth.uid()))))
WITH CHECK ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = work_domain
    AND engineer_id IN (SELECT public.my_person_ids(auth.uid()))));

DROP POLICY "domain messages" ON public.messages;
CREATE POLICY "domain messages" ON public.messages FOR ALL TO authenticated
USING ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = work_domain
    AND (thread NOT LIKE 'ticket:%'
      OR author_id IN (SELECT public.my_person_ids(auth.uid()))
      OR public.in_ticket_thread(thread))))
WITH CHECK ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = work_domain
    AND (thread NOT LIKE 'ticket:%'
      OR author_id IN (SELECT public.my_person_ids(auth.uid()))
      OR public.in_ticket_thread(thread))));

DROP POLICY "own profile read" ON public.profiles;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated
USING (id = (SELECT auth.uid()) OR (SELECT public.user_domain(auth.uid())) = 'manager');