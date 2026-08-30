import { NextResponse } from 'next/server';
import { runHealthCheck } from '@/lib/health/check';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await runHealthCheck();
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
