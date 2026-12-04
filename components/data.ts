"use client";
import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { ServiceId, Slot } from "@/lib/rules";

export interface PublicSettings {
  prices: Partial<Record<ServiceId, number>>;
  packages: string;
  whatsapp: string;
  phone: string;
  address: string;
  mapsUrl: string;
  equipment: string;
}
export const EMPTY_SETTINGS: PublicSettings = { prices: {}, packages: "", whatsapp: "", phone: "", address: "", mapsUrl: "", equipment: "" };

export function useSettings() {
  const [s, setS] = useState<PublicSettings>(EMPTY_SETTINGS);
  useEffect(() => onSnapshot(doc(db, "settings", "public"),
    (snap) => setS({ ...EMPTY_SETTINGS, ...(snap.data() as Partial<PublicSettings> | undefined) }),
    () => {}), []);
  return s;
}

export interface Location { id: string; name: string; desc: string; order: number }
export interface Photo { id: string; locationId: string; data: string; order: number }

export function useLocations() {
  const [list, setList] = useState<Location[] | null>(null);
  useEffect(() => onSnapshot(query(collection(db, "locations"), orderBy("order")),
    (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Location, "id">) }))),
    () => setList([])), []);
  return list;
}

export function usePhotos() {
  const [list, setList] = useState<Photo[]>([]);
  useEffect(() => onSnapshot(collection(db, "photos"),
    (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Photo, "id">) }))
      .sort((a, b) => a.order - b.order)),
    () => setList([])), []);
  return list;
}

/** Public slots of one studio day (no personal data). */
export function useSlots(date: string | null) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  useEffect(() => {
    if (!date) return;
    setSlots(null);
    return onSnapshot(query(collection(db, "slots"), where("date", "==", date)),
      (snap) => setSlots(snap.docs.map((d) => {
        const x = d.data();
        return { id: d.id, date: x.date, start: x.start, end: x.end, service: x.service, status: x.status,
          expiresAt: x.expiresAt?.toMillis?.() ?? 0 } as Slot;
      })),
      () => setSlots([]));
  }, [date]);
  return slots;
}

export const money = (n?: number) => (n ? `${n.toLocaleString("ar-EG")} جنيه` : "");
export const waLink = (num: string, text = "") => {
  const d = num.replace(/\D/g, "");
  const intl = d.startsWith("0") ? "2" + d : d;
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};
