# felt.

A personal music studio for discovery and intentional composition. Built through making music, not through replicating a DAW feature checklist.

## 0.3.0 — Chromatic piano roll

Replaced the scale-only boolean sequencer with explicit MIDI note events (pitch, start, length, velocity). Four octaves C2–B5, sixteenth-note snapping, drag to move/resize, per-note velocity, optional scale highlighting, audition, deletion, undo of structural edits, playback follow and local migration from 0.2.0. Existing synth and Wander retained. Changing key/scale now changes guides and keyboard, not existing note pitches.

Limitations: edits snap to sixteenth notes and notes cannot extend across a bar boundary; velocity changes are not included in undo history; one synth track; no chord stamping or AI integration yet. Browser interaction and audio quality still need firsthand testing.

## 0.2.0 — Soft circuit

Implemented: browser-based polyphonic subtractive synth; three oscillators per voice; low-pass filtering, detuning, amplitude envelope, filter modulation and feedback delay; four presets; bounded random-walk Wander control; playable scale keyboard; eight-bar, 16-step-per-bar sequencer; adjacent same-pitch steps sustain within each bar; key/scale, BPM, gate and bar-count controls; local browser persistence; live waveform.

Limitations: one instrument/pattern, one-octave scale grid, no drums, arrangement, vocal recording, audio export, mixer or mastering. Space currently implements delay, not reverb. Most synth settings apply to newly triggered notes. No live listening or browser interaction verification yet.

## 0.1.3 — Living pigment

Original audiovisual experiment preserved at `pigment/index.html`. Canvas 2D particle trails and synthesized resonance. Sound defaults on after a user gesture. This remains a separate material study rather than a mandatory music workflow.

Next iterations should respond to firsthand musical use.
