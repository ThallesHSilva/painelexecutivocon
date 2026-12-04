import type { ServiceTower } from "./snapshot-types";

const key = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function towerRankingColumns(tower: ServiceTower) {
  const column = ["bgxpc", "xpc", "estxpc", "pc", "meta"].flatMap((label) =>
    tower.columns.filter((c) => key(c.label) === label && c.format === "percent"),
  )[0];
  return column ? [column] : [];
}
export function towerRanking(tower: ServiceTower) {
  const columns = towerRankingColumns(tower);
  return [...tower.rows].sort((a, b) => {
    for (const column of columns) {
      const av = a.values[column.key],
        bv = b.values[column.key];
      const left = typeof av === "number" && Number.isFinite(av) ? av : -Infinity;
      const right = typeof bv === "number" && Number.isFinite(bv) ? bv : -Infinity;
      if (left !== right) return left > right ? -1 : 1;
    }
    return columns.length ? a.partner.localeCompare(b.partner, "pt-BR") : 0;
  });
}

export function towerImageColumns(tower: ServiceTower) {
  // Match the commercial metric used in each reference, without summing percentages.
  const priorities =
    tower.id === "vivo-tech"
      ? ["esteira"]
      : tower.id === "aparelhos"
        ? ["bestguess", "ativado", "forecast"]
        : ["dados-avancados", "ti-recorrente", "voz", "vvn"].includes(tower.id)
          ? ["ativado", "forecast", "bestguess"]
          : ["bestguess", "bg", "ativado", "forecast", "esteira"];
  const metric =
    priorities.flatMap((label) => tower.columns.filter((c) => key(c.label) === label))[0] ??
    tower.columns.find((c) => c.format !== "percent");
  const ratio = towerRankingColumns(tower)[0];
  return { metric, ratio };
}

/** The PNG uses its own report canvas, independent of viewport size and app theme. */
export async function renderTowerRankingImage(
  towers: ServiceTower[],
  date: string,
  caption: { entity?: "gn" | "partner"; inferredTargets?: boolean; sharedPartners?: boolean } = {},
): Promise<Blob> {
  if (!towers.length || towers.length > 2) throw new Error("Selecione uma ou duas torres.");
  await document.fonts.ready;
  const isGn = caption.entity === "gn";
  const width = 1200,
    margin = 32,
    gap = 24,
    scale = 2;
  const columnWidth = (width - margin * 2 - gap * (towers.length - 1)) / towers.length;
  const palette = {
    ink: "#1B1030",
    secondary: "#4A4160",
    muted: "#756B88",
    line: "#ECE8F3",
    background: "#F5F3F9",
    white: "#FFFFFF",
    dark: "#1A0838",
    purple: "#660099",
    violet: "#3D0C7E",
    lavender: "#B48CE0",
    soft: "#F3ECFB",
    green: "#087447",
    greenBg: "#E3F6EE",
    amber: "#925A08",
    amberBg: "#FDF2DC",
    red: "#B42336",
    redBg: "#FCE7EB",
    neutral: "#756B88",
    neutralBg: "#F1EFF5",
  };
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Seu navegador não permite gerar a imagem.");
  const ctx = context;
  const font = (size: number, weight = 500) => {
    ctx.font = `${weight} ${size}px Inter, "Segoe UI", Arial, sans-serif`;
  };
  const wrap = (value: string, maxWidth: number, size: number, weight = 500) => {
    font(size, weight);
    const result: string[] = [];
    let line = "";
    for (const word of value.split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > maxWidth) {
        result.push(line);
        line = "";
      }
      for (const character of line ? ` ${word}` : word) {
        if (ctx.measureText(line + character).width > maxWidth && line) {
          result.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) result.push(line);
    return result.length ? result : [""];
  };
  const finite = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);
  const format = (value: unknown, money = false, percent = false) => {
    if (value == null || (typeof value === "number" && !finite(value))) return "—";
    if (typeof value !== "number") return String(value);
    return new Intl.NumberFormat(
      "pt-BR",
      percent
        ? { style: "percent", maximumFractionDigits: 0 }
        : money
          ? { style: "currency", currency: "BRL", maximumFractionDigits: 0 }
          : { maximumFractionDigits: 0 },
    ).format(value);
  };
  const status = (value: unknown) =>
    !finite(value) || value === 0
      ? { color: palette.neutral, background: palette.neutralBg }
      : value >= 1
        ? { color: palette.green, background: palette.greenBg }
        : value >= 0.8
          ? { color: palette.amber, background: palette.amberBg }
          : { color: palette.red, background: palette.redBg };
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  const data = towers.map((tower) => {
    const { metric, ratio } = towerImageColumns(tower);
    const money = !["altas-movel", "banda-larga", "vivo-tech"].includes(tower.id);
    const ranked = towerRanking(tower);
    const metricValue = (row: ServiceTower["rows"][number]) =>
      metric ? row.values[metric.key] : null;
    const numeric = [...ranked]
      .filter((row) => finite(metricValue(row)) && Number(metricValue(row)) > 0)
      .sort((a, b) => Number(metricValue(b)) - Number(metricValue(a)));
    const total = metric ? tower.total[metric.key] : null;
    const totalRatio = ratio ? tower.total[ratio.key] : null;
    const top = numeric.slice(0, 3);
    const share =
      finite(total) && total > 0
        ? top.reduce((sum, row) => sum + Number(metricValue(row)), 0) / total
        : null;
    const zeros = metric ? ranked.filter((row) => metricValue(row) === 0).length : 0;
    const missing = metric
      ? ranked.filter(
          (row) =>
            metricValue(row) == null ||
            (typeof metricValue(row) === "number" && !finite(metricValue(row))),
        ).length
      : 0;
    const hits = ratio
      ? ranked.filter((row) => finite(row.values[ratio.key]) && Number(row.values[ratio.key]) >= 1)
          .length
      : 0;
    const nameWidth = columnWidth - 350;
    const rowHeights = ranked.map((row) =>
      Math.max(
        46,
        wrap(row.partner, nameWidth, 15, 600).length * 19 + 16,
        wrap(format(metricValue(row), money), 126, 15, 600).length * 19 + 20,
      ),
    );
    const totalHeight = Math.max(60, wrap(format(total, money), 126, 16, 700).length * 20 + 24);
    const ratioLabel = ratio?.label ?? "x PC";
    const insights = [
      {
        title: "CONCENTRAÇÃO POR VOLUME",
        kind: "share",
        headline:
          share == null
            ? "Sem total positivo informado"
            : share > 1
              ? "Volumes excedem o total TT"
              : isGn && caption.sharedPartners
                ? `Top ${top.length} por volume (carteiras compartilhadas)`
                : `Top ${top.length} = ${format(share, false, true)} do total TT`,
        description: top.length
          ? top.map((row) => `${row.partner} (${format(metricValue(row), money)})`).join(" · ")
          : isGn
            ? "Nenhum GN com volume positivo."
            : "Nenhum parceiro com volume positivo.",
        color: palette.purple,
        background: palette.soft,
      },
      {
        title: "DESTAQUES DO RANKING",
        kind: "trophy",
        headline:
          isGn && (!ratio || !ranked.some((row) => finite(row.values[ratio.key])))
            ? "Sem percentual para classificar"
            : ranked.length
              ? `1º ${ranked[0].partner}${ratio ? ` · ${format(ranked[0].values[ratio.key], false, true)} em ${ratioLabel}` : ""}`
              : isGn
                ? "Sem GNs nesta torre"
                : "Sem parceiros nesta torre",
        description: ratio
          ? `${hits} ${isGn ? "GN(s)" : "parceiro(s)"} atingiram 100% ou mais.`
          : "Ordem conforme a base importada.",
        color: hits ? palette.green : palette.purple,
        background: hits ? palette.greenBg : palette.soft,
      },
      {
        title: "FOCO DO DIA",
        kind: "clock",
        headline: `${zeros + missing} carteira(s) para revisar`,
        description: `${zeros} com volume zero · ${missing} sem volume informado.`,
        color: palette.red,
        background: palette.redBg,
      },
    ].map((insight) => ({
      ...insight,
      height:
        47 +
        wrap(insight.headline, columnWidth - 106, 17, 750).length * 22 +
        wrap(insight.description, columnWidth - 106, 14).length * 19,
    }));
    const tableHeight = ranked.length ? rowHeights.reduce((sum, height) => sum + height, 0) : 100;
    const panelHeight =
      66 +
      36 +
      tableHeight +
      totalHeight +
      40 +
      insights.reduce((sum, insight) => sum + insight.height, 0) +
      24;
    return {
      tower,
      metric,
      ratio,
      money,
      ranked,
      total,
      totalRatio,
      numeric,
      rowHeights,
      totalHeight,
      insights,
      tableHeight,
      panelHeight,
      nameWidth,
    };
  });
  const panelY = 396;
  const height = panelY + Math.max(...data.map((item) => item.panelHeight)) + 74;
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  ctx.textBaseline = "alphabetic";
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string | CanvasGradient,
    radius = 12,
    stroke?: string,
  ) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  };
  const gradient = (x: number, y: number, w: number, from = palette.dark, to = palette.violet) => {
    const value = ctx.createLinearGradient(x, y, x + w, y + 90);
    value.addColorStop(0, from);
    value.addColorStop(1, to);
    return value;
  };
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color = palette.ink,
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
    color = palette.ink,
    weight = 500,
    lineHeight = size * 1.35,
  ) => {
    const lines = wrap(value, maxWidth, size, weight);
    lines.forEach((line, index) => text(line, x, y + index * lineHeight, size, color, weight));
    return lines.length * lineHeight;
  };
  const shadowCard = (x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.shadowColor = "rgba(61,12,126,0.10)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    box(x, y, w, h, palette.white, 18);
    ctx.restore();
  };
  const bar = (
    x: number,
    y: number,
    w: number,
    h: number,
    value: unknown,
    fill: string | CanvasGradient,
    background = palette.neutralBg,
  ) => {
    box(x, y, w, h, background, h / 2);
    if (finite(value) && value > 0) box(x, y, Math.max(h, w * clamp(value)), h, fill, h / 2);
  };
  const badge = (
    value: string,
    x: number,
    y: number,
    w: number,
    color: string,
    background: string,
  ) => {
    box(x, y, w, 28, background, 7);
    text(value, x + w / 2, y + 19, 14, color, 700, "center");
  };
  const icon = (kind: string, x: number, y: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    if (kind === "clock") {
      ctx.arc(11, 11, 9, 0, Math.PI * 2);
      ctx.moveTo(11, 5);
      ctx.lineTo(11, 11);
      ctx.lineTo(15, 14);
    } else if (kind === "share") {
      ctx.arc(10, 12, 8, -Math.PI / 2, Math.PI * 2);
      ctx.moveTo(10, 4);
      ctx.lineTo(10, 12);
      ctx.lineTo(18, 12);
      ctx.moveTo(14, 1);
      ctx.lineTo(14, 8);
      ctx.lineTo(21, 8);
      ctx.arc(14, 8, 7, 0, -Math.PI / 2, true);
    } else {
      ctx.moveTo(5, 2);
      ctx.lineTo(17, 2);
      ctx.lineTo(17, 9);
      ctx.bezierCurveTo(17, 16, 5, 16, 5, 9);
      ctx.closePath();
      ctx.moveTo(11, 14);
      ctx.lineTo(11, 20);
      ctx.moveTo(6, 21);
      ctx.lineTo(16, 21);
      ctx.moveTo(5, 4);
      ctx.lineTo(1, 4);
      ctx.bezierCurveTo(1, 10, 3, 11, 6, 11);
      ctx.moveTo(17, 4);
      ctx.lineTo(21, 4);
      ctx.bezierCurveTo(21, 10, 19, 11, 16, 11);
    }
    ctx.stroke();
    ctx.restore();
  };
  box(0, 0, width, height, palette.background, 0);
  box(0, 0, width, 236, gradient(0, 0, width, palette.dark, palette.purple), 0);
  const glow = ctx.createRadialGradient(width - 150, -30, 0, width - 150, -30, 500);
  glow.addColorStop(0, "rgba(180,140,224,.38)");
  glow.addColorStop(1, "rgba(180,140,224,0)");
  box(0, 0, width, 236, glow, 0);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.035)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 236);
    ctx.stroke();
  }
  for (let y = 0; y < 236; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
  text("TORRES DE SERVIÇO · ESCOPO AUTORIZADO", 48, 47, 13, "#D3B5F2", 600);
  text("Ranking Produtos CON", 48, 94, 36, palette.white, 800);
  font(36, 800);
  const titleWidth = ctx.measureText("Ranking Produtos CON").width;
  text(isGn ? "· GNs" : "· Parceiros B2B", 60 + titleWidth, 94, 28, "#DFD0EF", 400);
  text(
    isGn
      ? `Carteiras dos GNs · parceiros únicos no TT${caption.inferredTargets ? " · PC estimado" : ""}`
      : "Ranking completo do escopo autorizado",
    48,
    126,
    16,
    "#E2D5F0",
  );
  box(width - 264, 34, 216, 35, "rgba(255,255,255,.10)", 18, "rgba(255,255,255,.18)");
  box(width - 249, 48, 7, 7, "#5EE3A8", 4);
  text(`Imagem de ${date}`, width - 232, 57, 14, palette.white, 600);
  const partnerCount = new Set(
    towers.flatMap((tower) => tower.rows.map((row) => row.entityId ?? key(row.partner))),
  ).size;
  text(
    `${partnerCount} ${isGn ? "GN(s)" : "parceiro(s)"} no escopo`,
    width - 48,
    98,
    13,
    "#E2D5F0",
    500,
    "right",
  );

  data.forEach((item, index) => {
    const { tower, metric, ratio, money, total, totalRatio, numeric } = item;
    const x = margin + index * (columnWidth + gap);
    shadowCard(x, 174, columnWidth, 166);
    text(tower.title.toLocaleUpperCase("pt-BR"), x + 24, 204, 13, palette.purple, 750);
    text(metric?.label ?? "Valor", x + columnWidth - 24, 204, 13, palette.muted, 500, "right");
    const totalText = format(total, money);
    const totalSize = wrap(totalText, columnWidth - 150, 36, 800).length > 1 ? 26 : 36;
    paragraph(totalText, x + 24, 250, columnWidth - 150, totalSize, palette.ink, 800, 26);
    text(
      format(totalRatio, false, true),
      x + columnWidth - 24,
      246,
      30,
      palette.purple,
      800,
      "right",
    );
    text(ratio?.label ?? "x PC", x + columnWidth - 24, 267, 12, palette.muted, 500, "right");
    bar(
      x + 24,
      286,
      columnWidth - 48,
      7,
      totalRatio,
      gradient(x, 0, columnWidth, palette.violet, palette.lavender),
      palette.soft,
    );
    text(
      `${numeric.length} de ${tower.rows.length} com volume positivo`,
      x + 24,
      320,
      13,
      palette.secondary,
    );
    text("Total TT", x + columnWidth - 24, 320, 13, palette.muted, 500, "right");
  });
  text("RANKING POR PRODUTO", margin, 376, 13, palette.secondary, 750);
  const legend = [
    ["≥ 100%", palette.green],
    ["80–99%", palette.amber],
    ["< 80%", palette.red],
    ["Zero / sem dado", palette.neutral],
  ];
  let legendX = width - 474;
  legend.forEach(([label, color]) => {
    box(legendX, 366, 9, 9, color, 2);
    text(label, legendX + 15, 375, 12, palette.secondary);
    font(12);
    legendX += ctx.measureText(label).width + 40;
  });

  data.forEach((item, index) => {
    const {
      tower,
      metric,
      ratio,
      money,
      ranked,
      total,
      totalRatio,
      rowHeights,
      totalHeight,
      tableHeight,
      panelHeight,
      insights,
      nameWidth,
    } = item;
    const x = margin + index * (columnWidth + gap);
    const valueX = x + columnWidth - 270,
      ratioX = x + columnWidth - 132;
    shadowCard(x, panelY, columnWidth, panelHeight);
    box(x + 22, panelY + 23, 4, 22, gradient(x, 0, 10, palette.purple, palette.lavender), 2);
    text(tower.title, x + 38, panelY + 41, 20, palette.ink, 800);
    text(
      ratio ? `Por ${ratio.label}` : "Ordem da base",
      x + columnWidth - 22,
      panelY + 40,
      12,
      palette.muted,
      500,
      "right",
    );
    box(x, panelY + 66, columnWidth, 36, "#FBFAFD", 0);
    text("#", x + 22, panelY + 89, 12, palette.muted, 700);
    text(isGn ? "GN" : "PARCEIRO", x + 68, panelY + 89, 12, palette.muted, 700);
    text(
      (metric?.label ?? "Valor").toLocaleUpperCase("pt-BR"),
      valueX,
      panelY + 89,
      11,
      palette.muted,
      700,
    );
    text(
      (ratio?.label ?? "x PC").toLocaleUpperCase("pt-BR"),
      ratioX,
      panelY + 89,
      11,
      palette.muted,
      700,
    );
    let rowY = panelY + 102;
    const maxVolume = item.numeric.length ? Number(item.numeric[0].values[metric!.key]) : 0;
    ranked.forEach((row, position) => {
      const rowHeight = rowHeights[position];
      const volume = metric ? row.values[metric.key] : null;
      const percentage = ratio ? row.values[ratio.key] : null;
      const semantic = status(percentage);
      if (finite(percentage) && percentage >= 1) box(x, rowY, columnWidth, rowHeight, "#F4FAF7", 0);
      ctx.fillStyle = palette.line;
      ctx.fillRect(x, rowY, columnWidth, 1);
      const unranked = isGn && !finite(percentage);
      const medal = position < 3 && !unranked;
      const medalColors = [
        ["#F6D27A", "#E2AE3D", "#5A3B00"],
        ["#DDE0E8", "#A7ADBC", "#2F3442"],
        ["#E5AE86", "#C27A4A", "#4A2209"],
      ];
      const medalSet = medalColors[position];
      const medalFill = medal
        ? gradient(x + 18, rowY, 32, medalSet[0], medalSet[1])
        : palette.neutralBg;
      box(x + 18, rowY + (rowHeight - 26) / 2, 34, 26, medalFill, 7);
      text(
        unranked ? "—" : `${position + 1}º`,
        x + 35,
        rowY + rowHeight / 2 + 5,
        13,
        medal ? medalSet[2] : palette.muted,
        750,
        "center",
      );
      const nameLines = wrap(row.partner, nameWidth, 15, 600);
      paragraph(
        row.partner,
        x + 68,
        rowY + (rowHeight - nameLines.length * 19) / 2 + 15,
        nameWidth,
        15,
        volume == null ? palette.muted : palette.ink,
        600,
        19,
      );
      const volumeLines = wrap(format(volume, money), 126, 15, 600);
      const volumeY = rowY + (rowHeight - volumeLines.length * 19 - 6) / 2 + 14;
      paragraph(
        format(volume, money),
        valueX,
        volumeY,
        126,
        15,
        volume == null ? palette.muted : palette.ink,
        600,
        19,
      );
      if (finite(volume))
        bar(
          valueX,
          volumeY + volumeLines.length * 19 - 10,
          88,
          3,
          maxVolume > 0 ? volume / maxVolume : 0,
          palette.lavender,
          palette.line,
        );
      const percentText = format(percentage, false, true);
      font(14, 700);
      const badgeWidth = Math.max(54, ctx.measureText(percentText).width + 16);
      const badgeX = x + columnWidth - 20 - badgeWidth;
      const trackWidth = badgeX - ratioX - 10;
      if (trackWidth > 10)
        bar(ratioX, rowY + rowHeight / 2 - 3, trackWidth, 6, percentage, semantic.color);
      badge(
        percentText,
        badgeX,
        rowY + (rowHeight - 28) / 2,
        badgeWidth,
        semantic.color,
        semantic.background,
      );
      rowY += rowHeight;
    });
    if (!ranked.length) {
      text(
        isGn ? "Nenhum GN neste escopo" : "Nenhum parceiro neste escopo",
        x + columnWidth / 2,
        rowY + 55,
        16,
        palette.muted,
        500,
        "center",
      );
      rowY += tableHeight;
    }
    box(x, rowY, columnWidth, totalHeight, gradient(x, rowY, columnWidth), 0);
    text("Total TT", x + 68, rowY + totalHeight / 2 + 6, 16, palette.white, 750);
    const ttLines = wrap(format(total, money), 126, 16, 750);
    paragraph(
      format(total, money),
      valueX,
      rowY + (totalHeight - ttLines.length * 20) / 2 + 16,
      126,
      16,
      palette.white,
      750,
      20,
    );
    const ttText = format(totalRatio, false, true);
    font(14, 700);
    const ttWidth = Math.max(54, ctx.measureText(ttText).width + 16);
    const ttX = x + columnWidth - 20 - ttWidth;
    if (ttX - ratioX > 20)
      bar(
        ratioX,
        rowY + totalHeight / 2 - 3,
        ttX - ratioX - 10,
        6,
        totalRatio,
        palette.lavender,
        "rgba(255,255,255,.15)",
      );
    badge(
      ttText,
      ttX,
      rowY + (totalHeight - 28) / 2,
      ttWidth,
      palette.white,
      "rgba(255,255,255,.14)",
    );
    let insightY = rowY + totalHeight + 20;
    insights.forEach((insight) => {
      box(x + 20, insightY, columnWidth - 40, insight.height, "#FBFAFD", 12, palette.line);
      box(x + 34, insightY + 17, 38, 38, insight.background, 10);
      icon(insight.kind, x + 42, insightY + 25, insight.color);
      text(insight.title, x + 86, insightY + 26, 11, palette.muted, 700);
      const used = paragraph(
        insight.headline,
        x + 86,
        insightY + 51,
        columnWidth - 106,
        17,
        palette.ink,
        750,
        22,
      );
      paragraph(
        insight.description,
        x + 86,
        insightY + 56 + used,
        columnWidth - 106,
        14,
        palette.secondary,
        500,
        19,
      );
      insightY += insight.height + 12;
    });
  });
  text(
    isGn ? "TT consolidado de parceiros únicos." : "Totais e percentuais TT do escopo preservados.",
    margin,
    height - 30,
    13,
    palette.muted,
  );
  text(
    "— dado não informado · 0 zero informado",
    width - margin,
    height - 30,
    13,
    palette.muted,
    500,
    "right",
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Falha ao gerar PNG."))),
      "image/png",
    ),
  );
}
