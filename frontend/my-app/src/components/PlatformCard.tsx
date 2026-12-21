import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ConfirmAction";
import type { LinkedAccount } from "@/services/api";
import { platformName } from "@/utils/platforms";
import { AtCoderGlyph, CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "@/components/marketing/landing/icons";

const glyphs: Record<string, typeof LeetCodeGlyph> = { leetcode: LeetCodeGlyph, codeforces: CodeforcesGlyph, codechef: CodeChefGlyph, atcoder: AtCoderGlyph };

export default function PlatformCard({ platform, account, onConnect, onDisconnect, onChangeHandle, onRestoreFocus, ownership, bare }: {
  platform: string;
  account?: LinkedAccount;
  onConnect: () => void;
  onDisconnect: () => Promise<void>;
  onChangeHandle: () => void;
  onRestoreFocus: () => void;
  ownership?: ReactNode;
  /** Render without its own surface, for use inside a tile that already has one. */
  bare?: boolean;
}) {
  const label = platformName(platform);
  const Glyph = glyphs[platform];
  // Inside a bento tile the text drifts right on hover, like the other tiles.
  const drift = bare ? "transition duration-200 group-hover/bento:translate-x-1.5" : "";
  const status = !account ? undefined
    : account.syncStatus === "FAILED" ? { text: "Sync failed", variant: "destructive" as const }
    : !account.verifiedAt ? { text: "Unverified", variant: "warning" as const }
    : account.syncStatus === "PENDING_SYNC" ? { text: "Syncing…", variant: "secondary" as const }
    : { text: "Connected", variant: "success" as const };
  return (
    <article className={bare ? "flex h-full min-w-0 flex-col" : "flex min-w-0 flex-col solar-panel p-4"}>
      <div className={`flex flex-wrap items-center justify-between gap-2 ${drift}`}>
        <h3 className="flex items-center gap-2.5 font-display text-lg font-bold text-ink">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl solar-inset">{Glyph && <Glyph size={20} />}</span>
          {label}
        </h3>
        {status && <Badge role="status" variant={status.variant} className="shrink-0">{status.text}</Badge>}
      </div>
      {account ? (
        <>
          <p className={`mt-3 inline-flex w-fit max-w-full items-center rounded-full bg-ink/5 px-3 py-1 font-mono text-[0.8125rem] text-ink ${drift}`}>
            <span className="truncate">@{account.username}</span>
          </p>
          {account.syncStatus === "FAILED" && account.lastError && <p className="mt-2 break-words text-xs text-danger">{account.lastError}</p>}
          {(platform === "codechef" || platform === "atcoder") && account.syncStatus === "OK" && account.activitySupported === false && (
            <p className="mt-2 text-xs text-muted">Daily activity is unavailable for this platform.</p>
          )}
          {platform === "atcoder" && account.syncStatus === "OK" && (
            <p className="mt-2 text-xs text-muted">AtCoder shows rating and rank only. It is not part of the global leaderboard score yet.</p>
          )}
          <div className="flex-1">{ownership}</div>
          <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-line/60 pt-3">
            <Button variant="outline" size="sm" aria-label={`Change handle on ${label}`} onClick={onChangeHandle}>Change handle</Button>
            <ConfirmAction trigger={<Button variant="ghost" size="sm" className="text-danger" aria-label={`Disconnect ${label}`}>Disconnect</Button>}
              title={`Disconnect ${label}?`}
              description={`UpSprint will stop syncing @${account.username}. This account’s activity and ranking data will be removed from your profile.`}
              actionLabel="Disconnect" onConfirm={onDisconnect} onRestoreFocus={onRestoreFocus} />
          </div>
        </>
      ) : (
        <div className="mt-3 flex flex-1 flex-col items-start gap-3">
          <p className={`text-sm leading-relaxed text-muted ${drift}`}>Link your {label} handle to import your stats and compete on the leaderboard.</p>
          <Button variant="outline" size="sm" className="mt-auto" aria-label={`Connect handle on ${label}`} onClick={onConnect}><Plus /> Connect handle</Button>
        </div>
      )}
    </article>
  );
}
