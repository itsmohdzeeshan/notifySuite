import { Module, forwardRef } from '@nestjs/common';
import { WebPushService } from './web-push.service';
import { WebPushController } from './web-push.controller';
import { ProjectModule } from '../project/project.module';
import { SubscriberModule } from '../subscriber/subscriber.module';
import { FirebaseModule } from '../firebase/firebase.module';

@Module({
  imports: [
    forwardRef(() => ProjectModule),
    forwardRef(() => SubscriberModule),
    FirebaseModule,
  ],
  providers: [WebPushService],
  controllers: [WebPushController],
  exports: [WebPushService],
})
export class WebPushModule {}
