# Abla TextMate grammar

TextMate-compatible syntax highlighting for the [Abla programming
language](https://abla.dev).

The grammar is grounded in the lexer and parser of the self-hosted
[`ablac`](https://github.com/AndreBaltazar8/ablac) compiler. It covers:

- declarations, modifiers, annotations, and contextual keywords;
- line comments and nested block comments;
- decimal, hexadecimal, floating-point, and exponent literals;
- quoted strings, escapes, `$name`, and `${expression}` interpolation;
- compile-time `#expression` and library subparser `$name` forms;
- built-in, generic, nullable, function, and user-defined types;
- calls, members, operators, and punctuation.

The repository is packaged as a minimal VS Code extension, but the canonical
artifact is [`syntaxes/abla.tmLanguage.json`](syntaxes/abla.tmLanguage.json)
with scope `source.abla`. This layout also lets GitHub Linguist vendor the
grammar when Abla meets its language-adoption requirements.

## Language metadata

- Name: `Abla`
- Extension: `.ab`
- TextMate scope: `source.abla`
- Official color: `#087EF1`

The color is the primary blue used by [abla.dev](https://abla.dev).

## Development

Install the test dependencies and run the grammar suite:

```sh
npm ci
npm test
```

The tests load the grammar through the same TextMate and Oniguruma libraries
used by VS Code-compatible tooling, tokenize representative Abla source, and
assert the important semantic scopes.

## License

[MIT](LICENSE)
