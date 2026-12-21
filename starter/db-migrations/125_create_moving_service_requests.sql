CREATE TABLE IF NOT EXISTS public.moving_service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  pickup_address TEXT NOT NULL,
  destination_address TEXT NOT NULL,
  additional_pickup TEXT,
  moving_date DATE NOT NULL,
  property_type TEXT NOT NULL,
  bedrooms TEXT NOT NULL,
  floor_level TEXT NOT NULL,
  access TEXT NOT NULL,
  inventory TEXT NOT NULL,
  packing_assistance TEXT NOT NULL,
  service_required TEXT NOT NULL,
  photo_names TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'new_request'
    CHECK (status IN (
      'new_request', 'quotation_pending', 'quotation_sent', 'deposit_received',
      'scheduled', 'in_progress', 'completed', 'paid', 'cancelled'
    )),
  quotation_amount NUMERIC(12, 2) CHECK (quotation_amount IS NULL OR quotation_amount >= 0),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS moving_service_requests_status_idx
  ON public.moving_service_requests (status);
CREATE INDEX IF NOT EXISTS moving_service_requests_created_at_idx
  ON public.moving_service_requests (created_at DESC);

ALTER TABLE public.moving_service_requests ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.moving_service_requests TO service_role;