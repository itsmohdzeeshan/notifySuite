import { TourStep } from '../contexts/TourContext';

export const onboardingTourSteps: TourStep[] = [
  {
    id: 'welcome',
    target: 'body',
    title: 'Welcome to NotifySuite Setup! 🎯',
    content: (
      <div>
        <p className="mb-3">
          This guided setup will help you integrate push notifications into your website in just a few steps.
        </p>
        <p className="text-sm text-gray-600">
          We'll walk you through each step and verify everything is working correctly.
        </p>
      </div>
    ),
    placement: 'center',
    offset: 0,
  },
  {
    id: 'step-indicator',
    target: '.step-indicators',
    title: 'Progress Tracking',
    content: (
      <div>
        <p className="mb-3">
          Follow your progress with the step indicators above.
        </p>
        <p className="text-sm text-gray-600">
          Green circles indicate completed steps, blue shows your current step.
        </p>
      </div>
    ),
    placement: 'bottom',
    offset: 10,
  },
  {
    id: 'domain-setup',
    target: '.domain-input',
    title: 'Domain Configuration',
    content: (
      <div>
        <p className="mb-3">
          Enter your website domain to enable push notifications.
        </p>
        <p className="text-sm text-gray-600">
          Make sure to use the exact domain where you'll implement the notifications.
        </p>
      </div>
    ),
    placement: 'right',
    offset: 10,
  },
  {
    id: 'script-installation',
    target: '.script-tab',
    title: 'Script Installation',
    content: (
      <div>
        <p className="mb-3">
          Copy and paste this script tag into your website's HTML.
        </p>
        <p className="text-sm text-gray-600">
          Place it in the <code>&lt;head&gt;</code> section of your pages for best performance.
        </p>
      </div>
    ),
    placement: 'top',
    offset: 10,
  },
  {
    id: 'service-worker',
    target: '.service-worker-tab',
    title: 'Service Worker Setup',
    content: (
      <div>
        <p className="mb-3">
          Create a service worker file to handle push notifications in the background.
        </p>
        <p className="text-sm text-gray-600">
          This file enables your website to receive notifications even when the tab is closed.
        </p>
      </div>
    ),
    placement: 'top',
    offset: 10,
  },
  {
    id: 'verification',
    target: '.verification-step',
    title: 'Verification Process',
    content: (
      <div>
        <p className="mb-3">
          We'll automatically verify that everything is set up correctly.
        </p>
        <p className="text-sm text-gray-600">
          If verification fails, we'll provide specific guidance to fix any issues.
        </p>
      </div>
    ),
    placement: 'top',
    offset: 10,
  },
];

