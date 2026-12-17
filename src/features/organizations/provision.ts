import "server-only";
import type { DbClient } from "@/core/database/client";
import { DEFAULT_PIPELINE, LEAD_SOURCES, SEGMENTS } from "../../../prisma/seed/reference-data";

/**
 * Cria (se faltarem) os cadastros básicos do CRM de uma empresa: origens, segmentos
 * e o funil padrão. Idempotente — usado pelo seed e no cadastro de empresa cliente.
 */
export async function provisionOrganizationDefaults(client: DbClient, organizationId: string): Promise<void> {
  for (const [position, name] of LEAD_SOURCES.entries()) {
    await client.leadSource.upsert({
      where: { organizationId_name: { organizationId, name } },
      create: { organizationId, name, position },
      update: {},
    });
  }
  for (const [position, name] of SEGMENTS.entries()) {
    await client.segment.upsert({
      where: { organizationId_name: { organizationId, name } },
      create: { organizationId, name, position },
      update: {},
    });
  }

  const existing = await client.pipeline.findFirst({ where: { organizationId, name: DEFAULT_PIPELINE.name } });
  if (existing) return;
  const hasDefault = (await client.pipeline.count({ where: { organizationId, isDefault: true } })) > 0;
  const pipeline = await client.pipeline.create({
    data: {
      organizationId,
      name: DEFAULT_PIPELINE.name,
      description: DEFAULT_PIPELINE.description,
      isDefault: !hasDefault,
    },
    select: { id: true },
  });
  await client.pipelineStage.createMany({
    data: DEFAULT_PIPELINE.stages.map((stage, position) => ({
      organizationId,
      pipelineId: pipeline.id,
      name: stage.name,
      kind: stage.kind,
      probability: stage.probability,
      color: stage.color,
      position,
    })),
  });
}
