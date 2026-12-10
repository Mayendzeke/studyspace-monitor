# Study Space Development Standard

## Mandatory design and experience rule

Every development change, bug fix, refactor, integration, and upgrade must preserve a consistent Study Space look, feel, and interaction model. This is a release requirement, not an optional polish step.

The Student app, Monitor, and Study Space website should feel like parts of the same product family. They may retain their platform-specific visual treatments (the Student experience uses its established glass design; Monitor uses its established dimensional/neumorphic treatment), but typography, brand assets, icon language, interaction patterns, spacing discipline, accessibility, and quality must remain coherent.

## Required checks for every change

1. **Use the existing design system.** Reuse established design tokens, components, typography, icon sizes, radii, shadows, and interaction states. Do not introduce arbitrary colors, fonts, or one-off visual treatments where an existing token or component applies.
2. **Preserve product identity.** Keep the Study Space logo, wordmark, purple/mint brand language, and platform-specific visual identity consistent. The Study Space brand control must navigate to the workspace home page.
3. **Check every supported viewport.** Review desktop, tablet, and mobile layouts. Prevent clipped content, horizontal overflow, hidden controls, and unusable scroll regions.
4. **Check both themes.** Verify readable contrast, field surfaces, icons, borders, disabled states, errors, and overlays in light and dark themes wherever the app supports them.
5. **Keep interactions consistent.** Buttons, menus, tabs, dialogs, loading states, empty states, and error recovery must follow existing Study Space patterns and be keyboard accessible.
6. **Respect accessibility and motion preferences.** Provide accessible names and focus states, sensible touch targets, semantic controls, and reduced-motion support.
7. **Do not trade function for appearance.** Visual improvements must not break offline behavior, student privacy, guardian safeguards, account access, data integrity, or existing learning workflows.
8. **Verify before handoff.** Run the repository tests and production build. Inspect the affected experience at relevant viewport sizes and record any checks that could not be performed.
9. **No silent deployment drift.** When an Edge Function, schema contract, or other backend component is changed, verify that its source, tests, and deployment instructions agree. Do not claim production is updated unless deployment has actually been performed and verified.

## Pull-request requirement

Every pull request must state the affected apps, confirm adherence to this standard, report desktop/mobile and light/dark checks, list automated tests and builds, and identify any remaining limitations. A change that is functionally correct but visually inconsistent is not ready for release.


## Approved brand palette update — 8 December 2026

The following palette supersedes any earlier conflicting base-colour guidance:

- **All light/white modes:** Warm off-white #F4F0EC (RGB 244, 240, 236).
- **Monitor dark mode:** Midnight Navy #0A1931.
- **Public website:** official Study Space logo purple (use the existing logo gradient exactly: #927DF5 to #5D45C8) and Platinum #D9D9D9; Midnight Navy #0A1931 is the only permitted third core colour when needed.
- Use tonal opacity, gradients, borders, shadows, and glass/neumorphic treatments derived from these anchors. Do not introduce unrelated decorative accent hues. Semantic status colours may remain where necessary to communicate success, warning, or error.
- Preserve the existing logo artwork, typography, product-specific interaction patterns, and accessibility requirements.

## Accessibility and typography requirements

- Normal text must meet WCAG 2.2 AA contrast of at least 4.5:1; large text and meaningful UI boundaries must meet at least 3:1.
- Use the shared DM Sans variable font across Student, Monitor and the public website. Fonts must be self-hosted by Study Space; do not add Google Fonts or other third-party font requests.
- Preserve visible keyboard focus, semantic status colours, and `prefers-reduced-motion` support.
- Validate the approved light and dark palettes in automated contrast tests before merging visual changes.
