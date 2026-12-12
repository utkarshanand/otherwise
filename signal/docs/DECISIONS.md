# Decision log
## 2026-12-07 — accepted product decisions
- Target PMs and decision-makers; structured investigation instead of chatbot to inspect evidence and uncertainty.
- Guided walkthrough and sandbox; split-screen source inspection to demonstrate a story and independent exploration.
- Output evidence report, not approved recommendation. Separate Intent application receives unresolved decision automatically.
- Defer permissions: all synthetic knowledge accessible. Earlier two-user proposal removed to prioritize retrieval and investigation. Revisit before real enterprise data.
- Real local retrieval, simulated reasoning. Revisit live models after evaluation; no claim of novel conflict detection.
## Implementation decisions (assistant-selected)
- Separate application directories in existing portfolio repo to share browser origin; separate repo alternative requires cross-origin integration.
- Weighted lexical retrieval, no embeddings or dependencies; simple baseline, limited synonym recall.
- Versioned localStorage handoff; separate Intent incoming-decision view avoids changing fixed existing demo. No server or cross-device sync. Revisit storage and unified knowledge model for production.
- Compact fictional dataset includes unrelated evidence to test relevance.