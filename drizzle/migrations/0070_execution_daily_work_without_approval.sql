CREATE OR REPLACE FUNCTION public.validate_execution_daily()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
 IF trim(NEW.planned_work)='' OR NEW.status NOT IN ('planned','in_progress','completed','pending','rescheduled') OR NEW.location_type NOT IN ('site','office','remote','travel') THEN RAISE EXCEPTION 'Enter a work plan and valid status/location'; END IF;
 IF NEW.status='completed' AND trim(NEW.actual_output)='' THEN RAISE EXCEPTION 'Completed activities require actual output'; END IF;
 IF NEW.start_time<>'' AND NEW.end_time<>'' AND NEW.end_time<NEW.start_time THEN RAISE EXCEPTION 'End time must follow start time'; END IF;
 IF NEW.related_job_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.execution_jobs WHERE id=NEW.related_job_id) THEN RAISE EXCEPTION 'Linked job is not accessible'; END IF;
 IF TG_OP='UPDATE' THEN
  NEW.original_date:=OLD.original_date;
  NEW.created_at:=OLD.created_at;
  IF NEW.engineer_id<>OLD.engineer_id AND public.user_domain(auth.uid())<>'manager' THEN RAISE EXCEPTION 'Only managers can reassign activities'; END IF;
  NEW.history:=OLD.history || jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'from_date',OLD.activity_date,'to_date',NEW.activity_date,'status',NEW.status,'note',NEW.correction_note,'previous',to_jsonb(OLD)-'history'));
 ELSE
  NEW.original_date:=NEW.activity_date; NEW.history:='[]'::jsonb; NEW.created_at:=now();
 END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $function$;
COMMENT ON FUNCTION public.validate_execution_daily() IS 'Daily submission is a summary, not an approval lock; own work remains editable with original dates and server-recorded history.';