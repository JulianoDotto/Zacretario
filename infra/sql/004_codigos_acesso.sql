-- Access codes: the admin hands out one-use codes over WhatsApp and whoever sends one signs up.
--   docker compose exec -T postgres psql -U zacretario -d zacretario < sql/004_codigos_acesso.sql
-- Safe to run more than once.

-- Who may ask for codes.
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS access_codes (
    code        text PRIMARY KEY,
    created_by  text REFERENCES users(key),
    created_at  timestamptz NOT NULL DEFAULT now(),
    used_by     text REFERENCES users(key),
    used_at     timestamptz
);

UPDATE users SET is_admin = true WHERE key = 'juliano';
