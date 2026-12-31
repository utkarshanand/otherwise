# Otherwise — UX research and measurement plan
Version 1 / 31 December 2026

## Principle
Every event should connect to a product decision. A session is not necessarily valuable because it's long; an interaction is not necessarily successful because it was clicked. Capture outcomes, failed attempts and the opportunities visitors actually saw. Events are directional evidence, not proof of intent. Small samples require qualitative follow-up, not premature redesign.

## Discovery audit (code review, not yet a live usability test)
| Surface | User's job | Activation | Friction hypothesis / decision |
|---|---|---|---|
| Otherwise home / explorations | Discover work relevant to their curiosity | Open a specific project or case study | Compare section impression-to-visit rate (desk, around the house, Lately, case studies). If people see a project but don't open it, test its framing; if never seen, test hierarchy. |
| Last Seen reply | Understand invitation, create a side and share back | A confirmed reply followed by map or share interaction | Separate invitation viewing, editor start, photo preparation, memory/city/date completion, city resolution, manual pin, preview validation, preview revision, publish response and sharing. Distinguish discovery from conversion; check invite validity and explicit failure reasons. |
| Last Seen creator | Know how to get access and start a postcard | Confirmed create then share link | Access modal open → request/approval → editor → publish → share. Invalid codes are not proof of poor UX; distinguish typo/errors from deliberate gating. Existing link activity is source of truth for link-level attribution. |
| Last Seen map | Discover memories beyond the original exchange | Open another postcard | Compare map and timeline, map entry, postcard opening and flip. Current telemetry cannot tell whether someone saw a map without exploring; add explicit visibility and navigation. |
| Felt | Get sound out of a tool without DAW expertise | Create first note or drum pattern then successfully play | Empty playback, audio failure, note creation, layer creation, drum edits, save failure, exports attempted/completed/failed. Time to first sound and output are distinct. |
| Intent capture prototype | Preserve a decision and review it | Save a reviewed capture | V1 records known action attempts; next pass add validation and success events at the actual commit boundary; no source or decision text. |
| Signal retrieval prototype | Locate a relevant finding and inspect evidence | Open a finding/source or transfer it to Intent | V1 records search attempt only; next pass record result count bucket, empty result, evidence opened, and handoff accepted, never raw queries. |
| Elsewhere | Explore investigations and discover underlying principles | Open an investigation or next page | V1 tracks discovery/navigation; next pass instrument meaningful completion of reading with viewport milestones, not raw scroll spam. |
| DreamsCatcher | Turn an audio idea into a visual sketch | Successful preview or export | V1 records named control attempts (import, play, export); next pass add successful import/render, format and failure reason, never audio or lyrics. |
| Afterimage / Gallery | Engage with a deliberately atmospheric artwork | Enter artwork and engage intentionally | V1 captures route transitions. Next pass: time active, sound enabled/muted, intentional entry, avoid treating longer dwell as failure. |
| Case studies, notes, about | Understand work and perspective, then navigate onward | Read or open relevant work/contact | V1 records route and safe destination categories; no personal URLs, text, or note content. |
| Backstage | Make decisions and maintain the site | Admin task success | Keep out of visitor analytics; don't record admin screens, passwords or telemetry review. Add optional deep links to PostHog after first-event validation. |

## V1 implementation
- One PostHog project, product/event/surface dimensions, one SDK client per page, session-scoped identity, no identified profiles, no raw text/DOM autocapture, no recordings/heatmaps, no actual query strings/fragments/referrers, no photo/audio/music/text/email/coordinates or access tokens.
- Only predetermined event names and enumerated property values. Version v1, viewport bucket and success/failure classifications. No user content, no file names.
- DNT, Global Privacy Control and local opt-out honored. 100-event cap per page, first drum edit sampled once per page; keep free account without card.
- Coarse app/surface categories rather than exact urls; no cross-domain person stitching. Funnels within sessions; multi-session/card attribution remains in existing Last Seen aggregate telemetry.
- Provider configuration returned from Last Seen's /ux-config.json using POSTHOG_PROJECT_TOKEN / POSTHOG_HOST runtime bindings, with a restricted cross-origin response. Public pages load the shared tracker from the Last Seen domain. Missing config or SDK failure does not interrupt the app.
- Existing telemetry untouched. Page views and explicit events delivered through the SDK; no historical backfill. Client-side confirmation means a user received the successful server outcome; reconciliation with database totals is still needed.
- Add a clear user-facing analytics disclosure and opt-out control before production activation; review consent requirements separately if applicable.

## Review views after real data arrives
1. House discovery: homepage section seen → project destination selected, grouped by device and section. Compare only visitors exposed to a section.
2. Last Seen reply: invitation viewed → editor started (reply) → photo ready → preview opened → publish confirmed → map entered / share. Inspect failure rates by step and device; don't require optional spin/date.
3. Creator: access opened → access approved/requested → editor started (create) → publish confirmed → share completed. The request may be approved out of band, so don't pretend it is one session.
4. Felt activation: studio pageview → first note placed OR drums edited → playback started. Export open → attempted → completed; error rate by format. Don't count a button press as a completed export.
5. Small prototypes: separate product-specific actions; distinguish attempted and successful outcomes only when instrumented.

## Iteration cadence
Review weekly, classify issues by evidence strength and impact; prioritize one friction point at a time. Validate micro-fixes with before/after event definitions and comparable device/entry cohorts. Sample sizes and uncertainty required. Current PostHog project is empty at setup, so findings are hypotheses, not behavioural conclusions.

## Verification and remaining stages
Code and unit tests first. A real browser visit must produce the first PostHog event before public rollout; then inspect the event payload, verify no private properties, and make sure a consent/opt-out path is visible. Configure the no-card free plan, then deploy Last Seen, then merge Otherwise's changes. Add saved dashboards after events are verified.
