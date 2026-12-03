export type GnPortfolio = { id: number; name: string; partnerIds: string[] };

export const EMPTY_PARTNER_SCOPE = "__no_partner_access__";

/** A nonempty requested scope must never fall back to the global portfolio. */
export function resolvePartnerIds(requested: string[], available: string[]) {
  return requested.length ? requested.filter((id) => available.includes(id)) : available;
}

export function portfolioSelection(selected: string[], portfolio: string[] | null) {
  if (portfolio === null) return selected;
  const withinPortfolio = selected.filter((id) => portfolio.includes(id));
  return withinPortfolio.length ? withinPortfolio : portfolio;
}
