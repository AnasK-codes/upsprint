# UpSprint web app

Next.js 16 (App Router), React 19, Tailwind CSS v4, TanStack Query and Framer Motion. Setup is in the [main README](../../README.md).

## Pages

| Path | Access |
| --- | --- |
| `/`, `/contests`, `/privacy`, `/terms` | Public |
| `/leaderboard`, `/user/[id]` | Public; the Groups tab needs a session |
| `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/oauth-success` | Signing in |
| `/onboarding`, `/dashboard`, `/profile`, `/notifications` | Signed in |
| `/design` | Component showcase, in development only |

## How it fits together

- `src/services/api.ts` is the only API client. It sends the session cookie, and its types mirror the API.
- `src/hooks/useAuth.tsx` holds the signed-in user, retries when the API cannot be reached, and returns to sign-in when a session ends.
- Live updates use server-sent events, with polling as the fallback.
- `src/styles/globals.css` holds the design tokens. The theme is light only.

## Commands

```bash
npm run dev     # port 3000
npm run check   # lint, types, tests and a production build
```

Settings are listed in [.env.example](.env.example).
