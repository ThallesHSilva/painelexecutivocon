import type { ResultadosYoySnapshot } from "./snapshot-types";

export type ProductRankingRecord = Pick<
  ResultadosYoySnapshot["records"][number],
  "company" | "product" | "meta" | "real" | "previousReal"
> & { companyId?: string };
export type ProductRankingRow = {
  partner: string;
  attainment: number | null;
  gap: number;
  average: number;
  yoy: number | null;
};
export type ProductRanking = {
  id: string;
  title: string;
  rows: ProductRankingRow[];
  total: ProductRankingRow;
};

const companyKey = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
type Totals = { partner: string; meta: number; real: number; previousReal: number };
const calculate = (
  { partner, meta, real, previousReal }: Totals,
  monthsElapsed: number,
): ProductRankingRow => ({
  partner,
  attainment: meta > 0 ? real / meta : null,
  gap: real - meta,
  average: monthsElapsed > 0 ? real / monthsElapsed : 0,
  yoy: previousReal > 0 ? real / previousReal - 1 : null,
});

/** Aggregate duplicate partner/product rows before calculating ratios, just like the table. */
export function buildProductRankings(
  records: ProductRankingRecord[],
  monthsElapsed: number,
): ProductRanking[] {
  const products = new Map<string, Map<string, Totals>>();
  for (const record of records) {
    const partners = products.get(record.product) ?? new Map<string, Totals>();
    const key = record.companyId ?? companyKey(record.company);
    const totals = partners.get(key) ?? {
      partner: record.company,
      meta: 0,
      real: 0,
      previousReal: 0,
    };
    totals.meta += record.meta;
    totals.real += record.real;
    totals.previousReal += record.previousReal;
    partners.set(key, totals);
    products.set(record.product, partners);
  }
  return [...products].map(([title, partners]) => {
    const rows = [...partners.values()]
      .map((values) => calculate(values, monthsElapsed))
      .sort((a, b) => {
        if (a.attainment === null || b.attainment === null) {
          if (a.attainment !== b.attainment) return a.attainment === null ? 1 : -1;
        } else if (a.attainment !== b.attainment) return b.attainment - a.attainment;
        return a.partner.localeCompare(b.partner, "pt-BR");
      });
    const total = calculate(
      [...partners.values()].reduce<Totals>(
        (sum, row) => ({
          partner: "Total TT",
          meta: sum.meta + row.meta,
          real: sum.real + row.real,
          previousReal: sum.previousReal + row.previousReal,
        }),
        { partner: "Total TT", meta: 0, real: 0, previousReal: 0 },
      ),
      monthsElapsed,
    );
    return { id: title, title, rows, total };
  });
}
