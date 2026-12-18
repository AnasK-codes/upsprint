"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Link2 } from "lucide-react";
import AccountVerification from "@/components/AccountVerification";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ApiError, api, type LinkedAccount } from "@/services/api";

const platforms = [
  { id: "leetcode", label: "LeetCode" },
  { id: "codeforces", label: "Codeforces" },
  { id: "codechef", label: "CodeChef" },
  { id: "atcoder", label: "AtCoder" },
];


function SyncProgress({ account }: { account: LinkedAccount }) {
  const [result, setResult] = useState<LinkedAccount>();
  const id = account.id;
  const sync = account.syncStatus;
  const verified = !!account.verifiedAt;

  useEffect(() => {
    if (sync !== "PENDING_SYNC" || !verified) return;
    const request = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const status = await api.getAccountStatus(id, request.signal);
        if (request.signal.aborted) return;
        setResult(status);
        if (status.syncStatus !== "PENDING_SYNC") return;
      } catch (error) {
        if (request.signal.aborted || (error instanceof ApiError && [401, 404].includes(error.status))) return;
      }
      timer = setTimeout(check, 3000);
    }
    timer = setTimeout(check, 1200);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [id, sync, verified]);

  const latest = sync === "PENDING_SYNC" ? result ?? account : account;
  let message = "Waiting for sync status";
  if (!latest.verifiedAt) message = "Verify ownership from your profile to start syncing.";
  else if (latest.lastSyncedAt || latest.syncStatus === "OK") message = "First sync complete";
  else if (latest.syncStatus === "PENDING_SYNC") message = "Syncing coding activity…";
  else if (latest.syncStatus === "FAILED") message = "First sync failed. Check this account in your profile for details.";
  return <p role="status" className="mt-2 text-sm text-muted">{message}</p>;
}

type HandleCheck = { key: string; valid: boolean; message: string };

export function PlatformSetup({ accounts, onAccount, disabled, onLinking }: {
  accounts: LinkedAccount[];
  onAccount: (account: LinkedAccount) => void;
  disabled: boolean;
  onLinking: (linking: boolean) => void;
}) {
  const available = platforms.filter(({ id }) => !accounts.some(({ platform }) => platform === id));
  const [selected, setSelected] = useState("");
  const platform = available.find(({ id }) => id === selected)?.id ?? available[0]?.id;
  const [handle, setHandle] = useState("");
  const [check, setCheck] = useState<HandleCheck>();
  const [retry, setRetry] = useState(0);
  const [linkError, setLinkError] = useState("");
  const username = handle.trim();
  const validFormat = /^[a-z0-9_][a-z0-9_.-]{0,99}$/i.test(username);
  const key = `${platform ?? ""}:${username}:${retry}`;
  const currentCheck = check?.key === key ? check : undefined;

  useEffect(() => {
    if (!platform || !validFormat) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        await api.checkHandle(platform, username, request.signal);
        if (!request.signal.aborted) setCheck({ key, valid: true, message: "Handle found." });
      } catch (error) {
        if (!request.signal.aborted) setCheck({
          key, valid: false,
          message: error instanceof ApiError ? error.message : "Couldn’t check this handle. Try again.",
        });
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [key, platform, username, validFormat]);

  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!platform || !currentCheck?.valid || disabled) return;
    setLinkError("");
    onLinking(true);
    try {
      const account = await api.connectAccount(platform, username);
      onAccount(account);
      setHandle("");
    } catch (error) {
      setLinkError(error instanceof ApiError ? error.message : "Couldn’t link this handle. Try again.");
    } finally {
      onLinking(false);
    }
  }

  return (
    <div className="grid gap-4">
      {accounts.length ? (
        <ul className="divide-y divide-line/60 solar-inset">
          {accounts.map((account) => (
            <li key={account.id} className="px-4 py-3.5">
              <p className="break-all text-sm font-semibold text-ink">
                {platforms.find(({ id }) => id === account.platform)?.label ?? account.platform}
                <span className="ml-2 font-normal text-muted">@{account.username}</span>
              </p>
              <SyncProgress account={account} />
              <AccountVerification account={account} onVerified={onAccount} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="py-5">
          <EmptyHeader>
            <EmptyTitle>No platforms linked</EmptyTitle>
            <EmptyDescription>Link a handle to start importing your coding activity.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {platform && (
        <form onSubmit={link} className="grid gap-3">
          <fieldset disabled={disabled} className="grid min-w-0 gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-end">
            <div className="grid gap-1.5">
              <Label htmlFor="platform">Platform</Label>
              <Select value={platform} onValueChange={(next) => {
                setSelected(next);
                setHandle("");
                setLinkError("");
              }}>
                <SelectTrigger id="platform" className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {available.map(({ id, label }) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="handle">Coding handle</Label>
              <Input id="handle" className="h-10" value={handle} maxLength={100} autoComplete="off" autoCapitalize="none" spellCheck={false}
                aria-describedby="handle-feedback" aria-invalid={!!username && (!validFormat || currentCheck?.valid === false)}
                onChange={(event) => { setHandle(event.target.value); setLinkError(""); }} />
            </div>
            <Button variant="outline" type="submit" disabled={!currentCheck?.valid}><Link2 /> Link handle</Button>
          </fieldset>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <p id="handle-feedback" role="status" className={currentCheck?.valid ? "text-success" : "text-muted"}>
              {username
                ? validFormat ? currentCheck?.message ?? "Checking handle…" : "Enter a platform username using letters, numbers, periods, underscores, or hyphens."
                : "Enter your public username on the selected platform."}
            </p>
            {currentCheck?.valid === false && (
              <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setRetry((value) => value + 1)}>Check again</Button>
            )}
          </div>
          {linkError && <p role="alert" className="text-sm text-danger">{linkError}</p>}
        </form>
      )}
    </div>
  );
}
