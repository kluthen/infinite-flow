// @vitest-environment node
/**
 * The build's precompression step (scripts/precompress-assets.mjs): beside each compressible file
 * of the build output it writes a `.gz` (gzip level 9) and a `.br` (brotli quality 11) that
 * decompress to the same bytes, for the production nginx's `gzip_static` and `brotli_static`.
 * Already-compressed types, tiny files, dot-directories and earlier outputs are left alone.
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'

import { afterEach, describe, expect, it } from 'vitest'

import {
  isCompressible,
  MIN_COMPRESSIBLE_BYTES,
  precompressDirectory,
} from '../../../scripts/precompress-assets.mjs'

/** Temporary directories made by a test, removed after it. */
const made: string[] = []

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** A fresh build-output-like directory with the given files (relative path to content). */
function outputTree(files: Record<string, string | Buffer>): string {
  const root = mkdtempSync(join(tmpdir(), 'precompress-'))
  made.push(root)
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}

/** Text long and repetitive enough to compress well past the size floor. */
const text = (seed: string): string => `${seed} `.repeat(400)

describe('isCompressible', () => {
  it('takes text types at or above the size floor', () => {
    for (const name of [
      'a.js',
      'a.mjs',
      'a.css',
      'index.html',
      'm.webmanifest',
      'a.json',
      'i.svg',
      'l.txt',
    ]) {
      expect(isCompressible(name, MIN_COMPRESSIBLE_BYTES)).toBe(true)
    }
  })

  it('skips already-compressed types, earlier outputs and files under the floor', () => {
    for (const name of ['f.woff2', 'i.png', 'a.js.gz', 'a.js.br']) {
      expect(isCompressible(name, 100_000)).toBe(false)
    }
    expect(isCompressible('a.js', MIN_COMPRESSIBLE_BYTES - 1)).toBe(false)
  })
})

describe('precompressDirectory', () => {
  it('writes .gz and .br beside each compressible file, decompressing to the same bytes', async () => {
    const js = text('const a = 1;')
    const css = text('.a{color:red}')
    const root = outputTree({
      'index.html': text('<p>x</p>'),
      'assets/index-abc.js': js,
      'assets/index-abc.css': css,
    })

    const written = await precompressDirectory(root)

    expect(written.map((entry) => entry.file).sort()).toEqual([
      'assets/index-abc.css',
      'assets/index-abc.js',
      'index.html',
    ])
    expect(gunzipSync(readFileSync(join(root, 'assets/index-abc.js.gz'))).toString()).toBe(js)
    expect(
      brotliDecompressSync(readFileSync(join(root, 'assets/index-abc.js.br'))).toString(),
    ).toBe(js)
    expect(
      brotliDecompressSync(readFileSync(join(root, 'assets/index-abc.css.br'))).toString(),
    ).toBe(css)
  })

  it('leaves fonts, small files, dot-directories and its own outputs alone, and is idempotent', async () => {
    const root = outputTree({
      'assets/face-abc.woff2': Buffer.alloc(5000, 7),
      'tiny.js': 'x',
      '.vite/module-graph.json': text('{"a":1}'),
      'sw.js': text('self.x=1;'),
    })

    await precompressDirectory(root)
    const second = await precompressDirectory(root)

    expect(second.map((entry) => entry.file)).toEqual(['sw.js'])
    expect(existsSync(join(root, 'sw.js.gz.gz'))).toBe(false)
    expect(existsSync(join(root, 'assets/face-abc.woff2.gz'))).toBe(false)
    expect(existsSync(join(root, 'tiny.js.br'))).toBe(false)
    expect(existsSync(join(root, '.vite/module-graph.json.gz'))).toBe(false)
  })

  it('writes no encoding that would not be smaller than the file', async () => {
    const root = outputTree({ 'noise.txt': randomBytes(4096) })

    const written = await precompressDirectory(root)

    expect(written).toEqual([])
    expect(existsSync(join(root, 'noise.txt.gz'))).toBe(false)
    expect(existsSync(join(root, 'noise.txt.br'))).toBe(false)
  })
})
