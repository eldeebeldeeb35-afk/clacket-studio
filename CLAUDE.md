# CLAUDE.md

Booking site for «استوديو كلاكت» (filming studio). Arabic, RTL, Egyptian dialect.
Customers (teachers, doctors, content creators) book filming hours; the owner approves every booking.

## Stack
Next.js 15 (App Router, static export to `out/`), React 19, TypeScript, Tailwind CSS 4,
Firebase Auth (Google + phone-number accounts via email/password) and Firestore, free Spark plan.
No server of its own. Hosted on GitHub Pages (`.github/workflows/deploy.yml` builds on push to `main`
and force-pushes `out/` to `gh-pages`): https://eldeebeldeeb35-afk.github.io/clacket-studio/

## Commands
```bash
npm ci
npm run dev     # http://localhost:3000
npm test        # booking-rule tests (node --test)
npm run lint    # tsc --noEmit
npm run build   # static export to out/
```

## Booking rules (lib/rules.ts, tested in lib/rules.test.ts)
- One screen (smart board), three cameras. Every booking takes one camera;
  screen filming and outside filming also take the screen. Clinic filming and ads don't.
- Open daily 8 AM to 2 AM. Studio hours are numbers 8..26 (25 = 1 AM next day), whole hours, min 1 h.
- A pending request holds its hours for 24 h (`expiresAt`), then frees them.
- Customers cancel from the site up to 24 h before start; after that by phone.
- Payment is at the studio; InstaPay link and Vodafone Cash number show after approval.

## Data (firestore.rules)
- `bookings/{id}` private (customer + admin); `slots/{id}` public copy without personal data, written in the same batch.
- `settings/public` (prices, packages, contact), `settings/payment` (InstaPay, Vodafone Cash).
- `locations/{id}`, `photos/{id}` (compressed images inside documents; Storage needs a paid plan).
- Admin = the owner's Google account (email checked by SHA-256 hash in the rules and in `lib/firebase.ts`)
  or any uid in `admins/`. The admin panel can make other customers admins.
- Rules are published from the Firebase console (Firestore → Rules); keep `firestore.rules` in sync.
- Firestore rules: `service` is a keyword, so read that field with `.get('service', '')`.

## Known limits
- Capacity is checked in the browser and again when the admin approves (hard clashes block approval),
  not by the database itself; a crafted request can only create a pending booking the admin must approve.
- Phone-number accounts cannot reset forgotten passwords by themselves (no SMS on the free plan).
