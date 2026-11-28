# V3 administrator panel

- Production: https://wallet-device-verify-v3.vercel.app/admin
- Signed Telegram Web App identity + server-side DV_ADMIN_IDS allowlist, or optional browser password DV_ADMIN_PASSWORD (minimum 32 random characters, configured privately in Vercel production env; redeploy after setting). Do not commit secrets.
- Private Vercel Blob store is attached to this project. Receipts issued by the backend are logged with account ID, bot ID and timestamp; no raw initData, OTP, token, IP, or hardware fingerprint. Receipt issuance is NOT final TBC verification. Old Render records are not migrated. No deletion or reset of existing bot users is implemented. Review storage retention and usage before production rollout.
- TBC admin command must check the current admin list, and only then launch the admin Mini App. Refresh Telegram launch after 5 minutes. Update DV_ADMIN_IDS if admins change. Browser access remains disabled until the optional password is configured.
