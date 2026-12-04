import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { usePartnerFilter } from "@/contexts/AppContexts";
import { ACTIVITY_PAGES } from "@/lib/activity";

function trackActivity(
  action: "page_view" | "filter" | "export" | "interaction",
  filter?: "gn" | "partner",
  operation?: "tab" | "simulation" | "ranking",
) {
  const page = window.location.pathname;
  if (!Object.hasOwn(ACTIVITY_PAGES, page)) return;
  void fetch("/api/activity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, page, filter, operation }),
    keepalive: true,
  }).catch(() => undefined);
}
export function ActivityTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { role, selected, selectedGnId } = usePartnerFilter();
  const lastPage = useRef("");
  const filter = JSON.stringify([selected, selectedGnId]);
  const lastFilter = useRef<{ key: string; gn: number | null } | null>(null);
  useEffect(() => {
    if (!role || role === "admin" || !Object.hasOwn(ACTIVITY_PAGES, pathname)) return;
    if (lastPage.current !== pathname) {
      lastPage.current = pathname;
      trackActivity("page_view");
    }
  }, [role, pathname]);
  useEffect(() => {
    if (!role || role === "admin") return;
    const previous = lastFilter.current;
    lastFilter.current = { key: filter, gn: selectedGnId };
    if (previous && previous.key !== filter)
      trackActivity("filter", previous.gn !== selectedGnId ? "gn" : "partner");
  }, [role, filter, selectedGnId]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest("a[download]")) {
        trackActivity("export");
        return;
      }
      if (event.target.closest('[role="tab"]')) {
        trackActivity("interaction", undefined, "tab");
        return;
      }
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      const label = (
        button.getAttribute("aria-label") ||
        button.textContent ||
        ""
      ).toLocaleLowerCase("pt-BR");
      if (/simular|recalcular/.test(label)) trackActivity("interaction", undefined, "simulation");
      else if (/gerar.*ranking|gerar.*imagem/.test(label))
        trackActivity("interaction", undefined, "ranking");
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  return null;
}
