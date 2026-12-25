| Page | Perf | A11y | LCP (ms) | CLS | TBT (ms) | JS transferred on load (KiB) |
|---|---|---|---|---|---|---|
| home | 56 | 94 | 5857 | 0.561 | 0 | 255 |
| leaderboard | 54 | 92 | 5556 | 1.390 | 0 | 260 |
| profile | 77 | 92 | 6980 | 0.000 | 10 | 257 |

Median of 3/3/3 runs per page, per metric. "JS transferred" = sum of Script transfer sizes in Lighthouse's network-requests audit (cold load, mobile preset).

First-load JS from the production build (scripts in the initial HTML; `next build` itself prints no sizes in Next 16):

| Route | Scripts | Raw KiB | Gzip KiB |
|---|---|---|---|
| / | 15 | 884.5 | 273.6 |
| /leaderboard | 14 | 745.6 | 233.1 |
| /login | 14 | 730.7 | 229.9 |
| /oauth-success | 14 | 721.1 | 226 |
| /profile | 14 | 742.3 | 231.6 |
| /signup | 14 | 730.1 | 229.4 |
| /user/1 | 14 | 723.7 | 226.8 |
