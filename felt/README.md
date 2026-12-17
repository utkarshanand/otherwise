# felt.

A personal music studio for discovery and intentional composition. Built through making music, not through replicating a DAW feature checklist.

## 0.4.0 — Composition workspace and chord stamping

The first composition workflow is translating harmonic guidance into editable notes without requiring music-theory fluency. The instrument now occupies a compact, collapsible sidebar; transport stays at the top, and the edge-to-edge piano roll receives the remaining viewport. Bar tabs provide direct navigation and show which bars contain notes.

Choose Stamp, select a chord type (triads, suspended, sevenths, sixths, add9 and ninths), then hover over a root pitch to preview and click to place. All intervals are relative to the clicked pitch, independent of the scale guide. Stamps default to a one-bar duration (adjustable), audition the chord and produce separate MIDI events, with one undo checkpoint for the whole chord. Notes remain individually editable. Stamps that overlap existing notes or exceed C2–B5 are rejected as a whole; lengths are limited by the current bar boundary. Draw mode retains its own note length. Existing 0.3.0 storage is retained.

Decision: a stamp is a starting point rather than a locked chord object. No AI, automatic harmony, track arrangement or progression generation added. One-bar editing, a single synthesizer and sixteenth-note snapping remain intentional prototype constraints.

Evaluation: script syntax and isolated chord logic checks passed for minor ninth and major seventh, separate note IDs, bar-end duration, overlap/range rejection, one undo snapshot and audition invocation. Live desktop verification confirmed the redesigned workspace, hover preview, F-sharp minor ninth placement as five separate notes, waveform activity, one-action undo and sidebar collapse. Mobile interaction, listening quality and the full composition workflow still need firsthand validation.

## 0.3.0 — Chromatic piano roll

Replaced the scale-only boolean sequencer with explicit MIDI note events (pitch, start, length, velocity). Four octaves C2–B5, sixteenth-note snapping, drag to move/resize, per-note velocity, optional scale highlighting, audition, deletion, undo of structural edits, playback follow and local migration from 0.2.0. Existing synth and Wander retained. Changing key/scale now changes guides and keyboard, not existing note pitches.

Limitations: edits snap to sixteenth notes and notes cannot extend across a bar boundary; velocity changes are not included in undo history; one synth track; no chord stamping or AI integration yet. Browser interaction and audio quality still need firsthand testing.

## 0.2.0 — Soft circuit

Implemented: browser-based polyphonic subtractive synth; three oscillators per voice; low-pass filtering, detuning, amplitude envelope, filter modulation and feedback delay; four presets; bounded random-walk Wander control; playable scale keyboard; eight-bar, 16-step-per-bar sequencer; adjacent same-pitch steps sustain within each bar; key/scale, BPM, gate and bar-count controls; local browser persistence; live waveform.

Limitations: one instrument/pattern, one-octave scale grid, no drums, arrangement, vocal recording, audio export, mixer or mastering. Space currently implements delay, not reverb. Most synth settings apply to newly triggered notes. No live listening or browser interaction verification yet.

## 0.1.3 — Living pigment

Original audiovisual experiment preserved at `pigment/index.html`. Canvas 2D particle trails and synthesized resonance. Sound defaults on after a user gesture. This remains a separate material study rather than a mandatory music workflow.

Next iterations should respond to firsthand musical use.
