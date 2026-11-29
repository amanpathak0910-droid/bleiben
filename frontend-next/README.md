# Bleiben — Next.js web app (`frontend-next/`)

A Next.js (App Router, TypeScript) port of the Flutter app in `../frontend/`, screen for screen:
same screens, workflows, validations, copy and API calls, against the same Node/Express API in
`../backend/`. The Flutter app stays the source for Android/iOS; this app is the web front end.

## Run

```bash
cd frontend-next
npm install
cp .env.example .env.local   # then set NEXT_PUBLIC_API_BASE_URL
npm run dev                  # http://localhost:3000
```

### Environment

| Variable | Meaning | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Base URL of the Bleiben API (no trailing slash). Read at build time. | `http://localhost:8000` |

The API's CORS settings must allow the web origin. Outside production the backend already allows
any `localhost` port; in production add the site to `CORS_ORIGINS`. Set the backend's
`APP_BASE_URL` to this site so invite and booking links point here.

### Local testing without real email or the shared database

```bash
cd backend
# PowerShell: $env:USE_LOCAL_STORE="1"; $env:DATA_FILE="./data/e2e-next.json"; $env:SMTP_HOST=""; $env:PORT="8791"; node src/index.js
USE_LOCAL_STORE=1 DATA_FILE=./data/e2e-next.json SMTP_HOST= PORT=8791 node src/index.js
```

With no mail server the API returns the OTP as `dev_code`, and the login page shows it
("Development mode — no mail server yet"). Point the web app at it with
`NEXT_PUBLIC_API_BASE_URL=http://localhost:8791`.

## Build, lint, typecheck

```bash
npm run build       # production build
npm start           # serve the build
npm run lint        # ESLint (next/core-web-vitals + TypeScript)
npm run typecheck   # tsc --noEmit
```

## How it maps to the Flutter app

| Flutter | Next.js |
| --- | --- |
| `core/network/api_client.dart` (Bearer token, `X-Org-Id`, `{detail}` errors) | `src/lib/api.ts` |
| `core/storage/session_store.dart` (shared_preferences) | `src/lib/session.ts` (localStorage, same keys) |
| `features/auth/auth_controller.dart`, `auth_models.dart` (memberships, roles, permissions) | `src/lib/auth.ts`, `useAuth()` in `src/components/app-provider.tsx` |
| `core/util/input_rules.dart` (field filters + validators) | `src/lib/inputRules.ts` |
| `core/util/date_range.dart` (shared range / single date picker) | `src/components/date-picker.tsx` |
| `core/widgets/donut_chart.dart` | `src/components/donut-chart.tsx` |
| `showDialog` / `showSideSheet` / SnackBar | `openDialog` / `openSide` / `snack` in `src/components/app-provider.tsx` |
| `core/util/url_strategy*.dart` (clean URLs, old `#/…` links) | App Router paths; `#/…` links are redirected on load |
| `core/util/razorpay_web.dart` | `src/lib/razorpay.ts` |
| `core/util/geocode.dart`, `osm_map_web.dart` | `src/lib/geo.ts` (Nominatim + OSM embed) |
| `flutter_map` maps | `src/components/leaflet-map.tsx` (Leaflet, OSM tiles) |
| `qr_flutter` | `qrcode.react` |

## Parity checklist (Flutter screen → Next.js route)

| Flutter screen (`frontend/lib/…`) | Next.js route / place |
| --- | --- |
| `features/home/home_screen.dart` (+ `home_nav`, `home_sections`, `home_more_sections`, `home_mockups`, `home_overlays`: offer bar, nav menus, mobile drawer, account sheet, Book a demo, channels dialog) | `/` |
| `features/auth/login_screen.dart` — Log in (email OTP) | `/login` |
| `features/auth/login_screen.dart` — Sign up (name, email, optional phone, OTP) | `/login?mode=signup` |
| `features/account/account_screen.dart` — Personal info, contact OTP change, Account Verifications, Team & roles | `/account` |
| `features/account/bank_tax_info.dart` — Bank Account and Tax Info | `/account` → Bank Account and Tax Info |
| `features/team/team_screen.dart` — Team panel (invite, roles, resend, remove) | `/account` → Team & roles, and `/host/settings` → Team |
| `features/host/host_control_center.dart` — top nav, plan chip/banner, unread badge, no-access, account menu | `/host/<section>` (`/host` → Properties) |
| `features/dashboard/dashboard_screen.dart` | `/host/dashboard` |
| `features/calendar/calendar_screen.dart` (timeline, month grid, day/range side panel: block, unblock, reasons, rates) | `/host/calendar` |
| `features/properties/properties_screen.dart` — Listings, search, status filter | `/host/properties` |
| `features/properties/property_clusters.dart` — Clusters | `/host/properties` → Clusters |
| `features/properties/property_detail.dart` — Property info (booking link + QR, Actions), Calendar & Pricing (rooms), Update listing, Activity, Co-hosts | `/host/properties` → open a property |
| `features/reservations/reservations_screen.dart` (Bookings tabs/filters/CSV, Guests view) | `/host/reservations` |
| `features/bookings/booking_dialogs.dart` (Create booking, booking detail side sheet, payment, refund, edit, cancel, payout hint) | Dashboard, Calendar, Reservations, Notifications, Inbox, Property actions |
| `features/expenses/expenses_screen.dart` (entries, lines, filters, breakdown donut, attachments, repeating rules, CSV) | `/host/expenses` |
| `features/notifications/notifications_screen.dart` | `/host/inbox` → Notifications |
| `features/inbox/inbox_screen.dart` (threads, team note, quick replies, send later, reply times) | `/host/inbox` → Guest messages |
| `features/channels/channels_screen.dart` (connect iCal, export links, conflicts, history) | `/host/channels` |
| `features/settings/settings_screen.dart` (Organisation, Property defaults, Notifications, Payments, Security, Activity log, Team) | `/host/settings` |
| `features/billing/billing_screen.dart` (plan, usage, checkout, cancel/resume, invoices, history) | `/host/billing` |
| `features/support/support_screen.dart` | `/host/support` |
| `features/stays/add_property_wizard_screen.dart` (all 20 steps, draft saves, photo upload, map pin, publish) | `/list-property` (new) and `/list-property?draft=<id>` (continue / update) |
| `features/marketplace/stays_screen.dart` (search, city chips, filters, sort, cards, map pins) | `/stays` (state in the query string) |
| `features/booking/public_booking_screen.dart` (gallery, availability calendar, rooms & quotes, guest form, hold timer, Razorpay / test pay, pay host directly via UPI QR / bank) | `/p/<slug>` (`?checkin&checkout&adults&children&infants&pets`) |
| `main.dart` invite links (`?invite_token=…`) | any route with `?invite_token=…` (accepted after sign-in) |

### Notes on differences

- Flutter pushes some screens without changing the URL (login, account settings, the wizard,
  property detail). In the web app login, account settings and the wizard have their own routes
  (`/login`, `/account`, `/list-property`); property detail opens inside `/host/properties` as in
  Flutter.
- Native-only bits (Android back button, `image_picker` camera) map to their browser equivalents
  (history back, file inputs).
