// Floor for the cached-read ablation: a route with the full middleware stack and no I/O.
import { makeOptions, get, summary } from "./lib/common.js";
export const options = makeOptions(50);
export default function () { get(`/leaderboard/ping`); }
export const handleSummary = summary("ping", {});
