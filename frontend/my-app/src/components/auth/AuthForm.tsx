"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Check, Code2, UsersRound } from "lucide-react";
import { API_BASE, ApiError, api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

function ProductPreview() {
  return (
    <aside className="relative flex min-w-0 flex-col justify-center overflow-hidden bg-accent-soft px-6 py-12 sm:px-10 lg:px-14">
      <div className="mx-auto grid w-full max-w-md gap-7">
        <div>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-accent"><Code2 size={18} /> UpSprint</p>
          <h2 className="max-w-[16ch] text-balance text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Your coding practice, in one profile.
          </h2>
          <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-muted">
            Link the platforms you already use and see how you rank with your study group.
          </p>
        </div>
        <figure className="auth-preview m-0 rounded-panel border border-line bg-surface">
          <figcaption className="flex items-baseline justify-between gap-2 px-4 py-4 text-sm font-semibold text-ink sm:px-5">
            Linked platforms <span className="text-xs font-normal text-muted">Example profile</span>
          </figcaption>
          <ul className="divide-y divide-line border-y border-line">
            {["LeetCode", "Codeforces", "CodeChef"].map((platform, index) => (
              <li key={platform} className="flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                <span className="text-ink">{platform}</span>
                {index < 2 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success"><Check size={14} /> Verified</span>
                ) : (
                  <span className="text-xs text-muted">Ready to link</span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted sm:px-5">
            <UsersRound size={15} /> Verified handles count in group rankings.
          </div>
        </figure>
      </div>
    </aside>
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

  return (
    <div className="bg-canvas px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-panel border border-line bg-surface lg:min-h-[640px] lg:grid-cols-[1fr_1.05fr]">
        <section aria-labelledby="auth-title" className="flex items-center justify-center px-5 py-9 sm:px-12 sm:py-12">
          <div className="w-full max-w-sm">
            <h1 id="auth-title" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{signup ? "Create your account" : "Sign in to UpSprint"}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {signup ? "Set up your coding profile and join the people you practise with." : "Pick up with your coding profile and private groups."}
            </p>
            {error && <p role="alert" className="mt-5 flex items-start gap-2 rounded-control bg-danger-soft px-3 py-2.5 text-sm text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p>}
            <Button asChild variant="outline" className="mt-6 h-11 w-full">
              <a href={`${API_BASE}/auth/google`}><GoogleMark /> Continue with Google</a>
            </Button>
            <div className="my-5 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
              Or use email
            </div>
            <form className="grid gap-3.5" onSubmit={submit} onChange={() => setError("")} aria-busy={busy}>
              {signup && <div className="grid gap-1.5"><Label htmlFor="name">Full name</Label><Input id="name" name="name" autoComplete="name" maxLength={100} required /></div>}
              <div className="grid gap-1.5"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required /></div>
              <div className="grid gap-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"}
                  minLength={signup ? 6 : undefined} maxLength={signup ? 72 : 128} aria-describedby={signup ? "password-hint" : undefined} required />
                {signup && <p id="password-hint" className="text-xs text-muted">Use at least 6 characters.</p>}
              </div>
              {signup && <div className="grid gap-1.5"><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" maxLength={72} required /></div>}
              <Button className="mt-1 h-11 w-full" type="submit" disabled={busy}>
                {busy ? (signup ? "Creating account…" : "Signing in…") : (signup ? "Create account" : "Sign in")}
                <ArrowRight aria-hidden="true" />
              </Button>
            </form>
            <p className="mt-5 text-sm text-muted">
              {signup ? "Already have an account?" : "New to UpSprint?"}{" "}
              <Link href={signup ? "/login" : "/signup"} className="font-semibold text-accent underline-offset-4 hover:underline">
                {signup ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </div>
        </section>
        <ProductPreview />
      </div>
    </div>
  );
}
