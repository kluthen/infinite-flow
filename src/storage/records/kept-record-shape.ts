/**
 * The shape checks the kept-phrase validators share: the refusal they throw, and the readers of a
 * stored plain object with exact keys, an array, a bounded whole number, a non-empty string and a
 * member of a closed set. Each refuses with a KeptRecordError naming the field; none defaults. The
 * readers are the record validation kit's throwing mode, bound to that refusal.
 */

import { recordChecks } from '@/domain/validation/record-shape'

export type { Catalog } from '@/domain/validation/record-shape'

/** The refusal of a stored kept-phrase value that no domain parser refused first. */
// @spec-link [[module_kept_session_codec]]
export class KeptRecordError extends Error {
  readonly kind = 'KeptRecordError' as const

  constructor(message: string) {
    super(message)
    this.name = 'KeptRecordError'
  }
}

/**
 * The kit's readers, each refusing with a KeptRecordError: a stored plain object with exactly the
 * given fields (the optional ones present or not), a non-empty or any array with no hole, a whole
 * number within an inclusive range, one of given numbers, a non-empty string, a member of a closed
 * set, a finite number of at least a bound or above zero, and a boolean.
 */
export const {
  exactRecord,
  nonEmptyArray,
  anyArray,
  integerIn,
  oneOfNumbers,
  nonEmptyString,
  member,
  finiteAtLeast,
  positiveFinite,
  booleanValue,
} = recordChecks((message) => new KeptRecordError(message))
