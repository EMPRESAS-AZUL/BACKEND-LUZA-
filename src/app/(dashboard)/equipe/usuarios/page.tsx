import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus, UsersRound } from "lucide-react";
import { Pagination } from "@/components/data/pagination";
import { ListToolbar, SearchFilter, SelectFilter } from "@/components/data/list-toolbar";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/misc";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { USER_STATUS } from "@/features/team/labels";
import { listRoleOptions, listUsers } from "@/features/team/queries";
import { formatRelative } from "@/lib/format";
import { PAGE_SIZE, enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage({ searchParams }: PageProps<"/equipe/usuarios">) {
  const auth = await authorizePage("users:read");
  if (!auth.allowed) return <AccessDenied permission="users:read" />;
  const params = await searchParams;
  const filters = {
    q: stringParam(params, "q"),
    status: enumParam(params, "status", ["ACTIVE", "INACTIVE", "BLOCKED"] as const),
    roleId: uuidParam(params, "funcao"),
    page: pageParam(params),
  };
  const [{ items, total }, roles] = await Promise.all([listUsers(auth.user, filters), listRoleOptions()]);
  const canManage = can(auth.user, "users:manage");
  const filtered = Boolean(filters.q || filters.status || filters.roleId);

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Colaboradores com acesso à plataforma e suas funções."
        breadcrumbs={[{ label: "Equipe" }, { label: "Usuários" }]}
        actions={
          canManage ? (
            <Button asChild variant="primary">
              <Link href="/equipe/usuarios/novo">
                <UserPlus /> Novo usuário
              </Link>
            </Button>
          ) : null
        }
      />
      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar por nome, e-mail ou cargo" />
          <SelectFilter
            param="status"
            label="Status"
            options={Object.entries(USER_STATUS).map(([value, { label }]) => ({ value, label }))}
          />
          <SelectFilter param="funcao" label="Função" allLabel="Todas" options={roles.map((role) => ({ value: role.id, label: role.name }))} />
        </ListToolbar>
        {items.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title={filtered ? "Nenhum usuário encontrado" : "Nenhum usuário cadastrado"}
            description={filtered ? "Ajuste a busca ou os filtros." : undefined}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Colaborador</TH>
                <TH className="hidden md:table-cell">Funções</TH>
                <TH className="hidden lg:table-cell">Departamento</TH>
                <TH>Status</TH>
                {canManage ? <TH className="hidden sm:table-cell">Último acesso</TH> : null}
              </tr>
            </THead>
            <TBody>
              {items.map((user) => (
                <TR key={user.id}>
                  <TD>
                    <Link href={`/equipe/usuarios/${user.id}`} className="flex items-center gap-2.5 hover:underline">
                      <Avatar name={user.name} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{user.name}</span>
                        <span className="block truncate text-xs text-ink-3">{user.email}</span>
                      </span>
                    </Link>
                  </TD>
                  <TD className="hidden md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {user.roles.map(({ role }) => (
                        <Badge key={role.id} tone={role.key === "superadmin" ? "gold" : "neutral"}>
                          {role.name}
                        </Badge>
                      ))}
                    </div>
                  </TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{user.department?.name ?? "—"}</TD>
                  <TD>
                    <Badge tone={USER_STATUS[user.status].tone} dot>
                      {USER_STATUS[user.status].label}
                    </Badge>
                  </TD>
                  {canManage ? (
                    <TD className="hidden text-ink-2 sm:table-cell">
                      {user.lastLoginAt ? formatRelative(user.lastLoginAt) : "Nunca acessou"}
                    </TD>
                  ) : null}
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination path="/equipe/usuarios" params={params} page={filters.page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
