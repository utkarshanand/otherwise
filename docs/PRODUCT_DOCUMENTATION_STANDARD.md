# otherwise. — living product documentation
Maintain README/setup, problem and vision, product scope, decision rationale and alternatives, architecture, research and evaluation, roadmap and changelog alongside implementation. Small prototypes can combine these sections. Distinguish functional (tested), implemented but unverified, simulated, hypothesized and deferred. Record evidence and unanswered questions; never backfill imagined decision history. Update docs in the same change as significant product/technical decisions.
Release checklist: test main workflows and failure paths; verify integrations, public links and privacy; record actual results and remaining limitations. Before using real data, assess security, access control, retention and consent. Three-year test: can a new collaborator recover why, how, what was learned and next steps?
2026-12-07 baseline: Signal, Intent, Elsewhere, The value of holding on, DreamsCatcher browser demo. Retrospective notes are based on current repository code, not a complete historical record.

## Research through building
Every exploration should curate public research alongside its prototype where meaningful: questions, reading notes with sources, working principles, experiment plans and actual results, limitations, and open questions. Keep hypotheses and implemented features distinct; publish learnings rather than raw conversations. Link the research from the product itself. Keep a versioned source notebook alongside the public page and update it as decisions or results emerge. Do not invent evidence or results.

## Engineering verification
Use [Quality and release checks](QUALITY.md) before each release. Preserve existing tests as fixtures evolve; run local and CI checks, record real results, and keep synthetic data separate from any future production security boundary.
