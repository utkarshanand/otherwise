# Felt

A personal music studio for discovery and intentional composition. Felt is built by making music, observing creative friction, and iterating on it rather than copying a DAW feature checklist.

- **Story:** https://utkarshanand.github.io/otherwise/felt/
- **Studio:** https://utkarshanand.github.io/otherwise/felt/studio/
- **Release journal:** https://utkarshanand.github.io/otherwise/felt/release-notes/

## Run and test

No account, package installation, external audio service or build step is needed. From the repository root, run `python -m http.server 8000` and open `http://localhost:8000/felt/` for the story or `http://localhost:8000/felt/studio/` for the instrument. Audio starts after a user gesture in a browser with Web Audio support. Run the dependency-free model regression tests with `node --test felt/*.test.cjs` (Node 20+). Run `node --check felt/studio.js`, `node --check felt/model.js`, `node --check felt/project.js`, `node --check felt/sketch.js`, `node --check felt/arrangement.js`, and `node --check felt/synth.js` for syntax checks.

## Current scope — 0.22.1

- Collections, favourites, contextual instrument panel, direct arrangement selection and editing, inline percussion with original After hours and Angan Baithak kits. One rhythm kit per project; switching maps existing hits to the four new strokes. Original Felt piano is distinct from the legacy sampled piano. See [creator rights](CREATOR-RIGHTS.md). Older projects retain legacy voice identifiers and kit when they contain hits.

- **Sampler** — + Layer → Sample accepts browser-decodable audio files up to 32 MiB and five minutes, or a microphone take of up to 30 seconds where MediaRecorder is available. Select by dragging or entering seconds. Zoom to slice for fine edits. Add & slice again keeps the source open for another layer. New layers optionally start with a C4 note at bar 1. C4 is the original speed. Note length gates playback. Reverse and held loops are available in Edit slice.
- **Local storage** — The initial selection is embedded in the layer as base64 mono 16-bit PCM at 32 kHz. The project budget is 20 seconds combined, including material hidden by subsequent non-destructive trims. Local browser quotas vary. Download a .felt copy before clearing storage. A .felt file contains the sound, including the full initially selected region. MIDI carries triggers only. Audio exports and stems render the sound. Use 0.19.0 or later to reopen sampled projects.


- **Independent timeline zoom** — Pinch or Ctrl/Command-scroll over the arrangement, notes or drum grid to zoom around the pointer. Use −, + or Fit to change one view at a time. Drag the arrangement ruler on touchscreens to pan while keeping one-finger block selection available. Zooming the piano roll turns off Follow playback.

- **Timeline shortcuts** — In Overview with Select bars active, press ? for the guide. Delete and Backspace clear selected material without shifting later bars. Ctrl/Command+X cuts and Ctrl/Command+V pastes into the original layers. Shift-click or Shift+arrows extends a selection. Ctrl/Command+S downloads a project copy.
- **Manual navigation** — Click the active layer or a bar number above the open note editor to pause automatic scrolling. Turn Follow playback on to follow the playhead again.

- **Workspace:** Click a layer name to open its editor below the timeline. Overview restores bar selection tools. Note editor expands the grid. Choose the tempo and bar count beside Play to see timing settings. Loop duration reflects the last occupied bar. Project includes New, Open and Save a copy. The editable project name carries through to downloads. Local storage remains schema 7.

- **Drum sketches:** Import original beats via the existing sketch dialog with format felt-drums-v1. Choose a starting bar and repeat a multi-bar pattern; the importer validates every hit before applying it, rejects collisions with existing hits, supports undo, and leaves notes and mix settings intact.

- **Acoustic piano:** Switch an existing layer to Acoustic piano, or add a Piano layer. Natural grand, Soft piano and Bright piano use the same multisampled acoustic source with different shaping. Pitch zones and loop points from TimGM6mb Piano 1 preserve the natural attack and ringing decay; notes, velocity, envelope, mix and exports work as usual. The separate piano sample data is GPL-2 (see samples/piano/README.md).

- **16 bars:** Open the tempo menu and select 16 in Bars. Instruments, drums, atmosphere, arrangement selection, importing, saving and exports support the extended 256-tick timeline. Shorter projects retain hidden material. The audio export cap remains 180 seconds; unavailable repetition counts are disabled.

- **New project:** Start from a blank workspace with one default instrument, empty drums, no atmosphere layers, default tempo/key/bar count, and default mix. Confirm before replacing the current project; download the current or most recent local backup from the project dialog.

- **Atmosphere:** Add a generated sound bed with Empty room, Distant rain, City hum, Tape hiss, Soft wind or Dream haze. Preview without playing the arrangement; shape texture, warmth, movement and space. Toggle bars, fill visible bars or clear them; use arrangement range edits to move or duplicate clips. Save and restore with the existing project format, mix like any layer, and export in audio or aligned WAV stems. Atmospheres are synthetic approximations and have no MIDI notes.

- **Arrangement editing:** Select bar-aligned ranges across instruments and drums, drag to move in time, Copy/Paste, or Duplicate immediately after the selected bars. Click a ruler bar to select all tracks; Shift-click another ruler bar to extend. Ctrl/Cmd+C, V, D, Z and arrow keys also work. Edit notes restores direct chord/piano-roll interaction. Placement cannot overwrite overlapping pitches or drum hits; range boundaries split sustained notes, preserving material outside the range. Arrangement undo/redo is separate from individual editors and resets if their note/drum data changes.
- **Portable projects:** Export a named DAW project ZIP with Standard MIDI File Type 1 arrangement, separate MIDI files, aligned stereo WAV stems for every populated instrument/drum voice (including muted ones), original isolated drum one-shots, reference mix, mixer manifest, import instructions and complete `.felt` backup. MIDI and stems represent the selected visible bars once; hidden material is retained in `.felt`. Download MIDI or the backup separately. Open a `.felt` file from the workspace to continue editing; the current workspace is backed up locally before replacement. The download and encoding remain local. DAW-specific instrument assignment and stem placement are still required; no proprietary native file or unsupported plug-in state is claimed.
- **Soundtrack workflow:** Write your own rhythm in a continuous compact four-lane grid with sticky voice labels, adjacent bars, an all-bar hit overview, and a dedicated arrangement lane aligned to the instrument tracks. Edit any visible step; select a bar to repeat or clear it. Per-hit intensity, swing, local persistence, undo and shared transport/mix remain available. Name the track and export as 48 kHz stereo WAV or 192 kbps stereo MP3, repeating the current loop up to 16 times (maximum 180 seconds plus tail). MP3 encoding runs locally with the separate [LAME/lamejs dependency](vendor/README.md).
- **Sound shaping:** Independent per-layer attack, decay, sustain and release controls with an amplitude plot, logarithmic time sliders and reset to preset. The existing sound defaults are preserved for saved projects; manual envelopes apply to new note voices in playback, audition, imported layers and export.
- Direct chord selection in the arrangement: click a visible shared or overlapping onset group to listen and try spacing or lower-note variations in place. Exact pitch controls and the full note editor are available on demand. Chord preview uses the selected sound on its own audition channel, independent of layer mute/solo and volume; global Sound off is still respected.
- Inline chord exploration: click a chord-bearing moment in an arrangement lane, choose a simultaneous onset, select tones, transpose by semitone or octave, add or remove pitches, audition the original/candidate/draft, and Apply as one undoable edit. Drafts are temporary and are discarded when changing context; the full grid stays accessible.
- An arrangement-first workspace: compact pitch contours and exact note lengths for every layer on a shared timeline. Click a layer or time to open the focused editor; collapse to return to the arrangement. Use Piano roll to restore the full-height editor. Pitch is scaled independently per layer in the overview; scroll the focused editor to reach the entire C2–B5 range.
- Import a Felt sketch from GPT as a new editable layer, using the currently selected sound. Open **Import sketch** for copyable GPT instructions; paste the JSON response and confirm. No external API or account is needed.
- Up to eight independent instrument layers, each with its own notes, preset, synth settings, volume, mute/solo and color. Ghost Keys (four presets) and Soft Circuit (six presets). One shared piano roll and transport; inactive notes are read-only ghosts.
- Continuous 1/2/4/8/16-bar chromatic piano roll covering C2–B5. Sixteenth-note snap in 4/4.
- Horizontal time zoom: trackpad pinch (Ctrl-wheel in Chromium, native gesture events in Safari), two-finger touch pinch, plus/minus and Fit. One-finger touch swipes pan empty space, and taps place notes. Four bars are visible by default (or the whole pattern if shorter).
- Draw, Stamp (19 chord types), Split, individual movement across time/pitch, left/right trim, cut/paste, delete, velocity and undo/redo.
- Bar navigation, bar-specific clear/repeat, loop playback and an optional scrolling playhead.
- Local project persistence with non-destructive migration from 0.3/0.4 and 0.2.

## Architecture

`portable.js` handles dependency-free SMF1 writing, ZIP structure and CRCs, project backup validation and exchange manifest. The editor renders the existing Web Audio engines sequentially into aligned stems; no audio or project data is sent to a server.

| File | Responsibility |
|---|---|
| `index.html`, `story.css`, `cover.svg` | Editorial introduction and link to the studio |
| `studio/index.html` | Semantic workspace and controls (`studio.html` redirects here) |
| `studio.css` | Visual system and responsive layout |
| `model.js` | Pure timeline transformations and validation; also usable from Node |
| `project.js` | Layer model, preset banks, legacy migration and shared loop/mute rules |
| `arrangement.js` | Pure read-only lane projection, time mapping and pitch focus |
| `sketch.js` | Strict external sketch parser and non-destructive layer planning |
| `drums.js`, `render.js` | Drum state, export duration planning, WAV PCM and local MP3 encoding |
| `envelope.js` | Default/preset and manual amplitude envelopes, migration validation, slider mapping and note automation |
| `samples/*.wav` | Four isolated percussion one-shots, generated by Sound and trimmed/gain-adjusted |
| `synth.js` | Encapsulated Web Audio graph, sound settings, voices and analyser |
| `studio.js` | DOM rendering, editor transactions, pointer/keyboard interaction, transport scheduler, local persistence |
| `model.test.cjs`, `project.test.cjs`, `sketch.test.cjs`, `arrangement.test.cjs` | Dependency-free regression suites |
| `release-notes/index.html` | Public product history |
| `docs/PRODUCT.md` | Product intent, architectural decisions, validation and commercial-readiness gaps |

The canonical event is `{id, m, start, len, vel}` where `m` is a MIDI note, `start` is an absolute sixteenth-note tick from the beginning of the pattern, `len` is duration in ticks and `vel` is velocity 1–127. Each bar contains sixteen ticks. The model permits up to 256 ticks and prohibits overlapping same-pitch events on new edits (touching edges are valid). A chord is a batch of independent notes, not a locked chord object.

Storage key `felt-studio-070` stores schema 7: global tempo, key, scale, bar count, active layer ID and an array of layers. The optional track name and per-layer custom amplitude envelopes are backward-compatible; missing envelopes use the original preset-derived settings. The optional drums object holds four 256-step velocity arrays and its own mix/swing settings; older projects load with a blank rhythm grid. Each layer contains a stable ID, name, color, instrument, preset, parameter values, volume, mute/solo state and absolute notes. Schema 5 and older projects migrate to a single layer with their notes and sound intact; older keys are not overwritten or removed. Shrinking bar count preserves hidden notes. Playback loops through the last occupied bar across all layers (even muted layers), capped by the chosen bar count. Note histories are independent per layer, bounded to 50 entries and session-local.

### Layers

Click **+ Layer** and choose Piano, Warm synth, Electric keys, Atmosphere, Synth pad, Bass or Blank layer. These are editable starting sounds, not automatically generated parts. Click a layer card to edit its notes and sound; other layers remain audible and are shown as translucent, non-interactive notes. Use Mute or Solo to isolate parts. Volume is in the sound panel; the three-dot menu renames/removes the active layer and toggles other notes. Removing a layer requires confirmation and cannot be undone. Sound engines share one AudioContext and a common output compressor; per-layer gain and effects are independent. New layers start at 75% volume to leave mixing headroom.

### Editing

- Select is the default: drag across notes to select; drag selected notes to move or trim a group. Draw: click to draw; drag a note body to move it, drag the left/right edge to trim or extend it. Arrow keys move a selected note; Shift+left/right adjusts its end.
- Add chord: choose chord and duration, hover to preview, click the root pitch. Notes remain independently editable.
- Split: click a grid line inside a note to produce two independent events. Cut removes the selected note into Felt's in-memory clipboard; Paste arms placement at a clicked time and pitch. Ctrl/Command+C/X/V also works for a selected note or current editing position.
- Delete removes selection. Ctrl/Command+Z and Ctrl/Command+Shift+Z undo/redo note edits; Ctrl/Command+Y also redoes. Escape cancels an uncommitted edit. Space starts/stops when focus is outside controls.
- Bar count adjusts playback length. Fit zooms out to show all active bars. Pinch zoom changes only horizontal time scale, anchored around the gesture center.

## Status and limitations

0.7.0 is a working studio prototype, not yet a commercial-ready release. Verified in automated model tests: legacy migration, note/chord edits, collisions and boundaries, splitting, preserved fragments, playback event duration, normalized storage input, zoom anchoring. Live desktop browser verification: four-bar default and eight-bar Fit, zoom-in, chord preview and placement across a bar boundary, individual pitch/time movement, right-edge extension and left-edge trim, split at a bar line, cut/paste at a new pitch/time, undo/redo, playback cursor and waveform activity, persistence across refresh, and bar clearing. Temporary test notes removed. Physical-device pinch, touch interaction, subjective audio quality and complete music-making workflow remain unverified. For 0.7.0, 17 model/project tests and JS syntax checks passed. Live browser interaction was not verified in this build environment (Chromium executable unavailable), and layered audio needs real listening and performance validation. Before shipping to paying users, also verify storage failure recovery, performance and accessibility.

Current limitations: one loop with up to eight instrument layers, fixed 4/4 and sixteenth-note grid; no full song arrangement, sample import, recording, project backup, user accounts, billing or cloud sync. Local browser storage alone is not a durable project library. Clipboard and undo history are session-local. No AI integration.

Next releases should respond to firsthand musical use, with data safety and a reproducible release checklist maintained in the product document.



## Musical sketch format

Paste raw JSON or a JSON code block into **Import sketch**:

```json
{"format":"felt-sketch-v1","name":"A first idea","notes":[{"m":53,"start":0,"len":16,"vel":88},{"m":56,"start":0,"len":16,"vel":80},{"m":60,"start":0,"len":16,"vel":76}]}
```

Each note has an integer MIDI pitch `m` (36–83), absolute sixteenth-note `start` (0–255), positive duration `len` (end at or before tick 256), and integer `vel` (1–127). There are 16 ticks per 4/4 bar. Required name is 1–40 characters; 1–512 notes, at most 16 simultaneous pitches, no same-pitch overlap, no additional fields. The studio validates the entire block before import. The new layer inherits the active sound (including custom parameters), with the usual 75% starting volume; project tempo, key, other layers and notes are retained. If necessary, the preview announces expansion to the next supported bar count. Previously hidden notes may become audible when the project expands. Existing mute/solo settings remain unchanged. This is not project backup/import or a built-in AI generator.

**0.15.0 — Mix & finish.** Balance all layers and individual drums from one panel, use live indicators, and compare your mix with a louder finished preview. Choose As mixed, Balanced or More presence on audio export; project bundles keep raw stems and a finished reference mix. The optional settings survive local save and .felt backup.

### Sound library direction
Collections are curated creative explorations, not instrument categories. Angan explores memory and belonging; Ghost Keys explores the space between dreams and reality; Stillroom explores intimacy. Every available sound is also reachable by instrument or feeling. Atmosphere is a first-class path for scoring visuals, environmental texture and sound design as well as music. This release surfaces existing procedural atmospheres; future work should explore scene-aligned timing and transitions without requiring a musical grid.

Sound shaping uses engine-specific copy and endpoint labels in sound-controls.js. Only relevant parameters are exposed, and hover/focus help is bounded to a fixed-height region. The scope is optional, sized by a ResizeObserver and only drawn while visible; its bitmap cannot resize the inspector. Sound synthesis and project values remain unchanged. Most tonal changes on piano, soft synth and electric keys apply to newly started notes; harmonium, atmosphere and echo support live changes.
