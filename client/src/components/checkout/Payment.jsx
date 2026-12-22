import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../api/shop";
import { USE_MOCK } from "../../api/config";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";

const PENDING_KEY = "gadgetbaba-pending-order";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not open Razorpay. Check your connection and try again."));
    document.body.appendChild(script);
  });
}

// Opens the payment for the reply of POST /checkout or /orders/:id/payment/retry.
// Razorpay: checkout.js window, then POST /payments/razorpay/verify.
// PhonePe: redirect to PhonePe, which sends the customer back to /payment/return.
export function usePayment() {
  const navigate = useNavigate();
  const { reloadCart, notify } = useStore();
  const [demo, setDemo] = useState(null);

  const confirm = async (start, response) => {
    try {
      await api.verifyRazorpay({ orderId: start.orderId, ...response });
      await reloadCart();
      navigate(`/orders/${start.orderId}/success`, { replace: true });
    } catch (error) {
      notify(error.message, "bad");
      navigate(`/orders/${start.orderId}`);
    }
  };

  const pay = async (start) => {
    if (start.phonepe) {
      sessionStorage.setItem(PENDING_KEY, start.orderId);
      const url = start.phonepe.redirectUrl;
      if (url.startsWith(window.location.origin)) navigate(url.slice(window.location.origin.length));
      else window.location.assign(url);
      return;
    }
    if (USE_MOCK) {
      setDemo(start);
      return;
    }
    try {
      await loadRazorpay();
    } catch (error) {
      notify(error.message, "bad");
      navigate(`/orders/${start.orderId}`);
      return;
    }
    const { razorpay } = start;
    const window_ = new window.Razorpay({
      key: razorpay.keyId,
      order_id: razorpay.orderId,
      amount: razorpay.amount,
      currency: razorpay.currency,
      name: razorpay.name,
      prefill: razorpay.prefill,
      theme: { color: "#fd751a" },
      handler: (response) => confirm(start, response),
      modal: {
        ondismiss: () => {
          notify("Payment not finished. Your items are held for 15 minutes; pay from the order page.", "bad");
          navigate(`/orders/${start.orderId}`);
        },
      },
    });
    window_.open();
  };

  const dialog = demo ? (
    <DemoRazorpay
      start={demo}
      onPay={() => {
        const start = demo;
        setDemo(null);
        confirm(start, { razorpay_order_id: start.razorpay.orderId, razorpay_payment_id: `pay_demo_${Date.now()}`, razorpay_signature: `mock_sig_${start.razorpay.orderId}` });
      }}
      onFail={() => {
        const start = demo;
        setDemo(null);
        confirm(start, { razorpay_order_id: start.razorpay.orderId, razorpay_payment_id: `pay_demo_${Date.now()}`, razorpay_signature: "declined" });
      }}
      onClose={() => {
        const start = demo;
        setDemo(null);
        notify("Payment not finished. Your items are held for 15 minutes; pay from the order page.", "bad");
        navigate(`/orders/${start.orderId}`);
      }}
    />
  ) : null;

  return { pay, dialog };
}

// Demo data only: stands in for the Razorpay window, which needs real keys.
function DemoRazorpay({ start, onPay, onFail, onClose }) {
  return (
    <div className="modal" role="presentation">
      <div className="modal__card pay-demo" role="dialog" aria-modal="true" aria-labelledby="pay-title">
        <p className="pay-demo__brand">Razorpay · demo</p>
        <h2 id="pay-title">Pay {formatInr(start.grandTotal)}</h2>
        <p className="modal__lead">
          Order {start.orderNumber}. With real keys the Razorpay window opens here. Nothing is charged in the demo.
        </p>
        <button className="btn btn--block" type="button" onClick={onPay}>
          Pay successfully
        </button>
        <button className="btn btn--line btn--block" type="button" onClick={onFail}>
          Decline the payment
        </button>
        <button className="text-link" type="button" onClick={onClose}>
          Close without paying
        </button>
      </div>
    </div>
  );
}

// PhonePe sends the customer back here. GET /payments/phonepe/status/:orderId is checked a few times.
export function PaymentReturnPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { reloadCart, signedIn } = useStore();
  const orderId = params.get("orderId") || sessionStorage.getItem(PENDING_KEY) || "";
  const [state, setState] = useState({ status: "checking", message: "" });

  useEffect(() => {
    if (!orderId || !signedIn) {
      setState({ status: "failed", message: orderId ? "Log in to see this payment." : "We could not tell which order this payment was for." });
      return undefined;
    }
    let live = true;
    let tries = 0;
    const poll = async () => {
      tries += 1;
      try {
        const { data } = await api.phonepeStatus(orderId);
        if (!live) return;
        if (data.status === "paid") {
          sessionStorage.removeItem(PENDING_KEY);
          await reloadCart();
          navigate(`/orders/${orderId}/success`, { replace: true });
          return;
        }
        if (data.status === "pending" && tries < 6) {
          window.setTimeout(poll, 2500);
          return;
        }
        setState({ status: data.status, message: data.status === "pending" ? "PhonePe has not confirmed the payment yet. Check the order page in a few minutes." : "The payment did not go through. No money was taken." });
      } catch (error) {
        if (live) setState({ status: "failed", message: error.message });
      }
    };
    poll();
    return () => {
      live = false;
    };
  }, [orderId, signedIn, navigate, reloadCart]);

  return (
    <main className="shop-page">
      <div className="container success">
        {state.status === "checking" ? (
          <>
            <p className="success__mark success__mark--wait">…</p>
            <h1>Checking your payment</h1>
            <p>Waiting for PhonePe to confirm. Do not close this page.</p>
          </>
        ) : (
          <>
            <h1>{state.status === "pending" ? "Payment pending" : "Payment not completed"}</h1>
            <p>{state.message}</p>
            <div className="form-actions">
              {orderId ? <Link className="btn" to={`/orders/${orderId}`}>Open the order</Link> : null}
              <Link className="btn btn--line" to="/cart">Back to cart</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
