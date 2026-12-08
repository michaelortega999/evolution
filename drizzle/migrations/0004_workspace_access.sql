-- Paid workspace access. One row per account that has paid (or was granted access by the owner).
-- Users can only read their own row; only the service role (owner tools, future Stripe webhook) writes.
CREATE TABLE public.workspace_access (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'stripe')),
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  granted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.workspace_access TO authenticated;
GRANT ALL ON public.workspace_access TO service_role;
ALTER TABLE public.workspace_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own access select" ON public.workspace_access FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_finance_owner()));

-- True for the owner and for accounts with an active access row.
CREATE OR REPLACE FUNCTION public.has_workspace_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_finance_owner()
    OR EXISTS (SELECT 1 FROM public.workspace_access a WHERE a.user_id = auth.uid() AND a.status = 'active')
  )
$$;
REVOKE ALL ON FUNCTION public.has_workspace_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_workspace_access() TO authenticated, service_role;

-- Server-side enforcement: accounts without paid access cannot save workspace data.
-- RESTRICTIVE policies are ANDed with the existing own-row policies. Reads stay allowed so nothing is hidden or lost.
CREATE POLICY "paid access insert" ON public.user_data AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access update" ON public.user_data AS RESTRICTIVE FOR UPDATE TO authenticated USING ((select public.has_workspace_access())) WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access insert" ON public.evo_conversations AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access insert" ON public.evo_messages AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((select public.has_workspace_access()));
CREATE POLICY "paid access insert" ON public.evo_memories AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((select public.has_workspace_access()));
