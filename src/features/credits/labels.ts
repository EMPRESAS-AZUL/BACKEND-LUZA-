import type { BadgeTone } from "@/components/ui/badge";
import type { CreditOrderStatus, CreditTransactionType } from "@/generated/prisma/enums";

export const CREDIT_TX_TYPE: Record<CreditTransactionType, string> = {
  PURCHASE: "Compra",
  GRANT: "Cortesia",
  CONSUMPTION: "Uso",
  ADJUSTMENT: "Ajuste",
  REFUND: "Estorno",
};

export const CREDIT_ORDER_STATUS: Record<CreditOrderStatus, { label: string; tone: BadgeTone }> = {
  PENDING_PAYMENT: { label: "Aguardando pagamento", tone: "warning" },
  PAID: { label: "Pago", tone: "success" },
  CANCELED: { label: "Cancelado", tone: "neutral" },
};

export function formatCents(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
