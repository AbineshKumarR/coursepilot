-- Stage 3B-2: Real NIT Trichy elective catalogue schema evolution.
--
-- Scope & Preservation Guarantees:
-- - Records pre-existing constraints and indexes on public.courses BEFORE making
--   any schema changes, plus the exact columns, constraints, and indexes created
--   or dropped by this migration in private.catalogue_schema_migration_audit
--   (verifying any pre-existing audit table's structure before using it).
-- - Extends public.courses with catalogue metadata columns needed for Electives.xlsx
--   (elective_type, semester, programme, programme_inferred, delivery_mode),
--   validating data type, nullability, and default value of any pre-existing
--   columns and aborting on incompatible definitions without claiming ownership.
-- - Verifies existing CHECK constraint definitions AND convalidated = TRUE if
--   names already exist, aborting on conflicting or NOT VALID constraints.
-- - Ensures composite uniqueness over {department_id, course_code} using only valid
--   and ready indexes (indisvalid = TRUE AND indisready = TRUE), without creating
--   duplicates or taking ownership of pre-existing unique constraints/indexes
--   (including reversed column order).
-- - Detects any invalid/not-ready global UNIQUE(course_code) indexes and aborts
--   for manual inspection; drops global UNIQUE(course_code) constraints/indexes
--   ONLY if valid, ready, and actually existing, AFTER composite uniqueness is active.
-- - Verifies supporting index names do not collide with incompatible existing
--   indexes/relations in public schema before creating them.
-- - Does NOT modify existing department names, course rows, credits, reviews,
--   public.submit_review, or public.course_ai_summaries / invalidation triggers.
-- - Re-running this migration is idempotent and produces zero duplicate constraints
--   or indexes.
--
-- IMPORTANT ROLLBACK NOTE ON GLOBAL UNIQUE (course_code):
--   Restoring a global UNIQUE (course_code) constraint/index becomes IMPOSSIBLE once
--   Stage 3B-3 imports Electives.xlsx because 10 real course codes appear under
--   two departments each (e.g. EC451, EE453, CS454, EC464, EE456, EC354, EC453,
--   EC454, IC451, ME453). Rollback only removes objects recorded in
--   private.catalogue_schema_migration_audit as created by this migration, never
--   drops any pre-existing composite unique constraint/index, and only restores a
--   previously dropped global UNIQUE (course_code) if no duplicate codes exist.
--
-- Safe Rollback Script (uses recorded audit metadata; run inside a transaction):
--   BEGIN;
--   DO $$
--   DECLARE
--     v_audit private.catalogue_schema_migration_audit%ROWTYPE;
--     v_name TEXT;
--     v_item JSONB;
--     v_dup_codes INTEGER;
--   BEGIN
--     SELECT * INTO v_audit
--     FROM private.catalogue_schema_migration_audit
--     WHERE migration_name = '20261218142500_real_elective_catalogue_schema';
--
--     IF NOT FOUND THEN
--       RAISE EXCEPTION 'No migration audit record found; aborting rollback to avoid guessing objects.';
--     END IF;
--
--     FOREACH v_name IN ARRAY COALESCE(v_audit.created_indexes, ARRAY[]::TEXT[]) LOOP
--       EXECUTE pg_catalog.format('DROP INDEX IF EXISTS public.%I', v_name);
--     END LOOP;
--
--     FOREACH v_name IN ARRAY COALESCE(v_audit.created_constraints, ARRAY[]::TEXT[]) LOOP
--       EXECUTE pg_catalog.format('ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS %I', v_name);
--     END LOOP;
--
--     FOREACH v_name IN ARRAY COALESCE(v_audit.created_columns, ARRAY[]::TEXT[]) LOOP
--       EXECUTE pg_catalog.format('ALTER TABLE public.courses DROP COLUMN IF EXISTS %I', v_name);
--     END LOOP;
--
--     IF pg_catalog.jsonb_array_length(v_audit.dropped_global_constraints) > 0
--        OR pg_catalog.jsonb_array_length(v_audit.dropped_global_indexes) > 0 THEN
--       SELECT pg_catalog.count(*) INTO v_dup_codes
--       FROM (
--         SELECT c.course_code FROM public.courses AS c
--         GROUP BY c.course_code HAVING pg_catalog.count(*) > 1
--       ) AS d;
--
--       IF v_dup_codes > 0 THEN
--         RAISE EXCEPTION 'Cannot restore global UNIQUE(course_code): % duplicate course_code(s) exist from real catalogue import.', v_dup_codes;
--       END IF;
--
--       FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(v_audit.dropped_global_constraints) LOOP
--         EXECUTE pg_catalog.format(
--           'ALTER TABLE public.courses ADD CONSTRAINT %I %s',
--           v_item->>'conname',
--           v_item->>'definition'
--         );
--       END LOOP;
--
--       FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(v_audit.dropped_global_indexes) LOOP
--         EXECUTE v_item->>'indexdef';
--       END LOOP;
--     END IF;
--
--     DELETE FROM private.catalogue_schema_migration_audit
--     WHERE migration_name = '20261218142500_real_elective_catalogue_schema';
--   END $$;
--   COMMIT;

BEGIN;

-- 0. Ensure private audit storage exists (inaccessible to PUBLIC, anon, authenticated).
--    If private.catalogue_schema_migration_audit already exists, validate every
--    expected column, type, nullability, default, and primary key BEFORE using it.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_tbl_oid OID;
  v_relkind "char";
  v_col_mismatches TEXT;
  v_has_pk BOOLEAN := FALSE;
BEGIN
  SELECT cls.oid, cls.relkind
  INTO v_tbl_oid, v_relkind
  FROM pg_catalog.pg_class AS cls
  JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = cls.relnamespace
  WHERE nsp.nspname = 'private'
    AND cls.relname = 'catalogue_schema_migration_audit';

  IF FOUND THEN
    IF v_relkind <> 'r' THEN
      RAISE EXCEPTION 'Existing object private.catalogue_schema_migration_audit is not an ordinary table (relkind=%).', v_relkind;
    END IF;

    DROP TABLE IF EXISTS pg_temp._stage3b2_audit_ref;

    CREATE TEMP TABLE _stage3b2_audit_ref (
      migration_name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
      pre_existing_constraints JSONB NOT NULL DEFAULT '[]'::JSONB,
      pre_existing_indexes JSONB NOT NULL DEFAULT '[]'::JSONB,
      pre_existing_composite_unique JSONB NOT NULL DEFAULT '[]'::JSONB,
      dropped_global_constraints JSONB NOT NULL DEFAULT '[]'::JSONB,
      dropped_global_indexes JSONB NOT NULL DEFAULT '[]'::JSONB,
      created_columns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      created_constraints TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      created_indexes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
    );

    WITH expected_cols AS (
      SELECT
        att.attnum,
        att.attname::TEXT AS column_name,
        pg_catalog.format_type(att.atttypid, att.atttypmod) AS data_type,
        att.attnotnull AS is_not_null,
        att.atthasdef AS has_default,
        pg_catalog.pg_get_expr(ad.adbin, ad.adrelid) AS default_expr
      FROM pg_catalog.pg_attribute AS att
      LEFT JOIN pg_catalog.pg_attrdef AS ad
        ON ad.adrelid = att.attrelid AND ad.adnum = att.attnum
      WHERE att.attrelid = 'pg_temp._stage3b2_audit_ref'::pg_catalog.regclass
        AND att.attnum > 0
        AND NOT att.attisdropped
    ),
    actual_cols AS (
      SELECT
        att.attnum,
        att.attname::TEXT AS column_name,
        pg_catalog.format_type(att.atttypid, att.atttypmod) AS data_type,
        att.attnotnull AS is_not_null,
        att.atthasdef AS has_default,
        pg_catalog.pg_get_expr(ad.adbin, ad.adrelid) AS default_expr,
        att.attgenerated::TEXT AS generated_flag
      FROM pg_catalog.pg_attribute AS att
      LEFT JOIN pg_catalog.pg_attrdef AS ad
        ON ad.adrelid = att.attrelid AND ad.adnum = att.attnum
      WHERE att.attrelid = v_tbl_oid
        AND att.attnum > 0
        AND NOT att.attisdropped
    )
    SELECT pg_catalog.string_agg(
      pg_catalog.format(
        '%s (expected=%s/%s/%s, actual=%s/%s/%s)',
        COALESCE(exp.column_name, act.column_name),
        COALESCE(exp.data_type, '<none>'),
        COALESCE(exp.is_not_null::TEXT, '<none>'),
        COALESCE(exp.default_expr, '<none>'),
        COALESCE(act.data_type, '<none>'),
        COALESCE(act.is_not_null::TEXT, '<none>'),
        COALESCE(act.default_expr, '<none>')
      ),
      '; '
      ORDER BY COALESCE(exp.attnum, act.attnum)
    )
    INTO v_col_mismatches
    FROM expected_cols AS exp
    FULL OUTER JOIN actual_cols AS act
      ON act.column_name = exp.column_name
    WHERE exp.column_name IS NULL
       OR act.column_name IS NULL
       OR act.data_type IS DISTINCT FROM exp.data_type
       OR act.is_not_null IS DISTINCT FROM exp.is_not_null
       OR act.has_default IS DISTINCT FROM exp.has_default
       OR act.default_expr IS DISTINCT FROM exp.default_expr
       OR act.generated_flag IS DISTINCT FROM '';

    DROP TABLE IF EXISTS pg_temp._stage3b2_audit_ref;

    IF v_col_mismatches IS NOT NULL THEN
      RAISE EXCEPTION 'Existing table private.catalogue_schema_migration_audit has incompatible columns/types/defaults: %', v_col_mismatches;
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_constraint AS con
      JOIN pg_catalog.pg_index AS idx ON idx.indexrelid = con.conindid
      WHERE con.conrelid = v_tbl_oid
        AND con.contype = 'p'
        AND con.convalidated = TRUE
        AND idx.indisvalid = TRUE
        AND idx.indisready = TRUE
        AND (
          SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY u.ord)
          FROM pg_catalog.unnest(con.conkey) WITH ORDINALITY AS u(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = v_tbl_oid AND att.attnum = u.attnum
          WHERE NOT att.attisdropped
        ) = ARRAY['migration_name']::TEXT[]
    )
    INTO v_has_pk;

    IF NOT v_has_pk THEN
      RAISE EXCEPTION 'Existing table private.catalogue_schema_migration_audit lacks a valid PRIMARY KEY on (migration_name).';
    END IF;
  ELSE
    CREATE TABLE private.catalogue_schema_migration_audit (
      migration_name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
      pre_existing_constraints JSONB NOT NULL DEFAULT '[]'::JSONB,
      pre_existing_indexes JSONB NOT NULL DEFAULT '[]'::JSONB,
      pre_existing_composite_unique JSONB NOT NULL DEFAULT '[]'::JSONB,
      dropped_global_constraints JSONB NOT NULL DEFAULT '[]'::JSONB,
      dropped_global_indexes JSONB NOT NULL DEFAULT '[]'::JSONB,
      created_columns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      created_constraints TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      created_indexes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
    );
  END IF;
END
$$;

ALTER TABLE private.catalogue_schema_migration_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.catalogue_schema_migration_audit FROM PUBLIC, anon, authenticated;

-- Record baseline snapshot once (preserved across idempotent re-runs).
INSERT INTO private.catalogue_schema_migration_audit (
  migration_name,
  pre_existing_constraints,
  pre_existing_indexes,
  pre_existing_composite_unique
)
VALUES (
  '20261218142500_real_elective_catalogue_schema',
  COALESCE((
    SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'conname', con.conname,
        'contype', con.contype::TEXT,
        'definition', pg_catalog.pg_get_constraintdef(con.oid),
        'columns', (
          SELECT COALESCE(pg_catalog.array_agg(att.attname::TEXT ORDER BY u.ord), ARRAY[]::TEXT[])
          FROM pg_catalog.unnest(con.conkey) WITH ORDINALITY AS u(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = rel.oid AND att.attnum = u.attnum
        )
      )
      ORDER BY con.conname
    )
    FROM pg_catalog.pg_constraint AS con
    JOIN pg_catalog.pg_class AS rel ON rel.oid = con.conrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public' AND rel.relname = 'courses'
  ), '[]'::JSONB),
  COALESCE((
    SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'indexname', idx_rel.relname,
        'is_unique', idx.indisunique,
        'is_primary', idx.indisprimary,
        'is_valid', idx.indisvalid,
        'is_ready', idx.indisready,
        'indexdef', pg_catalog.pg_get_indexdef(idx.indexrelid),
        'columns', (
          SELECT COALESCE(pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord), ARRAY[]::TEXT[])
          FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = tbl.oid AND att.attnum = k.attnum
        )
      )
      ORDER BY idx_rel.relname
    )
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
    JOIN pg_catalog.pg_class AS idx_rel ON idx_rel.oid = idx.indexrelid
    WHERE nsp.nspname = 'public' AND tbl.relname = 'courses'
  ), '[]'::JSONB),
  COALESCE((
    SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'indexname', idx_rel.relname,
        'constraint_name', con.conname,
        'columns', (
          SELECT COALESCE(pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord), ARRAY[]::TEXT[])
          FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = tbl.oid AND att.attnum = k.attnum
          WHERE k.ord <= idx.indnkeyatts
        )
      )
      ORDER BY idx_rel.relname
    )
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
    JOIN pg_catalog.pg_class AS idx_rel ON idx_rel.oid = idx.indexrelid
    LEFT JOIN pg_catalog.pg_constraint AS con ON con.conindid = idx.indexrelid
    WHERE nsp.nspname = 'public'
      AND tbl.relname = 'courses'
      AND idx.indisunique = TRUE
      AND idx.indisprimary = FALSE
      AND idx.indisvalid = TRUE
      AND idx.indisready = TRUE
      AND idx.indexprs IS NULL
      AND idx.indpred IS NULL
      AND (
        SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY att.attname)
        FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_catalog.pg_attribute AS att
          ON att.attrelid = tbl.oid AND att.attnum = k.attnum
        WHERE k.ord <= idx.indnkeyatts
      ) = ARRAY['course_code', 'department_id']::TEXT[]
  ), '[]'::JSONB)
)
ON CONFLICT (migration_name) DO NOTHING;

-- 1. Conditionally extend public.courses, validate any pre-existing columns
--    against the exact required data type, nullability, and default value, and
--    track only columns created by this migration.
DO $$
DECLARE
  v_col RECORD;
  v_actual RECORD;
  v_ddl_map JSONB := '{
    "elective_type": "ADD COLUMN elective_type TEXT",
    "semester": "ADD COLUMN semester TEXT",
    "programme": "ADD COLUMN programme TEXT",
    "programme_inferred": "ADD COLUMN programme_inferred BOOLEAN NOT NULL DEFAULT FALSE",
    "delivery_mode": "ADD COLUMN delivery_mode TEXT"
  }'::JSONB;
BEGIN
  DROP TABLE IF EXISTS pg_temp._stage3b2_col_ref;

  CREATE TEMP TABLE _stage3b2_col_ref (
    elective_type TEXT,
    semester TEXT,
    programme TEXT,
    programme_inferred BOOLEAN NOT NULL DEFAULT FALSE,
    delivery_mode TEXT
  );

  FOR v_col IN
    SELECT
      att.attname::TEXT AS column_name,
      pg_catalog.format_type(att.atttypid, att.atttypmod) AS expected_type,
      att.attnotnull AS expected_not_null,
      att.atthasdef AS expected_has_default,
      pg_catalog.pg_get_expr(ad.adbin, ad.adrelid) AS expected_default
    FROM pg_catalog.pg_attribute AS att
    LEFT JOIN pg_catalog.pg_attrdef AS ad
      ON ad.adrelid = att.attrelid AND ad.adnum = att.attnum
    WHERE att.attrelid = 'pg_temp._stage3b2_col_ref'::pg_catalog.regclass
      AND att.attnum > 0
      AND NOT att.attisdropped
    ORDER BY att.attnum
  LOOP
    SELECT
      pg_catalog.format_type(att.atttypid, att.atttypmod) AS actual_type,
      att.attnotnull AS actual_not_null,
      att.atthasdef AS actual_has_default,
      pg_catalog.pg_get_expr(ad.adbin, ad.adrelid) AS actual_default,
      att.attgenerated::TEXT AS actual_generated
    INTO v_actual
    FROM pg_catalog.pg_attribute AS att
    JOIN pg_catalog.pg_class AS rel ON rel.oid = att.attrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = rel.relnamespace
    LEFT JOIN pg_catalog.pg_attrdef AS ad
      ON ad.adrelid = att.attrelid AND ad.adnum = att.attnum
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'courses'
      AND att.attname = v_col.column_name
      AND att.attnum > 0
      AND NOT att.attisdropped;

    IF FOUND THEN
      IF v_actual.actual_type IS DISTINCT FROM v_col.expected_type
         OR v_actual.actual_not_null IS DISTINCT FROM v_col.expected_not_null
         OR v_actual.actual_generated IS DISTINCT FROM ''
         OR (
           v_col.expected_has_default = TRUE
           AND (
             v_actual.actual_has_default IS DISTINCT FROM TRUE
             OR v_actual.actual_default IS DISTINCT FROM v_col.expected_default
           )
         )
         OR (
           v_col.expected_has_default = FALSE
           AND v_actual.actual_has_default = TRUE
           AND v_actual.actual_default IS DISTINCT FROM ('NULL::' || v_col.expected_type)
         ) THEN
        RAISE EXCEPTION 'Conflicting column "%" already exists on public.courses: actual (type=%, not_null=%, default=%, generated=%) differs from expected (type=%, not_null=%, default=%).',
          v_col.column_name,
          v_actual.actual_type,
          v_actual.actual_not_null,
          COALESCE(v_actual.actual_default, '<none>'),
          NULLIF(v_actual.actual_generated, ''),
          v_col.expected_type,
          v_col.expected_not_null,
          COALESCE(v_col.expected_default, '<none>');
      END IF;
      -- Compatible pre-existing column; preserve without claiming audit ownership.
    ELSE
      EXECUTE 'ALTER TABLE public.courses ' || (v_ddl_map->>v_col.column_name);

      UPDATE private.catalogue_schema_migration_audit AS a
      SET created_columns = CASE
        WHEN v_col.column_name = ANY(a.created_columns) THEN a.created_columns
        ELSE pg_catalog.array_append(a.created_columns, v_col.column_name)
      END
      WHERE a.migration_name = '20261218142500_real_elective_catalogue_schema';
    END IF;
  END LOOP;

  DROP TABLE IF EXISTS pg_temp._stage3b2_col_ref;
END
$$;

-- 2. Conditionally add CHECK constraints and verify any pre-existing constraint
--    sharing the same name has the exact canonical CHECK definition AND convalidated = TRUE.
DO $$
DECLARE
  v_check RECORD;
  v_actual_def TEXT;
  v_actual_type "char";
  v_actual_validated BOOLEAN;
BEGIN
  DROP TABLE IF EXISTS pg_temp._stage3b2_check_ref;

  CREATE TEMP TABLE _stage3b2_check_ref (
    elective_type TEXT,
    semester TEXT,
    programme TEXT,
    delivery_mode TEXT,
    CONSTRAINT courses_elective_type_check
      CHECK (elective_type IS NULL OR elective_type IN ('department', 'open')),
    CONSTRAINT courses_semester_check
      CHECK (semester IS NULL OR pg_catalog.char_length(pg_catalog.btrim(semester)) > 0),
    CONSTRAINT courses_programme_check
      CHECK (programme IS NULL OR programme IN ('B.Tech', 'MCA')),
    CONSTRAINT courses_delivery_mode_check
      CHECK (delivery_mode IS NULL OR delivery_mode IN ('Online', 'Offline'))
  );

  FOR v_check IN
    SELECT
      con.conname AS constraint_name,
      pg_catalog.pg_get_constraintdef(con.oid) AS expected_def
    FROM pg_catalog.pg_constraint AS con
    WHERE con.conrelid = 'pg_temp._stage3b2_check_ref'::pg_catalog.regclass
      AND con.contype = 'c'
    ORDER BY con.conname
  LOOP
    SELECT
      con.contype,
      con.convalidated,
      pg_catalog.pg_get_constraintdef(con.oid)
    INTO v_actual_type, v_actual_validated, v_actual_def
    FROM pg_catalog.pg_constraint AS con
    JOIN pg_catalog.pg_class AS rel ON rel.oid = con.conrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'courses'
      AND con.conname = v_check.constraint_name;

    IF FOUND THEN
      IF v_actual_type IS DISTINCT FROM 'c'
         OR v_actual_def IS DISTINCT FROM v_check.expected_def THEN
        RAISE EXCEPTION 'Conflicting constraint "%" already exists on public.courses: actual "%" differs from expected "%".',
          v_check.constraint_name,
          v_actual_def,
          v_check.expected_def;
      END IF;

      IF v_actual_validated IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'Existing CHECK constraint "%" on public.courses has expected definition but is NOT VALID (convalidated = FALSE); validate or inspect it manually before running this migration.',
          v_check.constraint_name;
      END IF;
    ELSE
      EXECUTE pg_catalog.format(
        'ALTER TABLE public.courses ADD CONSTRAINT %I %s',
        v_check.constraint_name,
        v_check.expected_def
      );

      UPDATE private.catalogue_schema_migration_audit AS a
      SET created_constraints = CASE
        WHEN v_check.constraint_name = ANY(a.created_constraints) THEN a.created_constraints
        ELSE pg_catalog.array_append(a.created_constraints, v_check.constraint_name)
      END
      WHERE a.migration_name = '20261218142500_real_elective_catalogue_schema';
    END IF;
  END LOOP;

  DROP TABLE IF EXISTS pg_temp._stage3b2_check_ref;
END
$$;

-- 3. Verify existing data safety, ensure composite uniqueness on
--    {department_id, course_code} using only valid & ready unique indexes
--    (preserving any pre-existing constraint or unique index in either column
--    order without creating duplicates or taking ownership of pre-existing
--    indexes), and then drop any global single-column UNIQUE(course_code)
--    constraint/index while recording it.
DO $$
DECLARE
  v_duplicate_pair_count INTEGER;
  v_has_composite_unique BOOLEAN := FALSE;
  v_invalid_global_indexes TEXT;
  v_global_con RECORD;
  v_global_idx RECORD;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.courses AS c
    WHERE c.department_id IS NULL
       OR c.course_code IS NULL
       OR pg_catalog.char_length(pg_catalog.btrim(c.course_code)) = 0
  ) THEN
    RAISE EXCEPTION 'Cannot enforce UNIQUE (department_id, course_code): NULL or blank values exist in public.courses.';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_duplicate_pair_count
  FROM (
    SELECT c.department_id, c.course_code
    FROM public.courses AS c
    GROUP BY c.department_id, c.course_code
    HAVING pg_catalog.count(*) > 1
  ) AS dupes;

  IF v_duplicate_pair_count > 0 THEN
    RAISE EXCEPTION 'Cannot enforce UNIQUE (department_id, course_code): % duplicate (department_id, course_code) pair(s) exist.', v_duplicate_pair_count;
  END IF;

  -- Check both pg_constraint (contype = 'u' with valid & ready backing index)
  -- AND standalone pg_index (indisunique, indisvalid, indisready) across BOTH
  -- (department_id, course_code) and reversed (course_code, department_id).
  SELECT (
    EXISTS (
      SELECT 1
      FROM pg_catalog.pg_constraint AS con
      JOIN pg_catalog.pg_class AS rel ON rel.oid = con.conrelid
      JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = rel.relnamespace
      JOIN pg_catalog.pg_index AS idx ON idx.indexrelid = con.conindid
      WHERE nsp.nspname = 'public'
        AND rel.relname = 'courses'
        AND con.contype = 'u'
        AND con.convalidated = TRUE
        AND idx.indisvalid = TRUE
        AND idx.indisready = TRUE
        AND (
          SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY att.attname)
          FROM pg_catalog.unnest(con.conkey) AS u(attnum)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = rel.oid AND att.attnum = u.attnum
        ) = ARRAY['course_code', 'department_id']::TEXT[]
    )
    OR EXISTS (
      SELECT 1
      FROM pg_catalog.pg_index AS idx
      JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
      JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
      WHERE nsp.nspname = 'public'
        AND tbl.relname = 'courses'
        AND idx.indisunique = TRUE
        AND idx.indisprimary = FALSE
        AND idx.indisvalid = TRUE
        AND idx.indisready = TRUE
        AND idx.indexprs IS NULL
        AND idx.indpred IS NULL
        AND (
          SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY att.attname)
          FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = tbl.oid AND att.attnum = k.attnum
          WHERE k.ord <= idx.indnkeyatts
        ) = ARRAY['course_code', 'department_id']::TEXT[]
    )
  )
  INTO v_has_composite_unique;

  IF NOT v_has_composite_unique THEN
    ALTER TABLE public.courses
      ADD CONSTRAINT courses_department_id_course_code_key
      UNIQUE (department_id, course_code);

    UPDATE private.catalogue_schema_migration_audit AS a
    SET created_constraints = CASE
      WHEN 'courses_department_id_course_code_key' = ANY(a.created_constraints) THEN a.created_constraints
      ELSE pg_catalog.array_append(a.created_constraints, 'courses_department_id_course_code_key')
    END
    WHERE a.migration_name = '20261218142500_real_elective_catalogue_schema';
  END IF;

  -- Verify active composite uniqueness is backed by a valid, ready unique index
  -- before dropping any global single-column UNIQUE(course_code) constraint/index.
  IF NOT (
    EXISTS (
      SELECT 1
      FROM pg_catalog.pg_index AS idx
      JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
      JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
      WHERE nsp.nspname = 'public'
        AND tbl.relname = 'courses'
        AND idx.indisunique = TRUE
        AND idx.indisprimary = FALSE
        AND idx.indisvalid = TRUE
        AND idx.indisready = TRUE
        AND idx.indexprs IS NULL
        AND idx.indpred IS NULL
        AND (
          SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY att.attname)
          FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = tbl.oid AND att.attnum = k.attnum
          WHERE k.ord <= idx.indnkeyatts
        ) = ARRAY['course_code', 'department_id']::TEXT[]
    )
  ) THEN
    RAISE EXCEPTION 'Composite uniqueness verification failed: no valid, ready unique index covers public.courses(department_id, course_code).';
  END IF;

  -- Abort on any invalid/not-ready global UNIQUE(course_code) index rather than
  -- silently removing or ignoring it.
  SELECT pg_catalog.string_agg(
    pg_catalog.format(
      '%I (indisvalid=%s, indisready=%s)',
      idx_rel.relname,
      idx.indisvalid,
      idx.indisready
    ),
    ', '
    ORDER BY idx_rel.relname
  )
  INTO v_invalid_global_indexes
  FROM pg_catalog.pg_index AS idx
  JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
  JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
  JOIN pg_catalog.pg_class AS idx_rel ON idx_rel.oid = idx.indexrelid
  WHERE nsp.nspname = 'public'
    AND tbl.relname = 'courses'
    AND idx.indisunique = TRUE
    AND idx.indisprimary = FALSE
    AND idx.indexprs IS NULL
    AND idx.indpred IS NULL
    AND (idx.indisvalid = FALSE OR idx.indisready = FALSE)
    AND (
      SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord)
      FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
      JOIN pg_catalog.pg_attribute AS att
        ON att.attrelid = tbl.oid AND att.attnum = k.attnum
      WHERE k.ord <= idx.indnkeyatts
    ) = ARRAY['course_code']::TEXT[];

  IF v_invalid_global_indexes IS NOT NULL THEN
    RAISE EXCEPTION 'Detected invalid or not-ready unique index(es) on public.courses(course_code): %. Manual inspection is required before dropping global uniqueness.',
      v_invalid_global_indexes;
  END IF;

  -- Record and remove any single-column global UNIQUE constraint on public.courses(course_code).
  FOR v_global_con IN
    SELECT
      con.conname AS constraint_name,
      pg_catalog.pg_get_constraintdef(con.oid) AS constraint_def
    FROM pg_catalog.pg_constraint AS con
    JOIN pg_catalog.pg_class AS rel ON rel.oid = con.conrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = rel.relnamespace
    JOIN pg_catalog.pg_index AS idx ON idx.indexrelid = con.conindid
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'courses'
      AND con.contype = 'u'
      AND con.convalidated = TRUE
      AND idx.indisvalid = TRUE
      AND idx.indisready = TRUE
      AND (
        SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY u.ord)
        FROM pg_catalog.unnest(con.conkey) WITH ORDINALITY AS u(attnum, ord)
        JOIN pg_catalog.pg_attribute AS att
          ON att.attrelid = rel.oid AND att.attnum = u.attnum
      ) = ARRAY['course_code']::TEXT[]
  LOOP
    UPDATE private.catalogue_schema_migration_audit AS a
    SET dropped_global_constraints = a.dropped_global_constraints || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'conname', v_global_con.constraint_name,
        'definition', v_global_con.constraint_def
      )
    )
    WHERE a.migration_name = '20261218142500_real_elective_catalogue_schema';

    EXECUTE pg_catalog.format(
      'ALTER TABLE public.courses DROP CONSTRAINT %I',
      v_global_con.constraint_name
    );
  END LOOP;

  -- Record and drop any valid, ready standalone single-column UNIQUE index on
  -- public.courses(course_code) that is not owned by a pg_constraint row.
  FOR v_global_idx IN
    SELECT
      idx_rel.relname AS index_name,
      pg_catalog.pg_get_indexdef(idx.indexrelid) AS index_def
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
    JOIN pg_catalog.pg_class AS idx_rel ON idx_rel.oid = idx.indexrelid
    WHERE nsp.nspname = 'public'
      AND tbl.relname = 'courses'
      AND idx.indisunique = TRUE
      AND idx.indisprimary = FALSE
      AND idx.indisvalid = TRUE
      AND idx.indisready = TRUE
      AND idx.indexprs IS NULL
      AND idx.indpred IS NULL
      AND NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint AS con
        WHERE con.conindid = idx.indexrelid
      )
      AND (
        SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord)
        FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_catalog.pg_attribute AS att
          ON att.attrelid = tbl.oid AND att.attnum = k.attnum
        WHERE k.ord <= idx.indnkeyatts
      ) = ARRAY['course_code']::TEXT[]
  LOOP
    UPDATE private.catalogue_schema_migration_audit AS a
    SET dropped_global_indexes = a.dropped_global_indexes || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'indexname', v_global_idx.index_name,
        'indexdef', v_global_idx.index_def
      )
    )
    WHERE a.migration_name = '20261218142500_real_elective_catalogue_schema';

    EXECUTE pg_catalog.format(
      'DROP INDEX public.%I',
      v_global_idx.index_name
    );
  END LOOP;
END
$$;

-- 4. Non-unique supporting indexes for sorting/filtering across 382+ courses.
--    Checks public schema name collisions first, aborts on incompatible existing
--    definitions, and never overwrites/drops pre-existing indexes.
DO $$
DECLARE
  v_specs JSONB := '[
    {"indexname": "idx_courses_course_code", "column": "course_code"},
    {"indexname": "idx_courses_elective_type", "column": "elective_type"}
  ]'::JSONB;
  v_spec JSONB;
  v_idx_name TEXT;
  v_col_name TEXT;
  v_existing RECORD;
BEGIN
  FOR v_spec IN SELECT * FROM pg_catalog.jsonb_array_elements(v_specs) LOOP
    v_idx_name := v_spec->>'indexname';
    v_col_name := v_spec->>'column';

    -- Check if the target relation/index name already exists anywhere in public schema.
    SELECT
      cls.relkind,
      idx.indrelid,
      idx.indisunique,
      idx.indisprimary,
      idx.indisvalid,
      idx.indisready,
      idx.indexprs,
      idx.indpred,
      am.amname AS access_method,
      (
        SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord)
        FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_catalog.pg_attribute AS att
          ON att.attrelid = idx.indrelid AND att.attnum = k.attnum
        WHERE k.ord <= idx.indnkeyatts
      ) AS key_columns,
      CASE
        WHEN cls.relkind = 'i' THEN pg_catalog.pg_get_indexdef(cls.oid)
        ELSE pg_catalog.format('relkind=%s', cls.relkind)
      END AS index_def
    INTO v_existing
    FROM pg_catalog.pg_class AS cls
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = cls.relnamespace
    LEFT JOIN pg_catalog.pg_index AS idx ON idx.indexrelid = cls.oid
    LEFT JOIN pg_catalog.pg_am AS am ON am.oid = cls.relam
    WHERE nsp.nspname = 'public'
      AND cls.relname = v_idx_name;

    IF FOUND THEN
      IF v_existing.relkind <> 'i'
         OR v_existing.indrelid IS DISTINCT FROM 'public.courses'::pg_catalog.regclass
         OR v_existing.indisunique IS DISTINCT FROM FALSE
         OR v_existing.indisprimary IS DISTINCT FROM FALSE
         OR v_existing.indisvalid IS DISTINCT FROM TRUE
         OR v_existing.indisready IS DISTINCT FROM TRUE
         OR v_existing.indexprs IS NOT NULL
         OR v_existing.indpred IS NOT NULL
         OR v_existing.access_method IS DISTINCT FROM 'btree'
         OR v_existing.key_columns IS DISTINCT FROM ARRAY[v_col_name]::TEXT[] THEN
        RAISE EXCEPTION 'Cannot create index public.%: conflicting relation/index exists with incompatible definition (%).',
          v_idx_name,
          COALESCE(v_existing.index_def, 'non-index relation');
      END IF;
      -- Compatible named index already exists on public.courses; preserve it.
      CONTINUE;
    END IF;

    -- Also skip creating a duplicate if a differently-named compatible non-unique btree
    -- single-column valid/ready index already exists on public.courses(v_col_name).
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_index AS idx
      JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
      JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
      JOIN pg_catalog.pg_class AS idx_cls ON idx_cls.oid = idx.indexrelid
      JOIN pg_catalog.pg_am AS am ON am.oid = idx_cls.relam
      WHERE nsp.nspname = 'public'
        AND tbl.relname = 'courses'
        AND idx.indisunique = FALSE
        AND idx.indisprimary = FALSE
        AND idx.indisvalid = TRUE
        AND idx.indisready = TRUE
        AND idx.indexprs IS NULL
        AND idx.indpred IS NULL
        AND am.amname = 'btree'
        AND (
          SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord)
          FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
          JOIN pg_catalog.pg_attribute AS att
            ON att.attrelid = tbl.oid AND att.attnum = k.attnum
          WHERE k.ord <= idx.indnkeyatts
        ) = ARRAY[v_col_name]::TEXT[]
    ) THEN
      EXECUTE pg_catalog.format(
        'CREATE INDEX %I ON public.courses (%I)',
        v_idx_name,
        v_col_name
      );

      UPDATE private.catalogue_schema_migration_audit AS a
      SET created_indexes = CASE
        WHEN v_idx_name = ANY(a.created_indexes) THEN a.created_indexes
        ELSE pg_catalog.array_append(a.created_indexes, v_idx_name)
      END
      WHERE a.migration_name = '20261218142500_real_elective_catalogue_schema';
    END IF;
  END LOOP;
END
$$;

COMMIT;
