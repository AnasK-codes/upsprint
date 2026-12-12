import { fetchCodeforcesSubmissions, type CodeforcesSubmission } from "./codeforces.service.js";

export function acceptedProblemKey(problem: CodeforcesSubmission["problem"]) {
  if (problem.contestId) return `contest:${problem.contestId}:${problem.index}`;
  if (problem.problemsetName) return `set:${problem.problemsetName}:${problem.index}:${problem.name}`;
  return `problem:${problem.name}:${problem.index}`;
}

export async function fetchCodeforcesActivity(handle: string, watermark: bigint | null) {
  const pageSize = 100;
  const previous = watermark ?? 0n;
  let completedThrough = previous;
  let earliestPending: bigint | undefined;
  const accepted = new Map<bigint, { submissionId: bigint; submittedAt: Date; problemKey: string; tags: string[] }>();
  const finalizedIds = new Set<bigint>();
  for (let from = 1; ; from += pageSize) {
    const page = await fetchCodeforcesSubmissions(handle, from, pageSize);
    let reachedWatermark = false;
    for (const row of page) {
      if (!Number.isSafeInteger(row.id) || row.id <= 0) continue;
      const submissionId = BigInt(row.id);
      if (submissionId <= previous) {
        reachedWatermark = true;
        continue;
      }
      if (!row.verdict || row.verdict === "TESTING") {
        if (earliestPending === undefined || submissionId < earliestPending) earliestPending = submissionId;
        continue;
      }
      finalizedIds.add(submissionId);
      if (row.verdict === "OK" && row.problem && Number.isFinite(row.creationTimeSeconds)) {
        accepted.set(submissionId, {
          submissionId,
          submittedAt: new Date(row.creationTimeSeconds * 1000),
          problemKey: acceptedProblemKey(row.problem),
          tags: [...new Set(row.problem.tags ?? [])],
        });
      }
    }
    if (page.length < pageSize || reachedWatermark) break;
  }

  for (const id of finalizedIds) {
    if (id > completedThrough && (earliestPending === undefined || id < earliestPending)) completedThrough = id;
  }
  return { watermark: completedThrough, accepted: [...accepted.values()] };
}
