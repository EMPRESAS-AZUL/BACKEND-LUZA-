import type { Metadata } from "next";
import Link from "next/link";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { db } from "@/core/database/client";
import { confirmCreditOrderAction, rejectCreditOrderAction } from "@/features/credits/actions";
import { CreditPackageForm, EditPolicyForm } from "@/features/credits/components/admin-credit-forms";
import { CREDIT_ORDER_STATUS, formatCents } from "@/features/credits/labels";
import { getAiEditPolicy } from "@/features/credits/ledger";
import { listAllCreditOrders, listCreditPackages } from "@/features/credits/queries";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Créditos e pacotes" };

export default async function AdminCreditsPage() {
  const auth = await authorizePage("platform_credits:manage");
  if (!auth.allowed) return <AccessDenied permission="platform_credits:manage" />;
  const [orders, packages, policy] = await Promise.all([listAllCreditOrders(), listCreditPackages(), getAiEditPolicy(db)]);

  return (
    <>
      <PageHeader
        title="Créditos e pacotes"
        breadcrumbs={[{ label: "Administração" }, { label: "Créditos e pacotes" }]}
        description="Sem meio de pagamento conectado, a equipe confirma aqui os pagamentos recebidos; só então os créditos entram no saldo do cliente."
      />
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Pedidos</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {orders.length === 0 ? (
              <p className="p-4 text-sm text-ink-3">Nenhum pedido ainda.</p>
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Pedido</TH>
                    <TH>Empresa</TH>
                    <TH>Pacote</TH>
                    <TH>Valor</TH>
                    <TH>Status</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {orders.map((order) => (
                    <TR key={order.id}>
                      <TD className="tabular">
                        #{order.number}
                        <p className="text-xs text-ink-3">{formatDateTime(order.createdAt)}</p>
                      </TD>
                      <TD>
                        <Link href={`/admin/clientes/${order.organization.id}`} className="hover:underline">
                          {order.organization.tradeName ?? order.organization.name}
                        </Link>
                        <p className="text-xs text-ink-3">{order.requestedBy.name}</p>
                      </TD>
                      <TD>
                        {order.packageName} · {order.credits}
                      </TD>
                      <TD className="tabular">{formatCents(order.priceCents)}</TD>
                      <TD>
                        <Badge tone={CREDIT_ORDER_STATUS[order.status].tone}>{CREDIT_ORDER_STATUS[order.status].label}</Badge>
                        {order.decidedBy ? <p className="mt-1 text-xs text-ink-3">por {order.decidedBy.name}</p> : null}
                      </TD>
                      <TD className="text-right whitespace-nowrap">
                        {order.status === "PENDING_PAYMENT" ? (
                          <>
                            <ActionButton
                              variant="primary"
                              action={confirmCreditOrderAction.bind(null, order.id, {})}
                              confirm={{
                                title: `Confirmar pagamento do pedido #${order.number}?`,
                                description: `Confirme apenas se o valor de ${formatCents(order.priceCents)} já foi recebido. ${order.credits} créditos entram no saldo da empresa.`,
                                confirmLabel: "Confirmar pagamento",
                                tone: "primary",
                              }}
                            >
                              Confirmar
                            </ActionButton>
                            <ActionButton
                              variant="ghost"
                              action={rejectCreditOrderAction.bind(null, order.id, {})}
                              confirm={{ title: "Cancelar pedido?", description: "Nenhum crédito será lançado.", confirmLabel: "Cancelar pedido" }}
                            >
                              Cancelar
                            </ActionButton>
                          </>
                        ) : null}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Regra de cobrança das edições</CardTitle>
              <CardDescription>Vale para todas as empresas, exceto as que têm cota grátis própria.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EditPolicyForm initial={policy} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Pacotes à venda</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {packages.map((pack) => (
              <CreditPackageForm key={pack.id} pack={pack} />
            ))}
            <div className="border-t border-line pt-4">
              <CreditPackageForm />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
