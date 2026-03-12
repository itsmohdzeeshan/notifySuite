import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Mixpanel from 'mixpanel';
import { TRACKING_EVENTS, BaseTrackingProperties } from './tracking.constants';

type EventName =
  (typeof TRACKING_EVENTS.TENANT)[keyof typeof TRACKING_EVENTS.TENANT];

export interface TrackEventOptions extends BaseTrackingProperties {
  eventName: EventName;
  properties?: Record<string, any>;
}

@Injectable()
export class TrackingService {
  private mixpanel: Mixpanel.Mixpanel;

  constructor(private configService: ConfigService) {
    const mixpanelToken = this.configService.get<string>('MIXPANEL_TOKEN');
    if (!mixpanelToken) {
      throw new Error('MIXPANEL_TOKEN is required');
    }
    this.mixpanel = Mixpanel.init(mixpanelToken);
  }

  async trackEvent(options: TrackEventOptions): Promise<void> {
    const {
      eventName,
      properties = {},
      userId,
      tenantId,
      projectId,
      ...rest
    } = options;

    // Prepare properties for Mixpanel
    const mixpanelProperties = {
      ...properties,
      tenantId,
      projectId,
      ...rest,
      distinct_id: userId || tenantId, // Use userId if available, otherwise use tenantId
    };

    // Track the event in Mixpanel
    this.mixpanel.track(eventName, mixpanelProperties);

    // If we have a userId, also identify the user
    if (userId) {
      this.mixpanel.people.set(userId, {
        $name: properties.name || userId,
        $email: properties.email,
        tenantId,
        lastSeen: new Date().toISOString(),
        ...properties,
      });
    }
  }

  async identifyUser(
    userId: string,
    properties: Record<string, any>,
  ): Promise<void> {
    this.mixpanel.people.set(userId, {
      $name: properties.name || userId,
      $email: properties.email,
      lastSeen: new Date().toISOString(),
      ...properties,
    });
  }

  async setUserProperties(
    userId: string,
    properties: Record<string, any>,
  ): Promise<void> {
    this.mixpanel.people.set(userId, properties);
  }

  async incrementUserProperty(
    userId: string,
    property: string,
    value: number = 1,
  ): Promise<void> {
    this.mixpanel.people.increment(userId, property, value);
  }
}
