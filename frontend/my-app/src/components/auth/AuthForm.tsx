"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, ArrowRight, Check, UsersRound } from "lucide-react";
import { BoltMark, CodeChefGlyph, CodeforcesGlyph, LeetCodeGlyph } from "@/components/marketing/landing/icons";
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

const platformRows = [
  { name: "LeetCode", Glyph: LeetCodeGlyph, linked: true },
  { name: "Codeforces", Glyph: CodeforcesGlyph, linked: true },
  { name: "CodeChef", Glyph: CodeChefGlyph, linked: false },
];

function Float({ src, size, className, delay = 0 }: { src: string; size: number; className: string; delay?: number }) {
  return (
    <Image src={src} alt="" width={size} height={size} sizes={`${size}px`} draggable={false} aria-hidden="true"
      style={{ animationDelay: `${delay}s` }}
      className={`pointer-events-none absolute h-auto select-none drop-shadow-[0_12px_10px_rgb(124_45_8/0.28)] motion-safe:animate-[auth-float_6s_ease-in-out_infinite] ${className}`} />
  );
}

function ProductPreview() {
  return (
    <aside className="relative hidden min-w-0 flex-col justify-center overflow-hidden bg-gradient-to-br from-cream/30 via-transparent to-solar/25 px-6 py-12 sm:px-10 lg:flex lg:px-14">
      <Float src="/art/streak.webp" size={96} delay={0.4} className="top-8 right-8 w-20 rotate-6 xl:w-24" />
      <Float src="/art/leetcode.webp" size={88} delay={1.2} className="right-4 bottom-10 w-16 -rotate-6 xl:w-20" />
      <div className="relative mx-auto grid w-full max-w-md gap-7">
        <div>
          <p className="mb-3 inline-flex items-center gap-2.5 font-display text-base font-bold text-ink"><BoltMark size={28} /> UpSprint</p>
          <h2 className="max-w-[16ch] text-balance text-4xl leading-[1.05] font-bold tracking-tight text-ink xl:text-5xl">
            Your coding practice, in one profile.
          </h2>
          <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-muted">
            Link the platforms you already use and see how you rank with your study group.
          </p>
        </div>
        <figure className="auth-preview solar-inset m-0 !rounded-3xl">
          <figcaption className="flex items-baseline justify-between gap-2 px-5 py-4 text-sm font-semibold text-ink">
            Linked platforms <span className="text-xs font-normal text-muted">Example profile</span>
          </figcaption>
          <ul className="divide-y divide-line/60 border-y border-line/60">
            {platformRows.map(({ name, Glyph, linked }) => (
              <li key={name} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="flex items-center gap-2.5 font-medium text-ink"><Glyph size={18} />{name}</span>
                {linked ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success"><Check size={13} /> Verified</span>
                ) : (
                  <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-medium text-muted">Ready to link</span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2 px-5 py-3 text-xs text-muted">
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
    <div className="px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto grid max-w-6xl overflow-hidden solar-panel lg:min-h-[640px] lg:grid-cols-[1fr_1.05fr] !rounded-[2rem]">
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
