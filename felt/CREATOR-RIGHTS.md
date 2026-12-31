# Felt — creator rights and sound clearance policy

## You make it. You own it.

Otherwise claims no ownership of users’ original music or recordings made in Felt and charges no royalties or attribution for their use. To the extent Otherwise controls rights in built-in sounds, it grants users a worldwide, perpetual, royalty-free, nonexclusive license to incorporate those sounds into music and other creative works and distribute, monetize and license those works. This does not transfer ownership of the underlying instrument library or authorize standalone redistribution of third-party samples. Users remain responsible for material they import and third-party rights in their compositions.

## Release gate

Every new sound must have documented provenance and rights permitting distribution within Felt and royalty-free commercial use in user works without attribution. Record source, author, license version, evidence, modifications and reviewer. Unknown rights are not approval. Do not advertise all built-in sounds as cleared until the inventory is verified.

## Outstanding clearance (2026-12-31)

- Angan harmonium and original synthesis: verify code and asset provenance; no external samples expected.
- Acoustic piano (reported TimGM6mb): verify exact recordings, license chain and rendered-output rights, or replace with original synthesis or expressly cleared recordings.
- Drum samples (reported AI-generated): verify generation service terms applicable at creation and redistribution rights, or replace with original procedural percussion.
- Audit remaining presets, samples and dependencies for embedded audio.

Preserve existing project data and instrument identifiers during any replacement; test playback, export and reopening. Do not silently change existing recordings. This policy does not purport to grant third-party rights that Otherwise does not control.

## 0.21.0 — library provenance

| Source | Implementation | New work status |
| --- | --- | --- |
| Angan harmonium | synth.js reedVoice, original oscillator model | Original generated timbre |
| Soft Circuit / Ghost Keys | synth.js original oscillator graphs | Original generated timbres |
| Atmospheres | synth.js seeded noise / filters | No external recording |
| Felt piano | synth.js originalPiano, original additive struck-string model | Original generated timbre; distinguish from legacy Piano 1 |
| After hours | percussion.js deterministic one-shots | Original generated timbres |
| Angan / Baithak | percussion.js deterministic resonant stroke models | Original generated timbres; approximations, not real tabla recordings |
| Legacy acoustic piano | samples/piano, TimGM6mb GPL-2 | Existing projects only, third-party clearance unresolved |
| Legacy drum kit | samples/*.wav, earlier Sound generation | Existing projects only, standalone asset redistribution review outstanding |
| Imported audio | user file or microphone | User responsible |

The original sound sources above use generated elementary waveforms or noise, not embedded third-party recordings. Otherwise grants the creative-work permission above for rights it controls. The legacy sources are retained to avoid changing previous compositions; they are not available as new choices in the discovery catalogue. Warnings identify legacy source use in the studio and export flow. The public statement is at `creator-rights.html`. Artwork in Angan is a CSS composition with no external images. The policy does not independently certify ownership of imported material or a finished composition.
