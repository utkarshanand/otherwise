# Why we built it this way
| Decision | Why | Alternative / trade-off |
|---|---|---|
| Greenfield knowledge design | Avoid reconstructing scattered rationale after the fact | Enterprise retrofitting deferred |
| Two apps, one knowledge store | Capture and investigation reinforce each other | Separate stores require sync |
| Simple human input | Avoid replacing PRDs with more fields | Manual lab is temporary |
| Evidence, judgment, constraint, decision separate | Different claims have different authority | More references to resolve |
| Exact revision references | Reuse context and preserve historical reasoning | Inline copies are simpler but can diverge |
| Browser localStorage for lab | No infrastructure cost | Same-origin, single browser; no multi-user durability |
| MiniLM semantic retrieval + keyword baseline | Test paraphrases and compare against exact words | Live model performance unverified |
| Bounded dynamic investigation | Adapt without unbounded complexity | Fixed plan too rigid; autonomous agents deferred |
| Human approves decisions | AI supports judgment, does not own it | No automatic approval |
| Living docs alongside code | Carry context forward between sessions | No separate manual version log required |

These decisions reflect discussion and implementation to date, not independent customer validation. Current unknowns and next work: [context](CONTEXT.json).

RAG orchestration uses an injected model adapter so model choice can change independently of retrieval. Five searches maximum for the first experiment; citation validation checks IDs, not entailment. No provider chosen or paid service activated. Preserve public URLs and replace demos only after working end-to-end validation.

| Browser-local Qwen + WebLLM | No paid API; enough model capability to test knowledge workflow | WebGPU and model download required; quality/speed unverified |
| Prioritize knowledge architecture over optimization | Experiment tests end-user value, not model benchmarks | Minimum groundedness and usability still required |
| Temporary unresolved report handoff | Close loop without backend | Single browser; report not persisted as a first-class record yet |

| Restore guided decision decomposition | Intent should help people navigate choices, not only record them | Five curated scenario questions and illustrative relationships; arbitrary requests remain manual until real AI is validated |

## Portfolio discoverability
Keep the research library as the primary entry point, while offering a direct jump to supporting prototypes and links to source, architecture and decision rationale. Acceptance: visitors can find these from the landing hero without changing the research scope or implying live AI. Deployment and browser verification remain pending.

## Stability baseline
Keep the knowledge fixture extensible while maintaining regression coverage: assert its actual length instead of hard-coding a past record count and locate the known decision by stable ID. Run existing suites and a synthetic browser round trip as part of the repository quality workflow. No change to the prepared scenario or knowledge architecture.
