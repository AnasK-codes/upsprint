"use client";

import { useState, type FormEvent } from "react";
import { api, type Group } from "@/services/api";
import { AutoHeight } from "@/components/ui/auto-height";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function GroupManagementModal({ invite, onClose, onGroupJoined, onRestoreFocus }: {
  invite: string | null;
  onClose: () => void;
  onGroupJoined: (group: Group) => void;
  onRestoreFocus: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>, mode: "create" | "join") {
    event.preventDefault();
    if (loading) return;
    const fields = new FormData(event.currentTarget);
    const value = String(fields.get("value")).trim();
    if (value.length < (mode === "create" ? 3 : 1)) {
      setError(mode === "create" ? "Enter a group name with at least 3 characters." : "Enter an invite code.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const group = mode === "create"
        ? await api.createGroup(value, String(fields.get("description")).trim() || undefined)
        : await api.joinGroup(value);
      onGroupJoined(group);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save the group. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !loading) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto solar-panel" showCloseButton={!loading}
        onCloseAutoFocus={(event) => { event.preventDefault(); onRestoreFocus(); }}>
        <DialogHeader>
          <DialogTitle>{invite ? "Join a study group" : "Create or join a group"}</DialogTitle>
          <DialogDescription>Create a private leaderboard or join one with an invite code.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={invite ? "join" : "create"} onValueChange={() => setError("")}>
          <TabsList aria-label="Group action">
            <TabsTrigger value="create" disabled={loading}>Create</TabsTrigger>
            <TabsTrigger value="join" disabled={loading}>Join</TabsTrigger>
          </TabsList>
          <AutoHeight>
            <TabsContent value="create" className="swap-in">
              <form id="create-group" onSubmit={(event) => void submit(event, "create")} onChange={() => setError("")}>
                <fieldset disabled={loading} className="grid min-w-0 gap-4 pt-3">
                  <div className="grid gap-1.5"><Label htmlFor="group-name-input">Group name</Label><Input id="group-name-input" name="value" minLength={3} maxLength={50} required /></div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="group-description-input">Description (optional)</Label>
                    <textarea id="group-description-input" name="description" maxLength={200} rows={3} className="w-full rounded-xl border border-control-line/70 bg-cream-high/70 p-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent" />
                  </div>
                </fieldset>
                <DialogFooter className="mt-4"><Button type="submit" disabled={loading}>{loading ? "Creating…" : "Create group"}</Button></DialogFooter>
              </form>
            </TabsContent>
            <TabsContent value="join" className="swap-in">
              <form id="join-group" onSubmit={(event) => void submit(event, "join")} onChange={() => setError("")}>
                <fieldset disabled={loading} className="grid min-w-0 gap-1.5 pt-3">
                  <Label htmlFor="group-invite-input">Invite code</Label>
                  <Input id="group-invite-input" name="value" maxLength={50} defaultValue={invite ?? ""} autoComplete="off" required />
                </fieldset>
                <DialogFooter className="mt-4"><Button type="submit" disabled={loading}>{loading ? "Joining…" : "Join group"}</Button></DialogFooter>
              </form>
            </TabsContent>
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          </AutoHeight>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
