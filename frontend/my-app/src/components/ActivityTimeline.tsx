import { ArrowUpRight, Check, Link2, Zap } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import type { Activity } from "@/services/api";

const marks = { rank_up: ArrowUpRight, solve: Check, connection: Link2 };

export default function ActivityTimeline({ activities, publicProfile, publicStreak, bare }: { activities: Activity[]; publicProfile?: boolean; publicStreak?: number; bare?: boolean }) {
  if (!activities.length && !publicStreak) return (
    <Empty className="solar-inset py-7">
      <EmptyHeader>
        <EmptyTitle>{publicProfile ? "No public streak" : "No recent activity"}</EmptyTitle>
        <EmptyDescription>{publicProfile ? "This profile shows the coder’s public streak. Detailed activity is private." : "Activity appears as coding platforms sync."}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );

  return (
    <ol className={bare ? "divide-y divide-line/60" : "divide-y divide-line/60 solar-panel px-4"}>
      {!!publicStreak && <li className="flex gap-3 py-3.5">
        <Zap className="mt-0.5 shrink-0 text-warning" size={16} aria-hidden="true" />
        <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{publicStreak}-day coding streak</p><p className="text-sm text-muted">Current public streak</p></div>
      </li>}
      {activities.map((activity) => {
        const Icon = marks[activity.type] ?? Check;
        return (
          <li key={activity.id} className="flex gap-3 py-3.5">
            <Icon className="mt-0.5 shrink-0 text-accent" size={16} aria-hidden="true" />
            <div className="min-w-0 flex-1 break-words">
              <p className="text-sm font-semibold text-ink">{activity.title}</p>
              <p className="text-sm text-muted">{activity.description}</p>
            </div>
            <time dateTime={activity.date} className="shrink-0 text-xs text-muted">
              {new Date(activity.date).toLocaleDateString(undefined, {
                // Daily counts belong to a UTC date; local time would show the day before in the Americas.
                month: "short", day: "numeric", timeZone: activity.type === "solve" ? "UTC" : undefined,
              })}
            </time>
          </li>
        );
      })}
    </ol>
  );
}
