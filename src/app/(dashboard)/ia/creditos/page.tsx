import type { Metadata } from "next";
import { Coins } from "lucide-react";
import { Pagination } from "@/components/data/pagination";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { cancelOwnCreditOrderAction, requestCreditPurchaseAction } from "@/features/credits/actions";
import { CREDIT_ORDER_STATUS, CREDIT_TX_TYPE, formatCents } from "@/features/credits/labels";
import { getCreditOverview, listCreditPackages, listCreditTransactions, listOwnCreditOrders } from "@/features/credits/queries";
import { formatDateTime } from "@/lib/format";
import { PAGE_SIZE, pageParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Créditos" };

export default async function CreditsPage({ searchParams }: PageProps<"/ia/creditos">) {
  const auth = await authorizePage("credits:read");
  if (!auth.allowed) return <AccessDenied permission="credits:read" />;
  const { user } = auth;
  const params = await searchParams;
  const page = pageParam(params);
  const canBuy = can(user, "credits:purchase");
  const [overview, transactions, packages, orders] = await Promise.all([
    getCreditOverview(user),
    listCreditTransactions(user, page),
    listCreditPackages({ activeOnly: true }),
    listOwnCreditOrders(user),
  ]);

  return (
    <>
      <PageHeader
        title="Créditos"
        breadcrumbs={[{ label: "IA" }, { label: "Créditos" }]}
        description={`Edições básicas: ${overview.freeLimit} grátis por mês, depois ${overview.policy.basicEditCost} crédito(s) cada. Edições avançadas: ${overview.advancedCost} crédito(s) cada.`}
      />
      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card>
          <CardContent>
            <p className="text-xs text-ink-2">Saldo</p>
            <p className="tabular text-2xl font-semibold text-ink">{overview.balance}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-ink-2">Edições básicas grátis restantes</p>
            <p className="tabular text-2xl font-semibold text-ink">
              {overview.freeRemaining} <span className="text-sm font-normal text-ink-3">de {overview.freeLimit}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-ink-2">Pedidos aguardando pagamento</p>
            <p className="tabular text-2xl font-semibold text-ink">{orders.filter((order) => order.status === "PENDING_PAYMENT").length}</p>
          </CardContent>
        </Card>
      </section>

      {canBuy ? (
        <Card className="mb-4">
          <CardHeader>
            <div>
              <CardTitle>Comprar créditos</CardTitle>
              <CardDescription>
                O pagamento on-line ainda não está conectado: o pedido fica registrado e a equipe Azul envia as instruções de
                pagamento. Os créditos entram assim que o pagamento é confirmado. Nenhuma cobrança é feita por esta tela.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {packages.length === 0 ? (
              <p className="text-sm text-ink-3">Nenhum pacote disponível no momento. Fale com o suporte.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {packages.map((pack) => (
                  <div key={pack.id} className="flex flex-col gap-2 rounded-surface border border-line p-4">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <Coins className="size-4" aria-hidden /> {pack.name}
                    </p>
                    <p className="tabular text-2xl font-semibold text-ink">{pack.credits}</p>
                    <p className="text-xs text-ink-3">créditos · {formatCents(pack.priceCents)}</p>
                    <ActionButton
                      variant="primary"
                      action={requestCreditPurchaseAction.bind(null, pack.id)}
                      confirm={{
                        title: `Pedir ${pack.credits} créditos?`,
                        description: `Será registrado um pedido de ${formatCents(pack.priceCents)}. A equipe Azul entra em contato com as instruções de pagamento.`,
                        confirmLabel: "Registrar pedido",
                        tone: "primary",
                      }}
                    >
                      Pedir pacote
                    </ActionButton>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {orders.length > 0 ? (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>Pedidos</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Pedido</TH>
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
                      {order.packageName} · {order.credits} créditos
                    </TD>
                    <TD className="tabular">{formatCents(order.priceCents)}</TD>
                    <TD>
                      <Badge tone={CREDIT_ORDER_STATUS[order.status].tone}>{CREDIT_ORDER_STATUS[order.status].label}</Badge>
                      {order.decisionNote ? <p className="mt-1 text-xs text-ink-3">{order.decisionNote}</p> : null}
                    </TD>
                    <TD className="text-right">
                      {canBuy && order.status === "PENDING_PAYMENT" ? (
                        <ActionButton
                          variant="ghost"
                          action={cancelOwnCreditOrderAction.bind(null, order.id)}
                          confirm={{ title: "Cancelar pedido?", description: `O pedido #${order.number} será cancelado.`, confirmLabel: "Cancelar pedido" }}
                        >
                          Cancelar
                        </ActionButton>
                      ) : null}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Extrato</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {transactions.items.length === 0 ? (
            <p className="p-4 text-sm text-ink-3">Nenhum movimento ainda.</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Data</TH>
                  <TH>Tipo</TH>
                  <TH>Descrição</TH>
                  <TH className="text-right">Créditos</TH>
                  <TH className="text-right">Saldo</TH>
                </TR>
              </THead>
              <TBody>
                {transactions.items.map((item) => (
                  <TR key={item.id}>
                    <TD className="text-xs">{formatDateTime(item.createdAt)}</TD>
                    <TD>{CREDIT_TX_TYPE[item.type]}</TD>
                    <TD>
                      {item.description}
                      {item.actor ? <p className="text-xs text-ink-3">{item.actor.name}</p> : null}
                    </TD>
                    <TD className={cn("tabular text-right", item.amount < 0 ? "text-danger" : "text-success")}>
                      {item.amount > 0 ? `+${item.amount}` : item.amount}
                    </TD>
                    <TD className="tabular text-right">{item.balanceAfter}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pagination path="/ia/creditos" params={params} page={page} pageSize={PAGE_SIZE} total={transactions.total} />
    </>
  );
}
