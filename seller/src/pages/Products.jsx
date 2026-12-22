import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/vendor";
import { uploadFile, uploadHint } from "../api/uploads";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { inr, label, refId, refName } from "../utils";
import { Field, Locked, PageHead, Pager, Pill, Status } from "../components/ui";

const VIEWS = [
  ["all", "All", {}],
  ["live", "Live", { status: "active" }],
  ["pending", "In review", { approvalStatus: "pending" }],
  ["rejected", "Rejected", { approvalStatus: "rejected" }],
  ["hidden", "Hidden", { status: "inactive" }],
  ["low", "Low stock", { stock: "low" }],
  ["out", "Out of stock", { stock: "out" }],
];

export function Thumb({ product }) {
  const src = product.images?.[0];
  return src && /^(https?:|data:|blob:)/.test(src) ? <img className="thumb" src={src} alt="" /> : <span className="thumb thumb--empty" aria-hidden="true">{product.title?.slice(0, 1)}</span>;
}

// GET /vendor/products
export function ProductList() {
  const { active, vendor, run } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find(([key]) => key === params.get("view")) || VIEWS[0];
  const [filters, set] = useFilters({ search: "" });
  const query = { ...filters, ...view[2] };
  const { data, meta, loading, error, reload } = useApi(() => api.listProducts(query), JSON.stringify(query), { enabled: active });
  const [searchText, setSearchText] = useState("");
  if (!active) return <Locked vendor={vendor} />;

  async function toggle(product) {
    if (await run(api.setProductStatus(product._id, product.status === "active" ? "inactive" : "active"))) reload();
  }

  async function remove(product) {
    if (!window.confirm(`Delete ${product.title}? Past orders keep showing it.`)) return;
    if (await run(api.deleteProduct(product._id))) reload();
  }

  return (
    <>
      <PageHead title="Products" text="New products, and changes to title, photos, brand, category, description or specifications, wait for GadgetBaba approval. Price, stock, weight and size apply at once.">
        <Link className="btn" to="/products/new">Add product</Link>
      </PageHead>
      <div className="toolbar toolbar--row">
        <form className="search-form" onSubmit={(event) => { event.preventDefault(); set("search", searchText.trim()); }}>
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search title or SKU" aria-label="Search products" />
          <button className="btn btn--ghost" type="submit">Search</button>
        </form>
        <div className="tabs" role="tablist" aria-label="Product view">
          {VIEWS.map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={view[0] === key} className={view[0] === key ? "is-on" : ""} onClick={() => { setParams(key === "all" ? {} : { view: key }); set("page", 1); }}>
              {text}
            </button>
          ))}
        </div>
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No products in this view." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Approval</th><th>Visibility</th><th></th></tr>
            </thead>
            <tbody>
              {data.map((product) => (
                <tr key={product._id}>
                  <td>
                    <div className="product-cell">
                      <Thumb product={product} />
                      <div>
                        <Link to={`/products/${product._id}`}><strong>{product.title}</strong></Link>
                        <small>{product.brand} · {product.sku}</small>
                      </div>
                    </div>
                  </td>
                  <td>{refName(product.categoryId)}<small>{refName(product.subCategoryId) || "No sub-category"}</small></td>
                  <td>{inr(product.sellingPrice)}<small><s>{inr(product.mrp)}</s></small></td>
                  <td><StockCell product={product} onSaved={reload} /></td>
                  <td>
                    <Pill status={product.approvalStatus} />
                    {product.approvalStatus === "rejected" && product.rejectionReason ? <small className="reason">{product.rejectionReason}</small> : null}
                  </td>
                  <td>
                    <Pill status={product.status} />
                    {product.statusReason ? <small className="reason">{product.statusReason}</small> : null}
                  </td>
                  <td className="actions-cell">
                    {product.approvalStatus === "approved" ? (
                      <button className="text-btn" type="button" onClick={() => toggle(product)}>{product.status === "active" ? "Hide" : "Make live"}</button>
                    ) : product.approvalStatus === "rejected" ? (
                      <Link className="text-btn" to={`/products/${product._id}`}>Fix and resend</Link>
                    ) : <small>Waiting for review</small>}
                    <button className="text-btn text-btn--danger" type="button" onClick={() => remove(product)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

// PATCH /vendor/products/:productId/stock, straight from the list.
function StockCell({ product, onSaved }) {
  const { run } = useAuth();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(product.stock));
  const low = product.stock > 0 && product.stock <= (product.lowStockThreshold ?? 5);

  async function save(event) {
    event.preventDefault();
    const stock = Number(value);
    if (!Number.isInteger(stock) || stock < 0) return;
    if (await run(api.setProductStock(product._id, stock))) {
      setEditing(false);
      onSaved();
    }
  }

  if (editing) {
    return (
      <form className="stock-edit" onSubmit={save}>
        <input value={value} onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))} inputMode="numeric" aria-label={`Stock for ${product.title}`} autoFocus />
        <button className="text-btn" type="submit">Save</button>
      </form>
    );
  }
  return (
    <button className="stock-btn" type="button" onClick={() => setEditing(true)} title="Change stock">
      {product.stock}
      {product.stock === 0 ? <small className="warn">Out of stock</small> : low ? <small className="warn">Low stock</small> : null}
    </button>
  );
}

const blank = {
  title: "", sku: "", brand: "", description: "", categoryId: "", subCategoryId: "", sellingPrice: "", mrp: "", stock: "", lowStockThreshold: "5",
  weight: "", weightUnit: "g", length: "", width: "", height: "", specifications: [{ key: "", value: "" }], images: [],
};

function toForm(product) {
  return {
    title: product.title || "", sku: product.sku || "", brand: product.brand || "", description: product.description || "",
    categoryId: refId(product.categoryId), subCategoryId: refId(product.subCategoryId), sellingPrice: String(product.sellingPrice ?? ""), mrp: String(product.mrp ?? ""),
    stock: String(product.stock ?? ""), lowStockThreshold: String(product.lowStockThreshold ?? 5), weight: String(product.weightGrams ?? ""), weightUnit: "g",
    length: String(product.dimensionsCm?.length ?? ""), width: String(product.dimensionsCm?.width ?? ""), height: String(product.dimensionsCm?.height ?? ""),
    specifications: product.specifications?.length ? product.specifications.map(({ key, value }) => ({ key, value })) : [{ key: "", value: "" }],
    images: (product.images || []).map((value) => ({ value, src: value })),
  };
}

function toBody(form) {
  const weightGrams = Number(form.weight) * (form.weightUnit === "kg" ? 1000 : 1);
  return {
    title: form.title.trim(), sku: form.sku.trim(), brand: form.brand.trim(), description: form.description.trim(),
    categoryId: form.categoryId, subCategoryId: form.subCategoryId || null,
    sellingPrice: Number(form.sellingPrice), mrp: Number(form.mrp), stock: Number(form.stock), lowStockThreshold: Number(form.lowStockThreshold || 5),
    weightGrams, dimensionsCm: { length: Number(form.length), width: Number(form.width), height: Number(form.height) },
    specifications: form.specifications.filter((row) => row.key.trim() && row.value.trim()).map((row) => ({ key: row.key.trim(), value: row.value.trim() })),
    images: form.images.map((image) => image.value),
  };
}

// POST /vendor/products and PUT /vendor/products/:productId (only changed fields are sent).
export function ProductForm() {
  const { productId = "new" } = useParams();
  const creating = productId === "new";
  const { active, vendor, run } = useAuth();
  const navigate = useNavigate();
  const categories = useApi(() => api.categories(), "categories", { enabled: active });
  const existing = useApi(() => api.getProduct(productId), productId, { enabled: active && !creating });
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const original = useMemo(() => (existing.data ? toBody(toForm(existing.data)) : null), [existing.data]);

  useEffect(() => {
    if (existing.data) setForm(toForm(existing.data));
  }, [existing.data]);

  if (!active) return <Locked vendor={vendor} />;
  if (!creating && (existing.loading || existing.error)) return <Status loading={existing.loading} error={existing.error} onRetry={existing.reload} />;

  const tree = categories.data || [];
  const subs = tree.find((item) => item._id === form.categoryId)?.children || [];
  const commission = (subs.find((item) => item._id === form.subCategoryId) || tree.find((item) => item._id === form.categoryId))?.commissionPercent;
  const product = existing.data;

  const update = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => (key === "categoryId" ? { ...current, categoryId: value, subCategoryId: "" } : { ...current, [key]: value }));
  };

  async function addPhotos(event) {
    const files = [...event.target.files];
    event.target.value = "";
    if (form.images.length + files.length > 8) {
      setError("A product can have at most 8 photos.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      for (const file of files) {
        const stored = await uploadFile(file, "product_image");
        const value = stored.url || stored.s3Key;
        setForm((current) => ({ ...current, images: [...current.images, { value, src: stored.url || URL.createObjectURL(file) }] }));
      }
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function movePhoto(index, by) {
    setForm((current) => {
      const images = [...current.images];
      const [photo] = images.splice(index, 1);
      images.splice(index + by, 0, photo);
      return { ...current, images };
    });
  }

  const setSpec = (index, key, value) => setForm((current) => ({ ...current, specifications: current.specifications.map((row, position) => (position === index ? { ...row, [key]: value } : row)) }));

  async function submit(event) {
    event.preventDefault();
    if (!form.images.length) {
      setError("Add at least one product photo.");
      return;
    }
    const body = toBody(form);
    const payload = creating ? body : Object.fromEntries(Object.entries(body).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key])));
    if (!creating && Object.keys(payload).length === 0) {
      navigate("/products");
      return;
    }
    setBusy(true);
    const result = await run(creating ? api.createProduct(payload) : api.updateProduct(productId, payload));
    setBusy(false);
    if (result) navigate("/products");
  }

  return (
    <>
      <PageHead title={creating ? "Add product" : "Edit product"} text={commission !== undefined ? `GadgetBaba commission in this category: ${commission}%.` : "Choose a category to see the commission."}>
        {product ? <div className="top__pills"><Pill status={product.approvalStatus} /><Pill status={product.status} /></div> : null}
      </PageHead>
      {product?.approvalStatus === "rejected" ? (
        <p className="error banner-note">Rejected: {product.rejectionReason || "See the note from GadgetBaba."} Fix it and save to send it for review again.</p>
      ) : product?.approvalStatus === "pending" ? (
        <p className="banner-note muted">Waiting for approval{product.changedFields?.length ? ` of: ${product.changedFields.map(label).join(", ")}` : ""}. You can still edit it.</p>
      ) : null}
      {product?.statusReason ? <p className="banner-note error">GadgetBaba note: {product.statusReason}</p> : null}
      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Product title"><input value={form.title} onChange={update("title")} required minLength={3} maxLength={300} /></Field>
          <Field label="Brand"><input value={form.brand} onChange={update("brand")} required maxLength={100} /></Field>
          <Field label="SKU" hint="Your own code for this item. Must be unique in your store."><input value={form.sku} onChange={update("sku")} required minLength={2} maxLength={50} /></Field>
          <span />
          <Field label="Category">
            <select value={form.categoryId} onChange={update("categoryId")} required>
              <option value="">{categories.loading ? "Loading…" : "Choose a category"}</option>
              {tree.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </Field>
          <Field label="Sub-category" hint={<Link to="/categories">Missing a category? Ask for one.</Link>}>
            <select value={form.subCategoryId} onChange={update("subCategoryId")} disabled={!subs.length}>
              <option value="">{subs.length ? "Choose a sub-category" : "No sub-categories"}</option>
              {subs.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </Field>
          <Field label="Selling price (₹)"><input value={form.sellingPrice} onChange={update("sellingPrice")} inputMode="decimal" required /></Field>
          <Field label="MRP (₹)" hint="Must be at least the selling price."><input value={form.mrp} onChange={update("mrp")} inputMode="decimal" required /></Field>
          <Field label="Quantity in stock"><input value={form.stock} onChange={update("stock")} inputMode="numeric" required /></Field>
          <Field label="Warn me when stock falls to"><input value={form.lowStockThreshold} onChange={update("lowStockThreshold")} inputMode="numeric" /></Field>
          <Field label="Weight">
            <span className="unit-row">
              <input value={form.weight} onChange={update("weight")} inputMode="decimal" required aria-label="Weight" />
              <select value={form.weightUnit} onChange={update("weightUnit")} aria-label="Weight unit"><option value="g">g</option><option value="kg">kg</option></select>
            </span>
          </Field>
          <Field label="Size in cm (length × width × height)">
            <span className="dims-row">
              <input value={form.length} onChange={update("length")} inputMode="decimal" placeholder="L" aria-label="Length" required />
              <input value={form.width} onChange={update("width")} inputMode="decimal" placeholder="W" aria-label="Width" required />
              <input value={form.height} onChange={update("height")} inputMode="decimal" placeholder="H" aria-label="Height" required />
            </span>
          </Field>
        </div>
        <div className="field">
          <span>Photos ({form.images.length}/8). The first photo is the main one. {uploadHint("product_image")}.</span>
          <div className="photos">
            {form.images.map((image, index) => (
              <figure key={`${image.value}-${index}`} className="photo">
                {/^(https?:|data:|blob:)/.test(image.src) ? <img src={image.src} alt={`Photo ${index + 1}`} /> : <span className="photo__name">{image.value.split("/").pop()}</span>}
                {index === 0 ? <figcaption>Main</figcaption> : null}
                <div className="photo__tools">
                  <button type="button" disabled={index === 0} onClick={() => movePhoto(index, -1)} aria-label={`Move photo ${index + 1} left`}>←</button>
                  <button type="button" onClick={() => setForm((current) => ({ ...current, images: current.images.filter((_, position) => position !== index) }))} aria-label={`Remove photo ${index + 1}`}>Remove</button>
                  <button type="button" disabled={index === form.images.length - 1} onClick={() => movePhoto(index, 1)} aria-label={`Move photo ${index + 1} right`}>→</button>
                </div>
              </figure>
            ))}
            {form.images.length < 8 ? (
              <label className="photo photo--add">
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addPhotos} disabled={busy} />
                <span>{busy ? "Uploading…" : "+ Add photos"}</span>
              </label>
            ) : null}
          </div>
        </div>
        <Field label="Description" hint="At least 10 characters."><textarea value={form.description} onChange={update("description")} required minLength={10} /></Field>
        <div className="field">
          <span>Specifications</span>
          {form.specifications.map((row, index) => (
            <div key={index} className="spec-row">
              <input value={row.key} onChange={(event) => setSpec(index, "key", event.target.value)} placeholder="Warranty" aria-label={`Specification ${index + 1} name`} />
              <input value={row.value} onChange={(event) => setSpec(index, "value", event.target.value)} placeholder="1 year" aria-label={`Specification ${index + 1} value`} />
              <button className="text-btn" type="button" onClick={() => setForm((current) => ({ ...current, specifications: current.specifications.filter((_, position) => position !== index) }))}>Remove</button>
            </div>
          ))}
          <button className="text-btn" type="button" onClick={() => setForm((current) => ({ ...current, specifications: [...current.specifications, { key: "", value: "" }] }))}>+ Add a specification</button>
        </div>
        {error ? <p className="error">{error}</p> : null}
        <div className="row-actions">
          <button className="btn" type="submit" disabled={busy}>{creating ? "Send for approval" : "Save product"}</button>
          <Link className="btn btn--ghost" to="/products">Cancel</Link>
        </div>
      </form>
    </>
  );
}
