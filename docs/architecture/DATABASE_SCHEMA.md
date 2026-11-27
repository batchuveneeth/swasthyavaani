# Database Schema

_Phase 03 · swasthayavaani · 2026-11-27_

## Storage choice

**No database and no server.** The only persistence is the browser's `localStorage`, written **only after the user consents** (FR2, FR17). Rationale: no backend, no keys, data stays on the device (`../../DECISIONS.md` D-008).

## Migrations

Keys are versioned (`.v1`). Rules:
- On read, parse JSON and validate each record. Invalid records are dropped individually. The original raw value is **copied to one backup key, `swasthyavaani.history.v1.corrupt`** (overwritten each time, so health data doesn't pile up), so user data is never silently lost.
- A future `v2` reads `v1`, writes `v2`, and keeps `v1` until the user deletes their data. This makes migrations idempotent.
- The only deletion is the user-initiated "Delete my data", which removes every key starting with `swasthyavaani.`.

## Keys

### `swasthyavaani.consent.v1`

| Field | Type | Notes |
|---|---|---|
| `granted` | `boolean` | Written only when the user says Yes. A No is never persisted (nothing is stored). |
| `at` | ISO string | When consent was given |

### `swasthyavaani.history.v1`

A JSON array of `SessionRecord`, newest first, **max 20** (oldest trimmed on write).

| Field | Type | Notes |
|---|---|---|
| `id` | string | `crypto.randomUUID()` |
| `at` | ISO string | Completion time |
| `lang` | `'te' \| 'en'` | |
| `patient` | `'self' \| 'child' \| 'elderly' \| 'pregnant' \| null` | |
| `symptoms` | `string[]` | Symptom IDs (not the raw transcript) |
| `duration` | `'today' \| 'days2to3' \| 'over3' \| 'unknown' \| null` | `null` = not asked (emergency found first) |
| `severity` | `'mild' \| 'moderate' \| 'severe' \| 'unknown' \| null` | `null` = not asked |
| `tier` | `'emergency' \| 'urgent' \| 'nonurgent'` | |
| `reasons` | `string[]` | Reason IDs |

The raw transcript is **not stored**, to minimise sensitive free text on shared phones. If the user taps "నేను అలా చెప్పలేదు" (that's not what I said) on an emergency result, that session is removed again.

### `swasthyavaani.prefs.v1`

| Field | Type | Notes |
|---|---|---|
| `lang` | `'te' \| 'en'` | Saved only after consent; otherwise in memory only |

## Example row (synthetic)
```json
{
  "id": "6f1c2a9e-3b7d-4c55-9a10-2f4b8d7e1c03",
  "at": "2026-11-28T21:14:05.000Z",
  "lang": "te",
  "patient": "child",
  "symptoms": ["fever"],
  "duration": "over3",
  "severity": "moderate",
  "tier": "urgent",
  "reasons": ["urgent.duration.over3", "urgent.fever.child_or_pregnant"]
}
```
