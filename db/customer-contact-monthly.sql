ALTER TABLE public.plants ADD COLUMN contact_cycle_monthly boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.allocation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND (NEW.execution_spoc_id,NEW.execution_backup_id,NEW.backup_from,NEW.backup_to,NEW.contact_cycle_days,NEW.contact_cycle_start,NEW.contact_cycle_monthly) IS DISTINCT FROM (OLD.execution_spoc_id,OLD.execution_backup_id,OLD.backup_from,OLD.backup_to,OLD.contact_cycle_days,OLD.contact_cycle_start,OLD.contact_cycle_monthly) AND NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can change customer allocation'; END IF;
 IF TG_OP='INSERT' AND (NEW.execution_spoc_id IS NOT NULL OR NEW.execution_backup_id IS NOT NULL OR NEW.contact_cycle_days IS NOT NULL) AND NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can allocate'; END IF;
 IF NEW.execution_spoc_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.execution_engineers WHERE id=NEW.execution_spoc_id AND status='active') THEN RAISE EXCEPTION 'Choose an active Execution SPOC'; END IF;
 IF NEW.execution_backup_id IS NOT NULL AND (NEW.backup_from IS NULL OR NEW.backup_to IS NULL OR NEW.backup_from>NEW.backup_to OR NEW.execution_backup_id=NEW.execution_spoc_id OR NOT EXISTS(SELECT 1 FROM public.execution_engineers WHERE id=NEW.execution_backup_id AND status='active')) THEN RAISE EXCEPTION 'Choose a different active backup and valid dates'; END IF;
 IF TG_OP='UPDATE' AND (NEW.execution_spoc_id,NEW.execution_backup_id,NEW.backup_from,NEW.backup_to) IS DISTINCT FROM (OLD.execution_spoc_id,OLD.execution_backup_id,OLD.backup_from,OLD.backup_to) THEN
 IF COALESCE(current_setting('app.allocation_reason',true),'')='' THEN RAISE EXCEPTION 'Use Customer Allocation to capture reason and effective date'; END IF;
 INSERT INTO public.customer_allocation_history(plant_id,previous_engineer_id,new_engineer_id,backup_engineer_id,backup_from,backup_to,effective_date,reason,changed_by) VALUES(NEW.id,OLD.execution_spoc_id,NEW.execution_spoc_id,NEW.execution_backup_id,NEW.backup_from,NEW.backup_to,COALESCE(NULLIF(current_setting('app.allocation_date',true),'')::date,current_date),current_setting('app.allocation_reason',true),auth.uid());

 END IF; RETURN NEW; END $$;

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
 UPDATE public.customer_communications SET responsible_execution_id=e,follow_up_owner=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm');
 UPDATE public.reminders SET user_id=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE id::text IN(SELECT linked_reminder_id FROM public.customer_communications WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm')) AND status='active' AND e IS NOT NULL;
 END IF;
 PERFORM public.support_notify(p.id,NULL,'Customer Execution SPOC allocation changed',(SELECT NULLIF(linked_user_id,'')::uuid FROM public.execution_engineers WHERE id=p.execution_spoc_id));
 n:=n+1; END LOOP; RETURN n; END $$;
