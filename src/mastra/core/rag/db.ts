import { Pool } from 'pg';

// Use DATABASE_URL from env
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function createDocsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS uploaded_docs (
      doc_id UUID PRIMARY KEY,
      original_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      category TEXT,
      type TEXT,
      title TEXT,
      uploaded_at TIMESTAMPTZ DEFAULT NOW(),
      size BIGINT
    );
  `);
}

export async function insertDocMetadata({ docId, originalName, filePath, category, type, title, size }: {
  docId: string;
  originalName: string;
  filePath: string;
  category?: string;
  type?: string;
  title?: string;
  size?: number;
}) {
  await pool.query(
    `INSERT INTO uploaded_docs (doc_id, original_name, file_path, category, type, title, size)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (doc_id) DO NOTHING`,
    [docId, originalName, filePath, category, type, title, size]
  );
}

export async function getAllDocs() {
  const { rows } = await pool.query('SELECT * FROM uploaded_docs ORDER BY uploaded_at DESC');
  return rows;
}

export async function getDocById(docId: string) {
  const { rows } = await pool.query('SELECT * FROM uploaded_docs WHERE doc_id = $1', [docId]);
  return rows[0];
}

export async function deleteDocById(docId: string) {
  await pool.query('DELETE FROM uploaded_docs WHERE doc_id = $1', [docId]);
}

export async function updateDocMetadata(docId: string, { category, type, title }: { category?: string; type?: string; title?: string }) {
  await pool.query(
    `UPDATE uploaded_docs SET category = COALESCE($2, category), type = COALESCE($3, type), title = COALESCE($4, title) WHERE doc_id = $1`,
    [docId, category, type, title]
  );
}

export async function searchDocs(q: string) {
  const { rows } = await pool.query(
    `SELECT * FROM uploaded_docs WHERE 
      LOWER(original_name) LIKE $1 OR 
      LOWER(category) LIKE $1 OR 
      LOWER(type) LIKE $1 OR 
      LOWER(title) LIKE $1
     ORDER BY uploaded_at DESC`,
    [`%${q.toLowerCase()}%`]
  );
  return rows;
}

export default pool;
