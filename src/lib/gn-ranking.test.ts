import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGnRankings } from "./gn-ranking.ts";
import type { ResultadosYoySnapshot, ServiceTower } from "./snapshot-types.ts";
const partners = [
  { id: "a", name: "Alpha Telecom" },
  { id: "b", name: "Beta Telecom" },
  { id: "c", name: "Gamma Telecom" },
];
const gns = [
  { id: 1, name: "Ana", partnerIds: ["a", "b"] },
  { id: 2, name: "Bruno", partnerIds: ["c"] },
  { id: 3, name: "Sem carteira", partnerIds: [] },
];
const source = {
  report: "test",
  companyColumn: "company",
  period: "2026",
  previousPeriod: "2025",
  monthsElapsed: 2,
  importedAt: "2026-12-04",
};
const result = (company: string, meta: number, real: number, previousReal: number) =>
  ({
    company,
    product: "Móvel",
    meta,
    real,
    previousReal,
  }) as ResultadosYoySnapshot["records"][number];
const results = {
  source,
  records: [
    result("Alpha", 100, 200, 100),
    result("Beta Telecom", 900, 450, 300),
    result("Gamma Telecom", 100, 90, 100),
  ],
};
const tower: ServiceTower = {
  id: "altas-movel",
  title: "Altas Móvel",
  sourceTitle: "test",
  columns: [
    { key: "bg", label: "BG", format: "number" },
    { key: "p", label: "BG x PC", format: "percent" },
  ],
  rows: [
    { partner: "Alpha", values: { bg: 200, p: 2 } },
    { partner: "Beta Telecom", values: { bg: 450, p: 0.5 } },
    { partner: "Gamma Telecom", values: { bg: 90, p: 0.9 } },
  ],
  total: { bg: 740, p: 0.6727 },
};

test("GNs são ranqueados sobre a carteira consolidada, sem média simples de percentuais", () => {
  const data = buildGnRankings(gns, partners, results, [tower]);
  assert.deepEqual(
    data.products[0].rows.map((r) => r.partner),
    ["Bruno", "Ana"],
  );
  const ana = data.products[0].rows[1];
  assert.equal(ana.attainment, 0.65);
  assert.equal(ana.average, 325);
  assert.equal(ana.gap, -350);
  assert.equal(ana.yoy, 0.625);
  assert.equal(data.towers[0].rows[0].values.p, 0.65);
  assert.equal(data.towers[0].rows[0].values.bg, 650);
  assert.equal(data.hasInferredTargets, true);
});
test("TT conta parceiros compartilhados uma vez e GNs homônimos continuam distintos", () => {
  const data = buildGnRankings(
    [
      { ...gns[0], name: "Igual" },
      { id: 2, name: "Igual", partnerIds: ["a"] },
    ],
    partners,
    results,
    [tower],
  );
  assert.equal(data.products[0].rows.length, 2);
  assert.equal(data.hasSharedPartners, true);
  assert.equal(data.products[0].total.average, 325);
  assert.equal(data.towers[0].total.bg, 650);
  assert.equal(new Set(data.towers[0].rows.map((r) => r.entityId)).size, 2);
});
test("zero sobre zero não inventa PC; Est x PC exige numerador explícito", () => {
  const rows = [tower.rows[0], { partner: "Beta Telecom", values: { bg: 0, p: 0 } }];
  const data = buildGnRankings(gns, partners, results, [{ ...tower, rows }]);
  assert.equal(data.towers[0].rows[0].values.p, null);
  assert.equal(data.hasUnavailableRatios, true);
  const est = {
    ...tower,
    columns: [
      { key: "bg", label: "Ativado", format: "number" },
      { key: "p", label: "Est x PC", format: "percent" },
    ],
  };
  assert.equal(buildGnRankings(gns, partners, results, [est]).towers[0].rows[0].values.p, null);
});
test("PC explícito permite incluir volume zero e preserva metas diferentes", () => {
  const data = buildGnRankings(gns, partners, results, [
    {
      ...tower,
      columns: [...tower.columns, { key: "pc", label: "PC", format: "number" }],
      rows: [
        { partner: "Alpha", values: { bg: 200, p: 2, pc: 100 } },
        { partner: "Beta Telecom", values: { bg: 0, p: 0, pc: 900 } },
      ],
    },
  ]);
  assert.equal(data.towers[0].rows[0].values.p, 0.2);
  assert.equal(data.hasInferredTargets, false);
});
test("não associa nomes abreviados ambíguos nem cria GNs sem dados", () => {
  const data = buildGnRankings(
    gns,
    [...partners, { id: "d", name: "Alpha Business" }],
    { source, records: [result("Alpha", 100, 200, 100)] },
    [],
  );
  assert.equal(data.products.length, 0);
  assert.deepEqual(buildGnRankings([], partners, results, [tower]).towers, []);
});
