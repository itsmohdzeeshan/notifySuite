import React from 'react';
import { Project } from '../../services/project.service';
import { PlusIcon, KeyIcon, BellIcon, ChartBarIcon, Cog6ToothIcon, CurrencyDollarIcon, MegaphoneIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { useNavigate } from 'react-router-dom';
import EmptyProjectsSvg from '../svg/EmptyProjectsSvg';

interface ProjectsListProps {
  projects: Project[];
  view: 'dashboard' | 'management';
  onNewProject: () => void;
}

const ProjectsList: React.FC<ProjectsListProps> = ({ projects = [], view, onNewProject }) => {
  const navigate = useNavigate();

  // Ensure projects is an array
  const projectList = Array.isArray(projects) ? projects : [];

  const getEnabledPlatforms = (project: Project) => {
    const platforms = [];
    const sandboxConfig = project.platformConfig?.sandbox;
    const productionConfig = project.platformConfig?.production;

    if (sandboxConfig?.android?.enabled || productionConfig?.android?.enabled) {
      platforms.push('Android');
    }
    if (sandboxConfig?.ios?.enabled || productionConfig?.ios?.enabled) {
      platforms.push('iOS');
    }
    if (sandboxConfig?.web?.enabled || productionConfig?.web?.enabled) {
      platforms.push('Web');
    }
    return platforms.length ? platforms.join(', ') : 'No platforms enabled';
  };

  const QuickActionButton = ({ icon: Icon, label, onClick }: { icon: any, label: string, onClick: () => void }) => (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="flex items-center justify-center p-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
      title={label}
    >
      <Icon className="w-5 h-5" />
    </button>
  );

  return (
    <div className="container mx-auto px-2 sm:px-4 py-4 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-0 mb-6 sm:mb-8">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-gray-900">Projects</h1>
          <p className="mt-1 text-xs sm:text-sm text-gray-500">
            {view === 'dashboard' ? 'Manage your notification projects' : 'Administrative project overview'}
          </p>
        </div>
        <button
          onClick={onNewProject}
          className="w-full sm:w-auto inline-flex items-center justify-center px-3 sm:px-4 py-2 border border-transparent rounded-md shadow-sm text-xs sm:text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          New Project
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {projectList.map((project) => (
          <div
            key={project.id}
            onClick={() => navigate(`/projects/${project.id}`)}
            className="bg-white shadow rounded-lg overflow-hidden hover:shadow-lg transition-shadow duration-200 cursor-pointer"
          >
            <div className="p-4 sm:p-6">
              <div className="flex justify-between items-start">
                <h3 className="text-base sm:text-lg font-medium text-gray-900">{project.name}</h3>
                {view === 'management' && (
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    project.status === 'active' ? 'bg-green-100 text-green-800' :
                    project.status === 'inactive' ? 'bg-gray-100 text-gray-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {project.status}
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs sm:text-sm text-gray-600 line-clamp-2">{project.description}</p>
              <div className="mt-3 sm:mt-4 flex flex-col space-y-1 sm:space-y-2">
                <div className="flex items-center text-xs sm:text-sm text-gray-500">
                  <span>Created {new Date(project.createdAt).toLocaleDateString()}</span>
                </div>
                {view === 'dashboard' && (
                  <div className="flex items-center text-xs sm:text-sm text-gray-500">
                    <span>Platforms: {getEnabledPlatforms(project)}</span>
                  </div>
                )}
              </div>
            </div>
            {view === 'dashboard' && (
              <div className="border-t border-gray-100 px-4 sm:px-6 py-2 sm:py-3 bg-gray-50 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 sm:gap-0">
                <div className="flex flex-wrap justify-start gap-1 sm:gap-2">
                  <QuickActionButton
                    icon={MegaphoneIcon}
                    label="Campaigns"
                    onClick={() => navigate(`/projects/${project.id}/campaigns`)}
                  />
                  <QuickActionButton
                    icon={UserGroupIcon}
                    label="Subscribers"
                    onClick={() => navigate(`/projects/${project.id}/subscribers`)}
                  />
                  <QuickActionButton
                    icon={Cog6ToothIcon}
                    label="Settings"
                    onClick={() => navigate(`/projects/${project.id}/settings`)}
                  />
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/projects/${project.id}`);
                  }}
                  className="text-xs sm:text-sm text-indigo-600 hover:text-indigo-700 font-medium text-left sm:text-right"
                >
                  Overview →
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {projectList.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12">
          <EmptyProjectsSvg className="mx-auto mb-4" width={250} height={250} />
          <button
            onClick={onNewProject}
            className="text-indigo-600 hover:text-indigo-700 font-semibold text-base px-6 py-3 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition"
          >
            + Create your first project
          </button>
        </div>
      )}
    </div>
  );
};

export default ProjectsList; 