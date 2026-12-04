"use client";
import { useState } from "react";
import type { Location, Photo } from "./data";
import { useLocations, usePhotos } from "./data";

export function LocationTile({ loc, photo, onOpen }: { loc: Location; photo?: Photo; onOpen?: () => void }) {
  const inner = (
    <>
      {photo
        ? <img src={photo.data} alt={loc.name} className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
        : <div className="absolute inset-0 grid place-items-center text-mute text-sm bg-[repeating-linear-gradient(-45deg,transparent_0_12px,rgb(0_0_0/.03)_12px_24px)]">الصورة هتنزل قريب</div>}
      <span className="absolute bottom-0 inset-x-0 p-3 pt-10 bg-gradient-to-t from-black/85 to-transparent text-chalk font-bold text-start">{loc.name}</span>
    </>
  );
  const cls = "relative block aspect-[4/3] overflow-hidden rounded-xl border border-line bg-card";
  return onOpen ? <button type="button" onClick={onOpen} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>;
}

export function LocationsGallery() {
  const locs = useLocations();
  const photos = usePhotos();
  const [open, setOpen] = useState<Location | null>(null);
  if (locs === null) return <p className="text-mute mt-8">بنجيب اللوكيشنات…</p>;
  if (!locs.length) return (
    <div className="mt-8 rounded-xl border-2 border-dashed border-line p-10 text-center text-mute">
      صور اللوكيشنات لسه بتتصوّر، وهتنزل هنا قريب.
    </div>
  );
  const pics = open ? photos.filter((p) => p.locationId === open.id) : [];
  return (
    <>
      <div className="mt-8 grid grid-cols-2 md:grid-cols-3 gap-3">
        {locs.map((l) => <LocationTile key={l.id} loc={l} photo={photos.find((p) => p.locationId === l.id)} onOpen={() => setOpen(l)} />)}
      </div>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={open.name} className="fixed inset-0 z-50 bg-black/85 overflow-y-auto p-4" onClick={() => setOpen(null)}>
          <div className="mx-auto max-w-4xl bg-paper rounded-xl p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start gap-4">
              <div>
                <h2 className="text-3xl">{open.name}</h2>
                {open.desc && <p className="text-mute mt-1">{open.desc}</p>}
              </div>
              <button className="btn btn-ink !min-h-10" onClick={() => setOpen(null)} autoFocus>اقفل</button>
            </div>
            <div className="mt-4 grid gap-3">
              {pics.length ? pics.map((p) => <img key={p.id} src={p.data} alt={open.name} className="w-full rounded-lg" />)
                : <p className="text-mute">لسه مفيش صور للوكيشن ده.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
