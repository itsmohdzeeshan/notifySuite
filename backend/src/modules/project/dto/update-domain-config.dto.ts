import {
  IsOptional,
  IsString,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

class InstallationProgressDto {
  @IsOptional()
  @IsObject()
  script?: { verified: boolean; lastVerifiedAt: string | null };

  @IsOptional()
  @IsObject()
  serviceWorker?: { verified: boolean; lastVerifiedAt: string | null };

  @IsOptional()
  currentStep?: number;

  @IsOptional()
  completedSteps?: string[];
}

class FirebaseConfigDto {
  @IsOptional()
  @IsString()
  apiKey?: string;

  @IsOptional()
  @IsString()
  authDomain?: string;

  @IsOptional()
  @IsString()
  projectId?: string;

  @IsOptional()
  @IsString()
  storageBucket?: string;

  @IsOptional()
  @IsString()
  messagingSenderId?: string;

  @IsOptional()
  @IsString()
  appId?: string;
}

class EnvConfigDto {
  @IsString()
  // @Transform(({ value }) => normalizeDomain(value))
  domain: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InstallationProgressDto)
  installationProgress?: InstallationProgressDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => FirebaseConfigDto)
  firebaseConfig?: FirebaseConfigDto;

  @IsOptional()
  @IsString()
  vapidKey?: string;

  @IsOptional()
  @IsString()
  clientEmail?: string;

  @IsOptional()
  @IsString()
  privateKey?: string;

  @IsOptional()
  @IsString()
  databaseURL?: string;
}

export class UpdateDomainConfigDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => EnvConfigDto)
  @Transform(({ value }) => value ?? null)
  sandbox?: EnvConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => EnvConfigDto)
  @Transform(({ value }) => value ?? null)
  production?: EnvConfigDto;
}

// function normalizeDomain(input: string): string {
//   try {
//     const parsed = new URL(input);
//     return parsed.hostname + (parsed.port ? `:${parsed.port}` : '');
//   } catch {
//     return input.replace(/^https?:\/\//, '').replace(/\/+$/, '');
//   }
// }
