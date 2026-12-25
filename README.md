# tree-sitter-glsl

[![CI](https://github.com/grammar-grove/tree-sitter-glsl/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-glsl/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for GLSL, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

The grammar starts from `grammar.js` of
[tree-sitter-grammars/tree-sitter-glsl](https://github.com/tree-sitter-grammars/tree-sitter-glsl) at commit
`24a6c8ef698e4480fecf8340d771fbcb5de8fbb4`. Upstream history was not carried over, because it holds a GPL-3.0 helper
script, and the queries and tests here were written anew. The repository is not a fork: do not merge upstream into it.

`grammar/c.js` is the C grammar that GLSL extends, vendored from
[grammar-grove/tree-sitter-c](https://github.com/grammar-grove/tree-sitter-c) by `mise run grammars:sync` in the
polyrepo so that generating needs no packages. Do not edit it; change `grammar.js`.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Known limitations

- Macros are not expanded. A bare annotation such as `COMPAT_PRECISION` is read as `macro_modifier`; three bare words
  (`uniform PRECISION Light l;`) have several readings and the annotation is taken to come first. A macro that stands for
  a statement without `;`, or conditionals that cut through a construct, leave errors.
- A `<...>` type argument is a name, a number, a call, a member or a parenthesized expression, so an operator needs
  parentheses (`coopmat<float, scope, (N + 1), N, use>`), as anything else would take the closing `>`.
- As the grammar extends C, it also accepts C that GLSL rejects, such as pointers and casts.
- Many unclosed `/*` in one file parse in quadratic time, as in tree-sitter-c: the lexer reads to the end of the file for
  each.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

[MIT](LICENSE). The copyright lines cover the upstream grammar (Max Brunsfield, as upstream spells it, and Stephan
Seitz), `grammar/c.js` and the C part of `queries/highlights.scm` from
[tree-sitter-c](https://github.com/grammar-grove/tree-sitter-c) (Max Brunsfeld) and the changes made here.
