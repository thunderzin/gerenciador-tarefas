import { Router } from 'express';
import { body } from 'express-validator';
import { getTasks, createTask, updateTask, deleteTask, getSuggestion } from '../controllers/tasksController.js';
import authMiddleware from '../middleware/auth.js';
import validate from '../middleware/validate.js';

const router = Router();

router.use(authMiddleware);

router.get('/', getTasks);

router.post('/suggest', getSuggestion);

router.post('/',
  [body('title').trim().notEmpty().withMessage('Título é obrigatório')],
  validate,
  createTask
);

router.put('/:id',
  [
    body('title').trim().notEmpty().withMessage('Título é obrigatório'),
    body('completed').isBoolean().withMessage('Completed deve ser verdadeiro ou falso'),
  ],
  validate,
  updateTask
);

router.delete('/:id', deleteTask);

export default router;