import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { navLinks } from "../../data/home";
import { useStore } from "../../context/StoreContext";
import Logo from "../ui/Logo";
import Icon from "../ui/Icons";

export default function Header() {
  const navigate = useNavigate();
  const { query, setQuery, count, wishlist, openAuth, user, categories } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);

  const goNav = (href) => {
    setMenuOpen(false);
    setCatsOpen(false);
    navigate(href);
  };

  useEffect(() => {
    const close = () => setCatsOpen(false);
    window.addEventListener("scroll", close);
    return () => window.removeEventListener("scroll", close);
  }, []);

  const onSearch = (event) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) {
      navigate("/");
      return;
    }
    navigate(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <header className="header" id="top">
      <div className="container header__main">
        <button
          className="icon-btn header__burger"
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? "close" : "menu"} />
        </button>

        <Logo />

        <form className="search" onSubmit={onSearch} role="search">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for mobiles, laptops, headphones, smart watches, cameras and more."
            aria-label="Search products"
          />
          <button className="search__btn" type="submit" aria-label="Search">
            <Icon name="search" />
          </button>
        </form>

        <div className="header__actions">
          <button
            className="header__login"
            type="button"
            onClick={() => (user ? navigate("/account") : openAuth("login"))}
          >
            <Icon name="user" />
            <span>{user ? user.name : "Login / Sign Up"}</span>
          </button>

          <button className="header__wish" type="button" onClick={() => navigate("/wishlist")}>
            <span className="header__cart-icon">
              <Icon name="heart" />
              {wishlist.length ? <span className="count-badge">{wishlist.length}</span> : null}
            </span>
            <span>Wishlist</span>
          </button>

          <button className="header__cart" type="button" onClick={() => navigate("/cart")}>
            <span className="header__cart-icon">
              <Icon name="cart" />
              <span className="count-badge">{count}</span>
            </span>
            <span>Cart</span>
          </button>
        </div>
      </div>

      <nav className={`nav ${menuOpen ? "is-open" : ""}`} aria-label="Primary">
        <div className="container nav__row">
          <div className="cats">
            <button
              className="cats__btn"
              type="button"
              aria-expanded={catsOpen}
              onClick={() => setCatsOpen((open) => !open)}
            >
              <Icon name="menu" />
              All Categories
            </button>
            {catsOpen ? (
              <ul className="cats__menu">
                {categories.map((category) => (
                  <li key={category._id}>
                    <a
                      href={`/c/${category.slug}`}
                      onClick={(event) => {
                        event.preventDefault();
                        goNav(`/c/${category.slug}`);
                      }}
                    >
                      {category.name}
                    </a>
                    {(category.children || []).length > 1 ? (
                      <span className="cats__subs">
                        {category.children.map((child) => (
                          <a
                            key={child._id}
                            href={`/c/${category.slug}?sub=${child.slug}`}
                            onClick={(event) => {
                              event.preventDefault();
                              goNav(`/c/${category.slug}?sub=${child.slug}`);
                            }}
                          >
                            {child.name}
                          </a>
                        ))}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <ul className="nav__links">
            {navLinks.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  onClick={(event) => {
                    event.preventDefault();
                    goNav(link.href);
                  }}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
}
