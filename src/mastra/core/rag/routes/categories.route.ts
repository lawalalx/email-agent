import express from "express";
const router = express.Router();
import { getCategoriesAndTypes } from "../db/categoryQueries";
import  pool  from "../db/pool";



/**
 * @swagger
 * tags:
 *   - name: Categories
 *     description: Category and type management endpoints
 * /api/categories:
 *   post:
 *     summary: Add a new category
 *     tags: [Categories]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               types:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Success
 * /api/categories/{category}/types:
 *   post:
 *     summary: Add a new type to a category
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: category
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 * /api/categories/{category}:
 *   delete:
 *     summary: Delete a category (and all types)
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: category
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success
 */
// Add a new category (with optional types)
router.post("/", async (req, res) => {
  try {
    const { name, types } = req.body;
    if (!name) return res.status(400).json({ success: false, error: "Name required" });
    // Check if category exists
    const catRes = await pool.query('SELECT id FROM categories WHERE name = $1', [name]);
    if (catRes.rows.length > 0) {
      return res.status(400).json({ success: false, error: "Category exists" });
    }
    // Insert category
    const insertCat = await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', [name]);
    const categoryId = insertCat.rows[0].id;
    // Insert types if provided
    if (Array.isArray(types)) {
      for (const type of types) {
        await pool.query('INSERT INTO category_types (category_id, type_name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [categoryId, type]);
      }
    }
    const categories = await getCategoriesAndTypes();
    res.json({ success: true, categories });
  } catch (err) {
    const error = err as Error;
    res.status(500).json({ success: false, error: error.message });
  }
});

// Add a new type to a category
router.post("/:category/types", async (req, res) => {
  try {
    const { type } = req.body;
    if (!type) return res.status(400).json({ success: false, error: "Type required" });
    // Find category
    const catRes = await pool.query('SELECT id FROM categories WHERE name = $1', [req.params.category]);
    if (catRes.rows.length === 0) return res.status(404).json({ success: false, error: "Category not found" });
    const categoryId = catRes.rows[0].id;
    // Check if type exists
    const typeRes = await pool.query('SELECT 1 FROM category_types WHERE category_id = $1 AND type_name = $2', [categoryId, type]);
    if (typeRes.rows.length > 0) return res.status(400).json({ success: false, error: "Type exists" });
    // Insert type
    await pool.query('INSERT INTO category_types (category_id, type_name) VALUES ($1, $2)', [categoryId, type]);
    const categories = await getCategoriesAndTypes();
    res.json({ success: true, categories });
  } catch (err) {
    const error = err as Error;
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete a category (and all types)
router.delete("/:category", async (req, res) => {
  try {
    // Find category
    const catRes = await pool.query('SELECT id FROM categories WHERE name = $1', [req.params.category]);
    if (catRes.rows.length === 0) return res.status(404).json({ success: false, error: "Category not found" });
    const categoryId = catRes.rows[0].id;
    // Delete types
    await pool.query('DELETE FROM category_types WHERE category_id = $1', [categoryId]);
    // Delete category
    await pool.query('DELETE FROM categories WHERE id = $1', [categoryId]);
    const categories = await getCategoriesAndTypes();
    res.json({ success: true, categories });
  } catch (err) {
    const error = err as Error;
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
