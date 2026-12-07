import type { TApiResponse } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';
import { UnauthorizedUserError } from '@/modules/auth/auth.errors.js';
import type { Request } from 'express';
import {
  actionItemParamsSchema,
  emailIdParamsSchema,
  updateActionItemStatusBodySchema,
  updateSuggestedReplyBodySchema,
} from './triage.schema.js';
import type { TriageService } from './triage.service.js';

export class TriageController {
  constructor(private triageService: TriageService) {
    this.bindMethods();
  }

  private bindMethods() {
    this.updateActionItemStatus = this.updateActionItemStatus.bind(this);
    this.updateSuggestedReply = this.updateSuggestedReply.bind(this);
  }

  async updateActionItemStatus(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { emailId, actionItemId } = actionItemParamsSchema.parse(req.params);
    const { status } = updateActionItemStatusBodySchema.parse(req.body);

    const actionItem = await this.triageService.updateActionItemStatus(
      emailId,
      req.user._id.toString(),
      actionItemId,
      status,
    );

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Action item status updated successfully',
      data: actionItem,
    };
  }

  async updateSuggestedReply(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { emailId } = emailIdParamsSchema.parse(req.params);
    const { suggestedReply } = updateSuggestedReplyBodySchema.parse(req.body);

    const updatedReply = await this.triageService.updateSuggestedReply(
      emailId,
      req.user._id.toString(),
      suggestedReply,
    );

    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Suggested reply updated successfully',
      data: { suggestedReply: updatedReply },
    };
  }
}
