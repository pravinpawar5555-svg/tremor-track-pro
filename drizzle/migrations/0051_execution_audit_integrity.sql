CREATE FUNCTION public.stamp_execution_audit() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='execution_day_submissions' THEN
  NEW.submitted_at:=now();
  RETURN NEW;
 END IF;
 IF TG_OP='INSERT' THEN NEW.created_at:=now(); ELSE NEW.created_at:=OLD.created_at; END IF;
 IF TG_TABLE_NAME='execution_activity' THEN
  IF TG_OP='INSERT' THEN NEW.by_user:=public.actor_name(); ELSE NEW.by_user:=OLD.by_user; END IF;
 ELSE
  IF TG_OP='INSERT' THEN NEW.created_by:=public.actor_name(); ELSE NEW.created_by:=OLD.created_by; END IF;
 END IF;
 IF TG_TABLE_NAME='execution_jobs' THEN
  IF TG_OP='INSERT' THEN
   IF NEW.status='completed' THEN NEW.completed_at:=now(); NEW.completed_by:=public.actor_name();
   ELSE NEW.completed_at:=NULL; NEW.completed_by:=''; END IF;
  ELSIF NEW.status='completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
   NEW.completed_at:=now(); NEW.completed_by:=public.actor_name();
  ELSIF NEW.status IS DISTINCT FROM 'completed' THEN NEW.completed_at:=NULL; NEW.completed_by:='';
  ELSE NEW.completed_at:=OLD.completed_at; NEW.completed_by:=OLD.completed_by; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER stamp_execution_audit BEFORE INSERT OR UPDATE ON public.execution_jobs FOR EACH ROW EXECUTE FUNCTION public.stamp_execution_audit();
CREATE TRIGGER stamp_execution_audit BEFORE INSERT OR UPDATE ON public.execution_daily_updates FOR EACH ROW EXECUTE FUNCTION public.stamp_execution_audit();
CREATE TRIGGER stamp_execution_audit BEFORE INSERT OR UPDATE ON public.execution_activity FOR EACH ROW EXECUTE FUNCTION public.stamp_execution_audit();
CREATE TRIGGER stamp_execution_audit BEFORE INSERT OR UPDATE ON public.execution_site_visits FOR EACH ROW EXECUTE FUNCTION public.stamp_execution_audit();
CREATE TRIGGER stamp_execution_audit BEFORE INSERT ON public.execution_day_submissions FOR EACH ROW EXECUTE FUNCTION public.stamp_execution_audit();
CREATE OR REPLACE FUNCTION public.sync_opportunity_from_job() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.opportunities;
BEGIN
 IF NEW.status='completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
  FOR o IN SELECT * FROM public.opportunities WHERE related_execution_job_id=NEW.id::text AND
   ((NEW.installation_type='demo' AND stage IN ('handed_exec','demo_planned','demo_progress')) OR
    (NEW.installation_type<>'demo' AND stage IN ('handed_exec','exec_progress'))) FOR UPDATE LOOP
   IF NEW.installation_type='demo' THEN
    UPDATE public.opportunities SET stage='demo_completed',next_action='Commercial follow-up after demo',next_action_date=current_date WHERE id=o.id;
    INSERT INTO public.opportunity_activity(opportunity_id,text,by_user) VALUES(o.id,'Demo execution completed — commercial follow-up required','System');
   ELSE
    UPDATE public.opportunities SET stage='cs_handover',cs_handover=jsonb_build_object('status','ready') WHERE id=o.id;
    INSERT INTO public.opportunity_activity(opportunity_id,text,by_user) VALUES(o.id,'Execution completed — Customer Success handover ready','System');
   END IF;
  END LOOP;
 ELSIF NEW.status='in_progress' AND OLD.status IS DISTINCT FROM 'in_progress' THEN
  UPDATE public.opportunities SET stage=CASE WHEN NEW.installation_type='demo' THEN 'demo_progress' ELSE 'exec_progress' END
   WHERE related_execution_job_id=NEW.id::text AND stage IN ('handed_exec','demo_planned');
 END IF;
 RETURN NEW;
END $$;