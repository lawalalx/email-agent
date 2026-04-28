import "dotenv/config";

import { Pool } from 'pg';

// Use DATABASE_URL from env
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});


export default pool;
