// Whole rupees print without decimals; amounts with paise (for example after a
// percentage coupon) always print two decimals: ₹4,496.40.
export function formatInr(value) {
  const amount = Math.round(Number(value || 0) * 100) / 100;
  const paise = !Number.isInteger(amount);
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: paise ? 2 : 0, maximumFractionDigits: 2 })}`;
}
