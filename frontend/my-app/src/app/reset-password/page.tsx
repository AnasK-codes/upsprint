"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { Field, PasswordInput } from "@/components/auth/AuthForm";
import { Button } from "@/components/ui/button";
import { ApiError, api } from "@/services/api";

export default function ResetPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password !== form.get("confirmPassword")) {
      setError("Enter the same password in both fields.");
      return;
    }
    // The token sits after "#", which browsers never send to a server.
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) {
      setError("This reset link is incomplete. Request a new one.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.resetPassword(token, password);
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn’t reach UpSprint. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Set a new password" intro="You’ll be signed out on every device.">
      {done ? (
        <p role="status" className="mt-6 rounded-2xl bg-success-soft px-3 py-2.5 text-sm text-success">Password updated. Sign in with your new password.</p>
      ) : (
        <form className="mt-6 grid gap-3" onSubmit={submit} onChange={() => setError("")} aria-busy={busy}>
          {error && (
            <p role="alert" className="rounded-2xl bg-danger-soft px-3 py-2.5 text-sm text-danger">
              {error} <Link href="/forgot-password" className="font-semibold underline">Get a new link</Link>
            </p>
          )}
          <Field id="password" label="New password" icon={Lock}>
            <PasswordInput id="password" name="password" placeholder="New password" autoComplete="new-password" minLength={6} maxLength={72} required />
          </Field>
          <Field id="confirm-password" label="Confirm new password" icon={Lock}>
            <PasswordInput id="confirm-password" name="confirmPassword" placeholder="Confirm new password" autoComplete="new-password" maxLength={72} required />
          </Field>
          <Button className="mt-2 h-14 w-full text-base" type="submit" disabled={busy}>{busy ? "Saving…" : "Update password"}</Button>
        </form>
      )}
    </AuthCard>
  );
}
