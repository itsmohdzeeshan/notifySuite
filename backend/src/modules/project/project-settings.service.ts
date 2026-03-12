import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProjectSettings } from './entities/project-settings.entity';
import { Project } from './entities/project.entity';
import { ProjectSettingsDto } from './dto/project-settings.dto';

@Injectable()
export class ProjectSettingsService {
  constructor(
    @InjectRepository(ProjectSettings)
    private readonly settingsRepo: Repository<ProjectSettings>,
    @InjectRepository(Project)
    private readonly projectRepo: Repository<Project>,
  ) {}

  async getByProjectId(projectId: string): Promise<ProjectSettings | null> {
    return this.settingsRepo.findOne({ where: { projectId: projectId } });
  }

  async upsertByProjectId(
    projectId: string,
    dto: ProjectSettingsDto,
  ): Promise<ProjectSettings> {
    let settings = await this.settingsRepo.findOne({ where: { projectId } });
    const project = await this.projectRepo.findOneOrFail({
      where: { id: projectId },
    });
    if (!settings) {
      settings = this.settingsRepo.create({
        projectId,
        project,
        settings: dto,
      });
    } else {
      settings.settings = dto;
    }
    settings.settings = {
      ...settings.settings,
      ...dto,
    };
    project.name = settings.settings.projectName || project.name;
    project.description = settings.settings.description || project.description;
    await this.projectRepo.save(project);
    return this.settingsRepo.save(settings);
  }

  async getUiSettingsByProjectId(projectId: string): Promise<any> {
    const settings = await this.getByProjectId(projectId);
    const uiSettings = settings?.settings || {};
    return {
      backgroundColor: uiSettings.backgroundColor || '#ffffff',
      textColor: uiSettings.textColor || '#000000',
      borderColor: uiSettings.borderColor || '#e5e7eb',
      placement: uiSettings.placement || 'bottom-right',
      defaultIconUrl: uiSettings.defaultIconUrl,
      defaultClickAction: uiSettings.defaultClickAction || 'Open App',
      defaultPriority: uiSettings.defaultPriority || 'default',
      enableBadgeCount: uiSettings.enableBadgeCount || false,
      enableSound: uiSettings.enableSound || false,
      welcomeNotificationsEnabled:
        uiSettings.welcomeNotificationsEnabled || false,
      welcomeNotificationTitle:
        uiSettings.welcomeNotificationTitle || 'Welcome to our app!',
      welcomeNotificationMessage:
        uiSettings.welcomeNotificationMessage ||
        "Thank you for subscribing to our notifications. You'll now receive important updates and announcements.",
    };
  }
}
