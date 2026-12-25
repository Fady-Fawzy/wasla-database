// The first page a client sees: what needs them now, where each job stands, and the money.
import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight, ArrowUpRight, Building2, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardList, Coins,
  FileCheck2, HardHat, KeyRound, MapPin, MessageSquareWarning, Plus,
} from "lucide-react";
import SitePhoto from "../../components/SitePhoto";
import { AnimatedNumber, Panel, Progress } from "../../components/DashboardUI";
import { formatDate, formatDateTime, localIsoDate, toIsoDatePart } from "../../utils/dateFormat";
import { money } from "../admin/operations";
import { clientPolicy } from "./clientState";
import { clientJobs, JOB_STEPS, paymentTotals } from "./clientJobs";

const SHOWN_JOBS = 3;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const FIRST_STEPS = [
  [ClipboardList, "Tell us what you need", "Describe the work and where the site is. It takes two minutes."],
  [CalendarDays, "Book a site visit", "Once WASLA approves the request, pick a time and an engineer comes to you."],
  [FileCheck2, "Choose your quotation", "Compare the price and the scope, then accept the one you like."],
  [HardHat, "Watch it being built", "Follow the progress, the team and every payment from here."],
];

/** One sentence and one main button: the most useful thing this client can do right now. */
function nextStep({ data, jobs, quotes, isNew }) {
  if (isNew) {
    return {
      text: "Tell us about your project. We review it, visit the site and send you a price.",
      action: ["Submit your first request", "requestForm"],
    };
  }
  if (quotes.length) {
    const oneRequest = new Set(quotes.map((quote) => quote.workRequestId)).size === 1;
    return {
      text: quotes.length === 1 ? "A quotation is ready for your decision." : `${quotes.length} quotations are ready for your decision.`,
      action: quotes.length === 1 ? ["Review the quotation", "quotes", quotes[0].id]
        : oneRequest ? ["Compare quotations", "compare", quotes[0].workRequestId]
          : ["Review the first one", "quotes", quotes[0].id],
      withRequest: true,
    };
  }
  const missed = jobs.find((job) => job.target[0] === "rescheduleForm");
  if (missed) {
    return { text: `The visit time for ${missed.title} has passed. Choose a new one.`, action: ["Choose a new time", ...missed.target], withRequest: true };
  }
  const toBook = jobs.filter((job) => job.target[0] === "inspectionForm");
  if (toBook.length) {
    const text = toBook.length === 1 ? "Your request is approved. Choose a time for the site visit." : `${toBook.length} requests are approved. Choose a time for each site visit.`;
    return { text, action: ["Book a site visit", ...toBook[0].target], withRequest: true };
  }
  const building = data.projects.filter((project) => project.status === "In progress");
  const text = building.length === 1 ? `${building[0].name} is ${building[0].completionPercent}% complete.`
    : building.length ? `${plural(building.length, "project")} under construction.`
      : jobs.length ? "Nothing needs you right now. We will let you know here when something does."
        : "Ready for your next project? Send us the details.";
  return { text, action: ["Submit new request", "requestForm"] };
}

function Welcome({ account, step, nextVisit, isNew, open }) {
  const [label, kind, ...target] = step.action;
  return (
    <section className="cl-welcome">
      <div className="cl-welcome-copy">
        <span>Client Workspace · {account.displayRef ?? "WASLA"}</span>
        <h1>{isNew ? "Welcome" : "Welcome back"}, <span>{account.name}</span></h1>
        <p>{step.text}</p>
        <div className="cl-welcome-actions">
          <button type="button" className="wasla-primary" onClick={() => open(kind, ...target)}>
            {kind === "requestForm" && <Plus size={18} aria-hidden="true" />}{label}{kind !== "requestForm" && <ArrowRight size={18} aria-hidden="true" />}
          </button>
          {step.withRequest && (
            <button type="button" className="cl-welcome-second" onClick={() => open("requestForm")}><Plus size={18} aria-hidden="true" />New request</button>
          )}
        </div>
      </div>
      <div className="cl-site-photo">
        <SitePhoto photo="planning" width="960" height="640" fetchPriority="high" />
        {nextVisit && (
          <button type="button" className="cl-next-visit" onClick={() => open("inspections", nextVisit.id)}>
            <CalendarDays size={20} aria-hidden="true" />
            <span><small>Next site visit · {formatDateTime(nextVisit.date)}</small><strong>{nextVisit.description}</strong></span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

function FirstSteps({ open, support }) {
  return (
    <Panel title="How it works" className="cl-start">
      <ol>
        {FIRST_STEPS.map(([Icon, title, text], index) => (
          <li key={title}>
            <span className="cl-start-icon"><Icon size={22} aria-hidden="true" /></span>
            <strong><span>{index + 1}.</span> {title}</strong>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <footer>
        <button type="button" className="wasla-primary" onClick={() => open("requestForm")}><Plus size={18} aria-hidden="true" />Submit your first request</button>
        {support && (
          <button type="button" className="ad-secondary" onClick={() => open("newMessageForm", undefined, "Question before I start", { recipientId: support.userId })}>Ask WASLA a question</button>
        )}
      </footer>
    </Panel>
  );
}

function JobCard({ job, open }) {
  const yours = job.turn === "you";
  return (
    <li className="cl-job" data-turn={job.turn}>
      <button type="button" onClick={() => open(...job.target)}>
        <span className="cl-job-head">
          <span><strong>{job.title}</strong><small>{job.reference}</small></span>
          <span className="cl-turn">{job.paused ? "On hold" : yours ? "Your turn" : "With WASLA"}</span>
        </span>
        <span className="cl-steps" aria-hidden="true">
          {JOB_STEPS.map((step, index) => (
            <span key={step} data-state={index < job.step ? "done" : index === job.step ? "now" : "next"}>
              <i>{index < job.step ? <Check size={13} strokeWidth={3} /> : index === JOB_STEPS.length - 1 ? <KeyRound size={12} /> : index + 1}</i>
              <em>{step}</em>
            </span>
          ))}
        </span>
        <span className="cl-job-foot">
          <span>
            <span className="cl-visually-hidden">Step {job.step + 1} of {JOB_STEPS.length}, {JOB_STEPS[job.step]}: </span>
            <b>{job.state}</b>{job.detail && <small>{job.detail}</small>}
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </span>
      </button>
      {job.progress != null && <Progress value={job.progress} label={`${job.title} completion`} />}
    </li>
  );
}

function Money({ data, open, pathFor }) {
  const totals = paymentTotals(data);
  const parts = [
    ["paid", "Verified as paid", totals.verified],
    ["checking", "Being checked", totals.checking],
    ["left", "Left to pay", totals.remaining],
  ];
  return (
    <Panel title="Payments" className="cl-money" extra={<Link className="cl-text-link" to={pathFor("payments")}>All payments <ArrowRight size={15} aria-hidden="true" /></Link>}>
      <div className="cl-money-body">
        <p><strong>{totals.verifiedPercent}%</strong> paid of {money(totals.approved)}</p>
        <div className="cl-money-bar" role="img" aria-label={`${totals.verifiedPercent}% verified as paid, ${totals.checkingPercent}% being checked`}>
          <span data-part="paid" style={{ width: totals.verifiedPercent + "%" }} />
          <span data-part="checking" style={{ width: totals.checkingPercent + "%" }} />
        </div>
        <dl>
          {parts.map(([part, label, amount]) => (
            <div key={part} data-part={part}><dt>{label}</dt><dd>{money(amount)}</dd></div>
          ))}
        </dl>
        <button type="button" className="ad-secondary" onClick={() => open("paymentForm")}><Plus size={17} aria-hidden="true" />Record payment</button>
      </div>
    </Panel>
  );
}

const ACTIVITY_ICONS = { requests: ClipboardList, quotes: FileCheck2, inspections: MapPin, payments: Coins, complaints: MessageSquareWarning };

/** Rows of recent changes; also used by the header bell's drawer. */
export function ActivityList({ items, open }) {
  return (
    <ul className="cl-timeline">
      {items.map((item) => {
        const Icon = ACTIVITY_ICONS[item.kind] ?? Building2;
        const [reference, ...rest] = item.title.split(" · ");
        const text = rest.join(" · ") || reference;
        return (
          <li key={item.id}>
            <button type="button" onClick={() => open(item.kind, item.recordId)}>
              <span className="cl-timeline-icon"><Icon size={16} aria-hidden="true" /></span>
              <span><strong>{text[0].toUpperCase() + text.slice(1)}</strong><small>{rest.length ? reference : ""}</small></span>
              <time dateTime={toIsoDatePart(item.date) || undefined}>{formatDate(item.date)}</time>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function Overview({ account, data, open, pathFor, showHomeActivity = true }) {
  const [allJobs, setAllJobs] = useState(false);
  const jobs = clientJobs(data);
  const quotes = data.quotations.filter(clientPolicy.quoteDecision);
  const isNew = !data.requests.length && !data.projects.length;
  const today = localIsoDate();
  const nextVisit = data.inspections
    .filter((item) => item.status === "Scheduled" && toIsoDatePart(item.date) >= today)
    .sort((first, second) => String(first.date).localeCompare(String(second.date)))[0];

  const kpis = [
    ["Active projects", data.projects.filter((item) => item.status !== "Completed").length, Building2, "projects"],
    ["Pending requests", data.requests.filter((item) => item.status === "Pending").length, ClipboardList, "requests"],
    ["Quotations awaiting decision", quotes.length, FileCheck2, "quotes"],
    ["Open complaints", data.complaints.filter((item) => item.status === "Open").length, MessageSquareWarning, "complaints"],
  ];

  return (
    <>
      <Welcome account={account} step={nextStep({ data, jobs, quotes, isNew })} nextVisit={nextVisit} isNew={isNew} open={open} />
      {isNew && <FirstSteps open={open} support={data.recipients.find((person) => person.role === "Administrator")} />}
      {!isNew && (
        <div className="cl-kpis" role="group" aria-label="Workspace totals">
          {kpis.map(([label, value, Icon, kind]) => (
            <Link key={label} to={pathFor(kind)}>
              <span className="cl-kpi-icon"><Icon size={18} aria-hidden="true" /></span>
              <ArrowUpRight size={16} aria-hidden="true" />
              <strong><AnimatedNumber value={value} /></strong><span>{label}</span>
            </Link>
          ))}
        </div>
      )}
      {!isNew && (
        <div className="cl-overview-grid">
          <Panel
            title="Where your work stands"
            className="cl-jobs"
            extra={<Link className="cl-text-link" to={pathFor("projects")}>All projects <ArrowRight size={15} aria-hidden="true" /></Link>}
          >
            {jobs.length > 0 && <ul>{(allJobs ? jobs : jobs.slice(0, SHOWN_JOBS)).map((job) => <JobCard key={job.key} job={job} open={open} />)}</ul>}
            {jobs.length === 0 && <p className="ad-empty">{data.projects.length ? "No work under way. Your finished projects are under All projects." : "No work under way. Submit a new request when you are ready."}</p>}
            {jobs.length > SHOWN_JOBS && (
              <button className="cl-expand-actions" type="button" aria-expanded={allJobs} onClick={() => setAllJobs(!allJobs)}>
                {allJobs ? "Show fewer" : `Show all ${jobs.length}`}<ChevronDown size={16} aria-hidden="true" />
              </button>
            )}
          </Panel>
          <div className="cl-overview-side">
            {data.projects.length > 0 && <Money data={data} open={open} pathFor={pathFor} />}
            {showHomeActivity && data.activityItems.length > 0 && (
              <Panel title="Recent activity" className="cl-recent"><ActivityList items={data.activityItems.slice(0, 5)} open={open} /></Panel>
            )}
          </div>
        </div>
      )}
    </>
  );
}
