# Study Space Accessibility Audit Checklist

**Target:** WCAG 2.2 AA · **Status:** Source-level review only; manual verification required.

## Contrast
- [ ] Normal text contrast at least 4.5:1.
- [ ] Large text at least 3:1.
- [ ] UI components, focus indicators and meaningful graphics at least 3:1 against adjacent colours.
- [ ] Check light/dark themes, hover, active, disabled, error, success, placeholder and muted states.
- [ ] Do not use colour alone to communicate status.

## Keyboard and focus
- [ ] Every interactive element is keyboard reachable in a logical order.
- [ ] Focus indicator visible and not obscured by sticky headers or drawers.
- [ ] Escape closes dismissible dialogs/drawers.
- [ ] Focus moves into modal dialogs and returns to the trigger on close.
- [ ] Modal focus is contained while open.
- [ ] Menus and tabs support expected arrow/tab key patterns.
- [ ] No keyboard traps except intentional modal containment.
- [ ] Touch targets meet WCAG 2.2 target-size requirements or spacing exceptions.

## Semantics and assistive technology
- [ ] Landmarks: header, nav, main, footer and complementary content.
- [ ] Each page has a unique descriptive title and one clear main heading.
- [ ] Form controls have persistent labels, instructions and programmatic errors.
- [ ] Dynamic status messages use suitable live regions without excessive announcements.
- [ ] Buttons describe actions; icon-only controls have accessible names and state.
- [ ] Decorative images have empty alt or are hidden from assistive technology.
- [ ] Meaningful images have concise contextual alt text.
- [ ] Captions/transcripts and accessible media alternatives exist.
- [ ] Tables have header associations; charts have text summaries.

## Motion and responsive behavior
- [ ] Respect prefers-reduced-motion.
- [ ] Avoid parallax/tilt effects that interfere with content or controls.
- [ ] Menus and panels animate without layout jumps or blocked taps.
- [ ] Test 320px width, zoom 200%, text spacing and landscape orientation.
- [ ] No horizontal scrolling except inherently wide content.

## Required test pass
- [ ] Android TalkBack + Chrome
- [ ] Desktop NVDA + Firefox/Chrome
- [ ] Keyboard-only, no mouse
- [ ] axe/WAVE or equivalent automated scan
- [ ] Manual WCAG contrast tool checks
- [ ] Student sign-up, guardian consent, payment, MIΛ, dialogs and deletion flow

A CSS focus outline on buttons is useful, but it does not establish full WCAG conformance.
