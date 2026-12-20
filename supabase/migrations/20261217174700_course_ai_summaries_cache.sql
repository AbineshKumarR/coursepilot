-- Stage 3A-4: Persistent AI course summary caching with trigger-based invalidation,
-- monotonic revision-checked generation leases, and secret-authenticated RPCs.
--
-- IMPORTANT MANUAL SETUP AFTER APPLYING THIS MIGRATION:
-- 1. Generate a high-entropy, whitespace-free random secret (at least 32 bytes /
--    64 hex chars, e.g. `openssl rand -hex 32`). Do not include leading or
--    trailing spaces or newlines.
-- 2. Set it in Supabase Edge Function secrets:
--      supabase secrets set SUMMARY_CACHE_SECRET="<your-secret>"
-- 3. Store its normalized SHA-256 hash in private.internal_secrets via SQL Editor:
--      INSERT INTO private.internal_secrets (secret_name, secret_sha256)
--      VALUES (
--        'summary_cache_secret',
--        pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.btrim('<your-secret>'), 'UTF8'))
--      )
--      ON CONFLICT (secret_name) DO UPDATE
--      SET secret_sha256 = EXCLUDED.secret_sha256,
--          updated_at = pg_catalog.now();
-- Using pg_catalog.btrim(...) matches the Edge Function's .trim() normalization
-- so both sides hash the exact same UTF-8 byte sequence.
-- Until this secret row is populated, cache RPCs fail closed with 42501.

-- 1. Private schema & internal secret storage (never exposed via PostgREST).
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.internal_secrets (
  secret_name TEXT PRIMARY KEY,
  secret_sha256 BYTEA NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE private.internal_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.internal_secrets FROM PUBLIC, anon, authenticated;

-- Fixed-length, non-short-circuiting SHA-256 digest comparison for Edge Function
-- cache RPCs (note: PL/pgSQL execution is not guaranteed hardware-level constant-time).
CREATE OR REPLACE FUNCTION private.assert_summary_cache_secret(
  p_cache_secret TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  v_expected BYTEA;
  v_actual BYTEA;
  v_len INTEGER;
  v_diff INTEGER := 0;
  v_i INTEGER;
BEGIN
  IF p_cache_secret IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_cache_secret)) = 0 THEN
    RAISE EXCEPTION 'Unauthorized cache operation'
      USING ERRCODE = '42501';
  END IF;

  SELECT s.secret_sha256
  INTO v_expected
  FROM private.internal_secrets AS s
  WHERE s.secret_name = 'summary_cache_secret';

  IF v_expected IS NULL THEN
    RAISE EXCEPTION 'Unauthorized cache operation'
      USING ERRCODE = '42501';
  END IF;

  v_actual := pg_catalog.sha256(pg_catalog.convert_to(p_cache_secret, 'UTF8'));
  v_len := pg_catalog.octet_length(v_expected);

  IF pg_catalog.octet_length(v_actual) <> v_len OR v_len = 0 THEN
    RAISE EXCEPTION 'Unauthorized cache operation'
      USING ERRCODE = '42501';
  END IF;

  FOR v_i IN 0..(v_len - 1) LOOP
    v_diff := v_diff | (pg_catalog.get_byte(v_expected, v_i) # pg_catalog.get_byte(v_actual, v_i));
  END LOOP;

  IF v_diff <> 0 THEN
    RAISE EXCEPTION 'Unauthorized cache operation'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.assert_summary_cache_secret(TEXT) FROM PUBLIC, anon, authenticated;

-- 2. Persistent cache table & supporting indexes.
CREATE TABLE IF NOT EXISTS public.course_ai_summaries (
  course_id UUID PRIMARY KEY REFERENCES public.courses(id) ON DELETE CASCADE,
  summary_text TEXT,
  cache_revision BIGINT NOT NULL DEFAULT 1,
  is_valid BOOLEAN NOT NULL DEFAULT FALSE,
  model_name TEXT NOT NULL DEFAULT 'gemini-3-flash-preview',
  prompt_version INTEGER NOT NULL DEFAULT 1,
  review_count INTEGER NOT NULL DEFAULT 0,
  sample_count INTEGER NOT NULL DEFAULT 0,
  dataset_hash TEXT,
  source_latest_created_at TIMESTAMPTZ,
  generated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  invalidated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  generation_lock_token UUID,
  lock_expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT course_ai_summaries_valid_requires_text CHECK (
    NOT is_valid OR (
      summary_text IS NOT NULL
      AND pg_catalog.char_length(pg_catalog.btrim(summary_text)) > 0
      AND generated_at IS NOT NULL
      AND expires_at IS NOT NULL
    )
  )
);

ALTER TABLE public.course_ai_summaries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.course_ai_summaries FROM PUBLIC, anon, authenticated;

-- Optimize deterministic top-50 review fetch and count per course.
CREATE INDEX IF NOT EXISTS idx_reviews_course_created_id_desc
  ON public.reviews (course_id, created_at DESC, id DESC);

-- 3. Cache invalidation helpers & triggers.
CREATE OR REPLACE FUNCTION private.invalidate_course_summary_cache(
  p_course_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  IF p_course_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.course_ai_summaries AS cas
  SET
    summary_text = NULL,
    cache_revision = cas.cache_revision + 1,
    is_valid = FALSE,
    invalidated_at = pg_catalog.now(),
    generation_lock_token = NULL,
    lock_expires_at = NULL,
    updated_at = pg_catalog.now()
  WHERE cas.course_id = p_course_id;

  -- Lock parent course row in FOR KEY SHARE mode so concurrent course deletion
  -- cannot race between existence check and cache-row creation. During
  -- ON DELETE CASCADE from courses, the parent row is already absent here.
  IF NOT FOUND THEN
    PERFORM 1
    FROM public.courses AS c
    WHERE c.id = p_course_id
    FOR KEY SHARE;

    IF FOUND THEN
      BEGIN
        INSERT INTO public.course_ai_summaries (
          course_id,
          summary_text,
          cache_revision,
          is_valid,
          invalidated_at,
          generation_lock_token,
          lock_expires_at,
          updated_at
        )
        VALUES (
          p_course_id,
          NULL,
          2,
          FALSE,
          pg_catalog.now(),
          NULL,
          NULL,
          pg_catalog.now()
        )
        ON CONFLICT (course_id) DO UPDATE
        SET
          summary_text = NULL,
          cache_revision = public.course_ai_summaries.cache_revision + 1,
          is_valid = FALSE,
          invalidated_at = pg_catalog.now(),
          generation_lock_token = NULL,
          lock_expires_at = NULL,
          updated_at = pg_catalog.now();
      EXCEPTION
        WHEN foreign_key_violation THEN
          -- Parent course was concurrently deleted; skip creating an orphan cache row.
          RETURN;
      END;
    END IF;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.invalidate_course_summary_cache(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.trg_invalidate_summary_on_review_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.invalidate_course_summary_cache(NEW.course_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM private.invalidate_course_summary_cache(OLD.course_id);
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM private.invalidate_course_summary_cache(NEW.course_id);
    IF OLD.course_id IS DISTINCT FROM NEW.course_id THEN
      PERFORM private.invalidate_course_summary_cache(OLD.course_id);
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.trg_invalidate_summary_on_method_map_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  v_new_course_id UUID;
  v_old_course_id UUID;
BEGIN
  -- During cascading review deletion, the parent reviews row may already be
  -- deleted; reviews' own DELETE trigger handles invalidation in that case.
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT r.course_id
    INTO v_new_course_id
    FROM public.reviews AS r
    WHERE r.id = NEW.review_id;

    IF v_new_course_id IS NOT NULL THEN
      PERFORM private.invalidate_course_summary_cache(v_new_course_id);
    END IF;
  END IF;

  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    IF TG_OP = 'DELETE' OR OLD.review_id IS DISTINCT FROM NEW.review_id THEN
      SELECT r.course_id
      INTO v_old_course_id
      FROM public.reviews AS r
      WHERE r.id = OLD.review_id;

      IF v_old_course_id IS NOT NULL AND v_old_course_id IS DISTINCT FROM v_new_course_id THEN
        PERFORM private.invalidate_course_summary_cache(v_old_course_id);
      END IF;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.trg_invalidate_all_summaries_on_truncate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  UPDATE public.course_ai_summaries
  SET
    summary_text = NULL,
    cache_revision = cache_revision + 1,
    is_valid = FALSE,
    invalidated_at = pg_catalog.now(),
    generation_lock_token = NULL,
    lock_expires_at = NULL,
    updated_at = pg_catalog.now();

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.trg_invalidate_summary_on_course_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  IF OLD.course_code IS DISTINCT FROM NEW.course_code
     OR OLD.course_name IS DISTINCT FROM NEW.course_name THEN
    PERFORM private.invalidate_course_summary_cache(NEW.id);
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.trg_invalidate_summary_on_review_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.trg_invalidate_summary_on_method_map_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.trg_invalidate_all_summaries_on_truncate() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.trg_invalidate_summary_on_course_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_reviews_invalidate_summary_cache ON public.reviews;
CREATE TRIGGER trg_reviews_invalidate_summary_cache
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION private.trg_invalidate_summary_on_review_change();

DROP TRIGGER IF EXISTS trg_reviews_truncate_invalidate_summary_cache ON public.reviews;
CREATE TRIGGER trg_reviews_truncate_invalidate_summary_cache
  AFTER TRUNCATE ON public.reviews
  FOR EACH STATEMENT
  EXECUTE FUNCTION private.trg_invalidate_all_summaries_on_truncate();

DROP TRIGGER IF EXISTS trg_review_methods_invalidate_summary_cache ON public.review_teaching_methods;
CREATE TRIGGER trg_review_methods_invalidate_summary_cache
  AFTER INSERT OR UPDATE OR DELETE ON public.review_teaching_methods
  FOR EACH ROW
  EXECUTE FUNCTION private.trg_invalidate_summary_on_method_map_change();

DROP TRIGGER IF EXISTS trg_review_methods_truncate_invalidate_summary_cache ON public.review_teaching_methods;
CREATE TRIGGER trg_review_methods_truncate_invalidate_summary_cache
  AFTER TRUNCATE ON public.review_teaching_methods
  FOR EACH STATEMENT
  EXECUTE FUNCTION private.trg_invalidate_all_summaries_on_truncate();

DROP TRIGGER IF EXISTS trg_courses_invalidate_summary_cache ON public.courses;
CREATE TRIGGER trg_courses_invalidate_summary_cache
  AFTER UPDATE OF course_code, course_name ON public.courses
  FOR EACH ROW
  EXECUTE FUNCTION private.trg_invalidate_summary_on_course_change();

-- 4. Restricted SECURITY DEFINER RPCs invoked by the course-summary Edge Function.
CREATE OR REPLACE FUNCTION public.get_course_summary_cache(
  p_course_id UUID,
  p_cache_secret TEXT,
  p_model_name TEXT,
  p_prompt_version INTEGER
)
RETURNS TABLE (
  course_exists BOOLEAN,
  cache_hit BOOLEAN,
  summary_text TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  v_course_exists BOOLEAN := FALSE;
  v_summary TEXT;
BEGIN
  PERFORM private.assert_summary_cache_secret(p_cache_secret);

  IF p_course_id IS NULL THEN
    RETURN QUERY SELECT FALSE, FALSE, NULL::TEXT;
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.courses AS c
    WHERE c.id = p_course_id
  )
  INTO v_course_exists;

  IF NOT v_course_exists THEN
    RETURN QUERY SELECT FALSE, FALSE, NULL::TEXT;
    RETURN;
  END IF;

  SELECT cas.summary_text
  INTO v_summary
  FROM public.course_ai_summaries AS cas
  WHERE cas.course_id = p_course_id
    AND cas.is_valid = TRUE
    AND cas.summary_text IS NOT NULL
    AND pg_catalog.char_length(pg_catalog.btrim(cas.summary_text)) > 0
    AND cas.expires_at IS NOT NULL
    AND cas.expires_at > pg_catalog.now()
    AND cas.model_name = p_model_name
    AND cas.prompt_version = p_prompt_version;

  IF FOUND THEN
    RETURN QUERY SELECT TRUE, TRUE, v_summary;
  ELSE
    RETURN QUERY SELECT TRUE, FALSE, NULL::TEXT;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.acquire_summary_generation_lease(
  p_course_id UUID,
  p_cache_secret TEXT,
  p_model_name TEXT,
  p_prompt_version INTEGER,
  p_lease_seconds INTEGER DEFAULT 25
)
RETURNS TABLE (
  lease_status TEXT,
  summary_text TEXT,
  lock_token UUID,
  cache_revision BIGINT,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  v_row public.course_ai_summaries%ROWTYPE;
  v_lock_token UUID;
  v_lease_secs INTEGER;
  v_lease_expires TIMESTAMPTZ;
  v_retry_secs INTEGER;
BEGIN
  PERFORM private.assert_summary_cache_secret(p_cache_secret);

  IF p_course_id IS NULL THEN
    RETURN QUERY SELECT 'course_not_found'::TEXT, NULL::TEXT, NULL::UUID, 0::BIGINT, 0;
    RETURN;
  END IF;

  -- Lock parent course row in FOR KEY SHARE mode so concurrent course deletion
  -- cannot race between existence check and cache row creation.
  PERFORM 1
  FROM public.courses AS c
  WHERE c.id = p_course_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'course_not_found'::TEXT, NULL::TEXT, NULL::UUID, 0::BIGINT, 0;
    RETURN;
  END IF;

  BEGIN
    INSERT INTO public.course_ai_summaries (course_id)
    VALUES (p_course_id)
    ON CONFLICT (course_id) DO NOTHING;
  EXCEPTION
    WHEN foreign_key_violation THEN
      RETURN QUERY SELECT 'course_not_found'::TEXT, NULL::TEXT, NULL::UUID, 0::BIGINT, 0;
      RETURN;
  END;

  SELECT cas.*
  INTO v_row
  FROM public.course_ai_summaries AS cas
  WHERE cas.course_id = p_course_id
  FOR UPDATE;

  IF v_row.is_valid = TRUE
     AND v_row.summary_text IS NOT NULL
     AND pg_catalog.char_length(pg_catalog.btrim(v_row.summary_text)) > 0
     AND v_row.expires_at IS NOT NULL
     AND v_row.expires_at > pg_catalog.now()
     AND v_row.model_name = p_model_name
     AND v_row.prompt_version = p_prompt_version THEN
    RETURN QUERY SELECT 'cache_hit'::TEXT, v_row.summary_text, NULL::UUID, v_row.cache_revision, 0;
    RETURN;
  END IF;

  IF v_row.generation_lock_token IS NOT NULL
     AND v_row.lock_expires_at IS NOT NULL
     AND v_row.lock_expires_at > pg_catalog.now() THEN
    v_retry_secs := GREATEST(
      1,
      pg_catalog.ceil(EXTRACT(EPOCH FROM (v_row.lock_expires_at - pg_catalog.now())))::INTEGER
    );
    RETURN QUERY SELECT 'lease_busy'::TEXT, NULL::TEXT, NULL::UUID, v_row.cache_revision, v_retry_secs;
    RETURN;
  END IF;

  v_lease_secs := GREATEST(5, LEAST(COALESCE(p_lease_seconds, 25), 60));
  v_lock_token := pg_catalog.gen_random_uuid();
  v_lease_expires := pg_catalog.now() + pg_catalog.make_interval(secs => v_lease_secs);

  UPDATE public.course_ai_summaries AS cas
  SET
    generation_lock_token = v_lock_token,
    lock_expires_at = v_lease_expires,
    updated_at = pg_catalog.now()
  WHERE cas.course_id = p_course_id;

  RETURN QUERY SELECT 'acquired'::TEXT, NULL::TEXT, v_lock_token, v_row.cache_revision, 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_summary_cache(
  p_course_id UUID,
  p_cache_secret TEXT,
  p_lock_token UUID,
  p_expected_revision BIGINT,
  p_summary_text TEXT,
  p_model_name TEXT,
  p_prompt_version INTEGER,
  p_review_count INTEGER,
  p_sample_count INTEGER,
  p_dataset_hash TEXT,
  p_source_latest_created_at TIMESTAMPTZ,
  p_ttl_days INTEGER DEFAULT 30
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  v_trimmed_summary TEXT;
  v_trimmed_model TEXT;
  v_trimmed_hash TEXT;
  v_ttl_days INTEGER;
BEGIN
  PERFORM private.assert_summary_cache_secret(p_cache_secret);

  v_trimmed_summary := NULLIF(pg_catalog.btrim(p_summary_text), '');
  v_trimmed_model := NULLIF(pg_catalog.btrim(p_model_name), '');
  v_trimmed_hash := NULLIF(pg_catalog.btrim(p_dataset_hash), '');

  IF v_trimmed_summary IS NULL
     OR v_trimmed_model IS NULL
     OR p_course_id IS NULL
     OR p_lock_token IS NULL
     OR p_expected_revision IS NULL
     OR p_expected_revision < 1
     OR p_prompt_version IS NULL
     OR p_prompt_version < 1 THEN
    RETURN FALSE;
  END IF;

  v_ttl_days := GREATEST(1, LEAST(COALESCE(p_ttl_days, 30), 90));

  UPDATE public.course_ai_summaries AS cas
  SET
    summary_text = v_trimmed_summary,
    is_valid = TRUE,
    model_name = v_trimmed_model,
    prompt_version = p_prompt_version,
    review_count = GREATEST(0, COALESCE(p_review_count, 0)),
    sample_count = GREATEST(0, COALESCE(p_sample_count, 0)),
    dataset_hash = v_trimmed_hash,
    source_latest_created_at = p_source_latest_created_at,
    generated_at = pg_catalog.now(),
    expires_at = pg_catalog.now() + pg_catalog.make_interval(days => v_ttl_days),
    generation_lock_token = NULL,
    lock_expires_at = NULL,
    updated_at = pg_catalog.now()
  WHERE cas.course_id = p_course_id
    AND cas.generation_lock_token = p_lock_token
    AND cas.cache_revision = p_expected_revision
    AND cas.lock_expires_at IS NOT NULL
    AND cas.lock_expires_at >= pg_catalog.now();

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_summary_cache_lock(
  p_course_id UUID,
  p_cache_secret TEXT,
  p_lock_token UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  PERFORM private.assert_summary_cache_secret(p_cache_secret);

  IF p_course_id IS NULL OR p_lock_token IS NULL THEN
    RETURN FALSE;
  END IF;

  UPDATE public.course_ai_summaries AS cas
  SET
    generation_lock_token = NULL,
    lock_expires_at = NULL,
    updated_at = pg_catalog.now()
  WHERE cas.course_id = p_course_id
    AND cas.generation_lock_token = p_lock_token;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.get_course_summary_cache(UUID, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.acquire_summary_generation_lease(UUID, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_summary_cache(UUID, TEXT, UUID, BIGINT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, TEXT, TIMESTAMPTZ, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_summary_cache_lock(UUID, TEXT, UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_course_summary_cache(UUID, TEXT, TEXT, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_summary_generation_lease(UUID, TEXT, TEXT, INTEGER, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_summary_cache(UUID, TEXT, UUID, BIGINT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, TEXT, TIMESTAMPTZ, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_summary_cache_lock(UUID, TEXT, UUID) TO anon, authenticated;
