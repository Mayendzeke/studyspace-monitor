import { createElement, useId, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function inlineParts(value: string): ReactNode[] {
  const token = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\x60([^\x60]+)\x60|\*\*([^*]+)\*\*|__([^_]+)__|~~([^~]+)~~|\*([^*]+)\*|_([^_]+)_/g;
  const output: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = token.exec(value)) !== null) {
    if (match.index > last) output.push(value.slice(last, match.index));
    const id = key++;
    if (match[1] && match[2]) {
      let safeUrl = "";
      try {
        const parsed = new URL(match[2]);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") safeUrl = parsed.href;
      } catch { /* Invalid Markdown links are displayed as text. */ }
      output.push(safeUrl
        ? createElement("a", { key: id, href: safeUrl, target: "_blank", rel: "noopener noreferrer" }, match[1])
        : match[0]);
    } else if (match[3] !== undefined) {
      output.push(createElement("code", { key: id, className: "monitor-mia-inline-code" }, match[3]));
    } else if (match[4] !== undefined || match[5] !== undefined) {
      output.push(createElement("strong", { key: id }, match[4] ?? match[5]));
    } else if (match[6] !== undefined) {
      output.push(createElement("del", { key: id }, match[6]));
    } else if (match[7] !== undefined || match[8] !== undefined) {
      output.push(createElement("em", { key: id }, match[7] ?? match[8]));
    }
    last = token.lastIndex;
  }
  if (last < value.length) output.push(value.slice(last));
  return output;
}

function isUnorderedList(line: string): boolean {
  return /^\s*[-*+]\s+/.test(line);
}
function isOrderedList(line: string): boolean {
  return /^\s*\d+[.)]\s+/.test(line);
}
function isHeading(line: string): boolean {
  return /^#{1,4}\s+/.test(line);
}
function isRule(line: string): boolean {
  return /^\s*(?:---+|___+|\*\s*\*\s*\*+)\s*$/.test(line);
}
function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}
function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  return /^\x60\x60\x60/.test(line) || isHeading(line) || /^>\s?/.test(line)
    || isUnorderedList(line) || isOrderedList(line) || isRule(line)
    || (line.includes("|") && isTableSeparator(lines[index + 1] ?? ""));
}
function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
}

type MiaFlowNode = { id: string; label: string };

function parseFlowchart(source: string): { nodes: MiaFlowNode[]; edges: Array<[string, string]> } | null {
  const lines = source.replace(/\r\n?/g, "\n").split("\n").map(line => line.trim()).filter(Boolean);
  if (!/^(?:flowchart|graph)\s+TD$/i.test(lines[0] || "")) return null;
  const nodes = new Map<string, MiaFlowNode>();
  const edges: Array<[string, string]> = [];
  const addNode = (part: string): MiaFlowNode | null => {
    const match = part.trim().match(/^([A-Za-z][\w-]*)(?:\[([^\]]+)\]|\{([^}]+)\})?$/);
    if (!match) return null;
    const node = { id: match[1], label: (match[2] ?? match[3] ?? match[1]).trim().slice(0, 90) };
    if (!nodes.has(node.id) && nodes.size < 7) nodes.set(node.id, node);
    return nodes.get(node.id) ?? null;
  };

  for (const line of lines.slice(1)) {
    if (line.startsWith("%%") || line.startsWith("classDef ") || line.startsWith("style ")) continue;
    const edge = line.match(/^(.+?)\s*-->\s*(.+)$/);
    if (edge) {
      const from = addNode(edge[1]);
      const to = addNode(edge[2]);
      if (from && to && from.id !== to.id && edges.length < 8) edges.push([from.id, to.id]);
    } else {
      addNode(line);
    }
  }
  return nodes.size >= 2 && edges.length ? { nodes: [...nodes.values()], edges } : null;
}

function wrapFlowLabel(label: string): string[] {
  const words = label.split(/\s+/);
  const rows: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? current + " " + word : word;
    if (next.length > 42 && current) {
      rows.push(current);
      current = word;
    } else current = next;
  }
  if (current) rows.push(current);
  return rows.slice(0, 2);
}

function MiaFlowchart({ nodes, edges }: { nodes: MiaFlowNode[]; edges: Array<[string, string]> }) {
  const unique = useId().replace(/:/g, "");
  const gradientId = "monitor-mia-flow-gradient-" + unique;
  const arrowId = "monitor-mia-flow-arrow-" + unique;
  const width = 640;
  const nodeHeight = 64;
  const rowGap = 42;
  const top = 22;
  const height = top * 2 + nodes.length * (nodeHeight + rowGap) - rowGap;
  const indexById = new Map<string, number>(nodes.map((node, index) => [node.id, index] as [string, number]));

  return createElement("div", { className: "monitor-mia-flowchart-wrap" },
    createElement("div", { className: "monitor-mia-flowchart-caption" }, "VISUAL LEARNING MAP"),
    createElement("svg", {
      className: "monitor-mia-flowchart",
      role: "img",
      "aria-label": "Visual flowchart explaining the learning concept",
      viewBox: "0 0 " + width + " " + height,
      width: "100%",
      height,
      preserveAspectRatio: "xMidYMin meet",
    },
      createElement("defs", null,
        createElement("linearGradient", { id: gradientId, x1: "0", y1: "0", x2: "1", y2: "1" },
          createElement("stop", { offset: "0%", stopColor: "#213B60" }),
          createElement("stop", { offset: "100%", stopColor: "#122945" })
        ),
        createElement("marker", { id: arrowId, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" },
          createElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#B9AEFF" })
        )
      ),
      ...edges.map(([from, to], edgeIndex) => {
        const fromIndex = indexById.get(from);
        const toIndex = indexById.get(to);
        if (fromIndex === undefined || toIndex === undefined || toIndex <= fromIndex) return null;
        const center = width / 2;
        const y1 = top + fromIndex * (nodeHeight + rowGap) + nodeHeight;
        const y2 = top + toIndex * (nodeHeight + rowGap) - 7;
        return createElement("path", {
          key: "edge-" + edgeIndex,
          d: "M " + center + " " + y1 + " V " + y2,
          fill: "none",
          stroke: "#8F83DB",
          strokeWidth: 2.5,
          strokeLinecap: "round",
          markerEnd: "url(#" + arrowId + ")",
          opacity: .9,
        });
      }),
      ...nodes.map((node, index) => {
        const x = 50;
        const y = top + index * (nodeHeight + rowGap);
        const labelRows = wrapFlowLabel(node.label);
        return createElement("g", { key: node.id },
          createElement("rect", { x, y, width: width - 100, height: nodeHeight, rx: 15, fill: "url(#" + gradientId + ")", stroke: "#8F83DB", strokeOpacity: .62, strokeWidth: 1.4 }),
          createElement("text", { x: width / 2, y: y + (labelRows.length === 1 ? 39 : 28), textAnchor: "middle", fill: "#F1F4FB", fontSize: 15, fontWeight: 650, fontFamily: "system-ui, sans-serif" },
            ...labelRows.map((row, rowIndex) => createElement("tspan", { key: rowIndex, x: width / 2, dy: rowIndex === 0 ? 0 : 18 }, row))
          ),
          createElement("text", { x: x + 17, y: y + 20, fill: "#BDB4FF", fontSize: 9, fontWeight: 800, letterSpacing: 1.1 }, String(index + 1).padStart(2, "0"))
        );
      })
    )
  );
}

function MiaCodeBlock({ code, language }: { code: string; language: string }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  if (language.toLowerCase() === "flowchart" || language.toLowerCase() === "mermaid") {
    const visual = parseFlowchart(code);
    if (visual) return createElement(MiaFlowchart, visual);
  }

  async function copyCode() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(code);
      setCopyState("copied");
      window.setTimeout(() => setCopyState(current => current === "copied" ? "idle" : current), 1600);
    } catch {
      setCopyState("failed");
      window.setTimeout(() => setCopyState(current => current === "failed" ? "idle" : current), 2200);
    }
  }

  return createElement("div", { className: "monitor-mia-code-block" },
    createElement("div", { className: "monitor-mia-code-toolbar" },
      createElement("span", null, language || "Code"),
      createElement("button", {
        type: "button",
        onClick: () => void copyCode(),
        "aria-label": copyState === "copied" ? "Code copied" : "Copy code",
        title: copyState === "failed" ? "Copy unavailable" : "Copy code",
      }, copyState === "copied" ? createElement(Check, { size: 14 }) : createElement(Copy, { size: 14 }),
      copyState === "copied" ? "Copied" : copyState === "failed" ? "Unavailable" : "Copy")
    ),
    createElement("pre", null, createElement("code", null, code))
  );
}

function MiaStudioMessageContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const fence = line.match(/^\x60\x60\x60\s*([\w.+-]*)\s*$/);
    if (fence) {
      const language = fence[1] || "";
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !/^\x60\x60\x60\s*$/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index += 1;
      blocks.push(createElement(MiaCodeBlock, { key: key++, code: code.join("\n"), language }));
      continue;
    }

    if (isHeading(line)) {
      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = heading[1].length;
        blocks.push(createElement("h" + level, { key: key++, className: "monitor-mia-md-heading" }, ...inlineParts(heading[2])));
      }
      index += 1;
      continue;
    }

    if (isRule(line)) {
      blocks.push(createElement("hr", { key: key++, className: "monitor-mia-md-rule" }));
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) quote.push(lines[index++].replace(/^>\s?/, ""));
      blocks.push(createElement("blockquote", { key: key++, className: "monitor-mia-md-quote" },
        createElement("p", null, ...inlineParts(quote.join(" ")))));
      continue;
    }

    if (line.includes("|") && isTableSeparator(lines[index + 1] ?? "")) {
      const headers = tableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) rows.push(tableCells(lines[index++]));
      const headerRow = createElement("tr", null, ...headers.map((cell, cellIndex) =>
        createElement("th", { key: cellIndex }, ...inlineParts(cell))));
      const bodyRows = rows.map((row, rowIndex) => createElement("tr", { key: rowIndex },
        ...headers.map((_, cellIndex) => createElement("td", { key: cellIndex }, ...inlineParts(row[cellIndex] ?? "")))));
      const table = createElement("table", { className: "monitor-mia-md-table" },
        createElement("thead", null, headerRow),
        createElement("tbody", null, ...bodyRows));
      blocks.push(createElement("div", { key: key++, className: "monitor-mia-md-table-wrap" }, table));
      continue;
    }

    if (isUnorderedList(line) || isOrderedList(line)) {
      const ordered = isOrderedList(line);
      const items: ReactNode[] = [];
      while (index < lines.length && (ordered ? isOrderedList(lines[index]) : isUnorderedList(lines[index]))) {
        const item = lines[index++].replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/, "");
        items.push(createElement("li", { key: items.length }, ...inlineParts(item)));
      }
      blocks.push(createElement(ordered ? "ol" : "ul", { key: key++, className: "monitor-mia-md-list" }, ...items));
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) paragraph.push(lines[index++].trim());
    blocks.push(createElement("p", { key: key++, className: "monitor-mia-md-paragraph" },
      ...paragraph.flatMap((part, partIndex) => partIndex === 0
        ? inlineParts(part)
        : [createElement("br", { key: "br-" + partIndex }), ...inlineParts(part)])));
  }

  return createElement("div", { className: "monitor-mia-message-content" }, ...blocks);
}

export default MiaStudioMessageContent;
