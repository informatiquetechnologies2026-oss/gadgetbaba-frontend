import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { inr, refName, toNumber } from "../utils";
import { Field, Guard, PageHead, Pager, Pill, Select, Status, Toggle } from "../components/ui";

const blankCategory = { name: "", parentId: "", image: "", commissionPercent: "10", isActive: true };

function categoryOptions(categories) {
  const roots = categories.filter((item) => !item.parentId);
  const childrenOf = (id) => categories.filter((item) => item.parentId === id);
  const rows = [];
  for (const root of roots) {
    rows.push({ ...root, depth: 0 });
    for (const child of childrenOf(root._id)) rows.push({ ...child, depth: 1 });
  }
  const orphans = categories.filter((item) => item.parentId && !categories.some((parent) => parent._id === item.parentId));
  return [...rows, ...orphans.map((item) => ({ ...item, depth: 0 }))];
}

export function Categories() {
  return (
    <Guard module="categories">
      <CategoryManager />
    </Guard>
  );
}

function CategoryManager() {
  const { can, run } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.listCategories(), "categories");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankCategory);
  const [busy, setBusy] = useState(false);
  const categories = data || [];
  const rows = categoryOptions(categories);
  const canCreate = can("categories", "create");
  const canUpdate = can("categories", "update");
  const canDelete = can("categories", "delete");
  const showForm = editing ? canUpdate : canCreate;

  function edit(category) {
    setEditing(category);
    setForm({
      name: category.name,
      parentId: category.parentId || "",
      image: category.image || "",
      commissionPercent: String(category.commissionPercent ?? ""),
      isActive: category.isActive !== false,
    });
  }

  function reset() {
    setEditing(null);
    setForm(blankCategory);
  }

  async function submit(event) {
    event.preventDefault();
    const body = {
      name: form.name.trim(),
      parentId: form.parentId || null,
      image: form.image.trim(),
      isActive: form.isActive,
      commissionPercent: toNumber(form.commissionPercent),
    };
    if (body.commissionPercent === undefined) delete body.commissionPercent;
    setBusy(true);
    const result = await run(editing ? api.updateCategory(editing._id, body) : api.createCategory(body));
    setBusy(false);
    if (result) {
      reset();
      reload();
    }
  }

  async function remove(category) {
    if (!window.confirm(`Delete ${category.name}? This cannot be undone.`)) return;
    if (await run(api.deleteCategory(category._id))) {
      if (editing?._id === category._id) reset();
      reload();
    }
  }

  const parentChoices = categories.filter((item) => !item.parentId && item._id !== editing?._id);

  return (
    <>
      <PageHead title="Categories" text="Every category, including inactive ones, with the commission charged on each. A category that still has sub-categories or products cannot be deleted." />
      <div className={showForm ? "split" : ""}>
        <section className="table-wrap">
          <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No categories yet." : ""} />
          {rows.length ? (
            <table>
              <thead><tr><th>Category</th><th>Slug</th><th>Commission</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item._id}>
                    <td className={item.depth ? "indent" : ""}><strong>{item.name}</strong>{item.depth ? <small>Sub-category</small> : null}</td>
                    <td>{item.slug}</td>
                    <td>{item.commissionPercent ?? "—"}%</td>
                    <td><Pill status={item.isActive !== false} /></td>
                    <td>
                      <div className="row-actions">
                        {canUpdate ? <button className="text-btn" type="button" onClick={() => edit(item)}>Edit</button> : null}
                        {canDelete ? <button className="text-btn text-btn--danger" type="button" onClick={() => remove(item)}>Delete</button> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>
        {showForm ? (
          <form className="card form" onSubmit={submit}>
            <h2>{editing ? `Edit ${editing.name}` : "New category"}</h2>
            <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={100} required /></Field>
            <Field label="Parent" hint="Leave as none for a root category.">
              <Select value={form.parentId} onChange={(value) => setForm({ ...form, parentId: value })} options={parentChoices.map((item) => [item._id, item.name])} all="None (root category)" ariaLabel="Parent category" />
            </Field>
            <Field label="Image URL"><input value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} placeholder="https://cdn.gadgetbaba.com/categories/earbuds.webp" /></Field>
            <Field label="Commission %"><input type="number" min="0" max="100" step="0.1" value={form.commissionPercent} onChange={(event) => setForm({ ...form, commissionPercent: event.target.value })} /></Field>
            <Toggle checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })}>Active</Toggle>
            <div className="row-actions">
              <button className="btn" type="submit" disabled={busy}>{editing ? "Save changes" : "Create category"}</button>
              {editing ? <button className="btn btn--ghost" type="button" onClick={reset}>Cancel</button> : null}
            </div>
          </form>
        ) : null}
      </div>
    </>
  );
}

export function Products() {
  return (
    <Guard module="products">
      <ProductModeration />
    </Guard>
  );
}

function ProductModeration() {
  const { can, run } = useAuth();
  const [filters, set] = useFilters({ approvalStatus: "", vendorId: "", categoryId: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listProducts(filters), JSON.stringify(filters));
  const vendors = useApi(() => api.listVendors({ limit: 100 }), "vendor-options", { enabled: can("vendors") });
  const categories = useApi(() => api.listCategories(), "category-options", { enabled: can("categories") });
  const [action, setAction] = useState(null); // { id, kind: "reject" | "takedown" }
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(null);
  const canUpdate = can("products", "update");

  function open(product, kind) {
    setAction({ id: product._id, kind });
    setReason("");
  }

  async function finish(promise) {
    if (await run(promise)) {
      setAction(null);
      setReason("");
      reload();
    }
  }

  const decide = (product, approvalStatus) =>
    finish(api.reviewProduct(product._id, approvalStatus === "rejected" ? { approvalStatus, rejectionReason: reason.trim() } : { approvalStatus }));

  const setLive = (product, status) => finish(api.setProductStatus(product._id, status === "inactive" && reason.trim() ? { status, reason: reason.trim() } : { status }));

  return (
    <>
      <PageHead title="Products" text="Approve vendor products before they go live, correct listings, and take a live product down without changing its approval." />
      <div className="toolbar">
        <Select value={filters.approvalStatus} onChange={(value) => set("approvalStatus", value)} options={["pending", "approved", "rejected"]} all="Any approval" ariaLabel="Approval status" />
        {vendors.data ? <Select value={filters.vendorId} onChange={(value) => set("vendorId", value)} options={vendors.data.map((item) => [item._id, item.storeName])} all="All vendors" ariaLabel="Vendor" /> : null}
        {categories.data ? <Select value={filters.categoryId} onChange={(value) => set("categoryId", value)} options={categories.data.filter((item) => !item.parentId).map((item) => [item._id, item.name])} all="All categories" ariaLabel="Category" /> : null}
      </div>
      {editing ? <ProductEditor product={editing} categories={categories.data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} /> : null}
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No products match these filters." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Vendor</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Approval</th><th></th></tr></thead>
            <tbody>
              {data.map((product) => {
                const busyHere = action?.id === product._id;
                return (
                  <tr key={product._id}>
                    <td>
                      <strong>{product.title}</strong>
                      {product.sku ? <small>SKU {product.sku}</small> : null}
                      {product.rejectionReason ? <small>Rejected: {product.rejectionReason}</small> : null}
                      {product.statusReason ? <small>Taken down: {product.statusReason}</small> : null}
                    </td>
                    <td>{refName(product.vendorId)}</td>
                    <td>{refName(product.categoryId)}{product.subCategoryId ? <small>{refName(product.subCategoryId)}</small> : null}</td>
                    <td>{inr(product.sellingPrice)}{product.mrp ? <small>MRP {inr(product.mrp)}</small> : null}</td>
                    <td>{product.stock ?? "—"}</td>
                    <td><Pill status={product.status} /></td>
                    <td><Pill status={product.approvalStatus} /></td>
                    <td>
                      {canUpdate && !busyHere ? (
                        <div className="row-actions">
                          {product.approvalStatus !== "approved" ? <button className="text-btn" type="button" onClick={() => decide(product, "approved")}>Approve</button> : null}
                          {product.approvalStatus !== "rejected" ? <button className="text-btn" type="button" onClick={() => open(product, "reject")}>Reject</button> : null}
                          {product.approvalStatus === "approved" && product.status === "active" ? <button className="text-btn" type="button" onClick={() => open(product, "takedown")}>Take down</button> : null}
                          {product.approvalStatus === "approved" && product.status !== "active" ? <button className="text-btn" type="button" onClick={() => setLive(product, "active")}>Make live</button> : null}
                          <button className="text-btn" type="button" onClick={() => setEditing(product)}>Edit</button>
                        </div>
                      ) : null}
                      {busyHere ? (
                        <form className="reject" onSubmit={(event) => { event.preventDefault(); if (action.kind === "reject") decide(product, "rejected"); else setLive(product, "inactive"); }}>
                          <input
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder={action.kind === "reject" ? "Reason (min 3 characters)" : "Reason (optional)"}
                            aria-label={action.kind === "reject" ? "Rejection reason" : "Take-down reason"}
                            maxLength={500}
                            autoFocus
                          />
                          <div className="row-actions">
                            <button className="text-btn" type="submit" disabled={action.kind === "reject" && reason.trim().length < 3}>{action.kind === "reject" ? "Confirm reject" : "Confirm take down"}</button>
                            <button className="text-btn text-btn--muted" type="button" onClick={() => setAction(null)}>Cancel</button>
                          </div>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

const specsToText = (specs) => (specs || []).map((item) => `${item.key}: ${item.value}`).join("\n");
const textToSpecs = (text) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.indexOf(":");
      return at === -1 ? { key: line, value: "" } : { key: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
    });

// PUT /admin/products/:productId. Sends only the fields that changed; approval is not reset.
function ProductEditor({ product, categories, onClose, onSaved }) {
  const { run } = useAuth();
  const idOf = (ref) => (ref && typeof ref === "object" ? ref._id : ref || "");
  const initial = {
    title: product.title || "",
    sku: product.sku || "",
    sellingPrice: String(product.sellingPrice ?? ""),
    mrp: String(product.mrp ?? ""),
    stock: String(product.stock ?? ""),
    weightGrams: String(product.weightGrams ?? ""),
    length: String(product.dimensionsCm?.length ?? ""),
    width: String(product.dimensionsCm?.width ?? ""),
    height: String(product.dimensionsCm?.height ?? ""),
    description: product.description || "",
    categoryId: idOf(product.categoryId),
    subCategoryId: idOf(product.subCategoryId),
    specifications: specsToText(product.specifications),
    images: (product.images || []).join("\n"),
  };
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const field = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }) });
  const roots = (categories || []).filter((item) => !item.parentId);
  const subs = (categories || []).filter((item) => item.parentId === form.categoryId);

  async function submit(event) {
    event.preventDefault();
    const body = {};
    const changed = (key) => form[key] !== initial[key];
    for (const key of ["title", "sku", "description"]) if (changed(key)) body[key] = form[key].trim();
    for (const key of ["sellingPrice", "mrp", "weightGrams"]) if (changed(key)) body[key] = toNumber(form[key]);
    if (changed("stock")) body.stock = Number.parseInt(form.stock, 10);
    if (["length", "width", "height"].some(changed)) body.dimensionsCm = { length: Number(form.length), width: Number(form.width), height: Number(form.height) };
    if (changed("categoryId")) body.categoryId = form.categoryId;
    if (changed("subCategoryId") || changed("categoryId")) body.subCategoryId = form.subCategoryId || null;
    if (changed("specifications")) body.specifications = textToSpecs(form.specifications);
    if (changed("images")) body.images = form.images.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!Object.keys(body).length) {
      onClose();
      return;
    }
    setBusy(true);
    const result = await run(api.editProduct(product._id, body));
    setBusy(false);
    if (result) onSaved();
  }

  return (
    <form className="card form editor" onSubmit={submit}>
      <div className="section-head">
        <h2>Edit {product.title}</h2>
        <button className="text-btn text-btn--muted" type="button" onClick={onClose}>Close</button>
      </div>
      <div className="form-grid">
        <Field label="Title"><input {...field("title")} minLength={3} maxLength={300} required /></Field>
        <Field label="SKU"><input {...field("sku")} minLength={2} maxLength={50} /></Field>
        <Field label="Selling price (₹)"><input type="number" min="1" step="1" {...field("sellingPrice")} required /></Field>
        <Field label="MRP (₹)" hint="At least the selling price."><input type="number" min="0" step="1" {...field("mrp")} /></Field>
        <Field label="Stock"><input type="number" min="0" step="1" {...field("stock")} /></Field>
        <Field label="Weight (grams)"><input type="number" min="0" step="1" {...field("weightGrams")} /></Field>
        {categories ? (
          <>
            <Field label="Category">
              <Select value={form.categoryId} onChange={(value) => setForm({ ...form, categoryId: value, subCategoryId: "" })} options={roots.map((item) => [item._id, item.name])} ariaLabel="Category" />
            </Field>
            <Field label="Sub-category">
              <Select value={form.subCategoryId} onChange={(value) => setForm({ ...form, subCategoryId: value })} options={subs.map((item) => [item._id, item.name])} all="None" ariaLabel="Sub-category" />
            </Field>
          </>
        ) : null}
        <Field label="Dimensions (cm)">
          <div className="dims">
            <input type="number" min="0" step="0.1" {...field("length")} placeholder="Length" aria-label="Length in cm" />
            <input type="number" min="0" step="0.1" {...field("width")} placeholder="Width" aria-label="Width in cm" />
            <input type="number" min="0" step="0.1" {...field("height")} placeholder="Height" aria-label="Height in cm" />
          </div>
        </Field>
      </div>
      <Field label="Description" hint="At least 10 characters."><textarea rows="3" {...field("description")} /></Field>
      <div className="form-grid">
        <Field label="Specifications" hint="One per line, as Key: Value."><textarea rows="4" {...field("specifications")} placeholder="Warranty: 1 year" /></Field>
        <Field label="Image URLs" hint="One per line."><textarea rows="4" {...field("images")} placeholder="https://cdn.gadgetbaba.com/products/…" /></Field>
      </div>
      <div className="row-actions">
        <button className="btn" type="submit" disabled={busy}>Save product</button>
        <button className="btn btn--ghost" type="button" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
