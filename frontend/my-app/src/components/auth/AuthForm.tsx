"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, UserRound, type LucideIcon } from "lucide-react";
import { BoltMark } from "@/components/marketing/landing/icons";
import { API_BASE, ApiError, api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/utils/cn";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

/** Icon-led input; the visible label is the placeholder, the real label is for screen readers. */
export function Field({ id, label, icon: Icon, className, children }: {
  id: string; label: string; icon: LucideIcon; className?: string; children: ReactNode;
}) {
  return (
    <div className={cn("relative", className)}>
      <Label htmlFor={id} className="sr-only">{label}</Label>
      <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-[1.15rem] -translate-y-1/2 text-ink/80" />
      {children}
    </div>
  );
}

export const inputClass = "h-14 rounded-2xl border-white/70 bg-white/55 pl-12 text-[0.9375rem] shadow-[inset_0_1px_2px_rgb(120_53_15/6%),0_4px_12px_rgb(120_53_15/5%)] placeholder:text-ink/55";

export function PasswordInput({ id, name, placeholder, ...props }: React.ComponentProps<"input"> & { id: string; name: string }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Input id={id} name={name} type={shown ? "text" : "password"} placeholder={placeholder} className={cn(inputClass, "pr-12")} {...props} />
      <button type="button" onClick={() => setShown((value) => !value)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
        className="absolute top-1/2 right-3 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-ink/70 hover:bg-cream/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
        {shown ? <EyeOff className="size-[1.15rem]" aria-hidden /> : <Eye className="size-[1.15rem]" aria-hidden />}
      </button>
    </>
  );
}

export function AuthForm({ mode, oauthError = false }: { mode: "login" | "signup"; oauthError?: boolean }) {
  const signup = mode === "signup";
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(oauthError ? "Google sign-in didn’t finish. Try again or continue with email." : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setError("");
    if (signup && password !== form.get("confirmPassword")) {
      setError("Enter the same password in both fields.");
      return;
    }
    setBusy(true);
    let authenticated = false;
    try {
      if (signup) await api.register({ name: String(form.get("name")).trim(), email, password });
      else await api.login({ email, password });
      authenticated = true;
      await login();
    } catch (err) {
      if (authenticated) setError(signup
        ? "Your account was created, but your session couldn’t load. Sign in to continue."
        : "Your session couldn’t load. Check your connection and try signing in again.");
      else if (err instanceof ApiError && err.status === 401) setError("Check your email and password and try again.");
      else setError(err instanceof ApiError ? err.message : "Couldn’t reach UpSprint. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const social = "h-12 w-full justify-center rounded-2xl";
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <section aria-labelledby="auth-title" className="solar-panel auth-preview relative w-full max-w-[26rem] !rounded-[2rem] px-6 py-8 sm:px-9 sm:py-10">
        <Link href="/" className="mx-auto flex w-fit items-center gap-2.5 rounded-full font-display text-2xl font-bold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
          <BoltMark size={44} /> UpSprint
        </Link>
        <h1 id="auth-title" className="mt-6 text-center text-4xl font-bold tracking-tight text-ink">{signup ? "Join UpSprint!" : "Welcome back!"}</h1>
        <p className="mt-2 text-center text-base text-ink/80">
          {signup ? "Create your account and start racing" : "Sign in to continue your coding journey"}
        </p>
        {error && <p role="alert" className="mt-5 flex items-start gap-2 rounded-2xl bg-danger-soft px-3 py-2.5 text-sm text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p>}

        <form className="mt-6 grid gap-3" onSubmit={submit} onChange={() => setError("")} aria-busy={busy}>
          {signup && <Field id="name" label="Full name" icon={UserRound}><Input id="name" name="name" placeholder="Full name" autoComplete="name" maxLength={100} required className={inputClass} /></Field>}
          <Field id="email" label="Email address" icon={Mail}><Input id="email" name="email" type="email" placeholder="Email address" autoComplete="email" maxLength={254} required className={inputClass} /></Field>
          <Field id="password" label="Password" icon={Lock}>
            <PasswordInput id="password" name="password" placeholder="Password" autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 6 : undefined} maxLength={signup ? 72 : 128} aria-describedby={signup ? "password-hint" : undefined} required />
          </Field>
          {!signup && <Link href="/forgot-password" className="-mt-1 justify-self-end px-1 text-sm font-semibold text-ink underline-offset-4 hover:underline">Forgot password?</Link>}
          {signup && <p id="password-hint" className="-mt-1 px-1 text-xs text-muted">Use at least 6 characters.</p>}
          {signup && <Field id="confirm-password" label="Confirm password" icon={Lock}><PasswordInput id="confirm-password" name="confirmPassword" placeholder="Confirm password" autoComplete="new-password" maxLength={72} required /></Field>}
          <Button className="mt-2 h-14 w-full text-base" type="submit" disabled={busy}>
            {busy ? (signup ? "Creating account…" : "Signing in…") : (signup ? "Create Account" : "Sign In")}
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-sm text-ink/70 before:h-px before:flex-1 before:bg-ink/10 after:h-px after:flex-1 after:bg-ink/10">or</div>

        <div className="grid gap-2">
          <Button asChild variant="outline" className={social}>
            <a href={`${API_BASE}/auth/google`}><GoogleMark /> Continue with Google</a>
          </Button>
        </div>

        <p className="mt-4 text-center text-xs text-muted">
          By continuing, you agree to our{" "}
          <Link href="/terms" className="font-semibold underline underline-offset-4">Terms</Link> and{" "}
          <Link href="/privacy" className="font-semibold underline underline-offset-4">Privacy Policy</Link>.
        </p>

        <p className="mt-6 text-center text-sm text-ink/80">
          {signup ? "Already have an account?" : "Don’t have an account?"}{" "}
          <Link href={signup ? "/login" : "/signup"} className="font-semibold text-ink underline-offset-4 hover:underline">
            {signup ? "Sign in" : "Sign up"}
          </Link>
        </p>
      </section>
    </div>
  );
}
