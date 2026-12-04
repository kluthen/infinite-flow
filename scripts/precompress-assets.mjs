/**
 * Writes a gzip (`.gz`, level 9) and a brotli (`.br`, quality 11) copy beside each compressible
 * file of the build output, with Node's own zlib, so the production nginx serves them as they are
 * (`gzip_static`, `brotli_static`; see docker/nginx.conf) instead of compressing on the fly.
 *
 * Runs after `vite build` (package.json `build`), so the service worker's precache manifest is
 * already written and never lists these copies. Skips already-compressed types (woff2, images),
 * files under MIN_COMPRESSIBLE_BYTES, dot-directories (`.vite/`) and any copy that would not be
 * smaller than its file. Idempotent: rerunning it rewrites the same copies.
 *
 * Usage: `node scripts/precompress-assets.mjs [outputDir]` (default `dist/`).
 */
import { realpathSync } from 'node:fs'
import { readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

const gzipAsync = promisify(gzip)
const brotliAsync = promisify(brotliCompress)

/** Text types worth compressing; everything else (woff2, png, ico) is left alone. */
const COMPRESSIBLE_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.webmanifest',
  '.svg',
  '.txt',
])

/** Files smaller than this are served as they are (nginx's `gzip_min_length`). */
export const MIN_COMPRESSIBLE_BYTES = 512

/**
 * Whether a build-output file gets precompressed copies.
 *
 * @param {string} name the file's name or path
 * @param {number} bytes its size
 * @returns {boolean}
 */
export function isCompressible(name, bytes) {
  return COMPRESSIBLE_EXTENSIONS.has(extname(name).toLowerCase()) && bytes >= MIN_COMPRESSIBLE_BYTES
}

/**
 * Every file under `directory`, recursively, skipping dot-directories.
 *
 * @param {string} directory
 * @returns {Promise<string[]>}
 */
async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) return entry.name.startsWith('.') ? [] : filesUnder(path)
      return entry.isFile() ? [path] : []
    }),
  )
  return nested.flat()
}

/**
 * Write one compressed copy if it is smaller than the original, else remove any stale one.
 *
 * @param {string} path the copy's path
 * @param {Buffer} compressed
 * @param {number} originalBytes
 * @returns {Promise<number | null>} the copy's size, or null when none is kept
 */
async function keepIfSmaller(path, compressed, originalBytes) {
  if (compressed.length < originalBytes) {
    await writeFile(path, compressed)
    return compressed.length
  }
  await rm(path, { force: true })
  return null
}

/**
 * Precompress every compressible file under `outputRoot`.
 *
 * @param {string} outputRoot the build output directory
 * @returns {Promise<{ file: string, bytes: number, gzipBytes: number | null, brotliBytes: number | null }[]>}
 *   the files that got at least one copy, paths relative to `outputRoot` with forward slashes
 */
export async function precompressDirectory(outputRoot) {
  const written = []
  for (const path of (await filesUnder(outputRoot)).sort()) {
    const content = await readFile(path)
    if (!isCompressible(path, content.length)) continue
    const [gzipped, brotlied] = await Promise.all([
      gzipAsync(content, { level: 9 }),
      brotliAsync(content, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: 11,
          [constants.BROTLI_PARAM_SIZE_HINT]: content.length,
        },
      }),
    ])
    const gzipBytes = await keepIfSmaller(`${path}.gz`, gzipped, content.length)
    const brotliBytes = await keepIfSmaller(`${path}.br`, brotlied, content.length)
    if (gzipBytes === null && brotliBytes === null) continue
    const file = relative(outputRoot, path).split(sep).join('/')
    written.push({ file, bytes: content.length, gzipBytes, brotliBytes })
  }
  return written
}

if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const outputRoot = process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url))
  const written = await precompressDirectory(outputRoot)
  /**
   * The summed size of one column, a missing copy counting as the file itself.
   * @param {'bytes' | 'gzipBytes' | 'brotliBytes'} key
   */
  const total = (key) => written.reduce((sum, entry) => sum + (entry[key] ?? entry.bytes), 0)
  console.log(
    `precompress: ${written.length} file(s), ${total('bytes')} B -> gzip ${total('gzipBytes')} B, brotli ${total('brotliBytes')} B`,
  )
}
