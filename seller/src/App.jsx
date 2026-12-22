import { Navigate, Route, Routes } from "react-router-dom";
import Shell from "./components/Shell";
import Login from "./components/Login";
import VerifyEmail from "./components/VerifyEmail";
import Dashboard from "./pages/Dashboard";
import { ProductForm, ProductList } from "./pages/Products";
import { OrderDetail, OrderList } from "./pages/Orders";
import Kyc from "./pages/Kyc";
import Profile from "./pages/Profile";
import Sales from "./pages/Sales";
import CategoryRequests from "./pages/CategoryRequests";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Login />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<ProductList />} />
        <Route path="products/:productId" element={<ProductForm />} />
        <Route path="orders" element={<OrderList />} />
        <Route path="orders/:orderId" element={<OrderDetail />} />
        <Route path="sales" element={<Sales />} />
        <Route path="categories" element={<CategoryRequests />} />
        <Route path="kyc" element={<Kyc />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
