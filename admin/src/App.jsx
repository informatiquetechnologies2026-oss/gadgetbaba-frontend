import { Navigate, Route, Routes } from "react-router-dom";
import Shell from "./components/Shell";
import Login from "./components/Login";
import ResetPassword from "./components/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Users from "./pages/Users";
import { Kyc, Vendors } from "./pages/Vendors";
import { Categories, Products } from "./pages/Catalog";
import { OrderDetail, Orders, Payments } from "./pages/Orders";
import Returns from "./pages/Returns";
import CategoryRequests from "./pages/CategoryRequests";
import Logistics from "./pages/Logistics";
import { Affiliates, Coupons } from "./pages/Growth";
import Reports from "./pages/Reports";
import Access from "./pages/Access";
import Settings from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<Users />} />
        <Route path="vendors" element={<Vendors />} />
        <Route path="kyc" element={<Kyc />} />
        <Route path="categories" element={<Categories />} />
        <Route path="category-requests" element={<CategoryRequests />} />
        <Route path="products" element={<Products />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:orderId" element={<OrderDetail />} />
        <Route path="returns" element={<Returns />} />
        <Route path="payments" element={<Payments />} />
        <Route path="logistics" element={<Logistics />} />
        <Route path="coupons" element={<Coupons />} />
        <Route path="affiliates" element={<Affiliates />} />
        <Route path="reports" element={<Reports />} />
        <Route path="access" element={<Access />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
