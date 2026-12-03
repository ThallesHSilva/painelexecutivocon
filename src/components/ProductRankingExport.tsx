import { useCallback, useMemo } from "react";
import { RankingImageExport } from "@/components/RankingImageExport";
import {
  buildProductRankings,
  type ProductRanking,
  type ProductRankingRecord,
} from "@/lib/product-ranking";
import { renderProductRankingImage } from "@/lib/product-ranking-image";

export function ProductRankingExport({
  records,
  scope,
  period,
  previousPeriod,
  monthsElapsed,
}: {
  records: ProductRankingRecord[];
  scope: string;
  period?: string;
  previousPeriod?: string;
  monthsElapsed: number;
}) {
  const products = useMemo(
    () => buildProductRankings(records, monthsElapsed),
    [records, monthsElapsed],
  );
  const renderImage = useCallback(
    (selected: ProductRanking[], date: string) =>
      renderProductRankingImage(selected, date, { scope, period, previousPeriod }),
    [scope, period, previousPeriod],
  );
  return (
    <RankingImageExport
      items={products}
      renderImage={renderImage}
      triggerLabel="Gerar ranking por produto"
      title="Ranking de parceiros por produto"
      description="Selecione até dois produtos. Ranking decrescente por %, com Gap TT, Média/mês e YoY %. Usa todos os parceiros autorizados ou a carteira do GN selecionado, como nas Torres. O filtro individual de parceiros não limita a imagem."
      firstLabel="Primeiro produto"
      secondLabel="Segundo produto"
      singleLabel="Somente um produto"
      imageAlt="Prévia do ranking de parceiros por produto"
      filenamePrefix="ranking-produtos"
    />
  );
}
