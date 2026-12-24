// The Reports page, one view at a time: managerial reports and detailed reports, both calculated by the
// database over every record, and the operational charts of the workspace.
import { useState } from "react";
import { BarChart3, Sigma, TableProperties } from "lucide-react";
import { Badge, Select, SkeletonRows } from "../../components/DashboardUI";
import { Cell, GroupTable } from "../../components/GroupedCards";
import { useAuth } from "../../context/AuthContext";
import { useAsyncResource } from "../../hooks/useAsyncResource";
import { loadDetailedReport, loadReportStatistics } from "../../services/domains/reportService";
import { can } from "./operations";
import ReportDownloads from "./ReportDownloads";
import { detailedFile, statisticsFile } from "./reportExport";
import Reports from "./Reports";
import { DETAILED_REPORTS, directionLabels, formatAverage, formatValue, groupReportRows, statisticTopics } from "./reportsModel";

/** Shows the loading and failure states of a report, then its content. */
function Loaded({ resource, label, children }) {
  if (resource.error && !resource.data) {
    return (
      <div className="ad-empty">
        <p role="alert">{resource.error.message}</p>
        <button type="button" className="ad-secondary" onClick={resource.reload}>Retry</button>
      </div>
    );
  }
  if (!resource.data) return <SkeletonRows label={label} />;
  return children(resource.data);
}

const recordCount = (n) => `${formatValue(n, "number")} ${n === 1 ? "record" : "records"}`;

/** The figures of a report or of one of its groups, in reading order; the average is the main one. */
function figuresOf(row, { format, total = true }) {
  return [
    { label: "Minimum", value: formatValue(row.minimum, format) },
    { label: "Average", value: formatAverage(row.average, format), main: true },
    { label: "Maximum", value: formatValue(row.maximum, format) },
    ...(total ? [{ label: "Total", value: formatValue(row.total, format) }] : []),
  ];
}

/** A large figure with its currency set small above it, so the number itself stays big. */
function BigValue({ children }) {
  return children.startsWith("EGP ") ? <><small>EGP</small>{children.slice(4)}</> : children;
}

/** Minimum to maximum as a band with the average marked, on the scale of the whole report. */
function RangeBar({ row, max }) {
  const at = (value) => `${max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0}%`;
  return (
    <span className="ad-rep-range" aria-hidden="true">
      <i style={{ insetInlineStart: `min(${at(row.minimum)}, calc(100% - 14px))`, insetInlineEnd: `calc(100% - ${at(row.maximum)})` }} />
      <b style={{ insetInlineStart: `clamp(2px, ${at(row.average)}, calc(100% - 2px))` }} />
    </span>
  );
}

function StatisticReport({ report }) {
  const { title, note, group, overall, groups } = report;
  return (
    <div className="ad-rep-open">
      <div className="ad-rep-title">
        <div>
          <h2>{title}</h2>
          <p>{note}{overall ? ` · ${recordCount(overall.records)}` : ""}</p>
        </div>
        {overall && <ReportDownloads label={title} build={() => statisticsFile([report])} />}
      </div>
      {overall ? (
        <>
          <dl className="ad-rep-figures">
            {figuresOf(overall, report).map((figure) => (
              <div key={figure.label} data-main={figure.main || undefined}>
                <dt>{figure.label}</dt>
                <dd><BigValue>{figure.value}</BigValue></dd>
              </div>
            ))}
          </dl>
          <section className="ad-rep-breakdown">
            <h3>By {group.toLowerCase()}</h3>
            <p className="ad-rep-key">Each bar runs from the minimum to the maximum. The upright line marks the average.</p>
            <ul>
              {groups.map((row) => (
                <li key={row.name}>
                  <div className="ad-rep-name">
                    <strong>{row.name}</strong>
                    <span>{recordCount(row.records)}</span>
                  </div>
                  <RangeBar row={row} max={overall.maximum} />
                  <dl className="ad-rep-numbers">
                    {figuresOf(row, report).map((figure) => (
                      <div key={figure.label} data-main={figure.main || undefined}>
                        <dt>{figure.label}</dt>
                        <dd>{figure.value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <p className="ad-empty">No records for this report yet.</p>
      )}
    </div>
  );
}

function ManagerialReports({ items }) {
  const topics = statisticTopics(items);
  const reports = topics.flatMap((topic) => topic.reports);
  const [chosen, setChosen] = useState(null);
  const report = reports.find((r) => r.key === chosen) ?? reports[0];
  return (
    <div className="ad-rep-split">
      <nav className="ad-rep-list" aria-label="Managerial reports">
        {topics.map((topic) => (
          <div key={topic.name}>
            <h2>{topic.name}</h2>
            {topic.reports.map((r) => (
              <button key={r.key} type="button" aria-pressed={r.key === report.key} onClick={() => setChosen(r.key)}>{r.title}</button>
            ))}
          </div>
        ))}
      </nav>
      {/* The same choice on a narrow screen, where the list would push the report off it. */}
      <div className="ad-rep-picker">
        <label>
          <span>Report</span>
          <Select label="Report" value={report.key} onChange={setChosen} options={reports.map((r) => ({ value: r.key, label: r.title }))} />
        </label>
      </div>
      <StatisticReport key={report.key} report={report} />
      <footer className="ad-rep-all">
        <p>All {reports.length} managerial reports in one file</p>
        <ReportDownloads label="all managerial reports" build={() => statisticsFile(reports, "Managerial reports")} />
      </footer>
    </div>
  );
}

const isNumeric = (format) => !["text", "date"].includes(format);

/** A main value of a detailed row with its related columns under it. What the rows are sorted by stands out. */
function DetailCell({ row, cell, column, groupBy, sortBy }) {
  const raw = row[cell.key];
  const value = cell.average ? formatAverage(raw, column.format) : formatValue(raw, column.format);
  const notes = (cell.notes ?? []).filter((note) => note.key !== groupBy);
  return (
    <Cell label={column.label} numeric={isNumeric(column.format) && !cell.bar}>
      {cell.badge ? <Badge>{value}</Badge> : <span data-sorted={cell.key === sortBy || undefined}>{value}</span>}
      {cell.bar && <span className="ad-rep-progress" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, raw ?? 0))}%` }} /></span>}
      {notes.map((note) => (
        <small key={note.key} data-alert={note.alert?.(row[note.key]) || undefined} data-sorted={note.key === sortBy || undefined}>
          {note.text(row[note.key])}
        </small>
      ))}
    </Cell>
  );
}

function DetailedTable({ name, rows }) {
  const report = DETAILED_REPORTS[name];
  const [groupBy, setGroupBy] = useState(report.groupBy[0]);
  const [sortBy, setSortBy] = useState(report.sort);
  const [direction, setDirection] = useState("desc");
  const columnOf = (key) => report.columns.find((c) => c.key === key);
  const directions = directionLabels(columnOf(sortBy).format);
  const cells = report.cells.filter((cell) => cell.key !== groupBy).map((cell) => ({ cell, column: columnOf(cell.key) }));
  const groups = groupReportRows(report, rows, { groupBy, sortBy, descending: direction === "desc" });
  return (
    <>
      <div className="ad-rep-controls">
        <label>
          <span>Group by</span>
          <Select label="Group by" value={groupBy} onChange={setGroupBy} options={report.groupBy.map((key) => ({ value: key, label: columnOf(key).label }))} />
        </label>
        <label>
          <span>Sort by</span>
          <Select label="Sort by" value={sortBy} onChange={setSortBy} options={report.columns.map((c) => ({ value: c.key, label: c.label }))} />
        </label>
        <label>
          <span>Order</span>
          <Select label="Order" value={direction} onChange={setDirection} options={[{ value: "desc", label: directions.desc }, { value: "asc", label: directions.asc }]} />
        </label>
      </div>
      {groups.length > 0 && (
        <div className="ad-rep-all">
          <p>Download this report as it is grouped and sorted here</p>
          <ReportDownloads label={`${report.title} report`} build={() => detailedFile(report, groups, { groupBy, sortBy, order: directions[direction] })} />
        </div>
      )}
      {groups.length === 0 && <p className="ad-empty">No records for this report yet.</p>}
      {groups.map((group) => (
        <section className="ad-rep-group" key={group.name}>
          <header>
            <h3>
              {columnOf(groupBy).label}: {group.name}
              <small>{group.rows.length} {report.noun[group.rows.length === 1 ? 0 : 1]}</small>
            </h3>
            <dl className="ad-rep-sums">
              {group.sums.map((sum) => (
                <div key={sum.label}>
                  <dt>{sum.label}</dt>
                  <dd>{sum.value}</dd>
                </div>
              ))}
            </dl>
          </header>
          <GroupTable
            label={`${report.title}, ${columnOf(groupBy).label}: ${group.name}`}
            headers={cells.map(({ cell, column }) => [column.label, isNumeric(column.format) && !cell.bar])}
          >
            {group.rows.map((row, index) => (
              <tr key={index} role="row">
                {cells.map(({ cell, column }) => (
                  <DetailCell key={cell.key} row={row} cell={cell} column={column} groupBy={groupBy} sortBy={sortBy} />
                ))}
              </tr>
            ))}
          </GroupTable>
        </section>
      ))}
    </>
  );
}

function DetailedReport({ name, mode }) {
  const resource = useAsyncResource((signal) => loadDetailedReport(name, { mode, signal }), [name, mode], { cacheKey: `report:${mode}:${name}` });
  return <Loaded resource={resource} label="Loading the report">{(rows) => <DetailedTable name={name} rows={rows} />}</Loaded>;
}

const VIEWS = [
  ["managerial", "Managerial reports", Sigma],
  ["detailed", "Detailed reports", TableProperties],
  ["charts", "Operational charts", BarChart3],
];

export default function ManagementReports({ db, profile }) {
  const { mode } = useAuth();
  const statistics = useAsyncResource((signal) => loadReportStatistics({ mode, signal }), [mode], { cacheKey: `report-statistics:${mode}` });
  const [view, setView] = useState("managerial");
  const [detail, setDetail] = useState("projects");
  // The supplier and material reports follow the same limits as the rest of the workspace.
  const details = Object.keys(DETAILED_REPORTS).filter((name) => can(profile, "Inventory") || !["suppliers", "materials"].includes(name));
  return (
    <div className="ad-rep">
      <div className="ad-rep-views" role="group" aria-label="Report type">
        {VIEWS.map(([key, label, Icon]) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>
            <Icon size={20} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {view === "managerial" && (
        <section className="wasla-panel" aria-label="Managerial reports">
          <Loaded resource={statistics} label="Loading the managerial reports">{(items) => <ManagerialReports items={items} />}</Loaded>
        </section>
      )}
      {view === "detailed" && (
        <section className="wasla-panel" aria-label="Detailed reports">
          <div className="ad-rep-detail">
            <div className="ad-rep-choices" role="group" aria-label="Detailed report">
              {details.map((name) => (
                <button key={name} type="button" aria-pressed={detail === name} onClick={() => setDetail(name)}>{DETAILED_REPORTS[name].title}</button>
              ))}
            </div>
            <DetailedReport key={detail} name={detail} mode={mode} />
          </div>
        </section>
      )}
      {view === "charts" && <Reports db={db} profile={profile} title="Operational charts" downloadable />}
    </div>
  );
}
