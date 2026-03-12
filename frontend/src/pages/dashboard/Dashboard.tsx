import { useParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { KeyIcon, BellIcon, ChartBarIcon,
  BoltIcon, QuestionMarkCircleIcon,
 } from '@heroicons/react/24/outline';
import EnvironmentSelector from '../../components/EnvironmentSelector';
import { TourTrigger } from '../../components/Tour';
import { dashboardTourSteps } from '../../tours/dashboardTour';

// Remove old Joyride steps - now using dashboardTourSteps

export default function Dashboard() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const DashboardCard = ({ 
    title, 
    description, 
    icon: Icon, 
    path, 
    className = ''
  }: { 
    title: string; 
    description: string; 
    icon: any;
    path: string;
    className?: string;
  }) => (
    <div
      onClick={() => navigate(path)}
      className={`bg-white shadow rounded-lg p-6 hover:shadow-lg transition-shadow duration-200 cursor-pointer ${className}`}
    >
      <div className="flex items-center space-x-3 mb-4">
        <div className="flex-shrink-0">
          <Icon className="h-6 w-6 text-indigo-600" />
        </div>
        <h3 className="text-lg font-medium text-gray-900">{title}</h3>
      </div>
      <p className="text-gray-600 mb-4">
        {description}
      </p>
      <div className="mt-4">
        <span className="text-indigo-600 hover:text-indigo-700 font-medium inline-flex items-center">
          View Details
          <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row lg:space-x-6 space-y-6 lg:space-y-0 px-2 sm:px-4 md:px-8">
      <div className="flex-1 space-y-4 sm:space-y-6">
        <div className="project-overview-card bg-white shadow rounded-lg p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-2xl font-bold text-gray-900">Project Overview</h2>
              <p className="mt-2 text-sm sm:text-base text-gray-600">
                Manage your notification settings, view events, and track analytics for this project.
              </p>
            </div>
            <TourTrigger
              tourId="dashboard-tour"
              steps={dashboardTourSteps}
              variant="icon"
              showOnFirstVisit={true}
            />
          </div>
        </div>

        <div className="environment-selector mb-2 sm:mb-0">
          <EnvironmentSelector />
        </div>

        {/* Configure Notification Service Card */}
        {/* <div className="bg-white shadow rounded-lg p-6 hover:shadow-lg transition-shadow duration-200 cursor-pointer configure-card mb-4"
             onClick={() => navigate('configure')}>
          <div className="flex items-center space-x-3 mb-4">
            <div className="flex-shrink-0">
              <BellIcon className="h-6 w-6 text-indigo-600" />
            </div>
            <h3 className="text-lg font-medium text-gray-900">Notification Service</h3>
          </div>
          <p className="text-gray-600 mb-4">
            Set up and manage your website's notification capabilities.<br />
            Follow a simple step-by-step onboarding to enable push notifications for your users.
          </p>
          <div className="mt-4">
            <span className="text-indigo-600 hover:text-indigo-700 font-medium inline-flex items-center">
              Configure Notification Service
              <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </div>
        </div> */}

        <div className="grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">

        <DashboardCard
            title="Configure Domains"
            description="Add and manage domains for different environments (e.g., sandbox, production). Start onboarding to enable push notifications."
            icon={BoltIcon}
            path={`/projects/${projectId}/configure`}
            className="api-keys-card"
          />

          {/* <DashboardCard
            title="API Keys"
            description="Manage your API keys for sandbox and production environments."
            icon={KeyIcon}
            path={`/projects/${projectId}/api-keys`}
            className="api-keys-card"
          /> */}

          <DashboardCard
            title="Campaigns"
            description="View and manage your notification campaigns."
            icon={BellIcon}
            path={`/projects/${projectId}/campaigns`}
            className="campaigns-card"
          />

          <DashboardCard
            title="Subscribers"
            description="View and manage your notification subscribers."
            icon={ChartBarIcon}
            path={`/projects/${projectId}/subscribers`}
            className="analytics-card"
          />
        </div>
      </div>
      
    </div>
  );
} 