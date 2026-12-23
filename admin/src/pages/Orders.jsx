import { Link, useParams } from "react-router-dom";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, inr, label, refName, shortId } from "../utils";
import { Guard, PageHead, Pager, Pill, SearchBox, Select, Status } from "../components/ui";
import { AssignPartnerForm, nextOrderStatuses, ShipmentStatusForm, SubOrderStatusForm } from "../components/ShipmentForms";

const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
const GATEWAYS = ["razorpay", "phonepe"];
const CLOSED = ["delivered", "cancelled", "return_requested", "returned"];

export function Orders() {
  return (
    <Guard module="orders">
      <OrderList />
    </Guard>
  );
}

function OrderList() {
  const [filters, set] = useFilters({ paymentStatus: "", paymentGateway: "", search: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listOrders(filters), JSON.stringify(filters));

  return (
    <>
      <PageHead title="Orders" text="Master orders. Search matches order number or coupon code. Open an order to work on its vendor sub-orders." />
      <div className="toolbar">
        <SearchBox value={filters.search} onSearch={(value) => set("search", value)} placeholder="Search order number or coupon" />
        <Select value={filters.paymentStatus} onChange={(value) => set("paymentStatus", value)} options={PAYMENT_STATUSES} all="Any payment status" ariaLabel="Payment status" />
        <Select value={filters.paymentGateway} onChange={(value) => set("paymentGateway", value)} options={GATEWAYS} all="Any gateway" ariaLabel="Payment gateway" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No orders match these filters." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Payment</th><th>Sub-orders</th><th>Coupon</th><th>Total</th><th></th></tr></thead>
            <tbody>
              {data.map((order) => (
                <tr key={order._id}>
                  <td><Link to={`/orders/${order._id}`}><strong>{order.orderNumber}</strong></Link></td>
                  <td>{day(order.createdAt)}</td>
                  <td>{refName(order.customerId)}<small>{order.shippingAddress?.city || order.customerId?.email}</small></td>
                  <td><Pill status={order.paymentStatus} /><small>{label(order.paymentGateway)}</small></td>
                  <td>
                    <div className="pills">
                      {(order.subOrders || []).map((item) => <Pill key={item._id} status={item.orderStatus} />)}
                      {!order.subOrders?.length && order.paymentStatus !== "paid" ? <span className="muted">After payment</span> : null}
                    </div>
                  </td>
                  <td>{order.couponCode || "—"}</td>
                  <td>{inr(order.grandTotal)}</td>
                  <td><Link className="text-btn" to={`/orders/${order._id}`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

export function OrderDetail() {
  return (
    <Guard module="orders">
      <OrderView />
    </Guard>
  );
}

function OrderView() {
  const { orderId } = useParams();
  const { can } = useAuth();
  const { data: order, loading, error, reload } = useApi(() => api.getOrder(orderId), orderId);
  const canShip = can("logistics", "update");
  const partners = useApi(() => api.listDeliveryPartners(), "partners", { enabled: canShip && can("logistics") });
  const address = order?.shippingAddress;

  return (
    <>
      <PageHead title={order ? `Order ${order.orderNumber}` : "Order"} text={order ? `Placed ${day(order.createdAt)}` : ""}>
        <Link className="btn btn--ghost" to="/orders">All orders</Link>
      </PageHead>
      <Status loading={loading && !order} error={error} onRetry={reload} />
      {order ? (
        <>
          <div className="grid-3">
            <section className="card">
              <h2>Customer</h2>
              <p><strong>{refName(order.customerId)}</strong></p>
              <p className="muted">{order.customerId?.email}<br />{order.customerId?.phone}</p>
            </section>
            <section className="card">
              <h2>Ship to</h2>
              {address ? (
                <p>
                  <strong>{address.fullName}</strong><br />
                  {[address.line1, address.line2].filter(Boolean).join(", ")}<br />
                  {[address.city, address.state, address.pincode].filter(Boolean).join(", ")}
                  {address.phone ? <><br /><span className="muted">{address.phone}</span></> : null}
                </p>
              ) : <p className="muted">No address on this order.</p>}
            </section>
            <section className="card">
              <h2>Payment</h2>
              <p><Pill status={order.paymentStatus} /> {label(order.paymentGateway)}</p>
              <p className="muted">
                Order ID <code>{order.gatewayOrderId || "—"}</code><br />
                Payment ID <code>{order.gatewayPaymentId || "—"}</code>
              </p>
              <p><strong>{inr(order.grandTotal)}</strong>{order.couponCode ? <span className="muted"> · coupon {order.couponCode}</span> : null}</p>
            </section>
          </div>
          <div className="stack">
            {!order.subOrders?.length && order.reservedItems?.length ? (
              <section className="card sub-order">
                <div className="section-head">
                  <div>
                    <h2>Items held for payment</h2>
                    <p className="muted">Sub-orders go to the sellers once the payment is confirmed.{order.stockReleased ? " The hold has ended and the stock was released." : ""}</p>
                  </div>
                </div>
                <ul className="lines">
                  {order.reservedItems.map((line, index) => (
                    <li key={`${line.productId}-${index}`}>
                      <span>{line.title} × {line.quantity}<small>{inr(line.unitPrice)} each</small></span>
                      <strong>{inr(line.totalPrice)}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {(order.subOrders || []).map((item) => (
              <SubOrderCard key={item._id} item={item} canOrders={can("orders", "update")} canShip={canShip} partners={partners.data} onDone={reload} />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}

function SubOrderCard({ item, canOrders, canShip, partners, onDone }) {
  const status = item.orderStatus;
  const hasPartner = Boolean(item.deliveryPartnerId);
  const showOrderForm = canOrders && nextOrderStatuses(status).length > 0;
  const showAssign = canShip && ["ready_for_dispatch", "partner_assigned"].includes(status);
  const showShipment = canShip && hasPartner && !CLOSED.includes(status);
  const history = [...(item.statusHistory || [])].reverse();

  return (
    <section className="card sub-order">
      <div className="section-head">
        <div>
          <h2>{refName(item.vendorId)}</h2>
          <p className="muted">Sub-order <code title={item._id}>{shortId(item._id)}</code> · {inr(item.subTotal)}</p>
        </div>
        <Pill status={status} />
      </div>
      <ul className="lines">
        {(item.items || []).map((line, index) => (
          <li key={`${line.productId || line.title}-${index}`}>
            <span>{line.title} × {line.quantity ?? 1}{line.weightGrams ? <small>{line.weightGrams} g each · {inr(line.unitPrice)} each</small> : null}</span>
            <strong>{inr(line.totalPrice ?? line.unitPrice * (line.quantity ?? 1))}</strong>
          </li>
        ))}
      </ul>
      {item.cancellationReason ? <p className="error">Cancelled: {item.cancellationReason}</p> : null}
      {hasPartner ? (
        <p>
          {refName(item.deliveryPartnerId)} · {item.trackingNumber}
          {item.trackingUrl ? <> · <a href={item.trackingUrl} target="_blank" rel="noreferrer">Track</a></> : null}
        </p>
      ) : null}
      {showOrderForm || showAssign || showShipment ? (
        <div className="form-grid">
          {showOrderForm ? (
            <div>
              <h3>Order status</h3>
              <SubOrderStatusForm subOrderId={item._id} current={status} onDone={onDone} />
            </div>
          ) : null}
          {showAssign ? (
            <div>
              <h3>{hasPartner ? "Reassign partner" : "Assign partner"}</h3>
              <AssignPartnerForm subOrderId={item._id} partners={partners} onDone={onDone} />
            </div>
          ) : null}
          {showShipment ? (
            <div>
              <h3>Shipment status</h3>
              <ShipmentStatusForm subOrderId={item._id} onDone={onDone} />
            </div>
          ) : null}
        </div>
      ) : null}
      {!showOrderForm && !showAssign && !showShipment && !CLOSED.includes(status) && !canOrders && !canShip ? (
        <p className="muted">Your role can view this sub-order but not change it.</p>
      ) : null}
      {status === "processing" && canShip && !canOrders ? <p className="muted">An order manager marks this ready for dispatch before a partner can be assigned.</p> : null}
      {history.length ? (
        <details>
          <summary>Status history ({history.length})</summary>
          <ul className="lines">
            {history.map((entry, index) => (
              <li key={`${entry.status}-${index}`}>
                <span><Pill status={entry.status} />{entry.note ? <small>{entry.note}</small> : null}</span>
                <span className="muted">{entry.timestamp ? new Date(entry.timestamp).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—"}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

export function Payments() {
  return (
    <Guard module="payments">
      <PaymentLedger />
    </Guard>
  );
}

function PaymentLedger() {
  const { can } = useAuth();
  const [filters, set] = useFilters({ paymentStatus: "", paymentGateway: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listPayments(filters), JSON.stringify(filters));

  return (
    <>
      <PageHead title="Payments" text="Payment ledger with the gateway order and payment IDs for reconciliation." />
      <div className="toolbar">
        <Select value={filters.paymentStatus} onChange={(value) => set("paymentStatus", value)} options={PAYMENT_STATUSES} all="Any payment status" ariaLabel="Payment status" />
        <Select value={filters.paymentGateway} onChange={(value) => set("paymentGateway", value)} options={GATEWAYS} all="Any gateway" ariaLabel="Payment gateway" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No payments match these filters." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Gateway</th><th>Gateway order ID</th><th>Gateway payment ID</th><th>Status</th><th>Amount</th></tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row._id}>
                  <td>{can("orders") ? <Link to={`/orders/${row._id}`}><strong>{row.orderNumber}</strong></Link> : <strong>{row.orderNumber}</strong>}</td>
                  <td>{day(row.createdAt)}</td>
                  <td>{refName(row.customerId)}</td>
                  <td>{label(row.paymentGateway)}</td>
                  <td><code>{row.gatewayOrderId || "—"}</code></td>
                  <td><code>{row.gatewayPaymentId || "—"}</code></td>
                  <td><Pill status={row.paymentStatus} /></td>
                  <td>{inr(row.grandTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}
