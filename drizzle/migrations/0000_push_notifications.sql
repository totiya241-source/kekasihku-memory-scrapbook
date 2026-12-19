CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  kuliah jsonb NOT NULL DEFAULT '{}'::jsonb,
  night_mode_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.push_deliveries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subscription_id uuid NOT NULL REFERENCES public.push_subscriptions(id) ON DELETE CASCADE,
  day date NOT NULL,
  item_id text NOT NULL,
  status integer,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subscription_id, day, item_id)
);
CREATE INDEX push_deliveries_day_idx ON public.push_deliveries (day);
GRANT ALL ON public.push_deliveries TO service_role;
ALTER TABLE public.push_deliveries ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.push_subscriptions IS 'Server-only: no RLS policies on purpose, reached only with the service role.';
COMMENT ON TABLE public.push_deliveries IS 'Server-only: no RLS policies on purpose, reached only with the service role.';