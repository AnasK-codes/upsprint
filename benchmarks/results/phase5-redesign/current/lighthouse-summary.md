| Page | Perf | A11y | LCP (ms) | CLS | TBT (ms) | JS transferred on load (KiB) |
|---|---|---|---|---|---|---|
| home | 79 | 95 | 5559 | 0.000 | 17 | 279 |
| leaderboard | 83 | 100 | 4748 | 0.001 | 51 | 320 |
| profile | 78 | 99 | 6252 | 0.001 | 26 | 477 |

Median of 3/3/3 runs per page, per metric. "JS transferred" = sum of Script transfer sizes in Lighthouse's network-requests audit (cold load, mobile preset).

First-load JS from the production build (scripts in the initial HTML; `next build` itself prints no sizes in Next 16):

| Route | Scripts | Raw KiB | Gzip KiB |
|---|---|---|---|
| / | 19 | 990 | 310.9 |
| /contests | 19 | 807.2 | 252.7 |
| /dashboard | 22 | 1438.8 | 442.1 |
| /design | 9 | 542.4 | 165.5 |
| /leaderboard | 21 | 1000.4 | 316.9 |
| /login | 17 | 773.7 | 242.3 |
| /notifications | 19 | 812.7 | 254.1 |
| /oauth-success | 17 | 766 | 239.3 |
| /onboarding | 18 | 819.8 | 256 |
| /profile | 21 | 1001.7 | 315.9 |
| /signup | 17 | 773.7 | 242.3 |
| /user/1 | 22 | 1448.9 | 444.8 |
