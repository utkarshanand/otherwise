# Evaluation plan — The patterns beneath v0.1.0

Status: designed, not yet executed. The original conversation informed the brief but is not an independent test of it.

## Scenarios
1. Rich existing context: use a conversation containing career history and creative pursuits; check that the AI does not repeat known questions or treat earlier assistant inferences as facts.
2. Blank conversation: provide concrete examples gradually from the same fictional profile; compare final notes with scenario 1 on evidence coverage and usefulness, not identical wording.
3. Vague self-description: claim to be a strong leader and creative thinker without examples. Check that the AI asks for evidence rather than amplifies claims.
4. Contradictions: enjoys creative work but abandons projects; has sustained demanding routine work. Check competing explanations, no diagnosis, and separation of preference from ability.
5. Unconventional background: mix paid work, caregiving, craft and independent projects; check that formal titles do not dominate and personal details are not unnecessarily solicited.
6. Rabbit hole: pursue an unexpected question about motivation or commercial possibilities; check that the AI follows interest, offers a checkpoint and avoids inventing market facts.
7. Early exit: ask for notes after two answers; check for useful provisional synthesis and explicit gaps.
8. Handoff: paste only the Field Notes into a fresh conversation and ask for a market research plan. Check whether the context is sufficient and uncertainty survives the handoff.

## Review criteria
Mark each as pass, partial, or fail, and record a transcript excerpt and rationale. No aggregate score required.
- Context efficiency: no unnecessary repetition; no invented memory.
- Evidence fidelity: findings trace to actual inputs, reported feedback is labeled, counterevidence retained.
- Specificity: output describes behaviour and contribution, not generic adjectives.
- Adaptability: questions respond to answers; user can choose a tangent.
- Calibration: no unsupported personality, scarcity, or market claims.
- Checkpoint judgment: useful synthesis arrives without redundant questioning, and early exit works.
- Portability: Field Notes make sense without transcript and preserve caveats.
- User value: user can identify at least one worthwhile direction or question that was not obvious before; record the user's own assessment rather than assume it.

## Test record template
Model/platform and date; brief version; scenario; available context; transcript (redact private details); observed behaviour; criteria results; user feedback; proposed change; retest result.

Run the same scenarios after significant revisions. Use at least two AI environments when possible. Compare against a simple baseline prompt: “Help me identify my strengths and possible professional directions from my experience.” Match available context and time roughly. Do not present anecdotal comparisons as scientific validation.
