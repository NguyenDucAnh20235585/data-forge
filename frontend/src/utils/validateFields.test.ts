import { describe, expect, it } from "vitest";
import type { CustomField } from "../types/generator";
import { validateAllFields } from "./validateFields";

describe("valid custom fields", () => {
  it("accepts valid field configurations", () => {
    expect(
      validateAllFields([
        { name: "id", type: "uuid" },
        { name: "score", type: "number", min: 7, max: 7 },
        { name: "code", type: "pattern", pattern: "ORD-{digits:6}" },
        { name: "status", type: "choice", options: ["A", "B"] },
      ]),
    ).toEqual([]);
  });
});

it("reports duplicate names on both fields", () => {
  expect(
    validateAllFields([
      { name: "email", type: "email" },
      { name: " EMAIL ", type: "email" },
    ]),
  ).toEqual([
    {
      fieldIndex: 0,
      target: "name",
      messageKey: "validation.duplicateName",
    },
    {
      fieldIndex: 1,
      target: "name",
      messageKey: "validation.duplicateName",
    },
  ]);
});

const invalidCases: [CustomField, string][] = [
  [{ name: "", type: "uuid" }, "emptyName"],
  [{ name: "x".repeat(65), type: "uuid" }, "nameTooLong"],

  [{ name: "n", type: "number", min: 1.5 }, "numberMinInteger"],
  [{ name: "n", type: "number", max: 1.5 }, "numberMaxInteger"],
  [{ name: "n", type: "number", min: 10, max: 1 }, "numberInvalidRange"],

  [{ name: "s", type: "string", length: 1.5 }, "stringLengthInteger"],
  [{ name: "s", type: "string", length: 101 }, "stringLengthRange"],

  [{ name: "c", type: "choice", options: [] }, "choiceRequired"],
  [{ name: "c", type: "choice", options: [" "] }, "choiceEmpty"],
  [
    { name: "c", type: "choice", options: Array(21).fill("A") },
    "choiceTooMany",
  ],
  [{ name: "c", type: "choice", options: ["x".repeat(101)] }, "choiceTooLong"],

  [{ name: "d", type: "date" }, "dateRequired"],
  [
    { name: "d", type: "date", startDate: "2024-02-30", endDate: "2024-03-01" },
    "dateInvalid",
  ],
  [
    { name: "d", type: "date", startDate: "2024-12-31", endDate: "2024-01-01" },
    "dateInvalidRange",
  ],

  [{ name: "p", type: "pattern", pattern: "" }, "patternRequired"],
  [{ name: "p", type: "pattern", pattern: "x".repeat(201) }, "patternTooLong"],
  [
    { name: "p", type: "pattern", pattern: "{digits:101}" },
    "patternTokenLength",
  ],
  [{ name: "p", type: "pattern", pattern: "{choice:A}" }, "patternChoiceCount"],
  [
    { name: "p", type: "pattern", pattern: "{choice:A|}" },
    "patternChoiceEmpty",
  ],
  [{ name: "p", type: "pattern", pattern: "{unknown:5}" }, "patternSyntax"],
];

it.each(invalidCases)("rejects %j with %s", (field, key) => {
  expect(validateAllFields([field])).toEqual([
    {
      fieldIndex: 0,
      target: key === "emptyName" || key === "nameTooLong" ? "name" : "config",
      messageKey: `validation.${key}`,
    },
  ]);
});

it("rejects numeric-only field names", () => {
  expect(validateAllFields([{ name: "2024", type: "number" }])).toContainEqual({
    fieldIndex: 0,
    target: "name",
    messageKey: "validation.numericName",
  });
});

it("allows field names containing letters and digits", () => {
  expect(validateAllFields([{ name: "player1", type: "number" }])).toEqual([]);
});
