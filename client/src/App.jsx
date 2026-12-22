import { useEffect } from "react";
import { Route, Routes, useLocation, useParams } from "react-router-dom";
import TopBar from "./components/layout/TopBar";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import HomePage from "./components/home/HomePage";
import CartPage from "./components/cart/CartPage";
import ProductPage from "./components/product/ProductPage";
import AuthModal from "./components/auth/AuthModal";
import ListingPage from "./components/catalog/ListingPage";
import WishlistPage from "./components/wishlist/WishlistPage";
import CheckoutPage from "./components/checkout/CheckoutPage";
import OrdersPage from "./components/orders/OrdersPage";
import { OrderDetailPage, OrderSuccessPage } from "./components/orders/OrderDetailPage";
import TrackPage from "./components/orders/TrackPage";
import AccountPage from "./components/account/AccountPage";
import HelpPage from "./components/help/HelpPage";
import VerifyEmailPage from "./components/auth/VerifyEmailPage";
import { PaymentReturnPage } from "./components/checkout/Payment";
import { captureReferral } from "./utils/affiliate";

function ProductRoute() {
  const { productId = "" } = useParams();
  return <ProductPage key={productId} productId={productId} />;
}

export default function App() {
  const { pathname, hash, search } = useLocation();

  // Any page opened with ?ref=CODE records a click (POST /affiliate/clicks) and credits that affiliate.
  useEffect(() => {
    captureReferral(search, pathname);
  }, [search, pathname]);

  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 50);
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <>
      <TopBar />
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<ListingPage mode="search" />} />
        <Route path="/c/:categoryId" element={<ListingPage mode="category" />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/orders/:orderId/success" element={<OrderSuccessPage />} />
        <Route path="/orders/:orderId" element={<OrderDetailPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/payment/return" element={<PaymentReturnPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/account/:section" element={<AccountPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/product/:productId" element={<ProductRoute />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <Footer />
      <AuthModal />
    </>
  );
}
