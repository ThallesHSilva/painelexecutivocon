import { buildProductRankings, type ProductRanking } from "./product-ranking.ts";
import { createPartnerNameResolver, normalizeCompany } from "./results-access.ts";
import { towerImageColumns } from "./tower-ranking-image.ts";
import type { Partner, ResultadosYoySnapshot, ServiceTower } from "./snapshot-types.ts";

export type GnRankingPortfolio = { id: number; name: string; partnerIds: string[] };
export type GnRankingPayload = {
  products: ProductRanking[];
  towers: ServiceTower[];
  source: ResultadosYoySnapshot["source"];
  hasSharedPartners: boolean;
  hasUnavailableRatios: boolean;
  hasInferredTargets: boolean;
};
const key = normalizeCompany;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Sum volumes; ratios require a known target for every included source row. */
function aggregateTower(tower: ServiceTower, rows: ServiceTower["rows"]) {
  const { metric, ratio } = towerImageColumns(tower);
  // An Est x PC column does not establish whether "Est" means Ativado,
  // Esteira or a closing estimate. Require an explicit numerator in that case.
  const numerator =
    ratio && key(ratio.label) === "estxpc"
      ? tower.columns.find(
          (c) => c.format !== "percent" && ["est", "estimativa"].includes(key(c.label)),
        )
      : ratio && key(ratio.label) === "bgxpc"
        ? tower.columns.find(
            (c) => c.format !== "percent" && ["bg", "bestguess"].includes(key(c.label)),
          )
        : metric;
  const target = tower.columns.find(
    (c) => c.format !== "percent" && ["pc", "meta", "planejado"].includes(key(c.label)),
  );
  const values: ServiceTower["total"] = {};
  let inferred = false;
  for (const column of tower.columns) {
    if (column.format === "percent") {
      values[column.key] = null;
      continue;
    }
    const numbers = rows.map((row) => row.values[column.key]);
    values[column.key] = numbers.every(finite) ? numbers.reduce((sum, v) => sum + v, 0) : null;
  }
  if (ratio && metric && rows.length) {
    // A singleton retains the authoritative source percentage, including a zero.
    if (rows.length === 1)
      values[ratio.key] = finite(rows[0].values[ratio.key]) ? rows[0].values[ratio.key] : null;
    else if (numerator) {
      const targets = rows.map((row) => {
        if (target)
          return finite(row.values[target.key]) && Number(row.values[target.key]) > 0
            ? Number(row.values[target.key])
            : null;
        const volume = row.values[numerator.key],
          percent = row.values[ratio.key];
        if (!finite(volume) || volume <= 0 || !finite(percent) || percent <= 0) return null;
        inferred = true;
        return volume / percent;
      });
      const volume = values[numerator.key];
      if (finite(volume) && targets.every(finite))
        values[ratio.key] = volume / targets.reduce((sum, v) => sum + v, 0);
    }
  }
  return { values, inferred };
}

export function buildGnRankings(
  gns: GnRankingPortfolio[],
  partners: Partner[],
  results: ResultadosYoySnapshot,
  towers: ServiceTower[],
): GnRankingPayload {
  const resolve = createPartnerNameResolver(partners);
  const portfolios = gns.map((gn) => ({
    ...gn,
    names: new Set(partners.filter((p) => gn.partnerIds.includes(p.id)).map((p) => key(p.name))),
  }));
  const memberships = new Map<string, number>();
  for (const gn of portfolios)
    for (const name of gn.names) memberships.set(name, (memberships.get(name) ?? 0) + 1);
  const assigned = (name: string) => memberships.has(key(resolve(name)));
  const records = portfolios.flatMap((gn) =>
    results.records
      .filter((r) => gn.names.has(key(resolve(r.company))))
      .map((r) => ({ ...r, company: gn.name, companyId: String(gn.id) })),
  );
  const products = buildProductRankings(records, results.source.monthsElapsed);
  // TT counts each assigned partner once even when two GNs share a portfolio.
  const totals = buildProductRankings(
    results.records.filter((r) => assigned(r.company)),
    results.source.monthsElapsed,
  );
  for (const product of products) product.total = totals.find((p) => p.id === product.id)!.total;
  let hasUnavailableRatios = false,
    hasInferredTargets = false;
  const groupedTowers = towers
    .map((tower) => {
      const ratio = towerImageColumns(tower).ratio;
      const rows = portfolios.flatMap((gn) => {
        const sources = tower.rows.filter((r) => gn.names.has(key(resolve(r.partner))));
        if (!sources.length) return [];
        const aggregate = aggregateTower(tower, sources);
        hasInferredTargets ||= aggregate.inferred;
        if (ratio && !finite(aggregate.values[ratio.key])) hasUnavailableRatios = true;
        return [{ entityId: String(gn.id), partner: gn.name, values: aggregate.values }];
      });
      const aggregate = aggregateTower(
        tower,
        tower.rows.filter((r) => assigned(r.partner)),
      );
      hasInferredTargets ||= aggregate.inferred;
      return { ...tower, rows, total: aggregate.values };
    })
    .filter((t) => t.rows.length);
  return {
    products,
    towers: groupedTowers,
    source: results.source,
    hasSharedPartners: [...memberships.values()].some((n) => n > 1),
    hasUnavailableRatios,
    hasInferredTargets,
  };
}
