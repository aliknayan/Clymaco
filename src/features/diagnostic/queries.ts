/**
 * @cross-org Diagnostic responses exist before any org does, and the public
 * result page reads one by its unguessable id.
 */
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { diagnosticResponses, type DiagnosticResponse } from './schema';

export async function findDiagnosticResponse(id: string): Promise<DiagnosticResponse | null> {
  const rows = await db
    .select()
    .from(diagnosticResponses)
    .where(eq(diagnosticResponses.id, id))
    .limit(1);
  return rows[0] ?? null;
}
