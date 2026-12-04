import { useCallback, useMemo } from "react";
import { RankingImageExport } from "@/components/RankingImageExport";
import {
  buildProductRankings,
  type ProductRanking,
  type ProductRankingRecord,
} from "@/lib/product-ranking";
import { renderProductRankingImage } from "@/lib/product-ranking-image";
import { useGnRankings } from "@/hooks/useGnRankings";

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
  const gn = useGnRankings();
  const partnerProducts = useMemo(
    () => buildProductRankings(records, monthsElapsed),
    [records, monthsElapsed],
  );
  const products = gn.isGn ? (gn.data?.products ?? []) : partnerProducts;
  const renderImage = useCallback(
    (selected: ProductRanking[], date: string) =>
      renderProductRankingImage(selected, date, {
        scope: gn.isGn ? "Carteiras dos GNs · parceiros únicos no TT" : scope,
        period: gn.isGn ? gn.data?.source.period : period,
        previousPeriod: gn.isGn ? gn.data?.source.previousPeriod : previousPeriod,
        entity: gn.isGn ? "gn" : "partner",
      }),
    [scope, period, previousPeriod, gn.isGn, gn.data?.source],
  );
  return (
    <RankingImageExport
      items={products}
      comparison={gn.comparison}
      renderImage={renderImage}
      triggerLabel="Gerar ranking por produto"
      title={gn.isGn ? "Ranking de GNs por produto" : "Ranking de parceiros por produto"}
      description={
        gn.isGn
          ? "Selecione até dois produtos. Compara todos os GNs ativos com dados, somando a carteira antes de calcular %, Gap TT, Média/mês e YoY %. Os filtros da tela não limitam esta comparação. Parceiros compartilhados entram em cada GN; o TT conta cada parceiro uma única vez."
          : "Selecione até dois produtos. Ranking decrescente por %, com Gap TT, Média/mês e YoY %. Usa todos os parceiros autorizados ou a carteira do GN selecionado, como nas Torres. O filtro individual de parceiros não limita a imagem."
      }
      firstLabel="Primeiro produto"
      secondLabel="Segundo produto"
      singleLabel="Somente um produto"
      imageAlt={
        gn.isGn
          ? "Prévia do ranking de GNs por produto"
          : "Prévia do ranking de parceiros por produto"
      }
      filenamePrefix={gn.isGn ? "ranking-produtos-gns" : "ranking-produtos"}
    />
  );
}
