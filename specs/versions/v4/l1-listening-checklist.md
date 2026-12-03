# v4.0 listening check (gate L1): the owner's sheet

Status: draft v1 (2026-12-03), for [gate L1](build-plan.md#gates) of the v4.0 build plan.

This sheet takes you through the listening check one step at a time, at the laptop with
headphones or good speakers, in about 25 minutes. For each item it says how to make the app play
it, what to listen for, what the value is today and what "wrong" would sound like. Write your
verdict on the blank line: "fine", or what you would change ("quieter", "less echo", "too
high"). You don't need numbers: `spec-writer` turns each verdict into a decision and chunk 11b
builds it. If an item sounds fine, leave it as it is; nothing changes then.

Words from the [lexicon](../../../docs/music/lexicon.md) are defined in passing, the first time
they appear.

## 0. Set up (3 min)

1. In the project, run `npm run build`, then `npm run preview -- --port 4180`, and open
   `http://localhost:4180` in Chrome on the laptop. No MIDI keyboard is needed: you only listen.
   Without a keyboard the session plays its phrases and nothing is marked as played.
2. In **Shape the next phrase**, Foundation group: **Tempo** 100, **Instrument profile** C
   keyboard, **Harmonic motion** Gentle diatonic. Melodic shape group: **Register** Middle.
3. The mix sits in the score's toolbar. Row 1: `Backing`, `Click`, `Melody guide`, `Rhythm guide`.
   Row 2: the four parts, `Thirds`, `Counter-melody`, `Fills`, `Drums`, each with a small light
   that is lit while the part plays, then the `Volume` button (eight sliders). All of these can be
   changed while a session plays.
4. To start and stop: the `Start session` / `Stop` button in the score header. A session of a
   minute or two is enough for each step; stop and start again whenever you like.

Default state when you open the app: `Backing` and `Click` on, both guides off, all four parts off.

## 1. Each sound on its own (10 min)

**Timbre** means the colour of a sound, what makes a piano and a flute sound different on the same
note. For each step, switch on only what the step says. Every other switch stays off, the click
included, unless the step says otherwise. The sounds are built in the app, with no recordings.

| #   | Switch on                                   | Today's sound                                                                                                                                                                                   | Listen for                                                                                                                             | Wrong would sound like                                                                                                       |
| --- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | `Backing`                                   | The **backing** (the music that supports the phrase) has two sounds. The bass: a soft, rounded buzz, one low note at a time, dry (no echo).                                                     | The bass notes are clear and low, but not boomy. Each note darkens slightly just after it starts.                                      | Muddy: low notes blur into a rumble. Buzzy: harsh, like a cheap alarm. Too quiet: you feel it more than you hear it.         |
| 1.2 | `Backing`                                   | The chords: an electric piano. A **chord** is three or more notes sounding together. It has a little echo (reverb).                                                                             | The chords sit behind the bass and are easy to hear as "one sound made of several notes".                                              | Too bright or "bell-like", standing out more than the bass. Too much echo: the chords smear into each other.                 |
| 1.3 | `Click`                                     | A short high beep: higher on the first beat of each measure, lower on the others.                                                                                                               | You can tell beat 1 from the rest without effort.                                                                                      | Piercing or tiring after a minute.                                                                                           |
| 1.4 | `Backing`, `Melody guide`                   | The melody guide (the phrase's own notes, so you can hear what to play): a pure, soft whistle-like tone, unchanged since v3.4.                                                                  | Reference only: the parts below must stay easy to tell apart from it.                                                                  | Nothing to change here unless a part sounds too much like it.                                                                |
| 1.5 | `Backing`, `Melody guide`, `Thirds`         | **Thirds**: a second voice playing along with some of the phrase's notes, a third or a sixth lower, so they sound fuller. A soft, slightly wobbly tone, quick start, dry.                       | Some phrase notes (on beats 1 and 3, or long ones) get a lower "twin" that blends with them. The `Thirds` light is lit while it plays. | The twin is louder than the guide. It sounds like a second melody fighting the first. It is so soft you can't tell it is on. |
| 1.6 | `Backing`, `Melody guide`, `Counter-melody` | **Counter-melody**: a second, slower tune above or below the phrase. It moves where the phrase holds a note and holds where the phrase moves. A soft, slow-starting reedy tone, with some echo. | A calm line that answers the phrase rather than copying it.                                                                            | Too buzzy or nasal. Too much echo, so it is vague. It swallows the guide.                                                    |
| 1.7 | `Backing`, `Melody guide`, `Fills`          | **Fills**: short answers in the phrase's written rests (its silences). A mallet sound, like a soft marimba or vibraphone, with some echo.                                                       | Short groups of notes only where the phrase is silent.                                                                                 | Clangy or metallic. Fills that keep ringing into the next phrase note.                                                       |
| 1.8 | `Drums`                                     | **Drums**: a simple beat with kick (low thump), snare (a noisy "tss" on the backbeat) and hi-hat (a tiny tick), the same in every measure. Dry.                                                 | A steady groove, the kick felt more than heard.                                                                                        | Kick too boomy. Snare like static. Hi-hat inaudible or too sharp.                                                            |

Verdicts:

- 1.1 bass: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 1.2 chords: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 1.3 click: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 1.5 Thirds: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 1.6 Counter-melody: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 1.7 Fills: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 1.8 Drums (kick, snare, hi-hat each): \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## 2. Everything together: the default volumes (4 min)

Switch everything on: `Backing`, `Click`, `Melody guide`, all four parts. Tempo 100, then 180. Open
`Volume` and leave the sliders where they are: these are the starting values a new player gets.

| Slider         | Today (0 is silent, 1 is full) |
| -------------- | ------------------------------ |
| Backing        | 0.8                            |
| Click          | 0.8 (can't go below 0.2)       |
| Melody guide   | 0.8                            |
| Rhythm guide   | 0.6                            |
| Thirds         | 0.5                            |
| Counter-melody | 0.5                            |
| Fills          | 0.6                            |
| Drums          | 0.6                            |

Listen for: the melody guide stays the clearest thing, the backing and drums carry it, and the
three other parts are heard but sit behind. Wrong would be: one part jumping out (too loud), the
whole mix sounding crowded and blurred (muddy, often too many low sounds or too much echo), or a
part you can't find even with its light lit (too quiet). If a slider position sounds better,
note it as a number: "Fills 0.45".

- Verdict / what to change: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## 3. How high and low the parts reach (5 min)

These are the numbers of spec D598 and the chords' top. Notes are named with the octave number:
**C4** is middle C, **C3** the C an octave below it, **E4** the E just above middle C.

| #   | Set up                                                                  | Today's value                                                                                                                                                                                             | Listen for                                                                                      | Wrong would sound like                                                                                                         |
| --- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 3.1 | `Backing` only, Register Middle, then High                              | **The chords' top**: the highest chord note is at most E4.                                                                                                                                                | The chords stay below the phrase and the guide, not in the same place.                          | Too high: the chords' top notes tangle with the guide's notes, and it gets hard to hear which is the phrase. Then say "lower". |
| 3.2 | `Backing`, `Melody guide`, `Thirds`, Register Low                       | **The floor**: no part goes below C3. Thirds skips a note rather than go lower.                                                                                                                           | Low Thirds notes stay clear, not grumbling.                                                     | Muddy: the twin below a low phrase note turns into a dull rumble. Then say "raise the floor".                                  |
| 3.3 | `Backing`, `Melody guide`, `Counter-melody`, Register Middle, then High | **The Counter-melody's lane** (its own band of notes, beside the phrase's window): from 3 to 15 half steps (a half step is the next key on a piano) above the window in Low and Middle, below it in High. | The Counter-melody is clearly apart from the phrase, neither crowding it nor floating far away. | Too close: the two lines bump into each other. Too far: the Counter-melody sounds unrelated, thin and high, or boomy and low.  |
| 3.4 | `Drums`, Tempo 100                                                      | **Velocities** (how hard each note is struck, 1 to 127): kick 100, snare 90, hi-hat 70 on the beat and 50 between beats.                                                                                  | The kick and snare are firm, the hi-hat lighter, the off-beat hi-hats lighter still (a lilt).   | A flat, machine-gun beat (no lilt), or a hi-hat as loud as the snare.                                                          |

The other parts' velocities (64) don't change their sound in the app; they only show in the MIDI
export, so they need no listening.

- 3.1 chords' top: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 3.2 floor: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 3.3 lane: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 3.4 drum velocities: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## 4. Three things the test runs found (spec D605) (4 min)

These are behaviours the rules produce on purpose, but nobody has heard them yet. For each, say
whether it is fine or bothers you.

| #   | Set up                                                                                                                                                                                                       | What happens                                                                                                                                                                                                                                 | Question                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 4.1 | Optional, only if it is quick to set up: a "My instrument" for a baritone sax in the Instrument profile selector (written range 50 to 76, sounding 14 half steps lower). Register High, `Counter-melody` on. | **No Counter-melody at all.** In the High window the lane sits below the phrase, and on a low instrument all of it falls under the floor, so the part stays silent, its light dark, for the whole session. No built-in instrument does this. | Is a silent part acceptable there, or should it move above the phrase instead? |
| 4.2 | C keyboard (or tenor sax), Register Low, `Melody guide` and `Thirds` on.                                                                                                                                     | **Low notes without their twin.** For the lowest phrase notes, both the third and the sixth below would go under the floor (C3), so Thirds leaves them alone.                                                                                | Do you notice the twin missing on low notes, and does it bother you?           |
| 4.3 | `Melody guide` and `Fills` on, any instrument. In the Shape panel, set **Silence density** to Breath-heavy to get longer rests.                                                                              | **Short fills.** Most fills are 1 to 3 notes; a rest of one beat gets a single short note.                                                                                                                                                   | Are fills too short to be heard as an answer, or is this right?                |

- 4.1: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 4.2: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 4.3: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## 5. The echo and the sound choices made during the build (3 min)

The **reverb** is the app's one echo effect, like a small room: 1.5 seconds long, shared by the
chords, the Counter-melody and the Fills. Chunk 6 made three choices about how sounds behave that
nobody has listened to yet.

| #   | Set up                                                                                         | Today                                                                                                                                                                      | Listen for                                                                                            |
| --- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 5.1 | Everything on, then switch `Counter-melody` off and on, and move its slider, during a session. | Each part's echo follows that part's own switch and slider: switching a part off silences its echo too.                                                                    | No echo left hanging from a part you switched off.                                                    |
| 5.2 | Everything on, press `Stop`, listen, then `Start session` again within a second.               | At Stop the echo fades out instead of ringing on. For 1.5 s after Stop the echo stays muted, so a very quick restart begins without echo for a moment, then it comes back. | Stop sounds clean, not chopped off. The quick restart's first moment without echo doesn't bother you. |
| 5.3 | `Backing` on, Harmonic motion Active diatonic, Seventh chords at its fullest level, Tempo 200. | When a sound would have to play more notes at once than it allows, its oldest note is faded out in 5 ms to make room.                                                      | No clicks or notes cut off oddly when the chords change quickly.                                      |

- 5.1: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 5.2: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- 5.3: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- Reverb amount overall (more, less, fine): \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## When you are done

Send the filled lines back as they are; short words are enough. Each "change" becomes a decision
in [`specs/decisions.md`](../../decisions.md) and is built in chunk 11b (wave 5). If every line
says "fine", chunk 11b is dropped and the release gate follows.
