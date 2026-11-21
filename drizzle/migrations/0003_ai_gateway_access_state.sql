CREATE TABLE public.ai_gateway_access_state (
  feature_key text PRIMARY KEY,
  blocked boolean NOT NULL DEFAULT false,
  status_code integer,
  safe_reason text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_gateway_access_state_feature_key_check CHECK (feature_key IN ('certificate_document_review', 'certificate_explanation')),
  CONSTRAINT ai_gateway_access_state_status_code_check CHECK (status_code IS NULL OR status_code = 403)
);
GRANT ALL ON public.ai_gateway_access_state TO service_role;
ALTER TABLE public.ai_gateway_access_state ENABLE ROW LEVEL SECURITY;