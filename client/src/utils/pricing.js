import { quoteCoupon } from "../data/catalog";

export function cartTotals(cart, couponCode) {
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const mrp = cart.reduce((sum, item) => sum + (item.mrp || item.price) * item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const savings = Math.max(mrp - subtotal, 0);
  const coupon = couponCode ? quoteCoupon(couponCode, subtotal) : { ok: false, amount: 0, code: "", message: "" };
  const discount = coupon.ok ? coupon.amount : 0;
  const total = Math.max(subtotal - discount, 0);
  return { count, mrp, subtotal, savings, coupon, discount, total };
}
