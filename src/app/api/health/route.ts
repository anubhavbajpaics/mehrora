import { dbMode } from '@/server/db';
import { adminConfigured, usingDefaultPassword } from '@/server/auth';
import { json } from '@/server/guard';

/** Booleans only. Safe to call from anywhere; the admin Setup panel reads it. */
export async function GET() {
  return json({
    database: dbMode(),
    photos: !!process.env.BLOB_READ_WRITE_TOKEN,
    adminPassword: adminConfigured(),
    defaultPassword: usingDefaultPassword(),
    siteUrl: !!process.env.NEXT_PUBLIC_SITE_URL,
    whatsapp: !!process.env.NEXT_PUBLIC_WHATSAPP,
  });
}
