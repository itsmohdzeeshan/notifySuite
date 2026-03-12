import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { ProjectService } from '../project.service';

@Injectable()
export class ProjectGuard implements CanActivate {
  constructor(private readonly projectService: ProjectService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const projectId = request.params.projectId;
    const tenantId = request.user?.tenantId;

    if (!projectId || !tenantId) {
      return false;
    }

    const project = await this.projectService.findOne(tenantId, projectId);
    return !!project;
  }
}
