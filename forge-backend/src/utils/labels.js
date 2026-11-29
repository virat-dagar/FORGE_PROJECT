// Fixed palette. The server rejects any label not listed here.
const LABEL_PALETTE = ["backend", "frontend", "ui", "auth", "perf", "core", "feature", "bug", "docs", "audit"];

function validateLabels(labels) {
  if (!Array.isArray(labels)) return "labels must be a list";
  if (labels.length > 5) return "a task can have at most 5 labels";
  const unknown = labels.filter((label) => !LABEL_PALETTE.includes(label));
  if (unknown.length) return `unknown label: ${unknown.join(", ")}`;
  return null;
}

module.exports = { LABEL_PALETTE, validateLabels };
