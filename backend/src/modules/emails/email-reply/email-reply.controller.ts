import type { TApiResponse } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';
import { UnauthorizedUserError } from '@/modules/auth/auth.errors.js';
import type { Request } from 'express';
import { approveEmailReplySchema, emailIdParamsSchema } from '../email.schema.js';
import type { EmailReplyService } from './email-reply.service.js';

export class EmailReplyController {
  constructor(private emailReplyService: EmailReplyService) {
    this.bindMethods();
  }

  private bindMethods() {
    this.preview = this.preview.bind(this);
    this.send = this.send.bind(this);
  }

  async preview(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { emailId } = emailIdParamsSchema.parse(req.params);

    const reply = await this.emailReplyService.preview(req.user._id.toString(), emailId);

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Reply preview retrieved.',
      data: reply,
    };
  }

  async send(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { emailId } = emailIdParamsSchema.parse(req.params);
    const { approval } = approveEmailReplySchema.parse(req.body);

    const result = await this.emailReplyService.send(req.user._id.toString(), emailId, approval);

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Reply status retrieved.',
      data: result,
    };
  }
}
