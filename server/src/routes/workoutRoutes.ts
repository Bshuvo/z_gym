import { Router } from 'express';
import * as workouts from '../controllers/workoutController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import {
  createPlanSchema,
  exerciseIdParamSchema,
  exerciseSchema,
  listPlansQuerySchema,
  progressSchema,
  updateExerciseSchema,
  updatePlanSchema,
} from '../validators/workout.validators';

const router = Router();
const planUsers = authorize('ADMIN', 'TRAINER', 'MEMBER'); // services check ownership
const planEditors = authorize('ADMIN', 'TRAINER');

router.get('/', planUsers, validate({ query: listPlansQuerySchema }), workouts.list);
router.post('/', planEditors, validate({ body: createPlanSchema }), workouts.create);

router.patch('/exercises/:exerciseId', planEditors, validate({ params: exerciseIdParamSchema, body: updateExerciseSchema }), workouts.updateExercise);
router.delete('/exercises/:exerciseId', planEditors, validate({ params: exerciseIdParamSchema }), workouts.deleteExercise);

router.get('/:id', planUsers, validate({ params: idParamSchema }), workouts.getOne);
router.patch('/:id', planEditors, validate({ params: idParamSchema, body: updatePlanSchema }), workouts.update);
router.post('/:id/exercises', planEditors, validate({ params: idParamSchema, body: exerciseSchema }), workouts.addExercise);
router.get('/:id/progress', planUsers, validate({ params: idParamSchema }), workouts.listProgress);
router.post('/:id/progress', authorize('MEMBER'), validate({ params: idParamSchema, body: progressSchema }), workouts.recordProgress);

export default router;
