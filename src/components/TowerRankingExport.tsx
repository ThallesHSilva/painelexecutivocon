import { RankingImageExport } from "@/components/RankingImageExport";
import { renderTowerRankingImage } from "@/lib/tower-ranking-image";
import type { ServiceTower } from "@/lib/snapshot-types";
import { useCallback } from "react";
import { useGnRankings } from "@/hooks/useGnRankings";

export function TowerRankingExport({
  towers,
  activeIndex,
}: {
  towers: ServiceTower[];
  activeIndex: number;
}) {
  const gn = useGnRankings();
  const renderImage = useCallback(
    (selected: ServiceTower[], date: string) =>
      renderTowerRankingImage(selected, date, {
        entity: gn.isGn ? "gn" : "partner",
        inferredTargets: gn.data?.hasInferredTargets,
        sharedPartners: gn.data?.hasSharedPartners,
      }),
    [gn.isGn, gn.data?.hasInferredTargets, gn.data?.hasSharedPartners],
  );
  return (
    <RankingImageExport
      items={gn.isGn ? (gn.data?.towers ?? []) : towers}
      comparison={gn.comparison}
      activeIndex={activeIndex}
      renderImage={renderImage}
      triggerLabel="Gerar imagem do ranking"
      title={gn.isGn ? "Ranking de GNs por torre" : "Imagem do ranking"}
      description={
        gn.isGn
          ? "Compara todos os GNs ativos com dados, consolidando as carteiras. Os filtros da tela não limitam a comparação. Percentuais usam o PC consolidado; quando inferido a partir do indicador e do %, pode haver arredondamento. Sem base suficiente, mostra —. Parceiros compartilhados entram em cada GN; o TT conta parceiros únicos."
          : "Template automático com o ranking completo dos parceiros autorizados e os totais TT da base. A seleção de foco da tela não limita esta imagem."
      }
      firstLabel="Primeira torre"
      secondLabel="Segunda torre"
      singleLabel="Somente uma torre"
      imageAlt="Prévia da imagem do ranking das torres selecionadas"
      filenamePrefix={gn.isGn ? "ranking-torres-gns" : "ranking"}
    />
  );
}
