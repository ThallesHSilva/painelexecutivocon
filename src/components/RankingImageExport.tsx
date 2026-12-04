import { useEffect, useState } from "react";
import { Download, ImageDown, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";

const filenamePart = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-]+/g, "-")
    .toLowerCase();

export function RankingImageExport<T extends { id: string; title: string }>({
  items,
  activeIndex = 0,
  renderImage,
  triggerLabel,
  title,
  description,
  firstLabel,
  secondLabel,
  singleLabel,
  imageAlt,
  filenamePrefix,
  comparison,
}: {
  items: T[];
  activeIndex?: number;
  renderImage: (selected: T[], date: string) => Promise<Blob>;
  triggerLabel: string;
  title: string;
  description: string;
  firstLabel: string;
  secondLabel: string;
  singleLabel: string;
  imageAlt: string;
  filenamePrefix: string;
  comparison?: {
    value: "partners" | "gns";
    onChange: (value: "partners" | "gns") => void;
    loading: boolean;
    error: boolean;
    retry: () => void;
  };
}) {
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState(0);
  const [second, setSecond] = useState(-1);
  const [date, setDate] = useState(() =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date()),
  );
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let url = "";
    setPreview("");
    setError("");
    if (comparison?.loading) return;
    if (comparison?.error) {
      setError("Não foi possível carregar os GNs. Tente novamente.");
      return;
    }
    if (!items.length) {
      setError("Nenhum dado disponível para esta comparação.");
      return;
    }
    const selected = [items[first], second >= 0 ? items[second] : null].filter((t): t is T => !!t);
    if (!selected.length || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Selecione uma opção e uma data válida.");
      return;
    }
    void renderImage(selected, date.split("-").reverse().join("/"))
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível gerar a imagem. Feche e tente novamente.");
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, items, first, second, date, renderImage, comparison?.loading, comparison?.error]);
  const control =
    "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (value) {
          const index = Math.min(activeIndex, Math.max(0, items.length - 1));
          setFirst(index);
          setSecond(index + 1 < items.length ? index + 1 : -1);
        }
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={!items.length && !comparison}>
          <ImageDown className="mr-2 size-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[94dvh] max-w-4xl flex-col overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {comparison && (
          <label className="shrink-0 space-y-1 text-sm font-medium">
            Comparar
            <select
              className={control}
              value={comparison.value}
              onChange={(e) => {
                comparison.onChange(e.target.value as "partners" | "gns");
                setFirst(0);
                setSecond(-1);
                setPreview("");
              }}
            >
              <option value="partners">Parceiros</option>
              <option value="gns">GNs</option>
            </select>
          </label>
        )}
        <div className="grid shrink-0 gap-3 sm:grid-cols-3">
          <label className="space-y-1 text-sm font-medium">
            {firstLabel}
            <select
              className={control}
              disabled={comparison?.loading || !items.length}
              value={first}
              onChange={(e) => {
                const next = Number(e.target.value);
                setFirst(next);
                if (next === second) setSecond(-1);
              }}
            >
              {items.map((t, i) => (
                <option key={t.id} value={i}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">
            {secondLabel}
            <select
              className={control}
              disabled={comparison?.loading || !items.length}
              value={second}
              onChange={(e) => setSecond(Number(e.target.value))}
            >
              <option value={-1}>{singleLabel}</option>
              {items.map(
                (t, i) =>
                  i !== first && (
                    <option key={t.id} value={i}>
                      {t.title}
                    </option>
                  ),
              )}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">
            Data da imagem
            <input
              type="date"
              className={control}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        <div
          className="min-h-24 flex-1 overflow-y-auto rounded-md border bg-muted p-2"
          aria-busy={!preview && !error}
        >
          {error ? (
            <div role="alert" className="p-6 text-sm text-destructive">
              {error}
              {comparison?.error && (
                <Button className="ml-3" variant="outline" onClick={comparison.retry}>
                  Tentar novamente
                </Button>
              )}
            </div>
          ) : preview ? (
            <img src={preview} alt={imageAlt} className="mx-auto h-auto w-full" />
          ) : (
            <p role="status" className="flex items-center justify-center gap-2 p-10 text-sm">
              <LoaderCircle className="size-4 animate-spin" />
              {comparison?.loading ? "Carregando carteiras dos GNs…" : "Gerando imagem…"}
            </p>
          )}
        </div>
        <div className="flex shrink-0 justify-end">
          <Button disabled={!preview || !!error} asChild={!!preview && !error}>
            {preview && !error ? (
              <a
                href={preview}
                download={`${filenamePrefix}-${filenamePart(items[first]?.id ?? "ranking")}${second >= 0 ? `-${filenamePart(items[second]?.id ?? "ranking")}` : ""}-${date}.png`}
              >
                <Download className="mr-2 size-4" />
                Baixar PNG
              </a>
            ) : (
              <span>
                <Download className="mr-2 size-4" />
                Baixar PNG
              </span>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
