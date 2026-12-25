CREATE FUNCTION public.support_permission(p_action text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_approved(auth.uid()) AND (public.support_manager() OR (public.user_domain(auth.uid()) IN('execution','customer_success') AND public.perm_level(auth.uid(),CASE WHEN public.user_domain(auth.uid())='execution' THEN 'execution' ELSE 'discussions' END,p_action)<>'none')) $$;
REVOKE ALL ON FUNCTION public.support_permission(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.support_permission(text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.owns_technical_plant(p_id text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.support_permission('view') AND EXISTS (SELECT 1 FROM public.plants p WHERE p.id=p_id AND (public.support_manager() OR (public.user_domain(auth.uid())='customer_success' AND p.engineer_id IN (SELECT public.my_person_ids(auth.uid()))) OR (public.user_domain(auth.uid())='execution' AND (p.execution_spoc_id::text IN (SELECT public.my_exec_ids(auth.uid())) OR (p.execution_backup_id::text IN (SELECT public.my_exec_ids(auth.uid())) AND current_date BETWEEN p.backup_from AND p.backup_to))))) $$;
CREATE OR REPLACE FUNCTION public.can_read_support(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.support_permission('view') AND EXISTS(SELECT 1 FROM public.technical_support_requests r WHERE r.id=p_id AND (public.support_manager() OR r.raised_by=auth.uid() OR r.verifier_id=auth.uid() OR (public.user_domain(auth.uid())='execution' AND r.assigned_engineer_id::text IN (SELECT public.my_exec_ids(auth.uid()))) OR public.owns_technical_plant(r.plant_id))) $$;
CREATE OR REPLACE FUNCTION public.support_insert_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.plants; BEGIN
 IF NOT public.support_permission('create') THEN RAISE EXCEPTION 'Support creation disabled by access settings'; END IF;
 IF NOT public.owns_technical_plant(NEW.plant_id) THEN RAISE EXCEPTION 'You do not own this customer'; END IF;
 IF length(trim(NEW.description))=0 OR length(trim(NEW.issue_category))=0 THEN RAISE EXCEPTION 'Plant, category and description required'; END IF;
 SELECT * INTO p FROM public.plants WHERE id=NEW.plant_id;
 NEW.raised_by:=auth.uid(); NEW.created_at:=now(); NEW.updated_at:=now(); NEW.status:='new'; NEW.assigned_engineer_id:=p.execution_spoc_id; NEW.assigned_at:=CASE WHEN p.execution_spoc_id IS NOT NULL THEN now() END;
 NEW.verifier_id:=CASE WHEN public.user_domain(auth.uid())='customer_success' THEN auth.uid() ELSE NULL END;
 NEW.resolution:=''; NEW.acknowledged_at:=NULL; NEW.first_action_at:=NULL; NEW.resolved_at:=NULL; NEW.verified_at:=NULL; NEW.closed_at:=NULL;
 RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.update_technical_support(p_id uuid,p_status text,p_remarks text,p_next text DEFAULT '',p_follow_up date DEFAULT NULL,p_action text DEFAULT 'Technical update',p_attachment text DEFAULT '') RETURNS public.technical_support_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.technical_support_requests; worker boolean; verifier boolean; BEGIN
 IF NOT public.support_permission(CASE WHEN p_status='closed' THEN 'close' ELSE 'edit' END) THEN RAISE EXCEPTION 'Support action disabled by access settings'; END IF;
 SELECT * INTO r FROM public.technical_support_requests WHERE id=p_id FOR UPDATE;
 IF NOT public.can_read_support(p_id) THEN RAISE EXCEPTION 'Request access denied'; END IF;
 worker:=COALESCE(public.support_manager() OR (public.user_domain(auth.uid())='execution' AND (r.assigned_engineer_id::text IN(SELECT public.my_exec_ids(auth.uid())) OR EXISTS(SELECT 1 FROM public.plants p WHERE p.id=r.plant_id AND p.execution_spoc_id=r.assigned_engineer_id AND p.execution_backup_id::text IN(SELECT public.my_exec_ids(auth.uid())) AND current_date BETWEEN p.backup_from AND p.backup_to))),false);
 verifier:=public.support_manager() OR COALESCE(r.verifier_id=auth.uid(),false);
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
CREATE OR REPLACE FUNCTION public.record_technical_communication(p_data jsonb) RETURNS public.customer_communications LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.customer_communications; comm_id uuid:=(p_data->>'id')::uuid; p public.plants; recipient text; reminder uuid; BEGIN
 IF NOT public.owns_technical_plant(p_data->>'plant_id') THEN RAISE EXCEPTION 'Customer access denied'; END IF;
 SELECT * INTO p FROM public.plants WHERE plants.id=p_data->>'plant_id';
 SELECT * INTO c FROM public.customer_communications WHERE customer_communications.id=comm_id;
 IF FOUND THEN IF NOT c.shared_technical OR c.created_by<>auth.uid()::text THEN RAISE EXCEPTION 'Only the author can amend their shared communication'; END IF; RETURN c; END IF;
 IF trim(COALESCE(p_data->>'summary',''))='' THEN RAISE EXCEPTION 'Record the work performed'; END IF;
 SELECT linked_user_id INTO recipient FROM public.execution_engineers WHERE execution_engineers.id=p.execution_spoc_id;
 IF NULLIF(p_data->>'follow_up','') IS NOT NULL AND recipient IS NOT NULL THEN
 reminder:=gen_random_uuid(); INSERT INTO public.reminders(id,user_id,title,description,plant_id,remind_date,remind_time,notify,status,created_by) VALUES(reminder,recipient,'Technical customer follow-up',p_data->>'next_action',p.id,(p_data->>'follow_up')::date,'','inapp','active',auth.uid()::text);
 END IF;
 INSERT INTO public.customer_communications(id,plant_id,comm_date,comm_time,contact_person,fm_representative,mode,comm_type,subject,discussion_summary,fm_response,customer_comments,follow_up_status,next_follow_up_date,follow_up_owner,shared_technical,successful_contact,responsible_execution_id,linked_reminder_id,history,created_by,updated_by)
 VALUES(comm_id,p.id,(p_data->>'date')::date,COALESCE(p_data->>'time',''),COALESCE(p_data->>'contact',''),auth.uid()::text,COALESCE(p_data->>'mode','phone'),COALESCE(p_data->>'purpose','Regular Follow-up'),COALESCE(p_data->>'purpose','Technical communication'),p_data->>'summary',COALESCE(p_data->>'next_action',''),COALESCE(p_data->>'pending',''),CASE WHEN NULLIF(p_data->>'follow_up','') IS NULL THEN 'none' ELSE 'required' END,NULLIF(p_data->>'follow_up','')::date,COALESCE(recipient,''),true,COALESCE((p_data->>'successful')::boolean,false),CASE WHEN public.user_domain(auth.uid())='execution' THEN (SELECT execution_engineers.id FROM public.execution_engineers WHERE linked_user_id=auth.uid()::text LIMIT 1) ELSE NULL END,COALESCE(reminder::text,''),jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Technical communication recorded')),auth.uid()::text,auth.uid()::text) RETURNING * INTO c; RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.shared_comm_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND OLD.shared_technical<>NEW.shared_technical THEN RAISE EXCEPTION 'Private communication cannot be converted into shared technical work'; END IF;
 IF NEW.shared_technical THEN
 IF NOT public.support_permission(CASE WHEN TG_OP='INSERT' THEN 'create' ELSE 'edit' END) THEN RAISE EXCEPTION 'Communication action disabled by access settings'; END IF;
 IF NOT public.owns_technical_plant(NEW.plant_id) THEN RAISE EXCEPTION 'Customer communication access denied'; END IF;
 IF NEW.internal_note<>'' OR NEW.related_report_id<>'' OR NEW.related_ticket_id<>'' THEN RAISE EXCEPTION 'Shared technical work cannot contain private CS notes or analysis links'; END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=auth.uid()::text; NEW.created_at:=now(); ELSE NEW.created_by:=OLD.created_by; NEW.created_at:=OLD.created_at; END IF;
 IF NEW.comm_date>current_date THEN RAISE EXCEPTION 'Actual customer communication cannot be dated in the future'; END IF;
 IF TG_OP='INSERT' THEN NEW.history:=jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Shared technical communication recorded')); ELSE NEW.history:=OLD.history||jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Shared technical communication updated')); END IF;
 NEW.updated_by:=auth.uid()::text; NEW.updated_at:=now();
 END IF; RETURN NEW; END $$;
ALTER POLICY "support participants read" ON public.technical_support_requests USING((SELECT public.support_permission('view')) AND ((SELECT public.support_manager()) OR raised_by=(SELECT auth.uid()) OR verifier_id=(SELECT auth.uid()) OR ((SELECT public.user_domain((SELECT auth.uid())))='execution' AND assigned_engineer_id::text IN(SELECT public.my_exec_ids((SELECT auth.uid())))) OR public.owns_technical_plant(plant_id)));
ALTER POLICY "support private files upload" ON storage.objects WITH CHECK(bucket_id='support-files' AND (SELECT public.is_approved((SELECT auth.uid()))) AND (storage.foldername(name))[2]=(SELECT auth.uid())::text AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$');
