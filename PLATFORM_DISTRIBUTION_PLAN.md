# Study Space Multi-Platform Distribution Plan

**Status:** Preparation / architecture only  
**Initial implementation target:** Student app  
**Later targets:** Monitor, then Tutor when its product scope is ready  
**Brand:** Study Space, a Λ Consortium company

## 1. Objective

Deliver Study Space through three access channels while preserving one product and one trusted backend:

- Web: the existing React + TypeScript + Vite application, deployed as the current website/PWA.
- Android: a native Android package generated from the existing web application using Capacitor (APK for direct distribution; AAB if/when publishing through Google Play).
- Windows: a desktop installer generated from the existing web application using Tauri 2, subject to compatibility and security validation.

This is a shared-code strategy, not three separately maintained applications. Platform-specific adapters may be added where native capabilities require them.

## 2. Existing baseline

The Student repository currently uses React, TypeScript, Vite, Supabase JS, Dexie/IndexedDB and vite-plugin-pwa. Monitor also uses React, TypeScript, Vite, Supabase JS and vite-plugin-pwa. Both repositories have a Study Space development standard.

Do not replace the existing web deployment, change authentication behaviour, migrate databases, or introduce a second backend as part of the packaging preparation.

## 3. Target architecture

| Layer | Responsibility |
|---|---|
| Shared application | Existing React UI, domain logic, validation and learning workflows |
| Web adapter | Browser routing, PWA installability, service worker and browser capabilities |
| Android adapter | Capacitor shell, Android lifecycle, deep links, permissions and native notifications when implemented |
| Windows adapter | Tauri 2 shell, controlled native commands, deep links and desktop lifecycle |
| Backend | Existing Supabase Auth, Postgres, Storage and Edge Functions |
| Local persistence | Existing Dexie/IndexedDB behaviour, with explicit platform testing and sync/recovery rules |

The web app remains the canonical experience. Native shells must load the built application locally rather than depend on a public website URL as their entire UI. Backend services remain shared.

## 4. Non-negotiable safeguards

1. Preserve the current web app and its public URL throughout the work.
2. Do not create a second user database or duplicate student accounts.
3. Never put Supabase service-role keys, signing keys, passwords or private credentials in client code or Git.
4. Keep Row Level Security and server-side authorization authoritative. A desktop or mobile wrapper is not a security boundary.
5. Preserve student privacy, age-appropriate safeguards, guardian controls, subscription rules and existing account workflows.
6. Test Google OAuth and email authentication in browser and installed-app contexts. Native OAuth must use a verified callback/deep-link flow; do not assume the current browser callback will work inside a shell.
7. Treat offline support as an explicit capability: cached/local learning data may be available offline, but server-backed authentication, fresh AI responses, payments and remote assessments require connectivity unless a separately approved offline design is implemented.
8. Do not claim push notifications, background sync, automatic updates or native integrations until implemented and tested.
9. Keep platform permissions minimal and explain why each permission is required.
10. Do not publish unsigned or unverified release artifacts as official production downloads.

## 5. Implementation sequence

### Phase A — readiness audit (no user-facing behaviour changes)

- Inspect Vite base paths, routing, PWA/service-worker configuration, environment variable usage and asset loading.
- Inventory authentication providers, OAuth redirect URLs, password reset links and any absolute web-only URLs.
- Inventory browser APIs and native capability requirements.
- Verify existing build and test commands.
- Record the Android application ID, Windows bundle identifier, icons, signing approach and release ownership before production packaging. Identifiers must be approved, not guessed.

### Phase B — Android shell for Student

- Add a compatible Capacitor toolchain in a dedicated feature branch.
- Configure Android app metadata and app icons using approved Study Space assets.
- Build the web bundle into the Android project.
- Implement and test OAuth/deep links, file selection/downloads, network status and any required native permissions.
- Produce an internal test APK first. Do not distribute publicly until the acceptance checklist passes.
- Keep Google Play AAB generation as a separate release output.

### Phase C — Windows shell for Student

- Add Tauri 2 in a separate, reviewable change.
- Use a restrictive capability/permission allowlist; expose no arbitrary shell or filesystem access.
- Validate authentication callbacks, file handling, local persistence and application lifecycle.
- Build the Windows installer on a Windows GitHub Actions runner.
- Add code signing only when a legitimate signing certificate and protected CI secrets are available. Clearly document unsigned-build warnings during internal testing.

### Phase D — release automation

- Use GitHub Actions to run tests, type checks and web builds on pull requests.
- Build Android artifacts on supported Ubuntu runners and Windows installers on Windows runners.
- Store signing credentials only as protected GitHub Actions secrets/environments.
- Publish versioned artifacts as draft GitHub Releases for review before public release.
- Retain build logs, version metadata and checksums. Never publish a release when required checks fail.

### Phase E — expand to Monitor and Tutor

Repeat the readiness audit independently for each app. Reuse the approved packaging conventions, but preserve each app's own authentication roles, permissions, design language and release cadence. Monitor must never inherit Student permissions.

## 6. Required acceptance checks

### Shared
- Existing web deployment still builds and works.
- Authentication, session persistence, password recovery and Google sign-in/linking work.
- Supabase RLS and role separation are verified.
- Student records, XP, tests, games, badges and subscription state remain consistent across devices.
- No secrets appear in built assets, logs or repository history.
- Light/dark themes, responsive layouts, accessibility and reduced-motion behaviour remain correct.

### Android
- Install, launch, resume, update and uninstall/reinstall behaviour tested.
- OAuth/deep links return to the correct app and account.
- Back navigation, keyboard, safe areas, file picker and downloads work.
- Offline/online transitions do not lose locally saved work.
- Permissions are least-privilege and tested on supported Android versions.

### Windows
- Installer installs, launches, upgrades and uninstalls cleanly.
- OAuth/deep links return to the correct app and account.
- Window sizing, keyboard, file access and downloads work.
- Offline/online transitions do not lose locally saved work.
- Tauri capabilities are least-privilege; no unrestricted shell access.

## 7. Release policy

- Web remains continuously available and is not gated on native releases.
- Internal APK/EXE builds are test artifacts, not public releases.
- Public releases require a version number, release notes, tested artifacts, checksums and an identified support/update path.
- APK sideloading instructions must explain Android's install-source warning accurately.
- Windows distribution must identify whether the installer is signed.
- Rollback means withdrawing the affected release and directing users to the last known-good version; backend/database changes require their own rollback plan.

## 8. Current scope and exclusions

This preparation change documents the target architecture and acceptance criteria only. It does not add Capacitor or Tauri dependencies, change app code, alter Supabase configuration, create signing credentials, generate APK/EXE files, or publish releases. Those actions follow the readiness audit and review.

## 9. Pull request checklist

- [ ] Affected application(s) and platform(s) identified
- [ ] Existing web/PWA behaviour preserved
- [ ] Authentication and deep-link behaviour tested
- [ ] Offline and synchronisation behaviour tested
- [ ] Security, RLS and role separation checked
- [ ] Desktop/mobile and light/dark checks recorded
- [ ] Tests, type checks and production builds pass
- [ ] Release artifacts and signing status documented
- [ ] No secrets or unapproved identifiers committed
