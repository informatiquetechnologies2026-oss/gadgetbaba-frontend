import { Navigate, Route, Routes } from "react-router-dom";
import Shell from "./components/Shell";
import Login from "./components/Login";
import Dashboard from "./pages/Dashboard";
import { Customers, Vendors } from "./pages/People";
import { Categories, Products } from "./pages/Catalog";
import { Logistics, OrderDetail, Orders } from "./pages/Fulfillment";
import { Affiliates, Reports, Revenue } from "./pages/Money";
import { Kyc, Onboarding } from "./pages/Trust";
import { Settings, Team } from "./pages/System";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="vendors" element={<Vendors />} />
        <Route path="onboarding" element={<Onboarding />} />
        <Route path="kyc" element={<Kyc />} />
        <Route path="products" element={<Products />} />
        <Route path="categories" element={<Categories />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:orderId" element={<OrderDetail />} />
        <Route path="logistics" element={<Logistics />} />
        <Route path="affiliates" element={<Affiliates />} />
        <Route path="revenue" element={<Revenue />} />
        <Route path="reports" element={<Reports />} />
        <Route path="team" element={<Team />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
