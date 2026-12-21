import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { day, inr, shortId } from "../utils";
import { Field, Guard, PageHead, Select, Status } from "../components/ui";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = Array.from({ length: 16 }, (_, index) => String(2020 + index));

export default function Reports() {
  return (
    <Guard module="reports">
      <PageHead title="Reports" text="Revenue, vendor onboarding by executive, and the order export." />
      <RevenueReport />
      <OnboardingReport />
      <ExportOrders />
    </Guard>
  );
}

const GROUPS = [["month", "By month"], ["day", "By day"], ["vendor", "By vendor"], ["category", "By category"]];

function RevenueReport() {
  const [query, setQuery] = useState({ groupBy: "month", startDate: "", endDate: "" });
  const { data, loading, error, reload } = useApi(() => api.revenueReport(query), JSON.stringify(query));
  const rows = Array.isArray(data) ? data : [];
  const sum = (key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
  const heading = GROUPS.find(([key]) => key === query.groupBy)?.[1].replace("By ", "") || "Group";
  const period = (value) => {
    if (/^\d{4}-\d{2}$/.test(value)) return new Date(`${value}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return day(`${value}T00:00:00Z`);
    return value;
  };
  const name = (row) => row.name || row.label || row.storeName || (typeof row._id === "object" && row._id ? Object.values(row._id).join(" · ") : period(row._id)) || "—";

  return (
    <section className="card">
      <div className="section-head">
        <h2>Revenue</h2>
        <div className="toolbar">
          <Select value={query.groupBy} onChange={(value) => setQuery({ ...query, groupBy: value })} options={GROUPS} ariaLabel="Group revenue by" />
          <input type="date" value={query.startDate} onChange={(event) => setQuery({ ...query, startDate: event.target.value })} aria-label="Revenue from" />
          <input type="date" value={query.endDate} onChange={(event) => setQuery({ ...query, endDate: event.target.value })} aria-label="Revenue to" />
        </div>
      </div>
      <p className="muted">Platform commission is what GadgetBaba keeps; refunds are cancelled, returned or refunded sales.</p>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data && rows.length === 0 ? "No revenue in this range." : ""} />
      {rows.length ? (
        <div className="table-wrap">
          <table className="compact">
            <thead><tr><th>{heading[0].toUpperCase() + heading.slice(1)}</th><th>Orders</th><th>GMV</th><th>Platform commission</th><th>Refunds</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={String(typeof row._id === "object" ? JSON.stringify(row._id) : row._id)}>
                  <td><strong>{name(row)}</strong></td>
                  <td>{row.orders ?? 0}</td>
                  <td>{inr(row.grossMerchandiseVolume)}</td>
                  <td>{inr(row.platformCommission)}</td>
                  <td>{inr(row.refunds)}</td>
                </tr>
              ))}
              {rows.length > 1 ? (
                <tr className="total-row"><td>Total</td><td>{query.groupBy === "day" || query.groupBy === "month" ? sum("orders") : "—"}</td><td>{inr(sum("grossMerchandiseVolume"))}</td><td>{inr(sum("platformCommission"))}</td><td>{inr(sum("refunds"))}</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function OnboardingReport() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const { data, loading, error, reload } = useApi(() => api.onboardingReport(year), `onboarding-${year}`);

  const rows = new Map();
  for (const entry of data?.report || []) {
    const executiveId = entry._id?.executiveId;
    const row = rows.get(executiveId) || { executiveId, name: entry.executiveName, email: entry.executiveEmail, months: {}, total: 0, approved: 0 };
    row.months[entry._id?.month] = entry;
    row.total += entry.totalVendors || 0;
    row.approved += entry.approvedKyc || 0;
    rows.set(executiveId, row);
  }

  return (
    <>
      <section className="card">
        <div className="section-head">
          <h2>Vendor onboarding {data?.year || year}</h2>
          <Select value={year} onChange={setYear} options={YEARS.map((item) => [item, item])} ariaLabel="Year" />
        </div>
        <p className="muted">Each cell shows vendors onboarded, with approved KYC in brackets.</p>
        <Status loading={loading && !data} error={error} onRetry={reload} empty={data && rows.size === 0 ? "No onboarding in this year." : ""} />
        {rows.size ? (
          <div className="table-wrap">
            <table className="compact">
              <thead><tr><th>Executive</th>{MONTHS.map((month) => <th key={month}>{month}</th>)}<th>Total</th></tr></thead>
              <tbody>
                {[...rows.values()].map((row) => (
                  <tr key={row.executiveId}>
                    <td><strong>{row.name || shortId(row.executiveId)}</strong>{row.email ? <small>{row.email}</small> : null}</td>
                    {MONTHS.map((month, index) => {
                      const cell = row.months[index + 1];
                      return <td key={month}>{cell ? `${cell.totalVendors} (${cell.approvedKyc})` : "—"}</td>;
                    })}
                    <td><strong>{row.total} ({row.approved})</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}

function ExportOrders() {
  const { notify } = useAuth();
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [busy, setBusy] = useState(false);

  async function download(event) {
    event.preventDefault();
    if (range.startDate && range.endDate && range.endDate < range.startDate) {
      notify("End date must be on or after the start date.", "bad");
      return;
    }
    setBusy(true);
    try {
      const response = await api.exportOrders(range);
      const blob = await response.blob();
      const name = /filename="?([^";]+)"?/.exec(response.headers.get("Content-Disposition") || "")?.[1] || "orders-report.csv";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
      notify("Report downloaded.");
    } catch (problem) {
      notify(problem.message, "bad");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={download}>
      <h2>Export orders (CSV)</h2>
      <p className="muted">Leave the dates empty to export every order.</p>
      <div className="form-grid">
        <Field label="Start date"><input type="date" value={range.startDate} onChange={(event) => setRange({ ...range, startDate: event.target.value })} /></Field>
        <Field label="End date"><input type="date" value={range.endDate} onChange={(event) => setRange({ ...range, endDate: event.target.value })} /></Field>
      </div>
      <div><button className="btn" type="submit" disabled={busy}>{busy ? "Preparing…" : "Download CSV"}</button></div>
    </form>
  );
}
