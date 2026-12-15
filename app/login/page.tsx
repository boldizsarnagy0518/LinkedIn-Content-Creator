"use client";

import { ArrowRight, LockKeyhole } from "lucide-react";
import { Mark } from "../_components/wordmark";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { safeReturnPath } from "@/lib/auth-return";
import styles from "@/app/login/login.module.css";

export default function LoginPage() {
  const configured = Boolean(getSupabasePublicConfig());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: authError } = await createSupabaseBrowserClient().auth.signInWithPassword({ email, password });
    if (authError) {
      setError("A bejelentkezés nem sikerült. Ellenőrizd a megadott adatokat.");
      setBusy(false);
      return;
    }
    window.location.assign(safeReturnPath(new URLSearchParams(window.location.search).get("next")));
  }

  return (
    <main className={styles.login}>
      <header className={styles.masthead}>
        <Mark />
        <strong>ContentOps</strong>
        <span>Személyes munkatér</span>
      </header>
      <section className={styles.sheet}>
        <form className={styles.form} onSubmit={signIn}>
          <div className={styles.formHeading}>
            <LockKeyhole size={20} />
            <h1>Bejelentkezés</h1>
          </div>
          {!configured && (
            <p className={styles.configNote}>Helyi használatkor a kezdőlapról érheted el a szerkesztőt.</p>
          )}
          <label>
            <span>E-mail-cím</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={!configured}
            />
          </label>
          <label>
            <span>Jelszó</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={!configured}
            />
          </label>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button disabled={!configured || busy}>
            {busy ? "Belépés…" : "Belépés"}
            <ArrowRight size={17} />
          </button>
        </form>
      </section>
    </main>
  );
}
