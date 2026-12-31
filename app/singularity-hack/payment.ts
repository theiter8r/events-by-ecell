import { query } from "../db";
import { verifyPayment } from "../payu";
export async function reconcileTeam(id: string) {
  const [payment] = await query(
    "select amount from singularity_payments where id=$1 and state='Pending' and method is null",
    [id],
  );
  if (!payment) return;
  const detail = await verifyPayment(id);
  if (!detail || detail.txnid !== id) return;
  if (detail.status === "failure")
    await query(
      "update singularity_payments set state='Failed' where id=$1 and state='Pending' and method is null",
      [id],
    );
  else if (
    detail.status === "success" &&
    detail.unmappedstatus === "captured" &&
    detail.mihpayid
  ) {
    await query(
      "update singularity_payments set state=$2,payment_id=$3 where id=$1 and state='Pending' and method is null",
      [
        id,
        Number(detail.transaction_amount ?? detail.amt) === payment.amount
          ? "Confirmed"
          : "Review",
        String(detail.mihpayid),
      ],
    );
  }
}
