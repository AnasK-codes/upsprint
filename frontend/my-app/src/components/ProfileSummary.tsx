import Image from "next/image";
import type { ReactNode } from "react";
import { ArrowUpRight, Flame, Trophy } from "lucide-react";
import { CoderAvatar } from "@/components/CoderAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import type { LinkedAccount } from "@/services/api";
import { platformName, platformProfileUrl } from "@/utils/platforms";

export function ProfileIdentity({ name, avatarUrl, batch, branch, accounts, email, action }: {
  name: string;
  avatarUrl?: string | null;
  batch?: string | null;
  branch?: string | null;
  accounts: LinkedAccount[];
  email?: string;
  action?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <CoderAvatar name={name} url={avatarUrl} size={80} className="size-16 ring-4 ring-white/80 shadow-md sm:size-20 [&_[data-slot=avatar-fallback]]:bg-accent-soft [&_[data-slot=avatar-fallback]]:text-xl [&_[data-slot=avatar-fallback]]:text-accent" />
        {action}
      </div>
      <h1 className="mt-4 break-words text-3xl font-bold tracking-tight text-ink sm:text-4xl">{name}</h1>
      {email && <p className="mt-1 break-all text-sm text-muted">{email}</p>}
      {(batch || branch || accounts.length > 0) && (
        <ul aria-label="Profile details" className="mt-3 flex flex-wrap gap-1.5">
          {batch && <li><Badge variant="secondary">Batch {batch}</Badge></li>}
          {branch && <li><Badge variant="secondary">{branch}</Badge></li>}
          {accounts.map((account) => (
            <li key={account.id} className="min-w-0 max-w-full">
              <Badge variant={account.verifiedAt || !email ? "default" : "secondary"} className="max-w-full break-all">
                {platformName(account.platform)} · @{account.username}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {!accounts.length && <p className="mt-3 text-sm text-muted">No {email ? "linked" : "public"} handles yet.</p>}
    </div>
  );
}

export function ProfileRank({ rank, score, streak, privateRank }: {
  rank?: number;
  score?: number;
  streak?: number;
  privateRank?: boolean;
}) {
  return (
    <section aria-label="Ranking summary" className="solar-inset relative h-full overflow-hidden p-4 sm:p-5">
      <Image src="/art/streak.webp" alt="" width={96} height={96} sizes="96px" aria-hidden="true" draggable={false} className="pointer-events-none absolute top-2 right-3 h-auto w-14 select-none drop-shadow-[0_10px_8px_rgb(124_45_8/0.25)]" />
      <p className="flex items-center gap-2 text-sm font-semibold text-muted"><Trophy size={16} aria-hidden="true" /> Global rank</p>
      <p className="mt-2 font-display text-4xl font-bold tracking-tight tabular-nums text-ink sm:text-5xl">{rank ? `#${rank.toLocaleString()}` : "Unranked"}</p>
      {privateRank && <p className="mt-1 text-xs text-muted">Visible in your groups.</p>}
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line/60 pt-3">
        <div><dt className="text-xs text-muted">Total score</dt><dd className="mt-1 font-semibold tabular-nums text-ink">{score?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? "—"}</dd></div>
        <div>
          <dt className="text-xs text-muted">Current streak</dt>
          <dd className="mt-1 flex items-center gap-1.5 font-semibold tabular-nums text-ink">
            {!!streak && <Flame size={14} aria-hidden="true" className="text-warning" />}{streak === undefined ? "—" : `${streak} days`}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function PublicHandles({ accounts }: { accounts: LinkedAccount[] }) {
  return (
    <section aria-labelledby="public-handles">
      <h2 id="public-handles" className="mb-3 text-xl font-bold text-ink">Verified platforms</h2>
      {accounts.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {accounts.map((account) => {
            const label = platformName(account.platform);
            const href = platformProfileUrl(account.platform, account.username);
            return <li key={account.id} className="min-w-0 solar-panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-ink">{label}</h3><Badge variant="success">Verified</Badge></div>
              <p className="mt-2 break-all text-sm text-muted">@{account.username}</p>
              {href && <Button asChild variant="outline" size="sm" className="mt-3"><a href={href} target="_blank" rel="noreferrer">Open {label} profile <ArrowUpRight /></a></Button>}
            </li>;
          })}
        </ul>
      ) : (
        <Empty className="solar-inset py-6"><EmptyHeader><EmptyTitle>No visible platforms</EmptyTitle><EmptyDescription>Verified handles appear here when this coder makes them public.</EmptyDescription></EmptyHeader></Empty>
      )}
    </section>
  );
}
