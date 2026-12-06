import express from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { validateParams, objectIdSchema } from '../middleware/validation';
import * as postController from '../controllers/postController';

const router = express.Router();

const orgIdParams = validateParams(z.object({ orgId: objectIdSchema }));
const postIdParams = validateParams(z.object({ postId: objectIdSchema }));
const postCommentParams = validateParams(
  z.object({ postId: objectIdSchema, commentId: objectIdSchema })
);
const pollIdParams = validateParams(z.object({ pollId: objectIdSchema }));

router.use(authMiddleware);

router.get('/polls/org/:orgId', orgIdParams, postController.getPollsByOrg);
router.post('/polls', postController.createPoll);
router.put('/polls/:pollId', pollIdParams, postController.editPoll);
router.delete('/polls/:pollId', pollIdParams, postController.deletePoll);
router.post('/polls/:pollId/vote', pollIdParams, postController.votePoll);
router.post('/polls/:pollId/stop', pollIdParams, postController.stopPoll);

router.post('/', postController.createPost);
router.get('/stats/:orgId', orgIdParams, postController.getPostStats);
router.get('/org/:orgId', orgIdParams, postController.getPostsByOrg);

router
  .route('/:postId/reactions')
  .all(postIdParams)
  .get(postController.getReactionStatus)
  .post(postController.reactToPost)
  .delete(postController.reactToPost);

router.route('/:postId/comments').all(postIdParams).post(postController.commentOnPost);

router
  .route('/:postId/comments/:commentId')
  .all(postCommentParams)
  .put(postController.editComment)
  .delete(postController.deleteComment);

router
  .route('/:postId/comments/:commentId/reactions')
  .all(postCommentParams)
  .get(postController.getReactionStatus)
  .post(postController.reactToComment)
  .delete(postController.reactToComment);

router.post('/:postId/pin', postIdParams, postController.togglePostPin);
router.post('/:postId/comments/:commentId/pin', postCommentParams, postController.toggleCommentPin);

router
  .route('/:postId')
  .all(postIdParams)
  .put(postController.editPost)
  .delete(postController.deletePost);

export default router;
