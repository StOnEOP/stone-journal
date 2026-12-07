-- Optional per-trade detail columns (setup, emotion, demons, prices, chart, fees).
-- Additive only: every column is nullable with no default, so existing rows
-- are untouched (they read back as null). Safe to run twice.
alter table trades add column if not exists setup        text;
alter table trades add column if not exists demons       text[];
alter table trades add column if not exists entry_price  numeric;
alter table trades add column if not exists stop_price   numeric;
alter table trades add column if not exists exit_price   numeric;
alter table trades add column if not exists chart_url    text;
alter table trades add column if not exists emotion      text;
alter table trades add column if not exists fees_usd     numeric;

-- Make PostgREST see the new columns immediately.
notify pgrst, 'reload schema';
