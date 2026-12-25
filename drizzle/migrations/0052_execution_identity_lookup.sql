CREATE OR REPLACE FUNCTION public.my_exec_ids(_uid uuid) RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT id::text FROM public.execution_engineers
 WHERE linked_user_id=_uid::text AND public.is_approved(auth.uid())
 AND public.user_domain(auth.uid()) IN ('manager','execution')
 AND (_uid=auth.uid() OR public.user_domain(auth.uid())='manager')
$$;
REVOKE EXECUTE ON FUNCTION public.my_exec_ids(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_exec_ids(uuid) TO authenticated,service_role;