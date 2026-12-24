import test from "node:test";
import assert from "node:assert/strict";
import { chartsFile, detailedFile, reportDownload, statisticsFile } from "./reportExport.js";
import { DETAILED_REPORTS, groupReportRows, statisticTopics } from "./reportsModel.js";

const figures = (over = {}) => ({ records: 2, minimum: 100, average: 1500.456, maximum: 2900.5, total: 3000.91, ...over });
const [{ reports }] = statisticTopics([
  { key: "projectBudgets", overall: figures(), groups: [{ name: "On hold", ...figures() }] },
  { key: "projectCompletion", overall: figures({ average: 50 }), groups: [] },
  { key: "taskDurations", overall: null, groups: [] },
]);
const csvLines = (file) => reportDownload(file, "csv").content.slice(1).trimEnd().split("\r\n");

test("a managerial report downloads its groups and the overall figures", () => {
  const file = statisticsFile([reports[0]]);
  assert.deepEqual(csvLines(file), [
    "Report,Group,Records,Minimum,Average,Maximum,Total,Unit",
    "Project budgets,On hold,2,100,1500.46,2900.5,3000.91,EGP",
    "Project budgets,All,2,100,1500.46,2900.5,3000.91,EGP",
  ]);
  const text = reportDownload(file, "txt").content;
  assert.match(text, /WASLA - Project budgets\r\n=+\r\n/);
  assert.match(text, /On hold +2 +EGP 100 +EGP 1,500 +EGP 2,900\.50 +EGP 3,000\.91/);
});

test("all reports share one file; totals that mean nothing stay empty, and empty reports say so", () => {
  const file = statisticsFile(reports, "Managerial reports");
  assert.equal(csvLines(file).at(-1), "Project completion,All,2,100,50,2900.5,,%");
  const text = file.text.join("\n");
  assert.match(text, /Project completion\n-+/);
  assert.match(text, /Task duration\n-+\n.*\n\nNo records for this report yet\./);
});

test("a detailed report downloads every column in the order on screen", () => {
  const report = DETAILED_REPORTS.projects;
  const rows = [
    { projectName: "Small", status: "On hold", clientName: "Nile, Ltd", budget: 5, completion: 10.5, targetDate: "2027-01-05" },
    { projectName: "Large", status: "On hold", clientName: 'The "Hub"', budget: 50, completion: 20 },
  ];
  const choice = { groupBy: "status", sortBy: "budget", descending: true };
  const file = detailedFile(report, groupReportRows(report, rows, choice), { ...choice, order: "Highest first" });
  const lines = csvLines(file);
  assert.equal(lines[0].split(",").length, report.columns.length);
  assert.match(lines[0], /^Project,Status,Client,.*Completion \(%\).*Budget \(EGP\)/);
  assert.match(lines[1], /^Large,On hold,"The ""Hub""",/);
  assert.match(lines[2], /^Small,On hold,"Nile, Ltd",.*10\.5,2027-01-05/);
  assert.match(file.text.join("\n"), /Sorted by: Budget, highest first[^]*Status: On hold\n-+\n2 projects \| [^]*Large\n[^]*Small\n/);
});

test("names cannot run as spreadsheet formulas, and negative numbers stay numbers", () => {
  const file = chartsFile("Finance", [["Payments", [["=HYPERLINK(1)", -3], ["أحمد", 2]]]], "Only the first 100.");
  assert.deepEqual(csvLines(file), ["Chart,Name,Value", "Payments,'=HYPERLINK(1),-3", "Payments,أحمد,2"]);
  assert.ok(file.text.includes("Only the first 100."));
  assert.ok(reportDownload(file, "csv").content.startsWith("\uFEFF"));
});

test("files are named after the report and the day", () => {
  assert.match(reportDownload(chartsFile("Projects & staff", []), "txt").fileName, /^wasla-projects-staff-charts-\d{4}-\d\d-\d\d\.txt$/);
});
