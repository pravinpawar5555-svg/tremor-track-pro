CREATE OR REPLACE FUNCTION public.allocate_customers(p_rows jsonb,p_reason text,p_effective date,p_transfer_support boolean DEFAULT false,p_transfer_followups boolean DEFAULT false) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE x jsonb; p public.plants; n integer:=0; e uuid; BEGIN
 IF NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can allocate customers'; END IF;
 IF trim(p_reason)='' OR p_effective IS NULL OR p_effective>current_date THEN RAISE EXCEPTION 'Reason and effective date up to today required'; END IF;
 PERFORM set_config('app.allocation_reason',p_reason,true); PERFORM set_config('app.allocation_date',p_effective::text,true);
 FOR x IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
 SELECT * INTO p FROM public.plants WHERE id=x->>'plant_id' FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Plant not found'; END IF;
 e:=NULLIF(x->>'engineer_id','')::uuid;
 UPDATE public.plants SET execution_spoc_id=e,execution_backup_id=NULLIF(x->>'backup_id','')::uuid,backup_from=NULLIF(x->>'backup_from','')::date,backup_to=NULLIF(x->>'backup_to','')::date,contact_cycle_days=NULLIF(x->>'cycle_days','')::integer,contact_cycle_monthly=COALESCE((x->>'cycle_monthly')::boolean,false),contact_cycle_start=COALESCE(contact_cycle_start,p_effective) WHERE id=p.id;
 IF p_transfer_support AND p.execution_spoc_id IS DISTINCT FROM e THEN
 UPDATE public.technical_support_requests SET assigned_engineer_id=e,assigned_at=now(),updated_at=now() WHERE plant_id=p.id AND status NOT IN('closed','resolved');
 INSERT INTO public.technical_support_events(request_id,actor_id,actor_name,action,status,remarks) SELECT id,auth.uid(),public.actor_name(),'Manager reassignment',status,p_reason FROM public.technical_support_requests WHERE plant_id=p.id AND status NOT IN('closed','resolved');
 END IF;
 IF p_transfer_followups AND p.execution_spoc_id IS DISTINCT FROM e THEN
 UPDATE public.customer_communications SET follow_up_owner=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm');
 UPDATE public.reminders SET user_id=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE id::text IN(SELECT linked_reminder_id FROM public.customer_communications WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm')) AND status='active' AND e IS NOT NULL;
 END IF;
 IF (p.execution_spoc_id,p.execution_backup_id,p.backup_from,p.backup_to) IS DISTINCT FROM (e,NULLIF(x->>'backup_id','')::uuid,NULLIF(x->>'backup_from','')::date,NULLIF(x->>'backup_to','')::date) THEN
 PERFORM public.support_notify(p.id,NULL,'Customer Execution SPOC allocation changed',(SELECT NULLIF(linked_user_id,'')::uuid FROM public.execution_engineers WHERE id=p.execution_spoc_id));
 END IF; n:=n+1; END LOOP; RETURN n; END $$;

CREATE OR REPLACE FUNCTION public.shared_comm_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND OLD.shared_technical<>NEW.shared_technical THEN RAISE EXCEPTION 'Private communication cannot be converted into shared technical work'; END IF;
 IF NEW.shared_technical THEN
 IF NOT public.support_permission(CASE WHEN TG_OP='INSERT' THEN 'create' ELSE 'edit' END) THEN RAISE EXCEPTION 'Communication action disabled by access settings'; END IF;
 IF NOT public.owns_technical_plant(NEW.plant_id) THEN RAISE EXCEPTION 'Customer communication access denied'; END IF;
 IF NEW.internal_note<>'' OR NEW.related_report_id<>'' OR NEW.related_ticket_id<>'' THEN RAISE EXCEPTION 'Shared technical work cannot contain private CS notes or analysis links'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.plant_id IS DISTINCT FROM OLD.plant_id) THEN RAISE EXCEPTION 'Saved communication identity and plant cannot change'; END IF;
 IF TG_OP='INSERT' THEN NEW.fm_representative:=auth.uid()::text; NEW.responsible_execution_id:=CASE WHEN public.user_domain(auth.uid())='execution' THEN (SELECT id FROM public.execution_engineers WHERE linked_user_id=auth.uid()::text LIMIT 1) ELSE NULL END; ELSE NEW.fm_representative:=OLD.fm_representative; NEW.responsible_execution_id:=OLD.responsible_execution_id; END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=auth.uid()::text; NEW.created_at:=now(); ELSE NEW.created_by:=OLD.created_by; NEW.created_at:=OLD.created_at; END IF;
 IF NEW.comm_date>current_date THEN RAISE EXCEPTION 'Actual customer communication cannot be dated in the future'; END IF;
 IF TG_OP='INSERT' THEN NEW.history:=jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Shared technical communication recorded')); ELSE NEW.history:=OLD.history||jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Shared technical communication updated')); END IF;
 NEW.updated_by:=auth.uid()::text; NEW.updated_at:=now();
 END IF; RETURN NEW; END $$;
