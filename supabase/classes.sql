-- ============================================================================
-- DRAGON TANK - CLASSES
-- Run this once in the Supabase SQL Editor to switch on classes for teachers,
-- incubators and hackathon organisers. Safe to run again.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.classes (
    id UUID PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    organiser TEXT NOT NULL DEFAULT '',
    key_hash TEXT NOT NULL,                    -- the teacher's secret key is never stored, only its hash
    team_limit INTEGER NOT NULL DEFAULT 40,    -- raise this for a college that pays for more teams
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY,
    class_id UUID NOT NULL REFERENCES public.classes (id) ON DELETE CASCADE,
    pitch_id TEXT NOT NULL,
    team TEXT NOT NULL,
    first_score INTEGER NOT NULL,
    score INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 1,
    report JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (class_id, pitch_id)
);

-- Row Level Security with no policies: nobody can read or write these tables from a browser.
-- Only the backend can, with the secret key (SUPABASE_SECRET_KEY).
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- To give a college more room:
-- UPDATE public.classes SET team_limit = 200 WHERE code = 'ABC234';
