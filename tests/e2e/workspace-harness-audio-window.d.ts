/**
 * The workspace harness's audio and sound-library types, an ambient part of the published
 * `window.__workspaceHarness` API declared in ./workspace-harness-window.d.ts: the audio modes, the
 * events the audio recorder logs, the mix, the parts and the `audio` and `soundLibrary` APIs. Like
 * that file it is a script file with no imports, so both the application and the e2e TypeScript
 * projects can include it directly.
 */

/** Where the harness's audio runs: the fake audio rig (the default) or `?audio=real`. */
type WorkspaceHarnessAudioMode = 'fake' | 'real'

/**
 * The harness's fake sound-library chunk, chosen with `?soundLibrary=`: `ready` (the default),
 * `loading`, `failed` or `setup-fails`.
 */
type WorkspaceHarnessSoundLibraryMode = 'ready' | 'loading' | 'failed' | 'setup-fails'

/** One note the real sound library was asked to play: its voice, its pitch and its times. */
interface WorkspaceHarnessLibraryNote {
  readonly voice: 'bass' | 'chords' | 'thirds' | 'counter-melody' | 'fills'
  readonly pitch: number
  readonly at: number
  readonly until: number
}

/**
 * The page's sound-library loader, on the chunk the URL chose: with `?audio=real`, the `ready`
 * mode's chunk (and the `loading` mode's, once loaded) is the real library, its notes recorded;
 * otherwise a fake one.
 */
interface WorkspaceHarnessSoundLibraryApi {
  mode: () => WorkspaceHarnessSoundLibraryMode
  /** The loader's state now. */
  state: () => 'loading' | 'ready' | 'failed'
  /** In `loading` mode, let the chunk load (setups then end at once); throws in another mode. */
  finishLoading: () => void
  /** The message of every failure the loader reported, in order. */
  failures: () => readonly string[]
  /** Every note the real library was asked to play, in order; empty on a fake chunk. */
  libraryNotes: () => readonly WorkspaceHarnessLibraryNote[]
  /**
   * Every accompaniment part's note the real library was asked to play, in order, a note it
   * threw on included; empty on a fake chunk.
   */
  libraryPartNotes: () => readonly WorkspaceHarnessLibraryPartNote[]
  /** Every end of a drum kit the real library was asked for: the audio time it ends at. */
  drumKitEnds: () => readonly number[]
  /**
   * Make the real library's instances throw on every note of `part` from now on, as a part whose
   * sounds fail would; throws on a fake chunk.
   */
  failPart: (part: WorkspaceHarnessPartVoice) => void
}

/** One accompaniment part (src/domain/backing/accompaniment-part.ts's `PartVoice`). */
type WorkspaceHarnessPartVoice = 'thirds' | 'counter-melody' | 'fills' | 'drums'

/** One accompaniment part's note the real library was asked to play: its part and its times. */
interface WorkspaceHarnessLibraryPartNote {
  readonly voice: WorkspaceHarnessPartVoice
  readonly at: number
  readonly until: number
  readonly phraseAt: number
}

/** A started session's timeline on the audio clock, in seconds. */
interface WorkspaceHarnessAudioTimeline {
  readonly startAt: number
  readonly countInEndsAt: number
}

/** One mix channel (src/audio/audio-ports.ts's `MixChannel`). */
type WorkspaceHarnessMixChannel =
  | 'click'
  | 'backing'
  | 'melody-guide'
  | 'rhythm-guide'
  | 'thirds'
  | 'counter-melody'
  | 'fills'
  | 'drums'

/** One mix gain stage (src/audio/audio-ports.ts's `MixGain`). */
type WorkspaceHarnessMixGain =
  `${WorkspaceHarnessMixChannel}-enable` | `${WorkspaceHarnessMixChannel}-volume`

/**
 * One call the transport made on its audio output, as the recorder logged it (the shape of
 * tests/unit/audio/fake-audio.ts's `FakeAudioEvent`). `scheduledAt` is the audio clock's time at
 * the call; buses are numbered from 1 in opening order.
 */
type WorkspaceHarnessAudioEvent =
  | {
      readonly kind: 'click'
      readonly bus: number
      readonly at: number
      readonly accent: boolean
      readonly route: 'count-in' | 'click'
      readonly scheduledAt: number
    }
  | {
      readonly kind: 'backing'
      readonly bus: number
      readonly voice: 'bass' | 'chord'
      readonly pitch: number
      readonly at: number
      readonly until: number
      readonly scheduledAt: number
    }
  | {
      readonly kind: 'guide'
      readonly bus: number
      readonly role: WorkspaceHarnessGuideRole
      readonly pitch: number
      readonly at: number
      readonly until: number
      readonly scheduledAt: number
    }
  | {
      readonly kind: 'part'
      readonly bus: number
      readonly voice: WorkspaceHarnessPartVoice
      readonly sound: WorkspaceHarnessPartSound
      readonly velocity: number
      readonly at: number
      readonly until: number
      readonly phraseAt: number
      /** Whether the bus said the note sounded (on the fake rig, every note sent does). */
      readonly sounded: boolean
      readonly scheduledAt: number
    }
  | {
      readonly kind: 'gain'
      readonly gain: WorkspaceHarnessMixGain
      readonly value: number
      readonly at: number
      readonly scheduledAt: number
    }
  | {
      readonly kind: 'fade'
      readonly bus: number
      readonly at: number
      readonly duration: number
      readonly scheduledAt: number
    }
  | { readonly kind: 'open-bus'; readonly bus: number; readonly scheduledAt: number }
  | {
      readonly kind: 'force-click'
      readonly bus: number
      readonly until: number
      readonly scheduledAt: number
    }

/** One part note's sound (src/domain/backing/accompaniment-part.ts's `PartSound`). */
type WorkspaceHarnessPartSound =
  | { readonly kind: 'pitch'; readonly pitch: number }
  | { readonly kind: 'drum'; readonly drum: 'kick' | 'snare' | 'closed-hi-hat' }

/** A scheduled accompaniment part's note, as recorded. */
type WorkspaceHarnessPartNote = Extract<WorkspaceHarnessAudioEvent, { kind: 'part' }>

/**
 * One accompaniment part of the shown phrase as the arranger renders it: its notes, each start
 * and length a whole-note fraction from the phrase's first beat.
 */
interface WorkspaceHarnessArrangedPart {
  readonly voice: WorkspaceHarnessPartVoice
  readonly notes: readonly {
    readonly start: { readonly numerator: number; readonly denominator: number }
    readonly duration: { readonly numerator: number; readonly denominator: number }
    readonly sound: WorkspaceHarnessPartSound
    readonly velocity: number
  }[]
}

/** The parts' notes as heard (src/audio/audio-transport.ts's `HeardPartNotes`). */
interface WorkspaceHarnessHeardPartNotes {
  readonly heardAt: number
  readonly notes: readonly {
    readonly voice: WorkspaceHarnessPartVoice
    readonly at: number
    readonly until: number
  }[]
}

/** A click that sounds, with the click-volume gain it sounds at. */
type WorkspaceHarnessAudibleClick = Extract<WorkspaceHarnessAudioEvent, { kind: 'click' }> & {
  readonly gain: number
}

/** A scheduled backing note, as recorded. */
type WorkspaceHarnessBackingNote = Extract<WorkspaceHarnessAudioEvent, { kind: 'backing' }>

/** A backing note that sounds, with the backing-volume gain it sounds at. */
type WorkspaceHarnessAudibleBackingNote = WorkspaceHarnessBackingNote & { readonly gain: number }

/** One guide (src/audio/audio-ports.ts's `GuideRole`). */
type WorkspaceHarnessGuideRole = 'melody-guide' | 'rhythm-guide'

/** A scheduled guide note, as recorded. */
type WorkspaceHarnessGuideNote = Extract<WorkspaceHarnessAudioEvent, { kind: 'guide' }>

/** A guide note that starts sounding, with its guide's volume gain it sounds at. */
type WorkspaceHarnessAudibleGuideNote = WorkspaceHarnessGuideNote & { readonly gain: number }

/**
 * One harmony event of the shown phrase, as `queueBacking` queued it: where it starts in the
 * phrase (bar 0-3, beat 0 or 2), how many beats it lasts, and its triad's three pitch classes
 * (0-11, root first).
 */
interface WorkspaceHarnessQueuedHarmonyEvent {
  readonly barIndex: number
  readonly startBeat: number
  readonly durationBeats: number
  readonly pitchClasses: readonly [number, number, number]
}

/** The mix's first-load levels and volume range, read from the `--mix-*` design tokens. */
interface WorkspaceHarnessMixDesign {
  readonly defaults: {
    readonly clickOn: boolean
    readonly clickVolume: number
    readonly backingOn: boolean
    readonly backingVolume: number
    readonly melodyGuideOn: boolean
    readonly melodyGuideVolume: number
    readonly rhythmGuideOn: boolean
    readonly rhythmGuideVolume: number
    readonly thirdsOn: boolean
    readonly thirdsVolume: number
    readonly counterMelodyOn: boolean
    readonly counterMelodyVolume: number
    readonly fillsOn: boolean
    readonly fillsVolume: number
    readonly drumsOn: boolean
    readonly drumsVolume: number
  }
  readonly range: {
    readonly clickVolumeMin: number
    readonly backingVolumeMin: number
    readonly melodyGuideVolumeMin: number
    readonly rhythmGuideVolumeMin: number
    readonly thirdsVolumeMin: number
    readonly counterMelodyVolumeMin: number
    readonly fillsVolumeMin: number
    readonly drumsVolumeMin: number
    readonly volumeMax: number
  }
}

/**
 * The harness's audio transport. A session starts only from a click on the harness's
 * "Start audio (harness)" button, at the tempo `armStart` set; every value returned is plain JSON.
 */
interface WorkspaceHarnessAudioApi {
  mode: () => WorkspaceHarnessAudioMode
  /** Set the tempo the next Start audio click starts at. One shot; an unarmed click throws. */
  armStart: (options: { readonly tempo: number }) => void
  /** The latest started session's timeline, or null before the first Start audio click. */
  timeline: () => WorkspaceHarnessAudioTimeline | null
  isUnlocked: () => boolean
  isRunning: () => boolean
  /** The audio clock's time. Throws before the first Start audio click. */
  now: () => number
  /** The output's latency in seconds, as the playhead reads it. Throws before unlock. */
  outputLatency: () => number
  /**
   * One simultaneous reading of the audio clock and performance.now() (the transport's
   * `clockAnchor()`): `audioTime` on the scheduling timeline, in seconds, and the
   * `performanceTimeMs` it corresponds to. Throws before unlock.
   */
  clockAnchor: () => { readonly audioTime: number; readonly performanceTimeMs: number }
  /** When the running session's phrase `phraseNumber` (from 1) starts; throws with none running. */
  phraseStartsAt: (phraseNumber: number) => number
  /** Move the fake audio clock forward in 25 ms wake steps. Throws in real mode. */
  advance: (seconds: number) => void
  /** Every recorded call on the audio output, in call order. */
  events: () => readonly WorkspaceHarnessAudioEvent[]
  /** The recorded clicks that sound, with the gain they sound at. */
  audibleClicks: () => readonly WorkspaceHarnessAudibleClick[]
  /**
   * Queue the running session's phrase `phraseNumber` (1, 2, 3… in order) as the phrase the
   * workspace currently shows (its timeline, harmony, window, scale and seed), through the
   * transport's own `queuePhrase` at the tempo the last session started at, and return that
   * harmony. Throws with no phrase shown or no session ever started, and whenever the transport's
   * `queuePhrase` throws (no session, out of order, too late).
   */
  queueBacking: (phraseNumber: number) => readonly WorkspaceHarnessQueuedHarmonyEvent[]
  /** Every scheduled backing note, in call order. */
  backingNotes: () => readonly WorkspaceHarnessBackingNote[]
  /** The recorded backing notes that sound, with the gain they sound at. */
  audibleBacking: () => readonly WorkspaceHarnessAudibleBackingNote[]
  /** The transport's mix now: each channel's switch and volume. */
  mix: () => WorkspaceHarnessMixDesign['defaults']
  setClickOn: (on: boolean) => void
  setClickVolume: (level: number) => void
  setBackingOn: (on: boolean) => void
  setBackingVolume: (level: number) => void
  /**
   * Every scheduled guide note, in call order: the notes `queueBacking` queued from the shown
   * phrase, sent only while their guide is on.
   */
  guideNotes: () => readonly WorkspaceHarnessGuideNote[]
  /** The recorded guide notes that start sounding, with the gain they sound at. */
  audibleGuide: () => readonly WorkspaceHarnessAudibleGuideNote[]
  /** Switch one guide on or off, as its toolbar toggle does. */
  setGuideOn: (guide: WorkspaceHarnessGuideRole, on: boolean) => void
  /** Set one guide's volume; throws on a level outside its range. */
  setGuideVolume: (guide: WorkspaceHarnessGuideRole, level: number) => void
  /** Switch one accompaniment part on or off, through the transport's `setPartOn`. */
  setPartOn: (part: WorkspaceHarnessPartVoice, on: boolean) => void
  /** Every accompaniment part's note sent to a bus, in call order, with whether it sounded. */
  partNotes: () => readonly WorkspaceHarnessPartNote[]
  /** The transport's `heardPartNotes()`: the parts' notes as heard now. Throws before unlock. */
  heardPartNotes: () => WorkspaceHarnessHeardPartNotes
  /** The transport's `failedParts()`: the parts whose sound failed in the last session. */
  failedParts: () => readonly WorkspaceHarnessPartVoice[]
  /** The four accompaniment parts of the phrase the workspace shows, as the arranger renders them. */
  shownPhraseParts: () => readonly WorkspaceHarnessArrangedPart[]
  /** Fade the running session out; throws if none is running. */
  stop: () => { readonly fadeEndsAt: number }
  mixDesign: () => WorkspaceHarnessMixDesign
}
