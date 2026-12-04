"use client";
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Public web config (not a secret: access is controlled by firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyBKV5cz9axwlcZRsQd554Eq1MnU_v05NA4",
  authDomain: "clacket-studio.firebaseapp.com",
  projectId: "clacket-studio",
  storageBucket: "clacket-studio.firebasestorage.app",
  messagingSenderId: "804870398340",
  appId: "1:804870398340:web:f9606f0a46cb0502d27dd1",
};

export const app = getApps()[0] ?? initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// SHA-256 of the studio owner's Google email (same check as firestore.rules).
export const OWNER_EMAIL_HASH = "95a4ea35e9970d50a67e79e9b1f77e0b63326d47e9de4d077142e983659f9f18";

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Phone-number accounts use Firebase email/password under the hood. */
export const phoneEmail = (phone: string) => `${phone}@phone.clacket-studio.app`;
