import React, { useEffect, useState } from 'react';
import { PlusIcon, KeyIcon, BellIcon, ChartBarIcon,
   Cog6ToothIcon, CurrencyDollarIcon,
   EnvelopeIcon,
   ChatBubbleLeftRightIcon,
   SparklesIcon,
   BoltIcon,
   UserGroupIcon } from '@heroicons/react/24/outline';
import { Project, projectService } from '../../services/project.service';
import ProjectsList from '../../components/projects/ProjectsList';
import NewProjectModal from '../../components/modals/NewProjectModal';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface UpcomingFeature {
  id: string
  title: string
  description: string
  icon: React.ReactNode
  status: 'coming-soon' | 'in-progress' | 'beta'
  estimatedRelease?: string
}

const upcomingFeatures: UpcomingFeature[] = [
  {
    id: 'email',
    title: 'Email Notifications',
    description: 'Send personalized email notifications to your subscribers with rich formatting and tracking.',
    icon: <EnvelopeIcon className="h-6 w-6" />,
    status: 'coming-soon',
    estimatedRelease: 'Q2 2024'
  },
  {
    id: 'sms',
    title: 'SMS Notifications',
    description: 'Reach your subscribers instantly with SMS notifications, perfect for time-sensitive updates.',
    icon: <ChatBubbleLeftRightIcon className="h-6 w-6" />,
    status: 'in-progress',
    estimatedRelease: 'Q3 2024'
  },
  {
    id: 'ai',
    title: 'AI-Powered Personalization',
    description: 'Leverage AI to create personalized notification content based on user behavior and preferences.',
    icon: <SparklesIcon className="h-6 w-6" />,
    status: 'beta',
    estimatedRelease: 'Q4 2024'
  },
  {
    id: 'automation',
    title: 'Smart Automation',
    description: 'Set up automated notification workflows based on user actions and system events.',
    icon: <BoltIcon className="h-6 w-6" />,
    status: 'coming-soon',
    estimatedRelease: 'Q3 2024'
  },
  {
    id: 'analytics',
    title: 'Advanced Analytics',
    description: 'Get detailed insights into notification performance and user engagement metrics.',
    icon: <ChartBarIcon className="h-6 w-6" />,
    status: 'coming-soon',
    estimatedRelease: 'Q2 2024'
  },
  {
    id: 'segmentation',
    title: 'Smart Segmentation',
    description: 'Create dynamic user segments based on behavior, preferences, and engagement patterns.',
    icon: <UserGroupIcon className="h-6 w-6" />,
    status: 'in-progress',
    estimatedRelease: 'Q3 2024'
  }
];

const tips = [
  // 'You can segment your audience for better targeting!',
  'Try scheduling campaigns to reach users at the perfect time.',
  'Use tags to organize your subscribers and campaigns.',
  'Check campaign analytics to optimize your notification strategy.',
  // 'Integrate with our API for advanced automation.',
  'Personalize notifications for higher engagement.',
];

const getGreeting = (name?: string) => {
  const hour = new Date().getHours();
  let timeOfDay = 'Hello';
  if (hour < 12) timeOfDay = 'Good morning';
  else if (hour < 18) timeOfDay = 'Good afternoon';
  else timeOfDay = 'Good evening';
  return name ? `${timeOfDay}, ${name}!` : `${timeOfDay}!`;
};

const Projects: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const userName = currentUser?.firstName || currentUser?.lastName || currentUser?.email?.split('@')[0] || '';
  const [tip, setTip] = useState('');

  useEffect(() => {
    loadProjects();
    setTip(tips[Math.floor(Math.random() * tips.length)]);
  }, []);

  const loadProjects = async () => {
    try {
      setIsLoading(true);
      const data = await projectService.getProjects();
      // Ensure data is an array
      setProjects(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError('Failed to load projects. Please try again later.');
      console.error('Error loading projects:', err);
      setProjects([]); // Reset to empty array on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateProject = async (data: any) => {
    try {
      const newProject = await projectService.createProject(data);
      setProjects(prev => [...prev, newProject]);
      setIsNewProjectModalOpen(false);
    } catch (err) {
      console.error('Error creating project:', err);
      throw err;
    }
  };

  // const getEnabledPlatforms = (project: Project) => {
  //   const platforms = [];
  //   if (project.settings.androidConfig?.enabled) platforms.push('Android');
  //   if (project.settings.iosConfig?.enabled) platforms.push('iOS');
  //   if (project.settings.webConfig?.enabled) platforms.push('Web');
  //   return platforms.length ? platforms.join(', ') : 'No platforms enabled';
  // };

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-600">{error}</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-2 sm:px-4 py-6 sm:py-8">
      {/* Welcome & Getting Started & Tips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {/* Welcome & Getting Started */}
        <div className="md:col-span-2 bg-white rounded-lg shadow p-6 flex flex-col gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-1">{getGreeting(userName)}</h2>
            <p className="text-gray-600 text-sm">Welcome to NotifySuite! Here’s how to get started:</p>
          </div>
          <ol className="list-decimal list-inside space-y-2 mt-2 text-gray-700 text-sm">
            <li>
              <button className="text-indigo-600 hover:underline font-medium" onClick={() => setIsNewProjectModalOpen(true)}>
                Create a Project
              </button>
            </li>
            <li>
              <span className="text-gray-500">Add Subscribers</span>
            </li>
            <li>
              <span className="text-gray-500">Send Your First Campaign</span>
            </li>
          </ol>
        </div>
        {/* Tips Card */}
        <div className="bg-indigo-50 rounded-lg shadow p-6 flex flex-col items-start justify-center h-full">
          <div className="flex items-center mb-2">
            <SparklesIcon className="h-5 w-5 text-indigo-400 mr-2" />
            <span className="text-indigo-700 font-semibold text-sm">Did you know?</span>
          </div>
          <p className="text-gray-700 text-sm">{tip}</p>
        </div>
      </div>
      {/* Main content */}
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        <div className="flex-1 min-w-0">
          <ProjectsList
            projects={projects}
            view="dashboard"
            onNewProject={() => setIsNewProjectModalOpen(true)}
          />
        </div>
        <div className="w-full lg:w-80">
          {/* Upcoming Features */}
          <div className="rounded-lg shadow-sm p-4 sm:p-6 h-fit">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Upcoming Features</h2>
            <div className="space-y-3 sm:space-y-4">
              {upcomingFeatures.map((feature) => (
                <div
                  key={feature.id}
                  className="p-3 sm:p-4 rounded-lg border border-gray-200 hover:border-indigo-500 transition-colors"
                >
                  <div className="flex items-start space-x-2 sm:space-x-3">
                    <div className={`p-1.5 sm:p-2 rounded-full ${
                      feature.status === 'coming-soon' ? 'bg-gray-100' :
                      feature.status === 'in-progress' ? 'bg-blue-100' :
                      'bg-purple-100'
                    }`}>
                      {feature.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-0">
                        <h3 className="text-xs sm:text-sm font-medium text-gray-900">{feature.title}</h3>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                          feature.status === 'coming-soon' ? 'bg-gray-100 text-gray-600' :
                          feature.status === 'in-progress' ? 'bg-blue-100 text-blue-600' :
                          'bg-purple-100 text-purple-600'
                        }`}>
                          {feature.status === 'coming-soon' ? 'Coming Soon' :
                          feature.status === 'in-progress' ? 'In Progress' :
                          'Beta'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-gray-500">{feature.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <NewProjectModal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
        onSubmit={handleCreateProject}
      />
    </div>
  );
};

export default Projects; 