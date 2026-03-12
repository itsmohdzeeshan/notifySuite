import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Project,
  ProjectStatus,
} from '../../modules/project/entities/project.entity';
import {
  updateDynamicOrigins,
  setCorsRefreshFunction,
} from '../config/security.config';

@Injectable()
export class CorsOriginService implements OnModuleInit {
  constructor(
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
  ) {}

  async onModuleInit() {
    // Load all project domains on application startup
    await this.refreshDynamicOrigins();

    // Set up the real-time refresh function
    setCorsRefreshFunction(() => this.getFreshOrigins());
  }

  /**
   * Get fresh origins from database (for real-time CORS checking)
   */
  private async getFreshOrigins(): Promise<string[]> {
    try {
      const projects = await this.projectRepository.find({
        select: ['domainConfig'],
        where: {
          status: ProjectStatus.ACTIVE,
        },
      });

      const origins = new Set<string>();

      projects.forEach((project) => {
        if (project.domainConfig) {
          // Add sandbox domain
          if (project.domainConfig.sandbox?.domain) {
            const sandboxOrigin = this.normalizeDomain(
              project.domainConfig.sandbox.domain,
            );
            if (sandboxOrigin) {
              origins.add(sandboxOrigin);
            }
          }

          // Add production domain
          if (project.domainConfig.production?.domain) {
            const productionOrigin = this.normalizeDomain(
              project.domainConfig.production.domain,
            );
            if (productionOrigin) {
              origins.add(productionOrigin);
            }
          }
        }
      });

      return Array.from(origins);
    } catch (error) {
      console.error('CORS: Failed to get fresh origins:', error);
      return [];
    }
  }

  /**
   * Refresh dynamic origins by fetching all project domains from the database
   */
  async refreshDynamicOrigins(): Promise<void> {
    try {
      const freshOrigins = await this.getFreshOrigins();
      updateDynamicOrigins(freshOrigins);

      console.log(
        `CORS: Updated dynamic origins with ${freshOrigins.length} domains:`,
        freshOrigins,
      );
    } catch (error) {
      console.error('CORS: Failed to refresh dynamic origins:', error);
    }
  }

  /**
   * Add a single domain to the dynamic origins
   */
  async addDomain(domain: string): Promise<void> {
    const normalizedDomain = this.normalizeDomain(domain);
    if (normalizedDomain) {
      await this.refreshDynamicOrigins(); // Refresh all domains to ensure consistency
    }
  }

  /**
   * Remove a domain from dynamic origins (when project is deleted or domain is changed)
   */
  async removeDomain(domain: string): Promise<void> {
    await this.refreshDynamicOrigins(); // Refresh all domains to ensure consistency
  }

  /**
   * Normalize domain to origin format
   * Converts domains like "example.com" to "https://example.com"
   */
  private normalizeDomain(domain: string): string | null {
    if (!domain) return null;

    // Remove any trailing slashes
    domain = domain.trim().replace(/\/+$/, '');

    // If already has protocol, return as is
    if (domain.startsWith('http://') || domain.startsWith('https://')) {
      return domain;
    }

    // Add https:// by default for production domains
    return `https://${domain}`;
  }

  /**
   * Get current dynamic origins (for debugging/monitoring)
   */
  getCurrentOrigins(): string[] {
    // This would need to be implemented by exposing the dynamicOrigins array
    // For now, we'll refresh and return the count
    return [];
  }
}
