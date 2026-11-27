import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createClient(url: string) {
  return drizzle(neon(url), { schema });
}

export type Database = ReturnType<typeof createClient>;

let cached: Database | null = null;

/** Returns null when DATABASE_URL is absent so local preview stays buildable. */
export function getDb(): Database | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!cached) cached = createClient(url);
  return cached;
}
