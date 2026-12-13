import { useState } from "react";
import { useAdmin } from "../context/Store";
import { inr } from "../utils";
import { Field, Guard, PageHead, Pill } from "../components/ui";

export function Products() {
  const { state, reviewProduct, saveProduct } = useAdmin();
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  const rows = state.products.filter((item) => `${item.name} ${item.vendor} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()));

  function submit(event) {
    event.preventDefault();
    saveProduct(edit.id, edit);
    setEdit(null);
  }

  return (
    <Guard module="products">
      <PageHead title="Products" text="Approve listings before they go live, or hide a live product." />
      <div className="toolbar"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" /></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Product</th><th>Vendor</th><th>Price</th><th>Qty</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.name}</strong><small>{item.category}</small></td>
                <td>{item.vendor}</td>
                <td>{inr(item.price)}</td>
                <td>{item.qty}</td>
                <td><Pill status={item.status} /></td>
                <td className="row-actions">
                  {item.status === "pending" ? <button className="text-btn" type="button" onClick={() => reviewProduct(item.id, "active")}>Approve</button> : null}
                  {item.status === "pending" ? <button className="text-btn" type="button" onClick={() => reviewProduct(item.id, "rejected")}>Reject</button> : null}
                  {item.status === "active" ? <button className="text-btn" type="button" onClick={() => reviewProduct(item.id, "inactive")}>Hide</button> : null}
                  {item.status === "inactive" || item.status === "rejected" ? <button className="text-btn" type="button" onClick={() => reviewProduct(item.id, "active")}>Make live</button> : null}
                  <button className="text-btn" type="button" onClick={() => setEdit({ ...item, price: String(item.price), qty: String(item.qty) })}>Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit ? (
        <form className="card form edit-form" onSubmit={submit}>
          <h2>Edit {edit.name}</h2>
          <div className="form-grid">
            <Field label="Price"><input value={edit.price} onChange={(event) => setEdit({ ...edit, price: event.target.value })} /></Field>
            <Field label="Quantity"><input value={edit.qty} onChange={(event) => setEdit({ ...edit, qty: event.target.value })} /></Field>
          </div>
          <div className="row-actions">
            <button className="btn" type="submit">Save</button>
            <button className="btn btn--ghost" type="button" onClick={() => setEdit(null)}>Cancel</button>
          </div>
        </form>
      ) : null}
    </Guard>
  );
}

export function Categories() {
  const { state, addCategory } = useAdmin();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    const message = addCategory(name);
    setError(message);
    if (!message) setName("");
  }

  return (
    <Guard module="categories">
      <PageHead title="Categories" text="Storefront categories. Product counts come from the current catalog." />
      <form className="toolbar form-inline" onSubmit={submit}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="New category" aria-label="New category" />
        <button className="btn" type="submit">Add</button>
      </form>
      {error ? <p className="error">{error}</p> : null}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Category</th><th>Products</th></tr></thead>
          <tbody>
            {state.categories.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{state.products.filter((product) => product.category === item.name).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
