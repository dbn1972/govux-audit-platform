/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

afterEach(cleanup);

const push = vi.fn();
// The status page now renders AuditNav (the context bar + view tabs), which
// reads the current path to mark its active tab.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/audits/t-1" }));
vi.mock("@/components/AppShell", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("next/link", () => ({ default: ({ href, children }: any) => <a href={String(href)}>{children}</a> }));

const listDomains = vi.fn();
const submitAudit = vi.fn();
const auditStatus = vi.fn();
const listAudits = vi.fn();
vi.mock("@/lib/api", () => ({
  api: {
    listDomains: (...a: any[]) => listDomains(...a),
    submitAudit: (...a: any[]) => submitAudit(...a),
    auditStatus: (...a: any[]) => auditStatus(...a),
    listAudits: (...a: any[]) => listAudits(...a),
    me: () => Promise.resolve({ is_steward: false, entitlements: { free_pages_per_audit: 10 } }),
    createScanRequest: () => Promise.resolve({ id: "x", status: "pending" }),
  },
}));

import NewAudit from "@/app/audits/new/page";
import Running from "@/app/audits/[id]/page";
import Audits from "@/app/audits/page";

describe("New Audit — real domains, real ids", () => {
  // Block body, not a concise arrow: `() => m.mockReset()` RETURNS the mock,
  // and vitest treats a function returned from a hook as a teardown callback —
  // so it calls the mock after every test. Harmless while every implementation
  // resolved; the moment one rejects, that call's rejection is unhandled and
  // fails the test that set it.
  beforeEach(() => { push.mockReset(); listDomains.mockReset(); submitAudit.mockReset();
    window.history.pushState({}, "", "/audits/new"); });

  it("submits the selected domain's UUID (not its URL) and navigates to the task", async () => {
    listDomains.mockResolvedValue([
      { id: "uuid-verified-1", url: "posts.gov.in", verify_status: "verified" },
      { id: "uuid-pending", url: "draft.gov.in", verify_status: "pending" },
    ]);
    submitAudit.mockResolvedValue({ task_id: "task-xyz" });
    render(<NewAudit />);

    await screen.findByRole("combobox");           // domains loaded
    await userEvent.click(screen.getByRole("button", { name: /Submit/i }));

    await waitFor(() => expect(submitAudit).toHaveBeenCalledWith("uuid-verified-1", 10, []));
    expect(push).toHaveBeenCalledWith("/audits/task-xyz");
  });

  it("pre-selects the domain passed in the ?domain= query", async () => {
    window.history.pushState({}, "", "/audits/new?domain=uuid-verified-2");
    listDomains.mockResolvedValue([
      { id: "uuid-verified-1", url: "a.gov.in", verify_status: "verified" },
      { id: "uuid-verified-2", url: "b.gov.in", verify_status: "verified" },
    ]);
    submitAudit.mockResolvedValue({ task_id: "t2" });
    render(<NewAudit />);
    await screen.findByRole("combobox");
    await userEvent.click(screen.getByRole("button", { name: /Submit/i }));
    await waitFor(() => expect(submitAudit).toHaveBeenCalledWith("uuid-verified-2", 10, []));
  });

  /* setDomains([]) in the catch was indistinguishable from a genuinely empty
     estate, so an unreachable API told a department with three verified
     domains to go and register one — sending them somewhere pointless. */
  it("does not tell you to register a domain when the list simply failed to load", async () => {
    listDomains.mockImplementation(() => Promise.reject(new Error("Service unavailable")));
    render(<NewAudit />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Service unavailable/);
    expect(screen.queryByText(/no verified domains yet/i)).not.toBeInTheDocument();
    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
  });

  /* The engine chose every page but the homepage, so a team that cared about
     one service journey could only run the audit and hope it was sampled. */
  it("sends the pages the requester named, to seed the crawl", async () => {
    listDomains.mockResolvedValue([{ id: "d1", url: "posts.gov.in", verify_status: "verified" }]);
    submitAudit.mockResolvedValue({ task_id: "t1" });
    render(<NewAudit />);
    await screen.findByRole("combobox");
    await userEvent.click(screen.getByRole("button", { name: /Choose specific pages/i }));
    await userEvent.type(screen.getByLabelText(/Pages to include/i),
      "https://posts.gov.in/track{enter}https://posts.gov.in/contact");
    await userEvent.click(screen.getByRole("button", { name: /Submit/i }));
    await waitFor(() => expect(submitAudit).toHaveBeenCalledWith("d1", 10,
      ["https://posts.gov.in/track", "https://posts.gov.in/contact"]));
  });

  /* The API refuses a list longer than the budget; saying so here beats a 400
     after the click. */
  it("blocks submission when more pages are listed than the budget allows", async () => {
    listDomains.mockResolvedValue([{ id: "d1", url: "posts.gov.in", verify_status: "verified" }]);
    render(<NewAudit />);
    await screen.findByRole("combobox");
    await userEvent.click(screen.getByRole("button", { name: /1 page$/ }));   // budget of 1
    await userEvent.click(screen.getByRole("button", { name: /Choose specific pages/i }));
    await userEvent.type(screen.getByLabelText(/Pages to include/i),
      "https://posts.gov.in/a{enter}https://posts.gov.in/b");
    expect(await screen.findByText(/2 pages listed but the budget is 1/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Submit/i })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: /Submit/i }));
    expect(submitAudit).not.toHaveBeenCalled();
  });

  it("shows a register-and-verify prompt when there are no verified domains", async () => {
    listDomains.mockResolvedValue([{ id: "x", url: "p.gov.in", verify_status: "pending" }]);
    render(<NewAudit />);
    expect(await screen.findByText(/no verified domains yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});

describe("Audit history list", () => {
  beforeEach(() => { listAudits.mockReset(); });

  it("lists audits: completed rows link to the report, unreachable rows show no score", async () => {
    listAudits.mockResolvedValue([
      { task_id: "a1", domain: "posts.gov.in", status: "completed", score: 72, band: "B",
        compliance_status: "partially_compliant", date: "2026-07-10T10:00:00Z" },
      { task_id: "a2", domain: "blocked.gov.in", status: "insufficient_evidence", score: null,
        band: null, compliance_status: null, date: "2026-07-11T10:00:00Z" },
    ]);
    render(<Audits />);
    expect(await screen.findByText("posts.gov.in")).toBeInTheDocument();
    expect(screen.getByText("72")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View report/i })).toHaveAttribute("href", "/audits/a1/report");
    // the unreachable audit shows the honest "no score" badge, not a fabricated number
    expect(screen.getByText("no score")).toBeInTheDocument();
  });

  /* setRows([]) in the catch rendered "No audits yet. Run your first audit →"
     directly under the error alert — an audit platform telling a department
     nothing had ever run, when the truth was it could not read the list. */
  it("does not claim there are no audits when the list could not be loaded", async () => {
    listAudits.mockImplementation(() => Promise.reject(new Error("Cannot reach the audit service")));
    render(<Audits />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Cannot reach the audit service/);
    expect(screen.queryByText(/No audits yet/i)).not.toBeInTheDocument();
    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
  });

  /* `counts[k] ? …` hid every zero, so "Cancelled" and "Cancelled 0" looked
     the same: an unknown count and a known one told apart by nothing. */
  it("shows a count of zero rather than no count at all", async () => {
    listAudits.mockResolvedValue([
      { task_id: "a1", domain: "posts.gov.in", status: "completed", score: 72, band: "B",
        compliance_status: null, date: "2026-07-10T10:00:00Z" },
    ]);
    render(<Audits />);
    expect(await screen.findByRole("button", { name: "Cancelled 0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Completed 1" })).toBeInTheDocument();
  });

  it("shows an empty state with a call to action when there are no audits", async () => {
    listAudits.mockResolvedValue([]);
    render(<Audits />);
    expect(await screen.findByText(/Run your first audit/i)).toBeInTheDocument();
  });
});

describe("Audit status — terminal states don't spin forever", () => {
  beforeEach(() => { auditStatus.mockReset(); });

  it("renders an explanation for insufficient_evidence instead of an endless spinner", async () => {
    auditStatus.mockResolvedValue({ status: "insufficient_evidence", domain: "blocked.gov.in" });
    render(<Running params={{ id: "t9" }} />);
    expect(await screen.findByText(/couldn.t capture this site/i)).toBeInTheDocument();
    // the "running the engine" spinner must NOT be shown for a terminal state
    expect(screen.queryByText(/Running the engine/i)).not.toBeInTheDocument();
  });
});
