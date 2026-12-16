import {
  emailController,
  emailReplyController,
  triageController,
} from '@/dependencies/controllers.js';
import { authMiddleware } from '@/dependencies/middlewares.js';
import { routeWrapper } from '@/lib/api.lib.js';
import { Router } from 'express';

const emailRouter: Router = Router();

emailRouter.get('/', authMiddleware.authenticate, routeWrapper(emailController.getInbox));

emailRouter.get(
  '/threads/:threadId',
  authMiddleware.authenticate,
  routeWrapper(emailController.getThreadById),
);

emailRouter.patch(
  '/:emailId/review',
  authMiddleware.authenticate,
  routeWrapper(emailController.updateReviewedStatus),
);

emailRouter.patch(
  '/:emailId/action-items/:actionItemId',
  authMiddleware.authenticate,
  routeWrapper(triageController.updateActionItemStatus),
);

emailRouter.patch(
  '/:emailId/suggested-reply',
  authMiddleware.authenticate,
  routeWrapper(triageController.updateSuggestedReply),
);

emailRouter.get(
  '/:emailId/reply',
  authMiddleware.authenticate,
  routeWrapper(emailReplyController.preview),
);

emailRouter.post(
  '/:emailId/reply',
  authMiddleware.authenticate,
  routeWrapper(emailReplyController.send),
);

emailRouter.get('/:emailId', authMiddleware.authenticate, routeWrapper(emailController.getById));

export default emailRouter;
