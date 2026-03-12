import { ApiProperty } from '@nestjs/swagger';

export class TestWebPushDto {
  @ApiProperty({
    type: 'object',
    properties: {
      endpoint: {
        type: 'string',
        example: 'https://fcm.googleapis.com/fcm/send/...',
      },
      keys: {
        type: 'object',
        properties: {
          p256dh: { type: 'string', example: '...' },
          auth: { type: 'string', example: '...' },
        },
        required: ['p256dh', 'auth'],
        additionalProperties: false,
      },
      vapidPublicKey: { type: 'string', example: '...' },
      vapidPrivateKey: { type: 'string', example: '...' },
    },
    required: ['endpoint', 'keys'],
    additionalProperties: false,
  })
  subscription: any;

  @ApiProperty({ type: 'object', additionalProperties: false })
  notification?: any;
}
