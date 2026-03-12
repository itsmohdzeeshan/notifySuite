import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Subscriber } from './entities/subscriber.entity';
import { SubscriberService } from './subscriber.service';
import { SubscriberController } from './subscriber.controller';
import { TenantModule } from '../tenant/tenant.module';
import { UsageModule } from '../usage/usage.module';
import { EnvironmentMiddleware } from '../../common/middleware/environment.middleware';
import { MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { SubscriberToken } from './entities/subscriber-token.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { WebPushModule } from '../web-push/web-push.module';
import { Project } from '../project/entities/project.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Subscriber, SubscriberToken, Project]),
    TenantModule,
    UsageModule,
    FirebaseModule,
    forwardRef(() => WebPushModule),
  ],
  providers: [SubscriberService],
  controllers: [SubscriberController],
  exports: [SubscriberService],
})
export class SubscriberModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(EnvironmentMiddleware).forRoutes(SubscriberController);
  }
}
