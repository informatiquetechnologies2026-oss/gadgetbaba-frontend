import { Link } from "react-router-dom";

const sections = [
  {
    id: "faqs",
    title: "FAQs",
    body: "Orders, payments and returns on this demo store stay in your browser. Refresh keeps them. A real account will sync after the backend is connected.",
  },
  {
    id: "shipping",
    title: "Shipping Policy",
    body: "Prepaid orders show free delivery. Status moves from Placed to Delivered on the order page. Live courier tracking arrives with the logistics module.",
  },
  {
    id: "returns",
    title: "Return & Refund",
    body: "You can request cancellation until the order is delivered. Refunds are not processed in this frontend demo.",
  },
  {
    id: "terms",
    title: "Terms & Conditions",
    body: "GadgetBaba is a multi-vendor marketplace. Prices, coupons and stock on this site are sample data for the customer experience.",
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    body: "Profile, cart and orders are stored locally in this browser under gadgetbaba-customer. Nothing is sent to a server.",
  },
  {
    id: "contact",
    title: "Contact Us",
    body: "Smart Info Technology, F9, 3rd Floor, Amar Shopping Complex, Dwarka Mor, New Delhi 110059. Phone 9871235089. Email info@smartinfotechnology.com.",
  },
  {
    id: "sellers",
    title: "Seller Guide",
    body: "Seller registration, KYC, catalog and orders open in the seller portal. This customer site is where buyers shop.",
  },
];

export default function HelpPage() {
  return (
    <main className="shop-page">
      <div className="container narrow">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          Help Center
        </p>
        <h1 className="page-title">Help Center</h1>
        {sections.map((section) => (
          <section className="panel" id={section.id} key={section.id}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
