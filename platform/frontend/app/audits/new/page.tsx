"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import Icon from "@/components/Icon";
import StatusLine from "@/components/StatusLine";
import Spinner from "@/components/Spinner";
import { api } from "@/lib/api";

type Domain = { id: string; url: string; verify_status: string; category?: string | null };

const CATS = [
  ["Accessibility — WCAG 2.2 AA", 22], ["Usability & UX heuristics", 17],
  ["GIGW 3.0 compliance", 15], ["Design foundation — UX4G", 11],
  ["Performance — Core Web Vitals", 12], ["Responsiveness & Compatibility", 10],
  ["Content quality & readability", 7], ["Trust, security & privacy", 6],
] as const;

export default function NewAudit() {
  const router = useRouter();
  const [domains, setDomains] = useState<Domain[] | null>(null);
  const [domainId, setDomainId] = useState("");
  const [depth, setDepth] = useState(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [freePages, setFreePages] = useState(10);
  // larger-crawl request UI
  const [showReq, setShowReq] = useState(false);
  const [reqPages, setReqPages] = useState(25);
  const [reqReason, setReqReason] = useState("");
  const [reqMsg, setReqMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [reqBusy, setReqBusy] = useState(false);
  // Pages the requester wants covered specifically. Kept as raw text so a
  // half-typed URL is never silently discarded; parsed on submit.
  const [pagesText, setPagesText] = useState("");
  const [showPages, setShowPages] = useState(false);

  // Only verified domains can be audited (the API enforces this too). Pre-select
  // the one passed from the dashboard's "Run audit →" link when it's present.
  useEffect(() => {
    api.listDomains()
      .then((d: Domain[]) => {
        const verified = (d || []).filter((x) => x.verify_status === "verified");
        setDomains(verified);
        const pre = new URLSearchParams(window.location.search).get("domain");
        setDomainId(pre && verified.some((x) => x.id === pre) ? pre : verified[0]?.id || "");
      })
      .catch((e: any) => { setErr(e?.message || "Could not load your domains."); setDomains([]); });
    api.me().then((m) => setFreePages(m?.entitlements?.free_pages_per_audit ?? 10)).catch(() => {});
  }, []);

  async function submit() {
    if (!domainId || busy || tooManyPages) return;
    setBusy(true); setErr("");
    try {
      const res = await api.submitAudit(domainId, depth, namedPages);   // -> 202 { task_id }
      router.push(`/audits/${res.task_id}`);
    } catch (e: any) {
      setErr(e?.message || "Could not start the audit. Please try again.");
      setBusy(false);
    }
  }

  async function requestCrawl() {
    if (!domainId || reqBusy) return;
    setReqBusy(true); setReqMsg(null);
    try {
      await api.createScanRequest(domainId, reqPages, reqReason || undefined);
      setReqMsg({ ok: true, text: `Request for ${reqPages} pages submitted — a steward will review it. You can keep running standard audits meanwhile.` });
      setShowReq(false);
    } catch (e: any) {
      setReqMsg({ ok: false, text: e?.message || "Could not submit the request." });
    } finally { setReqBusy(false); }
  }

  /* Not merely `length === 0`: the catch below set domains to [], and nothing
     distinguished that from a genuine empty estate — so an unreachable API
     told a department with three verified domains to go and register one. */
  const noDomains = !err && domains != null && domains.length === 0;
  const namedPages = pagesText.split(/[\n,]/).map(p => p.trim()).filter(Boolean);
  const selected = domains?.find(d => d.id === domainId);
  // the homepage is always page 1, so the named list competes for the rest
  const tooManyPages = namedPages.length > depth;

  return (
    <AppShell>
      <div className="gx-page gx-stack">
        <div className="gx-page-head" style={{ marginBottom: 0 }}>
          <div>
            <Link href="/audits" className="gx-back ux4g-fs-14 ux4g-mb-2xs">
              <Icon name="arrow-left" size={14} />Audit history
            </Link>
            <h1 className="ux4g-mb-2xs">Configure audit</h1>
            <div className="gx-muted">Submitting returns a task ID instantly; the audit runs in the background.</div>
          </div>
        </div>

        {err && <div className="ux4g-alert ux4g-alert-warning" role="alert">{err}</div>}

        <div className="ux4g-grid ux4g-grid-cols-12 ux4g-gap-s">
          <div className="ux4g-cols-span-12 ux4g-lg-cols-span-8">
            <div className="ux4g-card ux4g-card-solid ux4g-card-outline ux4g-mb-s"><div className="ux4g-card-body">
              <label className="ux4g-label-m-default" htmlFor="audit-domain">Domain</label>
              {/* The server's message is already in the alert above; this slot
                  only has to say why there is nothing to choose from, rather
                  than claim the estate is empty. */}
              {err && domains != null ? (
                <div className="gx-muted">Your domains could not be loaded.</div>
              ) : domains == null ? (
                <div className="ux4g-d-flex ux4g-ai-center ux4g-gap-xs gx-muted">
                  <Spinner size="sm" /> Loading your verified domains…
                </div>
              ) : noDomains ? (
                <div className="ux4g-alert ux4g-alert-info ux4g-mb-none">
                  You have no verified domains yet. <Link href="/domains/new">Register and verify a domain →</Link> to run an audit.
                </div>
              ) : (
                <select id="audit-domain" className="ux4g-form-select ux4g-form-select-md" value={domainId}
                        onChange={(e) => setDomainId(e.target.value)}>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.url}{d.category ? ` — ${d.category}` : ""}
                    </option>
                  ))}
                </select>
              )}
              {!noDomains && domains != null && (
                <div className="ux4g-mt-s ux4g-pt-s ux4g-bt-1">
                  <label className="ux4g-label-m-default" htmlFor="audit-depth">Pages to crawl</label>
                  <div className="ux4g-d-flex ux4g-ai-center ux4g-gap-xs ux4g-mb-s">
                    {[1, 2, 5, 10].map((n) => (
                      <button key={n} type="button"
                        className={`ux4g-btn ux4g-btn-sm ${depth === n ? "ux4g-btn-primary" : "ux4g-btn-outline-neutral"}`}
                        onClick={() => setDepth(n)}>
                        {n} {n === 1 ? "page" : "pages"}
                      </button>
                    ))}
                  </div>
                  {/* The number is a BUDGET, and the engine picks all but the
                      first itself — runner.js: homepage in place, then
                      diversify() round-robins the sitemap + homepage links by
                      first path segment. Nothing on this screen said so, so a
                      reader had to run an audit and open Compare to discover
                      which pages had been judged. */}
                  <p className="gx-muted ux4g-fs-14 ux4g-mt-2xs ux4g-mb-s">
                    We always audit the homepage, then sample
                    {" "}{depth === 1 ? "no others" : `up to ${depth - 1} more`} from your
                    sitemap and the links on it — one per section (<code>/about</code>,
                    {" "}<code>/schemes</code>, …) so the score reflects breadth rather than
                    one corner of the site. Pages disallowed by <code>robots.txt</code> are
                    skipped, and a site asking for a long <code>Crawl-delay</code> may yield
                    fewer. Every audit lists the pages it actually reached under
                    {" "}<b>Compare &amp; page coverage</b>.
                  </p>
                  {/* Naming pages was impossible: the engine chose all but the
                      homepage, so a team that cared about one service journey
                      could only run the audit and hope it was sampled. */}
                  <div className="ux4g-mb-s">
                    <button type="button"
                      className="ux4g-btn ux4g-btn-text-primary ux4g-btn-sm ux4g-p-none"
                      aria-expanded={showPages} aria-controls="named-pages"
                      onClick={() => setShowPages(v => !v)}>
                      <Icon name={showPages ? "chevron-up" : "chevron-down"} size={14}
                        className="ux4g-mr-2xs" />
                      {namedPages.length
                        ? `${namedPages.length} page${namedPages.length === 1 ? "" : "s"} chosen by hand`
                        : "Choose specific pages instead of letting us sample"}
                    </button>
                    {showPages && (
                      <div id="named-pages" className="ux4g-mt-xs" style={{ maxWidth: 560 }}>
                        <div className="ux4g-textarea-container ux4g-textarea-md ux4g-w-100">
                          <label className="ux4g-label-m-default" htmlFor="audit-pages">
                            Pages to include <span className="gx-muted">(one per line)</span>
                          </label>
                          <div className="ux4g-textarea">
                            <textarea id="audit-pages" className="ux4g-textarea-input gx-mono" rows={4}
                              value={pagesText} onChange={(e) => setPagesText(e.target.value)}
                              placeholder={selected
                                ? `https://${selected.url}/services\nhttps://${selected.url}/contact`
                                : "https://example.gov.in/services"} />
                          </div>
                          <div className="ux4g-input-helper">
                            <span className="ux4g-input-helper-text">
                              These are audited first; the rest of the budget is filled by sampling as
                              usual. They must be on <b>{selected?.url || "the selected domain"}</b>, and
                              any page disallowed by <code>robots.txt</code> is still skipped and reported.
                            </span>
                          </div>
                        </div>
                        {tooManyPages && (
                          <StatusLine ok={false} className="ux4g-mt-xs"
                            text={`${namedPages.length} pages listed but the budget is ${depth}. Raise the page count or remove some.`} />
                        )}
                      </div>
                    )}
                  </div>
                  <div className="ux4g-d-flex ux4g-ai-center ux4g-flex-wrap ux4g-gap-xs">
                    <span className="ux4g-tag-tonal-neutral ux4g-tag-s">Covers up to {freePages} pages · free</span>
                    <span className="gx-muted ux4g-fs-14">Unlimited audits on your verified domains.</span>
                    <button type="button" className="ux4g-btn ux4g-btn-text-primary ux4g-btn-sm ux4g-ml-auto ux4g-p-none"
                      onClick={() => { setShowReq((v) => !v); setReqMsg(null); }} disabled={!domainId}>
                      {showReq ? "Cancel" : "Need a deeper crawl? Request approval →"}
                    </button>
                  </div>
                  {showReq && (
                    <div className="ux4g-mt-xs ux4g-p-s ux4g-radius-m ux4g-bg-neutral-soft">
                      <div className="ux4g-d-flex ux4g-flex-wrap ux4g-gap-xs ux4g-ai-end">
                        <div>
                          <div className="ux4g-input-container ux4g-input-sm ux4g-input-default" style={{ width: 110 }}>
                            <label className="ux4g-label-m-default" htmlFor="req-pages">Pages requested</label>
                            <div className="ux4g-input">
                              <input id="req-pages" type="number" min={freePages + 1} className="ux4g-input-input"
                                value={reqPages}
                                onChange={(e) => setReqPages(parseInt(e.target.value) || freePages + 1)} />
                            </div>
                          </div>
                        </div>
                        <div className="ux4g-flex-grow-1">
                          <div className="ux4g-input-container ux4g-input-sm ux4g-input-default ux4g-w-100">
                            <label className="ux4g-label-m-default" htmlFor="req-reason">Reason (optional)</label>
                            <div className="ux4g-input">
                              <input id="req-reason" className="ux4g-input-input" placeholder="e.g. full portal audit before launch"
                                value={reqReason} onChange={(e) => setReqReason(e.target.value)} />
                            </div>
                          </div>
                        </div>
                        <div>
                          <button className="ux4g-btn ux4g-btn-outline-primary ux4g-btn-sm" onClick={requestCrawl}
                            disabled={reqBusy || reqPages <= freePages}>
                            {reqBusy ? "Sending…" : "Submit request"}</button>
                        </div>
                      </div>
                      <div className="gx-muted ux4g-fs-14 ux4g-mt-xs">A programme steward reviews and approves larger crawls.</div>
                    </div>
                  )}
                  {reqMsg && <StatusLine {...reqMsg} className="ux4g-mt-xs" />}
                </div>
              )}
            </div></div>
            <div className="ux4g-card ux4g-card-solid ux4g-card-outline"><div className="ux4g-card-body">
              <h2 className="ux4g-heading-2xs-strong">Standards &amp; categories</h2>
              <p className="gx-muted ux4g-fs-14">All eight scoring categories are always evaluated — the weights are fixed by the GovUX methodology.</p>
              {CATS.map(([name, wt]) => (
                <div className="ux4g-d-flex ux4g-ai-center ux4g-gap-xs ux4g-b-1 ux4g-radius-m ux4g-p-xs ux4g-mb-xs" key={name}>
                  <Icon name="check-circle-fill" size={16} className="ux4g-text-success" />
                  <span className="ux4g-flex-grow-1">{name}</span>
                  <span className="ux4g-tag-tonal-neutral ux4g-tag-s">{wt}%</span>
                </div>
              ))}
            </div></div>
          </div>
          <div className="ux4g-cols-span-12 ux4g-lg-cols-span-4">
            <div className="ux4g-card ux4g-card-solid ux4g-card-outline"><div className="ux4g-card-body">
              <h2 className="ux4g-heading-2xs-strong">Compatibility matrix</h2>
              <div className="ux4g-mb-xs"><div className="gx-muted ux4g-fs-14">Browser engines</div>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s ux4g-mr-2xs">Chromium</span>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s ux4g-mr-2xs">Firefox</span>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s">WebKit</span></div>
              <div className="ux4g-mb-s"><div className="gx-muted ux4g-fs-14">Device sizes</div>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s ux4g-mr-2xs">360</span>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s ux4g-mr-2xs">414</span>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s ux4g-mr-2xs">768</span>
                <span className="ux4g-tag-tonal-neutral ux4g-tag-s">1440</span></div>
              <button className="ux4g-btn ux4g-btn-primary ux4g-btn-md ux4g-w-100" onClick={submit} disabled={busy || !domainId || tooManyPages}>
                {busy ? "Submitting…" : <><Icon name="play-fill" size={16} className="ux4g-mr-2xs" />Submit — get task ID</>}</button>
            </div></div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
