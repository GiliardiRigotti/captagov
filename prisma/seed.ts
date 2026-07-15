import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { DEFAULT_CONNECTORS } from "../src/services/organizations/default-connectors";
import { DEFAULT_SECRETARIATS } from "../src/services/organizations/default-secretariats";

const DEV_EMAIL = "dev@captagov.local";
const DEV_PASSWORD = "captagov123";
const SUPER_EMAIL = "super@captagov.local";
const SUPER_PASSWORD = "superadmin123";

const THEMATIC_AREAS = ["gestão pública", "modernização administrativa", "governo digital", "transformação digital", "inovação pública", "cidades inteligentes", "participação social", "transparência", "integração de dados", "atendimento ao cidadão", "infraestrutura institucional", "capacitação de servidores", "defesa civil", "articulação governamental", "desenvolvimento regional"];
const NEEDS = ["desenvolvimento e modernização de sistemas", "integração de bases", "digitalização de serviços", "aquisição de equipamentos", "capacitação", "implantação de laboratório de inovação", "melhoria de atendimento", "monitoramento climático", "governança de dados", "melhoria de processos"];

const slugify = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");

async function main() {
  // Super admin de desenvolvimento — administra a plataforma, sem membership.
  const superPasswordHash = await bcrypt.hash(SUPER_PASSWORD, 12);
  await prisma.user.upsert({
    where: { email: SUPER_EMAIL },
    create: { email: SUPER_EMAIL, passwordHash: superPasswordHash, fullName: "Super Admin (dev)", isSuperAdmin: true },
    update: { passwordHash: superPasswordHash, isSuperAdmin: true, active: true },
  });

  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 12);
  const user = await prisma.user.upsert({
    where: { email: DEV_EMAIL },
    create: { email: DEV_EMAIL, passwordHash, fullName: "Usuário de desenvolvimento" },
    update: { passwordHash },
  });

  let membership = await prisma.membership.findFirst({ where: { userId: user.id } });
  const tenant = membership
    ? await prisma.tenant.findUniqueOrThrow({ where: { id: membership.tenantId } })
    : await prisma.tenant.create({ data: { name: "CaptaGov Dev", organizationType: "CITY_HALL" } });

  if (!membership) {
    membership = await prisma.membership.create({ data: { tenantId: tenant.id, userId: user.id, role: "ORGANIZATION_ADMIN" } });
  }

  const municipality = await prisma.municipality.upsert({
    where: { tenantId_ibgeCode: { tenantId: tenant.id, ibgeCode: "4202008" } },
    create: { tenantId: tenant.id, name: "Balneário Camboriú", state: "SC", ibgeCode: "4202008" },
    update: {},
  });

  const secretariat = await prisma.secretariat.upsert({
    where: { municipalityId_name: { municipalityId: municipality.id, name: "Secretaria de Governo Municipal" } },
    create: { tenantId: tenant.id, municipalityId: municipality.id, name: "Secretaria de Governo Municipal", isSuggested: true },
    update: { isSuggested: true },
  });

  for (const defaultSecretariat of DEFAULT_SECRETARIATS) {
    await prisma.secretariat.upsert({
      where: { municipalityId_name: { municipalityId: municipality.id, name: defaultSecretariat.name } },
      create: {
        tenantId: tenant.id,
        municipalityId: municipality.id,
        name: defaultSecretariat.name,
        acronym: defaultSecretariat.acronym,
        keywords: defaultSecretariat.keywords,
        isSuggested: true,
      },
      update: {},
    });
  }

  for (const areaName of THEMATIC_AREAS) {
    await prisma.thematicArea.upsert({
      where: { tenantId_slug: { tenantId: tenant.id, slug: slugify(areaName) } },
      create: { tenantId: tenant.id, name: areaName, slug: slugify(areaName) },
      update: {},
    });
  }

  const existingNeeds = await prisma.need.findMany({ where: { tenantId: tenant.id, secretariatId: secretariat.id }, select: { title: true } });
  const existingNeedTitles = new Set(existingNeeds.map((n) => n.title));
  const newNeeds = NEEDS.filter((title) => !existingNeedTitles.has(title));
  if (newNeeds.length) {
    await prisma.need.createMany({ data: newNeeds.map((title) => ({ tenantId: tenant.id, secretariatId: secretariat.id, title, isSuggested: true })) });
  }

  await prisma.connector.createMany({
    data: DEFAULT_CONNECTORS.map((connector) => ({ ...connector, tenantId: tenant.id, configuration: connector.configuration as Prisma.InputJsonValue })),
    skipDuplicates: true,
  });

  console.log("\nSeed concluído.");
  console.log(`  Admin municipal — E-mail: ${DEV_EMAIL} / Senha: ${DEV_PASSWORD}`);
  console.log(`  Super admin     — E-mail: ${SUPER_EMAIL} / Senha: ${SUPER_PASSWORD}`);
  console.log(`  Tenant: ${tenant.name} (${tenant.id})\n`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
