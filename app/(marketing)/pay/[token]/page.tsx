import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";

import { PaymentReceiptForm } from "@/components/PaymentReceiptForm";
import {
  mutedTextClassName,
  paperCardClassName,
} from "@/components/marketing/paperStyles";
import { formatMoney } from "@/utils/registrationFee";
import { loadPaymentLink } from "@/utils/paymentLink";

type PayPageProps = {
  params: Promise<{ token: string }>;
};

export default async function PayPage({ params }: PayPageProps) {
  const { token } = await params;
  const payment = await loadPaymentLink(token);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 pt-8 pb-14 sm:pt-10 sm:pb-16">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 transition-colors hover:text-[#e8b84a]"
      >
        <IconArrowLeft className="size-4" aria-hidden />
        Home
      </Link>
      {payment ? (
        <PaymentDetails token={token} payment={payment} />
      ) : (
        <Unavailable />
      )}
    </div>
  );
}

function Unavailable() {
  return (
    <>
      <p className="mt-8 text-xs font-semibold tracking-[0.2em] text-[#e8b84a] uppercase">
        I-CRIVE 2027
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance text-white sm:text-5xl">
        Payment link unavailable
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">
        This link is invalid. Use the payment link from the latest email, or
        contact the secretariat.
      </p>
    </>
  );
}

function PaymentDetails({
  token,
  payment,
}: {
  token: string;
  payment: NonNullable<Awaited<ReturnType<typeof loadPaymentLink>>>;
}) {
  const total = formatMoney(payment.total, payment.currency);
  const balance = payment.balance
    ? formatMoney(payment.balance.amount, payment.balance.currency)
    : null;

  return (
    <>
      <p className="mt-8 text-xs font-semibold tracking-[0.2em] text-[#e8b84a] uppercase">
        I-CRIVE 2027
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance text-white sm:text-5xl">
        Payment for {payment.registrationNumber}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">
        {balance
          ? `${payment.institutionName}. Your earlier transfer was short. Transfer the remaining ${balance} and upload the new receipt.`
          : `${payment.institutionName}. Transfer ${total} and upload the receipt.`}
      </p>
      <div className="mt-6 h-px w-full bg-[#e8b84a]" />

      <div className="mt-10 flex flex-col gap-6">
        <section className={`${paperCardClassName} px-5 py-6 text-[#10243c] sm:px-7 sm:py-7`}>
          <h2 className="text-lg font-bold tracking-tight text-[#8a6410]">Amount due</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {payment.projects.map((project) => (
              <li
                key={project.registrationNumber}
                className="flex items-start justify-between gap-4 text-sm"
              >
                <span>
                  <span className="font-medium">{project.title}</span>
                  <span className={`block ${mutedTextClassName}`}>
                    {project.registrationNumber}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {project.amount === 0
                    ? "Free"
                    : formatMoney(project.amount, payment.currency)}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between border-t border-[#d5e1ec] pt-3 text-sm font-medium">
              <span>Total</span>
              <span className="tabular-nums">{total}</span>
            </li>
            {balance ? (
              <li className="flex items-center justify-between text-sm font-medium text-red-700">
                <span>Balance due</span>
                <span className="tabular-nums">{balance}</span>
              </li>
            ) : null}
          </ul>
        </section>

        <PaymentAction token={token} payment={payment} />
      </div>
    </>
  );
}

function PaymentAction({
  token,
  payment,
}: {
  token: string;
  payment: NonNullable<Awaited<ReturnType<typeof loadPaymentLink>>>;
}) {
  if (payment.status === "PAID") {
    return (
      <section className={`${paperCardClassName} px-5 py-6 sm:px-7 sm:py-7`}>
        <p className={mutedTextClassName}>
          This payment has been received. Nothing further is due.
        </p>
      </section>
    );
  }

  if (payment.status === "FAILED") {
    return (
      <section className={`${paperCardClassName} px-5 py-6 sm:px-7 sm:py-7`}>
        <p className="text-sm text-red-700">
          This payment was not accepted. Contact the secretariat before
          transferring again.
        </p>
      </section>
    );
  }

  if (payment.status === "REVIEW") {
    return (
      <section className={`${paperCardClassName} px-5 py-6 sm:px-7 sm:py-7`}>
        <p className={mutedTextClassName}>This payment link is not active yet.</p>
      </section>
    );
  }

  if (!payment.bank) {
    return (
      <section className={`${paperCardClassName} px-5 py-6 sm:px-7 sm:py-7`}>
        <p className="text-sm text-red-700">
          Bank transfer details are not configured yet. Contact the secretariat
          before paying.
        </p>
      </section>
    );
  }

  return (
    <>
      <section className={`${paperCardClassName} px-5 py-6 text-[#10243c] sm:px-7 sm:py-7`}>
        <h2 className="text-lg font-bold tracking-tight text-[#8a6410]">Bank transfer</h2>
        <dl className="mt-4 grid gap-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className={mutedTextClassName}>Bank</dt>
            <dd className="text-right font-medium">{payment.bank.bankName}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className={mutedTextClassName}>Account name</dt>
            <dd className="text-right font-medium">{payment.bank.accountName}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className={mutedTextClassName}>Account number</dt>
            <dd className="text-right font-medium">{payment.bank.accountNumber}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className={mutedTextClassName}>Reference</dt>
            <dd className="text-right font-medium">{payment.registrationNumber}</dd>
          </div>
        </dl>
      </section>
      <section className={`${paperCardClassName} px-5 py-6 text-[#10243c] sm:px-7 sm:py-7`}>
        <h2 className="text-lg font-bold tracking-tight text-[#8a6410]">
          {payment.status === "PENDING" ? "Replace receipt" : "Transfer receipt"}
        </h2>
        {payment.status === "PENDING" ? (
          <p className={`mt-2 ${mutedTextClassName}`}>
            A receipt is already on file. You can replace it until the
            secretariat confirms the transfer.
          </p>
        ) : null}
        <div className="mt-4">
          <PaymentReceiptForm token={token} replacing={payment.status === "PENDING"} />
        </div>
      </section>
    </>
  );
}
