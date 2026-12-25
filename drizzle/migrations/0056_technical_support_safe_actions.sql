CREATE FUNCTION public.support_action_once(p_key uuid,p_id uuid,p_status text,p_remarks text,p_next text DEFAULT '',p_follow_up date DEFAULT NULL,p_action text DEFAULT 'Technical update',p_attachment text DEFAULT '') RETURNS public.technical_support_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r public.technical_support_requests; BEGIN
 IF NOT public.can_read_support(p_id) THEN RAISE EXCEPTION 'Support access denied'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_key::text));
 IF EXISTS(SELECT 1 FROM public.technical_support_events WHERE id=p_key AND request_id=p_id AND actor_id=auth.uid()) THEN SELECT * INTO r FROM public.technical_support_requests WHERE id=p_id; RETURN r; END IF;
 r:=public.update_technical_support(p_id,p_status,p_remarks,p_next,p_follow_up,p_action,p_attachment);
 UPDATE public.technical_support_events SET id=p_key WHERE id=(SELECT id FROM public.technical_support_events WHERE request_id=p_id AND actor_id=auth.uid() ORDER BY created_at DESC,id DESC LIMIT 1);
 RETURN r; END $$;
CREATE FUNCTION public.assign_technical_support(p_id uuid,p_reason text,p_engineer uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r public.technical_support_requests; BEGIN
 IF NOT public.support_manager() OR trim(p_reason)='' THEN RAISE EXCEPTION 'Approved manager and reason required'; END IF;
 SELECT * INTO r FROM public.technical_support_requests WHERE id=p_id FOR UPDATE;
 IF r.id IS NULL OR r.status IN('resolved','closed') THEN RAISE EXCEPTION 'Only open requests can be reassigned'; END IF;
 IF p_engineer IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.execution_engineers WHERE id=p_engineer AND status='active') THEN RAISE EXCEPTION 'Choose an active engineer'; END IF;
 UPDATE public.technical_support_requests SET assigned_engineer_id=p_engineer,assigned_at=now(),updated_at=now() WHERE id=p_id;
 INSERT INTO public.technical_support_events(request_id,actor_id,actor_name,action,status,remarks) VALUES(p_id,auth.uid(),public.actor_name(),'Manager reassignment',r.status,p_reason);
 PERFORM public.support_notify(r.plant_id,r.id,'Technical support assignment changed',r.raised_by); END $$;
REVOKE ALL ON FUNCTION public.support_action_once(uuid,uuid,text,text,text,date,text,text),public.assign_technical_support(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.support_action_once(uuid,uuid,text,text,text,date,text,text),public.assign_technical_support(uuid,text,uuid) TO authenticated,service_role;