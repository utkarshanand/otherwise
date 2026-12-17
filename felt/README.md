# Felt

A personal music studio for discovery and intentional composition. Felt is built by making music, observing creative friction, and iterating on it rather than copying a DAW feature checklist.

**Product:** https://utkarshanand.github.io/otherwise/felt/  
**Release journal:** https://utkarshanand.github.io/otherwise/felt/release-notes/

## Run and test

No account, package installation, external audio service or build step is needed. From the repository root, run `python -m http.server 8000` and open `http://localhost:8000/felt/`. Audio starts after a user gesture in a browser with Web Audio support. Run the dependency-free model regression tests with `node --test felt/model.test.cjs` (Node 20+). Run `node --check felt/studio.js`, `node --check felt/model.js`, and `node --check felt/synth.js` for syntax checks.

## Current scope — 0.5.0

- One polyphonic synth, four sound presets, modulation/delay, playable scale keys.
- Continuous 1/2/4/8-bar chromatic piano roll covering C2–B5. Sixteenth-note snap in 4/4.
- Horizontal time zoom: trackpad pinch (Ctrl-wheel in Chromium, native gesture events in Safari), two-finger touch pinch, plus/minus and Fit. One-finger touch swipes pan empty space, and taps place notes. Four bars are visible by default (or the whole pattern if shorter).
- Draw, Stamp (19 chord types), Split, individual movement across time/pitch, left/right trim, cut/paste, delete, velocity and undo/redo.
- Bar navigation, bar-specific clear/repeat, loop playback and an optional scrolling playhead.
- Local project persistence with non-destructive migration from 0.3/0.4 and 0.2.

## Architecture

| File | Responsibility |
|---|---|
| `index.html` | Semantic workspace and controls |
| `studio.css` | Visual system and responsive layout |
| `model.js` | Pure timeline transformations and validation; also usable from Node |
| `synth.js` | Encapsulated Web Audio graph, sound settings, voices and analyser |
| `studio.js` | DOM rendering, editor transactions, pointer/keyboard interaction, transport scheduler, local persistence |
| `model.test.cjs` | Dependency-free regression suite |
| `release-notes/index.html` | Public product history |
| `docs/PRODUCT.md` | Product intent, architectural decisions, validation and commercial-readiness gaps |

The canonical event is `{id, m, start, len, vel}` where `m` is a MIDI note, `start` is an absolute sixteenth-note tick from the beginning of the pattern, `len` is duration in ticks and `vel` is velocity 1–127. Each bar contains sixteen ticks. The model permits up to 128 ticks and prohibits overlapping same-pitch events on new edits (touching edges are valid). A chord is a batch of independent notes, not a locked chord object.

Storage key `felt-studio-050` stores schema 5, absolute note events and synth/project settings. Older keys are only read for migration, not removed or overwritten. Shrinking the loop preserves hidden notes; playback caps at the loop end. Bar operations modify the time interval, retaining portions of crossing notes outside it. Note snapshots are bounded to 50 undo entries and kept in memory for the current session.

### Editing

- Draw: click to draw; drag a note body to move it, drag the left/right edge to trim or extend it. Arrow keys move a selected note; Shift+left/right adjusts its end.
- Stamp: choose chord and duration, hover to preview, click the root pitch. Notes remain independently editable.
- Split: click a grid line inside a note to produce two independent events. Cut removes the selected note into Felt's in-memory clipboard; Paste arms placement at a clicked time and pitch. Ctrl/Command+C/X/V also works for a selected note or current editing position.
- Delete removes selection. Ctrl/Command+Z and Ctrl/Command+Shift+Z undo/redo note edits; Ctrl/Command+Y also redoes. Escape cancels an uncommitted edit. Space starts/stops when focus is outside controls.
- Bar count adjusts playback length. Fit zooms out to show all active bars. Pinch zoom changes only horizontal time scale, anchored around the gesture center.

## Status and limitations

0.5.0 is a working studio prototype, not yet a commercial-ready release. Verified in automated model tests: legacy migration, note/chord edits, collisions and boundaries, splitting, preserved fragments, playback event duration, normalized storage input, zoom anchoring. Live desktop browser verification: four-bar default and eight-bar Fit, zoom-in, chord preview and placement across a bar boundary, individual pitch/time movement, right-edge extension and left-edge trim, split at a bar line, cut/paste at a new pitch/time, undo/redo, playback cursor and waveform activity, persistence across refresh, and bar clearing. Temporary test notes removed. Physical-device pinch, touch interaction, subjective audio quality and complete music-making workflow remain unverified. Before shipping to paying users, also verify storage failure recovery, performance and accessibility.

Current limitations: one pattern and instrument, fixed 4/4 and sixteenth-note grid; no arrangement, mixer, drum samples, recording, file export/backup, user accounts, billing or cloud sync. Local browser storage alone is not a durable project library. Clipboard and undo history are session-local. No AI integration.

Next releases should respond to firsthand musical use, with data safety and a reproducible release checklist maintained in the product document.
