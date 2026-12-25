# Felt — living product document

## Problem and vision

The initial target is a musician who can describe an emotion or harmonic direction, yet loses momentum translating musical theory into notes. Utkarsh previously obtained chord progression guidance externally and stamped the suggested chords into a traditional piano roll, then changed voicings, sounds and melodies himself. This is firsthand workflow context, not a market-wide usability finding.

Felt should make musical intention easy to turn into sound without removing creative agency. The goal is a product people could eventually choose to pay for, not just a demo. Payment willingness and a broader audience are hypotheses, not measured evidence.

## Decisions and alternatives

| Decision | Rationale | Alternative deferred |
|---|---|---|
| Chromatic events, not scale-only cells | Scale guidance is optional; the musician owns every pitch | An enforced scale |
| Independent note events after stamping | Chords start an exploration and can be revoiced, edited or split | Locked chord blocks and automatically generated arrangements |
| Continuous timeline with absolute musical ticks | Bars are landmarks, not containers; notes can sustain and move over boundaries | Bar-local arrays or a second overlapping-note layer |
| Zoom controls affect view geometry only | Pinching should never modify musical timing or saved data | Rebuilding or paging patterns while zooming |
| Local-first static app and isolated engine/model | Keep the prototype easy to run, test and maintain without subscriptions or network dependencies | Premature backend, account, billing or AI integration |
| Preserve hidden intervals on bar-count change and migration keys | Reducing loop length and upgrading code should not erase compositions | Destructive clipping or overwriting legacy data |
| Split and clipboard cut are distinct actions | Split changes note segmentation, Cut moves a selected event to a local clipboard | Ambiguous multifunction scissors |
| One piano roll with switchable color-coded instrument layers | Preserve the chord sound while composing new parts; all layers share time, only the active layer is editable | Separate playlist, channel rack and mixer windows |
| Horizontal pinch zoom; fixed pitch height | Time scale and pitch density are independent; keep editing predictable | Simultaneous zoom in both dimensions |

## Data and architecture

`model.js` has no browser or audio dependencies; its public operations are tested in Node. `studio.js` owns transactions and state, including bounded note-history snapshots, view scale, transient drag state, transport and local persistence. `synth.js` owns the Web Audio graph. `studio.css` owns layout. The scheduler consumes the same absolute note events as the editor. A note crossing a bar line is triggered once, with duration capped only at the active loop end.

No server or analytics is connected. Project and synth settings remain in the current browser origin. Saving may fail if storage is denied or full; the workspace reports this and does not claim successful saving. Malformed unreadable stored data is left untouched rather than overwritten. There is no cloud backup; clearing browser data can lose work. The previous project keys remain available as migration sources.

## Mandatory development standard

Every material release must document the user problem, rationale, alternatives and trade-offs; maintain modular architecture and backward compatibility; run regression tests and real interaction checks; and update the public versioned release journal with evidence and known limitations. Creative validation means making actual music with the feature, not merely confirming that audio is emitted. Distinguish implemented, deployed, technically verified and creatively validated states. Any unmet gate must be explicitly disclosed; never describe an unverified release as validated.

## Release evaluation

For every material release:

- [ ] Run the dependency-free model tests and syntax checks.
- [ ] Verify the public page after deployment.
- [ ] Exercise draw, stamp, drag, trim, split, cut/paste, undo/redo and bar operations.
- [ ] Verify timeline zoom anchoring, scrolling and playback across a bar boundary.
- [ ] Verify reload, old-project migration and failure states. Avoid destructive tests against an existing user session.
- [ ] Try trackpad and touchscreen gestures on physical devices, and test audio by listening.
- [ ] Check keyboard operation, contrast, small-screen layout, responsiveness and audio performance.
- [ ] Update the public release journal with actual results and open gaps.

### 0.5.0 evidence

Automated: 11 model tests passed and all JavaScript files passed syntax checks. Tests cover 0.2 and 0.3/0.4 migration with hidden bars, chord formula/range, movement and both trims across boundaries, collisions, splitting, clear/repeat interval preservation, playback crossing, zoom anchoring and malformed event normalization. These are logic tests; they do not prove real-device gesture feel, audio quality, storage quotas or browser rendering.

Live desktop browser verification: four-bar default and eight-bar Fit, zoom-in, chord preview and placement across a bar boundary, individual pitch/time movement, right-edge extension and left-edge trim, split at a bar line, cut/paste at a new pitch/time, undo/redo, playback cursor and waveform activity, persistence across refresh, and bar clearing. Temporary test notes removed. Physical-device pinch, touch interaction, subjective audio quality and complete music-making workflow remain unverified.

## Path to a paid product

Keep learning through the first complete instrumental workflow. A usable paid release needs at least a clear reason to choose Felt over alternatives, reliable project ownership/recovery and audio output, predictable editing, robust desktop/mobile support where promised, accessible controls, performance testing, privacy/security review, user onboarding, and a clear licensing/payment/support plan. Export/import and durable recovery should precede accepting money for saved compositions. Monetization is a product decision to validate with people, not a reason to bolt on premature billing. No pricing model has been selected.

Open questions: Which moments in composition create the most friction? Does a continuous piano roll improve creative flow? Are stamp, voicing and synthesis enough for someone to want to return? Where is harmonic assistance helpful without generating the music for the musician?

## 0.6.0 — Instruments with character

Separate instrument identity from preset selection. Ghost Keys uses a velocity-sensitive FM carrier, decaying tine partial and pitch drift, sharing the existing delay and output graph. Existing schema-5 projects default to Soft Circuit when instrument identity is absent. Instrument selection is saved alongside notes; switching stops transport and loads the selected instrument's default preset. One instrument per project remains a constraint. True reverb, stereo delay and saturation are deferred. Implementation committed; syntax, regression, live deployment and listening validation are pending.


## 0.7.0 — Layers, not windows

**Observed friction:** The first chord loop sounds promising but empty. Changing its instrument to try a melodic line destroys the existing sound. The musician needs independent parts, not additional DAW panels.

**Decision:** A persistent strip of up to eight layer cards above one piano roll. The active card chooses both note and sound editing context, with inactive notes visible as non-interactive ghosts. Add menu offers three role-based sound starting points or a blank layer, without generating musical content. Per-layer mute/solo/volume, rename and confirmed removal keep essential mixing in context. The sound panel remains collapsible. The eight-layer maximum is a provisional resource limit, not a measured performance guarantee.

**Architecture and preservation:** `project.js` validates/migrates schema 7; the old single-instrument project becomes a first layer. Legacy storage is untouched. Note histories are independent per layer for the session. One AudioContext and common output compressor keep scheduling in sync; each layer owns its synth graph, effects and gain. Loop end uses occupied bars across all layers, regardless of mute or solo. The current layer can change during transport. New layers start at 75% volume, migrated ones at 100%. Track removal is confirmed, not reversible. Role presets use the existing synths, not new sample instruments.

**Validation:** 17 automated model/project tests passed, including migration, independent data, mixer/solo rules, round-trip persistence, loop bounds and layer cap. Syntax checks passed. Browser smoke test could not run because the Chromium binary was missing; deployed interaction, actual listening, multi-layer latency/clipping and mobile layout remain unverified. A paid release still requires durable import/export/recovery, broader instrument coverage and device testing.


## Public entry — the story behind the instrument

The project now opens on an editorial page at `/felt/`. It introduces firsthand composition friction and the practice of building Felt by making instrumentals, then offers a direct studio link. The new `/felt/studio.html` path serves the same workspace, audio implementation and storage key on the same origin. The artwork reuses Felt’s existing Otherwise cover. No new version of the instrument, audio behavior, storage schema or data migration is introduced. Existing bookmarks to `/felt/` now open the introduction; the release journal links directly to the studio.


## 0.8.0 — A bridge from an idea to sound

**Observed friction:** Our actual workflow starts with a feeling and an instrument search, then a conversation about chord progressions, note lengths and melodic details. Manually transcribing each suggestion into a piano roll consumes the creative energy we want to preserve. A fixed mood-to-progression library would narrow the possibilities rather than remove the transcription work.

**Decision:** Accept a portable musical sketch from any GPT conversation. Keep the creative dialogue external; no AI account, API key, generation service or mood presets in Felt. A sketch is a set of editable events, not a finished instrumental. The user chooses the sound, pastes the sketch, previews its scope and imports into a distinct new layer; no existing notes are replaced. Existing editing remains available. One sketch is one layer. Use firsthand sessions to learn whether this is enough before redesigning visualization.

**Implementation:** Versioned JSON accepted as raw text or a fenced code block, strict field and range validation, bounded input/note count and simultaneous pitches, same-pitch collision checks, unique layer name and copied sound parameters. Preview indicates bar expansion and mute/solo constraints; no tempo/key/scale changes. Invalid input and cancellation do not change project data. Storage remains schema 7 with the same key. All parsing is local and treats pasted content as inert data. The sketch format is not a full project backup.

**Validation:** 23 dependency-free tests passed (6 new sketch tests), including a four-bar progression, invalid input, boundaries, overlap, sound inheritance, hidden-note preservation, persistence round trip and full-layer rejection. JavaScript syntax checks passed. Real browser interaction, audio listening, mobile layout, and the first end-to-end creative session remain to be validated.


## 0.9.0 — Listening and editing at different levels

**Observed friction:** The first things the musician looks for are sound, emotional direction, chords and melodic details, not note labels or an empty chromatic grid. The GPT sketch bridge removes transcription, making the always-visible piano roll increasingly unnecessary for listening. However, adding and removing individual notes by ear remains central to the creative workflow.

**Decision:** Default to a compact arrangement of all layers with exact time, duration, relative pitch and velocity. Each lane uses an independent pitch range, so its vertical position is not comparable to another lane. Click a layer or a time within it to expose a focused, scrollable editor below the arrangement. Focus the pitches sounding in the selected bar; all pitches remain accessible, and notes are never generated or modified by viewing them. Existing selection, drawing, stamping, trimming, splitting, group editing, zoom, history and sound design are retained. Select is now explicitly labeled. A full piano-roll view remains one click away. The arrangement shares the transport's playhead and mute/solo state. Imported sketches appear directly as new lanes.

**Preservation:** Overview projection is derived from the existing note model; it has no independent editing or persistence state. Storage stays schema 7 and the same key. The focused view uses smaller rows with labels on individual event blocks revealed on selection/hover. Switching views does not change musical data. Hidden bars remain stored; crossing notes are clipped only for display.

**Validation:** All 27 dependency-free tests passed, including four arrangement tests covering timing, pitch order, bounds, clipping, click mapping and context focus. Syntax checks passed. Live desktop testing of 0.9.0 confirmed import to a new lane, focused editing, note drawing and deletion, undo with immediate projection updates, collapse, the full piano roll, transport playhead movement and a visible waveform. Temporary test data was removed. 0.9.1 corrects menu anchoring when the layer cards are hidden and scrolls the chosen lane into view on expansion. Mobile layout, actual audio listening, and whether the arrangement reduces cognitive load in real composition remain to be validated.

## 0.10.0 — Explore the chord without leaving the timeline

**Observed friction:** The focused piano roll gave us access to individual pitches but experimentation still meant editing committed notes and hunting through the grid. We want to listen, understand and reshape existing material without switching the whole workspace. This is a hypothesis about creative workflow, not validated general demand.

**Decision:** Opening a chord-bearing moment surfaces a small chord editor above the piano roll. It groups notes with identical onsets (not automatic harmonic recognition), exposes the actual pitches, and lets the musician select a tone, transpose by a semitone or octave, remove it, or audition an additional chromatic pitch before adding it. Compare the original with a temporary draft; Apply updates the same timeline in a single undoable transaction. Reset restores the draft. Changing chord/layer/view or externally editing the source abandons the temporary draft. Auditioning stops transport to make comparisons clear. All original note durations and velocities survive a pitch change; added notes inherit the shortest original duration and current default velocity. Timing and strummed/arpeggiated chord inference remain in the full editor; no new storage schema or auto-generated progressions.

**Validation:** 30 dependency-free tests passed, including onset grouping, context selection, immutable draft replacement and range/collision/stale-data rejection. Syntax checks passed. Local browser smoke test was blocked by the missing Chromium executable, but GitHub Pages deployed successfully and live desktop browser testing confirmed sketch import, chord focus, original/candidate audition controls and visible waveform, octave change and added tone as an isolated draft (8 timeline notes unchanged), Apply (9 notes), Undo (8 notes), chord selection, removal/reset, collapse and full piano roll. Temporary test layer removed. Subjective listening, mobile layout and creative-session results remain unverified.

## 0.11.0 — Start with the musical idea

**Observed friction:** The first chord editor reduced mechanical clicks but still exposed an unfamiliar toolbar and required the musician to find a focused editor. The user explicitly described the experience as unintuitive and asked for plain-language creative controls without sacrificing advanced detail.

**Decision:** Replace the lane-wide editor button with a background note-editor target and separate, keyboard-accessible chord regions. Click a shared-onset chord to open a compact shape panel directly in the arrangement. Open it up moves an outer tone outward an octave; Bring it closer moves an outer tone inward only when it reduces the total span; Add depth auditions an octave below the lowest tone. Variations are deterministic, collision-checked and temporary until Keep changes. They are not claims about emotional qualities or harmonic correctness. Individual pitches and precision controls remain in a disclosure; Edit notes opens the full focused roll after keeping or discarding pending changes. Closing or selecting another chord abandons the uncommitted draft. Single notes, staggered onsets, and exact timing remain accessible via the lane and piano roll. No storage or synthesis schema changes.

**Validation:** 33 automated tests and syntax checks passed, including nonoverlapping chord hit regions, deterministic shape operations, preserved timing and collision/range rejection. GitHub Pages deployed successfully. Live desktop testing confirmed clicking a chord region without opening the piano roll, visible chord selection, spread/close/depth previews, Keep changes (8 to 9 notes), Undo (back to 8 notes), precise controls disclosure, Edit notes opening the focused roll, switching directly to a second chord, closing the card and removing the temporary test layer. Subjective listening and mobile device testing remain open.

## 0.11.1 — Select overlapping notes and hear what you are shaping

**Reported friction:** The user could only select some of the chords in their first layer and reported that Listen did not seem to work. Their locally saved composition is not available to the test environment, so the exact triggering notes and audio state are unconfirmed.

**Decision:** Recognize shared onsets and overlapping notes at later attacks; combine near, accumulating attacks into one region when previous pitches continue to sound. Click regions extend to the next editable group or the group's end, not each intervening note onset. Existing note starts, lengths and velocities are preserved; new pitches enter at the latest original onset for the shared duration. Nonoverlapping single notes are still edited in the piano roll; this is grouping by timing, not automatic harmonic recognition, and changes to sustained notes affect their full duration. Preview through a dedicated Web Audio synth using the selected instrument and parameters at a fixed 75% preview level, independent of the layer mixer. Global Sound off remains respected and reports why playback is silent. Stop the previous audition graph before a new preview or transport start to avoid overlapping comparisons; show feedback and the preview waveform.

**Validation:** 35 model tests and syntax checks passed, including staggered attacks, overlapping groups, nonoverlapping single notes, timing-preserving editing and collision rejection. Public deployment and live desktop checks passed: all three staggered four-note chords were selectable, a muted layer retained its mute setting while its isolated preview reported playing and a waveform was visible, global Sound off showed an explicit message, a lower pitch could be drafted without modifying the timeline, Keep changed 12 notes to 13, and Undo restored 12. Temporary test layer removed. Physical audio/listening on the user’s device and the user’s exact locally saved composition remain unverified.


## 0.12.0 — From a creative instrument to a video soundtrack

**Observed need:** The creator has published a YouTube video with a self-produced musical outro and wants warm synth-driven instrumental backing tracks with drums for future videos. This changes the immediate goal from exploration of composition interfaces to producing an editable, exportable soundtrack.

**Decision:** Add an optional, compact four-row rhythm sequencer with independent per-bar steps, three hit intensities, swing, mute/solo, level, clear/repeat and undo. The user writes the rhythm; no prefilled beat is added. Four isolated Sound-generated percussion one-shots are cropped, normalized and stored as static WAV samples. These are newly generated sounds rather than recordings sourced from third-party music. Add three warm preset configurations to existing synth engines without changing existing sounds. Export uses OfflineAudioContext with the same instruments, sample gains, loop duration and mixer; repeat the loop 1–16 times, cap exports at 180 seconds plus a two-second effect tail and encode 48 kHz stereo PCM16. Global monitoring mute is ignored during export; track mute and solo are respected. Storage remains schema 7 with an optional drums object; old projects default to empty drums.

**Validation:** 41 dependency-free model tests and JS syntax checks passed, including rhythm normalization, persistence, repeat/clear, swing, mixer, export duration/WAV header and preset compatibility. Percussion files were checked for decode, transient separation, duration, peak and frequency character. Local browser test was blocked by the missing Chromium executable, but GitHub Pages deployed successfully. Published desktop browser checks confirmed grid layout, a single percussion hit and its moving playhead, storage after reload, hit removal, Velvet preset parameter change, isolated synth note placement and successful WAV downloads for both an isolated drum hit and an isolated synth note. Temporary edits were removed. Subjective listening, combined dense mixes, mobile interaction and real creative sessions remain unverified. A full song arranger, importable kits, per-voice mixer and project file management are deferred.


## 0.13.0 — Stay inside the track

**Observed need:** The single-bar drum editor consumed a large portion of the workspace and isolated rhythm from the rest of the arrangement. The creator wants the compact step-sequencer experience, room to manipulate how instrument notes start and end, and named WAV/MP3 files for video production.

**Decision:** Keep four continuous drum lanes and use a dense horizontally scrollable sequencer with sticky voice labels and beat/bar separation. Show all bars as small hit maps; clicking a map or the dedicated arrangement lane selects and scrolls to that bar. Editing a step selects its containing bar for clear/repeat. The global playhead highlights the active step and bar without forcibly scrolling over an edit. Retain absolute tick data; there is no separate pattern-object migration. An all-bar editable grid may require horizontal scrolling at narrower sizes, but overview and arrangement preserve the broader context. This is an original Felt interface, not a recreation of any DAW.

**Sound shaping:** Replace the coupled envelope macro in the visible panel with separate attack, decay, sustain and release. Preserve its original internal parameter and derive the legacy amplitude curve when no manual envelope is present; preset/instrument selection restores the selected default. Time sliders are logarithmic for useful control near milliseconds; release is capped at two seconds to match the existing export tail. The graph depicts the amplitude curve with a representative 0.4-second held segment. New note voices use current settings; changing ADSR does not reschedule notes already ringing. Imported sounds copy their envelope independently. Offline rendering uses the same envelope implementation as playback.

**Export:** Persist a bounded optional track name in the existing local project, and use a sanitized filename for either WAV or 192 kbps stereo MP3. Render the same offline mix before encoding. MP3 uses the separate, unmodified LAME JavaScript encoder 1.2.1 (LGPL-3.0, source and license links in `vendor/README.md`), loaded only on request, with no external service. WAV is retained for lossless editing. The existing 180-second cap and effect tail remain.

**Validation:** 47 automated regression tests passed, including envelope migration, independent import, attack truncation, MP3 frame encoding and safe filenames; all editable JavaScript passes syntax checks. An independently probed MP3 encoded from test PCM reported MPEG audio, 48 kHz, stereo, 192 kbps. Local automated browser QA was blocked by the missing Chromium executable, but published desktop checks confirmed version 0.13.0, 512 editable pads across eight bars, four complete bars plus part of the fifth visible at the 1363px viewport, direct bar navigation, a hit reflected in the arrangement, moving transport highlights, envelope setting/reset, locally remembered track name, and successful named MP3 and WAV export status from a temporary isolated drum hit. Test hit and name were removed and the default envelope restored. Subjective listening, mobile/touch, synth-envelope exports with real music, and dense-mix export remain to be confirmed.


## 0.14.0 — The music belongs to you

**Observed need:** The creator wants the ideas made in Felt to carry into FL Studio and other production tools, rather than being locked into an exported audio file. FL Studio's time-unlimited trial restricts reopening saved FLP projects; importing standard MIDI/audio into a newly created session is a distinct workflow. This version does not generate or circumvent FLP licensing.

**Decision:** Provide three project outputs in addition to WAV/MP3: a portable ZIP, standalone multitrack Standard MIDI File Type 1, and a complete reloadable Felt project. The portable bundle contains an arrangement MIDI file (480 PPQ with 4/4, tempo, instrument track names and channels, pitch, note length, velocity, and General MIDI drums on channel 10 with swing baked into timing), per-track MIDI files, separate stereo 48 kHz PCM WAV stems for populated layers/each drum voice, original drum kit WAVs, a reference mix, a JSON manifest with mixer settings, a `.felt` backup and DAW import instructions. Both audio stems and MIDI represent the configured visible bar count once, including leading and trailing timeline silence; MIDI ends on the grid and audio extends two seconds for effect tails. Hidden events remain in the Felt backup. Stems bypass final master compression and render full track levels, including muted or zero-volume tracks, with per-file peak protection from the existing WAV encoder. The reference mix includes the project's levels/mute/solo and master processing. Reassembling stems does not promise a sample-identical final mix because nonlinear processing and level changes interact. MIDI does not carry Felt synthesis; the destination user can assign instruments or use the rendered original sounds. The manifest records the original mix choices and GM drum mapping. Separate drum voice MIDI files and original one-shots allow custom mapping.

**Architecture:** `portable.js` is DOM-free, with SMF1 writing, ZIP store/UTF-8/CRC-32, validated Felt project backups and manifest generation. `studio.js` shares the offline synthesizer/sample rendering path with existing mix exports. Stems render sequentially to limit audio-context memory; the ZIP uses separate data parts without allocating another contiguous archive buffer. The maximum visible 8-bar arrangement bounds output size; very dense or long projects and mobile memory remain risks. Opening a Felt file validates schema/note bounds and stores a downloadable previous-project backup before replacing the current local workspace. If storage is unreadable or quota prevents a safe write, replacement stops. Existing schema 7 and audio export behavior are unchanged.

**Trade-offs and next steps:** Native .dawproject import/export is a separate next step for DAWs that support its open specification. FL Studio and Ableton can import standard MIDI and audio; their native proprietary sessions are not produced. A portable Felt instrument plugin or multi-sampled export may preserve editable synthesis more deeply later. Avoid pretending that standard MIDI alone preserves plug-ins, routing or patch sound.

**Validation:** 53 dependency-free tests passed, covering backup round trip (including hidden events), invalid imports, exact MIDI event timing and tempo, drum channel/velocity/swing, individual track export, unique stem names, ZIP file structures and CRC. An independently opened test ZIP passed `unzip -t`; Python verified the SMF1 header and original sample WAV. All editable JS passes syntax checks. Physical DAW import, mobile performance, dense project memory use, and actual listening have not yet been validated.

## 0.15.0 — Balance first, finish second

**Observed friction:** A composition taken into Reaper sounded too quiet. The previous PCM encoder only attenuated peaks above its ceiling, and the synth voices use conservative internal gain. A quiet mix was never brought up. Actual loudness of the user's Reaper project was not measured, and a mastering pass cannot repair an instrument balance problem.

**Decision:** Add one compact Mix & finish panel alongside the arrangement. Balance all instrument and drum group volumes while the loop plays, with live signal indicators and Mute / Only (solo). Individual drum sounds have separately saved levels; 100% remains the old unity setting and controls can reach 150%. Finish chooses As mixed (no added gain), Balanced (aims for −16 LUFS), or More presence (aims for −12 LUFS). Defaults to Balanced for current and older projects. Compare the original and finished rendered loop without changing notes or committing an export. Sound-shaping language uses Fade in, Settle, Held level, Fade out, Texture, Pitch spread and Brightness; conventional envelope names remain in tooltips. Export includes the finishing choice, with separate unmastered stems and a finished reference WAV in DAW bundles.

**Implementation and trade-offs:** An offline 48 kHz stereo K-weighted integrated loudness estimate (400 ms, 100 ms hop, absolute/relative gating), bounded ±24 dB gain and stereo-linked peak protection with 5 ms blocks and 100 ms release limit samples to −1.5 dBFS. As mixed can attenuate above that ceiling but does not boost. This is sample-peak protection, not an oversampled true-peak compliance guarantee. Dynamics can prevent hitting the requested LUFS. The preview uses one occupied loop and the same finishing routine as WAV, MP3 and the bundle's reference, whereas regular transport remains unmastered. Multi-repeat exports may measure slightly differently. The per-instrument compressor stays in place. Stems retain full-level rendering and original mix levels (including drum voice levels) are in the manifest; they are intentionally not individually normalized. Existing note, sound and mixer values are preserved by optional backward-compatible fields. No automatic arrangement or balance decisions are imposed.

**Validation:** 58 automated tests pass, including quiet and loud stereo test signals, silent input, loudness gate behavior, stereo-linked peak protection, and optional settings persisted in project backups. Independent FFmpeg loudnorm analysis measured the quiet test tone at −32.05 LUFS before and −16.05 LUFS after Balanced finishing, with no clipped samples. Actual user music, subjective listening and physical mobile/DAW validation remain open.
