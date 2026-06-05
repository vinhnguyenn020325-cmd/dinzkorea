# TODO - Upgrade & Login Fix

## Phase 1: Diagnose

- [x] Read auth/login/dashboard/index/preauth/api-user/server.js
- [ ] Identify which FE calls fail to attach Authorization header (if any)

## Phase 2: Fix server runtime

- [x] Repair `server.js` structure (current file appears corrupted/truncated)
- [ ] Fix remaining syntax errors in `server.js` (file currently still does not pass `node -c`)

- [ ] Verify auth guard doesn't block required pages/APIs

## Phase 3: Fix FE protected API calls

- [ ] Update `books-ui.js` / `topik-ui.js` / `topik-upload-ui.js` to always send `Authorization: Bearer <token>` when calling protected endpoints

## Phase 4: Login UX like a “web app”

- [ ] After successful login, redirect to `/dashboard` (or desired route) instead of only reload
- [ ] Ensure `preauth.js` gate dismisses immediately after token set

## Phase 5: Verification

- [ ] `npm start`
- [ ] Manual smoke test: /login -> login -> /dashboard -> trigger a protected API request
