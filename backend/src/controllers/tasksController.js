import pool from '../config/database.js';
import { suggestQuadrant } from '../services/aiService.js';

export const getTasks = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM tasks WHERE user_id = $1 ORDER BY priority ASC, created_at DESC',
      [req.userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const createTask = async (req, res) => {
  try {
    const { title, description, priority, time, notify_before, is_urgent, is_important } = req.body;
    const result = await pool.query(
      'INSERT INTO tasks (user_id, title, description, priority, time, notify_before, is_urgent, is_important) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [req.userId, title, description || null, priority || 2, time || null, notify_before || 0, is_urgent || false, is_important || false]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, completed, priority, time, notify_before, is_urgent, is_important } = req.body;
    const result = await pool.query(
      'UPDATE tasks SET title = $1, description = $2, completed = $3, priority = $4, time = $5, notify_before = $6, is_urgent = $7, is_important = $8 WHERE id = $9 AND user_id = $10 RETURNING *',
      [title, description || null, completed, priority || 2, time || null, notify_before || 0, is_urgent || false, is_important || false, id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Tarefa não encontrada' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Tarefa não encontrada' });
    }
    res.json({ message: 'Tarefa deletada com sucesso' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const getSuggestion = async (req, res) => {
  try {
    const { title, description } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Título é obrigatório para gerar sugestão' });
    }
    const suggestion = await suggestQuadrant(title, description);
    res.json(suggestion);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao gerar sugestão da IA' });
  }
};