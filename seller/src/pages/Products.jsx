import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { categories, subCategoriesOf } from "../data/seed";
import { useSeller } from "../context/Store";
import { approvalLabel, approvalTone, inr, LOW_STOCK } from "../utils";
import { checkPhoto, MAX_PHOTOS, shrinkPhoto } from "../images";
import { Field, Locked, PageHead, Pill } from "../components/ui";

const VIEWS = [
  ["all", "All"],
  ["live", "Live"],
  ["pending", "In review"],
  ["rejected", "Rejected"],
  ["hidden", "Hidden"],
];

function inView(item, view) {
  if (view === "live") return item.status === "active";
  if (view === "pending" || view === "rejected") return item.approval === view;
  if (view === "hidden") return item.status !== "active" && item.approval === "approved";
  return true;
}

export function Thumb({ item }) {
  const src = item.images?.[0];
  return src ? <img className="thumb" src={src} alt="" /> : <span className="thumb thumb--empty" aria-hidden="true">{item.name.slice(0, 1)}</span>;
}

export function ProductList() {
  const { shop, active, setProductStatus } = useSeller();
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  if (!active) return <Locked />;
  const needle = query.trim().toLowerCase();
  const matching = shop.products.filter((item) => `${item.name} ${item.brand} ${item.category} ${item.subCategory || ""}`.toLowerCase().includes(needle));
  const products = matching.filter((item) => inView(item, view));

  return (
    <>
      <PageHead title="Products" text="New products and changes to title, photos or category are reviewed by GadgetBaba before they go live.">
        <Link className="btn" to="/products/new">Add product</Link>
      </PageHead>
      <div className="toolbar toolbar--row">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" />
        <div className="tabs" role="tablist" aria-label="Product view">
          {VIEWS.map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={view === key} className={view === key ? "is-on" : ""} onClick={() => setView(key)}>
              {text} <span>{matching.filter((item) => inView(item, key)).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Approval</th><th>Visibility</th><th></th></tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr><td colSpan="7">No products in this view.</td></tr>
            ) : products.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="product-cell">
                    <Thumb item={item} />
                    <div>
                      <Link to={`/products/${item.id}`}><strong>{item.name}</strong></Link>
                      <small>{item.brand}</small>
                    </div>
                  </div>
                </td>
                <td>{item.category}<small>{item.subCategory || "No sub-category"}</small></td>
                <td>{inr(item.price)}</td>
                <td>
                  {item.qty}
                  {item.qty === 0 ? <small className="warn">Out of stock</small> : item.qty <= LOW_STOCK ? <small className="warn">Low stock</small> : null}
                </td>
                <td>
                  <span className={`pill pill--${approvalTone[item.approval]}`}>{approvalLabel[item.approval]}</span>
                  {item.approval === "rejected" && item.reason ? <small className="reason">{item.reason}</small> : null}
                </td>
                <td><Pill status={item.status} /></td>
                <td>
                  {item.approval === "approved" ? (
                    <button className="text-btn" type="button" onClick={() => setProductStatus(item.id, item.status === "active" ? "hidden" : "active")}>
                      {item.status === "active" ? "Hide" : "Show"}
                    </button>
                  ) : item.approval === "rejected" ? (
                    <Link className="text-btn" to={`/products/${item.id}`}>Fix and resend</Link>
                  ) : <small>Waiting for review</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const blank = { name: "", brand: "", category: "Mobiles", subCategory: "", price: "", mrp: "", qty: "", weight: "", dimensions: "", description: "", images: [] };

export function ProductForm() {
  const { productId = "new" } = useParams();
  const { shop, active, saveProduct } = useSeller();
  const navigate = useNavigate();
  const existing = shop.products.find((item) => item.id === productId);
  const [form, setForm] = useState(() =>
    existing ? { ...blank, ...existing, images: existing.images || [], price: String(existing.price), mrp: String(existing.mrp), qty: String(existing.qty) } : blank,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!active) return <Locked />;
  if (productId !== "new" && !existing) return <section className="card locked"><h1>Product not found</h1></section>;

  const subs = subCategoriesOf(form.category);

  function update(key) {
    return (event) => {
      const value = event.target.value;
      setForm((current) => (key === "category" ? { ...current, category: value, subCategory: "" } : { ...current, [key]: value }));
    };
  }

  async function addPhotos(event) {
    const files = [...event.target.files];
    event.target.value = "";
    const room = MAX_PHOTOS - form.images.length;
    if (files.length > room) {
      setError(`You can add ${room} more photo${room === 1 ? "" : "s"} (${MAX_PHOTOS} at most).`);
      return;
    }
    const problem = files.map(checkPhoto).find(Boolean);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      const shrunk = await Promise.all(files.map((file) => shrinkPhoto(file)));
      setForm((current) => ({ ...current, images: [...current.images, ...shrunk] }));
      setError("");
    } catch (problemReading) {
      setError(problemReading.message);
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

  function removePhoto(index) {
    setForm((current) => ({ ...current, images: current.images.filter((_, position) => position !== index) }));
  }

  function submit(event) {
    event.preventDefault();
    const message = saveProduct(form, productId);
    setError(message);
    if (!message) navigate("/products");
  }

  return (
    <>
      <PageHead title={productId === "new" ? "Add product" : "Edit product"} text="Price, stock, weight and size changes apply at once. New products and changes to title, photos, category or description wait for GadgetBaba approval.">
        {existing ? <span className={`pill pill--${approvalTone[existing.approval]}`}>{approvalLabel[existing.approval]}</span> : null}
      </PageHead>
      {existing?.approval === "rejected" ? (
        <p className="error banner-note">Rejected: {existing.reason || "See the note from GadgetBaba."} Fix it and save to send it for review again.</p>
      ) : existing?.approval === "pending" ? (
        <p className="banner-note muted">This product is waiting for approval. You can still edit it.</p>
      ) : null}
      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Product name"><input value={form.name} onChange={update("name")} /></Field>
          <Field label="Brand"><input value={form.brand} onChange={update("brand")} /></Field>
          <Field label="Category">
            <select value={form.category} onChange={update("category")}>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Sub-category">
            <select value={form.subCategory} onChange={update("subCategory")}>
              <option value="">Choose a sub-category</option>
              {subs.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Selling price"><input value={form.price} onChange={update("price")} inputMode="numeric" /></Field>
          <Field label="MRP"><input value={form.mrp} onChange={update("mrp")} inputMode="numeric" /></Field>
          <Field label="Quantity in stock"><input value={form.qty} onChange={update("qty")} inputMode="numeric" /></Field>
          <Field label="Weight"><input value={form.weight} onChange={update("weight")} placeholder="185 g" /></Field>
          <Field label="Dimensions"><input value={form.dimensions} onChange={update("dimensions")} placeholder="16 x 8 x 2 cm" /></Field>
        </div>
        <div className="field">
          <span>Photos ({form.images.length}/{MAX_PHOTOS}). The first photo is the main one.</span>
          <div className="photos">
            {form.images.map((src, index) => (
              <figure key={index} className="photo">
                <img src={src} alt={`Photo ${index + 1}`} />
                {index === 0 ? <figcaption>Main</figcaption> : null}
                <div className="photo__tools">
                  <button type="button" disabled={index === 0} onClick={() => movePhoto(index, -1)} aria-label={`Move photo ${index + 1} left`}>←</button>
                  <button type="button" onClick={() => removePhoto(index)} aria-label={`Remove photo ${index + 1}`}>Remove</button>
                  <button type="button" disabled={index === form.images.length - 1} onClick={() => movePhoto(index, 1)} aria-label={`Move photo ${index + 1} right`}>→</button>
                </div>
              </figure>
            ))}
            {form.images.length < MAX_PHOTOS ? (
              <label className="photo photo--add">
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addPhotos} disabled={busy} />
                <span>{busy ? "Adding…" : "+ Add photos"}</span>
                <small>JPG, PNG or WebP, up to 5 MB each</small>
              </label>
            ) : null}
          </div>
        </div>
        <Field label="Description"><textarea value={form.description} onChange={update("description")} /></Field>
        {error ? <p className="error">{error}</p> : null}
        <div className="row-actions">
          <button className="btn" type="submit" disabled={busy}>{productId === "new" ? "Send for approval" : "Save product"}</button>
          <Link className="btn btn--ghost" to="/products">Cancel</Link>
        </div>
      </form>
    </>
  );
}
