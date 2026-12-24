# Plant Lovers Association – Frontend

React + TypeScript + Vite. Talks to the Spring Boot backend (repository: Flower-Exhibition).

## Run
The backend must be running first (default http://localhost:8081).
```bash
npm install
copy .env.example .env      # macOS/Linux: cp .env.example .env
npm run dev                 # http://localhost:5173
```
Settings in `.env`:
- `VITE_API_BASE_URL=http://localhost:8081/api` is the backend address.
- `VITE_USE_MOCK=false` uses the real backend. `true` uses demo data stored in the browser (no backend needed).

## Roles and routes
| Route | Who | What |
|---|---|---|
| `/register` | everyone | Login (email + Individual/Judge). Email OTP login. |
| `/registration` | Individual | Registration form, category picker, fee, confirmation with token number |
| `/judge-dashboard` | Judge | Token numbers (no names) in assigned categories + marks (0–10) |
| `/admin` | Admin | Registrations (email → token, edit, delete), Judges, Assign categories, Results (name + token) |

The role comes from the email, not the toggle: the admin email gets the admin dashboard whichever type is selected.

## Demo logins (mock mode, not shown in the UI)
- Admin: `admin@plantlovers.org` (either type), set in `MOCK_ADMIN_EMAILS` in `src/config.ts`
- Judges (choose *Judge*): `judge1@plantlovers.org`, `judge2@…`, `judge3@…`, seeded in `src/services/mockApi.ts`
- Individual: any email
- "Reset demo data" is on the admin dashboard.

## Fees (src/config.ts)
Individual: ₹0 for any number of entries. Institution & Nursery: ₹20 per selected entry (`FEE_PER_ENTRY`).

## Production build
```bash
npm run build      # creates dist/
```
Set `VITE_API_BASE_URL` to the live backend address **before** building, because Vite writes it into the build.

Contracts are the TypeScript types in `src/types.ts` and the `Api` interface in `src/services/types.ts`.
