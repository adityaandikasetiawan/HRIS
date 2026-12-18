import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  private buildPayload() {
    return {
      success: true,
      data: {
        status: 'ok',
        service: 'hris-backend-nestjs',
        timestamp: new Date().toISOString(),
      },
    };
  }

  @Get('health')
  getRootHealth() {
    return this.buildPayload();
  }

  @Get('api/v1/health')
  getApiHealth() {
    return this.buildPayload();
  }
}
