import test from "node:test";
import assert from "node:assert/strict";
import { buildProductRankings } from "./product-ranking.ts";

test("ranking uses attainment rather than volume, gap or YoY and breaks ties by partner", () => {
  const rows = buildProductRankings(
    [
      { company: "Volume maior", product: "Móvel", meta: 1000, real: 500, previousReal: 1 },
      { company: "Beta", product: "Móvel", meta: 100, real: 120, previousReal: 80 },
      { company: "Alfa", product: "Móvel", meta: 50, real: 60, previousReal: 50 },
      { company: "Zero", product: "Móvel", meta: 100, real: 0, previousReal: 50 },
      { company: "Sem meta", product: "Móvel", meta: 0, real: 5000, previousReal: 0 },
    ],
    12,
  )[0].rows;
  assert.deepEqual(
    rows.map((row) => row.partner),
    ["Alfa", "Beta", "Volume maior", "Zero", "Sem meta"],
  );
  assert.deepEqual(rows[1], { partner: "Beta", attainment: 1.2, gap: 20, average: 10, yoy: 0.5 });
  assert.equal(rows[3].yoy, -1);
  assert.equal(rows[4].attainment, null);
  assert.equal(rows[4].yoy, null);
});

test("duplicates are aggregated before ratios and products remain independent", () => {
  const products = buildProductRankings(
    [
      { company: "Álfa", product: "Móvel", meta: 100, real: 50, previousReal: 20 },
      { company: "Alfa", product: "Móvel", meta: 300, real: 300, previousReal: 80 },
      { company: "Beta", product: "Móvel", meta: 100, real: 200, previousReal: 100 },
      { company: "Alfa", product: "FTTH", meta: 100, real: 10, previousReal: 0 },
    ],
    10,
  );
  assert.equal(products.length, 2);
  assert.equal(products[0].rows.length, 2);
  assert.equal(products[0].rows[1].attainment, 0.875);
  assert.equal(products[0].total.attainment, 1.1);
  assert.equal(products[0].total.yoy, 1.75);
  assert.equal(products[0].total.gap, 50);
  assert.equal(products[0].total.average, 55);
  assert.equal(products[0].rows[1].average, 35);
  assert.equal(products[1].rows[0].attainment, 0.1);
  assert.deepEqual(buildProductRankings([], 10), []);
});

test("monthly average uses elapsed months, including zero-result and zero-month cases", () => {
  const records = [
    { company: "Partner", product: "Product", meta: 100, real: 120, previousReal: 80 },
  ];
  assert.equal(buildProductRankings(records, 6)[0].rows[0].average, 20);
  assert.equal(buildProductRankings(records, 0)[0].rows[0].average, 0);
  assert.equal(buildProductRankings([{ ...records[0], real: 0 }], 6)[0].rows[0].average, 0);
});
