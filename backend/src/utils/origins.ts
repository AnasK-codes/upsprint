const normalize = (origin: string) => origin.trim().replace(/\/+$/, "").toLowerCase();

const LOCAL_DEV_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];

/**
 * Browser origins allowed to call the API (CORS and the CSRF Origin check).
 * FRONTEND_URL may hold several comma-separated origins. Outside production the
 * local Next.js dev origins are always allowed, so a local frontend keeps working
 * even when .env was copied from a deployed environment. Production allows only
 * what FRONTEND_URL lists.
 */
export function allowedOrigins(): string[] {
  const configured = (process.env.FRONTEND_URL || "").split(",").map(normalize).filter(Boolean);
  if (process.env.NODE_ENV === "production") return configured.length ? configured : LOCAL_DEV_ORIGINS.slice(0, 1);
  return [...new Set([...configured, ...LOCAL_DEV_ORIGINS])];
}

export const isAllowedOrigin = (origin: string) => allowedOrigins().includes(normalize(origin));

/** First configured frontend origin, used for OAuth redirects back to the app. */
export function primaryFrontendUrl(): string {
  return (process.env.FRONTEND_URL || "").split(",")[0].trim() || LOCAL_DEV_ORIGINS[0];
}
