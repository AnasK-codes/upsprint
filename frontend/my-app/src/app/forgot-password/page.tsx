"use client";

import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { Field, inputClass } from "@/components/auth/AuthForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, api } from "@/services/api";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setBusy(true);
    setError("");
    try {
      setSent((await api.forgotPassword(email)).message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn’t reach UpSprint. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Forgot your password?" intro="We’ll email you a link to set a new one.">
      {sent ? (
        <p role="status" className="mt-6 rounded-2xl bg-success-soft px-3 py-2.5 text-sm text-success">{sent} Check your spam folder too.</p>
      ) : (
        <form className="mt-6 grid gap-3" onSubmit={submit} aria-busy={busy}>
          {error && <p role="alert" className="rounded-2xl bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>}
          <Field id="email" label="Email address" icon={Mail}>
            <Input id="email" name="email" type="email" placeholder="Email address" autoComplete="email" maxLength={254} required className={inputClass} />
          </Field>
          <Button className="mt-2 h-14 w-full text-base" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
        </form>
      )}
    </AuthCard>
  );
}
