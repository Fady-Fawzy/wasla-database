import assert from "node:assert/strict";
import test from "node:test";
import { clientJobs, paymentTotals } from "./clientJobs.js";

const request = (extra) => ({ id: 1, displayRef: "WR-01", title: "Boundary wall", status: "Pending", ...extra });
const only = (data) => {
  const jobs = clientJobs(data);
  assert.equal(jobs.length, 1);
  return jobs[0];
};

test("a request moves through review, visit, quotation and construction, and says whose turn it is", () => {
  const approved = request({ status: "Approved" });
  const visit = (status) => [{ id: 9, workRequestIds: [1], status, date: "2027-01-05T10:00:00Z" }];
  const quote = (extra) => ({ id: 5, workRequestId: 1, decisionStatus: "Pending", canRespond: true, validUntilDate: "2027-02-01", ...extra });
  const seen = [
    only({ requests: [request()] }),
    only({ requests: [approved] }),
    only({ requests: [approved], inspections: visit("Requested") }),
    only({ requests: [approved], inspections: visit("Completed") }),
    only({ requests: [approved], inspections: visit("Completed"), quotations: [quote()] }),
    only({ requests: [approved], quotations: [quote({ decisionStatus: "Rejected", canRespond: false })] }),
    only({ requests: [approved], quotations: [quote({ decisionStatus: "Accepted", canRespond: false })] }),
  ].map((job) => [job.step, job.turn, job.target[0]]);
  assert.deepEqual(seen, [
    [0, "wasla", "requests"],
    [1, "you", "inspectionForm"],
    [1, "wasla", "inspections"],
    [2, "wasla", "requests"],
    [2, "you", "quotes"],
    [2, "wasla", "requests"],
    [3, "wasla", "requests"],
  ]);
});

test("several open quotations on one request are compared, not opened one by one", () => {
  const quotations = [5, 6].map((id) => ({ id, proposedTotalAmount: id === 5 ? 9000 : 4000, workRequestId: 1, decisionStatus: "Pending", canRespond: true }));
  const job = only({ requests: [request({ status: "Approved" })], quotations });
  assert.deepEqual(job.target, ["compare", 1]);
  assert.match(job.detail, /From EGP 4,000/);
});

test("a started project replaces its request, and finished or cancelled work is left out", () => {
  const data = {
    requests: [request({ status: "Approved" }), request({ id: 2, status: "Cancelled" }), request({ id: 3, status: "Rejected" }), request({ id: 4, status: "Approved" })],
    quotations: [{ id: 5, workRequestId: 1, decisionStatus: "Accepted" }, { id: 7, workRequestId: 4, decisionStatus: "Accepted" }],
    projects: [
      { id: 10, name: "East Cairo", status: "In progress", completionPercent: 64, clientQuotationId: 5 },
      { id: 11, name: "Site office", status: "Completed", completionPercent: 100, clientQuotationId: 7 },
    ],
  };
  const job = only(data);
  assert.deepEqual([job.title, job.step, job.progress], ["East Cairo", 3, 64]);
});

test("work waiting for the client comes first", () => {
  const requests = [request(), request({ id: 2, title: "Annex", status: "Approved" })];
  assert.deepEqual(clientJobs({ requests }).map((job) => job.title), ["Annex", "Boundary wall"]);
});

test("payment totals never go past the approved amount or divide by zero", () => {
  assert.equal(paymentTotals({}).verifiedPercent, 0);
  const totals = paymentTotals({
    projects: [{ approvedBudget: 1000 }],
    payments: [{ status: "Verified", amount: 900 }, { status: "Pending", amount: 300 }, { status: "Rejected", amount: 500 }],
  });
  assert.deepEqual([totals.remaining, totals.verifiedPercent, totals.checkingPercent, totals.checkingCount], [100, 90, 10, 1]);
});

test("a visit whose time passed unconfirmed asks for a new time; a confirmed one waits for WASLA", () => {
  const requests = [request({ status: "Approved" })];
  const visit = (status) => [{ id: 9, workRequestIds: [1], status, date: "2026-01-05T10:00:00Z" }];
  const at = (status, now) => clientJobs({ requests, inspections: visit(status) }, Date.parse(now))[0];
  assert.deepEqual([at("Requested", "2026-01-06").turn, ...at("Requested", "2026-01-06").target], ["you", "rescheduleForm", 9]);
  assert.deepEqual([at("Scheduled", "2026-01-06").turn, ...at("Scheduled", "2026-01-06").target], ["wasla", "inspections", 9]);
  assert.equal(at("Requested", "2026-01-04").state, "Visit requested");
  assert.equal(at("In progress", "2026-01-06").state, "Visit under way");
});

test("booking from a job opens the form on that job's request", () => {
  const job = clientJobs({ requests: [request({ status: "Approved" })] })[0];
  assert.deepEqual(job.target, ["inspectionForm", undefined, undefined, { workRequestId: 1 }]);
});
