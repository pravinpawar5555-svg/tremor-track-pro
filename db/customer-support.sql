ALTER TABLE public.plants ADD COLUMN execution_spoc_id uuid REFERENCES public.execution_engineers(id), ADD COLUMN execution_backup_id uuid REFERENCES public.execution_engineers(id), ADD COLUMN backup_from date, ADD COLUMN backup_to date, ADD COLUMN contact_cycle_days integer CHECK (contact_cycle_days BETWEEN 1 AND 365), ADD COLUMN contact_cycle_start date;
CREATE INDEX plants_execution_spoc_idx ON public.plants(execution_spoc_id);
CREATE INDEX plants_execution_backup_idx ON public.plants(execution_backup_id);
CREATE FUNCTION public.support_manager() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_approved(auth.uid()) AND public.has_role(auth.uid(),'manager') $$;
CREATE FUNCTION public.owns_technical_plant(p_id text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_approved(auth.uid()) AND EXISTS (SELECT 1 FROM public.plants p WHERE p.id=p_id AND (public.support_manager() OR (public.user_domain(auth.uid())='customer_success' AND p.engineer_id IN (SELECT public.my_person_ids(auth.uid()))) OR (public.user_domain(auth.uid())='execution' AND (p.execution_spoc_id::text IN (SELECT public.my_exec_ids(auth.uid())) OR (p.execution_backup_id::text IN (SELECT public.my_exec_ids(auth.uid())) AND current_date BETWEEN p.backup_from AND p.backup_to))))) $$;
CREATE TABLE public.customer_allocation_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),plant_id text NOT NULL REFERENCES public.plants(id),previous_engineer_id uuid,new_engineer_id uuid,backup_engineer_id uuid,backup_from date,backup_to date,effective_date date NOT NULL,reason text NOT NULL,changed_by uuid NOT NULL,changed_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.customer_allocation_history TO authenticated; GRANT ALL ON public.customer_allocation_history TO service_role;
ALTER TABLE public.customer_allocation_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX allocation_history_plant_idx ON public.customer_allocation_history(plant_id,changed_at);
CREATE POLICY "manager allocation history" ON public.customer_allocation_history FOR SELECT TO authenticated USING(public.support_manager());
CREATE TABLE public.technical_support_requests(id uuid PRIMARY KEY,plant_id text NOT NULL REFERENCES public.plants(id),issue_category text NOT NULL,description text NOT NULL,priority text NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high','critical')),status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','acknowledged','in_progress','awaiting_customer','awaiting_hardware','site_visit_required','resolved','closed','reopened')),affected jsonb NOT NULL DEFAULT '{}',expected_action text NOT NULL DEFAULT '',required_by date,follow_up_date date,next_action text NOT NULL DEFAULT '',resolution text NOT NULL DEFAULT '',assigned_engineer_id uuid REFERENCES public.execution_engineers(id),raised_by uuid NOT NULL DEFAULT auth.uid(),verifier_id uuid,created_at timestamptz NOT NULL DEFAULT now(),assigned_at timestamptz,acknowledged_at timestamptz,first_action_at timestamptz,resolved_at timestamptz,verified_at timestamptz,closed_at timestamptz,updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON public.technical_support_requests TO authenticated; GRANT ALL ON public.technical_support_requests TO service_role;
ALTER TABLE public.technical_support_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX support_plant_idx ON public.technical_support_requests(plant_id);
CREATE INDEX support_assignee_idx ON public.technical_support_requests(assigned_engineer_id,status);
CREATE INDEX support_raiser_idx ON public.technical_support_requests(raised_by);
CREATE FUNCTION public.can_read_support(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_approved(auth.uid()) AND EXISTS(SELECT 1 FROM public.technical_support_requests r WHERE r.id=p_id AND (public.support_manager() OR r.raised_by=auth.uid() OR r.verifier_id=auth.uid() OR (public.user_domain(auth.uid())='execution' AND r.assigned_engineer_id::text IN (SELECT public.my_exec_ids(auth.uid()))) OR public.owns_technical_plant(r.plant_id))) $$;
CREATE POLICY "support participants read" ON public.technical_support_requests FOR SELECT TO authenticated USING(public.can_read_support(id));
CREATE POLICY "owners raise support" ON public.technical_support_requests FOR INSERT TO authenticated WITH CHECK(public.owns_technical_plant(plant_id) AND raised_by=auth.uid());
CREATE TABLE public.technical_support_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid NOT NULL REFERENCES public.technical_support_requests(id),actor_id uuid NOT NULL,actor_name text NOT NULL,engineer_id uuid,action text NOT NULL,status text NOT NULL,remarks text NOT NULL DEFAULT '',next_action text NOT NULL DEFAULT '',follow_up_date date,attachment_path text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.technical_support_events TO authenticated; GRANT ALL ON public.technical_support_events TO service_role;
ALTER TABLE public.technical_support_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX support_events_request_idx ON public.technical_support_events(request_id,created_at);
CREATE INDEX support_events_actor_idx ON public.technical_support_events(actor_id,created_at);
CREATE INDEX support_events_engineer_idx ON public.technical_support_events(engineer_id);
CREATE POLICY "support timeline read" ON public.technical_support_events FOR SELECT TO authenticated USING(public.can_read_support(request_id));
CREATE TABLE public.customer_support_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,request_id uuid REFERENCES public.technical_support_requests(id),plant_id text NOT NULL REFERENCES public.plants(id),title text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),seen_at timestamptz);
GRANT SELECT,UPDATE(seen_at) ON public.customer_support_notifications TO authenticated; GRANT ALL ON public.customer_support_notifications TO service_role;
ALTER TABLE public.customer_support_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX support_notifications_user_idx ON public.customer_support_notifications(user_id,created_at);
CREATE INDEX support_notifications_request_idx ON public.customer_support_notifications(request_id);
CREATE INDEX support_notifications_plant_idx ON public.customer_support_notifications(plant_id);
CREATE POLICY "own support alerts" ON public.customer_support_notifications FOR ALL TO authenticated USING(public.is_approved(auth.uid()) AND user_id=auth.uid()) WITH CHECK(public.is_approved(auth.uid()) AND user_id=auth.uid());
CREATE FUNCTION public.support_notify(p_plant text,p_request uuid,p_title text,p_extra uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 INSERT INTO public.customer_support_notifications(user_id,plant_id,request_id,title)
 SELECT DISTINCT p.id,p_plant,p_request,p_title FROM public.profiles p WHERE p.status='approved' AND (p.id=p_extra OR p.engineer_id=(SELECT engineer_id FROM public.plants WHERE id=p_plant) OR EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=p.id AND ur.role='manager') OR EXISTS(SELECT 1 FROM public.execution_engineers e JOIN public.plants pl ON pl.id=p_plant WHERE e.linked_user_id=p.id::text AND (e.id=pl.execution_spoc_id OR (e.id=pl.execution_backup_id AND current_date BETWEEN pl.backup_from AND pl.backup_to))) OR EXISTS(SELECT 1 FROM public.technical_support_requests r JOIN public.execution_engineers e ON e.id=r.assigned_engineer_id WHERE r.id=p_request AND e.linked_user_id=p.id::text)) AND p.id IS DISTINCT FROM auth.uid(); END $$;
CREATE FUNCTION public.support_insert_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.plants; BEGIN
 IF NOT public.owns_technical_plant(NEW.plant_id) THEN RAISE EXCEPTION 'You do not own this customer'; END IF;
 IF length(trim(NEW.description))=0 OR length(trim(NEW.issue_category))=0 THEN RAISE EXCEPTION 'Plant, category and description required'; END IF;
 SELECT * INTO p FROM public.plants WHERE id=NEW.plant_id;
 NEW.raised_by:=auth.uid(); NEW.created_at:=now(); NEW.updated_at:=now(); NEW.status:='new'; NEW.assigned_engineer_id:=p.execution_spoc_id; NEW.assigned_at:=CASE WHEN p.execution_spoc_id IS NOT NULL THEN now() END;
 NEW.verifier_id:=CASE WHEN public.user_domain(auth.uid())='customer_success' THEN auth.uid() ELSE NULL END;
 NEW.resolution:=''; NEW.acknowledged_at:=NULL; NEW.first_action_at:=NULL; NEW.resolved_at:=NULL; NEW.verified_at:=NULL; NEW.closed_at:=NULL;
 RETURN NEW; END $$;
CREATE TRIGGER support_insert_guard BEFORE INSERT ON public.technical_support_requests FOR EACH ROW EXECUTE FUNCTION public.support_insert_guard();
CREATE FUNCTION public.support_created() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 INSERT INTO public.technical_support_events(request_id,actor_id,actor_name,engineer_id,action,status,remarks) VALUES(NEW.id,auth.uid(),public.actor_name(),(SELECT id FROM public.execution_engineers WHERE linked_user_id=auth.uid()::text LIMIT 1),'Request raised','new',NEW.description);
 PERFORM public.support_notify(NEW.plant_id,NEW.id,CASE WHEN NEW.assigned_engineer_id IS NULL THEN 'Technical support needs manager assignment' ELSE 'New technical support request' END,NEW.raised_by); RETURN NEW; END $$;
CREATE TRIGGER support_created AFTER INSERT ON public.technical_support_requests FOR EACH ROW EXECUTE FUNCTION public.support_created();
CREATE FUNCTION public.update_technical_support(p_id uuid,p_status text,p_remarks text,p_next text DEFAULT '',p_follow_up date DEFAULT NULL,p_action text DEFAULT 'Technical update',p_attachment text DEFAULT '') RETURNS public.technical_support_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.technical_support_requests; worker boolean; verifier boolean; BEGIN
 SELECT * INTO r FROM public.technical_support_requests WHERE id=p_id FOR UPDATE;
 IF NOT public.can_read_support(p_id) THEN RAISE EXCEPTION 'Request access denied'; END IF;
 worker:=public.support_manager() OR (public.user_domain(auth.uid())='execution' AND (r.assigned_engineer_id::text IN(SELECT public.my_exec_ids(auth.uid())) OR EXISTS(SELECT 1 FROM public.plants p WHERE p.id=r.plant_id AND p.execution_spoc_id=r.assigned_engineer_id AND p.execution_backup_id::text IN(SELECT public.my_exec_ids(auth.uid())) AND current_date BETWEEN p.backup_from AND p.backup_to)));
 verifier:=public.support_manager() OR r.verifier_id=auth.uid();
 IF length(trim(p_remarks))=0 THEN RAISE EXCEPTION 'Describe the action or resolution'; END IF;
 IF p_status NOT IN('new','acknowledged','in_progress','awaiting_customer','awaiting_hardware','site_visit_required','resolved','closed','reopened') THEN RAISE EXCEPTION 'Invalid support status'; END IF;
 IF NOT worker AND NOT (verifier AND p_status IN('closed','reopened') AND r.status IN('resolved','closed')) THEN RAISE EXCEPTION 'Only assigned Execution engineers can record technical actions'; END IF;
 IF p_status='closed' AND (NOT verifier OR r.status<>'resolved' OR trim(r.resolution)='') THEN RAISE EXCEPTION 'Resolve first; requester or manager must verify'; END IF;
 IF p_status='reopened' AND (NOT (verifier OR r.raised_by=auth.uid()) OR r.status NOT IN('resolved','closed')) THEN RAISE EXCEPTION 'Only requester or manager can reopen resolved work'; END IF;
 IF r.status='closed' AND p_status<>'reopened' THEN RAISE EXCEPTION 'Closed requests must be reopened first'; END IF;
 IF p_status IN('awaiting_customer','awaiting_hardware','site_visit_required') AND (p_follow_up IS NULL OR trim(p_next)='') THEN RAISE EXCEPTION 'External dependencies require a reason, next action and follow-up date'; END IF;
 IF p_status<>r.status AND NOT ((r.status='new' AND p_status='acknowledged') OR (r.status IN('acknowledged','reopened') AND p_status IN('in_progress','awaiting_customer','awaiting_hardware','site_visit_required','resolved')) OR (r.status IN('in_progress','awaiting_customer','awaiting_hardware','site_visit_required') AND p_status IN('in_progress','awaiting_customer','awaiting_hardware','site_visit_required','resolved')) OR (r.status='resolved' AND p_status IN('closed','reopened')) OR (r.status='closed' AND p_status='reopened')) THEN RAISE EXCEPTION 'Invalid workflow transition'; END IF;
 IF p_attachment<>'' AND p_attachment NOT LIKE p_id::text||'/'||auth.uid()::text||'/%' THEN RAISE EXCEPTION 'Attachment must belong to this request and author'; END IF;
 UPDATE public.technical_support_requests SET status=p_status,next_action=p_next,follow_up_date=p_follow_up,updated_at=now(),acknowledged_at=CASE WHEN p_status='acknowledged' THEN COALESCE(acknowledged_at,now()) ELSE acknowledged_at END,first_action_at=CASE WHEN p_status NOT IN('new','acknowledged') THEN COALESCE(first_action_at,now()) ELSE first_action_at END,resolution=CASE WHEN p_status='resolved' THEN p_remarks ELSE resolution END,resolved_at=CASE WHEN p_status='resolved' THEN now() ELSE resolved_at END,verified_at=CASE WHEN p_status='closed' THEN now() ELSE verified_at END,closed_at=CASE WHEN p_status='closed' THEN now() ELSE NULL END WHERE id=p_id RETURNING * INTO r;
 INSERT INTO public.technical_support_events(request_id,actor_id,actor_name,engineer_id,action,status,remarks,next_action,follow_up_date,attachment_path) VALUES(p_id,auth.uid(),public.actor_name(),(SELECT id FROM public.execution_engineers WHERE linked_user_id=auth.uid()::text LIMIT 1),p_action,p_status,p_remarks,p_next,p_follow_up,p_attachment);
 PERFORM public.support_notify(r.plant_id,r.id,'Technical support: '||replace(p_status,'_',' '),r.raised_by); RETURN r;
END $$;
CREATE FUNCTION public.allocation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND (NEW.execution_spoc_id,NEW.execution_backup_id,NEW.backup_from,NEW.backup_to,NEW.contact_cycle_days,NEW.contact_cycle_start) IS DISTINCT FROM (OLD.execution_spoc_id,OLD.execution_backup_id,OLD.backup_from,OLD.backup_to,OLD.contact_cycle_days,OLD.contact_cycle_start) AND NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can change customer allocation'; END IF;
 IF TG_OP='INSERT' AND (NEW.execution_spoc_id IS NOT NULL OR NEW.execution_backup_id IS NOT NULL OR NEW.contact_cycle_days IS NOT NULL) AND NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can allocate'; END IF;
 IF NEW.execution_spoc_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.execution_engineers WHERE id=NEW.execution_spoc_id AND status='active') THEN RAISE EXCEPTION 'Choose an active Execution SPOC'; END IF;
 IF NEW.execution_backup_id IS NOT NULL AND (NEW.backup_from IS NULL OR NEW.backup_to IS NULL OR NEW.backup_from>NEW.backup_to OR NEW.execution_backup_id=NEW.execution_spoc_id OR NOT EXISTS(SELECT 1 FROM public.execution_engineers WHERE id=NEW.execution_backup_id AND status='active')) THEN RAISE EXCEPTION 'Choose a different active backup and valid dates'; END IF;
 IF TG_OP='UPDATE' AND (NEW.execution_spoc_id,NEW.execution_backup_id,NEW.backup_from,NEW.backup_to) IS DISTINCT FROM (OLD.execution_spoc_id,OLD.execution_backup_id,OLD.backup_from,OLD.backup_to) THEN
 IF COALESCE(current_setting('app.allocation_reason',true),'')='' THEN RAISE EXCEPTION 'Use Customer Allocation to capture reason and effective date'; END IF;
 INSERT INTO public.customer_allocation_history(plant_id,previous_engineer_id,new_engineer_id,backup_engineer_id,backup_from,backup_to,effective_date,reason,changed_by) VALUES(NEW.id,OLD.execution_spoc_id,NEW.execution_spoc_id,NEW.execution_backup_id,NEW.backup_from,NEW.backup_to,COALESCE(NULLIF(current_setting('app.allocation_date',true),'')::date,current_date),current_setting('app.allocation_reason',true),auth.uid());

 END IF; RETURN NEW; END $$;
CREATE TRIGGER allocation_guard BEFORE INSERT OR UPDATE ON public.plants FOR EACH ROW EXECUTE FUNCTION public.allocation_guard();
CREATE FUNCTION public.allocate_customers(p_rows jsonb,p_reason text,p_effective date,p_transfer_support boolean DEFAULT false,p_transfer_followups boolean DEFAULT false) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE x jsonb; p public.plants; n integer:=0; e uuid; BEGIN
 IF NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can allocate customers'; END IF;
 IF trim(p_reason)='' OR p_effective IS NULL OR p_effective>current_date THEN RAISE EXCEPTION 'Reason and effective date up to today required'; END IF;
 PERFORM set_config('app.allocation_reason',p_reason,true); PERFORM set_config('app.allocation_date',p_effective::text,true);
 FOR x IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
 SELECT * INTO p FROM public.plants WHERE id=x->>'plant_id' FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Plant not found'; END IF;
 e:=NULLIF(x->>'engineer_id','')::uuid;
 UPDATE public.plants SET execution_spoc_id=e,execution_backup_id=NULLIF(x->>'backup_id','')::uuid,backup_from=NULLIF(x->>'backup_from','')::date,backup_to=NULLIF(x->>'backup_to','')::date,contact_cycle_days=NULLIF(x->>'cycle_days','')::integer,contact_cycle_start=COALESCE(contact_cycle_start,p_effective) WHERE id=p.id;
 IF p_transfer_support AND p.execution_spoc_id IS DISTINCT FROM e THEN
 UPDATE public.technical_support_requests SET assigned_engineer_id=e,assigned_at=now(),updated_at=now() WHERE plant_id=p.id AND status NOT IN('closed','resolved');
 INSERT INTO public.technical_support_events(request_id,actor_id,actor_name,action,status,remarks) SELECT id,auth.uid(),public.actor_name(),'Manager reassignment',status,p_reason FROM public.technical_support_requests WHERE plant_id=p.id AND status NOT IN('closed','resolved');
 END IF;
 IF p_transfer_followups AND p.execution_spoc_id IS DISTINCT FROM e THEN
 UPDATE public.customer_communications SET responsible_execution_id=e,follow_up_owner=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm');
 UPDATE public.reminders SET user_id=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE id::text IN(SELECT linked_reminder_id FROM public.customer_communications WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm')) AND status='active' AND e IS NOT NULL;
 END IF;
 PERFORM public.support_notify(p.id,NULL,'Customer Execution SPOC allocation changed',(SELECT NULLIF(linked_user_id,'')::uuid FROM public.execution_engineers WHERE id=p.execution_spoc_id));
 n:=n+1; END LOOP; RETURN n; END $$;
ALTER TABLE public.customer_communications ADD COLUMN shared_technical boolean NOT NULL DEFAULT false, ADD COLUMN successful_contact boolean NOT NULL DEFAULT false, ADD COLUMN responsible_execution_id uuid REFERENCES public.execution_engineers(id);
CREATE INDEX comms_shared_plant_idx ON public.customer_communications(plant_id,shared_technical,comm_date);
CREATE INDEX comms_execution_owner_idx ON public.customer_communications(responsible_execution_id);
CREATE POLICY "execution shared communication" ON public.customer_communications FOR SELECT TO authenticated USING(shared_technical AND public.owns_technical_plant(plant_id));
CREATE POLICY "shared communication boundary" ON public.customer_communications AS RESTRICTIVE FOR ALL TO authenticated USING(NOT shared_technical OR public.support_manager() OR public.owns_technical_plant(plant_id)) WITH CHECK(NOT shared_technical OR public.support_manager() OR public.owns_technical_plant(plant_id));
CREATE FUNCTION public.shared_comm_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND OLD.shared_technical<>NEW.shared_technical THEN RAISE EXCEPTION 'Private communication cannot be converted into shared technical work'; END IF;
 IF NEW.shared_technical THEN
 IF NOT public.owns_technical_plant(NEW.plant_id) THEN RAISE EXCEPTION 'Customer communication access denied'; END IF;
 IF NEW.internal_note<>'' OR NEW.related_report_id<>'' OR NEW.related_ticket_id<>'' THEN RAISE EXCEPTION 'Shared technical work cannot contain private CS notes or analysis links'; END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=auth.uid()::text; NEW.created_at:=now(); ELSE NEW.created_by:=OLD.created_by; NEW.created_at:=OLD.created_at; END IF;
 NEW.updated_by:=auth.uid()::text; NEW.updated_at:=now();
 END IF; RETURN NEW; END $$;
CREATE TRIGGER shared_comm_guard BEFORE INSERT OR UPDATE ON public.customer_communications FOR EACH ROW EXECUTE FUNCTION public.shared_comm_guard();
CREATE FUNCTION public.record_technical_communication(p_data jsonb) RETURNS public.customer_communications LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.customer_communications; id uuid:=(p_data->>'id')::uuid; p public.plants; recipient text; reminder uuid; BEGIN
 IF NOT public.owns_technical_plant(p_data->>'plant_id') THEN RAISE EXCEPTION 'Customer access denied'; END IF;
 SELECT * INTO p FROM public.plants WHERE plants.id=p_data->>'plant_id';
 SELECT * INTO c FROM public.customer_communications WHERE customer_communications.id=id;
 IF FOUND THEN IF NOT c.shared_technical OR c.created_by<>auth.uid()::text THEN RAISE EXCEPTION 'Only the author can amend their shared communication'; END IF; RETURN c; END IF;
 IF trim(COALESCE(p_data->>'summary',''))='' THEN RAISE EXCEPTION 'Record the work performed'; END IF;
 SELECT linked_user_id INTO recipient FROM public.execution_engineers WHERE execution_engineers.id=p.execution_spoc_id;
 IF NULLIF(p_data->>'follow_up','') IS NOT NULL AND recipient IS NOT NULL THEN
 reminder:=gen_random_uuid(); INSERT INTO public.reminders(id,user_id,title,description,plant_id,remind_date,remind_time,notify,status,created_by) VALUES(reminder,recipient,'Technical customer follow-up',p_data->>'next_action',p.id,(p_data->>'follow_up')::date,'','inapp','active',auth.uid()::text);
 END IF;
 INSERT INTO public.customer_communications(id,plant_id,comm_date,comm_time,contact_person,fm_representative,mode,comm_type,subject,discussion_summary,fm_response,customer_comments,follow_up_status,next_follow_up_date,follow_up_owner,shared_technical,successful_contact,responsible_execution_id,linked_reminder_id,history,created_by,updated_by)
 VALUES(id,p.id,(p_data->>'date')::date,COALESCE(p_data->>'time',''),COALESCE(p_data->>'contact',''),auth.uid()::text,COALESCE(p_data->>'mode','phone'),COALESCE(p_data->>'purpose','Regular Follow-up'),COALESCE(p_data->>'purpose','Technical communication'),p_data->>'summary',COALESCE(p_data->>'next_action',''),COALESCE(p_data->>'pending',''),CASE WHEN NULLIF(p_data->>'follow_up','') IS NULL THEN 'none' ELSE 'required' END,NULLIF(p_data->>'follow_up','')::date,COALESCE(recipient,''),true,COALESCE((p_data->>'successful')::boolean,false),CASE WHEN public.user_domain(auth.uid())='execution' THEN (SELECT execution_engineers.id FROM public.execution_engineers WHERE linked_user_id=auth.uid()::text LIMIT 1) ELSE p.execution_spoc_id END,COALESCE(reminder::text,''),jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Technical communication recorded')),auth.uid()::text,auth.uid()::text) RETURNING * INTO c; RETURN c;
END $$;
CREATE FUNCTION public.complete_technical_followup(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.customer_communications; BEGIN
 SELECT * INTO c FROM public.customer_communications WHERE id=p_id FOR UPDATE;
 IF NOT c.shared_technical OR NOT public.owns_technical_plant(c.plant_id) THEN RAISE EXCEPTION 'Follow-up access denied'; END IF;
 UPDATE public.customer_communications SET follow_up_status='completed',history=history||jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Follow-up completed')) WHERE id=p_id;
 IF c.linked_reminder_id<>'' THEN UPDATE public.reminders SET status='completed',completed_at=now() WHERE id=c.linked_reminder_id::uuid; END IF;
END $$;
REVOKE ALL ON FUNCTION public.support_notify(text,uuid,text,uuid),public.support_insert_guard(),public.support_created(),public.allocation_guard(),public.shared_comm_guard() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.support_manager(),public.owns_technical_plant(text),public.can_read_support(uuid),public.allocate_customers(jsonb,text,date,boolean,boolean),public.update_technical_support(uuid,text,text,text,date,text,text),public.record_technical_communication(jsonb),public.complete_technical_followup(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.support_manager(),public.owns_technical_plant(text),public.can_read_support(uuid),public.allocate_customers(jsonb,text,date,boolean,boolean),public.update_technical_support(uuid,text,text,text,date,text,text),public.record_technical_communication(jsonb),public.complete_technical_followup(uuid) TO authenticated,service_role;
CREATE POLICY "support private files upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='support-files' AND public.is_approved(auth.uid()) AND (storage.foldername(name))[2]=auth.uid()::text);
CREATE POLICY "support private files read" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='support-files' AND public.is_approved(auth.uid()) AND ((storage.foldername(name))[2]=auth.uid()::text OR CASE WHEN (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$' THEN public.can_read_support(((storage.foldername(name))[1])::uuid) ELSE false END));
