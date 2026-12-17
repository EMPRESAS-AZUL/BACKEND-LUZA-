/**
 * Seed da plataforma LuzIA (idempotente: pode ser executado várias vezes).
 *
 * Cria/sincroniza:
 * - Catálogo de permissões e funções padrão (RBAC);
 * - A empresa da plataforma (equipe Azul) e seus cadastros do CRM (origens, segmentos, pipeline);
 * - Departamentos e a regra de cobrança das edições da IA;
 * - Perfil inicial da empresa;
 * - O primeiro superadministrador (a partir de SEED_ADMIN_*).
 *
 * Não cria dados comerciais fictícios.
 * Executado com a condição "react-server" para reutilizar os módulos de servidor da aplicação.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { recordAudit } from "@/core/audit/audit.service";
import { hashPassword } from "@/core/auth/password";
import { passwordSchema } from "@/core/auth/password-policy";
import { getPrismaClient } from "@/core/database/client";
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLES,
  PERMISSIONS,
  SUPERADMIN_ROLE_KEY,
  resolveRolePermissions,
  splitPermissionKey,
  type PermissionKey,
} from "@/core/permissions/catalog";
import { AI_EDIT_POLICY_SETTING_KEY, DEFAULT_AI_EDIT_POLICY } from "@/features/credits/policy";
import { PLATFORM_ORGANIZATION_ID, PLATFORM_ORGANIZATION_SLUG } from "@/features/organizations/constants";
import { provisionOrganizationDefaults } from "@/features/organizations/provision";
import {
  COMPANY_PROFILE_SETTING_KEY,
  DEFAULT_COMPANY_PROFILE,
  DEPARTMENTS,
  RBAC_KNOWN_PERMISSIONS_SETTING_KEY,
} from "./reference-data";

const prisma = getPrismaClient();

async function syncPermissions(): Promise<Map<string, string>> {
  for (const key of ALL_PERMISSION_KEYS) {
    const { module, description } = PERMISSIONS[key];
    const { resource, action } = splitPermissionKey(key);
    await prisma.permission.upsert({
      where: { key },
      create: { key, module, resource, action, description },
      update: { module, resource, action, description },
    });
  }

  const stale = await prisma.permission.findMany({
    where: { key: { notIn: ALL_PERMISSION_KEYS } },
    select: { key: true },
  });
  if (stale.length > 0) {
    await prisma.permission.deleteMany({ where: { key: { in: stale.map((p) => p.key) } } });
    console.info(`  • permissões removidas do catálogo: ${stale.map((p) => p.key).join(", ")}`);
  }

  const all = await prisma.permission.findMany({ select: { id: true, key: true } });
  console.info(`  • ${all.length} permissões sincronizadas`);
  return new Map(all.map((p) => [p.key, p.id]));
}

async function syncRoles(permissionIds: Map<string, string>): Promise<void> {
  const knownSetting = await prisma.systemSetting.findUnique({
    where: { key: RBAC_KNOWN_PERMISSIONS_SETTING_KEY },
  });
  const known = Array.isArray(knownSetting?.value) ? new Set(knownSetting.value as string[]) : null;

  for (const [key, definition] of Object.entries(DEFAULT_ROLES)) {
    const role = await prisma.role.upsert({
      where: { key },
      create: { key, name: definition.name, description: definition.description, isSystem: true },
      update: { isSystem: true },
    });

    // Primeira execução: todas as permissões padrão. Execuções seguintes: apenas permissões
    // novas do catálogo, preservando ajustes feitos pela interface.
    const defaults = resolveRolePermissions(definition);
    const toGrant = known === null ? defaults : defaults.filter((permission) => !known.has(permission));
    if (toGrant.length > 0) {
      await prisma.rolePermission.createMany({
        data: toGrant
          .map((permission) => permissionIds.get(permission))
          .filter((id): id is string => Boolean(id))
          .map((permissionId) => ({ roleId: role.id, permissionId })),
        skipDuplicates: true,
      });
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: RBAC_KNOWN_PERMISSIONS_SETTING_KEY },
    create: { key: RBAC_KNOWN_PERMISSIONS_SETTING_KEY, value: ALL_PERMISSION_KEYS as PermissionKey[] },
    update: { value: ALL_PERMISSION_KEYS as PermissionKey[] },
  });
  console.info(`  • ${Object.keys(DEFAULT_ROLES).length} funções padrão sincronizadas`);
}

async function seedReferenceData(): Promise<void> {
  for (const department of DEPARTMENTS) {
    await prisma.department.upsert({
      where: { name: department.name },
      create: { name: department.name, description: department.description },
      update: {},
    });
  }

  await prisma.organization.upsert({
    where: { id: PLATFORM_ORGANIZATION_ID },
    create: {
      id: PLATFORM_ORGANIZATION_ID,
      slug: PLATFORM_ORGANIZATION_SLUG,
      kind: "PLATFORM",
      name: "Azul Soluções Empresariais",
      onboardingCompletedAt: new Date(),
    },
    update: {},
  });
  // Cada empresa tem os próprios cadastros do CRM; aqui, os da empresa da plataforma.
  await provisionOrganizationDefaults(prisma, PLATFORM_ORGANIZATION_ID);

  await prisma.systemSetting.upsert({
    where: { key: AI_EDIT_POLICY_SETTING_KEY },
    create: { key: AI_EDIT_POLICY_SETTING_KEY, value: DEFAULT_AI_EDIT_POLICY },
    update: {},
  });

  await prisma.systemSetting.upsert({
    where: { key: COMPANY_PROFILE_SETTING_KEY },
    create: { key: COMPANY_PROFILE_SETTING_KEY, value: DEFAULT_COMPANY_PROFILE },
    update: {},
  });

  console.info("  • dados de referência (departamentos, origens, segmentos, pipeline) verificados");
}

async function seedSuperAdmin(): Promise<void> {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.SEED_ADMIN_NAME ?? "").trim() || "Administrador LuzIA";
  if (!email) {
    throw new Error("Defina SEED_ADMIN_EMAIL no arquivo .env para criar o primeiro superadministrador.");
  }

  const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { key: SUPERADMIN_ROLE_KEY } });
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: existing.id, roleId: superAdminRole.id } },
      create: { userId: existing.id, roleId: superAdminRole.id },
      update: {},
    });
    console.info(`  • superadministrador ${email} já existe (senha não alterada)`);
    return;
  }

  const providedPassword = process.env.SEED_ADMIN_PASSWORD ?? "";
  const generated = providedPassword.length === 0;
  const password = generated ? `${randomBytes(12).toString("base64url")}9a` : providedPassword;

  const validation = passwordSchema.safeParse(password);
  if (!validation.success) {
    throw new Error(
      `SEED_ADMIN_PASSWORD não atende à política de senha: ${validation.error.issues.map((i) => i.message).join(" ")}`,
    );
  }

  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name,
        email,
        passwordHash,
        jobTitle: "Superadministrador",
        organizationId: PLATFORM_ORGANIZATION_ID,
        passwordChangedAt: new Date(),
        roles: { create: { roleId: superAdminRole.id } },
        preference: { create: {} },
      },
    });
    await recordAudit(tx, null, {
      action: "user.created",
      entityType: "user",
      entityId: user.id,
      summary: "Superadministrador inicial criado pelo seed",
    });
  });

  console.info(`  • superadministrador criado: ${email}`);
  if (generated) {
    console.info("");
    console.info("  ┌──────────────────────────────────────────────────────────────┐");
    console.info("  │ Senha gerada (exibida apenas agora — guarde-a com segurança): │");
    console.info(`  │   ${password.padEnd(59)}│`);
    console.info("  └──────────────────────────────────────────────────────────────┘");
  }
}

async function main(): Promise<void> {
  console.info("LuzIA — seed iniciado");
  const permissionIds = await syncPermissions();
  await syncRoles(permissionIds);
  await seedReferenceData();
  await seedSuperAdmin();
  console.info("LuzIA — seed concluído");
}

main()
  .catch((error: unknown) => {
    console.error("Falha no seed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
