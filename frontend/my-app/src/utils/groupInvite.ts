const inviteKey = "upsprint:group-invite";

export function groupInviteHref(code: string) {
  return `/leaderboard?${new URLSearchParams({ tab: "groups", invite: code })}`;
}

export function pendingGroupInvite() {
  try {
    return window.sessionStorage.getItem(inviteKey);
  } catch {
    return null;
  }
}

export function rememberGroupInvite(code: string) {
  try {
    window.sessionStorage.setItem(inviteKey, code);
  } catch {
    // The invite still works from its original URL.
  }
}

export function clearGroupInvite(code: string) {
  try {
    if (pendingGroupInvite() === code) window.sessionStorage.removeItem(inviteKey);
  } catch {
    // Storage can be disabled.
  }
}
