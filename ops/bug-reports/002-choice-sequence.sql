-- QA-REPLAY-01 phase 2c. Apply once, after 001-init.sql, to the Preview and Production D1 databases
-- BEFORE deploying the version that writes this column: without it every report fails to save.
ALTER TABLE bug_reports ADD COLUMN choice_sequence TEXT;
