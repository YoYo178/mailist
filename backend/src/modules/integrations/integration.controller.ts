import type { TApiResponse } from '@/lib/api.lib.js';
import { PROVIDERS } from './gmail/gmail.model.js';
import { HttpStatus } from '@/lib/http.lib.js';

export class IntegrationController {
  constructor() {
    this.bindMethods();
  }

  private bindMethods() {
    this.listIntegrations = this.listIntegrations.bind(this);
  }

  listIntegrations(): TApiResponse {
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Integrations fetched successfully',
      data: {
        supportedIntegrations: PROVIDERS,
      },
    };
  }
}
