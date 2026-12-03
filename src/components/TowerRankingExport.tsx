import { RankingImageExport } from "@/components/RankingImageExport";
import { renderTowerRankingImage } from "@/lib/tower-ranking-image";
import type { ServiceTower } from "@/lib/snapshot-types";

export function TowerRankingExport({
  towers,
  activeIndex,
}: {
  towers: ServiceTower[];
  activeIndex: number;
}) {
  return (
    <RankingImageExport
      items={towers}
      activeIndex={activeIndex}
      renderImage={renderTowerRankingImage}
      triggerLabel="Gerar imagem do ranking"
      title="Imagem do ranking"
      description="Template automático com o ranking completo dos parceiros autorizados e os totais TT da base. A seleção de foco da tela não limita esta imagem."
      firstLabel="Primeira torre"
      secondLabel="Segunda torre"
      singleLabel="Somente uma torre"
      imageAlt="Prévia da imagem do ranking das torres selecionadas"
      filenamePrefix="ranking"
    />
  );
}
