import { orderSteps, statusLabel } from "../../data/account";

export default function OrderTimeline({ status }) {
  if (status === "cancel_requested" || status === "cancelled") {
    return <p className="status-note">{statusLabel(status)}</p>;
  }
  const current = orderSteps.findIndex((step) => step.id === status);
  return (
    <ol className="timeline">
      {orderSteps.map((step, index) => {
        const state = index < current ? "is-done" : index === current ? "is-current" : "";
        return (
          <li key={step.id} className={state}>
            <span />
            {step.label}
          </li>
        );
      })}
    </ol>
  );
}
