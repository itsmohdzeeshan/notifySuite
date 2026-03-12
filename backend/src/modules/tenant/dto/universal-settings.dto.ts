import {
  IsOptional,
  IsString,
  IsBoolean,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class CompanyInfoDto {
  @IsString() name: string;
  @IsString() address: string;
  @IsString() city: string;
  @IsString() state: string;
  @IsString() zipCode: string;
  @IsString() country: string;
  @IsString() taxId: string;
  @IsString() phone: string;
  @IsString() website: string;
}

class EmailNotificationsDto {
  @IsBoolean() enabled: boolean;
  @IsBoolean() systemAlerts: boolean;
  @IsBoolean() maintenanceUpdates: boolean;
  @IsBoolean() billingAlerts: boolean;
  @IsBoolean() securityAlerts: boolean;
}

class DataRetentionDto {
  @IsBoolean() enabled: boolean;
  @IsNumber() retentionPeriod: number;
  @IsBoolean() autoDelete: boolean;
}

class GlobalPreferencesDto {
  @IsString() defaultTimezone: string;
  @IsString() language: string;
  @ValidateNested()
  @Type(() => EmailNotificationsDto)
  emailNotifications: EmailNotificationsDto;
  @ValidateNested()
  @Type(() => DataRetentionDto)
  dataRetention: DataRetentionDto;
}

class GdprComplianceDto {
  @IsBoolean() enabled: boolean;
  @IsBoolean() dataProcessingAgreement: boolean;
  @IsBoolean() privacyPolicyAccepted: boolean;
  @IsBoolean() termsOfServiceAccepted: boolean;
  @IsOptional() @IsString() lastAcceptedDate: string;
}

class DataProcessingDto {
  @IsString() purpose: string;
  @IsString() legalBasis: string;
  @IsArray() @IsString({ each: true }) dataCategories: string[];
}

class ComplianceDto {
  @ValidateNested()
  @Type(() => GdprComplianceDto)
  gdprCompliance: GdprComplianceDto;
  @ValidateNested()
  @Type(() => DataProcessingDto)
  dataProcessing: DataProcessingDto;
}

class MaintenanceDto {
  @IsBoolean() enabled: boolean;
  @IsNumber() advanceNotice: number;
  @IsArray() @IsString({ each: true }) channels: string[];
}

class UpdatesDto {
  @IsBoolean() enabled: boolean;
  @IsString() frequency: string;
  @IsArray() @IsString({ each: true }) channels: string[];
}

class BillingDto {
  @IsBoolean() enabled: boolean;
  @IsNumber() lowBalanceThreshold: number;
  @IsArray() @IsString({ each: true }) channels: string[];
}

class EscalationDto {
  @IsBoolean() enabled: boolean;
  @IsBoolean() criticalIssues: boolean;
  @IsNumber() responseTime: number;
  @IsArray() @IsString({ each: true }) escalationChannels: string[];
}

class SystemNotificationsDto {
  @ValidateNested() @Type(() => MaintenanceDto) maintenance: MaintenanceDto;
  @ValidateNested() @Type(() => UpdatesDto) updates: UpdatesDto;
  @ValidateNested() @Type(() => BillingDto) billing: BillingDto;
  @ValidateNested() @Type(() => EscalationDto) escalation: EscalationDto;
}

export class UniversalSettingsDto {
  @ValidateNested() @Type(() => CompanyInfoDto) companyInfo: CompanyInfoDto;
  @ValidateNested()
  @Type(() => GlobalPreferencesDto)
  globalPreferences: GlobalPreferencesDto;
  @ValidateNested() @Type(() => ComplianceDto) compliance: ComplianceDto;
  @ValidateNested()
  @Type(() => SystemNotificationsDto)
  systemNotifications: SystemNotificationsDto;
}
