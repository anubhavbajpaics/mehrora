import { dbMode } from '@/server/db';
import { adminConfigured, isAdminRequest, usingDefaultPassword } from '@/server/auth';
import { json } from '@/server/guard';

export async function GET(req: Request) {
  return json({ authed: isAdminRequest(req), configured: adminConfigured(), defaultPassword: usingDefaultPassword(), database: dbMode(), photos: !!process.env.BLOB_READ_WRITE_TOKEN });
}
