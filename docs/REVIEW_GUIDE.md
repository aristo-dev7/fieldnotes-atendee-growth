# Fieldnotes: review & defense guide

This is the longer, candid companion to the three-slide submission. It is for understanding and defending the work—not a claim that every assumption is proven. Read it alongside [`README.md`](../README.md), [`slides/strategy.html`](../slides/strategy.html), its browser-exported PDF, and the [live app](https://risalabsapm-hazel.vercel.app).

## 1. The assignment in one sentence

**Turn the resources of a fictional two-day college festival into more verified people through the gate, and give the team a working way to measure, learn, and act.**

The brief asks for exactly three strategy slides **and** a usable analytics / campaign-management / AI-analyst product. The attendee track was selected because its source data connects the whole journey—daily campaign activity, registration IDs, status history, and verified check-ins—to the outcome that actually matters: a distinct person attending the event.

The strategy’s central idea is intentionally simple:

> A registration is intent. A verified person at the door is attendance.

The gap between those two numbers is a growth opportunity and a measurement trap. Reporting sign-ups as “attendees” would overstate success.

## 2. What the source actually contains

The chosen workbook is [`Attendee Dataset.xlsx`](../drive-download-20261129T121728Z-1-001/Attendee%20Dataset.xlsx). The workbook describes **synthetic CampusFest 2025**, a fictional event on April 12–13. Names and campaign activity are fictional. Stable IDs are the appropriate join/deduplication keys; display names are not.

| Source layer | What it measures | What it does *not* prove |
|---|---|---|
| Daily Marketing | Platform impressions, clicks, reported reach, landing sessions, starts, posted campaign spend | Unique humans reached or incremental attendees |
| Registrations | Distinct registration records and campaign attribution | That the registrant appeared at the event |
| Check-ins | Attempts, results, verification, person and campaign IDs | One attendance per row; the same person can have attempts |
| People | Person type and first-touch fields | Demographics or a complete addressable city audience |
| Targets | Event-level registrations, visitors, and spend plan, revised over time | Campaign-level goals—the workbook has no source of those |

The builder [`build_attendee_data.py`](../scripts/build_attendee_data.py) reads required sheets directly from the XLSX archive using Python’s standard library. It removes exact repeated import IDs, stops on conflicting duplicate IDs, excludes attendee names, and writes aggregated campaign data to [`attendee_metrics.json`](../data/attendee_metrics.json).

### The verified-attendance definition

A person counts as a verified visitor only when all of the following hold:

1. Their check-in is within the stated event hours.
2. The check-in result is `admitted`.
3. Verification is `verified`.
4. The person record is `external`.
5. Multiple qualifying scans for the same stable person ID count once.

This produces **3,250 qualifying check-in records but 2,050 distinct verified external people**. Those numbers answer different questions; neither should be substituted for the other. The metric excludes denied, pending, unverified, staff/internal/test records, and out-of-event records.

## 3. The baseline, reconstructed

| Step | Calculation | Result | Conversion |
|---|---:|---:|---:|
| Impressions → clicks | 32,070 ÷ 1,029,015 | 32,070 | 3.12% |
| Clicks → sessions | 24,645 ÷ 32,070 | 24,645 | 76.8% |
| Sessions → starts | 5,548 ÷ 24,645 | 5,548 | 22.5% |
| Starts → registrations | 2,840 ÷ 5,548 | 2,840 | 51.2% |
| Registrations → verified visitors | 2,050 ÷ 2,840 | 2,050 | 72.2% |

Spend was **₹274,000**, against the latest event-level budget target of **₹300,000**. That is 91.3% of the approved budget. The historical blended cost per verified visitor is:

```text
₹274,000 ÷ 2,050 = ₹133.66 ≈ ₹134 per verified visitor
```

The latest source goals are 3,200 registrations and 2,200 unique visitors. The historical event reached 88.8% of its registration target and 93.2% of its visitor target, while spending 91.3% of budget. That is a more nuanced story than simply saying “we missed”: event attendance was relatively closer to target than registrations.

### Campaign attribution is not the event total

The supplied first-touch campaign visitor counts are:

| Campaign | Registrations | Campaign-attributed visitors | Spend | Approx. spend / attributed visitor |
|---|---:|---:|---:|---:|
| Student Referrals | 350 | 275 | ₹19,000 | ₹69 |
| Organic Search | 290 | 195 | ₹14,000 | ₹72 |
| College Partnerships | 450 | 385 | ₹31,000 | ₹81 |
| Community Groups | 200 | 165 | ₹16,000 | ₹97 |
| Campus Ambassadors | 520 | 390 | ₹42,000 | ₹108 |
| Paid Social | 680 | 340 | ₹93,000 | ₹274 |
| Creator Partners | 350 | 175 | ₹59,000 | ₹337 |

Campaign visitor values sum to 1,925, not the event-wide 2,050. This gap is important: channel-level attribution is not a complete, mutually exclusive partition of the event. Nor does a lower attributed cost establish that the channel *caused* the attendance. Treat these numbers as directional evidence for a test, not permission to move all the money.

The 666,297 reported-reach total is also a platform sum, not a deduplicated person count. Reach and impressions may repeat people across days and channels.

## 4. Why choose attendee growth—not sponsorship growth?

The assignment offered two tracks:

- **Attendee growth:** maximize people who actually attend.
- **Sponsorship growth:** maximize sponsor cash collected before the festival.

Attendee growth was selected because the attendee workbook supports a particularly strong product and reasoning loop:

- It has a measurable funnel from daily marketing to event attendance.
- It makes it possible to spot the registration-to-door gap.
- It includes repeated check-in attempts and stable person IDs, so the definition of actual attendance can be careful rather than superficial.
- Campaign-level visitor cost can be compared directionally, with attribution limitations explained.
- Dashboard edits can be connected to an analyst answer and a task.

The sponsorship workbook could support a different, equally valid project. It includes brands, contacts, interactions, qualification, opportunities, stage histories, and reported partner values. However, the two datasets do **not** make sponsor cash equivalent to a bank receipt: the source itself notes that a reported confirmed value is not proof of cash collected. We did not combine the tracks, because that would blur the challenge and dilute the attendance product. The sponsorship workbook is not used as evidence in this submission.

## 5. Why Bengaluru—and what that choice does not mean

Bengaluru is a deliberate planning choice, not a fact inferred from the fictional historical dataset. The strategy is built around a connected network of campuses, student clubs, and friend groups; Bengaluru is a plausible setting for that network and for a student festival with technology/consumer-brand relevance.

The Government of Karnataka’s University Data Portal is a reasonable starting point for institution research. It is a **statewide** source. This work does not claim the portal establishes Bengaluru’s student population, the number of reachable students, the event location in 2025, or a quantified local market share.

The city choice helps define a research plan; it is not proof of product–market fit. Before spending, replace assumptions with a verified campus list and reachable counts.

## 6. Why these goals and this funnel?

### The target equation

The core model is:

```text
Attendees = completed registrations × show-up rate
```

Attendance depends on both creating enough real intent and helping people follow through. The historical event converted 72.2% of registrations into verified visitors. The next-cycle scenarios use an **80% show-up assumption** as a deliberate improvement target.

| Scenario | Registrations | Show-up assumption | Attendees | Budget ceiling | Cost / attendee |
|---|---:|---:|---:|---:|---:|
| Base | 4,000 | 80% | 3,200 | ₹420,000 | ₹131.25 |
| Stretch | 5,000 | 80% | 4,000 | ₹520,000 | ₹130 |

Base and stretch do not pretend to be statistically certain forecasts. They show the consequences of chosen inputs. The stretch aims for 1,950 more people than the historical 2,050—an increase of 95%—but keeps blended budget per visitor close to the observed ₹134. To believe the case, the team must materially grow acquisition, improve show-up, maintain acquisition efficiency, and avoid exceeding capacity.

### How the stretch top-of-funnel is constructed

The stretch case keeps most historical conversion rates approximately constant:

```text
2,000,000 gross impressions
× 3.12% click-through                       ≈ 62,400 clicks
× 76.8% click-to-session                    ≈ 48,000 sessions
× 20.8% session-to-start                    ≈ 10,000 starts
× 50% start-to-registration                 =  5,000 registrations
× 80% show-up                               =  4,000 verified attendees
```

This demands about 94% more gross impressions than the historical 1,029,015. More impressions are not automatically more unique people: repeat exposure can be healthy, wasteful, or both. The scenario’s actual test is whether campaigns produce registrations and verified visitors at the allowed cost.

### Audience sizing is a hypothesis

The deck uses:

```text
50 target campuses × 2,000 relevant students each = 100,000 planning pool
```

These are illustrative inputs, not sourced campus counts or unique reach. The calculation exists to make the targeting concept concrete and reveal what must be researched next. Before the plan becomes a real budget, validate:

1. Which actual campuses are eligible and reachable?
2. How many relevant students does each contain?
3. Which organizers/clubs will give permission and actively distribute?
4. How much overlap exists between campus lists and friend networks?
5. Are outstation travel, exam calendars, dates, accessibility, and price barriers material?

## 7. Capacity is a real constraint—not a footnote

The deck assumes up to **2,500 entry slots per day** over two days, for 5,000 total places. This is a provisional scenario input; the source data has no venue-capacity field. A 4,000-person target is only feasible if enough day-level places exist and demand can be spread across the event.

Before making a public promise, get an approved capacity by day, valid ticket/registration counts, check-in rules, and a waitlist plan. Slow or stop acquisition as each day approaches its safe capacity. Do not solve an overcrowding problem by marketing harder.

## 8. Why these five growth bets?

The order favors fixing an observable funnel problem and testing people-powered, higher-intent channels before relying on broad awareness. Each attendance contribution is a planning hypothesis. The values deliberately sum to the gap from the 2,050 baseline to the 4,000 stretch outcome; that arithmetic is a coherent scenario, **not proof** that five independent programmes will create 1,950 incremental people.

### 1. RSVP repair: ₹35,000 → +300 modelled visitors

**Why it is first:** the source has 5,548 starts but 2,840 registrations. The biggest countable loss is start-to-registration: 2,708 starts never became a recorded registration. This is a high-impact, relatively low-effort opportunity to test, not evidence that the form is definitely the cause.

**Test:** compare a simpler RSVP path to the current flow; keep reminder timing and calendar holds as separately measurable interventions. Use 300 qualified starts per arm as the minimum practical decision gate stated in the plan. Scale only if completion improves at least 8 percentage points **and** verified show-up improves at least 5 percentage points versus a holdout.

**Pitfall:** a small or unbalanced sample, changed traffic mix, or changed event dates can create a false lift. Registration completion alone is not enough if the resulting attendees do not arrive.

### 2. Bring-a-friend: ₹80,000 → +400

**Why it is second:** personal invitations can generate high-intent guests from the existing attendee graph, and the historical referrals campaign had low observed attributed visitor cost. That does not yet show that a reward or referral mechanism will create *incremental* guests.

**Test:** issue unique invitation codes and compare invited people with a randomly held-out group. Scale if there are at least 0.35 incremental verified guests per inviter; pause if referral fraud exceeds 3%.

**Pitfall:** “invited” and “would have come anyway” are not the same. Self-selection, self-referrals, duplicate sign-ups, code sharing, and reward chasing inflate attribution. A holdout and verified unique check-in IDs are necessary.

### 3. Campus captains: ₹125,000 → +500

**Why it is third:** it creates repeatable distribution inside identified campus communities, not a one-off pile of posters or impressions. The historical ambassador channel produced 520 registrations and 390 attributed visitors, but its results are observational, not a guarantee of captain-led incremental lift.

**Test:** start with a small named campus cohort and unique captain codes. Target 25 qualified RSVPs per captain in 14 days; coach once and retrain below 12.

**Pitfall:** rewarding captains for raw sign-ups creates low-intent or duplicate registrations. Measure verified attendance and value, provide a clear incentive, and do not accept unapproved public crowding.

### 4. Club cohorts: ₹95,000 → +400

**Why it is fourth:** a group plan reduces organizer friction and can coordinate an entire club rather than one student at a time. The historical College Partnerships channel showed relatively low visitor cost; that is a reason to run a controlled pilot, not to assume every college partner will perform the same.

**Test:** provide a group schedule and check-in lane to five pilot clubs; look for at least 40 qualified RSVPs. Redesign if pilots are weak; stop after two failed iterations.

**Pitfall:** organizers are busy, dates may clash, or clubs may sign up but not travel. Confirm the named decision maker and day-of attendance.

### 5. Capped paid/creator learning: ₹145,000 → +350

**Why it is last:** paid social and creator activity can amplify a successful message but historically had the highest observed attributed visitor costs in the dataset—about ₹274 and ₹337 respectively. The point is not “never use paid”; it is “do not scale expensive awareness without attendance proof.”

**Test:** retest narrow, high-intent creative with a capped amount; scale only below ₹180 per verified visitor after 100 registrations, and stop above ₹250.

**Pitfall:** cheap clicks and views can conceal a weak visitor funnel; creator audiences, tracking windows, and saturation can differ. The historical average is not a reliable marginal CAC forecast.

### How the ICE ordering works

The deck uses the **ICE family of prioritization frameworks**:

```text
ICE score = Impact × Confidence ÷ Effort
```

Inputs are subjective 1–10 planning ratings; higher effort means harder execution. Scores are directional, rounded, and only useful for ordering the conversation:

| Initiative | Impact | Confidence | Effort | ICE |
|---|---:|---:|---:|---:|
| RSVP repair | 6 | 8 | 2 | 24 |
| Bring-a-friend | 8 | 6 | 3 | 16 |
| Campus captains | 9 | 6 | 4 | 14 |
| Club cohorts | 8 | 7 | 5 | 11 |
| Paid / creators | 5 | 6 | 10 | 3 |

These ratings are not measured facts. In a live team review, replace them with a shared scorecard, include dependencies and operational capacity, and sensitivity-test whether a slightly different rating would reorder the bets.

### Budget gates and the “avoid” decisions

| Component | Base funded amount | Stretch allocation | Reason |
|---|---:|---:|---|
| RSVP repair | ₹35K | ₹35K | Small, measurable experiment on a visible leak |
| Referral | ₹80K | ₹80K | High-intent network test with holdout |
| Captains | ₹125K | ₹125K | Core, trackable campus distribution |
| Club cohorts | ₹95K | ₹95K | Group demand with a small pilot threshold |
| Paid / creators | ₹85K | ₹145K | Capped at base; ₹60K additional only after proof |
| Reserve | — | ₹40K | Protects against uncertain test costs; spend only by decision |
| **Total** | **₹420K** | **₹520K** | Keeps the stretch cost at ₹130 / visitor |

Hold broad, untargeted awareness. Avoid buying raw reach just to make a chart look impressive, paying for unverified leads, and scaling an observational channel attribution as if it were causal proof. These are not permanent bans; better unit economics or a strong holdout can change the decision.

## 9. The measurement and decision loop

| Cadence | Check | Decision |
|---|---|---|
| Daily near event | Verified person IDs, admissions, event-day and per-day capacity | Reconcile duplicates; pace or pause demand if day capacity tightens |
| Weekly | Spend vs. approved budget; starts, registrations, visitor CAC, task owners | Reassign only after an initiative’s predeclared gate is crossed |
| At experiment end | Treatment/control difference in registrations and verified attendance | Scale, adjust, or stop; document denominator and caveats |
| After the festival | Source-ID deduplication and post-event attendance | Keep actuals and attribution definitions consistent for the next cycle |

In the slide deck, an early **leading signal** is deliberately paired with a downstream verified-attendance outcome. If clicks improve but verified attendance does not, that is not a reason to scale. If an experiment has no adequately comparable control group, describe the result as an association—not a causal lift.

## 10. The product: what it is and how to demonstrate it

Fieldnotes is a static local web app; it needs no account, package install, API key, cloud database, or AI subscription. Start it from the project root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Static JSON is fetched over HTTP, so opening `index.html` directly via `file://` does not work reliably.

### A reviewer-ready walkthrough

1. **Overview:** point out 2,050 distinct verified visitors, 2,840 registrations, the 72% show-up rate, ₹134 per visitor, target progress, and the chart’s weekly periods.
2. **Data notes:** explain that 3,250 qualifying check-in records deduplicate to 2,050 unique people, reach is not unique, and source records are fictional.
3. **Campaign ledger:** compare referral / partnership efficiency to paid / creator efficiency. Edit a campaign registration, attributed-visitor or spend value; show totals, CAC, and the analyst change.
4. **Planning controls:** show that goals are editable, saved locally, and distinct from the original source actuals.
5. **Growth bets:** walk through one pilot, the budget, owner, early signal and scale/stop threshold.
6. **Analyst workflow:** ask “What is the biggest bottleneck right now?” and then a follow-up such as “Why?”. Ask it to create a task, inspect the preview, and confirm before the board changes.
7. **Uncertainty:** ask what the workbook says about Bengaluru market size, capacity or causal lift. The proper answer is that the source cannot establish it.
8. **Persistence:** refresh the page to show saved tasks/edits. Use reset only when you are ready to erase this browser’s demo edits and restore baseline values.

### Why a deterministic analyst rather than an external LLM?

The brief explicitly values a chatbot that uses actual, changed application data, performs calculations, explains its evidence, acknowledges uncertainty, and asks for confirmation before modifying execution. The product implements that loop locally, with transparent deterministic intent matching and calculations from the current workspace state. This avoids invented answers, third-party data transfer, API keys, and fragile external setup in a take-home demo.

**Be candid:** this is not a general language model. Its question handling is intentionally narrow. It can analyze known event/campaign/target/task metrics, selected comparisons and simple budget scenarios, but it will not reliably understand every phrasing or freeform question. It is honest about this in the interface. A model could be added later with a tool/function boundary that requires all answers to query current data and still requires user confirmation before task creation.

### What persists and what does not

- Campaign edits, planning controls and tasks are saved in that browser’s `localStorage`.
- The anonymized source JSON is a static, unchanged baseline; campaign/activity-week totals come from it.
- Current campaign rows, targets, top-line roll-ups and analyst answers use the saved workspace edits.
- Weekly charts show source historical aggregates. Editing a planning number does not manufacture new daily source history.
- State does not sync across devices or browsers, and there is no multi-user concurrency/authentication.
- New campaigns can be added to the ledger for planning. They start with zero actuals until someone enters them.

## 11. What was considered—and not built

### Sponsorship instead of attendee growth

**Pros:** a rich brand/contact/opportunity funnel and clear deal-management product opportunity.  
**Why not chosen:** attendee data offers a cleaner outcome-linked growth narrative for this deliverable. The sponsorship data can be an excellent separate assignment, but merging the two would blur the chosen success metric. A cash forecast would also need careful stage, probability, timing and bank-receipt definitions.

### A paid AI chatbot

**Pros:** freer language, a broader range of follow-ups, and potentially better synthesis.  
**Why not shipped now:** it adds a service dependency, API key/privacy concerns, and risk of confident unsupported claims. A deterministic, bounded analyst can be tested locally and recalculates from user-edited data. The trade-off is less natural-language coverage.

### A server/database and public deployment

**Pros:** shared state, secure identity, concurrent collaboration, and reviewer access by URL.  
**Shipped:** the static app and slide deck are deployed at [risalabsapm-hazel.vercel.app](https://risalabsapm-hazel.vercel.app). The UI remains single-browser: edits use local storage and are not shared across visitors. The public deployment intentionally excludes source spreadsheets and review notes; share those separately when requested.

### More top-of-funnel paid reach

**Pros:** fast to buy and easy to count.  
**Why not prioritized:** paid social and creators had the weakest historical attributed visitor cost. Reach and impressions are not unique people, and their presence does not prove attendance lift. Keep a capped learning test, not an unrestricted budget.

### More elaborate analytics and scientific certainty

The source does not include randomized treatment assignments, confidence intervals, demographics, ticket revenue, geography, or capacity. More charts cannot create those missing facts. The right next step is a well-defined experiment and cleaner measurement, not a fabricated statistical conclusion.

## 12. Pitfalls to remember while presenting

1. **Never call a registration an attendee.** The baseline has 2,840 registrations and 2,050 verified visitors.
2. **Never add campaign-attributed visitors to get event attendance.** It is an attribution view, not a partition.
3. **Never call gross reported reach “unique audience”.** Impressions and reach are aggregated platform measures.
4. **Never claim the five pilots have already caused 1,950 visits.** This is a modeled allocation with a holdout requirement.
5. **Do not imply the source is real.** CampusFest 2025 and its activity are synthetic.
6. **Do not cite the statewide university portal as a Bengaluru student count.** Use it as a place to start validating local data.
7. **Do not treat the venue planning cap as confirmed.** It is a safety gate requiring actual venue confirmation.
8. **Do not imply the chatbot is a generative AI model.** It is a transparent local calculation assistant.
9. **The live site is static.** User edits persist only in that browser and are not shared across visitors.
10. **Use the submitted author details consistently.** The cover slide shows the full name and both contact emails.

## 13. Strengths and honest weaknesses

### What is strong

- The north-star metric is verified distinct attendance, not impressions.
- The source facts and planning assumptions are explicitly separated.
- The sample has meaningful edge cases—duplicate history, multiple check-ins, person types, and event windows—and the attendance definition handles them.
- Budgets, targets, expected attendance, funnel rates, and visitor costs have visible arithmetic.
- The campaign ledger, task board and analyst use a shared current state and survive a browser refresh.
- The chatbot gives evidence, refuses some unsupported questions, and asks before executing.
- Each initiative includes an owner, an early signal, and a scale/stop rule.
- The original chosen-track workbook remains available for review.

### What needs caution or could improve next

- Audience size, event capacity, scenario uplift, initiative contributions, experiment thresholds, and ICE scores are assumed rather than empirically calibrated.
- The five initiative estimates sum exactly to the stretch gap for a coherent model; this does not prove independence, attainability, or causal impact.
- The 80% show-up target is an 8pp lift over historical 72.2%; the proposed RSVP/attendance changes have not been tested.
- Visitors attributed per campaign overlap or leave visitors unattributed. The lowest observed campaign CAC is not necessarily the best marginal place to spend.
- `localStorage` is local-browser persistence, not a multi-user database. State is not shared or backed up.
- The analyst understands a bounded set of intents, not arbitrary language. Unknown phrasing may receive the uncertainty answer.
- There is no live venue check, ticketing connection, campaign platform, external demographic enrichment or LLM. The static app is publicly hosted, but user edits are not shared across browsers.
- The event is historical and fictional. The next-cycle scenario is a strategic proposal, not a live operational forecast.

## 14. Questions a reviewer might ask

**Why is the target 4,000, not 10,000?**  
4,000 is a large, 95%-above-baseline goal tied to a visible two-day, 5,000-slot planning cap and an explicit budget/unit-cost scenario. A 10,000 goal has no venue, funnel, budget or demand evidence here.

**Why optimize attendance if show-up falls after registration?**  
I do not optimize registrations alone. Registration repair matters because starts are an observable opportunity; each strategy must still be validated against verified check-ins. Better acquisition and show-up both enter the same attendance equation.

**Why scale referrals if they may not be incremental?**  
I would not scale on attribution alone. The holdout measures whether referred guests attend at a higher rate than comparable non-invited people, while unique codes and person IDs prevent duplicate credit.

**Why not use Paid Social—it has the most registrations?**  
It has 680 registrations but 340 attributed visitors on ₹93,000 spend: roughly ₹274 per attributed visitor. That is useful volume but expensive historical cost. A narrow, capped test is justified; broad, uncapped expansion is not.

**Can you really get 4,000?**  
The model says what must be true; it cannot guarantee it. It requires 5,000 registrations, 80% show-up, adequate confirmed day-level capacity, and roughly ₹130 per attendee at a ₹520,000 ceiling. The proposed gates are designed to reject the plan early if those assumptions fail.

**What does the AI add over a dashboard?**  
It translates live metrics into a diagnosis, shows supporting values, handles follow-ups, exposes limits, and can prepare a task for confirmation. It is intentionally not presented as a general chatbot or as a causal-inference engine.

**What would you do with another week?**  
Validate the local campus list and day-level venue caps; define attendee/referral holdouts before launch; agree campaign CAC allocations; and test more chatbot phrasings and changed constraints against the actual data.

## 15. HTML slide deck and PDF export

[`slides/strategy.html`](../slides/strategy.html) is the editable source of the three-slide presentation. Open it in a browser and use **Print → Save as PDF** with background graphics enabled to export a PDF. Its print styles target exactly three 16:9 pages. After content or style edits, inspect the browser presentation and PDF at presentation size to catch overflow or clipped content.
