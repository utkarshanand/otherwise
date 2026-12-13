# Research notebook — Intent + Signal

Started 2026-12-12 · Ongoing · Design research, not validated findings

## Research question
How might organizations create and preserve knowledge so both people and AI can recover context, distinguish claims from constraints, and understand why decisions were made?

## Working principles
1. **A stable core. An extensible vocabulary.** Standardize record identity, content, provenance, revision history and relationships, not a fixed taxonomy. Types have explicit definitions and interpretation rules. Adding a type is easy; making consumers interpret it correctly is not.
2. **Relationships have their own anatomy.** A relationship is a first-class, revisable record with identity, source, target, defined extensible type, reasoning, provenance and validity. Candidate verbs: supports, contradicts, constrains, depends_on, supersedes. Direction and revision semantics need investigation. Relationships can change without changing the underlying claims.
3. **Authority is contextual, not hierarchical.** Preserve who made a claim, their relationship to the subject and who validated it. Avoid universal authority scores. A security requirement, customer preference and engineering assessment carry different authority in different domains. Conflicts remain visible rather than automatically resolved.

4. **Minimum necessary structure. Maximum retained context.** Preserve original information, require structure only where ambiguity has meaningful consequences, and introduce complexity only when its value is demonstrated. Relationship rationale may be optional; test whether lighter structures are sufficient. The research leads the work; prototypes support investigation rather than define success.

## Research leads
- Anthropic, Contextual Retrieval: https://www.anthropic.com/news/contextual-retrieval — investigate how retrieval-time context enrichment compares with capture-time structure.
- OpenAI, Inside our in-house data agent: https://openai.com/index/inside-our-in-house-data-agent/ — investigate the role of institutional knowledge and human annotations.
- Related fields: knowledge engineering, temporal knowledge graphs, provenance, information retrieval. These are reading leads, not evidence that our model improves AI performance.

## Proposed experiment (not run)
Compare a document-chunk retrieval baseline with a typed, relationship-aware knowledge representation of the same synthetic product scenario. Hold the source information, model and context budget constant where feasible; include a text-enriched baseline to distinguish structure from added information. Define questions involving source attribution, conflicting evidence, constraints and outdated decisions. Measure relevant evidence coverage, unsupported claims, correct attribution, constraint handling, and retrieval cost. Record failures, sample size and limitations. No results yet.

## Open questions
- Time: separate recorded time, effective validity and revision history?
- Provenance: how to retain original evidence and distinguish reported claims from verified facts?
- Types and relationships: how to define, version and govern extensions without creating an uncontrolled vocabulary?
- Authority: how to represent scope, delegation, competing validators and uncertain claims?
- Storage and format: separate authoritative records, source artifacts, retrieval indexes and AI-facing representations. Evaluate JSON and relational storage before assuming a dedicated graph database is necessary.
- Security: permissions and confidentiality at record, relationship and source level.

## Prototype boundary
The public demo uses a fixed four-type schema, versioned references, curated findings and human-confirmed decisions. Browser-local storage and keyword retrieval are implemented. Extensible registries, first-class relationship records and contextual authority are proposed research directions, not implemented features. No live AI inference in the public demo. No comparative experiment has been completed.
