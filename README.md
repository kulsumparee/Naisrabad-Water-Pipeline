# Nasirabad Water Pipeline Management System

Administrative and member portal for the Nasirabad water pipeline service in Nasirabad, Hunza, Gilgit-Baltistan, Pakistan.

The application is English-only, left-to-right, and is being built in approved phases. **Phase 0 is complete: project setup, design system, layouts and navigation.** Authentication, database and business logic are not connected yet.

## Current status

| Area | Status |
| --- | --- |
| Vite + React (JavaScript) | Ready |
| Tailwind CSS v4 | Ready |
| React Router and Lucide | Ready |
| Login page (design only) | Ready |
| Staff and member layouts | Ready |
| Supabase client | Not connected |
| Authentication | Not implemented |
| Database migrations | Not created |
| Billing rules and fee amounts | Intentionally not hardcoded |

Sign-in does not authenticate anyone. The “Preview staff workspace” and “Preview member portal” links on the login page exist only so layouts can be reviewed.

## Local setup

Requirements: Node.js 20 or later, and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

The development server listens on `http://127.0.0.1:3847`.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run Oxlint |

`.env.local` is ignored by git. Do not add a Supabase service-role key to any frontend environment file. Phase 0 does not read these variables yet.

## Layout preview

- `/login` — sign-in screen (frontend only)
- `/admin` — staff workspace with sidebar navigation
- `/member` — member portal with mobile bottom navigation

In the staff workspace, use **Preview role** to switch Super Admin, Committee and Cashier navigation. This is not a login and does not grant permissions.

## Project structure

```
src/
  assets/
  components/
    ui/
    common/
  context/
  layouts/
  routes/
  features/
    auth/
    dashboard/
    staff/
    members/
    areas/
    connections/
    billing/
    payments/
    schedules/
    complaints/
    maintenance/
    announcements/
    notifications/
    reports/
  lib/
    supabase.js
  utils/
supabase/
  migrations/
  tests/
  functions/
```

## Security notes

- Public registration is disabled by design.
- The frontend will only ever use the Supabase anonymous key.
- Privileged work will run in Edge Functions with the service-role key kept off the client.
- Row Level Security will be required on every exposed table starting in Phase 1.
- Cashiers must never see CNIC fields.
- Members must only see their own records.
- Passwords, CNIC numbers and phone numbers must not appear in audit logs.

## Next phase

Phase 1 (database foundation, authentication, profiles, roles and security) will not start until it is explicitly approved. SQL migrations will be provided separately and will not be applied automatically.
