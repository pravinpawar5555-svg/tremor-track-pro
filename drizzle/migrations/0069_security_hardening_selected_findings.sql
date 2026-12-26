-- ===== helper lockdown =====
CREATE OR REPLACE FUNCTION public.is_approved(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND status = 'approved')
$$;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND status = 'approved')
$$;
CREATE OR REPLACE FUNCTION public.my_person_ids(_uid uuid) RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT x FROM (
    SELECT _uid::text AS x
    UNION SELECT engineer_id FROM public.profiles WHERE id = _uid AND engineer_id <> ''
    UNION SELECT id::text FROM public.execution_engineers WHERE linked_user_id = _uid::text
  ) s WHERE auth.uid() IS NULL OR _uid = auth.uid()
$$;
CREATE OR REPLACE FUNCTION public.user_domain(_uid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN auth.uid() IS NOT NULL AND _uid IS DISTINCT FROM auth.uid() THEN 'none'
    WHEN NOT public.is_approved(_uid) THEN 'none'
    WHEN public.has_role(_uid, 'manager') THEN 'manager'
    WHEN EXISTS (SELECT 1 FROM public.execution_engineers WHERE linked_user_id = _uid::text)
      OR EXISTS (SELECT 1 FROM public.profiles p JOIN public.engineers e ON e.id = p.engineer_id WHERE p.id = _uid AND e.role = 'execution')
      THEN 'execution'
    ELSE 'customer_success' END
$$;
CREATE OR REPLACE FUNCTION public.perm_level(_uid uuid, _module text, _action text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN auth.uid() IS NOT NULL AND _uid IS DISTINCT FROM auth.uid() THEN 'none'
    WHEN public.has_role(_uid,'manager') THEN 'all'
    ELSE COALESCE((SELECT level FROM public.role_permissions WHERE role = public.user_domain(_uid) AND module = _module AND action = _action), 'own') END
$$;
CREATE OR REPLACE FUNCTION public.person_domain(_id text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN auth.uid() IS NOT NULL AND NOT public.is_approved(auth.uid()) THEN NULL
    WHEN EXISTS (SELECT 1 FROM public.engineers WHERE id = _id AND role = 'manager') THEN 'manager'
    WHEN public.is_exec_engineer_id(_id) OR EXISTS (SELECT 1 FROM public.engineers WHERE id = _id AND role = 'execution') THEN 'execution'
    ELSE 'customer_success' END
$$;
REVOKE EXECUTE ON FUNCTION public.is_approved(uuid), public.has_role(uuid, app_role), public.my_person_ids(uuid),
  public.user_domain(uuid), public.perm_level(uuid, text, text), public.person_domain(text), public.is_exec_engineer_id(text),
  public.review_user(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved(uuid), public.has_role(uuid, app_role), public.my_person_ids(uuid),
  public.user_domain(uuid), public.perm_level(uuid, text, text), public.person_domain(text), public.is_exec_engineer_id(text)
  TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.review_user(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_user(_user_id uuid, _approve boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p public.profiles;
BEGIN
  IF NOT public.has_role(auth.uid(), 'manager') THEN RAISE EXCEPTION 'Only a manager can do this'; END IF;
  IF _user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot review your own account'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = _user_id;
  IF p.id IS NULL THEN RAISE EXCEPTION 'User not found'; END IF;
  IF _approve THEN
    IF p.engineer_id = '' THEN
      INSERT INTO public.engineers (id, name, initials, role)
      VALUES (_user_id::text, COALESCE(NULLIF(p.full_name, ''), p.email), '', 'analyst')
      ON CONFLICT (id) DO NOTHING;
      UPDATE public.profiles SET status = 'approved', engineer_id = _user_id::text WHERE id = _user_id;
    ELSE
      UPDATE public.profiles SET status = 'approved' WHERE id = _user_id;
    END IF;
  ELSE
    UPDATE public.profiles SET status = 'rejected' WHERE id = _user_id;
  END IF;
END $$;

-- ===== manager-only reads + safe directories =====
DROP POLICY "read audit" ON public.ownership_audit;
CREATE POLICY "manager reads ownership audit" ON public.ownership_audit FOR SELECT TO authenticated
  USING ((SELECT public.user_domain(auth.uid())) = 'manager');

DROP POLICY "read kams" ON public.ho_division_kams;
CREATE POLICY "manager reads kams" ON public.ho_division_kams FOR SELECT TO authenticated
  USING ((SELECT public.user_domain(auth.uid())) = 'manager');
CREATE OR REPLACE FUNCTION public.kam_directory() RETURNS TABLE(id uuid, name text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT k.id, k.name, k.status FROM public.ho_division_kams k WHERE public.is_approved(auth.uid()) ORDER BY k.name
$$;

DROP POLICY "exec engineers read" ON public.execution_engineers;
CREATE POLICY "exec engineers read" ON public.execution_engineers FOR SELECT TO authenticated
  USING ((SELECT public.user_domain(auth.uid())) = 'manager'
    OR ((SELECT public.user_domain(auth.uid())) = 'execution' AND linked_user_id = (SELECT auth.uid())::text));
CREATE OR REPLACE FUNCTION public.execution_directory() RETURNS TABLE(id uuid, name text, branch text, role text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT e.id, e.name, e.branch, e.role, e.status FROM public.execution_engineers e
  WHERE public.user_domain(auth.uid()) IN ('manager','execution') ORDER BY e.name
$$;

DROP POLICY "billing cfg read" ON public.plant_billing;
CREATE OR REPLACE FUNCTION public.plant_billing_summary()
RETURNS TABLE(plant_id text, model text, frequency text, start_date date, status text, report_required boolean, po_ref text,
  contact_name text, contact_email text, note text, updated_by text, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT b.plant_id, b.model, b.frequency, b.start_date, b.status, b.report_required, b.po_ref, ''::text, ''::text, ''::text, b.updated_by, b.updated_at
  FROM public.plant_billing b WHERE public.user_domain(auth.uid()) IN ('manager','customer_success')
$$;
REVOKE EXECUTE ON FUNCTION public.kam_directory(), public.execution_directory(), public.plant_billing_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kam_directory(), public.execution_directory(), public.plant_billing_summary() TO authenticated;

-- ===== day closes: own only =====
DROP POLICY "domain closures" ON public.day_closures;
CREATE POLICY "own closures" ON public.day_closures FOR ALL TO authenticated
USING ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = work_domain AND engineer_id IN (SELECT public.my_person_ids(auth.uid()))))
WITH CHECK ((SELECT public.user_domain(auth.uid())) = 'manager'
  OR ((SELECT public.user_domain(auth.uid())) = work_domain AND engineer_id IN (SELECT public.my_person_ids(auth.uid()))));

-- ===== execution: equipment of active plants only =====
CREATE OR REPLACE FUNCTION public.exec_plant_open(p_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.user_domain(auth.uid()) <> 'execution'
    OR EXISTS (SELECT 1 FROM public.plants p WHERE p.id = p_id AND p.operational_status = 'active')
$$;
REVOKE EXECUTE ON FUNCTION public.exec_plant_open(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exec_plant_open(text) TO authenticated;
CREATE POLICY "exec active plants only" ON public.plant_areas AS RESTRICTIVE FOR SELECT TO authenticated USING (public.exec_plant_open(plant_id));
CREATE POLICY "exec active plants only" ON public.plant_machines AS RESTRICTIVE FOR SELECT TO authenticated USING (public.exec_plant_open(plant_id));
CREATE POLICY "exec active plants only" ON public.measurement_points AS RESTRICTIVE FOR SELECT TO authenticated USING (public.exec_plant_open(plant_id));
CREATE POLICY "exec active plants only" ON public.plant_sensors AS RESTRICTIVE FOR SELECT TO authenticated USING (public.exec_plant_open(plant_id));
CREATE POLICY "exec active plants only" ON public.plant_gateways AS RESTRICTIVE FOR SELECT TO authenticated USING (public.exec_plant_open(plant_id));

-- ===== authorship pins =====
CREATE OR REPLACE FUNCTION public.stamp_technical_author() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'technical_events' THEN
    NEW.by_user := public.actor_name(); NEW.created_at := now();
    IF NEW.event_date > current_date + 1 THEN NEW.event_date := current_date; END IF;
  ELSIF TG_OP = 'INSERT' THEN
    NEW.created_by := public.actor_name(); NEW.created_at := now();
  ELSE
    NEW.created_by := OLD.created_by; NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stamp_technical_author BEFORE INSERT OR UPDATE ON public.plant_areas FOR EACH ROW EXECUTE FUNCTION public.stamp_technical_author();
CREATE TRIGGER stamp_technical_author BEFORE INSERT OR UPDATE ON public.plant_machines FOR EACH ROW EXECUTE FUNCTION public.stamp_technical_author();
CREATE TRIGGER stamp_technical_author BEFORE INSERT OR UPDATE ON public.measurement_points FOR EACH ROW EXECUTE FUNCTION public.stamp_technical_author();
CREATE TRIGGER stamp_technical_author BEFORE INSERT OR UPDATE ON public.plant_sensors FOR EACH ROW EXECUTE FUNCTION public.stamp_technical_author();
CREATE TRIGGER stamp_technical_author BEFORE INSERT OR UPDATE ON public.plant_gateways FOR EACH ROW EXECUTE FUNCTION public.stamp_technical_author();
CREATE TRIGGER stamp_technical_author BEFORE INSERT ON public.technical_events FOR EACH ROW EXECUTE FUNCTION public.stamp_technical_author();

CREATE OR REPLACE FUNCTION public.stamp_opportunity_activity() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND pg_trigger_depth() <= 1 THEN
    NEW.by_user := public.actor_name(); NEW.created_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stamp_opportunity_activity BEFORE INSERT ON public.opportunity_activity FOR EACH ROW EXECUTE FUNCTION public.stamp_opportunity_activity();

CREATE OR REPLACE FUNCTION public.opportunity_before() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF coalesce(NEW.opportunity_number,'') = '' THEN
      NEW.opportunity_number := 'FM-OPP-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.opportunity_serial_seq')::text, 4, '0');
    END IF;
    NEW.created_by_domain := public.user_domain(auth.uid());
    IF auth.uid() IS NOT NULL THEN NEW.created_at := now(); END IF;
  ELSE
    NEW.updated_at := now();
    NEW.opportunity_number := OLD.opportunity_number;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.message_author_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE mine boolean;
BEGIN
  IF auth.uid() IS NULL OR public.user_domain(auth.uid()) = 'manager' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.author_id NOT IN (SELECT public.my_person_ids(auth.uid())) THEN
      RAISE EXCEPTION 'A message can only be sent in your own name';
    END IF;
  ELSE
    mine := OLD.author_id IN (SELECT public.my_person_ids(auth.uid()));
    NEW.author_id := OLD.author_id; NEW.thread := OLD.thread; NEW.created_at := OLD.created_at;
    IF NOT mine THEN NEW.text := OLD.text; NEW.date := OLD.date; NEW.at := OLD.at; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER message_author_guard BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.message_author_guard();

CREATE OR REPLACE FUNCTION public.ticket_owner_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.user_domain(auth.uid()) = 'manager' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.raised_by NOT IN (SELECT public.my_person_ids(auth.uid())) THEN
      RAISE EXCEPTION 'A ticket can only be raised in your own name';
    END IF;
    IF public.person_domain(NEW.assigned_to) IS DISTINCT FROM 'manager' THEN
      RAISE EXCEPTION 'A ticket must be assigned to a manager';
    END IF;
  ELSE
    NEW.raised_by := OLD.raised_by; NEW.assigned_to := OLD.assigned_to;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ticket_owner_guard BEFORE INSERT OR UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.ticket_owner_guard();

CREATE OR REPLACE FUNCTION public.comm_audit_pin() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.created_by NOT IN (SELECT public.my_person_ids(auth.uid())) THEN NEW.created_by := auth.uid()::text; END IF;
    NEW.created_at := now();
  ELSE
    NEW.created_by := OLD.created_by; NEW.created_at := OLD.created_at;
    NEW.history := COALESCE(OLD.history, '[]'::jsonb) || COALESCE((
      SELECT jsonb_agg(x.e ORDER BY x.o) FROM jsonb_array_elements(COALESCE(NEW.history, '[]'::jsonb)) WITH ORDINALITY AS x(e, o)
      WHERE NOT COALESCE(OLD.history, '[]'::jsonb) @> jsonb_build_array(x.e)), '[]'::jsonb);
  END IF;
  IF NEW.updated_by NOT IN (SELECT public.my_person_ids(auth.uid())) THEN NEW.updated_by := auth.uid()::text; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER comm_audit_pin BEFORE INSERT OR UPDATE ON public.customer_communications FOR EACH ROW EXECUTE FUNCTION public.comm_audit_pin();