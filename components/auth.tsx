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
  isOwner: boolean; // the studio owner: the only one who adds or removes admins
}

const Ctx = createContext<AuthState>({ ready: false, user: null, profile: null, isAdmin: false, isOwner: false });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ ready: false, user: null, profile: null, isAdmin: false, isOwner: false });

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stop = onAuthStateChanged(auth, async (user) => {
      stopProfile?.();
      if (!user) { setState({ ready: true, user: null, profile: null, isAdmin: false, isOwner: false }); return; }
      const isOwner = Boolean(user.email && user.emailVerified && (await sha256Hex(user.email.toLowerCase())) === OWNER_EMAIL_HASH);
      let isAdmin = isOwner;
      if (!isAdmin) {
        try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { /* not an admin */ }
      }
      stopProfile = onSnapshot(doc(db, "users", user.uid),
        (snap) => setState({ ready: true, user, isAdmin, isOwner, profile: snap.exists() ? (snap.data() as Profile) : null }),
        () => setState({ ready: true, user, isAdmin, isOwner, profile: null }));
    });
    return () => { stop(); stopProfile?.(); };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
