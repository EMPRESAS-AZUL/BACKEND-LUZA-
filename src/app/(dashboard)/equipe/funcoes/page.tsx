import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { ALL_PERMISSION_KEYS, SUPERADMIN_ROLE_KEY } from "@/core/permissions/catalog";
import { listRoles } from "@/features/team/queries";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Funções e permissões" };

export default async function RolesPage() {
  const auth = await authorizePage("roles:read");
  if (!auth.allowed) return <AccessDenied permission="roles:read" />;
  const roles = await listRoles();

  return (
    <>
      <PageHeader
        title="Funções e permissões"
        description="Cada função agrupa permissões. Um usuário pode ter várias funções; as permissões se somam."
        breadcrumbs={[{ label: "Equipe" }, { label: "Funções e permissões" }]}
        actions={
          can(auth.user, "roles:manage") ? (
            <Button asChild variant="primary">
              <Link href="/equipe/funcoes/nova">
                <Plus /> Nova função
              </Link>
            </Button>
          ) : null
        }
      />
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Função</TH>
              <TH className="hidden md:table-cell">Tipo</TH>
              <TH className="text-right">Permissões</TH>
              <TH className="text-right">Usuários</TH>
            </tr>
          </THead>
          <TBody>
            {roles.map((role) => (
              <TR key={role.id}>
                <TD>
                  <Link href={`/equipe/funcoes/${role.id}`} className="block hover:underline">
                    <span className="block font-medium">{role.name}</span>
                    {role.description ? <span className="block text-xs text-ink-3">{role.description}</span> : null}
                  </Link>
                </TD>
                <TD className="hidden md:table-cell">
                  <Badge tone={role.isSystem ? "neutral" : "info"}>{role.isSystem ? "Padrão" : "Personalizada"}</Badge>
                </TD>
                <TD className="tabular text-right text-ink-2">
                  {role.key === SUPERADMIN_ROLE_KEY ? "Todas" : `${role._count.permissions} de ${ALL_PERMISSION_KEYS.length}`}
                </TD>
                <TD className="tabular text-right text-ink-2">{formatNumber(role._count.users)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
