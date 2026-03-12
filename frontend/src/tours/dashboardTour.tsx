import { TourStep } from '../contexts/TourContext';

export const dashboardTourSteps: TourStep[] = [
  {
    id: 'project-overview',
    target: '.project-overview-card',
    title: 'Welcome to NotifySuite! 🎉',
    content: (
      <div>
        <p className="mb-3">
          This is your project dashboard where you can manage all aspects of your notification system.
        </p>
        <p className="text-sm text-gray-600">
          Let's take a quick tour to get you familiar with the key features.
        </p>
      </div>
    ),
    placement: 'bottom',
    offset: 10,
  },
  {
    id: 'environment-selector',
    target: '.environment-selector',
    title: 'Environment Management',
    content: (
      <div>
        <p className="mb-3">
          Switch between <strong>Sandbox</strong> and <strong>Production</strong> environments.
        </p>
        <div className="bg-blue-50 p-3 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>Sandbox:</strong> Test your notifications safely<br />
            <strong>Production:</strong> Send real notifications to users
          </p>
        </div>
      </div>
    ),
    placement: 'bottom',
    offset: 10,
  },
  {
    id: 'configure-domains',
    target: '.api-keys-card',
    title: 'Configure Your Domains',
    content: (
      <div>
        <p className="mb-3">
          Start here to set up your website domains and enable push notifications.
        </p>
        <p className="text-sm text-gray-600">
          This will guide you through the complete setup process with step-by-step instructions.
        </p>
      </div>
    ),
    placement: 'top',
    offset: 10,
  },
  {
    id: 'campaigns',
    target: '.campaigns-card',
    title: 'Campaign Management',
    content: (
      <div>
        <p className="mb-3">
          Create and manage notification campaigns to engage your users.
        </p>
        <p className="text-sm text-gray-600">
          Schedule notifications, A/B test different messages, and track performance.
        </p>
      </div>
    ),
    placement: 'top',
    offset: 10,
  },
  {
    id: 'subscribers',
    target: '.analytics-card',
    title: 'Subscriber Analytics',
    content: (
      <div>
        <p className="mb-3">
          View detailed analytics about your subscribers and notification performance.
        </p>
        <p className="text-sm text-gray-600">
          Track delivery rates, engagement metrics, and user behavior patterns.
        </p>
      </div>
    ),
    placement: 'top',
    offset: 10,
  },
  {
    id: 'completion',
    target: '.project-overview-card',
    title: 'You\'re All Set! 🚀',
    content: (
      <div>
        <p className="mb-3">
          Great! You now know your way around the dashboard. 
        </p>
        <p className="text-sm text-gray-600">
          Start by configuring your domains to enable push notifications, then create your first campaign!
        </p>
      </div>
    ),
    placement: 'center',
    offset: 0,
  },
];

