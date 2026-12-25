-- ============================================================================
-- DRAGON TANK - VOICE CALLS
-- Run this in the Supabase SQL Editor if you switch on voice. The website and the
-- voice worker both read the pitch here during a call. Safe to run again.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.voice_rooms (
    pitch_id TEXT PRIMARY KEY,
    version INTEGER NOT NULL,                  -- goes up with every save, so two saves cannot overwrite each other
    data JSONB NOT NULL,                       -- the conversation and the numbers. Never any sound.
    expires_at TIMESTAMPTZ NOT NULL            -- one day after the last change. The backend removes old rows.
);
CREATE INDEX IF NOT EXISTS voice_rooms_expires_at ON public.voice_rooms (expires_at);

-- Row Level Security with no policies: only the backend can read this, with SUPABASE_SECRET_KEY
ALTER TABLE public.voice_rooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voice_rooms FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.voice_rooms TO service_role;

NOTIFY pgrst, 'reload schema';
