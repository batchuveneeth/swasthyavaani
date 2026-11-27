# Hackathon Impact Statement

_swasthayavaani · 2026-11-27 · Round 1 impact answer · status: ready for owner review_

## Rules and how this answer meets them

| Rule | How the answer covers it |
|---|---|
| **50–500 words** | **459 words** (`wc -w` on the answer text only). About 40 words of margin; re-count after any edit. |
| **Who benefits, and roughly how many** (weighted most) | ~83M Telugu L1 speakers (Census 2011); elderly, low-literacy and caregivers first; ASHAs second (~1,000 people each under NHM norms, so a 100-ASHA pilot ≈ 100,000 people) |
| **What changes vs today** (weighted most) | Before: guess, ask a neighbour, wait or travel needlessly. After: speak in their own dialect, answer 4 questions, get one clear next step in under 3 minutes, no reading or typing. |
| **How you'd know it worked** (with targets) | 0 emergency under-triage and ≥ 80% agreement with doctors on 30 cases; ≥ 70% finish by voice alone in < 3 min; ≥ 80% correct teach-back; pilot: time-to-care for flagged emergencies |
| **Main risk, honestly** | Unsafe reassurance from misheard speech or unvalidated rules; mitigations listed; needs doctor review and CDSCO medical-software approval before real use |

Sources for the figures: Census 2011 via [Wikipedia](https://en.wikipedia.org/wiki/Telugu_language). The ASHA norm of 1 per ~1,000 population is the standard NHM guideline. CDSCO medical device software guidance (2026) is covered in `docs/discovery/PROBLEM_STATEMENT.md`.

## The answer

```
Who benefits
Telugu is the first language of about 83 million people (Census 2011), most of them in Andhra Pradesh and Telangana. Our first users are the people who struggle most with today's English, text-based health tools: elderly and low-literacy villagers, and the family members who decide for them at night, when the clinic is closed. The second group is ASHA workers. Under NHM norms each ASHA serves about 1,000 people, and households ask her every day, "should we go to the hospital?" A district pilot with 100 ASHAs would reach roughly 100,000 people.

What changes
Today, when someone feels unwell, the family guesses. They ask a neighbour, a pharmacist or a WhatsApp group, or they wait until morning. Some travel hours to a district hospital for a cold and lose a day's wages. Others sit at home with chest pain or a snake bite, which is far more dangerous.
With SwasthyaVaani, they speak in their own dialect, even mixing English ("నాకు fever గా ఉంది"). They answer four short spoken questions and hear one clear next step in under three minutes: call 108 now, see a PHC doctor soon, or rest at home and watch for warning signs. They don't need to read, type or navigate menus. The app never diagnoses or names medicines; it only points people to the right level of care. For ASHAs, it gives a consistent red-flag checklist and a "why" for each referral, instead of gut feel.

How we'd know it worked
1. Safety: on 30 doctor-reviewed test cases, zero emergencies sent to "home care", and at least 80% agreement with doctors on the pathway.
2. Usability: at least 70% of elderly testers finish by voice alone, without help, in under three minutes.
3. Understanding: at least 80% can repeat the correct next step in their own words.
4. Pilot outcome: among cases the app flags as Emergency, the share who reach care within two hours, compared with ASHA records from before the pilot. Unnecessary hospital trips for mild cases should fall.

The main risk
The biggest risk is unsafe reassurance. If speech recognition mishears a dialect, or the person misses a warning sign, the app could tell someone with a real emergency to rest at home. Telugu speech recognition is unproven on noisy, accented, code-mixed audio, and our triage rules are not yet clinically validated. We reduce the risk by design:
- uncertain or "don't know" answers always choose the more cautious pathway;
- the app confirms what it heard before acting;
- the 108 button stays on every screen;
- everything is labelled a simulation.
Before any real use, the rules need review by doctors and the medical-software approvals India now requires. Until then, this is a demonstration, not a medical service.
```
