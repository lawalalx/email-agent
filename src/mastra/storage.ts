import "dotenv/config";

import { PostgresStore } from '@mastra/pg';


let pgStoreInstance: PostgresStore | undefined;

function getPgStore(): PostgresStore {
  if (!pgStoreInstance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not defined in environment variables');
    }
    pgStoreInstance = new PostgresStore({
      id: process.env.PG_STORE_NAME!,
      connectionString,
    });
  }
  return pgStoreInstance;
}

export const storage = getPgStore();
