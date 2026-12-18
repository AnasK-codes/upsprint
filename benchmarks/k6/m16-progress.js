// M16: GET /users/:id/progress (public route, 90-day range). Not yet run: see docs/BENCHMARKS.md.
import { makeOptions, get, summary, rankUsers, pick } from "./lib/common.js";
export const options = makeOptions(50);
export default function () { get(`/users/${pick(rankUsers)}/progress?range=90d`); }
export const handleSummary = summary("m16-progress");
