import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ConfirmAction";
import type { LinkedAccount } from "@/services/api";
import { platformName } from "@/utils/platforms";
import { AtCoderGlyph, CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "@/components/marketing/landing/icons";

const glyphs: Record<string, typeof LeetCodeGlyph> = { leetcode: LeetCodeGlyph, codeforces: CodeforcesGlyph, codechef: CodeChefGlyph, atcoder: AtCoderGlyph };

export default function PlatformCard({ platform, account, onConnect, onDisconnect, onChangeHandle, onRestoreFocus, ownership }: {
  platform: string;
  account?: LinkedAccount;
  onConnect: () => void;
  onDisconnect: () => Promise<void>;
  onChangeHandle: () => void;
  onRestoreFocus: () => void;
  ownership?: ReactNode;
}) {
  const label = platformName(platform);
  return (
    <article className="flex min-w-0 flex-col solar-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">{(() => { const Glyph = glyphs[platform]; return Glyph ? <Glyph size={20} /> : null; })()}{label}</h3>
        {account && <Badge role="status" variant={account.syncStatus === "FAILED" ? "destructive" : "secondary"}>
          {account.syncStatus === "PENDING_SYNC" ? "Syncing…" : account.syncStatus === "FAILED" ? "Sync failed" : "Connected"}
        </Badge>}
      </div>
      {account ? (
        <>
          <p className="mt-2 break-all text-sm text-muted">@{account.username}</p>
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
          <p className="text-sm text-muted">No handle connected.</p>
          <Button variant="outline" size="sm" className="mt-auto" aria-label={`Connect handle on ${label}`} onClick={onConnect}><Plus /> Connect handle</Button>
        </div>
      )}
    </article>
  );
}
