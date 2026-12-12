import type { TApiResponse } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';
import { UnauthorizedUserError } from '@/modules/auth/auth.errors.js';
import type { FollowUpRepository } from '@/modules/agents/follow-ups/follow-up.repository.js';
import type { Request } from 'express';
import { EmailNotFoundError } from './email.errors.js';
import {
  emailIdParamsSchema,
  emailListQuerySchema,
  emailReviewedBodySchema,
  emailThreadIdParamsSchema,
} from './email.schema.js';
import type { EmailService } from './email.service.js';

export class EmailController {
  constructor(
    private emailService: EmailService,
    private followUps: FollowUpRepository,
  ) {
    this.bindMethods();
  }

  private bindMethods() {
    this.getInbox = this.getInbox.bind(this);
    this.getById = this.getById.bind(this);
    this.getThreadById = this.getThreadById.bind(this);
    this.updateReviewedStatus = this.updateReviewedStatus.bind(this);
  }

  async getInbox(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { page, limit, priority, category, reviewed } = emailListQuerySchema.parse(req.query);

    const result = await this.emailService.getInbox(req.user._id.toString(), page, limit, {
      ...(priority !== undefined && { priority }),
      ...(category !== undefined && { category }),
      ...(reviewed !== undefined && { reviewed }),
    });

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Inbox retrieved successfully',
      data: result,
    };
  }

  async getById(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { emailId } = emailIdParamsSchema.parse(req.params);

    const email = await this.emailService.getDetailsByIdAndUserId(emailId, req.user._id.toString());

    if (!email) throw EmailNotFoundError();

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Email retrieved successfully',
      data: email,
    };
  }

  async getThreadById(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { threadId } = emailThreadIdParamsSchema.parse(req.params);
    const userId = req.user._id.toString();

    const emails = await this.emailService.getThreadDetailsByIdAndUserId(threadId, userId);
    const firstEmail = emails[0];
    if (!firstEmail) throw EmailNotFoundError();

    const followUp = await this.followUps.find({
      userId: firstEmail.userId,
      connectedAccountId: firstEmail.connectedAccountId,
      threadId,
    });

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Email thread retrieved successfully',
      data: {
        threadId,
        messages: emails,
        followUp: followUp && {
          description: followUp.description,
          commitment: followUp.commitment,
          completion: followUp.completion,
          remarks: followUp.remarks ?? null,
        },
      },
    };
  }

  async updateReviewedStatus(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { emailId } = emailIdParamsSchema.parse(req.params);

    const { reviewed } = emailReviewedBodySchema.parse(req.body);

    const email = await this.emailService.updateReviewedStatus(
      emailId,
      req.user._id.toString(),
      reviewed,
    );

    if (!email) throw EmailNotFoundError();

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: `Email marked as ${reviewed ? 'reviewed' : 'unreviewed'}`,
      data: email,
    };
  }
}
