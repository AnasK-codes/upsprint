// Platform marks: LeetCode and CodeChef are the owner-supplied logo images in /public/logos; Codeforces is drawn from the Simple Icons path (CC0). They identify each platform by name only and do not imply endorsement.
type GlyphProps = { size?: number; className?: string };

export function LeetCodeGlyph({ size = 16, className }: GlyphProps) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny fixed-size logo
  return <img src="/logos/leetcode.png" alt="" width={size} height={size} aria-hidden="true" className={className} />;
}

export function CodeforcesGlyph({ size = 16, className }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="#F8B01D" d="M4.5 7.5C5.328 7.5 6 8.172 6 9v10.5c0 .828-.672 1.5-1.5 1.5h-3C.673 21 0 20.328 0 19.5V9c0-.828.673-1.5 1.5-1.5h3z" />
      <path fill="#1F8ACB" d="M13.5 3c.828 0 1.5.672 1.5 1.5v15c0 .828-.672 1.5-1.5 1.5h-3c-.827 0-1.5-.672-1.5-1.5v-15c0-.828.673-1.5 1.5-1.5h3z" />
      <path fill="#E5383B" d="M22.5 10.5c.828 0 1.5.672 1.5 1.5v7.5c0 .828-.672 1.5-1.5 1.5h-3c-.828 0-1.5-.672-1.5-1.5V12c0-.828.672-1.5 1.5-1.5h3z" />
    </svg>
  );
}

export function CodeChefGlyph({ size = 16, className }: GlyphProps) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny fixed-size logo
  return <img src="/logos/codechef.png" alt="" width={size} height={size} aria-hidden="true" className={className} />;
}

/** AtCoder has no supplied logo asset, so this is a neutral monogram rather than a copy of its mark. */
export function AtCoderGlyph({ size = 16, className }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="6" fill="var(--atcoder)" />
      <text x="12" y="16" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="system-ui, sans-serif" fill="#fff">AC</text>
    </svg>
  );
}

export function BoltMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={`flex shrink-0 items-center justify-center rounded-full bg-ink text-cream-high shadow-sm ${className ?? ""}`}>
      <svg width={size / 2} height={size / 2} viewBox="0 0 24 24" fill="none">
        <path d="M13 3L5 14H12L11 21L19 10H12L13 3Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function GitHubGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.72.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.13-4.56-5.03 0-1.11.39-2.02 1.03-2.73-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.04A9.4 9.4 0 0 1 12 6.84c.85 0 1.7.12 2.5.35 1.91-1.32 2.75-1.04 2.75-1.04.55 1.41.2 2.45.1 2.71.64.71 1.03 1.62 1.03 2.73 0 3.91-2.34 4.77-4.57 5.02.36.32.68.93.68 1.88 0 1.36-.01 2.45-.01 2.78 0 .27.18.59.69.49A10.03 10.03 0 0 0 22 12.25C22 6.58 17.52 2 12 2Z" />
    </svg>
  );
}
