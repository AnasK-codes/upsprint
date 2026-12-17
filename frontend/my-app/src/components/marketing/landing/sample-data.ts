// Illustrative sample data for the landing-page preview. None of this is real user data.
export type SampleCoder = { rank: number; name: string; leetcode: number; codeforces: number; codechef: number; you?: boolean };

export const sampleCoders: SampleCoder[] = [
  { rank: 1, name: "Ayush Sharma", leetcode: 2.4, codeforces: 1.9, codechef: 1.7 },
  { rank: 2, name: "Rohan Mehta", leetcode: 2.1, codeforces: 1.8, codechef: 1.5 },
  { rank: 3, name: "Arnav Singh", leetcode: 1.9, codeforces: 1.6, codechef: 1.2 },
  { rank: 4, name: "Anas Khan (You)", leetcode: 1.8, codeforces: 1.4, codechef: 1.1, you: true },
];

export const total = (coder: SampleCoder) => Math.round((coder.leetcode + coder.codeforces + coder.codechef) * 10) / 10;
