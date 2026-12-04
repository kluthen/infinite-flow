/**
 * The record validation kit: the shape checks every parser of a stored or received record shares.
 * Predicates that never throw (an object record, a plain record, a dense array, the first unknown or
 * missing key, exact keys, how a non-object is described), the fallback mode's fields of a plain
 * record, and the throwing mode's checkers bound to the caller's own failure function. The kit owns
 * no error class: each parser keeps its own error and wording. Imports nothing.
 */

/** Whether a value is a non-null, non-array object, whatever its prototype. */
// @spec-link [[module_record_validation_kit]]
export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether a value is a plain object: an object record whose prototype is the plain object's or none. */
// @spec-link [[module_record_validation_kit]]
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!isObjectRecord(value)) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * Whether every index of an array holds an entry. An array with a hole is refused by the
 * checkers: the array methods a reader maps it with skip a hole, so it would read as a shorter list.
 */
// @spec-link [[module_record_validation_kit]]
export function isDenseArray(value: readonly unknown[]): boolean {
  for (let index = 0; index < value.length; index++) if (!Object.hasOwn(value, index)) return false
  return true
}

/** The first own enumerable key of a record that is neither allowed nor optional; undefined when none. */
// @spec-link [[module_record_validation_kit]]
export function unknownKeyOf(
  record: Record<string, unknown>,
  allowed: readonly string[] | ReadonlySet<string>,
  optional: readonly string[] = [],
): string | undefined {
  const isAllowed =
    'includes' in allowed
      ? (key: string): boolean => allowed.includes(key)
      : (key: string): boolean => allowed.has(key)
  return Object.keys(record).find((key) => !isAllowed(key) && !optional.includes(key))
}

/** The first required key the record does not own; undefined when it owns them all. */
// @spec-link [[module_record_validation_kit]]
export function missingKeyOf(
  record: Record<string, unknown>,
  required: readonly string[],
): string | undefined {
  return required.find((key) => !Object.hasOwn(record, key))
}

/** Whether a record has exactly the given own enumerable keys, no more and no fewer. */
// @spec-link [[module_record_validation_kit]]
export function hasExactKeys(record: Record<string, unknown>, keys: readonly string[]): boolean {
  return (
    Object.keys(record).length === keys.length && keys.every((key) => Object.hasOwn(record, key))
  )
}

/** How a refusal describes a value that is not an object record: null, an array, or its type. */
// @spec-link [[module_record_validation_kit]]
export function describeNonObject(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'an array'
  return typeof value
}

/**
 * The fallback mode's fields of a value: the value itself when it is a plain record, else an
 * empty record, so each field reads as missing and takes its fallback.
 */
// @spec-link [[module_record_validation_kit]]
export function fieldsOrEmpty(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {}
}

/**
 * A closed set of names, written as a record over the type's union so the compiler proves it
 * names every member and no other.
 */
// @spec-link [[module_record_validation_kit]]
export type Catalog<T extends string> = Readonly<Record<T, true>>

/**
 * The throwing mode's checkers. Each reads one value and returns it typed, or throws the error the
 * caller's failure function builds from a message naming the value's context; none defaults.
 */
// @spec-link [[module_record_validation_kit]]
export interface RecordChecks {
  /** A plain object holding exactly the given fields, the optional ones present or not, and no other. */
  readonly exactRecord: (
    value: unknown,
    keys: readonly string[],
    context: string,
    optional?: readonly string[],
  ) => Record<string, unknown>
  /** An array with at least one entry and no hole. */
  readonly nonEmptyArray: (value: unknown, context: string) => readonly unknown[]
  /** An array, empty or not, with no hole. */
  readonly anyArray: (value: unknown, context: string) => readonly unknown[]
  /** A whole number within an inclusive range. */
  readonly integerIn: (value: unknown, min: number, max: number, context: string) => number
  /** A value that is exactly one of the given numbers. */
  readonly oneOfNumbers: <T extends number>(
    value: unknown,
    allowed: readonly T[],
    context: string,
  ) => T
  /** A string holding more than blanks. */
  readonly nonEmptyString: (value: unknown, context: string) => string
  /** A value that names a member of a closed set. */
  readonly member: <T extends string>(catalog: Catalog<T>, value: unknown, context: string) => T
  /** A finite number no lower than `min`. */
  readonly finiteAtLeast: (value: unknown, min: number, context: string) => number
  /** A finite number above zero, such as a tempo or a length. */
  readonly positiveFinite: (value: unknown, context: string) => number
  /** A boolean, never a truthy or falsy stand-in. */
  readonly booleanValue: (value: unknown, context: string) => boolean
}

/** The throwing mode's checkers, each refusal thrown as the error `fail` builds from its message. */
// @spec-link [[module_record_validation_kit]]
export function recordChecks(fail: (message: string) => Error): RecordChecks {
  return {
    exactRecord(value, keys, context, optional = []) {
      if (!isPlainRecord(value)) throw fail(`${context} must be a plain object.`)
      const unknownKey = unknownKeyOf(value, keys, optional)
      if (unknownKey !== undefined) throw fail(`${context} has unknown field "${unknownKey}".`)
      const missingKey = missingKeyOf(value, keys)
      if (missingKey !== undefined) throw fail(`${context} is missing "${missingKey}".`)
      return value
    },
    nonEmptyArray(value, context) {
      if (!Array.isArray(value) || value.length === 0)
        throw fail(`${context} must be a non-empty array.`)
      if (!isDenseArray(value)) throw fail(`${context} must have no hole.`)
      return value
    },
    anyArray(value, context) {
      if (!Array.isArray(value)) throw fail(`${context} must be an array.`)
      if (!isDenseArray(value)) throw fail(`${context} must have no hole.`)
      return value
    },
    integerIn(value, min, max, context) {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
        throw fail(`${context} must be a whole number from ${min} to ${max}.`)
      return value
    },
    oneOfNumbers<T extends number>(value: unknown, allowed: readonly T[], context: string): T {
      if (!allowed.includes(value as T))
        throw fail(`${context} must be one of ${JSON.stringify(allowed)}.`)
      return value as T
    },
    nonEmptyString(value, context) {
      if (typeof value !== 'string' || value.trim().length === 0)
        throw fail(`${context} must be a non-empty string.`)
      return value
    },
    member<T extends string>(catalog: Catalog<T>, value: unknown, context: string): T {
      if (typeof value !== 'string' || !Object.hasOwn(catalog, value))
        throw fail(`${context} has an unknown value ${JSON.stringify(value)}.`)
      return value as T
    },
    finiteAtLeast(value, min, context) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < min)
        throw fail(`${context} must be a finite number of at least ${min}.`)
      return value
    },
    positiveFinite(value, context) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
        throw fail(`${context} must be a finite number above 0.`)
      return value
    },
    booleanValue(value, context) {
      if (typeof value !== 'boolean') throw fail(`${context} must be a boolean.`)
      return value
    },
  }
}
