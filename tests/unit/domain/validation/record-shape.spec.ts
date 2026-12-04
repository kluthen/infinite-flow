/**
 * The record validation kit: its predicates never throw and read a record's shape as the parsers
 * did on their own, the fallback mode gives a plain record's fields or none, and the throwing mode
 * refuses with the caller's own error and the kept records' wording.
 */

import { describe, expect, it } from 'vitest'

import {
  describeNonObject,
  fieldsOrEmpty,
  hasExactKeys,
  isDenseArray,
  isObjectRecord,
  isPlainRecord,
  missingKeyOf,
  recordChecks,
  unknownKeyOf,
  type Catalog,
} from '@/domain/validation/record-shape'

/** A caller's own error, as each parser keeps one. */
class CallerError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CallerError'
  }
}

const checks = recordChecks((message) => new CallerError(message))

/** A record whose prototype is neither the plain object's nor none. */
const classInstance = new (class Holder {
  readonly field = 1
})()

/** An array of the given length whose every index but the first is a hole. */
function holed(length: number): unknown[] {
  const array = new Array<unknown>(length)
  array[0] = 1
  return array
}

/** One refusal case: what is refused, the call refusing it, and the refusal's message. */
type Refusal = readonly [string, () => unknown, string]

/** The error a call throws, which must be one. */
function thrownBy(call: () => unknown): unknown {
  try {
    call()
  } catch (error) {
    return error
  }
  throw new Error('expected a refusal')
}

// @test-link [[module_record_validation_kit]]
describe('the record validation kit predicates', () => {
  // @test-link [[module_record_validation_kit]]
  it('reads an object record whatever its prototype, and a plain record only from a plain prototype', () => {
    const bare = Object.create(null) as Record<string, unknown>
    for (const value of [{}, { a: 1 }, bare, classInstance, new Date(0)]) {
      expect(isObjectRecord(value)).toBe(true)
    }
    for (const value of [null, undefined, [], [1], 'text', 3, true, () => 1]) {
      expect(isObjectRecord(value)).toBe(false)
      expect(isPlainRecord(value)).toBe(false)
    }
    expect(isPlainRecord({ a: 1 })).toBe(true)
    expect(isPlainRecord(bare)).toBe(true)
    expect(isPlainRecord(classInstance)).toBe(false)
    expect(isPlainRecord(new Date(0))).toBe(false)
  })

  // @test-link [[module_record_validation_kit]]
  it('reads an array with a hole as not dense', () => {
    expect(isDenseArray([])).toBe(true)
    expect(isDenseArray([1, undefined, 3])).toBe(true)
    expect(isDenseArray(holed(3))).toBe(false)
    expect(isDenseArray(new Array(2))).toBe(false)
  })

  // @test-link [[module_record_validation_kit]]
  it('finds the first unknown key outside the allowed and optional ones, from a list or a set', () => {
    const record = { a: 1, b: 2, c: 3, d: 4 }
    expect(unknownKeyOf(record, ['a', 'b', 'c', 'd'])).toBeUndefined()
    expect(unknownKeyOf(record, ['a', 'd'])).toBe('b')
    expect(unknownKeyOf(record, ['a', 'd'], ['b'])).toBe('c')
    expect(unknownKeyOf(record, new Set(['a', 'b', 'd']))).toBe('c')
    expect(unknownKeyOf(record, new Set(['a', 'b']), ['c', 'd'])).toBeUndefined()
  })

  // @test-link [[module_record_validation_kit]]
  it('finds the first required key the record does not own, never one its prototype holds', () => {
    const inherited = Object.create({ a: 1 }) as Record<string, unknown>
    expect(missingKeyOf({ a: 1, b: undefined }, ['a', 'b'])).toBeUndefined()
    expect(missingKeyOf({ a: 1 }, ['a', 'b', 'c'])).toBe('b')
    expect(missingKeyOf(inherited, ['a'])).toBe('a')
  })

  // @test-link [[module_record_validation_kit]]
  it('tells whether a record owns exactly the given keys, no more and no fewer', () => {
    expect(hasExactKeys({ a: 1, b: 2 }, ['b', 'a'])).toBe(true)
    expect(hasExactKeys({}, [])).toBe(true)
    expect(hasExactKeys({ a: 1 }, ['a', 'b'])).toBe(false)
    expect(hasExactKeys({ a: 1, b: 2, c: 3 }, ['a', 'b'])).toBe(false)
    expect(hasExactKeys({ a: 1, c: 3 }, ['a', 'b'])).toBe(false)
  })

  // @test-link [[module_record_validation_kit]]
  it('describes a non-object as null, an array or its type', () => {
    expect(describeNonObject(null)).toBe('null')
    expect(describeNonObject([1])).toBe('an array')
    expect(describeNonObject('text')).toBe('string')
    expect(describeNonObject(3)).toBe('number')
    expect(describeNonObject(undefined)).toBe('undefined')
  })
})

// @test-link [[module_record_validation_kit]]
describe('the record validation kit fallback mode', () => {
  // @test-link [[module_record_validation_kit]]
  it('gives a plain record itself, and anything else as no field', () => {
    const record = { a: 1 }
    expect(fieldsOrEmpty(record)).toBe(record)
    for (const value of [null, undefined, [1], 'text', 3, classInstance]) {
      expect(fieldsOrEmpty(value)).toEqual({})
    }
  })
})

// @test-link [[module_record_validation_kit]]
describe('the record validation kit throwing mode', () => {
  // @test-link [[module_record_validation_kit]]
  it('returns a value that passes each checker unchanged', () => {
    const record = { a: 1, b: 2 }
    expect(checks.exactRecord(record, ['a', 'b'], 'Record')).toBe(record)
    expect(checks.exactRecord({ a: 1 }, ['a'], 'Record', ['b'])).toEqual({ a: 1 })
    expect(checks.exactRecord({ a: 1, b: 2 }, ['a'], 'Record', ['b'])).toEqual({ a: 1, b: 2 })
    expect(checks.nonEmptyArray([0], 'List')).toEqual([0])
    expect(checks.anyArray([], 'List')).toEqual([])
    expect(checks.integerIn(4, 1, 4, 'Count')).toBe(4)
    expect(checks.oneOfNumbers(3, [2, 3] as const, 'Meter')).toBe(3)
    expect(checks.nonEmptyString(' a ', 'Name')).toBe(' a ')
    const catalog: Catalog<'x' | 'y'> = { x: true, y: true }
    expect(checks.member(catalog, 'y', 'Kind')).toBe('y')
    expect(checks.finiteAtLeast(0, 0, 'Time')).toBe(0)
    expect(checks.positiveFinite(0.5, 'Tempo')).toBe(0.5)
    expect(checks.booleanValue(false, 'Flag')).toBe(false)
  })

  // @test-link [[module_record_validation_kit]]
  it.each<Refusal>([
    [
      'a non-plain record',
      () => checks.exactRecord(classInstance, ['field'], 'Record'),
      'Record must be a plain object.',
    ],
    [
      'an unknown field',
      () => checks.exactRecord({ a: 1, z: 2 }, ['a'], 'Record'),
      'Record has unknown field "z".',
    ],
    [
      'a missing field',
      () => checks.exactRecord({ a: 1 }, ['a', 'b'], 'Record'),
      'Record is missing "b".',
    ],
    ['an empty array', () => checks.nonEmptyArray([], 'List'), 'List must be a non-empty array.'],
    [
      'an array with a hole',
      () => checks.nonEmptyArray(holed(3), 'List'),
      'List must have no hole.',
    ],
    ['a non-array', () => checks.anyArray('x', 'List'), 'List must be an array.'],
    ['any array with a hole', () => checks.anyArray(holed(2), 'List'), 'List must have no hole.'],
    [
      'a number out of range',
      () => checks.integerIn(5, 1, 4, 'Count'),
      'Count must be a whole number from 1 to 4.',
    ],
    [
      'a number not allowed',
      () => checks.oneOfNumbers(5, [2, 3], 'Meter'),
      'Meter must be one of [2,3].',
    ],
    [
      'a blank string',
      () => checks.nonEmptyString('  ', 'Name'),
      'Name must be a non-empty string.',
    ],
    [
      'an unknown member',
      () => checks.member({ x: true }, 'toString', 'Kind'),
      'Kind has an unknown value "toString".',
    ],
    [
      'a number below the bound',
      () => checks.finiteAtLeast(-1, 0, 'Time'),
      'Time must be a finite number of at least 0.',
    ],
    [
      'a zero length',
      () => checks.positiveFinite(0, 'Tempo'),
      'Tempo must be a finite number above 0.',
    ],
    ['a truthy stand-in', () => checks.booleanValue(1, 'Flag'), 'Flag must be a boolean.'],
  ])('refuses %s with the caller’s error and the kept records’ wording', (_, call, message) => {
    const error = thrownBy(call)
    expect(error).toBeInstanceOf(CallerError)
    expect((error as CallerError).message).toBe(message)
  })
})
