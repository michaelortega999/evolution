-- Paid access applies to every operation on workspace records, not only saves. Rows are never
-- deleted by this: an account that loses access keeps its data, which reappears once access returns.
REVOKE ALL ON public.workspace_access FROM anon;
DROP POLICY IF EXISTS "paid access select" ON public.user_data;
DROP POLICY IF EXISTS "paid access delete" ON public.user_data;
CREATE POLICY "paid access select" ON public.user_data AS RESTRICTIVE FOR SELECT TO authenticated USING ((select public.has_workspace_access()));
CREATE POLICY "paid access delete" ON public.user_data AS RESTRICTIVE FOR DELETE TO authenticated USING ((select public.has_workspace_access()));
DROP POLICY IF EXISTS "paid access all" ON public.evo_conversations;
DROP POLICY IF EXISTS "paid access all" ON public.evo_messages;
DROP POLICY IF EXISTS "paid access all" ON public.evo_memories;
DROP POLICY IF EXISTS "paid access all" ON public.evo_preferences;
CREATE POLICY "paid access all" ON public.evo_conversations AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_workspace_access())) WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access all" ON public.evo_messages AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_workspace_access())) WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access all" ON public.evo_memories AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_workspace_access())) WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access all" ON public.evo_preferences AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_workspace_access())) WITH CHECK ((select public.has_workspace_access()));
