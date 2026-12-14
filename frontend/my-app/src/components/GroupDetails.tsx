"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCopy, Link2, LogOut, Share2, Users } from "lucide-react";
import { api, type Group } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { groupInviteHref } from "@/utils/groupInvite";
import { CoderAvatar } from "@/components/CoderAvatar";
import { ConfirmAction } from "@/components/ConfirmAction";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function GroupDetails({ group, viewerId, onLeave, onRestoreFocus }: {
  group: Group;
  viewerId?: number;
  onLeave: () => void;
  onRestoreFocus: () => void;
}) {
  const members = useQuery({ queryKey: ["group-members", group.id, viewerId], queryFn: () => api.getGroupMembers(group.id) });
  const { success, error } = useToast();
  const [showInvite, setShowInvite] = useState(false);
  const inviteInput = useRef<HTMLInputElement>(null);
  const invite = typeof window === "undefined" ? "" : window.location.origin + groupInviteHref(group.code);

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      success(`${label} copied.`);
    } catch {
      setShowInvite(true);
      requestAnimationFrame(() => {
        inviteInput.current?.focus();
        inviteInput.current?.select();
      });
      error("Copy the invite link manually.");
    }
  }

  async function share() {
    if (!navigator.share) {
      await copy(invite, "Invite link");
      return;
    }
    try {
      await navigator.share({ title: group.name, text: `Join my study group on UpSprint.`, url: invite });
    } catch (err) {
      if (!(err instanceof Error) || err.name !== "AbortError") await copy(invite, "Invite link");
    }
  }

  return (
    <section aria-labelledby="group-name" className="grid gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0">
        <Badge variant="secondary">Private group</Badge>
        <h2 id="group-name" className="mt-2 break-words text-2xl font-semibold tracking-tight text-ink">{group.name}</h2>
        {group.description && <p className="mt-1 break-words text-sm leading-relaxed text-muted">{group.description}</p>}
        <div className="mt-4 rounded-control bg-canvas p-3 sm:p-4">
          <p className="text-sm font-medium text-muted">Invite code</p>
          <p className="mt-1 select-all break-all font-mono text-lg font-semibold text-ink">{group.code}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void copy(group.code, "Invite code")}><ClipboardCopy /> Copy code</Button>
            <Button variant="outline" size="sm" onClick={() => void copy(invite, "Invite link")}><Link2 /> Copy link</Button>
            <Button variant="ghost" size="sm" onClick={() => void share()}><Share2 /> Share invite</Button>
          </div>
          {showInvite && <label className="mt-3 grid gap-1 text-sm text-muted">
            Invite link
            <input ref={inviteInput} className="w-full rounded-control border border-line bg-surface px-2 py-1.5 text-ink" value={invite} readOnly onFocus={(event) => event.currentTarget.select()} />
          </label>}
        </div>
        <div className="mt-3">
          <ConfirmAction
            trigger={<Button variant="ghost" size="sm" className="text-danger"><LogOut /> Leave group</Button>}
            title={`Leave ${group.name}?`}
            description="You’ll lose access to this group’s members and rankings. You can join again with a valid invitation."
            actionLabel="Leave group"
            onRestoreFocus={onRestoreFocus}
            onConfirm={async () => { await api.leaveGroup(group.id); onLeave(); }} />
        </div>
      </div>

      <div className="min-w-0 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
        <h3 className="mb-3 flex items-center gap-2 font-semibold text-ink"><Users size={17} aria-hidden="true" /> Members {members.data && <span className="text-sm font-normal tabular-nums text-muted">({members.data.length})</span>}</h3>
        {members.isPending && <div role="status" aria-label="Loading members" className="grid gap-2">
          {[1, 2, 3].map((index) => <Skeleton key={index} className="h-10" />)}
        </div>}
        {members.isError && <div className="flex flex-wrap items-center gap-2 text-sm">
          <p role="alert" className="text-danger">Couldn’t load members.</p>
          <Button variant="outline" size="sm" onClick={() => void members.refetch()}>Retry</Button>
        </div>}
        {members.data?.length === 0 && <p className="text-sm text-muted">There are no members to show.</p>}
        {!!members.data?.length && <ul className="max-h-52 overflow-auto divide-y divide-line">
          {members.data.map(({ id, user, role, joinedAt }) => {
            const name = user.name || "Unnamed member";
            return <li key={id} className="flex items-center gap-2 py-2.5 pr-1">
              <CoderAvatar name={name} url={user.avatarUrl} />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-ink">{name}{user.id === viewerId && <span className="text-muted"> (you)</span>}</p>
                <p className="text-xs text-muted">Joined <time dateTime={joinedAt}>{new Date(joinedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time></p>
              </div>
              <Badge variant={role === "ADMIN" ? "default" : "secondary"}>{role === "ADMIN" ? "Admin" : "Member"}</Badge>
            </li>;
          })}
        </ul>}
      </div>
    </section>
  );
}
