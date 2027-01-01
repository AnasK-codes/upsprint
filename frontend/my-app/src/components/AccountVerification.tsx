import { useState } from "react";
import { Check, Copy, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, type LinkedAccount, type OwnershipChallenge } from "@/services/api";

export default function AccountVerification({ account, onVerified }: {
  account: LinkedAccount;
  onVerified: (account: LinkedAccount) => void;
}) {
  const [challenge, setChallenge] = useState<OwnershipChallenge>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const grace = account.verificationGraceUntil && new Date(account.verificationGraceUntil);

  const [openedAt] = useState(Date.now);
  const graceOpen = !!grace && grace.getTime() > openedAt;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Verification unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function requestChallenge() {
    setCopied(false);
    setChallenge(await api.createOwnershipChallenge(account.id));
  }

  async function confirmChallenge() {
    const verified = await api.verifyAccount(account.id);
    setChallenge(undefined);
    onVerified(verified);
  }

  async function copyCode() {
    if (!challenge) return;
    try {
      await navigator.clipboard.writeText(challenge.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn’t copy. Select the code and copy it manually.");
    }
  }

  if (account.verifiedAt) {
    return (
      <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-success">
        <ShieldCheck size={16} aria-hidden="true" /> Ownership verified
      </p>
    );
  }

  return (
    <div className="mt-3 grid gap-3 rounded-2xl solar-inset p-3.5 text-sm text-ink">
      <div className="flex items-start gap-2.5">
        <ShieldAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
        <div className="grid gap-1">
          <p className="font-semibold">Verify ownership to start syncing</p>
          <p className="leading-relaxed text-muted">
            We import stats and add you to leaderboards only after you prove this handle is yours.
          </p>
          {grace && (
            <p className="text-xs leading-relaxed text-muted">{graceOpen
              ? `Verify your existing link by ${grace.toLocaleDateString()} during the transition.`
              : "The transition period ended. You can still verify this link."}</p>
          )}
        </div>
      </div>

      {challenge && (
        <ol className="grid gap-3 border-t border-line/60 pt-3">
          <li className="grid gap-1.5">
            <span className="font-medium">1. Copy your code</span>
            <div className="flex items-center gap-2">
              <input aria-label="Verification code" readOnly value={challenge.code} onFocus={(event) => event.target.select()}
                className="min-w-0 flex-1 rounded-xl border border-control-line/70 bg-cream-high/70 px-3 py-2 font-mono text-xs" />
              <Button type="button" variant="outline" size="sm" onClick={() => void copyCode()} aria-label="Copy verification code">
                {copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </li>
          <li className="leading-relaxed">
            <span className="font-medium">2. Paste it into </span>
            <a className="inline-flex items-center gap-1 font-semibold text-accent underline underline-offset-2" href={challenge.settingsUrl} target="_blank" rel="noreferrer">
              your platform settings <ExternalLink size={13} aria-hidden="true" />
            </a>
            <span className="text-muted">, replacing <strong className="text-ink">{challenge.field}</strong>. You can restore the original text afterwards.</span>
          </li>
          <li className="grid gap-1.5">
            <span className="font-medium">3. Check your profile</span>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" disabled={busy} onClick={() => void run(confirmChallenge)}>Check profile</Button>
              <span className="text-xs text-muted">
                Expires at {new Date(challenge.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </span>
            </div>
          </li>
        </ol>
      )}

      <div>
        <Button type="button" size="sm" variant={challenge ? "ghost" : "default"} disabled={busy} onClick={() => void run(requestChallenge)}>
          {challenge ? "Get a new code" : "Verify handle"}
        </Button>
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
