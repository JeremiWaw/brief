-- Sessions are bound to the owner credentials they were created with: replacing BRIEF_OWNER_PASSWORD_HASH (or the email)
-- invalidates every existing session on every device. Pre-existing sessions have no fingerprint and are revoked.
alter table sessions add column credential_fp text;
delete from sessions;
