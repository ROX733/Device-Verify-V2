# Browser-only V3 administrator panel

Production: https://wallet-device-verify-v3.vercel.app/admin

Use the encrypted production Vercel environment variable DV_ADMIN_PASSWORD (at least 32 random characters). The project owner can view or rotate it in Vercel settings; redeploy after rotation. Do not commit passwords. Login sets a signed Secure HttpOnly SameSite=Strict session cookie for 30 minutes; logout clears it. Telegram Mini App authentication and launcher have been removed. User verification itself is unchanged.

Private Vercel Blob records receipt issuance, not confirmation of final Telegram verification. Render records are not migrated. No deletion/reset of existing bot users is implemented. Review retention and usage before rollout.
