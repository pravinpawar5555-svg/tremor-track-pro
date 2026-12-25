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
 IF NOT public.owns_technical_plant(NEW.plant_id) THEN RAISE EXCEPTION 'Customer communication access denied'; END IF;
 IF NEW.internal_note<>'' OR NEW.related_report_id<>'' OR NEW.related_ticket_id<>'' THEN RAISE EXCEPTION 'Shared technical work cannot contain private CS notes or analysis links'; END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=auth.uid()::text; NEW.created_at:=now(); ELSE NEW.created_by:=OLD.created_by; NEW.created_at:=OLD.created_at; END IF;
 IF NEW.comm_date>current_date THEN RAISE EXCEPTION 'Actual customer communication cannot be dated in the future'; END IF;
 IF TG_OP='INSERT' THEN NEW.history:=jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Shared technical communication recorded')); ELSE NEW.history:=OLD.history||jsonb_build_array(jsonb_build_object('at',now(),'by',public.actor_name(),'text','Shared technical communication updated')); END IF;
 NEW.updated_by:=auth.uid()::text; NEW.updated_at:=now();
 END IF; RETURN NEW; END $$;
