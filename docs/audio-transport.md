# Audio Transport

This document records how `src/audio/` keeps time and makes sound: the one audio context and how
it is unlocked, the ports that keep it testable, the look-ahead scheduler and its Worker timer,
the click and the count-in, the backing, the guides and the accompaniment parts, the mix, the fade
on stop, what happens when the browser interrupts the audio, the latency reading for the playhead
and the parts' heard notes, the clock anchor MIDI input maps its timestamps through, how it is
tested, and what later chunks add.

## What it is

The audio transport is the audio clock and everything scheduled on it: the click, the count-in,
the backing, the guide playback and the four accompaniment parts (Thirds, Counter-melody, Fills
and Drums). The **audio clock** is the one master clock of a session: the click, the backing, the
parts, the playhead and the session engine's events all read their time from it, as plain seconds.

- **One audio context.** The app has exactly one `AudioContext`, and only `src/audio/` may create
  it. Both boundary checks enforce this: `eslint.config.js` and `scripts/verify-boundaries.mjs`
  (see [Runtime Constraints](../README.md#runtime-constraints)).
- **Created by `unlock()`.** Browsers let audio start only from a player's click, and a MIDI note
  does not count. `unlock()` must therefore run synchronously inside the player's Start or
  "Connect controller" click handler: the session controller's `start()` calls it in the
  `Start session` click, and the header's `controller-status` click calls it before asking for
  MIDI access (see [The click](controller-connection.md#the-click)). Nothing creates the context
  before.
- **Never suspended or closed.** Once unlocked, the context runs until the page closes. An unlock
  from "Connect controller" therefore still holds when a MIDI note later starts a session.

| File                         | Holds                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| `audio-ports.ts`             | The contract: the ports, the mix channels, the sound roles and their voices, the note types.       |
| `audio-mix.ts`               | The mix controls by channel, their design tokens, the sliders' step, range checks and gain values. |
| `click-track.ts`             | The click and count-in as pure arithmetic on audio time, and `beatAt`, the beat grid.              |
| `backing-track.ts`           | A phrase's rendered parts placed at any rational position through the tempo map, pure arithmetic.  |
| `look-ahead-scheduler.ts`    | The scheduler that plans sound a fixed window ahead of the clock.                                  |
| `transport-session.ts`       | The running session: its tempo map, phrase 1's start, the parts' queue and each window's plan.     |
| `audio-transport.ts`         | `createAudioTransport(deps)`: unlock, start, the phrase queue, stop, the mix and interruptions.    |
| `web-audio-output.ts`        | The output on Web Audio: the one context, the mix graph, `openWebAudioOutput()`.                   |
| `web-audio-session-bus.ts`   | One session's fade gains and the synthesized click and the notes of every sound role.              |
| `web-audio-part-sound.ts`    | The accompaniment parts' notes on one session's bus, sounded on the sound library alone.           |
| `wake-timer-protocol.ts`     | The wake-up Worker's messages and its pure handler.                                                |
| `wake-timer.worker.ts`       | The wake-up Worker's entry point.                                                                  |
| `worker-wake-timer.ts`       | The main-thread wake timer backed by that Worker.                                                  |
| `browser-audio-transport.ts` | `createBrowserAudioTransport()`: the transport wired to the browser.                               |

`createBrowserAudioTransport()` composes `openWebAudioOutput`, the Worker wake timer and
`readAudioMixDesign(getComputedStyle(document.documentElement))`. The workspace session exposes it
as `WorkspaceSession.audio`.

The notes of every part are decided outside `src/audio/`, by the pure accompaniment arranger
`src/domain/backing/accompaniment-arranger.ts`, which renders a phrase's eight parts: the backing's
bass and chords (from `backing-renderer.ts`, see [The backing](#the-backing)), the two guides and
the four accompaniment parts. It lives in the domain so the MIDI export can reuse it. The
transport never calls it: the session's phrase steps render a phrase's parts with it
(`src/session/phrase-parts.ts`, `phrasePartsOf`) right before they queue the phrase, so the arranger
loads with the session controller, on demand, not at start-up. Its version lives on its own in
`arranger-version.ts`, for the code that only records it.

## The ports

The transport talks to the browser only through four ports, declared in `audio-ports.ts`:

- **Clock** (`AudioClock`): `now()`, `outputLatency()` and `anchor()` (see
  [The clock anchor](#the-clock-anchor)).
- **Output** (`AudioOutput`): the clock, plus `setGain`, `openSessionBus` and `onInterrupted`. It
  has no suspend or pause operation on purpose.
- **Session bus** (`SessionBus`): `scheduleClick`, `scheduleBackingNote`, `scheduleGuideNote`,
  `schedulePartNote` (which returns whether the note sounded), `failedParts`, `forceClickUntil`
  and `fadeOut` for one session's sound.
- **Wake timer** (`WakeTimer`): `start(onWake)` and `stop()`.

Why ports: a fake of each makes every test deterministic. A test advances the fake clock by hand,
fires the fake timer when it chooses, and reads what the fake output recorded, with no real time
and no sound. The Web Audio adapters take a minimal structural slice of the Web Audio types, so
the real context fits them without a cast and a recording fake fits them too.

## The look-ahead scheduler

- **200 ms ahead.** On every wake-up the scheduler hands its source the next slice of audio time,
  up to `LOOK_AHEAD_SECONDS` (0.2 s) past the clock's `now`. Sound is therefore always planned
  before it is due.
- **Half-open slices.** Each slice is `[from, to)` and starts where the last one ended, so no beat
  is planned twice and none is skipped.
- **A 25 ms Worker timer.** The wake-up timer fires every `WAKE_INTERVAL_SECONDS` (25 ms) from a
  Web Worker. A wake-up late by several intervals still plans each click before it is due.

Why a Worker timer is enough: chunk 1 measured the main thread while it engraves on the reference
machine (see [the verdicts of the v2 re-run](generation-latency.md#verdicts-reference-machine)).
The worst main-thread block was 90 ms (103.5 ms by the heartbeat), against the 200 ms window. A
Worker's timer is not throttled like a main-thread timer, but its wake-up still runs on the main
thread, so a long task delays it. That is enough as long as every main-thread task stays shorter
than the window: the master spec's former v2.0 item 15, which the v2.0 release gate (build-plan chunk 21, which
holds the real-hardware checks since spec D183) checks on the reference machine.

The window size is still "proposed" in the master spec's
[open questions](../specs/versions/v2/master-spec.md#12-open-questions-carried-forward).

## The click and count-in

- **Quarter notes, beat 1 accented.** The click sounds on every
  [quarter note](music/lexicon.md#quarter-note), and beat 1 of each
  [measure](music/lexicon.md#measure) (the [downbeat](music/lexicon.md#downbeat)) is accented.
- **Times are multiplied, never added up.** A [beat](music/lexicon.md#beat) lasts `60 / tempo`
  seconds. Beat `k` falls at `startAt + k × 60 / tempo`, one multiplication from the start, so a
  long session never drifts.
- **A tempo map.** The session's click plan is a tempo map: the starting tempo from beat 0, then
  one tempo change on the first beat of each phrase queued at another tempo. Beat `k` is placed by
  one multiplication from the start of the tempo segment it falls in, so the clicks and the backing
  switch tempo exactly on that phrase's first beat, with no gap or doubled beat, and a session
  rising for hours still does not drift. The count-in always runs at the starting tempo.
- **Just ahead of `start`.** The first click falls `START_DELAY_SECONDS` (0.1 s) after `start`, so
  it too is planned ahead.
- **A one-measure count-in.** The count-in is `COUNT_IN_MEASURES` (1, from
  `src/session/session-timing.ts`) measures of click before phrase 1: four beats in 4/4.
- **The count-in's own route.** Count-in clicks go by a route that bypasses the click on/off gain
  but goes through the click volume gain. The count-in therefore sounds with the click off,
  including when the click is turned off during it, and always at the current click volume.
- **`countInEndsAt`.** `start` returns `{ startAt, countInEndsAt }`. In a session started with
  phrase 1, `countInEndsAt` is when phrase 1 starts sounding: the moment of the session engine's
  `count-in-over`. In a session started without phrase 1, phrase 1 starts at the barline handed
  over later (see [Phrase 1's start, handed over](#phrase-1s-start-handed-over)).
- **The accented count-in beat 1 is an inference.** The rules say the count-in clicks and that the
  click accents beat 1; they do not say whether the count-in's first beat is accented. It is,
  because the count-in is one measure of that same click.
- **Synthesized, no audio assets.** Each click is a short sine blip: 1500 Hz and louder on beat 1,
  1000 Hz otherwise, with a 2 ms rise and a 50 ms decay. Its timbre is a placeholder.

## The backing

The backing is a bass line and block chords (the chord's notes played together) that follow the
phrase's own [harmony](music/lexicon.md#harmony), in pitch and on the beat. It is built in three
layers: a pure renderer decides the notes, a pure timing step puts them on the audio clock, and
synthesized voices play them.

### The renderer

`renderBacking(harmony, meter)` in `src/domain/backing/backing-renderer.ts` turns one phrase's
harmony events into `{ bass, chords }`: two lists of `BackingNote`, each ordered by start. A
`BackingNote` holds a `pitch` (a concert [MIDI note number](music/lexicon.md#midi-note-number),
that is, the note as it sounds, see [concert pitch](music/lexicon.md#concert-pitch)) and a `start`
and a `duration`, exact values in whole notes from the phrase's start. It has the same shape as the
MIDI export's `MidiBackingNote`, so the export can take the renderer's notes as they are. The
renderer is pure: it reads no clock, draws no random number and never touches audio, and its
result is frozen.

- **Where it attacks.** An attack is the moment a note starts. Each harmony event is cut at every
  [bar line](music/lexicon.md#bar-line) it crosses, into segments, and each segment is one attack.
  The backing therefore attacks at every chord change and on every
  [downbeat](music/lexicon.md#downbeat) (beat 1 of a measure), and nowhere else. A chord held over
  two measures is attacked again on the second measure's beat 1.
- **The bass.** The bass plays the chord's [root](music/lexicon.md#root), the note the chord is
  built on, as MIDI 36 plus the root's pitch class (the note name without its octave, 0 for C up
  to 11 for B): C2 to B2. A segment that fills a whole measure (four beats) plays the root on
  beats 1 and 2 and the fifth on beats 3 and 4. The fifth is the
  [chord tone](music/lexicon.md#chord-tone) (a note of the chord) five letter names above the
  root: G over C. Any shorter segment, such as
  each half of a two-chord measure, plays the root throughout. The fifth stays in the same octave
  band, MIDI 36 to 47, so it can sit below the root: under a G chord the bass plays G2 then D2.
- **The chords.** Each segment holds every note of the chord the phrase uses (`chordTones`):
  three for a [triad](music/lexicon.md#triad), four for a
  [seventh chord](music/lexicon.md#seventh-chord). They are played in close position: the chord's
  notes stacked as tightly as possible, inside one octave. A chord has one such stack per note at
  the bottom: three for a triad (its [inversions](music/lexicon.md#chord-inversion)), four for a
  seventh chord. The renderer takes the one whose top note is the highest at or below E4 (MIDI
  64). So the inversion changes with the chord. A triad's notes stay between F3 (MIDI 53) and E4,
  its top note between B3 and E4: C major is played G3, C4, E4; G major is played G3, B3, D4. A
  seventh chord's top note lies between C#4 and E4 and its lowest note at or above D3 (MIDI 50):
  Cmaj7 is played G3, B3, C4, E4; G7 is played F3, G3, B3, D4. The bass reads the triad only, so
  it is the same under a seventh chord as under its triad (v3.3 chunk 9, spec §D7.3). The session
  and the MIDI export take these notes as they are, through the accompaniment arranger's bass and
  chords parts: the transport sends every note of the chords part on the `chord` voice at the same
  loudness, and `accompanimentForExport` writes them to the backing track.
- **The register.** `BACKING_REGISTER` holds the proposed default
  [register](music/lexicon.md#register) (how high or low the notes sit) of the master spec's open
  question O57: the bass from MIDI 36 to 47, the chords' top note at most MIDI 64. It is a
  placeholder until the listening test.
- **What it refuses.** It throws a `BackingRenderError`, and repairs nothing, on a meter other than
  4/4, on harmony events that don't tile the phrase's 16 beats exactly (a gap, an overlap, events
  out of order, a length that isn't a positive whole number of beats), on a triad whose three
  pitch classes aren't the root, third and fifth of its stated quality, and on a seventh that
  doesn't stack on its triad as its quality states (the seventh's interval above the root, and the
  triad's quality: major for a major or dominant seventh, minor for a minor seventh, diminished
  for a half-diminished seventh).

### Timing on the click's grid

`backing-track.ts` places a phrase's rendered parts on the session's beat grid. It is pure
arithmetic on audio time and reads no clock.

- **The click's own grid.** `scheduleParts` places each note's start and end, a rational position
  in the phrase (an offbeat eighth, a triplet), at `beatAt(plan, firstBeat + position in beats)`:
  the click track's own multiplication through the tempo map. A note on beat `k` therefore falls
  at exactly the time of the click on beat `k`, not merely close to it. Each placed note keeps its
  part, its sound and velocity, and its phrase's start (`phraseAt`); a tempo change inside the
  phrase throws.
- **Phrases back to back.** Phrase 1 starts on its first beat, and each next phrase four measures
  (16 beats) later: `phraseStartsAt` gives that time. Phrase 1's first beat is the count-in's end
  by default; `phraseFirstBeat`, `phraseStartsAt` and `scheduleParts` take another one as an
  optional trailing `phraseOneBeat`, which must be a barline at or after the count-in's end (a
  whole beat, a multiple of four, at least the count-in's four beats), or they throw.
- **One window at a time.** `planWindow` (`transport-session.ts`) plans the window's clicks, then
  sends the queued notes with `from <= at < to` and forgets them. The window is half-open like the
  click's, so no note is planned twice and none is skipped. Each wake-up plans the window's clicks
  and notes together, on the session's bus.

### The transport API

- **`queuePhrase(phraseNumber, parts, tempo)`** takes the phrase's eight parts as the accompaniment
  arranger rendered them (a `RenderedAccompaniment`), which the caller renders synchronously right
  before the call, at queue time, with `phrasePartsOf(phrase)` (the arranger at the current version
  on what `arrangerPhraseOf` reads from a session's phrase: its timeline, harmony, register window,
  scale and seed); it queues every part's notes whatever the switches say, and puts the phrase at
  `tempo` on the tempo map: from its first beat on, the clicks and every part run at that tempo
  until a later phrase changes it. The arranger's failures on a phrase it cannot render throw from
  the caller's render, before the transport is called. Phrases must come in order, 1, 2, 3 …, and each before planning has reached its start;
  phrase 1 must be at the starting tempo. It throws, leaving the queue and the map as they were,
  when no session is running, when the phrase is not the next one due, when phrase 1 is at another
  tempo, and when planning has already passed the phrase's start (queued too late).
- **A phrase never queued stays silent.** The transport can't tell a phrase is missing until the
  next `queuePhrase` call, which then throws: out of order, or too late.
- **`phraseStartsAt(phraseNumber)`** gives when the running session's phrase starts sounding:
  phrase 1's start (the count-in's end, or the barline handed over) plus the phrases before it,
  each at its own tempo, so it is known up to the phrase after the last queued. It throws when no
  session is running, for a later phrase, and for every phrase before phrase 1's start is handed
  over in a session started without phrase 1.
- **Only from phrase 1's start, until stop.** Phrase 1 starts when the count-in ends, or later at
  its handed-over barline, so the count-in, and any wait after it, has no backing. The backing does not listen to the player: it keeps playing through their
  silence. Stop halts planning, and the fade on stop silences the notes already planned past it.

#### Phrase 1's start, handed over

A session started without phrase 1 (a fresh Jam's, spec D456) does not know when phrase 1 will
sound when it starts: Jam's code decides it later, on a barline of the click. The transport
follows it:

- **`start({ tempo, clickForced, phraseOneStart })`.** `phraseOneStart` is `'count-in-end'` (the
  default: phrase 1 starts when the count-in ends, as before) or `'handed-over'`: phrase 1's start
  is unknown until `startPhraseOneAt` sets it. Until then `phraseStartsAt` throws for every phrase
  and `queuePhrase` throws too, rather than give the count-in's end.
- **`startPhraseOneAt(soundsAt)`** sets phrase 1's first beat on the click plan at `soundsAt`. From
  then on `phraseStartsAt(1)` is `soundsAt`, each later phrase starts whole phrases after it at the
  tempo map's tempos, `queuePhrase(1, …)` starts phrase 1's parts at `soundsAt`, and a later
  phrase's tempo change falls on its own, shifted, first beat. The beats up to phrase 1 stay at
  the starting tempo, as phrase 1 must be.
- **What it refuses.** It throws, leaving the session as it was, with no session running, in a
  session started with phrase 1 at the count-in's end, on a second call, and on a `soundsAt` that
  is not exactly a barline of the click plan at or after the count-in's end: a beat inside a
  measure, a time between beats, the count-in's own barline or a non-finite time. "Exactly" means
  equal to the click plan's `beatAt` for that barline, with no tolerance: Jam's capture computes
  its barlines with the same `createClickPlan(startAt, tempo)` and `beatAt`.
- **Who calls it.** The handle of a session started without phrase 1
  (`src/components/workspace/workspace-session-without-phrase-one.ts`) starts the transport with
  `phraseOneStart: 'handed-over'`, and on a `phrase-one` event calls `startPhraseOneAt(soundsAt)`
  and `forceClickUntil(soundsAt)` before the runner hears the event, so the engine learns of
  phrase 1 only once the transport knows its start. A `soundsAt` the transport refuses throws from
  the handle and never reaches the runner.

**How the session controller wires it.** Right after `start`, the session controller (see
[`docs/session-engine.md`](session-engine.md#the-session-controller)) queues phrase 1, the idle
phrase's parts as `phrasePartsOf` renders them, at the starting tempo. Then, on each `phrase-tempo`
output of the session engine (see [`docs/session-engine.md`](session-engine.md)), it queues that
phrase's number with the parts of the phrase its `phrase-ready` gave (a repeat included), rendered
the same way, at the tempo the engine fixed for it. A fresh Jam's phrase 1 is queued the same way
at the hand-over (`workspace-session-phrase-one-entry.ts`). The three calls render and queue
directly, with only `phrasePartsOf` between.
Phrase 1 gets neither output, which is why
it is queued at start. The engine fixes each later phrase's tempo at its deadline, the start of the
last measure of the phrase before, so it is queued a measure before it starts, well ahead of the
200 ms window.

### The voices

In a session the sound library was ready and set up for, the backing sounds on the library's bass
and chords voices (see [The sound library](#the-sound-library)). Otherwise it is synthesized from
oscillators and gains only: no sample, no audio file and no extra download. Its two sound roles'
entries in `SOUND_ROLE_VOICES` (`sound-roles.ts`, see [The guide playback](#the-guide-playback))
set this oscillator timbre and its levels, unchanged since v2.0:

- the bass is a triangle wave, each chord note a quieter sine wave;
- each note gets its own oscillator and its own envelope gain: it rises from silence in 5 ms,
  holds, then falls to near silence over the 40 ms before its end, and the oscillator stops at the
  end. A note attacked again on the same pitch is therefore heard again, and no note ends in a
  click;
- a note shorter than the rise plus the fall (45 ms), or a pitch that isn't a whole MIDI number
  from 0 to 127, is refused.

`npm run verify:boundaries` keeps every voice free of recorded sound: it rejects the decoding and
streaming calls of Web Audio anywhere in `src/`, and any audio or sample file in the build output
(see [`docs/testing.md`](testing.md#scripts)).

## The mix

The mix graph is built once, at unlock:

```
click route:         click-enable -> click-volume -> destination
count-in route:                      click-volume -> destination
backing route:       backing-enable -> backing-volume -> destination
melody-guide route:  melody-guide-enable -> melody-guide-volume -> destination
rhythm-guide route:  rhythm-guide-enable -> rhythm-guide-volume -> destination
<part> route:        <part>-enable -> <part>-volume -> destination   (thirds, counter-melody, fills, drums)
backing reverb send: backing-wet-enable -> backing-wet-volume -> reverb input
(counter-melody and fills have the same wet twins into the reverb input)
reverb:              reverb input -> (the library's convolver) -> reverb return -> destination
```

Each channel a library voice sends to the reverb from (the backing, the counter-melody and the
fills, read from the voices' data) has a **wet twin** of its two gains, feeding the one reverb
input. `setGain('<channel>-enable' | '<channel>-volume')` sets the dry gain and its wet twin alike,
so a channel's switch and volume govern its reverb too; the output's API is unchanged. The reverb
input goes nowhere until a session's first backing note finds the library set up and routes it
through the library's convolver into the reverb return.

The mix has eight **channels**, `click`, `backing`, `melody-guide`, `rhythm-guide` and the four
parts, `thirds`, `counter-melody`, `fills` and `drums` (`MIX_CHANNELS`), each with an on/off gain
`<channel>-enable` and a volume gain `<channel>-volume` (`MixGain`). The graph, `mixGains` and the
unlock's gain order are built channel by channel, and `audio-mix.ts` names each channel's fields in
one table, so a channel added later joins without reshaping the mix. Each session's sound enters
these routes through its own session bus (see [Stop](#stop)): the clicks into the click route or
the count-in route, the backing voices into the backing route, each guide and each part into its
own route.

- **On/off** is an enable gain of 1 or 0. **Volume** is a linear gain equal to the slider level: a
  placeholder mapping until listening tests settle a loudness curve.
- **Muting is a gain at zero,** never a suspended clock (v2.0 item 5). Muting and unmuting leave
  the audio clock's time untouched.
- **Every change applies at once.** A mix change sets its one gain at the current audio time,
  whether a session runs or not. Changes made before unlock are kept and applied at unlock.
- **Ranges and defaults are design tokens.** They come from ux-writer's `--mix-*` tokens in
  `src/styles/theme.css`, read at unlock at the latest. A missing or non-numeric token throws
  rather than guessing. The values are placeholders until the listening tests of ux Q31; the
  release gate needs the real ones.
- **The click is never silent.** The lowest click volume (`--mix-click-volume-min`, currently 0.2)
  must be above zero, which is checked when the tokens are read (v2.0 item 18). A click volume
  outside the range throws.
- **The player sets it in the score toolbar.** `MixControls` (`src/components/workspace/`) holds
  the `Backing`, `Click`, `Melody guide` and `Rhythm guide` toggles and the `Volume` popover's four
  sliders, whose step is the
  `--mix-volume-step` token (`readMixVolumeStep`, which throws on a missing or non-positive step).
  They call the transport's setters at Idle and during a session alike; the levels live in the
  transport, which starts from the saved mix, and each change is saved (each volume on its
  slider's release; during a session, at its end; see
  [Saving the player's settings](storage.md#saving-the-players-settings) and
  [The audio mix](phrase-workspace.md#the-audio-mix)).

## The guide playback

Two optional sounds play the phrase on the sheet while it is played, beside an unchanged backing
(master spec [C19](../specs/versions/v3/master-spec.md#c19-the-guide-playback)): the **melody
guide** plays the phrase's notes at concert pitch, the **rhythm guide** its rhythm on the chords'
roots. They are listening aids only: acknowledgement, timing, generation, saving and every export
ignore them (spec D494). They are built in five layers (`module_guide_playback_layers`), so a v4
sound library replaces only the last:

1. **The renderer**, `src/domain/backing/guide-renderer.ts`, pure: `renderGuide(timeline, harmony)`
   gives the melody guide's and the rhythm guide's notes in whole-note rationals. It reads ties and
   rests as acknowledgement's expected notes do: a fresh attack starts a note, a tie continuation
   lengthens it (across a barline too), a rest starts none. The rhythm guide takes the same starts
   and lengths, each on the root of the harmony event holding its start, in MIDI 60 to 71. A start
   no harmony event holds, or a malformed tie, throws a `GuideRenderError`.
2. **The placement**, `backing-track.ts`: the arranger turns the two guides into parts, and
   `scheduleParts` places each start and end at `beatAt(plan, firstBeat + position in beats)`, so
   any rational position (an offbeat eighth, a triplet) falls exactly through the tempo map and a
   note on a beat falls on that beat's click, as every part's does.
3. **The seam**, `audio-ports.ts`: the sound roles `bass`, `chord`, `melody-guide` and
   `rhythm-guide` (`BackingVoice` is the backing's two), each role's voice a data entry of
   `SOUND_ROLE_VOICES` (waveform, peak, attack, release, where the release sits, its mix channel).
   The bass's and chord's entries are the backing's envelopes as they were. The melody guide is a
   sine with a 600 ms release, the rhythm guide a triangle with a short, plucked 300 ms release;
   both rise in at most 5 ms and at most half the note. The values are set by ear and heard at the
   owner's v3.2 HG.
4. **The mix by channel** (see [The mix](#the-mix)).
5. **The sounding**, `web-audio-session-bus.ts`, the only layer that knows Web Audio: one
   `soundNote` turns any role's note into an oscillator and its envelope from the role's entry. A
   guide note holds to its written end, then its release starts there and its oscillator stops
   once the release is over, so it rings on into a rest after it (spec D493); no guide note has a
   shortest length (a sixteenth-note triplet at 240 BPM lasts about 42 ms).

How the transport plays them:

- **From the same call as the backing.** `queuePhrase` places both guides' notes, rendered by the
  arranger with the backing's right before the call, for
  every phrase, whatever the switches say, from phrase 1's first beat; nothing sounds before
  phrase 1 or outside a running session.
- **Sent only while switched on.** Each look-ahead window sends the bus only the notes of a guide
  switched on in the transport's mix; the others are dropped. A guide switched off has its enable
  gain set to 0 at once (notes still ringing fall silent) and gets no later note; switched on, it
  gets notes from the next window (within 0.2 s), so no note is caught half way. With both guides
  off no guide note reaches the bus, and a session's calls on the output are the ones it made
  before the guide existed, but for the guides' four gains set at unlock.
- **A same-pitch re-attack stays audible.** The bus remembers each guide's last note per pitch,
  across phrases. A guide note starting on the pitch of that guide's note still ringing fades the
  ringing one to silence over 15 ms from the new start, its oscillator stopping there.
- **The switches and volumes** are `setGuideOn(guide, on)` and `setGuideVolume(guide, level)`;
  `mix()` holds them as `melodyGuideOn`, `melodyGuideVolume`, `rhythmGuideOn` and
  `rhythmGuideVolume`. Both guides start off at first load (a default, not a token); their volume
  range and first-load levels are the `--mix-melody-guide-volume-{min,default}` and
  `--mix-rhythm-guide-volume-{min,default}` tokens, the maximum and step shared.

## The sound library

The v4 accompaniment sounds on a **sound library** of our own code: plain Web Audio, the pitched
voices from native nodes, the drums in one AudioWorklet, one shared convolution reverb, no
dependency and no recorded sound (master spec §9). The session bus sounds the backing on it when
the library was set up by phrase 1, and the four accompaniment parts on it alone (see
[The accompaniment parts](#the-accompaniment-parts)).

- **Loading.** The library is a lazy chunk, `src/audio/sound-library.ts`, reached only through the
  loader's dynamic `import()` (`sound-library-loader.ts`), started once the page is idle after its
  first paint; the service worker precaches it with the app's other JavaScript. The loader's state
  is `loading`, then `ready`, or `failed` for good when the import or a setup fails.
- **Setup at Start.** The app's one audio context is still created in the Start (or "Connect
  controller") click. As each session bus opens, the loader opens the session's view of the
  library; when the library is ready, that starts its setup on the context, once per context and
  never awaited: `soundLibrary.setUp(context)` adds the drum-kit worklet module, generates the
  reverb's impulse with `context.createBuffer` and builds the one convolver on it, then resolves
  the `SoundLibraryInstance`. The library creates no context, no `OfflineAudioContext` and no
  buffer source.
- **The latch.** The bus reads the session's view (`atPhraseOne()`) once, when it schedules the
  session's first backing note. If the setup has ended by then, every backing note of the session
  sounds on the library (bass on `bass`, chord notes on `chords`, their sends into the backing's
  wet fade) and the reverb input is routed through the library's reverb
  (`connectReverb(input, return)`, once per input). Otherwise (the library loading, failed, or its
  setup not ended) every backing note of the session sounds on its oscillators, as in v3.4. The
  notes' pitches and times are the same either way; the click and the two guides always keep their
  oscillators.
- **Voices as data.** Each library voice is one entry in `sound-roles.ts`, beside the oscillator
  entries: `LIBRARY_VOICES` (bass, chords, thirds, counter-melody, fills: the kind, `filtered`,
  `fm` or `am`, with its options, the peak, the envelope as `[attack, decay, sustain, release]`, the
  polyphony, the reverb send level and the mix channel) and `LIBRARY_DRUMS` (kick, snare, hi-hat:
  the kind, the peak, the 60 dB decay, the kick's pitch sweep, the mix channel). No setting reads
  them. The values are set by ear and tuned at the listening check.
- **The pitched voices** (`native-voices.ts`, in the lazy chunk) build each note from oscillators,
  gains and biquad filters: the bass a square through a low-pass falling from 700 Hz, dry; the
  chords FM at harmonicity 3 with a low index, up to 8 at once; the thirds AM, a 25 ms attack,
  quieter than the melody guide; the counter-melody a sawtooth through a 1.2 kHz low-pass, a 60 ms
  attack; the fills FM with a bright attack and a fast decay. Each note's envelope fits inside the
  note (`envelopeEvents`): silence at its start, the release over by its end, where every source
  stops; every node of the note is unhooked once it has ended, so the node count does not grow. A
  note over a voice's polyphony takes the oldest one's place, which fades out over 5 ms.
- **The worklet** (`src/audio/worklets/drum-kit.worklet.ts`) synthesizes the kick (a falling
  sine), the snare (seeded white noise) and the hi-hat (inharmonic squares, high-passed), each hit
  posted with its audio time and started on that exact sample frame (`drum-kit-dsp.ts`, plain
  functions a unit test renders). It is built as its own JavaScript file through Vite's
  `?worker&url` import, loaded from `'self'` (no security-policy change) and precached; the
  drum-kit node, `openDrumKit(destination, onFailure)`, takes hits and an end, and is unhooked
  once its processor has ended, or once the processor fails (its `processorerror` event), when
  `onFailure` is told.
- **The reverb** is one convolver per context, its impulse 1.5 s of seeded white noise falling by
  60 dB, fed by the chords, the counter-melody and the fills through their send levels. Its output
  reaches the reverb return through a gate of the library's own, which each session's end
  (`endSession`) shuts for the impulse's length, so that session's tail is never heard in the next.

## The accompaniment parts

The four **accompaniment parts**, Thirds, Counter-melody, Fills and Drums, play beside the backing
and the guides. Each is a mix channel of its own, with its switch and volume.

- **Queued with the phrase.** The caller has the arranger render all eight parts of the phrase
  once, at queue time, synchronously, and `queuePhrase` queues every one, on or off, so a part switched on mid-session needs no
  new render. None is queued before phrase 1, in a session started with phrase 1 or without it.
- **Sent only while switched on.** Each look-ahead window sends the bus the backing's notes always
  (its on/off gain mutes them) and a guide's or a part's notes only while its switch is on.
  `setPartOn(part, on)` and `setPartVolume(part, level)` set the part's gain at once, as a guide's
  do: switched off, its on/off gain goes to 0 at once, a ringing note included, and it is sent no
  further note; switched on, it is sent from the next window's notes, never a note already
  started. `mix()` holds them as `thirdsOn`, `thirdsVolume` and so on.
- **On the sound library alone.** The bus (`web-audio-part-sound.ts`) sounds a part's note on the
  library's voice for that part (the drums on the one drum kit it opens), through the part's own
  fade into its channel, and the counter-melody's and the fills' reverb sends through their wet
  fades. A part has no oscillator fallback: the bus asks the session's view of the library
  (`forParts()`) at every note, and sounds the note only once the library's setup on the
  session's context has ended at or before the note's phrase start (`since`). While the library
  loads, while its setup runs, and once it has failed, the note is dropped. A library ready
  mid-session therefore lets the parts join at the first phrase start after its setup, while the
  backing, latched at phrase 1, stays on its oscillators for the session.
- **Failed parts.** A part whose note throws on the library, or whose sound fails later (the drum
  kit's processor failing, which the library tells through the callback that came with the part's
  note), is reported (`reportFailure`) and sent nothing more in the session. The bus's `failedParts()` gives those parts, or all four while the
  library has failed; the transport's `failedParts()` reads it from the last session started,
  running or ended. At every end, the session controller records the parts on as the mix's
  switches less those failed parts (`accompanimentAtEnd` in
  `src/components/workspace/session-end-parts.ts`), so a part that could not sound is kept off; the
  player's switch, and their saved mix, are left as they were.
- **The notes as heard.** `schedulePartNote` returns whether the note sounded, and the running
  session keeps the notes that did. `heardPartNotes()` gives them to the interface, the source of
  the parts' playing lights (see [The playhead](#the-playhead)).

## Stop

Every session opens a fresh **session bus**: nine fade gains, one per click route, one for the
backing, one per guide and one per part, and a wet fade for each reverb send (the backing's, the
counter-melody's and the fills'). On stop the bus fades them all, and the reverb's return, to
silence over `STOP_FADE_SECONDS` (0.1 s, the rule's "about 100 ms"), ends the session on the
library it used, if any, at the fade's end (`endSession`: the parts' drum kit ends, and the
library's reverb gate shuts until the impulse's length has passed), and the scheduler halts, so
the fade cuts every library voice and the reverb's tail with the rest. Sound already planned past
the fade goes through the faded bus and stays silent, guide notes still ringing included, and the
next session gets a fresh bus that the fade never touched; opening it sets the reverb return back
to full level at that moment, while the library's gate keeps the previous session's tail out
until it has died out (a session started within 1.5 s of a Stop has no reverb until then). `stop`
returns `fadeEndsAt`, when the fade reaches silence.

A hidden tab ends the session exactly like Stop. The session controller detects it through its
page-visibility port (see [Ends](session-engine.md#ends)).

## Interruption

The app never stops the audio clock itself, but the browser can: a device change or an operating
system interruption takes the context out of its running state. The output reports it through
`onInterrupted`; the transport then halts the running session and tells its own listeners. The
session controller, which listens from its first start, then ends the session at once, with the
engine's cause `stop`: for the player it is the same as Stop (see
[Ends](session-engine.md#ends)).

**Known limit:** resuming the audio after such an interruption is not built. Nothing asks the
browser to run the context again, so a later session may stay silent.

## The playhead

`outputLatency()` gives the seconds between a sound's scheduled time and the moment it leaves the
speakers. The playhead uses it to follow what is heard, not what is scheduled: v2.0 item 6 asks
for it to stay within 20 ms of the actual audio output.

The session's rolling display (see
[The rolling display](session-engine.md#the-rolling-display)) reads the playhead once per
animation frame, on **heard time**, `now() - outputLatency()`, and finds the measure that time
falls in from each phrase's start and its own tempo: barline k of phrase n at
`phraseStartsAt(n) + k × 240 / tempo`, with phrase n's tempo. Exactly at a barline the playhead is
on the new measure.
The band (`rect.playhead-band`) moves only when the measure changes, in one step with no
transition, so it lags the heard barline by at most one frame (about 17 ms at 60 frames per
second) plus the time to draw it. The scheduler and the engine's deadlines keep reading `now()`
itself; only the display and the parts' heard notes subtract the latency.

### The parts' heard notes

The parts' playing lights read the same heard time. `heardPartNotes()` returns
`{ heardAt, notes }`: `heardAt` is `now() - outputLatency()`, read as the playhead reads it, and
`notes` are the running session's part notes the bus sounded and not over at `heardAt` (their
`until` not before it), in time order, each with its part and its start and end on the audio clock
(`at`, `until`). A note planned but not started yet is included, so a reader can tell what comes
next. A part is lit while one of its notes has `at <= heardAt <= until`.

- **Only what sounded.** A note the bus dropped (the library not set up for its phrase, failed, or
  its part failed) never shows, so a light never claims a sound the player did not hear.
- **A switch-off empties at once.** The notes of a part switched off are left out from the switch
  on, notes still ringing included, so its light goes dark at once; switched on again, its notes
  still to be heard show again, as its gain lets them sound again.
- **Nothing outside a session.** No note shows before phrase 1, nor with no session running: before
  any, after Stop or after an interruption.
- **The notes over are forgotten** at each reading, so the list stays short.

The hold that keeps a light from flickering between notes close together belongs to the lights,
not to the transport: it reads the notes, never a single on/off answer. It counts one beat at the
reading's tempo from the end of the part's last heard note (its `until`), not from the last frame
that saw the note sounding, so a light goes dark as late as it comes on: by up to one frame after
the heard moment, never before it. The lights remember the notes seen ahead and not started yet,
so a note that starts and ends between two frames still counts its end once a frame passes its
start.

How close the band lands in practice is measured in real Chromium, on the real `AudioContext`
through the workspace harness: the moment the band moves at each barline is compared with that
barline's heard time, mapped to `performance.now()` through `clockAnchor()` (below). The figures,
with the machine and the date, are recorded in
[Rolling display (chunk 16)](generation-latency.md#rolling-display-chunk-16).

## The clock anchor

A MIDI note arrives stamped on the page's `performance.now()` timeline, in milliseconds, not on
the audio clock. `anchor()` on the clock, exposed by the transport as `clockAnchor()`, gives one
simultaneous reading of both: a `ClockAnchor`, an audio time and the `performance.now()` time it
corresponds to. `clockAnchor()` throws before unlock, like `now()`.

- **While the context runs,** the Web Audio output reads `getOutputTimestamp()`, the frame heard at
  a given `performance.now()` time, and adds `outputLatency()`. The anchor is therefore on the
  timeline the clicks, the backing and the playhead are scheduled on.
- **While the audio clock stands still** (the context not running, or its output timestamp still
  at 0), the anchor is `currentTime` at the page's `performance.now()`, which
  `createWebAudioOutput` takes as an injected function.
- **A running context reporting a timestamp that isn't a finite time** throws.

`src/midi/` maps every MIDI timestamp through a fresh anchor. See
[`docs/midi-input.md`](midi-input.md#the-audio-clock) for the mapping, and why the output latency
added here is taken off only once, later.

## How it's tested

Unit tests drive the transport through its ports: a fake audio clock advanced by hand, a fake
wake timer and a fake output that records every gain, click, backing note and fade with its time.
The Web Audio adapters are tested against a recording fake context. The backing renderer is tested
on hand-built harmony and on real planner harmony in every collection, one- and two-chord
measures included, with every pitch class checked against the harmony event it plays under. On
the fake clock, eight bars of backing at 60, 120 and 240 BPM land exactly on the clicks, muting
changes no scheduled time, and the backing plays only from the count-in's end until stop. The
parts are tested on the same fake: every part's notes at their audio times through the tempo map,
the switches, no note before phrase 1, the heard notes against heard time, and the failed parts;
the bus's part sound against a recording fake library. The workspace harness injects the fake
clock and output through its `audio` seams, and real-Chromium tests play a count-in, a short
backing and the parts on the real `AudioContext` and the real library. See
[`docs/testing.md`](testing.md) for how to drive them.

## What later chunks add

- **Chunk 15 (built):** the `Start session` click's call to `unlock()`, the session runner's `now`
  reading `WorkspaceSession.audio.now`, the count-in display, the mix controls in the score toolbar
  (see [The audio mix](phrase-workspace.md#the-audio-mix)), hidden-tab detection, the end on an
  interruption, and the phrase queue calls, now `queuePhrase` (see
  [How the session controller wires it](#the-transport-api)).
- **Chunk 13 (built):** the `controller-status` click's call to `unlock()` (the
  `Connect controller` button or a badge other than the connected one).
- **Chunk 16 (built):** the playhead, read once per frame on heard time, `now()` minus
  `outputLatency()` (see [The playhead](#the-playhead)).
- **Chunk 17 (built):** played notes placed on the audio clock through `clockAnchor()` (chunk 12
  built the mapping, see [`docs/midi-input.md`](midi-input.md)) and read by a session, whose MIDI
  timers run on the audio clock (see
  [The session controller's MIDI side](session-engine.md#the-session-controllers-midi-side)).
- **v3.2 chunk 40 (built):** the guide playback (see [The guide playback](#the-guide-playback)).
- **Chunk 20 (built):** the MIDI export's backing track, from `renderBacking` for each recorded
  phrase's harmony, so the file and the audio play the same notes (see
  [The file](export.md#the-file)).
- **v4.0 chunk 7 (built):** the accompaniment parts played (see
  [The accompaniment parts](#the-accompaniment-parts)): every part queued from the arranger, sent
  by its switch, sounded on the sound library, its failures kept off at the end, and its heard
  notes for the playing lights (see [The parts' heard notes](#the-parts-heard-notes)).
- **v4.0 chunk 9:** the parts' playing lights, drawn from `heardPartNotes()`, with their hold
  against flicker.
- **v4.0 chunk 11a:** the lights' hold counted from the end of the last heard note, not the last
  frame that saw it (a light went dark up to a frame early).

## Choices made while building it

- **Clicks are scheduled whatever the click switch says.** The click-enable gain mutes them. A
  click turned on mid-session is then heard from the next beat, with nothing to re-plan.
- **The mix design is read on first use** (at unlock, or the first mix reading or change before
  it), not when the transport is built, so the stylesheet has loaded by then.
- **`unlock()` is idempotent.** A second click that unlocks does nothing, so Start after "Connect
  controller" keeps the same context.
- **One scheduler for the transport's lifetime,** created at the first `start` and reused. Its
  wake-up timer, and so its Worker, is created once.

The backing's choices were made in chunk 11 and await the owner's acceptance:

- **A "four-beat harmony event" is read as a full measure under one chord.** So a chord held over
  two measures gets root then fifth in each measure, not once over the eight beats.
- **Chords are attacked on each chord change and each downbeat only,** never again on beat 3.
  This follows O57's wording; the atom's "re-attacked in the same way" is looser.
- **The chord voicing is the highest close-position stack whose top note is at or below E4.** The
  inversion therefore varies with the chord, and the chord's top note always lies between F3 and
  E4.
- **The bass fifth is taken in the same octave band as the root** (MIDI 36 to 47), so it can sit
  below the root.
- **Each note is held for its whole segment,** with a short release before the next attack. The
  timbre and the levels are placeholders.
- **The transport API.** Phrases are queued in order from 1, a late queue throws, and a phrase
  never queued stays silent until the next queue call throws. The renderer lives in
  `src/domain/backing/`, outside `src/audio/`, so the MIDI export can reuse it.
- **The backing is scheduled whatever the backing switch says,** like the click: the
  backing-enable gain mutes it, so switching it on mid-session needs nothing re-planned.
- **`verify:boundaries` gained two explicit rules:** no audio or sample file in `dist/`, and no
  `decodeAudioData`, `createBufferSource`, `createMediaElementSource` or `new AudioBuffer` in
  `src/`.

Still open for the v2.0 gate: O57's listening test (the voicing, the register, the attack pattern
and the timbre), and ux Q31 (the backing volume's range and default, and the linear
volume-to-gain mapping).
