# Survey of `~/work/vue_beat/beat` — musical identity and timbre system (read-only, 2026-12-01)

Owner's framing (2026-12-01): vue_beat is the owner's previous, failed iteration on the full game (no
gamification; failed from too little scaffolding and paper trail). Its musical identity and timbre
settings are "what we will be aiming toward with the next step" — but "this project is dead: things
didn't mesh in the end so we will take its insight with a grain of salt". A source of intent, not a
design to port; its use of Tone.js is no constraint.

Status: research input (2026-12-01), for the step after v4.0 (musical identity). Not a spec:
nothing here is decided. The paths below are in the owner's earlier prototype, outside this
repository, so they are plain code spans, not links. The sound-library choice it bears on is
[spec D608](../../decisions.md) (its revisit note).

Repo root `~/work/vue_beat/beat` (Nuxt 4 / Vue, Tone.js ^15.1.22; 50 commits 2026-01-06…01-20; timbre
work stopped ~01-10). `dev.db` non-auth tables hold no timbre/preset/tag data.

## 1. Musical identity model

Pipeline (`info/musical_identity.md`): TagDefinition → IdentityRecipe → MusicalIdentityProfile → MusicalIdentity.

- **Tag** (`shared/music/tags.ts:88-114`): `baseIdentity` (IdentityDelta), `baseTimbre` (VoiceDelta),
  `structureInfluence`, `motifStrategy`, `gimmicks`, `inherits[]`, `collisionStrategy`
  (`override|merge|intersect|keep_both`).
- **116 tags** in `shared/knowledge/registries/tag_definitions/*.json`: entity 19 (`inherits`, e.g.
  `entity_human → [instr_bow_string, culture_city]`, `entity_dragon → [instr_brass_hard, element_ember,
role_monarch]`), instrument 33, effect 20 (`fx_*`), cultural 6, environment/element 5, material 9,
  social/role 14, behavior 6, vibe/situational 4.
- **IdentityDelta fields:** `tonics`, `modes`, `ranges` (MIDI), `rhythmStyles` (8 archetypes),
  `rhythm_adherence` {density, syncopation, strictness, breathing}, `motion_profile` {step_bias,
  repetition_bias, directionality, contour_smoothness, root_register_gravity}, `structural_emphasis`
  {root/third/bass/extension_weight}, `harmonic_color` {brightness, tension, warmth, texture},
  `social_interactions` {assertiveness, deference, volatility, social_awareness}. Scalars are
  `NumberField` = `{type: fixed|range, mode: absolute|relative}`.
- **Resolution** (`shared/music/tag_logic.ts:230-507`), in recipe order: absolute = last write wins;
  relative = additive offset clamped 0..1; tonics/modes/rhythmStyles = "restricted union" capped at 2
  (keeps the 2 newest); ranges appended, one picked at random later; timbre = each tag's `baseTimbre`
  pushed onto a voice stack over a base `{Synth, triangle}`, deep-merged by `flattenStack`
  (`shared/music/voice_stack_logic.ts:89-139`). Collision strategies only differ for `{min,max}` ranges.
- **Roll** (`shared/music/identity_generator.ts:41-174`): one tonic, mode, range, rhythm style; each
  NumberField rolled. `harmonic_color` from a mode table (`musical_identity.ts:350-358`, e.g. locrian
  `{bright .2, tension .9}`, lydian `{bright .9}`) blended with range, then tag offsets. No tempo/BPM in
  the identity.
- **Tiers** are performance roles driven by "presence" (DORMANT/SUPPORT/HARMONIC/MELODIC/LEAD/BASS,
  `info/tier_behavior.md:12-24`), not tag priorities.

Worked examples (`standardized_recipes.json`, 228 recipes):

- `pc_human_fighter` = [entity_human, culture_city, brass_hard, fx_reverb_hall] → FMSynth {triangle,
  harmonicity 1, modulationIndex 5, env .05/.1/.8/.4} + reverb {decay 4, preDelay .05, wet .3}; C dorian,
  range 48–72, density .8, strictness .8, root_weight .2, social_awareness .8. (`inherits` ignored by
  `resolveRecipe`.)
- `mon_dragon_red` = [entity_dragon, element_ember, fx_distortion_grit, fx_reverb_hall] → triangle Synth
  - distortion {.4, 2x, wet .4} + hall reverb; ranges [{48,72},{36,84}], bass_weight .8, assertiveness 1.
- `pc_elf_ranger` = [entity_elf, culture_solitary, element_gale, bow_string] → Synth saw, env
  .2/.1/.9/.6, global LP 3000 Q .5 + reverb {3.5, wet .4}; tonics [A,B], modes [dorian, lydian],
  density .2, step_bias .8.

## 2. Timbre catalogue (`tag_definitions/`)

| Preset                                                                                             | Tone class    | Key params                                                            |
| -------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------- |
| sine/square/saw_voice, instr_* variants                                                            | Synth         | waveform, envelopes                                                   |
| bow_string, plucked_string, muted_string, harp, organ, reed, pad_analog, flute, mallet_soft, gnome | Synth         | waveform + voice LP 600–4000 (ignored on Synth); flute global BP 1200 |
| noise_voice                                                                                        | Synth         | `oscillator.type: "noise"` (invalid)                                  |
| brass_hard/soft (+instr_)                                                                          | FMSynth       | h 1, mI 5/1.5/20/5                                                    |
| instr_bow_string                                                                                   | FMSynth       | h 3.01, mI 14, saw/sine, att .4                                       |
| instr_flute / instr_reed                                                                           | FMSynth       | h 1.5 mI 3 / h 2 mI 10                                                |
| pad_digital, instr_pad_digital, instr_choir_pad                                                    | FMSynth       | h .5–1.5, mI 2–10, att .8–2, rel 2–4                                  |
| mallet_hard, metal_perc, ghost, material_iron                                                      | FMSynth       | ghost HP 300 + reverb; iron h 3 mI 15                                 |
| giant, instr_drone_sub                                                                             | AMSynth       | sine                                                                  |
| membrane, wooden                                                                                   | MembraneSynth | pitchDecay .05/.1, octaves 5/2                                        |
| instr_mallet_hard, metal                                                                           | MetalSynth    | h 5.1/3.1, mI 32/10                                                   |
| instr_plucked_string                                                                               | PluckSynth    | attackNoise 1, dampening 4000, resonance .95                          |
| instr_noise_voice                                                                                  | NoiseSynth    | white                                                                 |
| cyberpunk_bass (`info/tag-timbre.json`)                                                            | MonoSynth     | saw, LP 800 Q2 + distortion .6 + bitCrusher 4                         |

Effects: fx_reverb_hall/dungeon/holy (Reverb 4/6/9 s, wet .3/.6/.8), fx_reverb_room (JCReverb),
fx_delay_slapback/canyon (FeedbackDelay 32n/8n), fx_delay_pingpong (PingPongDelay 4n), fx_chorus_lush/
detune (Chorus), fx_phaser_slow (Phaser), fx_flanger_magic (no Tone class), fx_pitch_fairy/ogre
(PitchShift ±12), fx_autofilter_swamp (AutoFilter), fx_tremolo_soft, fx_vibrato_warble,
fx_distortion_grit, fx_bitcrusher_lofi (6 bits), fx_chebyshev_horn, fx_filter_muffled (LP 800).
Elements/materials/cultures also add distortion, bitcrusher, reverb, filters (element_void = reverb 8/.9

- distortion .1).

## 3. Tone.js dependence

- Instantiated: Synth, PolySynth, MonoSynth, FMSynth, AMSynth, MembraneSynth, MetalSynth; effects only
  Filter, Distortion, BitCrusher, Panner, Reverb in a fixed chain (`useSoundWorkshopEngine.ts:129-145`).
- Never instantiated: JCReverb, Chorus, Phaser, PitchShift, AutoFilter, FeedbackDelay, PingPongDelay,
  Chebyshev, Vibrato, Tremolo, flanger.
- Timing driven by Tone's Transport (Part, Sequence, Loop, Draw, "8n" notation) — the opposite of
  infinite_flow's own-clock rule.
- Hard in plain Web Audio: PitchShift (delay crossfade or worklet), PluckSynth/Karplus-Strong (needs
  sub-block delays → worklet), JCReverb/Freeverb comb networks (DelayNodes feasible, worklet cleaner),
  flanger (custom either way). Everything else maps to native nodes (WaveShaper, Convolver, LFO +
  Biquad/Delay, FM oscillator banks).

## 4. Samples

None: no Sampler/Player/buffers, no audio files, no soundfonts. All synthesised.

## 5. Working vs half-built

Working: the tag/recipe corpus, NumberField resolution and profile → identity roll, the mode → colour
table, generators consuming the traits, a single-synth workshop with 5 effects, Transport sandboxes.

Half-built: 9 of 14 effect types are data only (`timbre_generator.ts:63-77` drops effects); game
playback ignores the identity's timbre (`PlaybackEngine` FIXME `:77-88`; `VoiceFactory` derives a
waveform/envelope from `harmonic_color` only, no effects); `identity.timbre` is always the default
triangle (`timbrePresets` always `[]`); `inherits` ignored by `resolveRecipe`; recipes reference
missing tags (`quartet_string`, `glass_voice`, `fx_reverb_canyon` ×13, `role_scholar`); NumberFields in
timbre deltas roll to NaN; the 80 generated timbre presets were deleted (80b81d5); `voice_compiler.ts`
orphaned. **Lesson: the identity → sound link was never wired end to end.**
