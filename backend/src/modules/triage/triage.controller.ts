import type { TApiResponse } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';
import type { Request } from 'express';
import { UnauthorizedUserError } from '../auth/auth.errors.js';
import { actionItemParamsSchema, updateActionItemStatusBodySchema } from './triage.schema.js';
import type { TriageService } from './triage.service.js';

export class TriageController {
  constructor(private triageService: TriageService) {}

  async updateActionItemStatus(req: Request): Promise<TApiResponse> {
    if (!req.user?._id) throw UnauthorizedUserError();

    const { actionItemId, emailId } = actionItemParamsSchema.parse(req.params);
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
}
