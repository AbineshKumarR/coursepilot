-- CoursePilot — Stage 3B-7 Clean-Slate Production Import (PRODUCTION COMMIT)
-- MODE: COMMIT (IRREVERSIBLE — run ONLY after confirming backup & dry-run pass)
-- Source of truth: Electives.xlsx (via validated Stage 3B-4C parser & UUIDv5 logic)
-- UUIDv5 Namespace: b7e2f4a0-8c3d-4e91-a2f5-3d1c9e7b4a60
-- Department key: coursepilot:v1:department:<CODE>
-- Course key:     coursepilot:v1:course:<DEPT>:<CODE>
--
-- Target catalogue (committed permanently on success):
-- - public.departments:             10 (CA, CHEM, CIVIL, CSE, ECE, EEE, ICE, MECH, META, PROD)
-- - public.courses:                382 (220 department, 162 open; 372 distinct codes, 10 repeated)
-- - public.teaching_methods:         7 (EXACT existing UUIDs & names preserved untouched)
-- - public.reviews:                  0
-- - public.review_teaching_methods:  0
-- - public.course_ai_summaries:      0
--
-- Preservation rules:
-- - NEVER modifies/deletes public.teaching_methods, schema private,
--   private.internal_secrets, private.catalogue_schema_migration_audit,
--   existing functions, triggers, RLS policies, grants, revokes, constraints, or indexes.
-- - NEVER uses TRUNCATE, TRUNCATE CASCADE, DISABLE TRIGGER, or DDL on base tables.
-- - NEVER reads secret contents or secret_sha256 (row count only).
-- - Deletes in exact child -> parent order:
--     1. public.review_teaching_methods
--     2. public.reviews
--     3. public.course_ai_summaries  (after reviews/mappings so trigger-created tombstones are cleared)
--     4. public.courses
--     5. public.departments

BEGIN;

-- 1. Create transaction-local staging & snapshot TEMP tables (ON COMMIT DROP).
CREATE TEMP TABLE _cp_cs_depts_stage (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) ON COMMIT DROP;

CREATE TEMP TABLE _cp_cs_courses_stage (
  id UUID PRIMARY KEY,
  department_id UUID NOT NULL REFERENCES _cp_cs_depts_stage(id),
  dept_code TEXT NOT NULL,
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  elective_type TEXT NOT NULL,
  semester TEXT,
  programme TEXT,
  programme_inferred BOOLEAN NOT NULL,
  delivery_mode TEXT,
  UNIQUE (department_id, course_code),
  UNIQUE (dept_code, course_code)
) ON COMMIT DROP;

CREATE TEMP TABLE _cp_cs_pre_teaching_methods (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL
) ON COMMIT DROP;

CREATE TEMP TABLE _cp_cs_pre_metrics (
  metric_name TEXT PRIMARY KEY,
  metric_value BIGINT NOT NULL
) ON COMMIT DROP;

-- 2. Populate staging tables (10 departments, 382 courses).
INSERT INTO _cp_cs_depts_stage (id, name)
VALUES
  ('5adabe94-2cff-589f-ab0b-626a3f444f36'::UUID, 'CA'),
  ('26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM'),
  ('db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL'),
  ('f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE'),
  ('a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE'),
  ('28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE'),
  ('e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE'),
  ('81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH'),
  ('8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META'),
  ('372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD');

INSERT INTO _cp_cs_courses_stage (
  id, department_id, dept_code, course_code, course_name,
  elective_type, semester, programme, programme_inferred, delivery_mode
)
VALUES
  ('a9c6e6ac-02b1-5af0-8d11-152ba03d1b66'::UUID, '5adabe94-2cff-589f-ab0b-626a3f444f36'::UUID, 'CA', 'CA7A1', 'Business Intelligence', 'department', 'Not stated', 'MCA', TRUE, NULL),
  ('e7653d45-3eca-54a0-a61c-a0b7f6042e7f'::UUID, '5adabe94-2cff-589f-ab0b-626a3f444f36'::UUID, 'CA', 'CA7A2', 'Unix and Shell Programming', 'department', 'Not stated', 'MCA', TRUE, NULL),
  ('eb88c25d-3ea1-5c03-9791-711f1775cfd8'::UUID, '5adabe94-2cff-589f-ab0b-626a3f444f36'::UUID, 'CA', 'CA7A3', 'Visual Programming', 'department', 'Not stated', 'MCA', TRUE, NULL),
  ('9c464aab-3682-5fc3-806a-9e2c00a4941e'::UUID, '5adabe94-2cff-589f-ab0b-626a3f444f36'::UUID, 'CA', 'CA7A5', 'Business Ethics', 'department', 'Not stated', 'MCA', TRUE, NULL),
  ('245db4f8-64c1-5cfd-b7bb-340d4778dc98'::UUID, '5adabe94-2cff-589f-ab0b-626a3f444f36'::UUID, 'CA', 'CA7B1', 'Green Computing', 'department', 'Not stated', 'MCA', TRUE, NULL),
  ('36d46a6e-eae3-5bf7-befe-fbd85e640887'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE11', 'Environmental Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('53193509-3a4f-5770-af4e-ccd28e0406a5'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE12', 'Energy Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('580d12ee-f2e6-57cd-abe6-8aeb80fbd2ea'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE13', 'Process Instrumentation', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e8010a74-5d0c-5631-87c0-0f9f70b4f495'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE14', 'Introduction to Data Analysis', 'open', NULL, NULL, FALSE, 'Offline'),
  ('7eb555a3-9a27-5d8f-9f3b-58e9dcb7dc01'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE15', 'Process Optimization', 'open', NULL, NULL, FALSE, 'Offline'),
  ('9c24a082-97e7-50db-9aba-35265b03dc04'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE16', 'Design and Analysis of Experiments', 'open', NULL, NULL, FALSE, 'Offline'),
  ('940d0896-1c12-502f-b559-d48872a0dfd1'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE17', 'Soft Computing Techniques', 'open', NULL, NULL, FALSE, 'Offline'),
  ('59785e17-59ba-56f7-9817-d5199e0ddc8f'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE18', 'Nonlinear Controller Techniques', 'open', NULL, NULL, FALSE, 'Offline'),
  ('677ef2c9-68ae-58c8-8f1f-a7effea247c1'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE19', 'Nano Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e1090775-24b2-5b11-8fd9-60c44485f4da'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE20', 'Bioenergy', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c0d4d66e-09b5-51b8-9d00-3dce0990be08'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE21', 'Solar Energy', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ada562d4-5609-5c91-8de4-6d94593e6556'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE22', 'Interfacial Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('a0629e0c-6019-5066-a6ed-441a06850676'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE51', 'BioInformatics: Algorithms and Applications', 'open', NULL, NULL, FALSE, 'Online'),
  ('cdf77689-5456-5730-aae8-01c3fd71e0b4'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE52', 'Introduction to Machine Learning', 'open', NULL, NULL, FALSE, 'Online'),
  ('51da2df5-dc32-5bec-98d9-099f6bfe4443'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE53', 'System Identification', 'open', NULL, NULL, FALSE, 'Online'),
  ('09c06a62-e9d6-556c-a44e-38d892f77c6c'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE54', 'Computer Aided Drug Design', 'open', NULL, NULL, FALSE, 'Online'),
  ('95835316-2b28-5e9d-9fb7-4b9abe70a494'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE55', 'Molecular Modelling and Simulation', 'open', NULL, NULL, FALSE, 'Online'),
  ('9db72c63-3350-5293-a2b4-4b31bd2455fc'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLOE56', 'Forests and their Management', 'open', NULL, NULL, FALSE, 'Online'),
  ('44d8df95-9f8f-5cd8-a8d8-d6e1908b2d2f'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE11', 'Chemistry III', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('096d9dec-a7f0-5833-81ac-0edcea47aaae'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE12', 'Petroleum Refining and Petrochemicals', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('98889a93-f5de-5a6b-a5c8-c0dc58741ef3'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE13', 'Computer Applications in Chemical Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('71a63cb1-dccd-50dd-9580-25e18b91da06'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE14', 'Polymer Science and Technology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('69f7150e-0f64-50fc-b207-75ec58a7f4a8'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE15', 'Material Science and Technology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('32b93980-1292-5424-a09a-96fb91078a27'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE16', 'Water Treatment Technology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('0aef9e71-2c8c-51af-933f-d4cd471cf489'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE17', 'Industrial Wastewater Treatment', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('6264477e-c42f-5415-8647-ad72282a11a8'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE18', 'Solid Waste Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2cfc669a-8ed6-5ca2-a219-b680daa52dd5'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE19', 'Air Pollution and Control Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('9c0abfdd-84bf-5e9d-88c9-8dc1603ccec2'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE20', 'Modern Separation Processes', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('03177eee-63b5-5415-8fd8-742efd1ce461'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE21', 'Electrochemical Reaction Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('0f08ceae-bf89-5fb7-8d40-022526fe1d46'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE22', 'Fuel Cells and Batteries', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('144ca250-3032-50c6-a2ef-ec516946180e'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE23', 'Heterogeneous Chemical Reaction Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('1d5da94b-c19e-5e61-a1f8-1378e73c3489'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE24', 'Biochemical Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('4d696609-b627-5585-aca8-490c2b4a5786'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE25', 'Biorefinery Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('23cae107-fe28-5da9-a0c7-a2b19f93326f'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE26', 'Industrial Process Biotechnology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('19dba624-6517-5f7c-bd4d-90c567579be8'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE27', 'Process Intensification', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('ade7990b-6c06-5280-8d4f-79a8bd1db299'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE28', 'Food Processing Technology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e1fc897b-5caa-5740-b89e-9ca9a9fb7f5f'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE29', 'Pharmaceutical Technology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2dd3f1e0-4131-5ae5-9cc3-6b4fadcf105e'::UUID, '26ce0f51-55fc-5fa2-b32e-891281c51f30'::UUID, 'CHEM', 'CLPE30', 'Fluidization Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b7da0087-88d8-5cbd-91e2-6b517062fdb2'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE10', 'Remote Sensing and GIS', 'open', NULL, NULL, FALSE, 'Offline'),
  ('aad0fe7e-e0fe-5a95-9f4d-040eea2d1da2'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE11', 'Ocean Energy', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3c9816bb-4cde-5d02-b4df-650e85ec1624'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE12', 'Urban and Regional Planning', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c9e84698-a711-514f-87c1-d9c1fda562a9'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE13', 'Experimental Stress Analysis', 'open', NULL, NULL, FALSE, 'Offline'),
  ('940ee0cf-6c4d-5850-9618-09b40ecada2a'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE14', 'Sustainable Infrastructure', 'open', NULL, NULL, FALSE, 'Offline'),
  ('cb4ac16b-eef7-5a91-85e1-1e271e459f38'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE15', 'Disaster Modelling and Management', 'open', NULL, NULL, FALSE, 'Offline'),
  ('a5a796db-5843-52d7-ab72-cbb0dfb7a048'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE16', 'Standardization and Conformity Assessment', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e029dd2d-e69d-5ae0-a155-24be5206b6c6'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE17', 'Computational Fluid Dynamics', 'open', NULL, NULL, FALSE, 'Offline'),
  ('d6fbe1b1-f117-549b-8a4f-ae88d01e0727'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE18', 'Hydroinformatics', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ddf1b787-3129-542f-b063-a0fa38956b81'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE19', 'Reliability Methods', 'open', NULL, NULL, FALSE, 'Offline'),
  ('2babc492-6e8c-5519-870f-5153773ceea0'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE20', 'Uncertainty Modelling, Analysis and Quantification', 'open', NULL, NULL, FALSE, 'Offline'),
  ('7ad5d049-7a8f-587b-b970-30f76e01e8e0'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEOE21', 'Application of Remote Sensing and GIS in Agriculture and Forestry', 'open', NULL, NULL, FALSE, 'Offline'),
  ('670c982c-9d6b-5371-b5b6-d5e9a30e82e1'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE10', 'Construction Techniques and Equipment', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('9511bc99-a5c1-51bb-ba83-400eabfd31d9'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE11', 'Construction Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('62644542-164c-5b9c-8a32-10f89d02a155'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE12', 'Project Planning, Scheduling and Control', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('10221615-b1f2-5155-b7cf-f20e3e4ae73a'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE13', 'Quality and Safety Management in Construction Projects', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('18d3e46d-d7ee-5002-850b-3100cc156589'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE14', 'Estimation and Costing in Civil Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b815772b-0ecd-532a-9bcb-f93349d5d5fc'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE15', 'Lean Concepts and Tools in Construction Projects', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('5b6d4a79-dbc9-52b5-9a19-5a52ee8abea1'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE16', 'Project Risk Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('84ae7659-75b7-50a3-ac79-0707d61dcad5'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE17', 'Project and Business Strategy Management in Construction', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('929364df-5358-5e42-b7df-da8848d97c4b'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE18', 'Infrastructure Project Delivery and Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('414aee52-c492-5fd1-b61c-1bc85b30cf5d'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE19', 'Sustainable Practices in Construction', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('7f07faa3-509b-5712-ba38-597d7dcdf031'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE20', 'Air Pollution Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('fc8e8739-feff-5e58-b7e0-990a67742e47'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE21', 'Industrial Wastewater Treatment', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('68742be0-7b79-55c9-9d69-efa7044e07fa'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE22', 'Environmental Management and Impact Assessment', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('27caba10-1ac8-56a3-849d-5a1a5038f5da'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE23', 'Solid Waste Management Techniques', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e36d985c-6d1a-5eec-a05b-650471abf40c'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE24', 'Models for Air and Water Quality', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('33196c0a-7130-5093-ad80-887ad9f51c82'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE25', 'Hazardous Waste Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('842dc9ec-60bf-541b-8379-80fbcce95164'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE26', 'Indoor Air Quality', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f685231e-b7b9-5f0e-bd8c-35564f07ee42'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE27', 'Health Safety and Environment', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f98552a3-caf4-5662-8164-0dffefdfae7e'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE80', 'Groundwater Hydrology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b0fb20c2-ebcc-587d-9282-f542f395bcc5'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE81', 'Applied Hydraulics Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('735c81f7-db18-5ec9-8eec-6bd8274f23e0'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE82', 'Simulation Modelling for Water Resources Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b6de6574-025b-50fd-b2eb-688b812f8e8f'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE83', 'Coastal Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e464a458-9598-5d03-b6e4-64e73ae23d87'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE84', 'Surface Water Hydrology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('d6b716fc-8585-5fb6-b3d6-a0e8c6cc58fe'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE85', 'AI/ML for Water Resources Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f9ac30e0-30ae-5eb2-a143-077c4301dab3'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE86', 'Hydroclimatology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('3d811c81-9dc8-5abd-84c1-9951523c19ed'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE87', 'River Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('51c0b266-1244-5552-be9b-c99893f45174'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE88', 'Watershed Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('6958ad18-a89f-5d26-9b8e-264a292c2c0b'::UUID, 'db771839-13d6-5daa-9732-ad242080ab31'::UUID, 'CIVIL', 'CEPE89', 'Water Resources Systems Planning', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('90b8ea0a-a1c0-5640-8a97-66af50d6645d'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CS352', 'Design and Analysis of Parallel Algorithms', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('e762c1af-d657-5edd-a54d-c21fc2e421cd'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CS354', 'Advanced Microprocessor Systems', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('a33e2819-fa3a-53a6-87cb-1665659cb8c2'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CS451', 'Principles of Cryptography', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('51db271b-24e4-502d-93e0-daf3b1ff1bcd'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CS452', 'Real-Time Systems', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('503abd78-d87a-5935-bf37-bbfc0cdecd7c'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CS453', 'Network Principles & Protocols', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('0ab935fa-6951-513d-80a6-6d7b8533220c'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CS454', 'Network Security', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('f1adbeed-0df7-5a52-b977-105683513510'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE11', 'Big Data Analytics', 'open', NULL, NULL, FALSE, 'Offline'),
  ('f4ef3f0f-08d6-56b0-84bd-ea4e785b849a'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE12', 'Cloud & Grid Computing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ea8f510a-9b08-5c32-8ce2-e37203e82120'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE13', 'Computer Graphics and Multimedia Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('d64d2472-02fa-51be-b56b-5bcb1cd3aef2'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE14', 'Distributed Architecture', 'open', NULL, NULL, FALSE, 'Offline'),
  ('450bb6b5-4917-544e-9dcc-a6617512d7ed'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE15', 'Human Computer Interaction', 'open', NULL, NULL, FALSE, 'Offline'),
  ('6d967e91-437e-50cc-b19d-235fa35fd807'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE16', 'Image Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('532147bf-2525-5923-86d6-5ec85e1e1bb4'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE17', 'Internet of Things', 'open', NULL, NULL, FALSE, 'Offline'),
  ('7e5819a1-d30f-566f-8f59-08688108d677'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE18', 'Machine Learning for Engineering Applications', 'open', NULL, NULL, FALSE, 'Offline'),
  ('abb9e175-531a-5e5e-9180-c8ef4117de10'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE19', 'Security Principles', 'open', NULL, NULL, FALSE, 'Offline'),
  ('f2d3cc76-9520-5598-bc33-023b1da9de4d'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE20', 'Soft Computing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('d2886a97-0970-5ec5-bf00-6c7e6a91e717'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE21', 'Software Project Management', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4ae00f21-86c3-5362-b603-9c9bed10e398'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE22', 'Software Testing & Practices', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3b1156c3-c6b7-5168-ba44-448249d2d590'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'CSOE23', 'Web Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e446f868-13ef-568a-a1cd-0ab00e2ec114'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'EC451', 'ARM System Architecture', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('dfb78106-f65e-55bf-a73a-0d731cccd658'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'EC464', 'Display Systems', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('645a825e-776e-53ad-ba19-cfb9793df2e8'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'EE453', 'Fuzzy Systems', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('98eda526-58b3-5151-96a5-623bebd48d12'::UUID, 'f0230a9d-aa39-5ec7-a985-9cc85dcd19bb'::UUID, 'CSE', 'EE456', 'Artificial Neural Networks', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('dd95ae09-5903-59d1-9378-28fb682a0352'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'CS356', 'Data Structures and Algorithms', 'department', 'VI', 'B.Tech', FALSE, NULL),
  ('02860fe0-f182-56bb-a4b3-64e92cd8f77d'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'CS454', 'Network Security', 'department', 'VIII', 'B.Tech', FALSE, NULL),
  ('eb47911c-4430-5bbc-ac96-d6289d3a0daa'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC352', 'Networks and Protocols', 'department', 'VI', 'B.Tech', FALSE, NULL),
  ('07111891-283c-54bf-badc-f9917785a599'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC354', 'Speech Processing', 'department', 'VI', 'B.Tech', FALSE, NULL),
  ('5cccd6b7-743d-5f02-9d97-d4be95aa974d'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC451', 'Image Processing', 'department', 'VII', 'B.Tech', FALSE, NULL),
  ('4a7ec430-1626-5179-8572-662add352817'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC452', 'Principles of Radar', 'department', 'VIII', 'B.Tech', FALSE, NULL),
  ('6d3effef-ce56-5ab3-a0fc-fb04f337ad62'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC453', 'ARM System Architecture', 'department', 'VII', 'B.Tech', FALSE, NULL),
  ('91053edc-81ac-5dda-976d-eac5d560bc36'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC454', 'Display Systems', 'department', 'VIII', 'B.Tech', FALSE, NULL),
  ('1de8120b-c7de-5a0e-849e-f9a2a0bc7eac'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC455', 'Microwave Integrated Circuit Design', 'department', 'VII', 'B.Tech', FALSE, NULL),
  ('aaf97e98-1677-5108-aeb7-ea22795c13e8'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC456', 'Satellite Communication', 'department', 'VIII', 'B.Tech', FALSE, NULL),
  ('64288605-fb13-5b18-9415-ee6829c8ecf1'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC457', 'Operating Systems', 'department', 'VII', 'B.Tech', FALSE, NULL),
  ('ebe8ebb3-21ae-5013-bb93-e402384137a1'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC458', 'Design of Cognitive Radio', 'department', 'VIII', 'B.Tech', FALSE, NULL),
  ('89384f48-e372-5136-996f-1ca1bdd7ec6e'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC459', 'Pattern Recognition', 'department', 'Not stated', 'B.Tech', FALSE, NULL),
  ('51bfaadb-bd82-54e3-9510-1cc617dca7c9'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC460', 'Multimedia Communication Technology', 'department', 'Not stated', 'B.Tech', FALSE, NULL),
  ('4b4574ba-9edb-5030-9ae0-8f5af1d4192d'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC462', 'RF MEMS Circuit Design', 'department', 'Not stated', 'B.Tech', FALSE, NULL),
  ('329a0719-d293-5435-9ab6-4eeea15861de'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC464', 'Electronic Packaging', 'department', 'Not stated', 'B.Tech', FALSE, NULL),
  ('20d0d97b-da8d-5db0-9339-a0f989ad8fb5'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'EC466', 'RF Circuits', 'department', 'Not stated', 'B.Tech', FALSE, NULL),
  ('ac19ee98-1d54-5062-a099-388de81ff881'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE10', 'Microwave Integrated Circuits', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c9a1c36f-6171-50da-850a-15780aa719ba'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE11', 'RF MEMS Circuit', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e0aab03e-8d36-5721-99bd-9a0e89ce5159'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE12', 'High Speed System Design', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3d42355f-43d6-528d-974c-f95d604ed8ff'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE13', 'Digital Speech Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('cf89891b-ef5c-5da9-a7b5-8a361a7c0287'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE14', 'Digital Image Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('d27bbec2-80da-5a19-b4d3-cbf296288328'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE15', 'Pattern Recognition', 'open', NULL, NULL, FALSE, 'Offline'),
  ('2cfa1d6b-48d8-562b-b080-32b801254924'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE16', 'Computer Architecture and Organization', 'open', NULL, NULL, FALSE, 'Offline'),
  ('a2612ccb-768c-50e8-9be6-040cd3e730c9'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE17', 'Operating Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('f280c057-37d0-55f2-8cd5-5c9805de41e9'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE18', 'Wireless Sensor Networks', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e8565fb3-b394-5e80-8c44-d1b3c5ec8159'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE19', 'ARM System Architecture', 'open', NULL, NULL, FALSE, 'Offline'),
  ('56648baf-2ec1-5dcc-bbdc-152572f32ce1'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE20', 'Low Power VLSI Circuits', 'open', NULL, NULL, FALSE, 'Offline'),
  ('f5de0932-44da-5eed-ae14-a75acc530f22'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE21', 'Computer Vision and Machine Learning', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3b7261c6-0845-5f77-aecd-32ee777d0e10'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE22', 'Text Data Mining', 'open', NULL, NULL, FALSE, 'Offline'),
  ('187f2e12-471f-5092-a9d5-56dea4e9fffd'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE23', 'Internet of Things', 'open', NULL, NULL, FALSE, 'Offline'),
  ('b3856847-727b-5a70-a86c-07a8149d0443'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE76', 'Computer Vision', 'open', NULL, NULL, FALSE, 'Offline'),
  ('370557af-d76f-5ac4-9e8d-3decb5aa509f'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE77', 'Natural Language Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('9f61f6ea-50e1-5b57-b693-044de4bc33d9'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE78', 'Optimization Methods in Machine Learning', 'open', NULL, NULL, FALSE, 'Offline'),
  ('189b5804-b28a-5fb0-a0d3-263cdaf30956'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE79', 'Hardware for Deep Learning', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3939de8e-4a24-5ba3-9fbe-701001bec4ff'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'ECOE80', 'Image and Video Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c064235a-4899-5122-a095-f6de310db456'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'IC451', 'Automotive Control Systems', 'department', 'Not stated', 'B.Tech', FALSE, NULL),
  ('aa913416-bf67-553d-9956-3cbe7de9f3f1'::UUID, 'a3ba83a4-d5e3-53a0-840e-811b2e6a6163'::UUID, 'ECE', 'IC453', 'Virtual Instrumentation', 'department', 'VII', 'B.Tech', FALSE, NULL),
  ('19bb1401-b53f-5dc3-8835-f3001989bb73'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EC354', 'Analog Electronic Circuits', 'department', 'Elective I', 'B.Tech', TRUE, NULL),
  ('cb7473ba-e334-5ef9-9962-dfc684eedc14'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EC453', 'Digital Image Processing', 'department', 'Electives II & III', 'B.Tech', TRUE, NULL),
  ('871073c5-cabd-57ad-a109-67186d74101a'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EC454', 'Display Systems', 'department', 'Electives IV & V', 'B.Tech', TRUE, NULL),
  ('580d8471-31cc-505e-a446-e7f4d81278a3'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE354', 'Computer Architecture', 'department', 'Elective I', 'B.Tech', TRUE, NULL),
  ('69a786d6-5c11-5b37-829f-336a3c9bda91'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE356', 'Digital Signal Processing', 'department', 'Elective I', 'B.Tech', TRUE, NULL),
  ('901594a0-b659-51f7-9eb3-3dd8ebf27b48'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE451', 'Computer Networks', 'department', 'Electives II & III', 'B.Tech', TRUE, NULL),
  ('db424edc-4e63-57e1-bad4-66f38eb2d668'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE453', 'Fuzzy Systems and Genetic Algorithms', 'department', 'Electives II & III', 'B.Tech', TRUE, NULL),
  ('51bf5881-a16f-52e2-b958-0a31859512df'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE454', 'Solid State Drives', 'department', 'Electives IV & V', 'B.Tech', TRUE, NULL),
  ('c9b02380-9f7c-586f-86b1-abe7424a6cbe'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE455', 'Design with PIC Microcontrollers', 'department', 'Electives II & III', 'B.Tech', TRUE, NULL),
  ('6eb7d89a-c1fd-58cf-b035-70d91f603d1c'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EE456', 'Artificial Neural Networks', 'department', 'Electives IV & V', 'B.Tech', TRUE, NULL),
  ('7ca3c212-d6f5-5ae7-831a-2e480da34498'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE10', 'Electrical Safety', 'open', NULL, NULL, FALSE, 'Offline'),
  ('088bf663-1102-5248-b1fc-f5a8c8b68321'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE11', 'Fuzzy Systems and Genetic Algorithms', 'open', NULL, NULL, FALSE, 'Offline'),
  ('f2aac48b-464d-5f22-887b-6eb634d9f8c9'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE12', 'Artificial Neural Networks', 'open', NULL, NULL, FALSE, 'Offline'),
  ('1d0dc0ac-857c-5366-8cef-9f6d6680ac6d'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE13', 'Modern Control Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('5386b564-c6ff-5b5a-a891-4b85735a090a'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE14', 'Digital Control Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c8151347-04d6-5c82-af3b-f773cb230b79'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE15', 'Electric Vehicle Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('f43a906f-1765-5f85-bcda-bd570e15ad1d'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE16', 'Basics of Electrical Circuits', 'open', NULL, NULL, FALSE, 'Offline'),
  ('1aab5a21-617d-5b84-a840-7b9e4194b94c'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE17', 'Electrical Machines', 'open', NULL, NULL, FALSE, 'Offline'),
  ('8c44062b-ff35-5ac6-afa9-5fa85cde8e1d'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE18', 'Control Systems Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c67c9ecc-6251-5efd-9198-4df56631f628'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE19', 'Analog and Digital Electronics', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3ad1ecef-d87e-5032-b509-540daaf0eaed'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE20', 'Power Electronic Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('aa2a07c2-0852-5801-8c89-96530d9b90a2'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE21', 'Power Systems Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4f6aaea1-f9f8-5beb-9ee0-7d8bb196eae8'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE22', 'Electric Power Utilization', 'open', NULL, NULL, FALSE, 'Offline'),
  ('cea0e196-bfe6-59f6-9fd6-d71697796aef'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE23', 'Renewable Power Generation Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('8305c572-1c18-58ad-9999-1233e4dbe967'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE24', 'Design Thinking', 'open', NULL, NULL, FALSE, 'Offline'),
  ('c398fea3-e1a6-5916-a948-718e1daeb945'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE25', 'Optimal and Robust Control', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ff5fe4aa-455b-568e-9c77-a4d9e0e8b528'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE26', 'Robotics', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ad119c1a-3d67-590c-b7d3-b37e917d5495'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE27', 'Battery Management Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('0fc241a3-7cac-5742-9cba-bf02a11a8b05'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'EEOE28', 'Electronic System Design', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ad9f3407-4720-5d6b-81ed-a84887d3c35d'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'IC451', 'Embedded Systems and RTOS', 'department', 'Electives II & III', 'B.Tech', TRUE, NULL),
  ('45fdd401-8ccd-5134-ad6d-f209d004c34c'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'IC456', 'Fault Detection and Diagnosis', 'department', 'Electives IV & V', 'B.Tech', TRUE, NULL),
  ('52a7b389-7368-567e-87e1-91594d6daa07'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'MB494', 'Financial Management', 'department', 'Electives IV & V', 'B.Tech', TRUE, NULL),
  ('393c6ee8-33ab-54d8-9a44-1bedd5eefd4f'::UUID, '28ef8e5c-7ed4-55e0-a38a-12da9dcd22ae'::UUID, 'EEE', 'PH352', 'Nano Science and Nano Technology', 'department', 'Electives II & III', 'B.Tech', TRUE, NULL),
  ('79aa4adf-7280-569f-b173-372e63d97b93'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE11', 'Biomedical Signal Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('7c1054cb-4d0c-58b7-ad58-e732d4a2130c'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE12', 'Micro Electro Mechanical Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4243b07e-209e-5714-aaa7-7d879f35d401'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE13', 'Measurement and Control', 'open', NULL, NULL, FALSE, 'Offline'),
  ('5677d872-5476-542a-aaaa-0bccf93f95ec'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE14', 'Industrial Measurements', 'open', NULL, NULL, FALSE, 'Offline'),
  ('edba3d59-4aee-5061-9d8b-af437cec11fc'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE15', 'Virtual Instrument Design', 'open', NULL, NULL, FALSE, 'Offline'),
  ('bd8ad075-886b-5b0a-95fb-900ca0eb4437'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE16', 'Neural Networks and Fuzzy Logic', 'open', NULL, NULL, FALSE, 'Offline'),
  ('140b4741-059d-55c0-89ff-799959e3927f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE17', 'Network Control Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('af43984f-20bb-56b4-adf8-0687da788d5f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE18', 'Control Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('df4bb773-9e0f-5167-8be2-3c9f966f2be4'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE19', 'Energy Harvesting Techniques', 'open', NULL, NULL, FALSE, 'Offline'),
  ('98523249-5d3f-550b-879f-a08bb5173937'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE20', 'Smart Materials and Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('651b30f8-c6c1-5e3c-86b0-d3773b02196e'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE21', 'Product Design and Development (Theory and Practice)', 'open', NULL, NULL, FALSE, 'Offline'),
  ('71ccc8c1-b8d3-5294-9ee5-2341a73924db'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE22', 'Medical Imaging Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('abcc5b7b-6307-5233-80bd-056215c52807'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE23', 'Building Automation', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4754c44f-ad09-5912-bf9b-cede97c3478d'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE24', 'Biomedical Instrumentation', 'open', NULL, NULL, FALSE, 'Offline'),
  ('b8fa967c-bb1c-5863-b297-e11a4348258a'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE51', 'Laser: Fundamentals and Applications', 'open', NULL, NULL, FALSE, 'Online'),
  ('870b0f52-aade-5c06-bf9a-d8dd3cd6ab44'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE52', 'Data Analytics using Python', 'open', NULL, NULL, FALSE, 'Online'),
  ('a5acd357-f2fe-5192-932d-a5ae0e032e6b'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE53', 'Deep Learning', 'open', NULL, NULL, FALSE, 'Online'),
  ('5f54d145-688a-5a3d-8b32-a5c91728805b'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE54', 'Introduction to Internet of Things', 'open', NULL, NULL, FALSE, 'Online'),
  ('cea7d466-d11a-5494-9b50-523203ceb002'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE55', 'Programming, Data Structures and Algorithms Using Python', 'open', NULL, NULL, FALSE, 'Online'),
  ('88f36b73-ab85-58e5-96cc-ee9b70e27f37'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE56', 'Introduction to Machine Learning', 'open', NULL, NULL, FALSE, 'Online'),
  ('422ca198-9ae4-5534-bd20-abee2dc89830'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE57', 'Introduction to Robotics', 'open', NULL, NULL, FALSE, 'Online'),
  ('4952ff62-84c9-5a03-8e6e-15c19c05fc37'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE58', 'Design, Technology and Innovation', 'open', NULL, NULL, FALSE, 'Online'),
  ('289888d1-fcdd-5c4b-bea3-111da84620c7'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE59', 'Fabrication Techniques for MEMS-based Sensors: Clinical Perspective', 'open', NULL, NULL, FALSE, 'Online'),
  ('b853722c-011b-5894-a77a-6b7fd9dfb8d4'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE60', 'Electronics Equipment Integration and Prototype Building', 'open', NULL, NULL, FALSE, 'Online'),
  ('ccc76084-ee98-572a-8cdc-38886281a479'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE61', 'Embedded System Design with ARM', 'open', NULL, NULL, FALSE, 'Online'),
  ('cede10f4-33c7-5937-b672-ff86bbf953e0'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE62', 'Fiber Optics', 'open', NULL, NULL, FALSE, 'Online'),
  ('2c1a9f20-4f12-52ab-a883-70537bc84ad7'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE63', 'Industrial Automation and Control', 'open', NULL, NULL, FALSE, 'Online'),
  ('49508d02-2498-53b7-9541-a5c631b8a559'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE64', 'Process Control - Design, Analysis and Assessment', 'open', NULL, NULL, FALSE, 'Online'),
  ('a4eebbb1-3f9b-5cfa-bf60-20301bdba85d'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE65', 'Robotics and Control: Theory and Practice', 'open', NULL, NULL, FALSE, 'Online'),
  ('33a8dca0-e380-5c2a-b3bc-0ac650c6f8e3'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE66', 'Introductory Neuroscience and Neuro-Instrumentation', 'open', NULL, NULL, FALSE, 'Online'),
  ('6cb4adec-0dfd-5a0e-ac07-1eb19193479a'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE67', 'Innovation, Business Models and Entrepreneurship', 'open', NULL, NULL, FALSE, 'Online'),
  ('78b3c3fc-a5bd-5d02-901f-93a68fd315f8'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE68', 'Robotics', 'open', NULL, NULL, FALSE, 'Online'),
  ('8f403452-b290-5a60-bb8b-be381d832d45'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE69', 'Automation in Manufacturing', 'open', NULL, NULL, FALSE, 'Online'),
  ('dba2083b-64f2-59ef-a1b6-0ffb2aa945b6'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE70', 'BioMEMS and Microfluidics', 'open', NULL, NULL, FALSE, 'Online'),
  ('0ec9ea42-1205-53b8-bc63-0ab41276ed66'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE71', 'Applied Linear Algebra for Signal Processing, Data Analytics and Machine Learning', 'open', NULL, NULL, FALSE, 'Online'),
  ('6ed220de-0a61-52ff-9ee3-1c147498b6f5'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE72', 'Reinforcement Learning', 'open', NULL, NULL, FALSE, 'Online'),
  ('48ce3e6b-6225-5f2c-979c-8449fd710024'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE73', 'Op-Amp Practical Applications: Design, Simulation, and Implementation', 'open', NULL, NULL, FALSE, 'Online'),
  ('0ddc6b1a-c420-5991-871b-878d28546302'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE74', 'Introduction to Fuzzy Set Theory, Arithmetic and Logic', 'open', NULL, NULL, FALSE, 'Online'),
  ('2bc4a051-b007-523e-9a12-e6c3f7172871'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE75', 'Robotics: Basics and Selected Advanced Concepts', 'open', NULL, NULL, FALSE, 'Online'),
  ('e565c57b-67da-5da6-8bba-822d0dccb1c7'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE76', 'Sensors and Actuators', 'open', NULL, NULL, FALSE, 'Online'),
  ('004676e1-c39f-59f0-89c2-535a07b56617'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICOE77', 'Model Predictive Control: Theory and Applications', 'open', NULL, NULL, FALSE, 'Online'),
  ('c7a6a507-8d2c-520f-82b4-da044daa1008'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE11', 'Biomedical Instrumentation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e45cad0d-d074-5a4d-8cc2-b735ad8463c0'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE12', 'Biomedical Signal Processing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('a379c517-fed9-537a-a416-6327c561a3a2'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE13', 'Digital Image Processing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('28777108-662e-5a1c-b159-05c9475fc7ea'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE14', 'Medical Imaging Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('c267e27e-0b95-5a19-bf6b-12d27ba3fedd'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE15', 'Medical Diagnostic and Therapeutic Instrumentation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('86358ec5-eed9-5d05-83b1-5e7bf0978ed0'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE16', 'Assistive Devices', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e1816e7f-d043-5afe-943e-0041f1771f15'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE17', 'Instrumentation Practices in Industries', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('bc7b4094-7f5e-5725-b851-33fb59372a8c'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE18', 'Digital Control Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b0a3c9df-24c6-51b4-95ee-96b6c4a49a58'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE19', 'Neural Networks and Fuzzy Logic', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('3a5d7730-d654-52b3-a73d-14e5c6fc1909'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE20', 'Computational Techniques in Control Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('03b035ea-923f-5ff4-a3d1-4e009a2f9292'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE21', 'Network Control Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('9737b1e8-b585-506e-b174-0d8389504fb0'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE22', 'Industrial Data Communication', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('838d0481-4fdf-5c3e-ad18-d35270cb980c'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE23', 'Internet of Things System Design', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b3b10979-4fa6-527a-b48c-8173cc44cb8f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE24', 'Robotics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('6fcb58c0-7054-58ac-9362-1868dd21948c'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE25', 'Cyber Security for Industrial Automation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('440c4da6-75b5-51c7-9866-cfd7e6b3b0a8'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE26', 'Real-Time Embedded Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('dca8158c-c0e2-5012-bf8d-4702f48ba9bd'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE27', 'Optical Instrumentation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('918e5421-e29f-574f-97e2-77b9afb19e3e'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE28', 'Measurement Data Analysis', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('6372ffca-8dd1-5102-a00e-7dad9771aa8b'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE29', 'Micro Electro Mechanical Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f61e67fd-ca90-55b3-8782-2b6dbc19ecb2'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE30', 'Automotive Instrumentation and Control', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('525a1449-0332-5a8b-8b12-c93a479df920'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE31', 'Instrumentation and Control for Power Plant', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b07e9ef2-3e4d-5192-85f8-4f01a17459aa'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE32', 'Instrumentation and Control for Petrochemical Industries', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('fb603ba0-c835-52e6-8281-0211a5ce805f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE33', 'Instrumentation and Control for Paper Industries', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2a008675-a066-50b8-a2a2-2c6d780ff8f7'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE34', 'Instrumentation for Agricultural and Food Processing Industries', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('0312de90-94e5-5a65-a0e7-ee40d646f181'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE35', 'Piping and Instrumentation Diagrams', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('4e0de8f3-b419-5a29-bf5f-0225ad07319f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE36', 'Communication and Networking in Industrial Automation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('8bbcba56-d607-5b83-932b-a8cd5a27ad59'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE37', 'Building Automation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('0a252476-f144-50e0-8941-f78499ac9985'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE38', 'Nonlinear Control', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('3743e336-9be0-5edc-9c1f-a4b77378dcd0'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE39', 'System Identification', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('27cce5c0-c964-5265-b0ae-0b914afd8e29'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE40', 'Fault Detection and Diagnosis', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('189b6b9a-d7ea-57d9-8d54-266ca36a3428'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE41', 'Process Modeling and Optimization', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('05c66745-d4fa-5b0c-a8a4-9b01949901e3'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE42', 'Control System Components', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('1b1efc33-9d12-5f07-a65b-aac952d7885e'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE43', 'Power Electronics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('49338bc0-5169-5a31-803e-8c854bb40a88'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE44', 'Industrial Electric Drives', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('d2d1074d-ed09-5b3c-9d41-961c53b09cf1'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE45', 'Smart and Wireless Instrumentation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f383877d-07e1-53c8-ad13-00c3d82140ab'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE46', 'Principles of Communication Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('8fbd0008-3602-55cd-b739-f9fe4fe70c86'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE47', 'Multi Sensor Data Fusion', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f3ad84cf-d616-5a49-884e-43f24866a031'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE48', 'Energy Harvesting Techniques', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('1fb2fc97-1b70-5620-8f3e-f67996adcc70'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE49', 'Smart Materials and Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('0b7e4d6c-de92-5bd2-a9c6-e898096075e3'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE50', 'Hydraulics and Pneumatics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('38097798-9dd5-5bee-943d-c3a9219d9d26'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE51', 'Engineering Mechanics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('efba9516-0def-5a61-b487-a1f4e817303c'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE52', 'Software Design Tools for Sensing and Control', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b9dd4607-a61b-52a4-a7b0-abd328067f4f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE53', 'Numerical Methods', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('d92b6c7a-14c7-5f1f-a28a-5045ab7721ea'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE54', 'Analytical Instrumentation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('41ac5178-3e3d-51a7-b8a8-4883fc7544e1'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE55', 'Data Structures and Algorithms', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e3084187-9550-54a4-9eaf-cf28c8b77c92'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE56', 'Nuclear Instrumentation', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('cb1d3a96-3b6c-5ace-bc08-bd531e2a4fde'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE57', 'Condition Monitoring', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('26126b49-ec7e-5f50-b490-b8e8987c7314'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE58', 'Safety Instrumented System', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('419df4ee-930a-5c50-9c8c-b8aa0c40d1b3'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE59', 'Modern Optimization Techniques and Algorithms', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e351a10f-ade4-5ef3-ba99-628307a399a3'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE60', 'Robot Dynamics and Control', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('04343f10-4e89-5f1e-9153-b4b1dc055542'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE61', 'CMOS Analog IC Design', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('74c15856-478f-5904-8282-4c7fbe96d59d'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE62', 'Sensor Interface Design', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('3bbece33-5f2f-527b-9380-a5bda328f03b'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE63', 'Artificial Intelligence in Instrumentation and Measurement', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('1e740b1a-29d6-5052-9d09-cbce42e746d8'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE64', 'Thermodynamics and Fluid Mechanics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('70eb1a39-2714-5679-8dfe-8b7c24a2a39f'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE65', 'Design and Applications of Sensors and Transducers', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2fe3c575-8316-56b7-b886-196decf421b1'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE66', 'Design of Instrumentation Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('1495d7f7-8acc-5e08-bf1e-84501d24f823'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE67', 'Design of Micro Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('e799ec93-2421-5a23-bbf6-59860c4f3a35'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE68', 'Design of Control Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('d3b4820e-2b03-5b1f-87b8-4154b7d8716a'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE69', 'Advanced Process Control Methods', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('f13be674-4760-5d47-affe-96d5eca3e07d'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE70', 'Robust and Optimal Control Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b2866f3d-8519-5b24-b914-619e57cc3e82'::UUID, 'e7ce597f-87c3-5dd0-8da3-843a90668d13'::UUID, 'ICE', 'ICPE71', 'Design of Sensors Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('7ff02d13-90ff-59f7-92b7-3d0decaf306d'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'HM401', 'Corporate Communications (or an elective from another department)', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('b413babb-c2ce-5a86-af07-dc353ca7621d'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME351', 'Finite Element Method', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('0c0ccf8d-32e7-5d6d-85e4-8e67e72bf7cc'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME352', 'Advanced IC Engines', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('ae903ff6-c43f-539d-8975-40147c39e2f3'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME453', 'Industrial Safety', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('a2c3420c-aa4b-56df-a427-f550e073c61f'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME454', 'Optimization in Engineering Design', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('68424ef7-4da7-54a0-8bbb-60df0af14d8e'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME455', 'Computational Fluid Dynamics', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('0e6ea63b-9c13-5831-97d5-e179f8d33256'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME456', 'Design of Gears and Cams', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('0fd1c178-5a8a-55f4-9d88-479424d0f42e'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME457', 'Industrial Robotics', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('6bb0874a-44a8-5e26-91ce-cfe2a6256301'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME458', 'Combustion Engineering', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('d9f02c21-992d-5473-8dc2-ecdb373579f9'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME459', 'Dynamics of Machinery', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('f6661d98-5425-5577-9529-2c18f5eeff88'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'ME460', 'Renewable Energy', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('1f5432f6-fc27-534f-9edd-4f9aa85233b6'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE10', 'Smart Materials and Structures', 'open', NULL, NULL, FALSE, 'Offline'),
  ('0d7ee965-04b1-53e2-a73c-c16eb3bc3e3c'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE11', 'Optimization in Engineering Design', 'open', NULL, NULL, FALSE, 'Offline'),
  ('1ca405e8-6a36-51ad-8da5-6b8a2236e1b0'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE12', 'Energy Conservation and Management', 'open', NULL, NULL, FALSE, 'Offline'),
  ('acd74f01-f4af-5866-9a6b-43a524906ea3'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE13', 'Energy Storage Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4201226e-9ea0-51ab-ab4d-792a3ea2af70'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE14', 'Low Temperature Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('46f3004c-bd08-5d70-b3ab-f1625e9ba4c8'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE15', 'Waste to Energy Conversion Techniques', 'open', NULL, NULL, FALSE, 'Offline'),
  ('50c6586f-1785-5668-b097-f80e831f4223'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE16', 'Non-Destructive Testing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('24e5afa5-1838-553b-81fc-c5521311f323'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE17', 'Pollution and Control', 'open', NULL, NULL, FALSE, 'Offline'),
  ('a2f522e0-bb28-5370-87e4-288ab28082ad'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE18', 'Welding Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('9c29bd4f-bd83-5782-9d06-98e3e47df220'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE19', 'Finite Element Method for Engineers', 'open', NULL, NULL, FALSE, 'Offline'),
  ('58aad694-dddd-5f21-acc5-c1a5b4940e06'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE20', 'Computational Methods in Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('898db796-d281-5c7d-b59d-5f8f77d02729'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE21', 'Elementary Continuum Mechanics', 'open', NULL, NULL, FALSE, 'Offline'),
  ('7b4c25b3-d00b-5d42-a9a1-f42aa01a261a'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE22', 'Modern Automotive Technology', 'open', NULL, NULL, FALSE, 'Offline'),
  ('3399a8af-2f9b-5231-8a7e-96982fa1c212'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE23', 'Hydrogen - Production, Handling and Storage', 'open', NULL, NULL, FALSE, 'Offline'),
  ('83e6aadb-624d-5859-86e6-1a818b96c8f7'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MEOE24', 'Engineering Product Realization', 'open', NULL, NULL, FALSE, 'Offline'),
  ('5ca16809-43bb-58a5-8fda-ee7a3442f2b8'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'MT471', 'Welding Engineering', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('1f4a8443-150f-5c90-b4d0-6f2a1feda46d'::UUID, '81419f1e-b1d0-5228-84a5-5a8a70627ec1'::UUID, 'MECH', 'PR471', 'Advanced Machining Processes (or an elective from another department)', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('a71dd357-c75b-5d2c-ba7a-3511c596cc08'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'ME452', 'Finite Element Methods', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('3bf11d2b-71dd-542f-b598-051589cbfc1b'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'ME453', 'Industrial Safety', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('55efc04c-8e25-51dc-b690-2d63b7cef581'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT352', 'Special Steels and Cast Irons', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('350d6cbf-aad5-5bf7-92c4-8805ae4fd58c'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT354', 'Design and Selection of Materials', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('2da9086d-36c8-5ba6-aff3-11e13a8356ae'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT356', 'Special Casting Techniques', 'department', 'VI', 'B.Tech', TRUE, NULL),
  ('30933236-f18b-566c-85d3-671955ee6866'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT451', 'Surface Engineering', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('fdf23741-d914-50e5-a940-68bf2c5871e9'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT452', 'High Temperature Materials', 'department', 'Not stated', 'B.Tech', TRUE, NULL),
  ('9659b92e-2de5-53d0-b9c4-359f03d3c138'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT453', 'Process Modeling and Applications', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('e5634a7e-96e9-5d4a-a88c-d0ff0d4b5bdf'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT455', 'Special Topics in Metal Forming', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('3d901b21-0542-5578-bdd9-621b01076b21'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT456', 'Ceramic Processing', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('b3bd2ecd-3390-52ae-852c-4359b1592414'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT457', 'Nano Materials and Applications', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('6edf042e-b333-5af4-b8a0-9e94f47f3a8c'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT458', 'Introduction to Quality Management (Global)', 'department', 'Not stated', 'B.Tech', TRUE, NULL),
  ('7a25b88a-4182-5784-a6fa-e711a9e09111'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MT466', 'Welding Metallurgy', 'department', 'Not stated', 'B.Tech', TRUE, NULL),
  ('31061b7b-c7a6-5a19-8ee7-ee6bfc068fe3'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE11', 'Nanomaterials and Applications', 'open', NULL, NULL, FALSE, 'Offline'),
  ('a1eb59c6-6239-5b7f-8088-625f624b261b'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE12', 'Mathematical Techniques in Materials Research', 'open', NULL, NULL, FALSE, 'Offline'),
  ('8277bf3e-f0a8-5375-8e11-48cf7ebf9dfe'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE13', 'Design and Selection of Materials', 'open', NULL, NULL, FALSE, 'Offline'),
  ('43238aa5-4b0c-53ef-a291-cca34460bf89'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE14', 'New Product Development', 'open', NULL, NULL, FALSE, 'Offline'),
  ('11b25420-5d63-5bf9-beef-07fd0ca059dd'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE15', 'Introduction to Quality Management', 'open', NULL, NULL, FALSE, 'Offline'),
  ('46fe0a17-0ab9-5454-90f6-b96fc54424ce'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE16', 'Surface Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('538d68b9-d6f4-5aa6-ba42-0f7584e955ca'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE17', 'Process Modelling and Applications', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4cf86761-b81d-531f-938a-22f780dba985'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE18', 'Intellectual Property Rights', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4c307aeb-3ff8-56e9-bf5c-908f3ca8e9b8'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE19', 'Business and Entrepreneurship for Engineers', 'open', NULL, NULL, FALSE, 'Offline'),
  ('a839467f-30cb-576e-9384-916e987c7906'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE20', 'History of Metals and Alloys', 'open', NULL, NULL, FALSE, 'Offline'),
  ('1154ff7f-e7bf-5273-962a-a9b0e73a5d28'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE21', 'Artificial Intelligence in Materials Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('2e32b34f-b215-5226-a3ae-b27ee71b5c04'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE22', 'Materials in Indian Medicines', 'open', NULL, NULL, FALSE, 'Offline'),
  ('e60b7c56-fe9c-53f8-8e03-8f353c91c6c4'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'MTOE23', 'Semiconductors Manufacturing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('d77f3372-4c14-556b-be9d-2afabe90db24'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'PR451', 'New Trends in Manufacturing', 'department', 'VII', 'B.Tech', TRUE, NULL),
  ('c9a7e5d8-92aa-57b7-ae0e-09028638f895'::UUID, '8af640cf-2e0e-55ef-ae77-0472a3dbdb56'::UUID, 'META', 'PR460', 'Project Management', 'department', 'VIII', 'B.Tech', TRUE, NULL),
  ('f4a56db8-404a-55d2-a967-0a1b38afc7ec'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE10', 'Operations Management', 'open', NULL, NULL, FALSE, 'Offline'),
  ('467dc272-c53f-51a5-ae91-ff1333e93c93'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE11', 'Project Management', 'open', NULL, NULL, FALSE, 'Offline'),
  ('8dd4994a-b9eb-5352-8ddb-dfd4dcda2512'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE12', 'Value Engineering', 'open', NULL, NULL, FALSE, 'Offline'),
  ('49de4ed4-6653-5758-a5be-5936043428a8'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE13', 'Artificial Intelligence and Expert Systems', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4959b22b-6331-5aff-a7de-5031c7df4966'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE14', 'Processing and Manufacturing of... (title truncated in source)', 'open', NULL, NULL, FALSE, 'Offline'),
  ('760cf4ef-d7ea-5dcb-b742-6dcce1dabe40'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE15', 'Finite Element Methods for Engineers', 'open', NULL, NULL, FALSE, 'Offline'),
  ('74fa32b6-f867-582e-a541-3c65f813f5a1'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE16', 'Laser Materials Processing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('0e3969ec-6395-5924-b234-e89203ffe545'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE17', 'Digital Manufacturing for Industry 4.0', 'open', NULL, NULL, FALSE, 'Offline'),
  ('ceee1ae2-4cb9-5e10-8baa-465ad9b10e3b'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE18', 'Micro and Nano Manufacturing Processes', 'open', NULL, NULL, FALSE, 'Offline'),
  ('5c21978b-298f-55b4-972e-990053119b17'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE19', 'Sustainability in Manufacturing Processes', 'open', NULL, NULL, FALSE, 'Offline'),
  ('9e8c3067-07b8-5c84-b149-82579bb80fed'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE20', 'Green Material Joining and Forming', 'open', NULL, NULL, FALSE, 'Offline'),
  ('43bcf9f2-a08d-568b-b166-60b407296304'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PROE21', 'Automobile Component Manufacturing', 'open', NULL, NULL, FALSE, 'Offline'),
  ('4f065686-e619-5b32-9a54-e8f03da39f86'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE10', 'Rapid Product Development', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('351589c0-6705-5957-ad80-9fe609392ad4'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE11', 'Product Development Strategies', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('65b8299f-70c8-5035-a58c-36e063432ad8'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE12', 'Design for Manufacture and Assembly', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('7b6b6c0b-5e85-5a6b-9882-4390448b9db8'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE13', 'Finite Element Methods for Engineers', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('d0319599-482b-5a4d-bf93-3e5426cc1762'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE14', 'Concepts of Engineering Design', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('ccbee251-24cb-5a43-88af-b9b6e96d4d57'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE15', 'Engineering Optimization', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('1febdf1a-063c-5106-9940-063f9c469649'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE16', 'Computational Fluid Dynamics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('8ceb7353-bf38-5d1f-a461-ee328582ec19'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE17', 'Experimental Stress Analysis', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('cef7c0b5-4298-52cc-8a54-0e099cb4dac2'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE18', 'Supply Chain Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('da4f536b-57f3-55a7-b6b5-45ab1da473f3'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE19', 'Plant Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('28190bf3-7a93-5244-945b-d765805c0451'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE20', 'Design and Analysis of Experiments', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('968a6b64-0302-5e8d-bc5e-3e57c7afb37b'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE21', 'Lean Manufacturing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('9008c370-beaf-536d-b417-b0677bf13244'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE22', 'Material Handling and Storage', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('209b85d3-4dbc-5326-bc75-af3ff2b3c56f'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE23', 'Sustainable Manufacturing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('4844185f-df12-5131-94c3-a82b55d42747'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE24', 'Industry 4.0', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('cd84855e-a1db-5341-a941-499f5d173c78'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE25', 'Integrated Materials Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('b83fde90-7f68-5e97-b16d-1b386679d02a'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE26', 'Agile Manufacturing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('14aaeb77-82f0-581f-9192-fb7f2484d9a7'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE27', 'Industrial Robotics', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('9d534d7e-27a9-5ceb-a6dd-306a81ba6bf2'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE28', 'Unconventional Machining Processes', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('88d47fc8-6d3a-5d5d-aec8-ee8ae0175608'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE29', 'Precision Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('3e2e7536-308a-5c95-ad3e-a4ab67acb0ed'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE30', 'Manufacturing of Composite Materials', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('60496b4a-eb3f-5ea5-8ece-fcabb7cfda4a'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE31', 'Machine Tool Technology', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('788fb2d9-6dad-5316-a037-754582ca53e9'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE32', 'Non Destructive Testing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('a2acf455-f5b9-50b7-a157-6a5e14a06b51'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE33', 'Surface Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('17ef944e-7668-59e4-bb5f-8e810039d0ed'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE34', 'Processing of Polymeric Composites', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('8b609731-3f91-5a40-ad15-322e91e0b77f'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE35', 'Introduction to Friction Composites', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('62aeac1c-588d-5738-b8b3-53ff1da75cca'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE36', 'Work Design and Facilities Planning', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2c80afac-f59c-58a6-9871-2e153fd76677'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE37', 'Reliability and Maintenance Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('74805306-a6df-58d4-a1f3-4b5c6458cdee'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE38', 'Noise and Vibration Analysis', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('cec602fa-157a-50e8-91d8-4560bc97f3c1'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE39', 'Data Analytics for Production Engineering', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2136a3a8-f094-5652-8f5d-d178f913047a'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE40', 'Numerical Methods for Engineers', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('2a97987f-4f1c-572c-b254-2bcf57965377'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE41', 'Product and Service Life Cycle Management', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('27280b94-a6d6-54f0-9ce6-580d18ce7084'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE42', 'Laser Micromachining', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('3bb161d0-0acd-53ae-8627-70b5abd22724'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE43', 'Strategic Design for Additive Manufacturing', 'department', 'Not fixed', 'B.Tech', TRUE, NULL),
  ('4348459c-5b24-53c1-93e8-25c84d85b763'::UUID, '372eaff8-b7ec-5b5c-9889-b94a6d7136c1'::UUID, 'PROD', 'PRPE44', 'Control Systems', 'department', 'Not fixed', 'B.Tech', TRUE, NULL);

-- 3. Snapshot existing teaching_methods (7 rows) and private.internal_secrets COUNT ONLY.
INSERT INTO _cp_cs_pre_teaching_methods (id, name)
SELECT id, name
FROM public.teaching_methods;

INSERT INTO _cp_cs_pre_metrics (metric_name, metric_value)
VALUES
  ('departments', (SELECT COUNT(*) FROM public.departments)),
  ('courses', (SELECT COUNT(*) FROM public.courses)),
  ('teaching_methods', (SELECT COUNT(*) FROM _cp_cs_pre_teaching_methods)),
  ('reviews', (SELECT COUNT(*) FROM public.reviews)),
  ('review_teaching_methods', (SELECT COUNT(*) FROM public.review_teaching_methods)),
  ('course_ai_summaries', (SELECT COUNT(*) FROM public.course_ai_summaries)),
  ('private_internal_secrets_count', (SELECT COUNT(*) FROM private.internal_secrets));

-- 4. Pre-flight validation assertions (staging, schema safety, baseline, teaching_methods).
DO $$
DECLARE
  v_stage_depts BIGINT;
  v_stage_courses BIGINT;
  v_stage_dept_elec BIGINT;
  v_stage_open_elec BIGINT;
  v_stage_distinct_codes BIGINT;
  v_stage_repeated_codes BIGINT;
  v_stage_online BIGINT;
  v_stage_offline BIGINT;
  v_stage_not_fixed BIGINT;
  v_stage_not_stated BIGINT;
  v_stage_inf_true BIGINT;
  v_stage_inf_false_reg BIGINT;
  v_stage_inf_false_open BIGINT;
  v_stage_bad_dept BIGINT;
  v_stage_dup_pairs BIGINT;
  v_pre_depts BIGINT;
  v_pre_courses BIGINT;
  v_pre_tm BIGINT;
  v_pre_reviews BIGINT;
  v_pre_rtm BIGINT;
  v_pre_summaries BIGINT;
  v_tm_mismatch BIGINT;
  v_unexpected_fks TEXT;
  v_has_dept_unique BOOLEAN;
  v_has_composite_unique BOOLEAN;
  v_has_global_unique BOOLEAN;
  v_unexpected_depts TEXT;
BEGIN
  -- 4a. Staging counts & metadata distributions.
  SELECT COUNT(*) INTO v_stage_depts FROM _cp_cs_depts_stage;
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE elective_type = 'department'),
    COUNT(*) FILTER (WHERE elective_type = 'open'),
    COUNT(DISTINCT course_code),
    COUNT(*) FILTER (WHERE delivery_mode = 'Online'),
    COUNT(*) FILTER (WHERE delivery_mode = 'Offline'),
    COUNT(*) FILTER (WHERE semester = 'Not fixed'),
    COUNT(*) FILTER (WHERE semester = 'Not stated'),
    COUNT(*) FILTER (WHERE elective_type = 'department' AND programme_inferred = TRUE),
    COUNT(*) FILTER (WHERE elective_type = 'department' AND programme_inferred = FALSE),
    COUNT(*) FILTER (WHERE elective_type = 'open' AND programme_inferred = FALSE)
  INTO
    v_stage_courses, v_stage_dept_elec, v_stage_open_elec, v_stage_distinct_codes,
    v_stage_online, v_stage_offline, v_stage_not_fixed, v_stage_not_stated,
    v_stage_inf_true, v_stage_inf_false_reg, v_stage_inf_false_open
  FROM _cp_cs_courses_stage;

  SELECT COUNT(*) INTO v_stage_repeated_codes
  FROM (
    SELECT course_code
    FROM _cp_cs_courses_stage
    GROUP BY course_code
    HAVING COUNT(*) > 1
  ) AS rc;

  SELECT COUNT(*) INTO v_stage_dup_pairs
  FROM (
    SELECT department_id, course_code
    FROM _cp_cs_courses_stage
    GROUP BY department_id, course_code
    HAVING COUNT(*) > 1
  ) AS dp;

  SELECT COUNT(*) INTO v_stage_bad_dept
  FROM _cp_cs_courses_stage AS s
  WHERE NOT EXISTS (
    SELECT 1 FROM _cp_cs_depts_stage AS d
    WHERE d.id = s.department_id AND d.name = s.dept_code
  );

  IF v_stage_depts <> 10
     OR v_stage_courses <> 382
     OR v_stage_dept_elec <> 220
     OR v_stage_open_elec <> 162
     OR v_stage_distinct_codes <> 372
     OR v_stage_repeated_codes <> 10
     OR v_stage_dup_pairs <> 0
     OR v_stage_bad_dept <> 0
     OR v_stage_online <> 33
     OR v_stage_offline <> 129
     OR v_stage_not_fixed <> 144
     OR v_stage_not_stated <> 14
     OR v_stage_inf_true <> 201
     OR v_stage_inf_false_reg <> 19
     OR v_stage_inf_false_open <> 162 THEN
    RAISE EXCEPTION 'FAIL [Pre-flight staging]: depts=%, courses=%, dept_elec=%, open_elec=%, distinct_codes=%, repeated_codes=%, dup_pairs=%, bad_dept=%, online=%, offline=%, not_fixed=%, not_stated=%, inf_true=%, inf_false_reg=%, inf_false_open=%',
      v_stage_depts, v_stage_courses, v_stage_dept_elec, v_stage_open_elec,
      v_stage_distinct_codes, v_stage_repeated_codes, v_stage_dup_pairs, v_stage_bad_dept,
      v_stage_online, v_stage_offline, v_stage_not_fixed, v_stage_not_stated,
      v_stage_inf_true, v_stage_inf_false_reg, v_stage_inf_false_open;
  END IF;

  -- 4b. Verify no unexpected external FK references target the six application tables.
  SELECT pg_catalog.string_agg(ref_nsp.nspname || '.' || ref_rel.relname || ' (' || con.conname || ')', ', ' ORDER BY ref_nsp.nspname, ref_rel.relname)
  INTO v_unexpected_fks
  FROM pg_catalog.pg_constraint AS con
  JOIN pg_catalog.pg_class AS ref_rel ON ref_rel.oid = con.conrelid
  JOIN pg_catalog.pg_namespace AS ref_nsp ON ref_nsp.oid = ref_rel.relnamespace
  JOIN pg_catalog.pg_class AS tgt_rel ON tgt_rel.oid = con.confrelid
  JOIN pg_catalog.pg_namespace AS tgt_nsp ON tgt_nsp.oid = tgt_rel.relnamespace
  WHERE con.contype = 'f'
    AND tgt_nsp.nspname = 'public'
    AND tgt_rel.relname IN ('departments', 'courses', 'teaching_methods', 'reviews', 'review_teaching_methods', 'course_ai_summaries')
    AND NOT (
      ref_nsp.nspname = 'public'
      AND ref_rel.relname IN ('departments', 'courses', 'teaching_methods', 'reviews', 'review_teaching_methods', 'course_ai_summaries')
    );

  IF v_unexpected_fks IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL [Pre-flight FKs]: unexpected referencing table(s) found: %', v_unexpected_fks;
  END IF;

  -- 4c. Verify required unique indexes remain intact and no global UNIQUE(course_code) exists.
  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
    WHERE nsp.nspname = 'public' AND tbl.relname = 'departments'
      AND idx.indisunique = TRUE AND idx.indisvalid = TRUE AND idx.indisready = TRUE
      AND idx.indexprs IS NULL AND idx.indpred IS NULL
      AND (SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord)
           FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_catalog.pg_attribute AS att ON att.attrelid = tbl.oid AND att.attnum = k.attnum
           WHERE k.ord <= idx.indnkeyatts) = ARRAY['name']::TEXT[]
  ) INTO v_has_dept_unique;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
    WHERE nsp.nspname = 'public' AND tbl.relname = 'courses'
      AND idx.indisunique = TRUE AND idx.indisprimary = FALSE
      AND idx.indisvalid = TRUE AND idx.indisready = TRUE
      AND idx.indexprs IS NULL AND idx.indpred IS NULL
      AND (SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY att.attname)
           FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_catalog.pg_attribute AS att ON att.attrelid = tbl.oid AND att.attnum = k.attnum
           WHERE k.ord <= idx.indnkeyatts) = ARRAY['course_code', 'department_id']::TEXT[]
  ) INTO v_has_composite_unique;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS tbl ON tbl.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS nsp ON nsp.oid = tbl.relnamespace
    WHERE nsp.nspname = 'public' AND tbl.relname = 'courses'
      AND idx.indisunique = TRUE AND idx.indisprimary = FALSE
      AND idx.indexprs IS NULL AND idx.indpred IS NULL
      AND (SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY k.ord)
           FROM pg_catalog.unnest(idx.indkey::pg_catalog.int2[]) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_catalog.pg_attribute AS att ON att.attrelid = tbl.oid AND att.attnum = k.attnum
           WHERE k.ord <= idx.indnkeyatts) = ARRAY['course_code']::TEXT[]
  ) INTO v_has_global_unique;

  IF NOT v_has_dept_unique THEN
    RAISE EXCEPTION 'FAIL [Pre-flight schema]: missing valid UNIQUE index on public.departments(name).';
  END IF;
  IF NOT v_has_composite_unique THEN
    RAISE EXCEPTION 'FAIL [Pre-flight schema]: missing valid UNIQUE index on public.courses(department_id, course_code).';
  END IF;
  IF v_has_global_unique THEN
    RAISE EXCEPTION 'FAIL [Pre-flight schema]: global UNIQUE(course_code) index still exists on public.courses.';
  END IF;

  -- 4d. Assert exact verified live baseline counts before deleting any fake records.
  SELECT metric_value INTO v_pre_depts FROM _cp_cs_pre_metrics WHERE metric_name = 'departments';
  SELECT metric_value INTO v_pre_courses FROM _cp_cs_pre_metrics WHERE metric_name = 'courses';
  SELECT metric_value INTO v_pre_tm FROM _cp_cs_pre_metrics WHERE metric_name = 'teaching_methods';
  SELECT metric_value INTO v_pre_reviews FROM _cp_cs_pre_metrics WHERE metric_name = 'reviews';
  SELECT metric_value INTO v_pre_rtm FROM _cp_cs_pre_metrics WHERE metric_name = 'review_teaching_methods';
  SELECT metric_value INTO v_pre_summaries FROM _cp_cs_pre_metrics WHERE metric_name = 'course_ai_summaries';

  IF v_pre_depts <> 10
     OR v_pre_courses <> 10
     OR v_pre_tm <> 7
     OR v_pre_reviews <> 31
     OR v_pre_rtm <> 62
     OR v_pre_summaries <> 2 THEN
    RAISE EXCEPTION 'FAIL [Pre-flight baseline]: expected depts=10, courses=10, tm=7, reviews=31, rtm=62, summaries=2; got depts=%, courses=%, tm=%, reviews=%, rtm=%, summaries=%.',
      v_pre_depts, v_pre_courses, v_pre_tm, v_pre_reviews, v_pre_rtm, v_pre_summaries;
  END IF;

  -- 4e. Assert existing teaching_methods match the exact 7 verified UUID/name pairs.
  SELECT COUNT(*) INTO v_tm_mismatch
  FROM (
    VALUES
    ('10fea37c-fa2d-4ebb-a5f3-d6d3233da041'::UUID, 'Chalk and board'),
    ('966e46a2-41ae-42bd-a2b8-540e968c0962'::UUID, 'Dictated / Written notes'),
    ('ece6e948-9f1a-44d6-b029-328e8e19ff6f'::UUID, 'Discussion-based teaching'),
    ('c0aeddbc-3982-46aa-aeb7-3d4055dd6caa'::UUID, 'Live coding / Demonstrations'),
    ('617046fc-3da0-4a04-b80d-55f1e50bc505'::UUID, 'PPT / Slides'),
    ('00b59ed5-f08c-44be-858a-cab9b21ded25'::UUID, 'Practical sessions / Labs'),
    ('ad80e14f-58b8-4599-b523-8145a802202c'::UUID, 'Textbook-based teaching')
  ) AS exp(id, name)
  FULL OUTER JOIN _cp_cs_pre_teaching_methods AS act
    ON act.id = exp.id AND act.name = exp.name
  WHERE exp.id IS NULL OR act.id IS NULL;

  IF v_tm_mismatch > 0 THEN
    RAISE EXCEPTION 'FAIL [Pre-flight teaching_methods]: % mismatch(es) against the 7 expected reference records.', v_tm_mismatch;
  END IF;

  -- 4f. Log existing non-workbook departments (expected: ARCH, ECO).
  SELECT pg_catalog.string_agg(d.name, ', ' ORDER BY d.name)
  INTO v_unexpected_depts
  FROM public.departments AS d
  WHERE NOT EXISTS (SELECT 1 FROM _cp_cs_depts_stage AS s WHERE s.name = d.name);

  RAISE NOTICE 'PASS [Pre-flight]: staging verified (10 depts, 382 courses), baseline verified (10/10/7/31/62/2), 7 teaching_methods matched, non-workbook depts to remove=[%].',
    COALESCE(v_unexpected_depts, '<none>');
END
$$;

-- 5. Explicit ordered cleanup (NO TRUNCATE, NO trigger disabling, NO CASCADE substitution).
--    Note: Deleting review_teaching_methods and reviews BEFORE course_ai_summaries guarantees
--    any tombstone rows inserted by the AFTER DELETE invalidation triggers are cleared in step 5c.
DO $$
DECLARE
  v_pre_ai_summaries BIGINT;
  v_pre_courses BIGINT;
  v_pre_delete_summaries BIGINT;
  v_del_rtm BIGINT;
  v_del_reviews BIGINT;
  v_del_summaries BIGINT;
  v_del_courses BIGINT;
  v_del_depts BIGINT;
BEGIN
  SELECT metric_value INTO v_pre_ai_summaries FROM _cp_cs_pre_metrics WHERE metric_name = 'course_ai_summaries';
  SELECT metric_value INTO v_pre_courses FROM _cp_cs_pre_metrics WHERE metric_name = 'courses';

  -- 5a. Delete fake review-method mappings.
  DELETE FROM public.review_teaching_methods;
  GET DIAGNOSTICS v_del_rtm = ROW_COUNT;
  IF v_del_rtm <> 62 THEN
    RAISE EXCEPTION 'FAIL [Delete 5a]: expected 62 review_teaching_methods deleted, got %.', v_del_rtm;
  END IF;

  -- 5b. Delete fake reviews.
  DELETE FROM public.reviews;
  GET DIAGNOSTICS v_del_reviews = ROW_COUNT;
  IF v_del_reviews <> 31 THEN
    RAISE EXCEPTION 'FAIL [Delete 5b]: expected 31 reviews deleted, got %.', v_del_reviews;
  END IF;

  -- 5c. Delete all AI summary rows (original 2 valid rows + any tombstones created by 5a/5b triggers).
  SELECT COUNT(*) INTO v_pre_delete_summaries FROM public.course_ai_summaries;
  IF v_pre_delete_summaries < v_pre_ai_summaries OR v_pre_delete_summaries > v_pre_courses THEN
    RAISE EXCEPTION 'FAIL [Delete 5c pre-check]: unexpected course_ai_summaries count % before delete (baseline=%, max_expected=%).',
      v_pre_delete_summaries, v_pre_ai_summaries, v_pre_courses;
  END IF;

  DELETE FROM public.course_ai_summaries;
  GET DIAGNOSTICS v_del_summaries = ROW_COUNT;
  IF v_del_summaries <> v_pre_delete_summaries THEN
    RAISE EXCEPTION 'FAIL [Delete 5c]: expected % course_ai_summaries deleted, got %.',
      v_pre_delete_summaries, v_del_summaries;
  END IF;

  -- 5d. Delete fake courses.
  DELETE FROM public.courses;
  GET DIAGNOSTICS v_del_courses = ROW_COUNT;
  IF v_del_courses <> 10 THEN
    RAISE EXCEPTION 'FAIL [Delete 5d]: expected 10 courses deleted, got %.', v_del_courses;
  END IF;

  -- 5e. Delete existing departments (including ARCH and ECO).
  DELETE FROM public.departments;
  GET DIAGNOSTICS v_del_depts = ROW_COUNT;
  IF v_del_depts <> 10 THEN
    RAISE EXCEPTION 'FAIL [Delete 5e]: expected 10 departments deleted, got %.', v_del_depts;
  END IF;

  RAISE NOTICE 'PASS [Cleanup]: deleted rtm=%, reviews=%, course_ai_summaries=% (incl. trigger tombstones), courses=%, departments=%.',
    v_del_rtm, v_del_reviews, v_del_summaries, v_del_courses, v_del_depts;
END
$$;

-- 6. Insert the 10 authoritative departments with deterministic UUIDv5 IDs.
DO $$
DECLARE
  v_ins_depts BIGINT;
BEGIN
  INSERT INTO public.departments (id, name)
  SELECT d.id, d.name
  FROM _cp_cs_depts_stage AS d
  ORDER BY d.name;
  GET DIAGNOSTICS v_ins_depts = ROW_COUNT;

  IF v_ins_depts <> 10 THEN
    RAISE EXCEPTION 'FAIL [Insert departments]: expected 10 inserted, got %.', v_ins_depts;
  END IF;

  RAISE NOTICE 'PASS [Insert departments]: inserted % authoritative department(s).', v_ins_depts;
END
$$;

-- 7. Insert all 382 authoritative courses with deterministic UUIDv5 IDs & full metadata.
DO $$
DECLARE
  v_ins_courses BIGINT;
BEGIN
  INSERT INTO public.courses (
    id, department_id, course_code, course_name,
    elective_type, semester, programme, programme_inferred, delivery_mode
  )
  SELECT
    s.id, s.department_id, s.course_code, s.course_name,
    s.elective_type, s.semester, s.programme, s.programme_inferred, s.delivery_mode
  FROM _cp_cs_courses_stage AS s
  ORDER BY s.dept_code, s.course_code;
  GET DIAGNOSTICS v_ins_courses = ROW_COUNT;

  IF v_ins_courses <> 382 THEN
    RAISE EXCEPTION 'FAIL [Insert courses]: expected 382 inserted, got %.', v_ins_courses;
  END IF;

  RAISE NOTICE 'PASS [Insert courses]: inserted % authoritative course(s).', v_ins_courses;
END
$$;

-- 8. Comprehensive post-import verification assertions.
DO $$
DECLARE
  v_final_depts BIGINT;
  v_final_courses BIGINT;
  v_final_tm BIGINT;
  v_final_reviews BIGINT;
  v_final_rtm BIGINT;
  v_final_summaries BIGINT;
  v_pre_secrets_count BIGINT;
  v_post_secrets_count BIGINT;
  v_dept_mismatch BIGINT;
  v_course_mismatch BIGINT;
  v_tm_mismatch BIGINT;
  v_dept_elec BIGINT;
  v_open_elec BIGINT;
  v_distinct_codes BIGINT;
  v_repeated_codes BIGINT;
  v_online BIGINT;
  v_offline BIGINT;
  v_not_fixed BIGINT;
  v_not_stated BIGINT;
  v_inf_true BIGINT;
  v_inf_false_reg BIGINT;
  v_inf_false_open BIGINT;
  v_cross_listed_ok BIGINT;
  v_prpe_real_count BIGINT;
BEGIN
  -- 8a. Final table counts.
  SELECT COUNT(*) INTO v_final_depts FROM public.departments;
  SELECT COUNT(*) INTO v_final_courses FROM public.courses;
  SELECT COUNT(*) INTO v_final_tm FROM public.teaching_methods;
  SELECT COUNT(*) INTO v_final_reviews FROM public.reviews;
  SELECT COUNT(*) INTO v_final_rtm FROM public.review_teaching_methods;
  SELECT COUNT(*) INTO v_final_summaries FROM public.course_ai_summaries;

  IF v_final_depts <> 10
     OR v_final_courses <> 382
     OR v_final_tm <> 7
     OR v_final_reviews <> 0
     OR v_final_rtm <> 0
     OR v_final_summaries <> 0 THEN
    RAISE EXCEPTION 'FAIL [Post-flight counts]: expected 10/382/7/0/0/0; got depts=%, courses=%, tm=%, reviews=%, rtm=%, summaries=%.',
      v_final_depts, v_final_courses, v_final_tm, v_final_reviews, v_final_rtm, v_final_summaries;
  END IF;

  -- 8b. Exact department match against staging (no ARCH, ECO, MCA, or unexpected depts).
  SELECT COUNT(*) INTO v_dept_mismatch
  FROM _cp_cs_depts_stage AS s
  FULL OUTER JOIN public.departments AS d
    ON d.id = s.id AND d.name = s.name
  WHERE s.id IS NULL OR d.id IS NULL;

  IF v_dept_mismatch > 0 THEN
    RAISE EXCEPTION 'FAIL [Post-flight departments]: % mismatch(es) between staged and inserted departments.', v_dept_mismatch;
  END IF;

  IF EXISTS (SELECT 1 FROM public.departments WHERE name IN ('ARCH', 'ECO', 'MCA')) THEN
    RAISE EXCEPTION 'FAIL [Post-flight departments]: unexpected department (ARCH, ECO, or MCA) still present.';
  END IF;

  -- 8c. Exact 9-column comparison between staged and inserted courses.
  SELECT COUNT(*) INTO v_course_mismatch
  FROM _cp_cs_courses_stage AS s
  FULL OUTER JOIN public.courses AS c
    ON c.id = s.id
   AND c.department_id = s.department_id
   AND c.course_code = s.course_code
   AND c.course_name = s.course_name
   AND c.elective_type = s.elective_type
   AND c.semester IS NOT DISTINCT FROM s.semester
   AND c.programme IS NOT DISTINCT FROM s.programme
   AND c.programme_inferred = s.programme_inferred
   AND c.delivery_mode IS NOT DISTINCT FROM s.delivery_mode
  WHERE s.id IS NULL OR c.id IS NULL;

  IF v_course_mismatch > 0 THEN
    RAISE EXCEPTION 'FAIL [Post-flight courses]: % mismatch(es) across the 9 compared columns.', v_course_mismatch;
  END IF;

  -- 8d. Exact teaching_methods snapshot unchanged (all 7 UUIDs and names).
  SELECT COUNT(*) INTO v_tm_mismatch
  FROM _cp_cs_pre_teaching_methods AS pre
  FULL OUTER JOIN public.teaching_methods AS post
    ON post.id = pre.id AND post.name = pre.name
  WHERE pre.id IS NULL OR post.id IS NULL;

  IF v_tm_mismatch > 0 THEN
    RAISE EXCEPTION 'FAIL [Post-flight teaching_methods]: % row(s) changed or missing.', v_tm_mismatch;
  END IF;

  -- 8e. private.internal_secrets row count unchanged (count only; zero secret reads).
  SELECT metric_value INTO v_pre_secrets_count FROM _cp_cs_pre_metrics WHERE metric_name = 'private_internal_secrets_count';
  SELECT COUNT(*) INTO v_post_secrets_count FROM private.internal_secrets;
  IF v_post_secrets_count <> v_pre_secrets_count THEN
    RAISE EXCEPTION 'FAIL [Post-flight secrets count]: private.internal_secrets count changed (pre=%, post=%).',
      v_pre_secrets_count, v_post_secrets_count;
  END IF;

  -- 8f. Verify SAMPLE-PRPE31 absent and real PROD / PRPE31 exact UUID & name.
  IF EXISTS (SELECT 1 FROM public.courses WHERE course_code = 'SAMPLE-PRPE31') THEN
    RAISE EXCEPTION 'FAIL [Post-flight PRPE31]: SAMPLE-PRPE31 must not exist after clean-slate import.';
  END IF;

  SELECT COUNT(*) INTO v_prpe_real_count
  FROM public.courses AS c
  JOIN public.departments AS d ON d.id = c.department_id
  WHERE d.name = 'PROD'
    AND c.course_code = 'PRPE31'
    AND c.course_name = 'Machine Tool Technology'
    AND c.id = '60496b4a-eb3f-5ea5-8ece-fcabb7cfda4a'::UUID;

  IF v_prpe_real_count <> 1 THEN
    RAISE EXCEPTION 'FAIL [Post-flight PRPE31]: expected exact PROD / PRPE31 / Machine Tool Technology (60496b4a-eb3f-5ea5-8ece-fcabb7cfda4a), got %.', v_prpe_real_count;
  END IF;

  -- 8g. Verify metadata distributions, distinct/repeated codes, and 4 cross-listed pairs.
  SELECT
    COUNT(*) FILTER (WHERE elective_type = 'department'),
    COUNT(*) FILTER (WHERE elective_type = 'open'),
    COUNT(DISTINCT course_code),
    COUNT(*) FILTER (WHERE delivery_mode = 'Online'),
    COUNT(*) FILTER (WHERE delivery_mode = 'Offline'),
    COUNT(*) FILTER (WHERE semester = 'Not fixed'),
    COUNT(*) FILTER (WHERE semester = 'Not stated'),
    COUNT(*) FILTER (WHERE elective_type = 'department' AND programme_inferred = TRUE),
    COUNT(*) FILTER (WHERE elective_type = 'department' AND programme_inferred = FALSE),
    COUNT(*) FILTER (WHERE elective_type = 'open' AND programme_inferred = FALSE)
  INTO
    v_dept_elec, v_open_elec, v_distinct_codes,
    v_online, v_offline, v_not_fixed, v_not_stated,
    v_inf_true, v_inf_false_reg, v_inf_false_open
  FROM public.courses;

  SELECT COUNT(*) INTO v_repeated_codes
  FROM (
    SELECT course_code
    FROM public.courses
    GROUP BY course_code
    HAVING COUNT(*) > 1
  ) AS rc;

  SELECT COUNT(*) INTO v_cross_listed_ok
  FROM (
    SELECT course_code
    FROM public.courses
    WHERE course_code IN ('CS454', 'EC454', 'EE456', 'ME453')
    GROUP BY course_code
    HAVING COUNT(*) = 2
  ) AS cl;

  IF v_dept_elec <> 220
     OR v_open_elec <> 162
     OR v_distinct_codes <> 372
     OR v_repeated_codes <> 10
     OR v_cross_listed_ok <> 4
     OR v_online <> 33
     OR v_offline <> 129
     OR v_not_fixed <> 144
     OR v_not_stated <> 14
     OR v_inf_true <> 201
     OR v_inf_false_reg <> 19
     OR v_inf_false_open <> 162 THEN
    RAISE EXCEPTION 'FAIL [Post-flight metadata]: dept_elec=%, open_elec=%, distinct_codes=%, repeated_codes=%, cross_listed_ok=%, online=%, offline=%, not_fixed=%, not_stated=%, inf_true=%, inf_false_reg=%, inf_false_open=%.',
      v_dept_elec, v_open_elec, v_distinct_codes, v_repeated_codes, v_cross_listed_ok,
      v_online, v_offline, v_not_fixed, v_not_stated,
      v_inf_true, v_inf_false_reg, v_inf_false_open;
  END IF;

  RAISE NOTICE 'PASS [Post-flight ALL CHECKS]: depts=10, courses=382 (220 dept / 162 open, 372 distinct / 10 repeated / 4 cross-listed), tm=7 (unchanged), reviews=0, rtm=0, ai_summaries=0, secrets_count=% (unchanged), ARCH/ECO/SAMPLE-PRPE31 absent, PROD/PRPE31 verified.',
    v_post_secrets_count;
END
$$;

-- Commit only after all pre-flight, cleanup, insert, and post-flight assertions pass.
COMMIT;

-- 9. Read-only post-COMMIT verification queries (zero writes, zero secret reads).
SELECT
  (SELECT COUNT(*) FROM public.departments) AS final_departments,
  (SELECT COUNT(*) FROM public.courses) AS final_courses,
  (SELECT COUNT(*) FROM public.teaching_methods) AS final_teaching_methods,
  (SELECT COUNT(*) FROM public.reviews) AS final_reviews,
  (SELECT COUNT(*) FROM public.review_teaching_methods) AS final_review_teaching_methods,
  (SELECT COUNT(*) FROM public.course_ai_summaries) AS final_course_ai_summaries,
  (SELECT COUNT(*) FROM public.courses WHERE elective_type = 'department') AS dept_electives,
  (SELECT COUNT(*) FROM public.courses WHERE elective_type = 'open') AS open_electives,
  (SELECT COUNT(DISTINCT course_code) FROM public.courses) AS distinct_course_codes,
  (SELECT COUNT(*) FROM (SELECT course_code FROM public.courses GROUP BY course_code HAVING COUNT(*) > 1) AS rc) AS repeated_course_codes,
  (SELECT COUNT(*) FROM public.courses WHERE delivery_mode = 'Online') AS online_open_electives,
  (SELECT COUNT(*) FROM public.courses WHERE delivery_mode = 'Offline') AS offline_open_electives,
  (SELECT COUNT(*) FROM public.courses WHERE semester = 'Not fixed') AS semester_not_fixed,
  (SELECT COUNT(*) FROM public.courses WHERE semester = 'Not stated') AS semester_not_stated,
  (SELECT COUNT(*) FROM public.courses WHERE elective_type = 'department' AND programme_inferred = TRUE) AS prog_inferred_true_dept,
  (SELECT COUNT(*) FROM public.courses WHERE elective_type = 'department' AND programme_inferred = FALSE) AS prog_inferred_false_ece,
  (SELECT COUNT(*) FROM public.courses WHERE elective_type = 'open' AND programme_inferred = FALSE) AS prog_inferred_false_open,
  (SELECT COUNT(*) FROM public.departments WHERE name IN ('ARCH', 'ECO', 'MCA')) AS unexpected_depts_count,
  (SELECT COUNT(*) FROM public.courses WHERE course_code = 'SAMPLE-PRPE31') AS sample_prpe31_count,
  (SELECT c.course_name FROM public.courses c JOIN public.departments d ON d.id = c.department_id WHERE d.name = 'PROD' AND c.course_code = 'PRPE31') AS prod_prpe31_name,
  (SELECT c.id FROM public.courses c JOIN public.departments d ON d.id = c.department_id WHERE d.name = 'PROD' AND c.course_code = 'PRPE31') AS prod_prpe31_uuid,
  (SELECT COUNT(*) FROM (SELECT course_code FROM public.courses WHERE course_code IN ('CS454', 'EC454', 'EE456', 'ME453') GROUP BY course_code HAVING COUNT(*) = 2) AS cl) AS cross_listed_pairs_verified;

SELECT id, name
FROM public.departments
ORDER BY name;

SELECT id, name
FROM public.teaching_methods
ORDER BY name;
