-- Stage 2B-2: Atomic, validated review submission RPC for CoursePilot.
-- Safe to run on existing databases: does not modify tables or synthetic data,
-- does not drop or weaken existing SELECT RLS policies, and does not add
-- direct INSERT policies on reviews or review_teaching_methods.

-- 1. Ensure direct client INSERT privileges are revoked.
REVOKE INSERT ON TABLE public.reviews FROM PUBLIC, anon, authenticated;
REVOKE INSERT ON TABLE public.review_teaching_methods FROM PUBLIC, anon, authenticated;

-- 2. Create hardened SECURITY DEFINER RPC function.
-- Assumption: this migration is executed by `postgres` (or another role with
-- INSERT privileges on public.reviews / public.review_teaching_methods and
-- BYPASSRLS in Supabase) so inserts succeed without adding broad INSERT RLS
-- policies. If FORCE ROW LEVEL SECURITY is ever enabled for a non-BYPASSRLS
-- owner, inserts inside this function would require a matching owner policy.
CREATE OR REPLACE FUNCTION public.submit_review(
  p_course_id UUID,
  p_teaching_effectiveness INTEGER,
  p_class_engagement INTEGER,
  p_conceptual_difficulty INTEGER,
  p_mathematical_intensity INTEGER,
  p_exam_structure TEXT,
  p_exam_structure_other TEXT,
  p_exam_difficulty INTEGER,
  p_grading_leniency INTEGER,
  p_would_recommend INTEGER,
  p_additional_comments TEXT,
  p_teaching_method_ids UUID[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  v_exam_structure_other TEXT;
  v_additional_comments TEXT;
  v_method_total INTEGER;
  v_method_distinct INTEGER;
  v_method_found INTEGER;
  v_review_id UUID;
BEGIN
  -- Validate course ID and existence
  IF p_course_id IS NULL THEN
    RAISE EXCEPTION 'course_id is required'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.courses AS c
    WHERE c.id = p_course_id
  ) THEN
    RAISE EXCEPTION 'Selected course does not exist'
      USING ERRCODE = '22023';
  END IF;

  -- Validate all required 1-5 integer ratings
  IF p_teaching_effectiveness IS NULL OR p_teaching_effectiveness < 1 OR p_teaching_effectiveness > 5 THEN
    RAISE EXCEPTION 'teaching_effectiveness must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  IF p_class_engagement IS NULL OR p_class_engagement < 1 OR p_class_engagement > 5 THEN
    RAISE EXCEPTION 'class_engagement must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  IF p_conceptual_difficulty IS NULL OR p_conceptual_difficulty < 1 OR p_conceptual_difficulty > 5 THEN
    RAISE EXCEPTION 'conceptual_difficulty must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  IF p_mathematical_intensity IS NULL OR p_mathematical_intensity < 1 OR p_mathematical_intensity > 5 THEN
    RAISE EXCEPTION 'mathematical_intensity must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  IF p_exam_difficulty IS NULL OR p_exam_difficulty < 1 OR p_exam_difficulty > 5 THEN
    RAISE EXCEPTION 'exam_difficulty must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  IF p_grading_leniency IS NULL OR p_grading_leniency < 1 OR p_grading_leniency > 5 THEN
    RAISE EXCEPTION 'grading_leniency must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  IF p_would_recommend IS NULL OR p_would_recommend < 1 OR p_would_recommend > 5 THEN
    RAISE EXCEPTION 'would_recommend must be an integer between 1 and 5'
      USING ERRCODE = '22023';
  END IF;

  -- Validate exam_structure and conditional exam_structure_other
  IF p_exam_structure IS NULL OR p_exam_structure NOT IN ('2 CTs + Endsem', 'Midsem + Endsem', 'Other') THEN
    RAISE EXCEPTION 'exam_structure must be one of: 2 CTs + Endsem, Midsem + Endsem, Other'
      USING ERRCODE = '22023';
  END IF;

  IF p_exam_structure = 'Other' THEN
    v_exam_structure_other := NULLIF(pg_catalog.btrim(p_exam_structure_other), '');
    IF v_exam_structure_other IS NULL THEN
      RAISE EXCEPTION 'exam_structure_other is required when exam_structure is Other'
        USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.char_length(v_exam_structure_other) > 200 THEN
      RAISE EXCEPTION 'exam_structure_other must be 200 characters or fewer'
        USING ERRCODE = '22023';
    END IF;
  ELSE
    IF p_exam_structure_other IS NOT NULL THEN
      RAISE EXCEPTION 'exam_structure_other must be NULL unless exam_structure is Other'
        USING ERRCODE = '22023';
    END IF;
    v_exam_structure_other := NULL;
  END IF;

  -- Validate optional additional comments
  v_additional_comments := NULLIF(pg_catalog.btrim(p_additional_comments), '');
  IF v_additional_comments IS NOT NULL AND pg_catalog.char_length(v_additional_comments) > 1000 THEN
    RAISE EXCEPTION 'additional_comments must be 1000 characters or fewer'
      USING ERRCODE = '22023';
  END IF;

  -- Validate teaching_method_ids: non-empty 1D array, no NULLs, no duplicates, all exist
  IF p_teaching_method_ids IS NULL
     OR pg_catalog.array_ndims(p_teaching_method_ids) IS DISTINCT FROM 1
     OR COALESCE(pg_catalog.cardinality(p_teaching_method_ids), 0) = 0 THEN
    RAISE EXCEPTION 'At least one teaching method is required'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.unnest(p_teaching_method_ids) AS u(id)
    WHERE u.id IS NULL
  ) THEN
    RAISE EXCEPTION 'teaching_method_ids cannot contain NULL values'
      USING ERRCODE = '22023';
  END IF;

  SELECT
    pg_catalog.count(*),
    pg_catalog.count(DISTINCT u.id)
  INTO v_method_total, v_method_distinct
  FROM pg_catalog.unnest(p_teaching_method_ids) AS u(id);

  IF v_method_total <> v_method_distinct THEN
    RAISE EXCEPTION 'Duplicate teaching method IDs are not allowed'
      USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_method_found
  FROM public.teaching_methods AS tm
  WHERE tm.id = ANY(p_teaching_method_ids);

  IF v_method_found <> v_method_distinct THEN
    RAISE EXCEPTION 'One or more teaching method IDs do not exist'
      USING ERRCODE = '22023';
  END IF;

  -- Atomically insert review and its teaching method mappings
  INSERT INTO public.reviews (
    course_id,
    teaching_effectiveness,
    class_engagement,
    conceptual_difficulty,
    mathematical_intensity,
    exam_structure,
    exam_structure_other,
    exam_difficulty,
    grading_leniency,
    would_recommend,
    additional_comments
  )
  VALUES (
    p_course_id,
    p_teaching_effectiveness,
    p_class_engagement,
    p_conceptual_difficulty,
    p_mathematical_intensity,
    p_exam_structure,
    v_exam_structure_other,
    p_exam_difficulty,
    p_grading_leniency,
    p_would_recommend,
    v_additional_comments
  )
  RETURNING id INTO v_review_id;

  INSERT INTO public.review_teaching_methods (
    review_id,
    teaching_method_id
  )
  SELECT
    v_review_id,
    u.id
  FROM pg_catalog.unnest(p_teaching_method_ids) AS u(id);

  RETURN v_review_id;
END;
$$;

-- 3. Lock down execution privileges to Supabase API roles only.
REVOKE ALL ON FUNCTION public.submit_review(
  UUID,
  INTEGER,
  INTEGER,
  INTEGER,
  INTEGER,
  TEXT,
  TEXT,
  INTEGER,
  INTEGER,
  INTEGER,
  TEXT,
  UUID[]
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_review(
  UUID,
  INTEGER,
  INTEGER,
  INTEGER,
  INTEGER,
  TEXT,
  TEXT,
  INTEGER,
  INTEGER,
  INTEGER,
  TEXT,
  UUID[]
) TO anon, authenticated;
