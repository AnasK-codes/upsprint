"use client";

import { RowsSkeleton } from "@/components/skeletons";
import { useEffect, useState, type FormEvent } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, type Group } from "@/services/api";
import { clearGroupInvite, pendingGroupInvite } from "@/utils/groupInvite";

export function GroupSetup({ disabled, onSaving, onMembership }: {
  disabled: boolean;
  onSaving: (saving: boolean) => void;
  onMembership: (hasGroups: boolean) => void;
}) {
  const [groups, setGroups] = useState<Group[]>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [invite] = useState(pendingGroupInvite);

  useEffect(() => {
    let cancelled = false;
    api.getUserGroups().then((data) => {
      if (cancelled) return;
      setGroups(data);
      onMembership(data.length > 0);
    }).catch(() => {
      if (!cancelled) setLoadError(true);
    });
    return () => { cancelled = true; };
  }, [attempt, onMembership]);

  async function save(event: FormEvent<HTMLFormElement>, create: boolean) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const nameOrCode = String(data.get("group")).trim();
    if (nameOrCode.length < (create ? 3 : 1)) {
      setError(create ? "Enter a group name with at least 3 characters." : "Enter an invite code.");
      return;
    }
    onSaving(true);
    setError("");
    try {
      const group = create
        ? await api.createGroup(nameOrCode, String(data.get("description")).trim() || undefined)
        : await api.joinGroup(nameOrCode);
      setGroups((current) => [...(current ?? []).filter(({ id }) => id !== group.id), group]);
      onMembership(true);
      if (!create) clearGroupInvite(nameOrCode);
      form.reset();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn’t save your group. Try again.");
    } finally {
      onSaving(false);
    }
  }

  return (
    <div className="grid gap-4">
      {loadError ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <p role="alert" className="text-danger">Couldn’t load your groups.</p>
          <Button variant="outline" size="sm" onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>Retry</Button>
        </div>
      ) : !groups ? (
        <RowsSkeleton rows={2} label="Loading your groups" />
      ) : groups.length ? (
        <ul aria-label="Your groups" className="divide-y divide-line/60 solar-inset">
          {groups.map((group) => <li key={group.id} className="break-words px-4 py-3 text-sm font-medium text-ink">{group.name}</li>)}
        </ul>
      ) : (
        <Empty className="py-5">
          <EmptyHeader>
            <EmptyTitle>No groups yet</EmptyTitle>
            <EmptyDescription>Use an invite code from a friend or create a group for your study circle.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <Tabs defaultValue="join" onValueChange={() => setError("")}>
        <TabsList aria-label="Group action">
          <TabsTrigger value="join" disabled={disabled}>Join a group</TabsTrigger>
          <TabsTrigger value="create" disabled={disabled}>Create a group</TabsTrigger>
        </TabsList>
        <TabsContent value="join">
          <form onSubmit={(event) => void save(event, false)} onChange={() => setError("")}>
            <fieldset disabled={disabled || !groups} className="grid min-w-0 gap-3 pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="grid gap-1.5"><Label htmlFor="invite-code">Invite code</Label><Input id="invite-code" name="group" defaultValue={invite ?? ""} maxLength={50} autoComplete="off" required /></div>
              <Button type="submit" variant="outline">Join group</Button>
            </fieldset>
          </form>
        </TabsContent>
        <TabsContent value="create">
          <form onSubmit={(event) => void save(event, true)} onChange={() => setError("")}>
            <fieldset disabled={disabled || !groups} className="grid min-w-0 gap-3 pt-3">
              <div className="grid gap-1.5"><Label htmlFor="group-name">Group name</Label><Input id="group-name" name="group" minLength={3} maxLength={50} required /></div>
              <div className="grid gap-1.5"><Label htmlFor="group-description">Description (optional)</Label><Input id="group-description" name="description" maxLength={200} /></div>
              <Button type="submit" variant="outline" className="justify-self-start">Create group</Button>
            </fieldset>
          </form>
        </TabsContent>
      </Tabs>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
