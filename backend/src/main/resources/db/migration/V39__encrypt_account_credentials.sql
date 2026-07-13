-- Maintenance-window migration: stop every old backend instance before starting the new version.
-- Old versions only read/write accounts.credentials and cannot coexist after plaintext is cleared.
-- Provider credentials are encrypted by AccountCredentialsMigrationRunner after Flyway completes.
-- Keep the legacy JSONB column temporarily for plaintext fallback during migration; new writes and
-- successfully migrated rows always replace it with an empty object.
ALTER TABLE accounts
    ADD COLUMN credentials_encrypted TEXT;

-- Reject plaintext from any stale/manual writer after a row has been encrypted.
ALTER TABLE accounts
    ADD CONSTRAINT chk_accounts_credentials_plaintext_cleared
        CHECK (credentials_encrypted IS NULL OR credentials = '{}'::jsonb);

COMMENT ON COLUMN accounts.credentials_encrypted IS
    'AES-256-GCM encrypted provider credential envelope; plaintext must not be stored in credentials';
