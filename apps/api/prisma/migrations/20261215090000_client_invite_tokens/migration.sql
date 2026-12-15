-- v0.5 F12: a client is created without a password and activates through an
-- invite link, so the hash is null until they choose one.
--
-- Safe in both directions for existing rows: every client already has a
-- password, so they stay ACTIVE and nothing about their login changes.
ALTER TABLE "clients" ALTER COLUMN "passwordHash" DROP NOT NULL;

-- Only the SHA-256 of the raw token is stored. The raw value is returned to
-- the trainer once, so a database leak hands over no live invites.
ALTER TABLE "clients" ADD COLUMN "inviteTokenHash" TEXT,
                      ADD COLUMN "inviteExpiresAt" TIMESTAMP(3);

-- Unique so a token can never resolve to two clients. Postgres allows many
-- NULLs under a unique index, which is what every already-active client has.
CREATE UNIQUE INDEX "clients_inviteTokenHash_key" ON "clients"("inviteTokenHash");
