import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { catalog, categoryName, priceBands } from "../../data/catalog";
import { useStore } from "../../context/StoreContext";
import ProductCard from "./ProductCard";

export default function ListingPage({ mode }) {
  const { categoryId = "" } = useParams();
  const [params] = useSearchParams();
  const q = (params.get("q") || "").trim();
  const { setQuery } = useStore();
  const [brands, setBrands] = useState([]);
  const [bands, setBands] = useState([]);
  const [topRated, setTopRated] = useState(false);
  const [sort, setSort] = useState("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setQuery(mode === "search" ? q : "");
    setBrands([]);
    setBands([]);
    setTopRated(false);
  }, [mode, q, categoryId, setQuery]);

  const known = mode === "category" && (categoryId === "deals" || categoryName(categoryId) !== "Shop");
  const base = useMemo(() => {
    if (mode === "search") {
      const needle = q.toLowerCase();
      return catalog.filter((item) =>
        [item.name, item.brand, item.category].join(" ").toLowerCase().includes(needle)
      );
    }
    if (categoryId === "deals") return catalog.filter((item) => item.off >= 25);
    return catalog.filter((item) => item.category === categoryId);
  }, [mode, q, categoryId]);

  const brandOptions = useMemo(() => [...new Set(base.map((item) => item.brand))].sort(), [base]);

  const visible = useMemo(() => {
    let items = base.filter((item) => (brands.length ? brands.includes(item.brand) : true));
    if (bands.length) {
      items = items.filter((item) => bands.some((id) => priceBands.find((band) => band.id === id)?.test(item)));
    }
    if (topRated) items = items.filter((item) => item.rating >= 4);
    const sorted = [...items];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "discount") sorted.sort((a, b) => b.off - a.off);
    if (sort === "featured") sorted.sort((a, b) => b.rating - a.rating);
    return sorted;
  }, [base, brands, bands, topRated, sort]);

  const title = mode === "search" ? (q ? `Results for “${q}”` : "Search") : categoryName(categoryId);

  const toggle = (list, setList, id) => {
    setList((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          {title}
        </p>
        <div className="cart-head">
          <h1>
            {title} <span>({visible.length})</span>
          </h1>
          <label className="sort">
            Sort
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products">
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Discount</option>
            </select>
          </label>
        </div>

        {mode === "category" && !known ? (
          <p className="shop-empty">This category is not listed.</p>
        ) : (
          <div className="listing">
            <button className="btn btn--line filters__toggle" type="button" onClick={() => setFiltersOpen((open) => !open)}>
              {filtersOpen ? "Hide filters" : "Filters"}
            </button>
            <aside className={`filters ${filtersOpen ? "is-open" : ""}`}>
              <div className="filters__head">
                <h2>Filters</h2>
                <button
                  type="button"
                  onClick={() => {
                    setBrands([]);
                    setBands([]);
                    setTopRated(false);
                  }}
                >
                  Clear
                </button>
              </div>
              <fieldset>
                <legend>Brand</legend>
                {brandOptions.map((brand) => (
                  <label key={brand}>
                    <input
                      type="checkbox"
                      checked={brands.includes(brand)}
                      onChange={() => toggle(brands, setBrands, brand)}
                    />
                    {brand}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Price</legend>
                {priceBands.map((band) => (
                  <label key={band.id}>
                    <input type="checkbox" checked={bands.includes(band.id)} onChange={() => toggle(bands, setBands, band.id)} />
                    {band.label}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Rating</legend>
                <label>
                  <input type="checkbox" checked={topRated} onChange={() => setTopRated((value) => !value)} />
                  4 stars and up
                </label>
              </fieldset>
            </aside>
            {visible.length === 0 ? (
              <p className="shop-empty">No products match these filters.</p>
            ) : (
              <div className="also__grid listing__grid">
                {visible.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
