import { Link } from "react-router-dom";
import { categories } from "../../data/home";
import Shot from "../ui/Shot";

export default function CategoryRail() {
  return (
    <section className="section rail-wrap" aria-label="Shop by category">
      <div className="container rail">
        {categories.map((category) => (
          <Link key={category.id} id={category.id} className="rail__item" to={`/c/${category.id}`}>
            <span className="rail__icon">
              <Shot src={category.image} alt="" />
            </span>
            <span>{category.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
