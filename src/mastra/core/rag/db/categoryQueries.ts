import "dotenv/config";
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});


export async function getCategoriesAndTypes() {
  const categoriesRes = await pool.query('SELECT id, name FROM categories ORDER BY name');
  const typesRes = await pool.query('SELECT category_id, type_name FROM category_types ORDER BY type_name');

  const categories = categoriesRes.rows.map((cat: { id: number; name: string }) => ({
    name: cat.name,
    types: typesRes.rows.filter((t: { category_id: number }) => t.category_id === cat.id).map((t: { type_name: string }) => t.type_name)
  }));
  return categories;
}
