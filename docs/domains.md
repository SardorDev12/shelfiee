# Domains and where each one is set

The product is **Shelfiee**. Three public addresses, one Cloudflare zone (`shelfiee.uz`):

| Address | What it is | Cloudflare Worker | Repo folder |
|---|---|---|---|
| `shelfiee.uz` | marketing landing page | `shelfiee-landing` (deployed by GitHub Actions) | `landing/` |
| `app.shelfiee.uz` | the web app | `shelfiee` (Git build, root `/`) | repo root |
| `admin.shelfiee.uz` | the admin panel | `shelfiee-admin` (Git build, root `admin`) | `admin/` |

A Worker's `name` in its `wrangler.jsonc` must match the Worker in the dashboard, or a
deploy creates a second, stray Worker.

## When a domain changes, update all of these

**In the repo**
- `.env.production` and `eas.json` → `EXPO_PUBLIC_WEB_ORIGIN` (the app's own address).
- `.github/workflows/eas-update.yml` → `web_origin` for each channel.
- `landing/` links to the app (`index.html`).
- `src/components/yearReview/card.ts` → the story share link.

**In Supabase** (dashboard, not git)
- Authentication → URL Configuration: Site URL and Redirect URLs (`https://app.shelfiee.uz/**`).
- Edge Functions → Secrets:
  - `TELEGRAM_ALLOWED_ORIGINS` — web origins that may sign in with Telegram.
  - `ADMIN_ALLOWED_ORIGINS` — origins that may call the `admin-users` function.
    Without the admin address here, delete, ban and "new admin" fail with
    "Failed to send a request to the Edge Function".
- Authentication → Emails → SMTP Settings: sender name `Shelfiee`, sender email on the verified domain.
- Authentication → Emails → Templates: the product name in each template.
- Authentication → Sign In / Providers → Email: **Secure email change off** (a Telegram
  account's old address is made up, so the second confirmation can never arrive).

**Elsewhere**
- BotFather → the bot's Login Widget / Web Login: allowed URL and redirect URL
  (`https://app.shelfiee.uz`, `https://app.shelfiee.uz/auth/telegram-oidc`).
- Resend → Domains: the sending domain verified, with its DNS records in Cloudflare.
- Cloudflare → Web Analytics: switch off automatic injection for hostnames with a strict
  Content-Security-Policy (the admin panel), or the beacon logs a blocked-script error.
- Cloudflare Workers → Settings → Builds → Build watch paths: `admin/*` for the admin
  Worker; exclude `admin/*, landing/*, docs/*` for the app Worker, so unrelated commits
  do not queue builds.

## Test builds

There is no separate staging web address any more. The test/preview builds (`.env.staging`, `eas.json`,
`eas-update.yml`) use `https://app.shelfiee.uz` as `EXPO_PUBLIC_WEB_ORIGIN`, which only affects the
link in "Share listing".
