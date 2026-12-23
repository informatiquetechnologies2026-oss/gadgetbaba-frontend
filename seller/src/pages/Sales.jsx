import { useState } from "react";
import { api } from "../api/vendor";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { day, inr } from "../utils";
import { Locked, PageHead, Status } from "../components/ui";

const GROUPS = [
  ["month", "By month"],
  ["day", "By day"],
  ["product", "By product"],
];

function rowName(row, groupBy) {
  if (groupBy === "product") return row.name || row._id;
  if (groupBy === "day") return day(row._id);
  const [year, month] = String(row._id).split("-");
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

// GET /vendor/reports/sales: delivered orders count as sales, cancelled and returned as refunds.
export default function Sales() {
  const { active, vendor } = useAuth();
  const [query, setQuery] = useState({ groupBy: "month", startDate: "", endDate: "" });
  const { data, loading, error, reload } = useApi(() => api.salesReport(query), JSON.stringify(query), { enabled: active });
  if (!active) return <Locked vendor={vendor} />;

  const rows = data || [];
  const total = rows.reduce(
    (sum, row) => ({ orders: sum.orders + row.orders, units: sum.units + row.units, grossSales: sum.grossSales + row.grossSales, platformCommission: sum.platformCommission + row.platformCommission, refunds: sum.refunds + row.refunds, netEarnings: sum.netEarnings + row.netEarnings }),
    { orders: 0, units: 0, grossSales: 0, platformCommission: 0, refunds: 0, netEarnings: 0 },
  );
  const set = (key) => (event) => setQuery((current) => ({ ...current, [key]: event.target.value }));

  function download() {
    const head = ["Period", "Orders", "Units", "Gross sales", "Commission", "Refunds", "Net earnings"];
    const lines = [head, ...rows.map((row) => [rowName(row, query.groupBy), row.orders, row.units, row.grossSales, row.platformCommission, row.refunds, row.netEarnings])];
    const csv = lines.map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = `gadgetbaba-sales-${query.groupBy}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <>
      <PageHead title="Sales" text="Delivered orders count as sales. Cancelled and returned orders show as refunds.">
        <button className="btn btn--ghost" type="button" onClick={download} disabled={!rows.length}>Download CSV</button>
      </PageHead>
      <div className="toolbar toolbar--row">
        <div className="tabs" role="tablist" aria-label="Group sales">
          {GROUPS.map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={query.groupBy === key} className={query.groupBy === key ? "is-on" : ""} onClick={() => setQuery((current) => ({ ...current, groupBy: key }))}>{text}</button>
          ))}
        </div>
        <label className="date-filter">From <input type="date" value={query.startDate} onChange={set("startDate")} /></label>
        <label className="date-filter">To <input type="date" value={query.endDate} onChange={set("endDate")} /></label>
      </div>

      <div className="stats">
        <div className="stat"><span>Gross sales</span><strong>{inr(total.grossSales)}</strong></div>
        <div className="stat"><span>GadgetBaba commission</span><strong>{inr(total.platformCommission)}</strong></div>
        <div className="stat"><span>Refunds</span><strong>{inr(total.refunds)}</strong></div>
        <div className="stat"><span>Your earnings</span><strong>{inr(total.netEarnings)}</strong></div>
      </div>

      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No delivered or refunded orders in these dates." : ""} />
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>{query.groupBy === "product" ? "Product" : "Period"}</th><th>Orders</th><th>Units</th><th>Gross sales</th><th>Commission</th><th>Refunds</th><th>Net earnings</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  <td>{rowName(row, query.groupBy)}</td><td>{row.orders}</td><td>{row.units}</td><td>{inr(row.grossSales)}</td><td>{inr(row.platformCommission)}</td><td>{inr(row.refunds)}</td><td><strong>{inr(row.netEarnings)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
