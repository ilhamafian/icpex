import type { PaymentStatus } from "@/schemas/paymentSchema";

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  REVIEW: "To Review",
  AWAITING: "Awaiting Payment",
  PENDING: "To Verify",
  PAID: "Paid",
  FAILED: "Failed",
};
