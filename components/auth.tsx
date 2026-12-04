"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { auth, db, OWNER_EMAIL_HASH, sha256Hex } from "@/lib/firebase";
import type { AudienceId } from "@/lib/rules";

export interface Profile { name: string; phone: string; audience?: AudienceId | ""; email?: string }

interface AuthState {
  ready: boolean;
  user: User | null;
  profile: Profile | null; // null = signed in but has not filled name/phone yet
  isAdmin: boolean;
}

const Ctx = createContext<AuthState>({ ready: false, user: null, profile: null, isAdmin: false });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ ready: false, user: null, profile: null, isAdmin: false });

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stop = onAuthStateChanged(auth, async (user) => {
      stopProfile?.();
      if (!user) { setState({ ready: true, user: null, profile: null, isAdmin: false }); return; }
      let isAdmin = false;
      if (user.email && user.emailVerified) isAdmin = (await sha256Hex(user.email.toLowerCase())) === OWNER_EMAIL_HASH;
      if (!isAdmin) {
        try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { /* not an admin */ }
      }
      stopProfile = onSnapshot(doc(db, "users", user.uid),
        (snap) => setState({ ready: true, user, isAdmin, profile: snap.exists() ? (snap.data() as Profile) : null }),
        () => setState({ ready: true, user, isAdmin, profile: null }));
    });
    return () => { stop(); stopProfile?.(); };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
