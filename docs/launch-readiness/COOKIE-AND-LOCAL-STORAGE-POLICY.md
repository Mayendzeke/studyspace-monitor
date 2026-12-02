# Study Space Cookie & Local Storage Policy

**Version:** 1.0-draft · **Effective date:** [DATE]

## 1. Scope

This policy covers the Study Space website and student application. The private Monitor may also use essential browser storage for authentication and interface preferences. A browser cookie, localStorage entry, IndexedDB record, service-worker cache or authentication token can all store or access information on a device; this notice uses "storage" as a general term.

## 2. Essential storage

Essential storage is used only where needed to provide a feature requested by the user or protect the service. Depending on the app and browser, this may include:

- Supabase authentication/session tokens and OAuth callback state;
- IndexedDB/Dexie records used for local learning tasks and offline functionality;
- PWA service-worker caches needed to load the installed application;
- theme, navigation and other interface preferences;
- security, rate-limit and consent-preference records.

Disabling essential storage may prevent sign-in, offline use or core app features. Do not clear authentication tokens while a sign-in or account-recovery operation is in progress.

## 3. Optional analytics and marketing technologies

Non-essential analytics, advertising pixels, session replay, cross-site tracking and marketing tags must not run before valid consent where consent is required. The current production inventory must be verified. No optional tracking provider is approved by this policy merely because a script or dependency exists in source code.

External fonts and images may cause the browser to contact third-party servers and disclose technical request data such as IP address and browser headers. Self-hosting these assets is preferred where practical.

## 4. Consent choices

Where non-essential technologies are used, users must be offered:
- **Accept all** — allow the categories described in the preference panel;
- **Reject non-essential** — allow essential storage only; and
- **Manage preferences** — choose optional categories individually.

Optional categories must be off by default. The user must be able to change their choice later through a persistent "Cookie settings" link. A choice must be stored with its policy version and timestamp. Do not use dark patterns or make rejection harder than acceptance.

For child-facing experiences, the consent design and legal basis must be assessed for the learner's age and applicable law; a cookie banner is not a substitute for guardian consent to personal-data processing.

## 5. Managing storage

Users can manage cookies and site storage in their browser settings. Clearing site data may sign the user out, remove local offline records or reset preferences. Before clearing app data, synchronise learning records where possible.

## 6. Changes and contact

We will update this policy when storage technologies or providers change. Privacy contact: ayandaagustozwane@gmail.com · WhatsApp +268 7994 0955.

*The technical storage inventory must be completed against production builds and network traffic before this policy is marked final.*
