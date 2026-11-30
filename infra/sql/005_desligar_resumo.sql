-- Daily summary on/off switch, separate from the time (so turning it back on keeps the old time).
--   docker compose exec -T postgres psql -U zacretario -d zacretario < sql/005_desligar_resumo.sql
-- Safe to run more than once.

ALTER TABLE preferences ADD COLUMN IF NOT EXISTS daily_summary_enabled boolean NOT NULL DEFAULT true;
