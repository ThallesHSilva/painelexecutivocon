import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { EMPTY_PARTNER_SCOPE, portfolioSelection, type GnPortfolio } from "@/lib/partner-filter";

/* ---------------- Theme ---------------- */
type Theme = "light" | "dark";
interface ThemeCtx {
  theme: Theme;
  toggle: () => void;
}
const ThemeContext = createContext<ThemeCtx | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("mp:theme") as Theme | null;
      const initial: Theme =
        stored ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      setTheme(initial);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    try {
      localStorage.setItem("mp:theme", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const value = useMemo(
    () => ({ theme, toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")) }),
    [theme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/* ---------------- Partner Filter ---------------- */
interface PartnerFilterCtx {
  selected: string[]; // empty = all
  explicitSelected: string[];
  effectiveSelected: string[];
  role: "admin" | "director" | "gn" | null;
  allowedPartnerIds: string[] | null;
  portfolioPartnerIds: string[] | null;
  hasNoPartnersInScope: boolean;
  selectedGnId: number | null;
  selectedGn: GnPortfolio | null;
  gns: GnPortfolio[];
  gnsLoading: boolean;
  gnsError: boolean;
  refetchGns: () => void;
  selectGn: (id: number | null) => void;
  setSelected: (ids: string[]) => void;
  toggle: (id: string) => void;
  clear: () => void;
  isAll: boolean;
}
const PartnerFilterContext = createContext<PartnerFilterCtx | null>(null);
const NO_GNS: GnPortfolio[] = [];
const NO_PARTNERS: string[] = [];

export function PartnerFilterProvider({ children }: { children: ReactNode }) {
  const [selectedPartners, setSelectedState] = useState<string[]>([]);
  const [selectedGnId, setSelectedGnId] = useState<number | null>(null);
  const [role, setRole] = useState<PartnerFilterCtx["role"]>(null);
  const [allowedPartnerIds, setAllowedPartnerIds] = useState<string[] | null>(null);
  const gnQuery = useQuery({
    queryKey: ["gn-portfolios"],
    enabled: role === "director",
    queryFn: async (): Promise<GnPortfolio[]> => {
      const response = await fetch("/api/director/gns", { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível carregar os GNs.");
      return ((await response.json()) as { gns: GnPortfolio[] }).gns;
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const gns = gnQuery.data ?? NO_GNS;
  const { refetch: reloadGns } = gnQuery;
  const refetchGns = useCallback(() => {
    void reloadGns();
  }, [reloadGns]);
  const selectedGn =
    role === "director" ? (gns.find((gn) => gn.id === selectedGnId) ?? null) : null;
  const portfolioPartnerIds = useMemo(
    () =>
      role === "gn"
        ? allowedPartnerIds
        : role === "director" && selectedGnId !== null
          ? (selectedGn?.partnerIds ?? NO_PARTNERS)
          : null,
    [role, allowedPartnerIds, selectedGnId, selectedGn],
  );
  const selected = useMemo(
    () => portfolioSelection(selectedPartners, portfolioPartnerIds),
    [selectedPartners, portfolioPartnerIds],
  );
  const hasNoPartnersInScope = portfolioPartnerIds !== null && portfolioPartnerIds.length === 0;

  useEffect(() => {
    try {
      const raw = localStorage.getItem("mp:partners");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSelectedState(parsed.filter((x) => typeof x === "string"));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: { user?: { role?: PartnerFilterCtx["role"]; partnerIds?: string[] } }) => {
        const sessionRole = payload.user?.role ?? null;
        const assigned = sessionRole === "gn" ? (payload.user?.partnerIds ?? []) : null;
        setRole(sessionRole);
        setAllowedPartnerIds(assigned);
        if (assigned) {
          setSelectedState((current) => current.filter((id) => assigned.includes(id)));
        }
      })
      .catch(() => undefined);
  }, []);

  const setSelected = useCallback((ids: string[]) => {
    setSelectedState(ids);
    try {
      localStorage.setItem("mp:partners", JSON.stringify(ids));
    } catch {
      /* ignore */
    }
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    },
    [selected, setSelected],
  );

  const clear = useCallback(() => setSelected([]), [setSelected]);
  const selectGn = useCallback(
    (id: number | null) => {
      setSelectedGnId(id);
      setSelected([]);
    },
    [setSelected],
  );

  const effectiveSelected = useMemo(
    () => (hasNoPartnersInScope ? [EMPTY_PARTNER_SCOPE] : selected),
    [hasNoPartnersInScope, selected],
  );
  const value = useMemo(
    () => ({
      selected,
      explicitSelected: selectedPartners,
      effectiveSelected,
      role,
      allowedPartnerIds,
      portfolioPartnerIds,
      hasNoPartnersInScope,
      selectedGnId,
      selectedGn,
      gns,
      gnsLoading: gnQuery.isPending,
      gnsError: gnQuery.isError,
      refetchGns,
      selectGn,
      setSelected,
      toggle,
      clear,
      isAll: selected.length === 0,
    }),
    [
      selected,
      selectedPartners,
      effectiveSelected,
      role,
      allowedPartnerIds,
      portfolioPartnerIds,
      hasNoPartnersInScope,
      selectedGnId,
      selectedGn,
      gns,
      gnQuery.isPending,
      gnQuery.isError,
      refetchGns,
      selectGn,
      setSelected,
      toggle,
      clear,
    ],
  );
  return <PartnerFilterContext.Provider value={value}>{children}</PartnerFilterContext.Provider>;
}

export function usePartnerFilter() {
  const ctx = useContext(PartnerFilterContext);
  if (!ctx) throw new Error("usePartnerFilter must be used inside PartnerFilterProvider");
  return ctx;
}
