CREATE TABLE public.evo_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL DEFAULT 'New conversation',
  category text,
  pinned boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.evo_conversations TO authenticated;
GRANT ALL ON public.evo_conversations TO service_role;
ALTER TABLE public.evo_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own conv select" ON public.evo_conversations FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own conv insert" ON public.evo_conversations FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own conv update" ON public.evo_conversations FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own conv delete" ON public.evo_conversations FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX evo_conversations_user_idx ON public.evo_conversations (user_id, updated_at desc);

CREATE TABLE public.evo_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.evo_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.evo_messages TO authenticated;
GRANT ALL ON public.evo_messages TO service_role;
ALTER TABLE public.evo_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own msg select" ON public.evo_messages FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own msg insert" ON public.evo_messages FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND conversation_id IN (select id from public.evo_conversations where user_id = (select auth.uid())));
CREATE POLICY "own msg update" ON public.evo_messages FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own msg delete" ON public.evo_messages FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX evo_messages_conv_idx ON public.evo_messages (conversation_id, created_at);
CREATE INDEX evo_messages_user_idx ON public.evo_messages (user_id);

CREATE TABLE public.evo_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL DEFAULT 'preference',
  content text NOT NULL CHECK (char_length(content) <= 500),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.evo_memories TO authenticated;
GRANT ALL ON public.evo_memories TO service_role;
ALTER TABLE public.evo_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own mem select" ON public.evo_memories FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own mem insert" ON public.evo_memories FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own mem update" ON public.evo_memories FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own mem delete" ON public.evo_memories FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX evo_memories_user_idx ON public.evo_memories (user_id);

CREATE TABLE public.evo_preferences (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  preferred_name text,
  response_length text NOT NULL DEFAULT 'balanced',
  style text NOT NULL DEFAULT 'calm',
  memory_enabled boolean NOT NULL DEFAULT true,
  context_modules text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.evo_preferences TO authenticated;
GRANT ALL ON public.evo_preferences TO service_role;
ALTER TABLE public.evo_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own pref select" ON public.evo_preferences FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own pref insert" ON public.evo_preferences FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own pref update" ON public.evo_preferences FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own pref delete" ON public.evo_preferences FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.evo_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  model text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  latency_ms integer NOT NULL DEFAULT 0,
  status text NOT NULL,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.evo_usage TO authenticated;
GRANT ALL ON public.evo_usage TO service_role;
ALTER TABLE public.evo_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner usage select" ON public.evo_usage FOR SELECT TO authenticated USING ((select public.is_finance_owner()));
CREATE INDEX evo_usage_user_idx ON public.evo_usage (user_id, created_at desc);
CREATE INDEX evo_usage_created_idx ON public.evo_usage (created_at desc);

CREATE TABLE public.evo_admin_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ai_enabled boolean NOT NULL DEFAULT false,
  model text NOT NULL DEFAULT 'openai/gpt-6-astra',
  max_output_tokens integer NOT NULL DEFAULT 1200,
  per_user_daily_requests integer NOT NULL DEFAULT 60,
  daily_token_limit bigint NOT NULL DEFAULT 2000000,
  monthly_token_limit bigint NOT NULL DEFAULT 40000000,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.evo_admin_settings TO authenticated;
GRANT ALL ON public.evo_admin_settings TO service_role;
ALTER TABLE public.evo_admin_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner settings select" ON public.evo_admin_settings FOR SELECT TO authenticated USING ((select public.is_finance_owner()));
CREATE POLICY "owner settings update" ON public.evo_admin_settings FOR UPDATE TO authenticated USING ((select public.is_finance_owner())) WITH CHECK ((select public.is_finance_owner()));
INSERT INTO public.evo_admin_settings (id) VALUES (1);