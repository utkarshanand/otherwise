# Research notebook — Intent + Signal

Started 2026-12-12 · Ongoing · Design research, not validated findings

## Overarching thesis (2026-12-14)
Organizational knowledge is the accumulating asset; individual applications are possible interfaces for creating and using it. Investigate three connected questions: **Creation** — how useful knowledge can emerge naturally from everyday work; **Representation** — how to organize, connect and maintain it without losing evidence or context; **Consumption** — how different people and AI systems can use it meaningfully in their own workflows. Product managers, engineers, designers and salespeople could each both contribute and consume knowledge. For example, a product decision could inform implementation and design, while engineering discoveries, usability evidence and sales conversations could inform later decisions. These are hypotheses, not demonstrated organizational benefits. Permission, provenance and validation remain necessary. Tool-assisted investigations and MCP are candidate mechanisms, not architectural commitments. Intent and Signal demonstrate one possible product management workflow; no centralized database or graph architecture is selected.

## Illustrative cross-role journey (2026-12-15)
The project overview now includes an interactive fictional case study following customer success, product, engineering and a future investigation. It shows how reported customer needs, a security requirement, a proposed experiment, an unresolved technical finding and a subsequent question could accumulate and be reused across roles. The displayed records are prepared illustrations, not live AI extraction, a prescribed schema, actual organizational observations or evidence of improved performance. The interaction demonstrates the intended experience only; capture mechanisms and measurable benefits remain open research questions.

## Research question
What levels of knowledge structure enable reliable, inspectable and useful experiences for humans and AI together?

AI may already interpret unstructured information when supplied with sufficient context. We are not trying to compensate for an assumed inability to understand prose. Understanding something once is different from operationalizing that understanding: exposing it in a user interface, inspecting and correcting it, preserving it and reusing it as knowledge changes. Text-first systems can also infer and persist useful structures; compare them fairly. The benefit of explicit capture-time structure, and the minimum useful amount, remain open empirical questions.

## Shared fictional case study
An enterprise document management platform primarily serves authenticated internal users. Customers request secure external sharing so lawyers can review sensitive documents and provide feedback with minimal friction. The team must consider authentication, permissions, access lifecycle and auditing. The research initially focuses on authentication: email-based verification is a proposed experiment, not an approved solution. This case is synthetic and is not a claim about any real product or customer.

## Working principles
1. **A stable core. An extensible vocabulary.** Standardize record identity, content, provenance, revision history and relationships, not a fixed taxonomy. Types have explicit definitions and interpretation rules. Adding a type is easy; making consumers interpret it correctly is not.
2. **Relationships have their own anatomy.** A relationship is a first-class, revisable record with identity, source, target, defined extensible type, reasoning, provenance and validity. Candidate verbs: supports, contradicts, constrains, depends_on, supersedes. Direction and revision semantics need investigation. Relationships can change without changing the underlying claims.
3. **Authority is contextual, not hierarchical.** Preserve who made a claim, their relationship to the subject and who validated it. Avoid universal authority scores. A security requirement, customer preference and engineering assessment carry different authority in different domains. Conflicts remain visible rather than automatically resolved.

4. **Minimum necessary structure. Maximum retained context.** Preserve original information, require structure only where ambiguity has meaningful consequences, and introduce complexity only when its value is demonstrated. Relationship rationale may be optional; test whether lighter structures are sufficient. The research leads the work; prototypes support investigation rather than define success.

## Knowledge as a by-product of work (2026-12-13)
The vision is not a prescribed typed-record input system. Knowledge could emerge from investigations, conversations, decisions and other everyday workflows; AI or agents might suggest structure, extract context and identify connections as information is created. Humans could review or correct consequential inferences. Workflow-native, AI-assisted and hybrid capture are possibilities, not selected architectures. Separate how knowledge is produced from how it is represented, stored and consumed. Potential benefits include decision maps (reusable links), contextual retrieval (retained reasoning), traceability (source references), change awareness (dependencies) and institutional memory (preserved revisions and corrections). These mechanisms and benefits remain hypotheses. The four-type prototype is an illustration, not a commitment to that taxonomy.

## Research leads
- Anthropic, Contextual Retrieval: https://www.anthropic.com/news/contextual-retrieval — investigate how retrieval-time context enrichment compares with capture-time structure.
- OpenAI, Inside our in-house data agent: https://openai.com/index/inside-our-in-house-data-agent/ — investigate the role of institutional knowledge and human annotations.
- Related fields: knowledge engineering, temporal knowledge graphs, provenance, information retrieval. These are reading leads, not evidence that our model improves AI performance.

## Proposed experiment (not run)
Explore original documents with surrounding context, context-enriched text with reusable inferred findings, and candidate lightweight representations of knowledge produced through everyday workflows, backed by the same synthetic evidence. Isolate representation effects from workflow capture effects in separate experiments; compare manual, AI-assisted and hybrid capture where appropriate. No fixed type system or agent architecture has been selected. Hold available information, tasks, model and context budget constant where feasible. Do not artificially restrict the text-first baseline; distinguish capture-time modeling from inference-time extraction and persistence. Run equivalent tasks: answer a product question, visualize decision dependencies, inspect and correct a relationship, introduce changed knowledge, and identify affected decisions. Evaluate interpretation accuracy, relevant evidence coverage, grounding, source attribution, visual consistency and completeness, correction persistence, change-impact accuracy, latency and inference cost, plus capture/validation/maintenance effort. Use reviewed reference answers and relationships; report failures, sample size, limitations and cases where less structure is enough. No results yet.

## Open questions
- Time: separate recorded time, effective validity and revision history?
- Provenance: how to retain original evidence and distinguish reported claims from verified facts?
- Types and relationships: how to define, version and govern extensions without creating an uncontrolled vocabulary?
- Authority: how to represent scope, delegation, competing validators and uncertain claims?
- Storage and format: separate authoritative records, source artifacts, retrieval indexes and AI-facing representations. Evaluate JSON and relational storage before assuming a dedicated graph database is necessary.
- Security: permissions and confidentiality at record, relationship and source level.

## Prototype boundary
The public demo uses a fixed four-type schema, versioned references, curated findings and human-confirmed decisions. Browser-local storage and keyword retrieval are implemented. Extensible registries, first-class relationship records and contextual authority are proposed research directions, not implemented features. No live AI inference in the public demo. No comparative experiment has been completed.
