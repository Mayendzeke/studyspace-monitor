# Study Space Motion System

The shared motion stylesheet is an opt-in enhancement layer. It does not change application state, persistence, authentication, permissions, offline sync, scoring, or backend operations.

## Available motion hooks

| Effect | Class / state hook |
|---|---|
| 3D tilt | `.ss-motion-tilt` |
| Number pop-in | `.ss-motion-number` |
| Text state swap | `.ss-motion-state` + `.is-changing` |
| Confetti burst | `.ss-motion-confetti` + `.is-celebrating` |
| Plus/menu reveal | `.ss-motion-plus` + `aria-expanded="true"` |
| Icon swap | `.ss-motion-icon-swap` |
| Success check draw | `.ss-motion-success` + `.is-complete` |
| Avatar group hover | `.ss-motion-avatar-group` / `.ss-motion-avatar` |
| Card stack hover | `.ss-motion-card-stack` |
| Error shake | `.ss-motion-error` (apply only after a real validation error) |
| Input clear dissolve | `.ss-motion-clear` + `.is-clearing` |
| Skeleton shimmer | `.ss-motion-skeleton` |
| Text reveal | `.ss-motion-reveal` |
| Shimmer text | `.ss-motion-shimmer` |
| Organic shimmer | `.ss-motion-organic-shimmer` |
| Dropdown morph | `.ss-motion-dropdown` |
| Toast entrance/exit | `.ss-motion-toast` + `.is-closing` |
| Like interaction | `.ss-motion-like` + `aria-pressed` |
| Learn-more hover | `.ss-motion-learn-more` |
| Checkbox check draw | `.ss-motion-checkbox` / `.ss-motion-checkbox-mark` |

## Integration rules

- Add classes only to the relevant, semantically correct controls and containers.
- Trigger completion, celebration, error, and loading states only from real application outcomes.
- Use real buttons, inputs, labels, and accessible state attributes; CSS must never substitute for functionality.
- Hover effects are progressive enhancement and have touch-safe fallbacks.
- Respect `prefers-reduced-motion`; the stylesheet disables nonessential motion when requested.
- Keep the app usable when animation is unavailable, delayed, or disabled.
- Do not animate sensitive data, critical warnings, or long-form reading content.
- Verify keyboard focus, contrast, touch targets, and desktop/tablet/mobile layouts.
- Do not add third-party animation dependencies or network-loaded assets.

## Release status

This stylesheet is the shared foundation. Individual screens still require deliberate class integration and visual/interaction testing. A successful frontend build does not establish that every one of the 20 effects has been exercised in a live user workflow.

## Accessible React primitives

`src/components/MotionPrimitives.tsx` exports:
- `MotionNumber` — animated value wrapper.
- `MotionSuccessMark` — completion mark with an accessible label.
- `MotionCheckbox` — controlled checkbox with a drawn check.
- `MotionLikeButton` — local pressed-state example; connect persistence separately if required.
- `MotionToast` — outcome-driven status/alert message.
- `MotionDropdown` — accessible expandable group.
- `MotionConfetti` — celebration wrapper controlled by a real success state.

These are reusable primitives, not automatic replacements for existing product controls. Integrate them only where the surrounding screen can supply the correct application state and persistence behaviour.
