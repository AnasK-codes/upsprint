| Page | Perf | A11y | LCP (ms) | CLS | TBT (ms) | JS transferred on load (KB) |
|---|---|---|---|---|---|---|
| home | 79 | 94 | 5856 | 0.001 | 0 | 255 |
| leaderboard | 52 | 92 | 6305 | 1.390 | 0 | 260 |
| profile | 78 | 92 | 6155 | 0.000 | 10 | 257 |

Median of 3/3/3 runs per page, per metric. "JS transferred" = sum of Script transfer sizes in Lighthouse's network-requests audit (cold load, mobile preset).

First-load JS from the production build (scripts in the prerendered HTML; `next build` itself prints no sizes in Next 16):

| Route | Scripts | Raw KB | Gzip KB |
|---|---|---|---|
| / | 15 | 884.5 | 273.6 |
| /leaderboard | 14 | 745.6 | 233.1 |
| /profile | 14 | 742.3 | 231.6 |
