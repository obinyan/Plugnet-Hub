"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { GoogleButton, Notice, PasswordInput } from "@/components/ui";
import { ACCOUNTS_URL, SAMPLE_MODE, safeNext } from "@/lib/config";
import { signIn, signInWithGoogle } from "@/lib/hub";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("error") === "link" ? "That sign-in link has expired. Sign in again." : "");
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e?.preventDefault(); setBusy(true); setError("");
    try { await signIn(email, password); router.replace(next); } catch (err) { setError(err.message); setBusy(false); }
  };
  const enter = async () => { setBusy(true); setError(""); try { await signIn(); router.replace(next); } catch (err) { setError(err.message); setBusy(false); } };

  return <div className="auth" style={{ minHeight: "auto", padding: "10px 0 30px" }}>
    <div className="auth-side">
      <span className="kicker">The Hub</span>
      <h1>Sign in with your <em>PlugNet account</em>.</h1>
      <p>The same account you use for Flowbase, PulseNet and A-set. Your businesses come with you, so your team shares one Hub profile.</p>
    </div>
    <div className="auth-card glass">
      <h2>Sign in</h2>
      {SAMPLE_MODE ? <>
        <p className="lead">Welcome to the Hub.</p>
        <p className="sample-hint">Preview: no email or password needed yet. Anything you add stays in this browser.</p>
        <Notice kind="error">{error}</Notice>
        <button className="btn primary block" type="button" onClick={enter} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </> : <>
      <p className="lead">New to PlugNet? <a href={SAMPLE_MODE ? "#" : `${ACCOUNTS_URL}/signup`} style={{ color: "var(--link)" }}>Create a free account</a>, then come back.</p>
      <Notice kind="error">{error}</Notice>
      <form onSubmit={go}>
        <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
        <label className="field"><span>Password</span><PasswordInput id="pw" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <div className="auth-row"><span /><a href={SAMPLE_MODE ? "#" : `${ACCOUNTS_URL}/forgot-password`}>Forgot password?</a></div>
        <button className="btn primary block" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <div className="auth-or">or</div>
      <GoogleButton onClick={async () => { setBusy(true); try { await signInWithGoogle(next); } catch (err) { setError(err.message); setBusy(false); } }} busy={busy} />
      </>}
      <p className="auth-switch"><Link href="/">Back to the Hub</Link></p>
    </div>
  </div>;
}
