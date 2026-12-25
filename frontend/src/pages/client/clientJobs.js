// Works out, from the client's own records, where each job stands and whose turn it is. Nothing is stored.
import { formatDate, formatDateTime, formatDueDate } from "../../utils/dateFormat.js";
import { money } from "../admin/operations.js";
import { isOpenInspection } from "./clientState.js";

export const JOB_STEPS = ["Request", "Visit", "Quote", "Build", "Handover"];

const [REQUEST, VISIT, QUOTATION, CONSTRUCTION] = [0, 1, 2, 3];
const newestFirst = (a, b) => Number(b.id) - Number(a.id);

function projectJob(project, request) {
  const onHold = project.status === "On hold";
  const lead = project.engineerName && project.engineerName !== "—" ? `Lead engineer ${project.engineerName}` : null;
  const target = project.targetDate ? `Target ${formatDate(project.targetDate)}` : null;
  return {
    key: `project-${project.id}`,
    title: project.name || request?.title,
    reference: project.displayRef,
    step: CONSTRUCTION,
    turn: "wasla",
    state: onHold ? "On hold" : "Under construction",
    detail: onHold ? "WASLA has paused the work for now." : [lead, target].filter(Boolean).join(" · "),
    progress: project.completionPercent,
    paused: onHold,
    target: ["projects", project.id],
  };
}

function requestJob(request, { quotations, inspections, now }) {
  const base = { key: `request-${request.id}`, title: request.title, reference: request.displayRef, target: ["requests", request.id] };
  const quotes = quotations.filter((quote) => quote.workRequestId === request.id);
  const toDecide = quotes.filter((quote) => quote.canRespond);
  if (quotes.some((quote) => quote.decisionStatus === "Accepted")) {
    return { ...base, step: CONSTRUCTION, turn: "wasla", state: "Quotation accepted", detail: "WASLA is setting up your project." };
  }
  if (toDecide.length) {
    const deadline = toDecide.map((quote) => quote.validUntilDate).filter(Boolean).sort()[0];
    const lowest = Math.min(...toDecide.map((quote) => Number(quote.proposedTotalAmount)).filter(Number.isFinite));
    const price = Number.isFinite(lowest) ? (toDecide.length === 1 ? "" : "From ") + money(lowest) : null;
    return {
      ...base,
      step: QUOTATION,
      turn: "you",
      state: toDecide.length === 1 ? "Your quotation is ready" : `${toDecide.length} quotations to choose from`,
      detail: [price, deadline && `Decide by ${formatDueDate(deadline)}`].filter(Boolean).join(" · ") || "Accept or reject when you are ready.",
      target: toDecide.length === 1 ? ["quotes", toDecide[0].id] : ["compare", request.id],
    };
  }
  if (quotes.length) {
    return { ...base, step: QUOTATION, turn: "wasla", state: "No open quotation", detail: "Message WASLA if you would like a new one." };
  }

  const visits = inspections.filter((visit) => (visit.workRequestIds ?? []).includes(request.id)).sort(newestFirst);
  const booked = visits.find((visit) => ["Requested", "Scheduled", "In progress"].includes(visit.status));
  if (booked && isOpenInspection(booked) && Date.parse(booked.date) < now) {
    // Nobody confirmed it in time, so it needs a new time; a confirmed one may only be waiting for the engineer's report.
    return booked.status === "Requested"
      ? { ...base, step: VISIT, turn: "you", state: "Choose a new visit time", detail: `${formatDateTime(booked.date)} passed before it was confirmed.`, target: ["rescheduleForm", booked.id] }
      : { ...base, step: VISIT, turn: "wasla", state: "Visit time has passed", detail: "WASLA will add the result. If nobody came, choose a new time.", target: ["inspections", booked.id] };
  }
  if (booked) {
    return {
      ...base,
      step: VISIT,
      turn: "wasla",
      state: booked.status === "Requested" ? "Visit requested" : booked.status === "Scheduled" ? "Visit confirmed" : "Visit under way",
      detail: formatDateTime(booked.date) + (booked.status === "Requested" ? " · WASLA will confirm it" : ""),
      target: ["inspections", booked.id],
    };
  }
  if (visits.some((visit) => visit.status === "Completed")) {
    return { ...base, step: QUOTATION, turn: "wasla", state: "Visit done", detail: "WASLA is preparing your quotation." };
  }
  if (request.status === "Approved") {
    return { ...base, step: VISIT, turn: "you", state: "Request approved", detail: "Book a site visit at a time that suits you.", target: ["inspectionForm", undefined, undefined, { workRequestId: request.id }] };
  }
  return { ...base, step: REQUEST, turn: "wasla", state: "Request sent", detail: "WASLA is reviewing it." };
}

/** The client's unfinished jobs: the ones waiting for the client first, then the furthest along. */
export function clientJobs({ requests = [], quotations = [], inspections = [], projects = [] }, now = Date.now()) {
  const requestOfQuote = new Map(quotations.map((quote) => [quote.id, quote.workRequestId]));
  const requestsById = new Map(requests.map((request) => [request.id, request]));
  const awaitingClient = new Set(quotations.filter((quote) => quote.canRespond).map((quote) => quote.workRequestId));
  const started = new Set(projects.map((project) => requestOfQuote.get(project.clientQuotationId)).filter((id) => id != null));
  const jobs = [
    ...projects
      .filter((project) => project.status !== "Completed")
      .map((project) => projectJob(project, requestsById.get(requestOfQuote.get(project.clientQuotationId)))),
    ...requests
      .filter((request) => (["Pending", "Approved"].includes(request.status) || awaitingClient.has(request.id)) && !started.has(request.id))
      .map((request) => requestJob(request, { quotations, inspections, now })),
  ];
  return jobs
    .map((job, index) => ({ job, index }))
    .sort((a, b) => Number(b.job.turn === "you") - Number(a.job.turn === "you") || b.job.step - a.job.step || a.index - b.index)
    .map(({ job }) => job);
}

/** What WASLA approved for the client's projects, what is verified as paid, being checked, and left. */
export function paymentTotals({ projects = [], payments = [] }) {
  const sum = (items, key) => items.reduce((total, item) => total + (Number(item[key]) || 0), 0);
  const pending = payments.filter((payment) => payment.status === "Pending");
  const approved = sum(projects, "approvedBudget");
  const verified = sum(payments.filter((payment) => payment.status === "Verified"), "amount");
  const checking = sum(pending, "amount");
  const share = (amount) => (approved ? Math.min(100, (amount / approved) * 100) : 0);
  return {
    approved,
    verified,
    checking,
    checkingCount: pending.length,
    remaining: Math.max(0, approved - verified),
    verifiedPercent: Math.round(share(verified)),
    checkingPercent: Math.round(Math.min(100 - share(verified), share(checking))),
  };
}
