# Fieldnotes — attendee growth command center

A working growth desk for **Challenge A: Attendee Growth**. The project turns the supplied fictional CampusFest attendee records into an editable dashboard, campaign ledger, task board and embedded, data-grounded growth analyst. Its three-slide strategy is authored in HTML and can also be exported as a PDF from the browser print dialog.

**Prepared by Anish Sarvesh Devasthali**  
University email: [devasthali.anish.cer23@iitbhu.ac.in](mailto:devasthali.anish.cer23@iitbhu.ac.in) · Personal email: [anishdevasthali7@gmail.com](mailto:anishdevasthali7@gmail.com)

**Live Vercel deployment:** [app](https://risalabsapm-hazel.vercel.app) · [HTML strategy deck](https://risalabsapm-hazel.vercel.app/slides/strategy.html) · [PDF slides](https://risalabsapm-hazel.vercel.app/slides/strategy.pdf)  
Workspace edits remain local to each browser and are not shared across visitors.

## Deliverables

- `slides/strategy.html` — editable, three-slide HTML presentation.
- `slides/strategy.pdf` — browser-printed version of the HTML presentation.
- `index.html` — local, browser-based command center.
- `data/attendee_metrics.json` — anonymized campaign/event aggregates used by the app.
- `scripts/build_attendee_data.py` — dependency-free XLSX-to-JSON builder.
- `drive-download-20261129T121728Z-1-001/Attendee Dataset.xlsx` — original source workbook, retained unchanged.

The supplied assignment asks for a Tier 1 city; this project chooses **Bengaluru**. The historical CampusFest dataset is synthetic and does not identify a real event city. Bengaluru is a strategic choice based on the campus-network distribution model and the plausible fit between student communities and technology/consumer sponsors—not a claim that the historical festival took place there.

## Run the product

From the project root:

```bash
python3 scripts/build_attendee_data.py
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). No npm install, paid account, API key, external database or internet connection is required. The dashboard reads `data/attendee_metrics.json`; it will not load correctly from a `file://` URL because browsers restrict local JSON fetches.

### Deploy to Vercel

With the Vercel CLI installed and logged in, deploy from the project root:

```bash
vercel --prod
```

The Vercel build copies only the app, anonymized aggregate metrics, and HTML/PDF strategy deck to `dist/`. Original spreadsheets, assignment files, scripts other than the deploy builder, and review notes are not included in the public deployment.

### Export the slide deck as PDF

Open `slides/strategy.html` in a browser and choose **Print → Save as PDF**, with background graphics enabled. To regenerate from the project root using headless Chrome:

```bash
python3 -m http.server 8000
google-chrome --headless --no-sandbox --disable-gpu \
  --no-pdf-header-footer \
  --print-to-pdf=slides/strategy.pdf \
  http://localhost:8000/slides/strategy.html
```

The print stylesheet formats the HTML presentation as exactly three 16:9 pages. Review the browser output after slide edits.

## What the historical data says

The supplied **Attendee Dataset.xlsx** describes fictional CampusFest 2025, a two-day event dated April 12–13. Names and campaign activity are synthetic. The source's latest event-level targets are 3,200 registrations, 2,200 unique external visitors and INR 300,000 in approved marketing budget.

| Measure | Observed | Calculation / interpretation |
|---|---:|---|
| Campaign impressions | 1,029,015 | Sum of deduplicated daily source rows; not unique people |
| Clicks | 32,070 | 3.12% of impressions |
| Landing sessions | 24,645 | 76.8% of clicks |
| Registration starts | 5,548 | 22.5% of sessions |
| Registrations | 2,840 | Distinct `registration_id`; 51.2% of starts |
| Recorded marketing spend | INR 274,000 | Net source campaign spend; 91.3% of the INR 300,000 plan |
| Verified external visitors | 2,050 | Distinct external `person_id`; 93.2% of the 2,200 visitor goal |
| Registration-to-visitor rate | 72.2% | 2,050 ÷ 2,840; 790 registrants did not become a verified visitor |
| Blended historical visitor cost | INR 133.66 | INR 274,000 ÷ 2,050 |

### Data cleaning and definitions

`scripts/build_attendee_data.py` reads only the required event, targets, campaign, daily-marketing, people, registration and check-in sheets. It uses Python's standard library to read the XLSX archive directly; no third-party package is required.

1. Repeated import retries are deduplicated by the source's stable IDs (`activity_id`, `registration_id`, `event_id`, and `person_id`). If the same ID has conflicting row contents, the builder stops with an explicit error.
2. A qualifying event check-in must be within event hours and have `result=admitted`, `verification=verified`, and a person whose `person_type=external`.
3. Qualifying check-in events are deduplicated to **distinct external people** for the event-wide attendance actual. The 3,250 qualifying check-in records therefore do not mean 3,250 attendees.
4. Campaign-attributed visitor counts are distinct people within each campaign. They are directional attribution, can overlap between campaigns, and must not be added to reproduce the event-wide visitor total.
5. Summed platform `reported_reach` and `impressions` are not unique identified people. Campaign registrations and visitors are observed associations—not causal lift.
6. Event-level source goals are allocated to campaign rows by each campaign's historical share solely to make editable planning controls usable. Those campaign-level allocations are not source-provided goals.
7. The JSON contains aggregates, not attendee names, contact details or person-level records. The original workbook is retained for source inspection.

### Why attendee growth

The attendee workbook connects daily activity and campaign investment to distinct registration IDs and verified event check-ins. That creates a measurable end-to-end funnel and lets the command center diagnose a real outcome—not only a top-of-funnel proxy. The sponsorship workbook was not used for this selected challenge.

## City, target and funnel model

### City and audience

Bengaluru is a qualitative strategy choice: build through campus clubs, student connectors and friend groups; then use a credible technology/consumer-brand context to make participation more relevant. The [Government of Karnataka University Data Portal](https://unidata.karnataka.gov.in/Home) is a starting point for validating institution-level research. It is a statewide source; this project does **not** claim it establishes a Bengaluru-specific count.

The **100,000-person addressable planning pool** is an explicit hypothesis:

```text
50 target campuses × 2,000 relevant students per campus = 100,000 people
```

It is a prioritization denominator, not deduplicated reach or a sourced market statistic. Before committing spend, validate the named campus list, club participation and the reachable audience per campus.

### Base and stretch outcomes

| Scenario | Registrations | Show-up assumption | Verified visitors | Budget ceiling | Blended cost / visitor |
|---|---:|---:|---:|---:|---:|
| Base | 4,000 | 80% | 3,200 | INR 420,000 | INR 131.25 |
| Stretch | 5,000 | 80% | 4,000 | INR 520,000 | INR 130.00 |

The funnel equation is:

```text
Verified visitors = registrations × show-up rate
```

The stretch top-of-funnel model is **2.0M gross impressions → 62.4K clicks → 48K sessions → 10K starts → 5K registrations → 4K visitors**. It holds historical click-through (3.12%), click-to-session (76.8%), session-to-start (about 21%), and start-to-registration (50%) near the observed rates; the material stretch assumption is show-up rising from 72.2% to 80%. The gross impression target is about 94% above the historical 1.029M.

The model protects blended visitor cost around the historic INR 134 despite a larger budget. This is ambitious because it requires nearly doubling gross delivery while shifting the mix toward campus and referral loops and improving show-up. It is a planning case, not a forecast with statistical confidence.

**Capacity constraint:** the deck uses a provisional 2,500-entry-slots-per-day planning cap (5,000 across two days). Venue capacity, ticket validity, re-entry and day-of-week distribution are unknown in the source; confirm them before committing a public attendance target. If registrations approach day-level capacity, pace or waitlist allocation rather than buying more demand.

## Five ranked growth bets

The deck uses an **ICE-style score: impact × confidence ÷ effort**. Input ratings are subjective 1–10 planning judgments (higher effort means harder to execute); the rounded score orders work, not truth:

| Bet | Impact | Confidence | Effort | ICE |
|---|---:|---:|---:|---:|
| RSVP last mile | 6 | 8 | 2 | 24 |
| Friend referral | 8 | 6 | 3 | 16 |
| Campus captains | 9 | 6 | 4 | 14 |
| Club cohorts | 8 | 7 | 5 | 11 |
| Paid / creator | 5 | 6 | 10 | 3 |

| Rank | Bet | Modelled incremental visitors | Pilot allocation | Leading signal / decision gate |
|---:|---|---:|---:|---|
| 1 | Repair the RSVP last mile | 300 | INR 35,000 | 300 qualified starts per arm; scale if completion improves at least 8pp and show-up at least 5pp |
| 2 | Bring-a-friend with a control | 400 | INR 80,000 | At least 0.35 incremental verified guest per inviter; pause if referral fraud exceeds 3% |
| 3 | Campus captains, not posters | 500 | INR 125,000 | At least 25 qualified RSVPs per captain in 14 days; retrain below 12 |
| 4 | Club cohorts with a plan | 400 | INR 95,000 | At least 40 RSVPs across the first five clubs; redesign after two weak pilots |
| 5 | Capped paid/creator learning | 350 | INR 145,000 | Scale below INR 180 per verified visitor after 100 registrations; stop above INR 250 |

The pilot allocations total INR 480,000; INR 40,000 is held in reserve, for an INR 520,000 stretch ceiling. The INR 420,000 base plan funds the first four bets (INR 335,000) and caps the paid/creator pilot at INR 85,000. The remaining paid/creator allocation and reserve are gated. The five incremental-contribution estimates total 1,950, exactly the stretch gap from 2,050 to 4,000. They are hypotheses, not additive campaign-attribution results; use unique codes, a holdout and event-wide person-level deduplication to prevent overlap.

## Product and workflow

- **Overview:** source actuals vs. event-level target, registration-to-visitor rate, spend per verified visitor, weekly source trend, channel attribution and the largest measurable funnel gaps.
- **Campaign ledger:** edit campaign registrations, attributed visitors, spend and planning goals; add campaigns; relevant total, CAC and progress measures recalculate.
- **Growth bets:** ranked initiatives, allocated budgets, estimated contributions and measurable scale/stop gates.
- **Team & tasks:** add, complete, reopen and delete tasks; assign an owner, deadline and priority. The board and counts persist in browser storage.
- **Embedded growth analyst:** ask about current totals, goal gaps, spend, campaigns, channel comparisons, funnel leaks, scenarios and tasks. It returns supporting figures, recalculates from campaign edits and calls out when data cannot answer (for example market size, capacity, demographics, revenue or causal lift).
- **Confirmed execution:** ask “Create a task to …”; the analyst previews a title, owner and due date, then creates the task only after explicit confirmation.
- **Persistence:** campaign edits, event controls, tasks and goals use browser `localStorage`; refresh the page to verify. “Reset to source baseline” restores the initial workspace in that browser.

The embedded analyst is intentionally a **transparent, deterministic local analyst**, not a generative model disguised as one. Its intent patterns select calculations over the current JSON + saved browser state; it has no external API, no internet data and no API key. The unsupported-question response is deliberate. It does not understand arbitrary open-ended language as reliably as an LLM; the interface and this README state that limitation plainly.

## Validation performed

- Rebuilt the aggregate JSON with the standard-library builder; verified 2,840 unique registrations, 2,050 distinct verified visitors, INR 274,000 recorded spend, seven campaigns and 13 weekly buckets.
- Checked campaign registration-goal allocations sum to the event goal and campaign budget allocations sum to the source budget.
- Ran `node --check app.js` and `python3 -m py_compile scripts/build_attendee_data.py`.
- Loaded the app in headless Chrome and confirmed dashboard baseline values render.
- Exercised the browser workflow: edited campaign registrations and saw the total recalculate, asked the analyst for scale guidance, created a task with confirmation, reloaded to verify persistence, and reset the test changes to baseline.
- Printed the HTML presentation to a three-page PDF and verified all three 16:9 slides visually.

## Sources and limitations

- **Primary dataset:** the supplied `Attendee Dataset.xlsx` and its field guide; retained at `drive-download-20261129T121728Z-1-001/Attendee Dataset.xlsx`.
- **Assignment:** `drive-download-20261129T121728Z-1-001/IIT BHU - RISA Labs Growth APM Assignment.md`.
- **City research starting point:** [Government of Karnataka — University Data Portal](https://unidata.karnataka.gov.in/Home). Consult for institutional source data; no city-level market size is claimed here.
- All source event records are fictional and synthetic. No external demographic, campus, ticket-price, sponsor, capacity or causal-lift data was supplied.
- No venue, ticketing, messaging, analytics or AI-provider integration is connected. The [live demo](https://risalabsapm-hazel.vercel.app) is a static site; workspace edits remain in browser-local storage and are not shared across users.
- Weekly trend series stays faithful to the source rows when campaign-level planning fields are edited; the current campaign ledger, top-line totals and analyst use the latest saved workspace values.
- Campaign-attributed visitors are overlapping associations. The event-wide unique visitor actual is a separate, deduplicated measure.

## Tools

Python 3 standard library for XLSX extraction, HTML/CSS/JavaScript for the product and slide deck, browser `localStorage` for persistence, and headless Chrome for PDF export and product QA. No paid plan, external service, template or third-party JavaScript dependency is used.
