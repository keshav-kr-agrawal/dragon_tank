-- ============================================================================
-- DRAGON TANK - CLASSES AND SHARED LIMITS
-- Run this in the Supabase SQL Editor before launch. It switches on classes for
-- teachers and organisers, and makes all copies of the server count requests
-- together. Safe to run again, for example after an update.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Classes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classes (
    id UUID PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    organiser TEXT NOT NULL DEFAULT '',
    key_hash TEXT NOT NULL,                    -- the teacher's secret key is never stored, only its hash
    team_limit INTEGER NOT NULL DEFAULT 40,    -- raise this for a college that pays for more teams (up to 1000)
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
-- The few facts the class list shows, so that opening a big class stays fast
ALTER TABLE public.submissions ADD COLUMN IF NOT EXISTS summary JSONB NOT NULL DEFAULT '{}'::jsonb;

-- One step in the database, so teams that press submit together cannot overfill a class
CREATE OR REPLACE FUNCTION public.submit_verdict(
    p_id UUID, p_class_id UUID, p_pitch_id TEXT, p_team TEXT, p_score INTEGER, p_summary JSONB, p_report JSONB
) RETURNS TEXT LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    room INTEGER;
    mine public.submissions;
BEGIN
    SELECT team_limit INTO room FROM public.classes WHERE id = p_class_id FOR UPDATE;
    IF NOT FOUND THEN RETURN 'gone'; END IF;

    SELECT * INTO mine FROM public.submissions WHERE class_id = p_class_id AND pitch_id = p_pitch_id;
    IF FOUND THEN
        IF (p_report->>'at')::BIGINT < (mine.report->>'at')::BIGINT THEN RETURN 'older'; END IF;
        UPDATE public.submissions SET
            team = p_team, score = p_score, summary = p_summary, report = p_report, updated_at = now(),
            attempts = attempts + CASE WHEN p_report->>'at' = mine.report->>'at' THEN 0 ELSE 1 END
        WHERE id = mine.id;
    ELSIF (SELECT count(*) FROM public.submissions WHERE class_id = p_class_id) >= room THEN
        RETURN 'full';
    ELSE
        INSERT INTO public.submissions (id, class_id, pitch_id, team, first_score, score, summary, report)
        VALUES (p_id, p_class_id, p_pitch_id, p_team, p_score, p_score, p_summary, p_report);
    END IF;
    RETURN 'ok';
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Shared limits. Networks are stored as a code, never as an internet address.
-- ----------------------------------------------------------------------------
CREATE UNLOGGED TABLE IF NOT EXISTS public.request_counts (
    key TEXT NOT NULL,
    ends_at BIGINT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (key, ends_at)
);
CREATE INDEX IF NOT EXISTS request_counts_ends_at ON public.request_counts (ends_at);

-- Counts one request. Returns the position of the limit that refuses it, or null if it may go on.
CREATE OR REPLACE FUNCTION public.hit_limits(p_keys TEXT[], p_limits INTEGER[], p_seconds INTEGER[])
RETURNS INTEGER LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    seconds_now BIGINT := extract(epoch FROM clock_timestamp())::BIGINT;
    total INTEGER;
BEGIN
    IF random() < 0.01 THEN
        DELETE FROM public.request_counts WHERE (key, ends_at) IN (
            SELECT key, ends_at FROM public.request_counts WHERE ends_at < seconds_now
            LIMIT 1000 FOR UPDATE SKIP LOCKED
        );
    END IF;
    FOR i IN 1 .. cardinality(p_keys) LOOP
        INSERT INTO public.request_counts AS c (key, ends_at)
        VALUES (p_keys[i], (seconds_now / p_seconds[i] + 1) * p_seconds[i])
        ON CONFLICT (key, ends_at) DO UPDATE SET hits = c.hits + 1
        RETURNING hits INTO total;
        IF total > p_limits[i] THEN RETURN i - 1; END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Locks. Row Level Security with no policies: nobody can read or write these
--    tables from a browser. Only the backend can, with SUPABASE_SECRET_KEY.
-- ----------------------------------------------------------------------------
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.classes, public.submissions, public.request_counts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_verdict, public.hit_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.classes, public.submissions, public.request_counts TO service_role;
GRANT EXECUTE ON FUNCTION public.submit_verdict, public.hit_limits TO service_role;

NOTIFY pgrst, 'reload schema';

-- To give a college more room:
-- UPDATE public.classes SET team_limit = 200 WHERE code = 'ABC234';

-- To delete old student work (choose your own time, and say it on the privacy page):
-- DELETE FROM public.sessions WHERE updated_at < now() - INTERVAL '180 days';
-- DELETE FROM public.classes c WHERE created_at < now() - INTERVAL '1 year'
--   AND NOT EXISTS (SELECT 1 FROM public.submissions s WHERE s.class_id = c.id AND s.updated_at > now() - INTERVAL '1 year');
