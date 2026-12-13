import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { categories } from "../data/seed";
import { useSeller } from "../context/Store";
import { inr } from "../utils";
import { Field, Locked, PageHead, Pill } from "../components/ui";

export function ProductList() {
  const { shop, active, setProductStatus } = useSeller();
  const [query, setQuery] = useState("");
  if (!active) return <Locked />;
  const products = shop.products.filter((item) => `${item.name} ${item.brand} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <PageHead title="Products" text="Pricing, stock, weight and visibility for your catalog.">
        <Link className="btn" to="/products/new">Add product</Link>
      </PageHead>
      <div className="toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr><td colSpan="6">No products match.</td></tr>
            ) : products.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link to={`/products/${item.id}`}><strong>{item.name}</strong></Link>
                  <small>{item.brand}</small>
                </td>
                <td>{item.category}</td>
                <td>{inr(item.price)}</td>
                <td>{item.qty}</td>
                <td><Pill status={item.status} /></td>
                <td>
                  <button className="text-btn" type="button" onClick={() => setProductStatus(item.id, item.status === "active" ? "hidden" : "active")}>
                    {item.status === "active" ? "Hide" : "Show"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const blank = { name: "", brand: "", category: "Mobiles", price: "", mrp: "", qty: "", weight: "", dimensions: "", description: "", image: "" };

export function ProductForm() {
  const { productId = "new" } = useParams();
  const { shop, active, saveProduct } = useSeller();
  const navigate = useNavigate();
  const existing = shop.products.find((item) => item.id === productId);
  const [form, setForm] = useState(() => existing ? { ...existing, price: String(existing.price), mrp: String(existing.mrp), qty: String(existing.qty) } : blank);
  const [error, setError] = useState("");
  if (!active) return <Locked />;
  if (productId !== "new" && !existing) return <section className="card locked"><h1>Product not found</h1></section>;

  function update(key) {
    return (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  function submit(event) {
    event.preventDefault();
    const message = saveProduct(form, productId);
    setError(message);
    if (!message) navigate("/products");
  }

  return (
    <>
      <PageHead title={productId === "new" ? "Add product" : "Edit product"} text="Approved shops publish straight into this demo catalog." />
      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Product name"><input value={form.name} onChange={update("name")} /></Field>
          <Field label="Brand"><input value={form.brand} onChange={update("brand")} /></Field>
          <Field label="Category">
            <select value={form.category} onChange={update("category")}>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Selling price"><input value={form.price} onChange={update("price")} inputMode="numeric" /></Field>
          <Field label="MRP"><input value={form.mrp} onChange={update("mrp")} inputMode="numeric" /></Field>
          <Field label="Quantity"><input value={form.qty} onChange={update("qty")} inputMode="numeric" /></Field>
          <Field label="Weight"><input value={form.weight} onChange={update("weight")} placeholder="185 g" /></Field>
          <Field label="Dimensions"><input value={form.dimensions} onChange={update("dimensions")} placeholder="16 x 8 x 2 cm" /></Field>
        </div>
        <Field label="Image file name">
          <input value={form.image} onChange={update("image")} placeholder="photo.jpg" />
        </Field>
        <Field label="Description"><textarea value={form.description} onChange={update("description")} /></Field>
        {error ? <p className="error">{error}</p> : null}
        <div className="row-actions">
          <button className="btn" type="submit">Save product</button>
          <Link className="btn btn--ghost" to="/products">Cancel</Link>
        </div>
      </form>
    </>
  );
}
