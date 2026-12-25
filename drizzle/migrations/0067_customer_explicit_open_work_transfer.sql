CREATE OR REPLACE FUNCTION public.allocate_customers(p_rows jsonb,p_reason text,p_effective date,p_transfer_support boolean DEFAULT false,p_transfer_followups boolean DEFAULT false) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE x jsonb; p public.plants; n integer:=0; e uuid; BEGIN
 IF NOT public.support_manager() THEN RAISE EXCEPTION 'Only an approved manager can allocate customers'; END IF;
 IF trim(p_reason)='' OR p_effective IS NULL OR p_effective>current_date THEN RAISE EXCEPTION 'Reason and effective date up to today required'; END IF;
 PERFORM set_config('app.allocation_reason',p_reason,true); PERFORM set_config('app.allocation_date',p_effective::text,true);
 FOR x IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
 SELECT * INTO p FROM public.plants WHERE id=x->>'plant_id' FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Plant not found'; END IF;
 e:=NULLIF(x->>'engineer_id','')::uuid;
 UPDATE public.plants SET execution_spoc_id=e,execution_backup_id=NULLIF(x->>'backup_id','')::uuid,backup_from=NULLIF(x->>'backup_from','')::date,backup_to=NULLIF(x->>'backup_to','')::date,contact_cycle_days=NULLIF(x->>'cycle_days','')::integer,contact_cycle_monthly=COALESCE((x->>'cycle_monthly')::boolean,false),contact_cycle_start=COALESCE(contact_cycle_start,p_effective) WHERE id=p.id;
 IF p_transfer_support THEN
 WITH moved AS (UPDATE public.technical_support_requests SET assigned_engineer_id=e,assigned_at=now(),updated_at=now() WHERE plant_id=p.id AND status NOT IN('closed','resolved') AND assigned_engineer_id IS DISTINCT FROM e RETURNING id,status) INSERT INTO public.technical_support_events(request_id,actor_id,actor_name,action,status,remarks) SELECT id,auth.uid(),public.actor_name(),'Manager reassignment',status,p_reason FROM moved;
 END IF;
 IF p_transfer_followups THEN
 UPDATE public.customer_communications SET follow_up_owner=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm');
 UPDATE public.reminders SET user_id=COALESCE((SELECT linked_user_id FROM public.execution_engineers WHERE id=e),'') WHERE id::text IN(SELECT linked_reminder_id FROM public.customer_communications WHERE plant_id=p.id AND shared_technical AND follow_up_status IN('required','waiting_customer','waiting_fm')) AND status='active' AND e IS NOT NULL;
 END IF;
 IF (p.execution_spoc_id,p.execution_backup_id,p.backup_from,p.backup_to) IS DISTINCT FROM (e,NULLIF(x->>'backup_id','')::uuid,NULLIF(x->>'backup_from','')::date,NULLIF(x->>'backup_to','')::date) THEN
 PERFORM public.support_notify(p.id,NULL,'Customer Execution SPOC allocation changed',(SELECT NULLIF(linked_user_id,'')::uuid FROM public.execution_engineers WHERE id=p.execution_spoc_id));
 END IF; n:=n+1; END LOOP; RETURN n; END $$;

