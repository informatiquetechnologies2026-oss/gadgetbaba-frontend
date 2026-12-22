import { ORDER_STEPS, dayTime, statusLabel, stepIndex } from "../../utils/shop";

// Progress for one seller's shipment. statusHistory gives the time of each step.
export default function OrderTimeline({ status, history = [] }) {
  if (["cancelled", "awaiting_payment"].includes(status)) {
    return <p className="status-note">{statusLabel(status)}</p>;
  }
  const current = ["return_requested", "returned"].includes(status) ? ORDER_STEPS.length - 1 : stepIndex(status);
  const when = (step) => history.filter((entry) => entry.status === step || (step === "ready_for_dispatch" && entry.status === "partner_assigned")).pop()?.timestamp;
  return (
    <ol className="timeline">
      {ORDER_STEPS.map(([id, text], index) => (
        <li key={id} className={index < current ? "is-done" : index === current ? "is-current" : ""}>
          <span />
          {text}
          {index <= current && when(id) ? <small>{dayTime(when(id))}</small> : null}
        </li>
      ))}
    </ol>
  );
}
