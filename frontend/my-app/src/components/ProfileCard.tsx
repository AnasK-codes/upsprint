"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ChartNoAxesColumn, Edit2 } from "lucide-react";
import { ProfileIdentity, ProfileRank } from "@/components/ProfileSummary";
import { Button } from "@/components/ui/button";
import { HoverComet } from "@/components/HoverComet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { UserProfile } from "@/services/api";

const BRANCHES = ["CSE", "IT", "ECE", "ME", "EE", "CE", "CHE"];
const NONE = "none";

const thisYear = new Date().getFullYear();
const BATCH_YEARS = Array.from({ length: 12 }, (_, index) => String(thisYear - 4 + index));

const TIMEZONES = (() => {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return zones.includes("UTC") ? zones : ["UTC", ...zones];
})();

/** Styled dropdown that submits through the surrounding form. `optional` adds a "Not set" entry. */
function Dropdown({ id, name, label, options, defaultValue, optional, placeholder }: {
  id: string; name: string; label: string; options: string[]; defaultValue?: string | null; optional?: boolean; placeholder: string;
}) {
  const initial = defaultValue && options.includes(defaultValue) ? defaultValue : optional ? NONE : undefined;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select name={name} defaultValue={initial}>
        <SelectTrigger id={id} className="h-10 w-full"><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent className="max-h-[min(20rem,60dvh)]">
          {optional && <SelectItem value={NONE}>Not set</SelectItem>}
          {options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function ProfileCard({ user, stats, onUpdate }: {
  user: UserProfile;
  stats?: { rank: number; score: number; streak: number };
  onUpdate: (data: Partial<UserProfile>) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name")).trim();
    const batch = String(fields.get("batch") ?? "").trim().replace(NONE, "");
    const branch = String(fields.get("branch") ?? "").trim().replace(NONE, "");
    const avatarUrl = String(fields.get("avatarUrl")).trim();
    const timezone = String(fields.get("timezone")).trim();
    if (!timezone) {
      setError("Enter a time zone, such as Asia/Kolkata.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onUpdate({ name: name || undefined, batch: batch || null, branch: branch || null, avatarUrl: avatarUrl || null, timezone });
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save your profile. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const rank = <ProfileRank rank={stats?.rank} score={stats?.score} streak={user.combinedStreak ?? stats?.streak}
    privateRank={user.leaderboardVisibility === "GROUPS_ONLY"} />;

  return (
    <div className="grid gap-5 solar-panel p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)]">
      <Dialog open={open} onOpenChange={(value) => { if (!saving) { setError(""); setOpen(value); } }}>
        <ProfileIdentity name={user.name || "Your profile"} avatarUrl={user.avatarUrl} batch={user.batch} branch={user.branch}
          email={user.email} accounts={user.accounts}
          action={<div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href="/dashboard"><ChartNoAxesColumn /> View dashboard</Link></Button><DialogTrigger asChild><Button variant="outline" size="sm"><Edit2 /> Edit profile</Button></DialogTrigger></div>} />
        <DialogContent className="max-h-[90dvh] overflow-y-auto solar-panel" showCloseButton={!saving}>
          <DialogHeader><DialogTitle>Edit profile</DialogTitle><DialogDescription>Manage the details shown on your UpSprint profile.</DialogDescription></DialogHeader>
          <form onSubmit={save} onChange={() => setError("")}>
            <fieldset disabled={saving} className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="profile-name">Full name</Label><Input id="profile-name" name="name" autoComplete="name" maxLength={100} defaultValue={user.name ?? ""} /></div>
              <Dropdown id="profile-batch" name="batch" label="Batch" placeholder="Select a year" optional options={user.batch && !BATCH_YEARS.includes(user.batch) ? [user.batch, ...BATCH_YEARS] : BATCH_YEARS} defaultValue={user.batch} />
              <Dropdown id="profile-branch" name="branch" label="Branch" placeholder="Select a branch" optional options={BRANCHES} defaultValue={user.branch} />
              <div className="sm:col-span-2"><Dropdown id="profile-zone" name="timezone" label="Time zone" placeholder="Select a time zone" options={user.timezone && !TIMEZONES.includes(user.timezone) ? [user.timezone, ...TIMEZONES] : TIMEZONES} defaultValue={user.timezone ?? "UTC"} /></div>
              <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="profile-avatar">Avatar URL</Label><Input id="profile-avatar" name="avatarUrl" type="url" maxLength={2048} defaultValue={user.avatarUrl ?? ""} /></div>
            </fieldset>
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <DialogFooter className="mt-4"><Button variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} type="submit">{saving ? "Saving…" : "Save profile"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {stats?.rank ? <HoverComet depth={3}>{rank}</HoverComet> : rank}
    </div>
  );
}
