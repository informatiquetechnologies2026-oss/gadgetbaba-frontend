import { Link } from "react-router-dom";
import { USE_MOCK } from "../../api/config";

const sections = [
  {
    id: "faqs",
    title: "FAQs",
    body: USE_MOCK
      ? "Orders, payments and returns on this demo store stay in your browser. Refresh keeps them. A real account will sync after the backend is connected."
      : "Sign in to see your orders, track shipments and request returns. Your cart and wishlist are saved to your account.",
  },
  {
    id: "shipping",
    title: "Shipping Policy",
    body: "Each seller ships their part of your order. The order page shows every shipment with its courier and tracking number once it is shipped.",
  },
  {
    id: "returns",
    title: "Return & Refund",
    body: USE_MOCK
      ? "You can request cancellation until the order is delivered. Refunds are not processed in this frontend demo."
      : "You can cancel an item before it ships, and request a return from the order page after delivery. Refunds go back to the original payment method once the return is approved.",
  },
  {
    id: "terms",
    title: "Terms & Conditions",
    body: USE_MOCK
      ? "GadgetBaba is a multi-vendor marketplace. Prices, coupons and stock on this site are sample data for the customer experience."
      : "GadgetBaba is a multi-vendor marketplace. Each product is sold and shipped by the seller named on its page.",
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    body: USE_MOCK
      ? "Profile, cart and orders are stored locally in this browser under gadgetbaba-customer. Nothing is sent to a server."
      : "We use your name, contact details and addresses only to process and deliver your orders. Payments are handled by the payment gateway; we never see your card details.",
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
