import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePartnerFilter } from "@/contexts/AppContexts";
import type { GnRankingPayload } from "@/lib/gn-ranking";

export function useGnRankings() {
  const { role } = usePartnerFilter();
  const [mode, setMode] = useState<"partners" | "gns">("partners");
  const isGn = role === "director" && mode === "gns";
  const query = useQuery({
    queryKey: ["gn-rankings"],
    enabled: isGn,
    staleTime: 0,
    queryFn: async () => {
      const response = await fetch("/api/director/rankings", { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível carregar o ranking de GNs.");
      return (await response.json()) as GnRankingPayload;
    },
  });
  return {
    isGn,
    data: query.data,
    comparison:
      role === "director"
        ? {
            value: mode,
            onChange: setMode,
            loading: isGn && query.isPending,
            error: isGn && query.isError,
            retry: () => {
              void query.refetch();
            },
          }
        : undefined,
  };
}
