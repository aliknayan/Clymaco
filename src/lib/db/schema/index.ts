/**
 * Schema barrel. Every table in the application is re-exported here, and this
 * file is what drizzle-kit reads to generate migrations.
 */
export * from '@/features/auth/schema';
export * from '@/features/diagnostic/schema';
export * from '@/features/determination/schema';
