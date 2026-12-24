// Turns a report into the files it can be downloaded as: text to read or print, and CSV that opens in Excel.
// Each builder returns { name, text, rows }: `rows` is one flat table with its header first, holding raw
// numbers and ISO dates so a spreadsheet can calculate with them.
import { localIsoDate } from "../../utils/dateFormat.js";
import { formatAverage, formatValue } from "./reportsModel.js";

const EOL = "\r\n"; // Notepad and Excel on Windows both expect it
const UNITS = { money: "EGP", percent: "%", days: "days" };
const round = (value) => (value == null ? null : Math.round(value * 100) / 100);
const isText = (format) => format === "text" || format === "date";
const underline = (text, mark) => [text, mark.repeat(text.length)];
const heading = (title) => [...underline(`WASLA - ${title}`, "="), `Downloaded: ${formatValue(localIsoDate(), "date")}`, ""];

/** Lines of a text table: the first column reads from the left, the others line up on the right. */
function textTable(rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => row[i].length)));
  const lines = rows.map((row) => row.map((cell, i) => (i ? cell.padStart(widths[i]) : cell.padEnd(widths[i]))).join("   "));
  return [lines[0], "-".repeat(lines[0].length), ...lines.slice(1)];
}

/** One or more managerial reports: the figures of every group, then of all records. */
export function statisticsFile(reports, name) {
  const text = heading(reports.length === 1 ? reports[0].title : "Managerial reports");
  const rows = [["Report", "Group", "Records", "Minimum", "Average", "Maximum", "Total", "Unit"]];
  for (const report of reports) {
    const { title, note, group, format, overall, groups, total = true } = report;
    text.push(...(reports.length === 1 ? [note, ""] : [...underline(title, "-"), note, ""]));
    if (!overall) {
      text.push("No records for this report yet.", "");
      continue;
    }
    const all = [...groups, { ...overall, name: "All" }];
    text.push(
      ...textTable([
        [group, "Records", "Minimum", "Average", "Maximum", ...(total ? ["Total"] : [])],
        ...all.map((row) => [
          row.name,
          formatValue(row.records, "number"),
          formatValue(row.minimum, format),
          formatAverage(row.average, format),
          formatValue(row.maximum, format),
          ...(total ? [formatValue(row.total, format)] : []),
        ]),
      ]),
      "",
    );
    rows.push(...all.map((row) => [title, row.name, row.records, row.minimum, round(row.average), row.maximum, total ? row.total : null, UNITS[format] ?? ""]));
  }
  return { name: name ?? reports[0].title, text, rows };
}

/** A detailed report as it is grouped and sorted on screen, with every column. */
export function detailedFile(report, groups, { groupBy, sortBy, order }) {
  const labelOf = (key) => report.columns.find((c) => c.key === key).label;
  const text = [...heading(`${report.title} report`), `Grouped by: ${labelOf(groupBy)}`, `Sorted by: ${labelOf(sortBy)}, ${order.toLowerCase()}`, ""];
  if (groups.length === 0) text.push("No records for this report yet.", "");
  const [main, ...others] = report.columns.filter((c) => c.key !== groupBy);
  const width = Math.max(...others.map((c) => c.label.length)) + 1;
  for (const group of groups) {
    text.push(...underline(`${labelOf(groupBy)}: ${group.name}`, "-"));
    text.push([`${group.rows.length} ${report.noun[group.rows.length === 1 ? 0 : 1]}`, ...group.sums.map((sum) => `${sum.label}: ${sum.value}`)].join(" | "), "");
    for (const row of group.rows) {
      text.push(formatValue(row[main.key], main.format));
      text.push(...others.map((c) => `  ${`${c.label}:`.padEnd(width)}  ${formatValue(row[c.key], c.format)}`), "");
    }
  }
  const rows = [
    report.columns.map((c) => (UNITS[c.format] ? `${c.label} (${UNITS[c.format]})` : c.label)),
    ...groups.flatMap((group) => group.rows.map((row) => report.columns.map((c) => (isText(c.format) ? row[c.key] : round(row[c.key]))))),
  ];
  return { name: `${report.title} report`, text, rows };
}

/** The operational charts of one topic, as the values behind the bars. `note` says what they leave out. */
export function chartsFile(topic, charts, note) {
  const text = [...heading(`${topic} charts`), ...(note ? [note, ""] : [])];
  for (const [title, values] of charts) {
    text.push(...underline(title, "-"));
    text.push(...(values.length ? textTable([["Name", "Value"], ...values.map(([label, value]) => [String(label), formatValue(value, title.includes("(%)") ? "percent" : "number")])]) : ["No records available for this metric."]), "");
  }
  return { name: `${topic} charts`, text, rows: [["Chart", "Name", "Value"], ...charts.flatMap(([title, values]) => values.map(([label, value]) => [title, label, value]))] };
}

/** One CSV field. Text a spreadsheet would run as a formula is marked as plain text: names come from sign-up forms. */
function csvField(value) {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** File name, type and content of a built report as "txt" or "csv". The leading mark makes Excel read Arabic names correctly. */
export function reportDownload(file, type) {
  const slug = file.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const lines = type === "csv" ? file.rows.map((row) => row.map(csvField).join(",")) : file.text;
  return {
    fileName: `wasla-${slug}-${localIsoDate()}.${type}`,
    mimeType: type === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8",
    content: `\uFEFF${lines.join(EOL).trimEnd()}${EOL}`,
  };
}
