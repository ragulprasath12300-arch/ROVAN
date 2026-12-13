# College data integration map

## What this project connects to

The current backend uses `RovanPortalClient` to authenticate against the existing ROVAN student portal at `https://jitsriperumbudur.org/studentlogin/` with the student's own login. It fetches portal pages over the authenticated session and parses the HTML. This repository does not contain the official college website source code, an official API client, or a connection to the college database. It does not write academic data back to ROVAN.

The server stores the fetched snapshot in its own bridge cache (`apps/server/data/portal-bridge.json` outside tests). This cache is a temporary display copy, not a second source of truth. A server restart may require another portal sign-in and data sync. The current default repository store is in-memory; PostgreSQL is selected only when explicitly configured. No production database URL or credentials were present during this inspection.

## Field-to-source map

| Data | Current source/page | Parsed fields and current limits |
| --- | --- | --- |
| Student profile | `personal.php` | Name, roll/register number, department, batch, regulation, semester, section, mentor, email, phone, route, and hosteller/day-scholar are read when present. Missing fields stay unavailable. |
| Attendance | `attendance.php` | ROVAN monthly `TOT` and `PERC` plus monthly rows. This is the portal's monthly summary; verified subject-wise faculty/classroom timetable data is not available in the current parser. OD credit hours are unavailable and must not default to zero. |
| CIA | `exam.php?...type=CA` | The displayed `Internal Mark` cell is parsed as the score. The current page contract does not verify maximum marks, credits, or pass thresholds, so those values remain unavailable. |
| SEA | `exam.php?...type=ESA` | The page is fetched, but there is no verified parser or synced SEA result contract yet. The UI reports unavailable unless a future sync actually supplies the module. |
| Exam applications / fees | `view_exam_application.php` | The page is fetched, but it is not parsed into exam application records. Fee totals, hall-ticket state, and application counts must not be inferred from an empty fallback. |
| Portal announcements | `notice_board.php` | Notice text and source date/issuer are read when present. Department, publisher role, pin state, and reference code are not supplied consistently and remain unavailable rather than being invented. |
| Leave / OD requests | This app's authenticated `/api/v1/leaves` workflow | New dashboard requests and approval state live in this app's configured repository. This is not an ROVAN attendance/leave record and is kept distinct from official academic data. |
| Help desk / department circulars | This app's authenticated `/api/v1/helpdesk` and `/api/v1/circulars` | These are additional dashboard workflows in this app, not records imported from ROVAN. |

The protected `GET /api/v1/bridge/all-values` response now includes `syncedModules`. The frontend uses it to distinguish a successfully synced empty list from a module that has never been parsed or synced. The field is additive and does not change any database schema.

## Modules that still need an authorized source

The repository does not currently implement verified data integrations for a daily/weekly timetable, faculty substitutions or availability, assignment tracking, study materials, library records, placement/training, events/calendar, notifications, examination timetable/results, hall-ticket download, or a persistent editable student profile. The official portal page URLs, API contract or approved read-only access, field definitions, and access permissions are required before those can be implemented as real modules. No profile customization table or migration was added because the configured database target is not known to be separate from any college data store.

Students' headline, about text, image uploads, skills, projects and links must eventually be stored separately from the official student/marks tables. Persistence, file storage, allowed upload formats/size, retention, and authorization rules must be agreed before enabling saves.

## Safety and verification boundaries

- Existing official site source and official database schema were not present in this checkout and were not modified.
- Live login/data accuracy could not be verified against an individual student account in this inspection. Students should enter credentials only in the local sign-in form; do not paste passwords or session cookies into chat.
- Do not point this app's Prisma `DATABASE_URL` at the college's production database. The app's Prisma schema contains its own application tables and is not the ROVAN schema.
- Set a unique production `JWT_SECRET`, restrict `CORS_ORIGINS`, and use an approved deployment/API arrangement before public deployment. The repository's current development defaults are not production credentials.
