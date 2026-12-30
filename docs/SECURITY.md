# Security policy

## Reporting a vulnerability

Please report vulnerabilities **privately** through GitHub:
[Report a vulnerability](https://github.com/withrvr/habbit-tracking/security/advisories/new).
Do not open a public issue, and do not attach a real backup file or private habit
names and notes to the report.

You can expect an acknowledgement within 7 days. We will agree on a fix and a
disclosure date with you, and credit you in the advisory unless you prefer not.

## What matters most here

The app has no server and stores everything in the browser, so the important
risks are:

- anything that sends habit data off the device (a network call, a third-party
  script, a font or image from another origin, a weakened CSP);
- a crafted import or template file that runs code, corrupts data, or hides
  rows during import;
- a dependency or GitHub Actions supply-chain problem in the build that ships to
  GitHub Pages.

## Supported versions

The newest version, which is the one on GitHub Pages. Fixes go into the next version, not into
older ones (ADR-008); an installed app offers to reload when there is one. Your data stays.

## Scope

In scope: this repository's code, its build and deploy workflows, and the site
published on GitHub Pages. Out of scope: bugs in browsers themselves (report
those upstream) and browser extensions that read page content.
