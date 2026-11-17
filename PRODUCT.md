# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Admin / director of a padel academy** (web panel): runs several clubs from a desktop, and sometimes from a phone.
  Creates groups, courses and classes, watches attendance and cancellations, charges families and pays teachers at
  the end of the month.
- **Teachers** and **students / tutors / families** use the separate Expo app, which talks to the same API. Many
  students are children (a tutor logs in) and some adults are over 66, so large, plain, high-contrast UI matters.

## Product Purpose

AprendePadel Manager is a multi-club SaaS for padel academies. It replaces spreadsheets: classes come from a weekly
calendar, billing is derived from the classes that actually take place, and teachers are paid for the classes they
give. Success is an admin who closes the month without recalculating anything by hand.

## Positioning

Billing and teacher pay are computed from the real calendar (cancellations, make-up rules, age segments, offers split
equally), not typed in by hand. Rules are documented in `docs/ARCHITECTURE.md`.

## Operating Context

Spain, Europe/Madrid, UI in Spanish, money in euros. Season runs 1 September to 30 June. Payments are an append-only
ledger (voided with a new entry). Data is in Supabase; the panel and the REST API (`/api/v1`) share the same rules.

## Capabilities and Constraints

- Modules can be switched per organization (classes, payments, ...).
- Business rules in `docs/ARCHITECTURE.md`; API in `docs/API.md`; schema in `docs/DATABASE.md`.
- Class notes are internal (admin and teacher), never shown to students.
- Not built yet, by decision: "no podré ir", payment instructions for students, push notifications.

## Brand Commitments

Name "AprendePadel", green monogram "A", Onest typeface, green brand colour with light and dark themes. Photos of the
clubs are the academy's own.

## Evidence on Hand

Real data for one academy (19 students, 5 groups, ~230 classes, 16 payments). No testimonials, logos of customers or
prices beyond what is in the database; never invent them.

## Product Principles

1. Operational clarity over decoration: the admin scans tables and calendars all day.
2. Numbers must be explainable: every charge shows the classes behind it.
3. Safe by default: destructive actions say exactly what will be lost.
4. Phone-friendly for the quick things (attendance, a payment), desktop for the heavy things.

## Accessibility & Inclusion

WCAG AA contrast, keyboard operable, visible focus, labels on every field, Spanish copy in plain language.
