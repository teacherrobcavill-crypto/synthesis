# Subtractive Synthesis Glossary

Canonical domain terminology used across lessons, quizzes, and Vital plugin mappings.

## White Noise Generator
An aperiodic sound source containing equal energy across all audible frequencies, used to add breath, snare snap, hi-hats/cymbals, or airy texture to pitched oscillators.
- **Vital UI mapping:** **SMP (Sampler)** module (at the bottom of the Oscillator section) with **White Noise** selected. By default SMP routes to **EFFECTS**—switch its destination dropdown to **Filter 1** so the filter shapes the noise.

## Unison Mode
A voice-stacking technique that duplicates an oscillator's waveform into multiple slightly detuned copies panned across the stereo field to create a thicker, wider sound (such as a supersaw).
- **Vital UI mapping:** **Unison** controls on an Oscillator panel (**Voices** count and **Detune %**).

## Filter Slope
The steepness of attenuation beyond a filter's cutoff frequency, measured in decibels per octave (dB/oct).
- **12 dB/oct (2-pole):** Gentler roll-off that lets more upper harmonics bleed through; classic for bright, airy pads and brass.
- **24 dB/oct (4-pole):** Steep roll-off that removes upper harmonics aggressively; classic for punchy basses and squelchy leads.
- **Vital UI mapping:** **Filter 1** model/slope selector (e.g., `Analog 12dB` vs `Analog 24dB`).

## Polyphony
The ability of a synthesiser to play multiple independent notes simultaneously (e.g., chords and pads), up to a configured voice limit.
- **Vital UI mapping:** **Voices** counter (bottom-right of the main window), set above `1` (e.g., `8`–`16`).

## Monophonic (Mono)
A voicing mode restricted to a single note at a time (`1` voice), ideal for basslines and solo leads where overlapping notes should not ring together. Each new key press retriggers the envelopes from their Attack stage.
- **Vital UI mapping:** **Voices** set to `1` with **Legato** disabled.

## Legato
A monophonic playing mode where playing a new note while holding an existing note transitions pitch smoothly without retriggering the envelopes (Amp or Filter). Releasing all keys and playing again triggers the envelopes normally.
- **Vital UI mapping:** **Voices** set to `1` with the **Legato** toggle enabled.

## Glide (Portamento)
A continuous pitch slide from the previous note's frequency to the next note's frequency over a set time.
- **Vital UI mapping:** **Glide** knob (bottom-right), with **Always Glide** vs **Legato** behaviour controlled by the **Legato** and **Always** toggles.

## Velocity
A MIDI performance message measuring how fast a key is struck, commonly routed to modulate amplitude (volume), filter cutoff (brightness), or envelope attack.
- **Vital UI mapping:** **`Velocity`** modulation source in the right-hand modulator strip, dragged onto a target parameter such as **Filter 1 Cutoff** or **Oscillator Level**.

## Key Tracking (Keyboard Follow)
Modulating a parameter—most commonly **Filter Cutoff**—based on the MIDI pitch of the note played, so higher notes open the filter more and maintain consistent brightness across the keyboard.
- **Vital UI mapping:** **`Note`** modulation source in the right-hand modulator strip (or the **Key Track** toggle/knob on **Filter 1**).
