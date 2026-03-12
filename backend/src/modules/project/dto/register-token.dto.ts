import { IsString, IsOptional, IsEnum, IsObject } from 'class-validator';
import { SubscriberTokenType } from '../../subscriber/entities/subscriber-token.entity';

export class RegisterTokenDto {
  @IsString()
  host: string;

  @IsString()
  token: string;

  @IsString()
  browserId: string;

  @IsEnum(SubscriberTokenType)
  type: SubscriberTokenType;

  @IsOptional()
  @IsString()
  environment?: 'production' | 'sandbox';

  @IsOptional()
  @IsObject()
  deviceInfo?: any;

  @IsOptional()
  @IsString()
  appVersion?: string;
}
// {
//     host: string;
//     token: string;
//     browserId: string;
//     type: SubscriberType;
//     environment?: 'production' | 'sandbox';
//     deviceInfo?: {
//       browser?: {
//         name: string;
//         version: string;
//         userAgent: string;
//         vendor: string;
//         platform: string;
//       };
//       os?: {
//         name: string;
//         version: string;
//       };
//       deviceType?: {
//         isMobile: boolean;
//         isTablet: boolean;
//         isDesktop: boolean;
//       };
//       screen?: {
//         width: number;
//         height: number;
//         availWidth: number;
//         availHeight: number;
//         colorDepth: number;
//         pixelDepth: number;
//         devicePixelRatio: number;
//       };
//       viewport?: {
//         width: number;
//         height: number;
//         orientation: string;
//       };
//       performance?: {
//         deviceMemory: number;
//         hardwareConcurrency: number;
//         maxTouchPoints: number;
//         cookieEnabled: boolean;
//         doNotTrack: string;
//         onLine: boolean;
//       };
//       connection?: {
//         effectiveType: string;
//         downlink: number;
//         rtt: number;
//         saveData: boolean;
//       };
//       time?: {
//         timezone: string;
//         timezoneOffset: number;
//         locale: string;
//         languages: string[];
//       };
//       battery?: {
//         charging: boolean;
//         chargingTime: number;
//         dischargingTime: number;
//         level: number;
//       };
//       geo?: {
//         ip: string;
//         country: string;
//         countryCode: string;
//         region: string;
//         city: string;
//         latitude: number;
//         longitude: number;
//         timezone: string;
//         currency: string;
//         isp: string;
//       };
//       additional?: {
//         webglVendor: string;
//         webglRenderer: string;
//         touchSupport: boolean;
//         webpSupport: boolean;
//         localStorage: boolean;
//         sessionStorage: boolean;
//         indexedDB: boolean;
//         serviceWorker: boolean;
//         pushManager: boolean;
//         notifications: boolean;
//       };
//     };
//     appVersion?: string;
//   }
