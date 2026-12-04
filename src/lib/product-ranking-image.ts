import type { ProductRanking, ProductRankingRow } from "./product-ranking";

export type ProductRankingCaption = {
  scope?: string;
  period?: string;
  previousPeriod?: string;
  entity?: "gn" | "partner";
};
const colors = {
  background: "#F5F3F9",
  ink: "#1B1030",
  muted: "#756B88",
  line: "#ECE8F3",
  dark: "#1A0838",
  purple: "#660099",
  lavender: "#B48CE0",
  soft: "#F3ECFB",
  green: "#087447",
  greenBg: "#E3F6EE",
  red: "#B42336",
  redBg: "#FCE7EB",
};
const columns = [
  { key: "attainment", label: "%", width: 100, percent: true },
  { key: "gap", label: "Gap TT", width: 140, percent: false },
  { key: "average", label: "Média/mês", width: 140, percent: false },
  { key: "yoy", label: "YoY %", width: 110, percent: true },
] as const;
const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
});

export async function renderProductRankingImage(
  products: ProductRanking[],
  date: string,
  caption: ProductRankingCaption = {},
): Promise<Blob> {
  if (!products.length || products.length > 2) throw new Error("Selecione um ou dois produtos.");
  await document.fonts.ready;
  const width = products.length === 1 ? 1100 : 1720,
    margin = 32,
    gap = 24,
    scale = 2;
  const panelWidth = (width - margin * 2 - (products.length - 1) * gap) / products.length;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Seu navegador não permite gerar a imagem.");
  const ctx = context;
  const font = (size: number, weight = 500) => {
    ctx.font = `${weight} ${size}px Inter, "Segoe UI", Arial, sans-serif`;
  };
  const wrap = (value: string, maxWidth: number, size: number, weight = 500) => {
    font(size, weight);
    const lines: string[] = [];
    let line = "";
    for (const word of value.split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > maxWidth) {
        lines.push(line);
        line = "";
      }
      for (const character of line ? ` ${word}` : word) {
        if (line && ctx.measureText(line + character).width > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  };
  const display = (value: number | null, percent: boolean) =>
    value == null || !Number.isFinite(value)
      ? "—"
      : (percent ? percentFormat : numberFormat).format(value);
  const numberStart = panelWidth - 24 - columns.reduce((sum, column) => sum + column.width, 0);
  const nameWidth = numberStart - 80;
  const cellLines = (row: ProductRankingRow) =>
    columns.map((column) =>
      wrap(display(row[column.key], column.percent), column.width - 24, 16, 650),
    );
  const rowHeight = (row: ProductRankingRow) =>
    Math.max(
      52,
      wrap(row.partner, nameWidth, 16, 600).length * 21 + 18,
      ...cellLines(row).map((lines) => lines.length * 21 + 20),
    );
  const headerHeight = Math.max(
    76,
    ...products.map((product) => wrap(product.title, panelWidth - 50, 23, 750).length * 29 + 38),
  );
  const summaryHeight = Math.max(
    126,
    ...products.map((product) => wrap(product.title, panelWidth - 190, 20, 750).length * 25 + 72),
  );
  const panelY = 194 + summaryHeight + 44;
  const panels = products.map((product) => ({
    product,
    heights: product.rows.map(rowHeight),
    totalHeight: rowHeight(product.total) + 8,
  }));
  const height =
    panelY +
    Math.max(
      ...panels.map(
        (panel) =>
          headerHeight +
          42 +
          (panel.heights.reduce((sum, value) => sum + value, 0) || 100) +
          panel.totalHeight,
      ),
    ) +
    32;
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string | CanvasGradient,
    radius: number | number[] = 12,
  ) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color = colors.ink,
    weight = 500,
    align: CanvasTextAlign = "left",
  ) => {
    font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
    ctx.textAlign = "left";
  };
  const paragraph = (
    value: string,
    x: number,
    y: number,
    maxWidth: number,
    size: number,
    color = colors.ink,
    weight = 500,
    align: CanvasTextAlign = "left",
  ) => {
    wrap(value, maxWidth, size, weight).forEach((line, index) =>
      text(line, x, y + index * (size + 5), size, color, weight, align),
    );
  };
  const gradient = (x: number, y: number, w: number) => {
    const paint = ctx.createLinearGradient(x, y, x + w, y + 100);
    paint.addColorStop(0, colors.dark);
    paint.addColorStop(1, colors.purple);
    return paint;
  };
  const card = (x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.shadowColor = "rgba(61,12,126,.10)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    box(x, y, w, h, "#FFFFFF", 18);
    ctx.restore();
  };
  box(0, 0, width, height, colors.background, 0);
  box(0, 0, width, 244, gradient(0, 0, width), 0);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.035)";
  for (let x = 0; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  for (let y = 0; y < 244; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
  text(
    caption.entity === "gn"
      ? "RESULTADO POR PRODUTO · GNs"
      : "RESULTADO POR PRODUTO · PARCEIROS B2B",
    48,
    47,
    13,
    "#D3B5F2",
    650,
  );
  text(
    caption.entity === "gn" ? "Ranking de GNs" : "Ranking de parceiros",
    48,
    96,
    38,
    "#FFFFFF",
    800,
  );
  paragraph(caption.scope ?? "Parceiros autorizados", 48, 131, width - 355, 16, "#E2D5F0");
  const period = [
    caption.period ? `Período: ${caption.period}` : "",
    caption.previousPeriod ? `Comparação: ${caption.previousPeriod}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (period) paragraph(period, 48, 161, width - 96, 14, "#E2D5F0");
  box(width - 264, 40, 216, 36, "rgba(255,255,255,.12)", 18);
  text(`Imagem de ${date}`, width - 156, 64, 14, "#FFFFFF", 650, "center");
  products.forEach((product, index) => {
    const x = margin + index * (panelWidth + gap);
    card(x, 194, panelWidth, summaryHeight);
    paragraph(product.title, x + 24, 228, panelWidth - 190, 20, colors.purple, 750);
    text(
      display(product.total.attainment, true),
      x + panelWidth - 24,
      252,
      34,
      colors.purple,
      800,
      "right",
    );
    text("Atingimento consolidado", x + panelWidth - 24, 280, 13, colors.muted, 500, "right");
    text(
      `${product.rows.length} ${caption.entity === "gn" ? "GN(s)" : "parceiro(s)"} · ordem decrescente por %`,
      x + 24,
      194 + summaryHeight - 23,
      13,
      colors.muted,
    );
  });
  text("RANKING POR % DE ATINGIMENTO", margin, panelY - 16, 13, colors.muted, 750);
  panels.forEach(({ product, heights, totalHeight }, index) => {
    const x = margin + index * (panelWidth + gap);
    const bodyHeight = heights.reduce((sum, value) => sum + value, 0) || 100;
    card(x, panelY, panelWidth, headerHeight + 42 + bodyHeight + totalHeight);
    box(x + 22, panelY + 24, 4, 26, colors.lavender, 2);
    paragraph(product.title, x + 38, panelY + 44, panelWidth - 60, 23, colors.ink, 750);
    const headingY = panelY + headerHeight;
    box(x, headingY, panelWidth, 42, "#FBFAFD", 0);
    text("#", x + 22, headingY + 27, 12, colors.muted, 700);
    text(caption.entity === "gn" ? "GN" : "PARCEIRO", x + 64, headingY + 27, 12, colors.muted, 700);
    let columnX = x + numberStart;
    columns.forEach((column) => {
      text(
        column.label,
        columnX + column.width - 12,
        headingY + 27,
        13,
        colors.muted,
        700,
        "right",
      );
      columnX += column.width;
    });
    let y = headingY + 42;
    const paintMetrics = (row: ProductRankingRow, rowY: number, h: number, total = false) => {
      let left = x + numberStart;
      columns.forEach((column, colIndex) => {
        const value = row[column.key];
        const lines = cellLines(row)[colIndex];
        const positive = value !== null && value >= (column.key === "attainment" ? 1 : 0);
        const color = total
          ? "#FFFFFF"
          : value === null
            ? colors.muted
            : column.key === "average"
              ? colors.ink
              : positive
                ? colors.green
                : colors.red;
        const right = left + column.width - 12;
        if (column.key === "attainment" && lines.length === 1) {
          const label = display(value, true);
          font(16, 700);
          const pillWidth = Math.min(
            column.width - 8,
            Math.max(58, ctx.measureText(label).width + 16),
          );
          box(
            right - pillWidth + 6,
            rowY + (h - 30) / 2,
            pillWidth,
            30,
            total
              ? "rgba(255,255,255,.14)"
              : value === null
                ? "#F1EFF5"
                : positive
                  ? colors.greenBg
                  : colors.redBg,
            7,
          );
          text(label, right - pillWidth / 2 + 6, rowY + h / 2 + 6, 16, color, 750, "center");
        } else {
          lines.forEach((line, lineIndex) =>
            text(
              line,
              right,
              rowY + (h - lines.length * 21) / 2 + 16 + lineIndex * 21,
              16,
              color,
              650,
              "right",
            ),
          );
        }
        left += column.width;
      });
    };
    product.rows.forEach((row, position) => {
      const h = heights[position];
      if ((row.attainment ?? 0) >= 1) box(x, y, panelWidth, h, "#F4FAF7", 0);
      ctx.fillStyle = colors.line;
      ctx.fillRect(x, y, panelWidth, 1);
      const medals = [
        ["#F6D27A", "#5A3B00"],
        ["#DDE0E8", "#2F3442"],
        ["#E5AE86", "#4A2209"],
      ];
      const medal =
        caption.entity === "gn" && row.attainment === null ? undefined : medals[position];
      box(x + 18, y + (h - 28) / 2, 34, 28, medal?.[0] ?? "#F1EFF5", 7);
      text(
        caption.entity === "gn" && row.attainment === null ? "—" : `${position + 1}º`,
        x + 35,
        y + h / 2 + 5,
        13,
        medal?.[1] ?? colors.muted,
        750,
        "center",
      );
      const names = wrap(row.partner, nameWidth, 16, 600);
      names.forEach((name, lineIndex) =>
        text(
          name,
          x + 64,
          y + (h - names.length * 21) / 2 + 16 + lineIndex * 21,
          16,
          colors.ink,
          600,
        ),
      );
      paintMetrics(row, y, h);
      y += h;
    });
    if (!product.rows.length) {
      text(
        caption.entity === "gn" ? "Nenhum GN neste produto" : "Nenhum parceiro neste produto",
        x + panelWidth / 2,
        y + 55,
        16,
        colors.muted,
        500,
        "center",
      );
      y += 100;
    }
    box(x, y, panelWidth, totalHeight, gradient(x, y, panelWidth), [0, 0, 18, 18]);
    text("Total TT", x + 64, y + totalHeight / 2 + 6, 16, "#FFFFFF", 750);
    paintMetrics(product.total, y, totalHeight, true);
  });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Falha ao gerar PNG."))),
      "image/png",
    ),
  );
}
