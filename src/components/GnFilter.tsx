import { useMemo, useState } from "react";
import { Check, ChevronDown, LoaderCircle, Search, UserRound } from "lucide-react";
import { usePartnerFilter } from "@/contexts/AppContexts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";

export function GnFilter() {
  const { role, selectedGnId, selectedGn, selectGn, gns, gnsLoading, gnsError, refetchGns } =
    usePartnerFilter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const normalize = (value: string) =>
      value
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLocaleLowerCase("pt-BR");
    return gns.filter((gn) => normalize(gn.name).includes(normalize(search)));
  }, [gns, search]);
  if (role !== "director") return null;
  const label = selectedGn?.name ?? (selectedGnId !== null ? "GN indisponível" : "Todos os GNs");
  const choose = (id: number | null) => {
    selectGn(id);
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          aria-label={`Filtrar GN: ${label}`}
          className="h-10 w-full min-w-0 justify-between gap-2 rounded-md border-input bg-card px-3 sm:w-[220px]"
        >
          <UserRound className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          {gnsLoading ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin" />
          ) : (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(320px,calc(100vw-32px))] p-0">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              aria-label="Buscar GN"
              placeholder="Buscar GN..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 pl-8"
            />
          </div>
        </div>
        <ScrollArea className="max-h-[320px] overflow-y-auto">
          <div role="group" aria-label="Carteira por GN" className="p-1">
            <button
              role="radio"
              aria-checked={selectedGnId === null}
              onClick={() => choose(null)}
              className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="w-4 shrink-0">
                {selectedGnId === null && <Check className="size-4 text-primary" />}
              </span>
              Todos os GNs
            </button>
            {gnsLoading ? (
              <p role="status" className="px-3 py-6 text-sm text-muted-foreground">
                Carregando GNs...
              </p>
            ) : gnsError ? (
              <div className="space-y-2 px-3 py-4 text-sm">
                <p role="alert">Não foi possível atualizar os GNs.</p>
                <Button variant="outline" size="sm" onClick={refetchGns}>
                  Tentar novamente
                </Button>
              </div>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-6 text-sm text-muted-foreground">
                {gns.length ? "Nenhum GN encontrado." : "Nenhum GN ativo cadastrado."}
              </p>
            ) : (
              filtered.map((gn) => (
                <button
                  key={gn.id}
                  role="radio"
                  aria-checked={selectedGnId === gn.id}
                  onClick={() => choose(gn.id)}
                  className="flex min-h-11 w-full items-start gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="mt-0.5 w-4 shrink-0">
                    {selectedGnId === gn.id && <Check className="size-4 text-primary" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{gn.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {gn.partnerIds.length
                        ? `${gn.partnerIds.length} parceiro(s)`
                        : "Sem parceiros vinculados"}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
