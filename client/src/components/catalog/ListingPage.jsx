import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api/shop";
import { findCategory, useStore } from "../../context/StoreContext";
import ProductCard from "./ProductCard";

const PRICE_BANDS = [
  ["under-5", "Under ₹5,000", 0, 4999],
  ["5-20", "₹5,000 – ₹20,000", 5000, 19999],
  ["20-50", "₹20,000 – ₹50,000", 20000, 49999],
  ["over-50", "₹50,000 & above", 50000, ""],
];

const SORTS = [
  ["relevance", "Featured"],
  ["price_asc", "Price: Low to High"],
  ["price_desc", "Price: High to Low"],
  ["discount", "Discount"],
  ["newest", "Newest"],
  ["rating", "Top rated"],
];

const PAGE = 24;

// GET /products for a category page (/c/:slug, ?sub=slug), the deals page and search (/search?q=).
export default function ListingPage({ mode }) {
  const { categoryId: slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") || "").trim();
  const { setQuery, categories } = useStore();
  const found = mode === "category" && slug !== "deals" ? findCategory(categories, slug) : null;
  const root = found ? found.parent || found.category : null;
  const subs = root?.children || [];
  const sub = found?.parent ? found.category : subs.find((item) => item.slug === params.get("sub")) || null;
  const [brands, setBrands] = useState([]);
  const [band, setBand] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState("relevance");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: "", items: [], meta: null });

  useEffect(() => {
    setQuery(mode === "search" ? q : "");
    setBrands([]);
    setBand("");
    setInStockOnly(false);
    setPage(1);
  }, [mode, q, slug, sub?._id, setQuery]);

  const waitingForTree = mode === "category" && slug !== "deals" && !categories.length;
  const unknown = mode === "category" && slug !== "deals" && categories.length > 0 && !found;
  const priceBand = PRICE_BANDS.find(([key]) => key === band);

  const query = useMemo(() => {
    const next = { sort, page, limit: PAGE };
    if (mode === "search") next.search = q;
    if (slug === "deals") next.minDiscount = 25;
    if (root) next.categoryId = root._id;
    if (sub) next.subCategoryId = sub._id;
    if (brands.length) next.brand = brands.join(",");
    if (priceBand) {
      next.minPrice = priceBand[2];
      if (priceBand[3] !== "") next.maxPrice = priceBand[3];
    }
    if (inStockOnly) next.inStock = "true";
    return next;
  }, [mode, q, slug, root, sub, brands, priceBand, inStockOnly, sort, page]);

  useEffect(() => {
    if (waitingForTree || unknown || (mode === "search" && !q)) {
      setState({ loading: false, error: "", items: [], meta: null });
      return undefined;
    }
    let live = true;
    setState((current) => ({ ...current, loading: true, error: "" }));
    api.products(query)
      .then(({ data, meta }) => live && setState((current) => ({ loading: false, error: "", items: query.page > 1 ? [...current.items, ...data] : data, meta })))
      .catch((error) => live && setState({ loading: false, error: error.message, items: [], meta: null }));
    return () => {
      live = false;
    };
  }, [JSON.stringify(query), waitingForTree, unknown]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = mode === "search" ? (q ? `Results for “${q}”` : "Search") : slug === "deals" ? "Deals" : sub ? sub.name : root?.name || "Shop";
  const facets = state.meta?.facets;
  const total = state.meta?.total ?? state.items.length;

  const changeFilter = (apply) => {
    apply();
    setPage(1);
  };
  const toggleBrand = (name) => changeFilter(() => setBrands((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name])));

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          {sub && root ? (
            <>
              <Link to={`/c/${root.slug}`}>{root.name}</Link>
              <span>›</span>
            </>
          ) : null}
          {title}
        </p>
        <div className="cart-head">
          <h1>
            {title} {state.meta ? <span>({total})</span> : null}
          </h1>
          <label className="sort">
            Sort
            <select value={sort} onChange={(event) => changeFilter(() => setSort(event.target.value))} aria-label="Sort products">
              {SORTS.map(([key, text]) => (
                <option key={key} value={key}>{text}</option>
              ))}
            </select>
          </label>
        </div>

        {subs.length ? (
          <nav className="sub-chips" aria-label="Sub-categories">
            <Link className={!sub ? "is-on" : ""} to={`/c/${root.slug}`}>All {root.name}</Link>
            {subs.map((item) => (
              <Link key={item._id} className={sub?._id === item._id ? "is-on" : ""} to={`/c/${root.slug}?sub=${item.slug}`}>
                {item.name}
              </Link>
            ))}
          </nav>
        ) : null}

        {unknown ? (
          <p className="shop-empty">This category is not listed. <Link to="/">Back to home</Link></p>
        ) : mode === "search" && !q ? (
          <p className="shop-empty">Type what you are looking for in the search box.</p>
        ) : (
          <div className="listing">
            <button className="btn btn--line filters__toggle" type="button" onClick={() => setFiltersOpen((open) => !open)}>
              {filtersOpen ? "Hide filters" : "Filters"}
            </button>
            <aside className={`filters ${filtersOpen ? "is-open" : ""}`}>
              <div className="filters__head">
                <h2>Filters</h2>
                <button type="button" onClick={() => changeFilter(() => { setBrands([]); setBand(""); setInStockOnly(false); })}>
                  Clear
                </button>
              </div>
              {facets?.brands?.length ? (
                <fieldset>
                  <legend>Brand</legend>
                  {facets.brands.map((item) => (
                    <label key={item.name}>
                      <input type="checkbox" checked={brands.includes(item.name)} onChange={() => toggleBrand(item.name)} />
                      {item.name} <small>({item.count})</small>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              <fieldset>
                <legend>Price</legend>
                {PRICE_BANDS.map(([key, text]) => (
                  <label key={key}>
                    <input type="radio" name="price" checked={band === key} onChange={() => changeFilter(() => setBand(key))} />
                    {text}
                  </label>
                ))}
                {band ? (
                  <button className="text-link" type="button" onClick={() => changeFilter(() => setBand(""))}>
                    Any price
                  </button>
                ) : null}
              </fieldset>
              <fieldset>
                <legend>Availability</legend>
                <label>
                  <input type="checkbox" checked={inStockOnly} onChange={() => changeFilter(() => setInStockOnly((value) => !value))} />
                  In stock only
                </label>
              </fieldset>
            </aside>
            <div>
              {state.error ? <p className="shop-empty">{state.error}</p> : null}
              {!state.error && !state.loading && state.items.length === 0 ? <p className="shop-empty">No products match. Try fewer filters.</p> : null}
              {state.items.length ? (
                <div className="also__grid listing__grid">
                  {state.items.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>
              ) : null}
              {state.loading ? <p className="hint">Loading products…</p> : null}
              {!state.loading && state.meta && state.meta.page < state.meta.totalPages ? (
                <div className="load-more">
                  <button className="btn btn--line" type="button" onClick={() => setPage((value) => value + 1)}>
                    Show more ({total - state.items.length} left)
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
