"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCopy, Link2, Lock, LogOut, Search, Share2, ShieldCheck, Users } from "lucide-react";
import { api, type Group } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { groupInviteHref } from "@/utils/groupInvite";
import { CoderAvatar } from "@/components/CoderAvatar";
import { ConfirmAction } from "@/components/ConfirmAction";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

const MEMBER_BATCH = 100;

export default function GroupDetails({ group, viewerId, onLeave, onRestoreFocus }: {
  group: Group;
  viewerId?: number;
  onLeave: () => void;
  onRestoreFocus: () => void;
}) {
  const members = useQuery({ queryKey: ["group-members", group.id, viewerId], queryFn: () => api.getGroupMembers(group.id) });
  const { success, error } = useToast();
  const [showInvite, setShowInvite] = useState(false);
  // Large groups have thousands of members; render them in batches to keep the page responsive.
  const [visible, setVisible] = useState(MEMBER_BATCH);
  const inviteInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const matches = (members.data ?? []).filter(({ user }) => (user.name ?? "").toLowerCase().includes(term));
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
    <section aria-labelledby="group-name" className="rise grid overflow-hidden solar-panel lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col">
        <div className="relative overflow-hidden bg-[linear-gradient(135deg,#4a121b_0%,#7a2418_55%,#c2510f_100%)] p-5 text-white sm:p-7">
          <span aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full bg-[#ffc53d]/30 blur-2xl" />
          <span aria-hidden className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/14%)_1px,transparent_1px)] [background-size:16px_16px] [mask-image:linear-gradient(120deg,transparent_30%,#000)]" />
          <div className="relative flex items-center gap-3">
            <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#ffe08a] to-[#f59e0b] font-display text-2xl font-extrabold text-[#370e13] shadow-lg">{Array.from(group.name.trim())[0]?.toUpperCase()}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold tracking-wider uppercase"><Lock size={12} aria-hidden />Private group</span>
          </div>
          <h2 id="group-name" className="relative mt-4 line-clamp-2 [overflow-wrap:anywhere] text-2xl font-extrabold tracking-tight sm:text-3xl" title={group.name}>{group.name}</h2>
          {group.description && <p className="relative mt-2 line-clamp-2 [overflow-wrap:anywhere] text-sm leading-relaxed text-white/85" title={group.description}>{group.description}</p>}
          {!!members.data?.length && <div className="relative mt-4 flex items-center gap-3">
            <span aria-hidden className="flex -space-x-2.5">
              {members.data.slice(0, 5).map(({ id, user }) => <CoderAvatar key={id} name={user.name || "Member"} url={user.avatarUrl} className="ring-2 ring-white/90" />)}
            </span>
            <span className="text-sm font-semibold">{members.data.length.toLocaleString()} {members.data.length === 1 ? "member" : "members"}</span>
          </div>}
        </div>

        <div className="grid gap-3 p-5 sm:p-7">
          {/* Styled like a ticket: the code on one side of a tear line, the actions on the other. */}
          <div className="relative rounded-2xl border-2 border-dashed border-[#f5a524]/70 bg-[#fff4d6]/70 p-4">
            <p className="text-xs font-bold tracking-widest text-muted uppercase">Invite code</p>
            <p className="mt-1 flex flex-wrap gap-1.5 select-all" aria-label={group.code}>
              {Array.from(group.code).map((char, index) => <span key={index} aria-hidden className="grid h-10 min-w-8 place-items-center rounded-lg border border-[#f5a524]/40 bg-white px-1 font-mono text-xl font-bold text-ink shadow-sm">{char}</span>)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 border-t-2 border-dashed border-[#f5a524]/40 pt-3">
              <Button size="sm" className="rounded-full" onClick={() => void share()}><Share2 /> Share invite</Button>
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => void copy(group.code, "Invite code")}><ClipboardCopy /> Copy code</Button>
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => void copy(invite, "Invite link")}><Link2 /> Copy link</Button>
            </div>
            {showInvite && <label className="mt-3 grid gap-1 text-sm text-muted">
              Invite link
              <input ref={inviteInput} className="w-full rounded-control solar-inset px-2 py-1.5 text-ink" value={invite} readOnly onFocus={(event) => event.currentTarget.select()} />
            </label>}
          </div>
          <div>
            <ConfirmAction
              trigger={<Button variant="ghost" size="sm" className="text-danger"><LogOut /> Leave group</Button>}
              title={`Leave ${group.name}?`}
              description="You’ll lose access to this group’s members and rankings. You can join again with a valid invitation."
              actionLabel="Leave group"
              onRestoreFocus={onRestoreFocus}
              onConfirm={async () => { await api.leaveGroup(group.id); onLeave(); }} />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col border-t border-line p-4 sm:p-6 lg:border-t-0 lg:border-l">
        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink"><Users size={18} aria-hidden="true" /> Members</h3>
        {members.isPending && <div role="status" aria-label="Loading members" className="grid gap-2">
          {[1, 2, 3, 4].map((index) => <Skeleton key={index} className="h-12" />)}
        </div>}
        {members.isError && <div className="flex flex-wrap items-center gap-2 text-sm">
          <p role="alert" className="text-danger">Couldn’t load members.</p>
          <Button variant="outline" size="sm" onClick={() => void members.refetch()}>Retry</Button>
        </div>}
        {members.data?.length === 0 && <p className="text-sm text-muted">There are no members to show.</p>}
        {!!members.data?.length && <>
          <label className="mb-3 flex h-10 items-center gap-2 rounded-full border border-control-line bg-white/70 px-3.5 focus-within:outline-2 focus-within:outline-accent">
            <Search size={16} aria-hidden className="shrink-0 text-muted" />
            <span className="sr-only">Search members</span>
            <input type="search" value={search} placeholder="Search members"
              onChange={(event) => { setSearch(event.target.value); setVisible(MEMBER_BATCH); }}
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
          </label>
          {!matches.length && <p role="status" className="text-sm text-muted">No member matches that name.</p>}
          {/* On wide screens the list fills whatever height the left column takes. */}
          <div className="relative min-h-72 flex-1">
            <ul className="absolute inset-0 grid grid-cols-[minmax(0,1fr)] content-start gap-1 overflow-x-hidden overflow-y-auto pr-1">
              {matches.slice(0, visible).map(({ id, user, role, joinedAt }) => {
                const name = user.name || "Unnamed member";
                return <li key={id} className={cn("flex items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-[#ffe9c4]/60", user.id === viewerId && "bg-[#ffe3a8]/60")}>
                  <CoderAvatar name={name} url={user.avatarUrl} size={40} className="size-10 ring-2 ring-white" />
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-baseline gap-1 text-sm font-semibold text-ink"><span className="truncate" title={name}>{name}</span>{user.id === viewerId && <span className="shrink-0 font-normal text-muted">(you)</span>}</p>
                    <p className="text-xs text-muted">Joined <time dateTime={joinedAt}>{new Date(joinedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time></p>
                  </div>
                  {role === "ADMIN" && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-on-accent"><ShieldCheck size={12} aria-hidden />Admin</span>}
                </li>;
              })}
              {matches.length > visible && <li>
                <Button variant="ghost" size="sm" onClick={() => setVisible((count) => count + MEMBER_BATCH)}>
                  Show more ({(matches.length - visible).toLocaleString()} left)
                </Button>
              </li>}
            </ul>
          </div>
        </>}
      </div>
    </section>
  );
}
