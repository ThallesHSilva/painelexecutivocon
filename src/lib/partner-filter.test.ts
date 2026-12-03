import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_PARTNER_SCOPE, portfolioSelection, resolvePartnerIds } from "./partner-filter.ts";

test("a GN selection includes the entire assigned portfolio and allows narrowing it", () => {
  const portfolio = ["alpha", "beta"];
  assert.deepEqual(portfolioSelection([], portfolio), portfolio);
  assert.deepEqual(portfolioSelection(["alpha"], portfolio), ["alpha"]);
  assert.deepEqual(portfolioSelection(["alpha", "other"], portfolio), ["alpha"]);
  assert.deepEqual(portfolioSelection(["other"], portfolio), portfolio);
});

test("a GN without partners cannot become a consolidated view", () => {
  assert.deepEqual(portfolioSelection(["alpha"], []), []);
  assert.deepEqual(resolvePartnerIds([EMPTY_PARTNER_SCOPE], ["alpha", "beta"]), []);
});

test("a portfolio absent from a dataset stays empty instead of exposing all partners", () => {
  assert.deepEqual(resolvePartnerIds(["alpha"], ["beta"]), []);
  assert.deepEqual(resolvePartnerIds(["alpha", "missing"], ["alpha", "beta"]), ["alpha"]);
});

test("clearing GN restores the global scope and existing partner filter behavior", () => {
  assert.deepEqual(portfolioSelection(["alpha"], null), ["alpha"]);
  assert.deepEqual(portfolioSelection([], null), []);
  assert.deepEqual(resolvePartnerIds([], ["alpha", "beta"]), ["alpha", "beta"]);
});
