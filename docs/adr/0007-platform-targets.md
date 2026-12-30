# ADR-007: Phones, tablets and computers; Chrome, Edge, Firefox and Safari

- Status: Accepted, amended 2026-12-30
- Date: 2026-12-07

## Context

The app began for one owner with an Android phone and a Windows computer. It is now meant for
anyone who wants to track habits, so it has to work on what people have. iPhones allow only
WebKit-based browsers in most countries, so Safari is what counts there.

## Decision

- **It works on** Android, iPhone, iPad, Windows and Mac, in Chrome, Edge, Firefox and Safari, as a
  tab and, where the system allows it, as an installed app. Phone, tablet and desktop each have
  their own arrangement of the same screens.
- **Generic web standards.** Detect a feature, not a browser. A feature that some browsers lack
  (automatic backup to a folder, the number on the icon, vibration, sharing files) is offered
  where it exists, and the app is complete without it. Only words may name a system: how to
  install it on an iPhone.
- **Baseline:** what Safari 16.4 and later can do. Newer functions get a small one of our own (`domain/group.ts`).
- **Tests:** everything in Chromium, on a Pixel-sized touch screen and a desktop. What matters most
  (`tests/e2e/browsers.spec.ts`) also in Firefox and in WebKit as a Mac, an iPhone and an iPad.

## Consequences

- A problem in any of these browsers is a bug like any other.
- **Notifications:** an iPhone shows them only for an app on its Home Screen, and like everywhere
  only while it is open (ADR-006).
- **Storage on an iPhone:** Safari may clear the data of a page that was not opened for 7 days of
  use; an app on the Home Screen is not affected. The Menu says so where it explains the install.
- Playwright's WebKit is not Safari itself. Real devices still find things that it does not.

## History

- 2026-12-07: Android and Windows on Chromium only; no work for iOS, Firefox best effort.
- 2026-12-30 (0.11.0): all of the above, asked for by the owner.
