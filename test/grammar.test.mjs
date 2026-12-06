import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import test from "node:test"

import oniguruma from "vscode-oniguruma"
import textmate from "vscode-textmate"

const { loadWASM, OnigScanner, OnigString } = oniguruma
const { INITIAL, Registry } = textmate

const require = createRequire(import.meta.url)
const wasmPath = require.resolve("vscode-oniguruma/release/onig.wasm")
const wasm = await readFile(wasmPath)
await loadWASM(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength))

const grammarPath = new URL("../syntaxes/abla.tmLanguage.json", import.meta.url)
const fixturePath = new URL("./fixtures/representative.ab", import.meta.url)
const grammarSource = JSON.parse(await readFile(grammarPath, "utf8"))

const registry = new Registry({
  onigLib: Promise.resolve({
    createOnigScanner: patterns => new OnigScanner(patterns),
    createOnigString: value => new OnigString(value)
  }),
  loadGrammar: async scopeName => scopeName === "source.abla" ? grammarSource : null
})

const grammar = await registry.loadGrammar("source.abla")
assert.ok(grammar, "source.abla grammar should load")

function tokenize(source) {
  let state = INITIAL
  return source.split("\n").map(line => {
    const result = grammar.tokenizeLine(line, state)
    state = result.ruleStack
    return { line, tokens: result.tokens }
  })
}

function scopesAt(lines, needle, occurrence = 0) {
  let seen = 0
  for (const { line, tokens } of lines) {
    let from = 0
    while (true) {
      const index = line.indexOf(needle, from)
      if (index < 0) break
      if (seen === occurrence) {
        const token = tokens.find(candidate =>
          candidate.startIndex <= index && candidate.endIndex >= index + needle.length
        )
        assert.ok(token, `expected a token covering ${JSON.stringify(needle)} in ${line}`)
        return token.scopes
      }
      seen += 1
      from = index + needle.length
    }
  }
  assert.fail(`could not find occurrence ${occurrence} of ${JSON.stringify(needle)}`)
}

function assertScope(lines, needle, scope, occurrence = 0) {
  assert.ok(
    scopesAt(lines, needle, occurrence).includes(scope),
    `${JSON.stringify(needle)} should include ${scope}`
  )
}

test("grammar metadata is stable", () => {
  assert.equal(grammarSource.name, "Abla")
  assert.equal(grammarSource.scopeName, "source.abla")
  assert.deepEqual(grammarSource.fileTypes, ["ab"])
})

test("representative Abla source receives semantic scopes", async () => {
  const source = await readFile(fixturePath, "utf8")
  const lines = tokenize(source)

  assertScope(lines, "import", "keyword.control.import.abla")
  assertScope(lines, "rpc", "entity.name.tag.annotation.abla")
  assertScope(lines, "trusted", "storage.modifier.abla")
  assertScope(lines, "greet", "entity.name.function.abla")
  assertScope(lines, "name", "variable.parameter.abla")
  assertScope(lines, "string", "support.type.builtin.abla")
  assertScope(lines, "Outer comment", "comment.block.abla")
  assertScope(lines, "nested comment", "comment.block.abla")
  assertScope(lines, "$", "punctuation.definition.variable.abla")
  assertScope(lines, "name", "variable.other.readwrite.abla", 1)
  assertScope(lines, "prefix", "variable.other.definition.abla")
  assertScope(lines, "Greeting", "entity.name.type.abla")
  assertScope(lines, "render", "entity.name.function.abla")
  assertScope(lines, "compile", "storage.modifier.abla")
  assertScope(lines, "#", "keyword.operator.compile-time.abla")
  assertScope(lines, "json", "support.function.subparser.abla", 1)
  assertScope(lines, "0x10", "constant.numeric.hex.abla")
  assertScope(lines, "1_024.5e-2", "constant.numeric.float.abla")
  assertScope(lines, "getInt", "entity.name.function.call.abla")
  assertScope(lines, "when", "keyword.control.abla")
})

test("braced string interpolation resumes the surrounding string", () => {
  const lines = tokenize('val text = "before ${if (true) { "nested" } else { "other" }} after"')

  assertScope(lines, "if", "keyword.control.abla")
  assertScope(lines, "true", "constant.language.boolean.abla")
  assertScope(lines, "nested", "string.quoted.double.abla")
  assertScope(lines, "after", "string.quoted.double.abla")
})

test("enums, character literals, downTo and step, sealed and is are scoped", async () => {
  const lines = tokenize(await readFile(fixturePath, "utf8"))

  assertScope(lines, "enum", "storage.type.declaration.abla")
  assertScope(lines, "Button", "entity.name.type.abla")
  assertScope(lines, "sealed", "storage.modifier.abla")
  assertScope(lines, "'\\n'", "constant.character.abla")
  assertScope(lines, "'a'", "constant.character.abla")
  assertScope(lines, "'\\x41'", "constant.character.abla")
  assertScope(lines, "downTo", "keyword.control.abla")
  assertScope(lines, "step", "keyword.control.abla")
  const words = tokenize("val step = 3\nval next = step + 1\nif (step in xs) {}")
  for (const word of [0, 1, 2]) assert.ok(!scopesAt(words, "step", word).includes("keyword.control.abla"), `a variable named step is no keyword (${word})`)
})
