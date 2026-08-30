import 'dotenv/config';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { memberships, orgs, users } from '../src/features/auth/schema';
import type { Role } from '../src/features/auth/roles';
import { parseRuleFile } from '../src/features/determination/rule-file';
import { computeRulesetVersion, ruleIdsOf } from '../src/features/determination/ruleset';
import { rules as rulesTable, rulesets } from '../src/features/determination/schema';
import type { Rule } from '../src/features/determination/engine';

/**
 * Reference data loader.
 *
 * Phase 2 seeds tenancy only: the Clymaco org, one demo client org, and the
 * memberships for whichever addresses the operator names in the environment.
 * Rules, questionnaires and material taxonomies are loaded here from phase 4
 * onward, and every one of them comes from a file in seed/, never from code.
 *
 * Safe to run repeatedly.
 */

const CLYMACO_ORG_ID = 'org-clymaco';
const DEMO_ORG_ID = 'org-demo-client';

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set, see .env.example');

  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql);

  try {
    await db
      .insert(orgs)
      .values([
        {
          id: CLYMACO_ORG_ID,
          name: 'Clymaco',
          type: 'clymaco',
          legalName: 'Clymaco Sustainability Services LLP',
          country: 'IN',
        },
        {
          id: DEMO_ORG_ID,
          name: 'Demo Exports',
          type: 'client',
          legalName: 'Demo Exports Private Limited',
          country: 'IN',
        },
      ])
      .onConflictDoNothing();

    const seeded: Array<{ email: string; orgId: string; role: Role }> = [];

    const adminEmail = process.env.SEED_PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
    if (adminEmail) {
      seeded.push({ email: adminEmail, orgId: CLYMACO_ORG_ID, role: 'PLATFORM_ADMIN' });
    }

    const clientEmail = process.env.SEED_CLIENT_ADMIN_EMAIL?.trim().toLowerCase();
    if (clientEmail) {
      seeded.push({ email: clientEmail, orgId: DEMO_ORG_ID, role: 'CLIENT_ADMIN' });
    }

    for (const entry of seeded) {
      const inserted = await db
        .insert(users)
        .values({ email: entry.email })
        .onConflictDoNothing()
        .returning({ id: users.id });

      const userId =
        inserted[0]?.id ??
        (await db.select({ id: users.id }).from(users).where(eq(users.email, entry.email)))[0]?.id;

      if (!userId) throw new Error(`could not resolve seeded user ${entry.email}`);

      await db
        .insert(memberships)
        .values({ userId, orgId: entry.orgId, role: entry.role })
        .onConflictDoNothing();

      console.log(`seeded ${entry.role} ${entry.email} in ${entry.orgId}`);
    }

    if (seeded.length === 0) {
      console.log(
        'no SEED_PLATFORM_ADMIN_EMAIL or SEED_CLIENT_ADMIN_EMAIL set, orgs seeded without members',
      );
    }

    await seedRules(db);

    console.log('seed complete');
  } finally {
    await sql.end();
  }
}

/**
 * Loads the rule pack.
 *
 * Every rule is validated before anything is written, and a single bad rule
 * fails the whole run. A partially loaded pack is worse than no pack: it would
 * produce determinations that look complete and are not.
 *
 * Files whose name starts with an underscore are skipped. That is how the
 * format example ships without pretending to be law.
 */
async function seedRules(db: ReturnType<typeof drizzle>) {
  const dir = new URL('./rules/', import.meta.url).pathname;
  const files = readdirSync(dir)
    .filter((name) => name.endsWith('.json') && !name.startsWith('_'))
    .sort();

  if (files.length === 0) {
    console.log('');
    console.log('no rule files in seed/rules. The determination engine has nothing to apply,');
    console.log('so every obligation will come out as verdict D with an open item saying the');
    console.log('rule pack does not cover it. See seed/rules/README.md to author the pack.');
    console.log('');
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const loaded: Rule[] = [];

  for (const file of files) {
    const parsed: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const fromFile = parseRuleFile(parsed, { today });
    console.log(`${file}: ${fromFile.length} rules`);
    loaded.push(...fromFile);
  }

  const ids = new Set<string>();
  for (const rule of loaded) {
    if (ids.has(rule.id)) throw new Error(`rule ${rule.id} appears in more than one file`);
    ids.add(rule.id);
  }

  await db
    .insert(rulesTable)
    .values(
      loaded.map((rule) => ({
        id: rule.id,
        key: rule.key,
        version: rule.version,
        marketCode: rule.marketCode,
        streamCode: rule.streamCode,
        ruleType: rule.ruleType,
        logic: rule.logic,
        effect: rule.effect,
        legalRef: rule.legalRef,
        sourceUrl: rule.sourceUrl,
        verifiedOn: rule.verifiedOn,
        effectiveFrom: rule.effectiveFrom,
        effectiveTo: rule.effectiveTo,
        confidence: rule.confidence,
      })),
    )
    .onConflictDoNothing();

  const version = computeRulesetVersion(loaded);
  await db
    .insert(rulesets)
    .values({ version, ruleIds: ruleIdsOf(loaded), note: `seeded from ${files.length} files` })
    .onConflictDoNothing();

  console.log(`ruleset ${version} published with ${loaded.length} rules`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
