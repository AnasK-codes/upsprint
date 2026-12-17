// Generic platform glyphs from the design. They name the platforms only; no official logos.
export function LeetCodeGlyph({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M13.5 4.5L7 11C5.9 12.1 5.9 13.9 7 15L13.5 21.5" stroke="#23080B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16.5 8.5L13 12L16.5 15.5" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function CodeforcesGlyph({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="10" width="4.5" height="10" rx="1.5" fill="#F59E0B" />
      <rect x="9.75" y="4" width="4.5" height="16" rx="1.5" fill="#0A58CA" />
      <rect x="16.5" y="12" width="4.5" height="8" rx="1.5" fill="#DC2626" />
    </svg>
  );
}

export function CodeChefGlyph({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M7 11C4.8 11 3.5 9.4 4.2 7.5C4.8 5.9 6.6 5.2 8.2 6C9.1 4.2 11.4 3.5 13.3 4.3C14.8 4.9 15.7 6.2 15.9 7.6C17.6 7.3 19.4 8.3 19.8 10C20.2 11.6 19.1 13.2 17.5 13.4V18C17.5 18.8 16.8 19.5 16 19.5H8C7.2 19.5 6.5 18.8 6.5 18V13.4C6.1 13.3 5.7 13.1 5.4 12.8" stroke="#592E22" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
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
