import { useState } from "react";
import { api, type LinkedAccount, type OwnershipChallenge } from "@/services/api";

export default function AccountVerification({ account, onVerified }: {
  account: LinkedAccount;
  onVerified: (account: LinkedAccount) => void;
}) {
  const [challenge, setChallenge] = useState<OwnershipChallenge>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const grace = account.verificationGraceUntil && new Date(account.verificationGraceUntil);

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
    setChallenge(await api.createOwnershipChallenge(account.id));
  }

  async function confirmChallenge() {
    const verified = await api.verifyAccount(account.id);
    setChallenge(undefined);
    onVerified(verified);
  }

  if (account.verifiedAt) {
    return <p role="status" className="mt-3 text-xs font-semibold text-emerald-700">Ownership verified</p>;
  }

  return (
    <div className="mt-3 space-y-2 text-xs text-slate-700">
      <p className="font-semibold text-amber-800">Ownership unverified</p>
      <p>Private sync is available. Verify this handle to compete.</p>
      {grace && (
        <p>{grace.getTime() > Date.now()
          ? `Verify your existing link by ${grace.toLocaleDateString()} during the transition.`
          : "The transition period ended. You can still verify this link."}</p>
      )}
      {challenge && (
        <>
          <p>
            Temporarily replace <strong>{challenge.field}</strong> in your{" "}
            <a className="font-semibold text-indigo-700 underline" href={challenge.settingsUrl} target="_blank" rel="noreferrer">
              platform settings
            </a>{" "}
            with this code. Restore your original text after verification.
          </p>
          <input
            aria-label="Verification code"
            className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono"
            readOnly value={challenge.code} onFocus={(event) => event.target.select()}
          />
          <p>Expires at {new Date(challenge.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.</p>
          <button type="button" disabled={busy} onClick={() => void run(confirmChallenge)}
            className="mr-3 rounded bg-indigo-700 px-2 py-1 font-semibold text-white disabled:opacity-50">
            Check profile
          </button>
        </>
      )}
      <button type="button" disabled={busy} onClick={() => void run(requestChallenge)}
        className="font-semibold text-indigo-700 underline disabled:opacity-50">
        {challenge ? "Get a new code" : "Verify handle"}
      </button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
  );
}
