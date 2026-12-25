/**
 * @file GLSL grammar for tree-sitter
 * @author Stephan Seitz
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

import C, { PREC, commaSep1 } from "./grammar/c.js";

const PRECISION = ["highp", "mediump", "lowp"];

// Storage, auxiliary, interpolation, memory, precision and invariance qualifiers (GLSL 4.60, chapter 4). `const`,
// `volatile` and `restrict` come from C.
const QUALIFIERS = [
  "in",
  "out",
  "inout",
  "uniform",
  "shared",
  "attribute",
  "varying",
  "buffer",
  "coherent",
  "readonly",
  "writeonly",
  "centroid",
  "sample",
  "patch",
  "smooth",
  "flat",
  "noperspective",
  "invariant",
  "precise",
  ...PRECISION,
];

export default grammar(C, {
  name: "glsl",

  conflicts: ($, original) =>
    original.concat([
      [$.expression, $.array_type_specifier],
      // `float[2]` is a type or, followed by arguments, an array constructor
      [$.type_specifier, $.array_type_specifier],
      [$.type_specifier, $.expression, $.array_type_specifier],
      [$._declarator, $.type_specifier, $.array_type_specifier],
    ]),

  rules: {
    // GLSL has no K&R function definitions
    _top_level_item: ($, original) => choice(...withoutOldStyle(original), $.preproc_extension),
    _block_item: ($, original) => choice(...withoutOldStyle(original), $.preproc_extension),

    _top_level_statement: ($, original) => choice(original, $.discard_statement),
    _non_case_statement: ($, original) => choice(original, $.discard_statement),
    discard_statement: (_) => seq("discard", ";"),

    preproc_extension: ($) =>
      seq(
        // Its own token, or the line is read as any other directive with free text
        field("directive", alias(token(prec(1, /#[ \t]*extension/)), $.preproc_directive)),
        field("extension", $.identifier),
        token.immediate(/[ \t]*:[ \t]*/),
        field("behavior", $.extension_behavior),
      ),
    extension_behavior: (_) => choice("require", "enable", "warn", "disable"),

    // Only C's qualifiers may follow the type, so that `float sample` or `int buffer` still name a variable
    _declaration_specifiers: ($) =>
      prec.right(seq(repeat($._declaration_modifiers), field("type", $.type_specifier), repeat($._trailing_modifiers))),
    _trailing_modifiers: ($) =>
      choice(
        $.storage_class_specifier,
        $.type_qualifier,
        $.attribute_specifier,
        $.attribute_declaration,
        $.ms_declspec_modifier,
      ),

    // Qualifiers go in any order, before or after `const`, on declarations, fields, parameters and functions
    _declaration_modifiers: ($, original) =>
      choice(
        original,
        ...QUALIFIERS,
        $.extension_storage_class,
        $.layout_specification,
        prec.right(seq("subroutine", optional(seq("(", optional($.identifier), repeat(seq(",", $.identifier)), ")")))),
      ),

    declaration: ($, original) =>
      choice(
        original,
        // `layout(local_size_x = 8) in;`, `invariant gl_Position;`, `precise a, b;`
        seq(repeat1($._declaration_modifiers), optional(commaSep1($.identifier)), ";"),
        // An interface block
        seq(
          repeat1($._declaration_modifiers),
          $.identifier,
          $.field_declaration_list,
          optional(choice($.identifier, $.array_declarator)),
          ";",
        ),
        seq("precision", choice(...PRECISION), field("type", $.type_specifier), ";"),
      ),

    type_specifier: ($, original) => choice(original, $.array_type_specifier),
    array_type_specifier: ($) =>
      prec.right(
        seq(
          field("element", choice($.primitive_type, $._type_identifier)),
          repeat1(seq("[", optional(field("size", $.expression)), "]")),
        ),
      ),

    // `float(1)` and `float[2](a, b)`; `vec3(a)` and `vec3[2](a, b)` are already calls in C
    call_expression: ($, original) => choice(original, $._constructor),
    _constructor: ($) =>
      prec.dynamic(
        1,
        prec(
          PREC.CALL,
          seq(
            field("function", choice(alias($.primitive_type, $.identifier), $.array_type_specifier)),
            field("arguments", $.argument_list),
          ),
        ),
      ),

    // C's table with `^^` between `&&` and `||` (GLSL 4.60, section 5.1). The levels from `&&` to the relational
    // operators are one above C's, into the gap C leaves below the shifts.
    binary_expression: ($) => {
      /** @type {[string, number][]} */
      const table = [
        ["||", PREC.LOGICAL_OR],
        ["^^", PREC.LOGICAL_OR + 1],
        ["&&", PREC.LOGICAL_AND + 1],
        ["|", PREC.INCLUSIVE_OR + 1],
        ["^", PREC.EXCLUSIVE_OR + 1],
        ["&", PREC.BITWISE_AND + 1],
        ["==", PREC.EQUAL + 1],
        ["!=", PREC.EQUAL + 1],
        [">", PREC.RELATIONAL + 1],
        [">=", PREC.RELATIONAL + 1],
        ["<=", PREC.RELATIONAL + 1],
        ["<", PREC.RELATIONAL + 1],
        ["<<", PREC.SHIFT],
        [">>", PREC.SHIFT],
        ["+", PREC.ADD],
        ["-", PREC.ADD],
        ["*", PREC.MULTIPLY],
        ["/", PREC.MULTIPLY],
        ["%", PREC.MULTIPLY],
      ];

      return choice(
        ...table.map(([operator, precedence]) =>
          prec.left(
            precedence,
            seq(
              field("left", $.expression),
              field("operator", /** @type {any} */ (operator)),
              field("right", $.expression),
            ),
          ),
        ),
      );
    },

    extension_storage_class: (_) =>
      choice(
        "rayPayloadEXT",
        "rayPayloadInEXT",
        "hitAttributeEXT",
        "callableDataEXT",
        "callableDataInEXT",
        "shaderRecordEXT",
        "rayPayloadNV",
        "rayPayloadInNV",
        "hitAttributeNV",
        "callableDataNV",
        "callableDataInNV",
        "shaderRecordNV",
        "taskPayloadSharedEXT",
        "taskNV",
        "perprimitiveEXT",
        "perprimitiveNV",
        "perviewNV",
        "pervertexEXT",
        "pervertexNV",
      ),

    layout_specification: ($) => seq("layout", $.layout_qualifiers),
    layout_qualifiers: ($) => seq("(", $.qualifier, repeat(seq(",", $.qualifier)), ")"),
    qualifier: ($) => choice("shared", $.identifier, seq($.identifier, "=", $.expression)),
  },
});

/**
 * The members of one of C's item lists, without the K&R definition.
 *
 * @param {any} rule
 */
function withoutOldStyle(rule) {
  return rule.members.filter((/** @type {any} */ member) => member.content?.name !== "_old_style_function_definition");
}
