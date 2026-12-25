| Page | Perf | A11y | LCP (ms) | CLS | TBT (ms) | JS transferred on load (KiB) |
|---|---|---|---|---|---|---|
| home | 100 | 100 | 904 | 0.000 | 0 | 252 |
| leaderboard | 91 | 100 | 3440 | 0.000 | 0 | 235 |
| profile | 92 | 100 | 3342 | 0.000 | 0 | 214 |

Median of 3/3/3 runs per page, per metric. "JS transferred" = sum of Script transfer sizes in Lighthouse's network-requests audit (cold load, mobile preset).

First-load JS from the production build (scripts in the initial HTML; `next build` itself prints no sizes in Next 16):

| Route | Scripts | Raw KiB | Gzip KiB |
|---|---|---|---|
| / | 17 | 776.7 | 243.1 |
| /design | 9 | 542.4 | 165.6 |
| /leaderboard | 20 | 850.1 | 266.4 |
| /login | 17 | 767.9 | 240.3 |
| /oauth-success | 17 | 760.4 | 237.5 |
| /onboarding | 17 | 785.3 | 244.9 |
| /profile | 17 | 791 | 246.3 |
| /signup | 17 | 767.9 | 240.3 |
| /user/1 | 17 | 770.9 | 240.7 |
