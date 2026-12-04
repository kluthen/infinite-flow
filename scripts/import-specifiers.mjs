/**
 * The import reading the boundary checks of `verify-boundaries.mjs` share: where a file names a
 * module path, whether that import is erased from the build, a `.vue` file's scripts, and where a
 * path written in `src/` resolves.
 */
import { extname, posix } from 'node:path'
import ts from 'typescript'

/**
 * The node itself when it is a string literal or a template literal with no substitution, the two
 * forms a module path is written in; undefined for any other expression.
 *
 * @param {ts.Node | undefined} node
 * @returns {ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | undefined}
 */
function moduleSpecifierLiteral(node) {
  if (
    node !== undefined &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
  ) {
    return node
  }
  return undefined
}

/**
 * Whether a node is `import.meta.url`.
 *
 * @param {ts.Node | undefined} node
 * @returns {boolean}
 */
function isImportMetaUrl(node) {
  return (
    node !== undefined &&
    ts.isPropertyAccessExpression(node) &&
    node.name.text === 'url' &&
    ts.isMetaProperty(node.expression) &&
    node.expression.keywordToken === ts.SyntaxKind.ImportKeyword &&
    node.expression.name.text === 'meta'
  )
}

/**
 * The module specifier one AST node names, when the node is a place a module path is written: an
 * import declaration (`import type` and side-effect imports included), an `export … from`, a
 * dynamic `import('…')`, an `import('…')` type, or `new URL('…', import.meta.url)`.
 *
 * @param {ts.Node} node
 * @returns {ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | undefined}
 */
function namedModuleSpecifier(node) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    return moduleSpecifierLiteral(node.moduleSpecifier)
  }
  if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    return moduleSpecifierLiteral(node.arguments[0])
  }
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    return moduleSpecifierLiteral(node.argument.literal)
  }
  if (
    ts.isNewExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'URL' &&
    isImportMetaUrl(node.arguments?.[1])
  ) {
    return moduleSpecifierLiteral(node.arguments?.[0])
  }
  return undefined
}

/**
 * Whether the import a node names (see `namedModuleSpecifier`) is erased from the build: an
 * `import type` declaration, an `export type … from`, or an `import()` type. An import whose named
 * bindings are each marked `type` still loads its module, and counts as a value import.
 *
 * @param {ts.Node} node
 * @returns {boolean}
 */
function isTypeOnlyImport(node) {
  if (ts.isImportDeclaration(node)) return node.importClause?.isTypeOnly === true
  if (ts.isExportDeclaration(node)) return node.isTypeOnly
  return ts.isImportTypeNode(node)
}

/**
 * `text` with every character but its line breaks turned into a space.
 *
 * @param {string} text
 * @returns {string}
 */
function blank(text) {
  return text.replace(/[^\n]/gu, ' ')
}

/**
 * The contents of a `.vue` file with everything outside its `<script>` and `<script setup>`
 * blocks blanked, line breaks kept, so the scripts parse as TypeScript and every line keeps its
 * number in the `.vue` file.
 *
 * @param {string} contents
 * @returns {string}
 */
function vueScriptContents(contents) {
  let kept = ''
  let end = 0
  for (const match of contents.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gu)) {
    const [, openingTag = '', script = ''] = match
    const scriptStart = match.index + openingTag.length
    kept += blank(contents.slice(end, scriptStart)) + script
    end = scriptStart + script.length
  }
  return kept + blank(contents.slice(end))
}

/**
 * Where one specifier written in the file at `relativePath` (relative to the application source
 * root, forward slashes) resolves: `@/` to the source root and `./` or `../` against the file's
 * folder, normalized; a specifier starting with `/` is kept as written, and lies outside. Null for
 * any other specifier, which names a package. The second field says whether the target lies
 * outside the source root (absolute, or climbing above it).
 *
 * @param {string} relativePath
 * @param {string} specifier
 * @returns {{ target: string, escapesRoot: boolean } | null}
 */
export function resolveSpecifier(relativePath, specifier) {
  let target
  if (specifier.startsWith('@/')) {
    target = posix.normalize(specifier.slice(2))
  } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
    target = posix.normalize(posix.join(posix.dirname(relativePath), specifier))
  } else if (specifier.startsWith('/')) {
    target = specifier
  } else {
    return null
  }
  const escapesRoot = target === '..' || target.startsWith('../') || target.startsWith('/')
  return { target, escapesRoot }
}

/**
 * Every import of one file that `boundaryOf` labels (a label for a broken boundary, undefined
 * for an allowed import), given its path relative to the application source root (forward
 * slashes) and its contents. The file is parsed, so comments and strings never count, and each
 * specifier is resolved, not matched by its text: a static import (`import type` included), an
 * `export … from`, a dynamic `import()`, an `import()` type and a `new URL(…, import.meta.url)`.
 * The line is the 1-based line of the specifier. `boundaryOf` is also told whether the import is
 * erased from the build (`import type`, `export type … from`, an `import()` type). A `.vue` file is
 * read through its `<script>` blocks only (see `vueScriptContents`), its lines kept.
 *
 * @param {string} relativePath
 * @param {string} contents
 * @param {(relativePath: string, specifier: string, typeOnly: boolean) => string | undefined} boundaryOf
 * @returns {{ line: number, specifier: string, boundary: string }[]}
 */
export function importViolations(relativePath, contents, boundaryOf) {
  const sourceFile = ts.createSourceFile(
    relativePath,
    extname(relativePath) === '.vue' ? vueScriptContents(contents) : contents,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  )
  /** @type {{ line: number, specifier: string, boundary: string }[]} */
  const violations = []
  /**
   * Record the specifier `node` names when it breaks the boundary, then visit its children.
   *
   * @param {ts.Node} node
   */
  const visit = (node) => {
    const literal = namedModuleSpecifier(node)
    if (literal !== undefined) {
      const boundary = boundaryOf(relativePath, literal.text, isTypeOnlyImport(node))
      if (boundary !== undefined) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(literal.getStart(sourceFile))
        violations.push({ line: line + 1, specifier: literal.text, boundary })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return violations
}
