# CE Credit Tracker

**Which clinicians will miss a license renewal, and exactly which credit is missing?**

[Open the live demo](https://rbbtz.github.io/ce-credit-tracker/)

[![Test](https://github.com/rbbtz/ce-credit-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/rbbtz/ce-credit-tracker/actions/workflows/test.yml)

![A ring with one wedge per license, seven of them rust, above a timeline and license cards](docs/screenshot.png)

The clinicians are synthetic and the course records are invented. This is a portfolio project. Do not use it to decide a real renewal.

---

## The problem

Clinicians renew their licenses by completing continuing education. Counting the hours is the easy part. The rules around the hours are what catch people:

- A Texas physician can log 50 hours against a requirement of 48 and still fall short, because the pain and opioid course due that period is missing.
- A New York pharmacist can complete 50 hours and have only 38 count, because self-study stops counting at 22.
- A newly licensed California nurse owes none of the usual 30 hours but still owes one hour on implicit bias.

A spreadsheet with a column for total hours misses all three. All three are in the sample roster.

## Who it is for

**Primary user:** the credentialing coordinator at a clinic or hospital, who tracks renewals for a whole staff.

**Job to be done:** when I review the roster, show me who is in trouble and what each person needs, so I can act while there is still time to book a course.

**Secondary user:** a clinician checking their own record.

## What it does

| Feature | Why it is there |
|---|---|
| Roster sorted by urgency | The first name on the list is the first person to call |
| Hours earned against hours expected by today | Shows a slow start a year before it becomes an emergency |
| Topic and format rules | Catches the person who has enough hours of the wrong kind |
| A reason beside every course that does not count | The coordinator can explain it without looking up the rule |
| "Check by hand" list | States which rules the tracker does not evaluate |
| CSV download | Boards audit, and the coordinator has to produce the record |
| FHIR download and clinician search | Connects to the standard that health systems use to exchange data |
| Renewal timeline | Everyone on one line by renewal date, so a crowded month is visible early |
| Look ahead slider | Moves the date up to a year forward to show who slips if nobody takes another course |
| Shortest way to finish | Turns a gap into a list of courses, because "3 hours short" does not say what to book |
| Reminders to copy | One note per person, with the gap and the link to the rule |
| Calendar file | Adds the renewal date with a 90-day warning |
| Course import from CSV | Reads back the same file the tracker exports |

## How the design works

The page is set like a Swiss poster: one sans serif, a strict grid, dark green, pale yellow and rust. The ring in the header has a wedge for each license, and rust wedges need attention. Rust means act now, near black means watch it and green means it is fine. Every status is also written out, so nothing depends on color alone. The typeface is Host Grotesk.

The colors come from one set in _A Dictionary of Color Combinations_, which Sanzo Wada began in the 1930s. Every project of mine uses the same set.

## The rules

Four licenses, each checked against its source on December 22, 2026. They live in [`src/rules.js`](src/rules.js) as plain data, so someone who knows the regulations can review them without reading the logic.

| License | Hours | Period | Also tracked | Source |
|---|---|---|---|---|
| Physician, California | 50 | 2 years | Geriatric medicine, for some primary care physicians | [Medical Board of California](https://www.mbc.ca.gov/Licensees/Continuing_Education) |
| Registered nurse, California | 30 | 2 years | Implicit bias, for new licensees | [Board of Registered Nursing](https://rn.ca.gov/licensees/ce-renewal.shtml) |
| Pharmacist, New York | 45 | 3 years | 23 live hours, 3 hours on medication errors, 3 hours on compounding | [NYS Education Department](https://www.op.nysed.gov/professions/pharmacist/continuing-education) |
| Physician, Texas | 48 | 2 years | 24 formal hours, ethics, pain, human trafficking, nutrition, forensic evidence, carried hours | [Texas Medical Board](https://www.tmb.texas.gov/apply-renew/physician/continuing-education-requirements-for-physicians) |

**Rules change, so they carry dates.** Texas adds a nutrition hour for licenses that expire on or after May 31, 2027. The tracker applies it by renewal date, so a physician renewing that April does not owe it and one renewing that June does.

**Some rules depend on the person.** Emergency physicians in Texas and new nurses in California owe different courses from their colleagues. Checkboxes on each record switch those rules on.

## How FHIR fits

Clinicians come from the [SMART Health IT sandbox](https://r4.smarthealthit.org), a public FHIR R4 test server. The page opens with a saved copy, so it works when the server is down. The search box queries the server live.

**FHIR R4 has no resource for education credit.** A license fits `Practitioner.qualification`. Each certificate is a document, so the export writes it as a `DocumentReference` with the hours in an extension. That extension is my own and not a published standard.

**The sandbox is open to anyone.** While building this I found visitor records whose names contained script tags meant to test for injection. The page writes every name as plain text, and the snapshot script accepts only records with the sandbox's own synthetic data tag.

## What already exists

Texas has required license holders to track their education through [CE Broker](https://www.tmb.texas.gov/apply-renew/physician/continuing-education-requirements-for-physicians) since September 2026. I have not compared the two feature by feature. This project works through one part of the problem in the open: explaining to a coordinator why a clinician with enough hours can still be short.

## Decisions and tradeoffs

- **Four licenses done carefully, not fifty done loosely.** A wrong rule is worse than a missing one here.
- **Unsupported rules are shown, not hidden.** Someone reading "Ready" needs to know what was not checked.
- **An even pace is a simple assumption.** Many people take courses in bursts around conferences, so "Behind" is a prompt to ask, not a verdict.
- **Nothing leaves the browser except a name search.** Changes are saved on the device. A real product would need accounts, permissions and an audit log.

## How I would measure it

These are proposed measures. The project has not been tested with users yet. A [test page](https://rbbtz.github.io/ce-credit-tracker/try.html) and a [test plan](docs/user-test.md) with a pass mark set in advance are ready.

- **Outcome:** share of clinicians who meet every requirement 30 days before renewal
- **Leading signal:** days between a gap first showing and a course being logged against it
- **Guardrail:** times a clinician marked Ready turns out to be missing something, with a target of zero

## What I would do next

1. Run the [user test](docs/user-test.md) with five people who track renewals, then fix what it shows.
2. Work out from license history which periodic courses are due. Today the coordinator checks a box.
3. Read course certificates automatically, with a person confirming each one.

## Run it

Download the folder and open `index.html`. There is nothing to install.

Run the tests with Node 20 or later:

```
npm test
```

Refresh the saved clinicians with Python 3:

```
python3 scripts/snapshot.py
```

```
index.html              the page
src/rules.js            renewal rules with sources
src/engine.js           status logic, no page or network code
src/fhir.js             FHIR search and export, CSV import and export
src/app.js              interface
try.html                guided user test beside the live page
data/                   synthetic clinicians and invented course records
scripts/snapshot.py     saves clinicians from the sandbox
test/                   tests covering the rules, dates, statuses and exports
```

Built with JavaScript, Python, HTML and CSS, with no frameworks.

## Quality checks

GitHub Actions runs these on every change:

| Check | Tool |
|---|---|
| Code style and common mistakes | [Biome](https://biomejs.dev) |
| Calculations | Node's built-in test runner |
| Every page in a real browser, at desktop and phone size | [Playwright](https://playwright.dev) |
| Accessibility rules, WCAG 2.1 AA | [axe](https://github.com/dequelabs/axe-core) |

```
npm install
npm run lint
npm test
npm run e2e
```

## About

I'm [Rob Betz](https://github.com/rbbtz), a product manager in Brooklyn. I have worked on continuing medical education programs.

MIT License.
