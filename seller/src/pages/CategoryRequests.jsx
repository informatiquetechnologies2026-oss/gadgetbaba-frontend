import { useState } from "react";
import { api } from "../api/vendor";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, refName } from "../utils";
import { Field, Locked, PageHead, Pager, Pill, Status } from "../components/ui";

// GET/POST /vendor/category-requests
export default function CategoryRequests() {
  const { active, vendor, run } = useAuth();
  const [filters, set] = useFilters({});
  const list = useApi(() => api.listCategoryRequests(filters), JSON.stringify(filters), { enabled: active });
  const categories = useApi(() => api.categories(), "categories", { enabled: active });
  const [form, setForm] = useState({ name: "", parentId: "", reason: "" });
  if (!active) return <Locked vendor={vendor} />;

  async function submit(event) {
    event.preventDefault();
    const body = { name: form.name.trim(), parentId: form.parentId || null, reason: form.reason.trim() };
    if (await run(api.requestCategory(body))) {
      setForm({ name: "", parentId: "", reason: "" });
      list.reload();
    }
  }

  return (
    <>
      <PageHead title="Category requests" text="Can't find the right category for a product? Ask GadgetBaba to add it. They set the commission when they approve it." />
      <form className="card form" onSubmit={submit}>
        <h2>Ask for a category</h2>
        <div className="form-grid">
          <Field label="Category name"><input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required minLength={2} maxLength={100} placeholder="Gaming controllers" /></Field>
          <Field label="Put it under" hint="Leave as main category for a new top-level category.">
            <select value={form.parentId} onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))}>
              <option value="">Main category</option>
              {(categories.data || []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="What will you sell in it?" hint="10 to 500 characters."><textarea value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} required minLength={10} maxLength={500} /></Field>
        <div className="row-actions"><button className="btn" type="submit">Send request</button></div>
      </form>

      <section className="card">
        <h2>Your requests</h2>
        <Status loading={list.loading && !list.data} error={list.error} onRetry={list.reload} empty={list.data?.length === 0 ? "You have not asked for any categories yet." : ""} />
        {list.data?.length ? (
          <table className="plain">
            <thead><tr><th>Name</th><th>Under</th><th>Sent</th><th>Status</th><th>GadgetBaba note</th></tr></thead>
            <tbody>
              {list.data.map((row) => (
                <tr key={row._id}>
                  <td><strong>{row.name}</strong><small>{row.reason}</small></td>
                  <td>{refName(row.parentId) || "Main category"}</td>
                  <td>{day(row.createdAt)}</td>
                  <td><Pill status={row.status} /></td>
                  <td>{row.remarks || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <Pager meta={list.meta} onPage={(page) => set("page", page)} />
      </section>
    </>
  );
}
