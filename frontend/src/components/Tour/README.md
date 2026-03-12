# Tour System Documentation

A modern, accessible tour system built with React and TypeScript for NotifySuite.

## Features

- 🎯 **Smart Positioning**: Automatically positions tooltips to stay within viewport
- 🎨 **Modern Design**: Beautiful, accessible UI with smooth animations
- 📱 **Responsive**: Works perfectly on desktop and mobile devices
- 🎮 **Interactive**: Rich interactions with step navigation and skip options
- 💾 **Persistent**: Remembers which tours users have seen
- 🔧 **Customizable**: Easy to customize appearance and behavior
- ♿ **Accessible**: Full keyboard navigation and screen reader support

## Components

### TourProvider
The main context provider that manages tour state globally.

```tsx
import { TourProvider } from './contexts/TourContext';

function App() {
  return (
    <TourProvider>
      {/* Your app content */}
    </TourProvider>
  );
}
```

### TourTrigger
A button component to start tours.

```tsx
import { TourTrigger } from './components/Tour';

<TourTrigger
  tourId="dashboard-tour"
  steps={dashboardTourSteps}
  variant="icon" // 'button' | 'icon' | 'text'
  size="md" // 'sm' | 'md' | 'lg'
  showOnFirstVisit={true}
/>
```

### Tour
The main tour component that renders the overlay and tooltips.

```tsx
import { Tour } from './components/Tour';

// Automatically included in App.tsx
```

### TourManager
An admin component to manage tours.

```tsx
import { TourManager } from './components/Tour';

<TourManager className="my-4" />
```

## Creating Tours

### 1. Define Tour Steps

```tsx
import { TourStep } from './contexts/TourContext';

const myTourSteps: TourStep[] = [
  {
    id: 'welcome',
    target: '.welcome-section',
    title: 'Welcome! 🎉',
    content: 'This is where you can manage your notifications.',
    placement: 'bottom',
    offset: 10,
  },
  {
    id: 'settings',
    target: '.settings-button',
    title: 'Settings',
    content: (
      <div>
        <p>Click here to access your settings.</p>
        <p className="text-sm text-gray-600">
          You can configure your notification preferences here.
        </p>
      </div>
    ),
    placement: 'right',
  },
];
```

### 2. Add Tour Trigger

```tsx
<TourTrigger
  tourId="my-tour"
  steps={myTourSteps}
  variant="button"
  showOnFirstVisit={true}
/>
```

## Tour Step Configuration

### Required Properties
- `id`: Unique identifier for the step
- `target`: CSS selector for the element to highlight
- `title`: Step title
- `content`: Step content (string or React node)

### Optional Properties
- `placement`: Tooltip position (`'top' | 'bottom' | 'left' | 'right' | 'center'`)
- `offset`: Distance from target element (number)
- `disableBeacon`: Hide the beacon indicator (boolean)
- `hideCloseButton`: Hide the close button (boolean)
- `hideFooter`: Hide the footer with navigation (boolean)
- `spotlightClicks`: Allow clicks on highlighted element (boolean)
- `spotlightPadding`: Padding around highlighted element (number)
- `styles`: Custom styling options
- `actions`: Before/after callbacks

### Advanced Example

```tsx
{
  id: 'advanced-step',
  target: '.complex-element',
  title: 'Advanced Feature',
  content: (
    <div>
      <h4>This is a complex step</h4>
      <p>With custom content and styling.</p>
      <button onClick={() => console.log('Custom action')}>
        Try it out
      </button>
    </div>
  ),
  placement: 'bottom',
  offset: 20,
  spotlightClicks: true,
  spotlightPadding: 8,
  styles: {
    options: {
      primaryColor: '#3b82f6',
      textColor: '#1f2937',
      backgroundColor: '#ffffff',
      overlayColor: 'rgba(0, 0, 0, 0.5)',
      spotlightShadow: '0 0 0 4px rgba(59, 130, 246, 0.5)',
      beaconSize: 12,
      zIndex: 9999,
    },
  },
  actions: {
    before: () => console.log('Before step'),
    after: () => console.log('After step'),
  },
}
```

## Tour Management

### Starting Tours Programmatically

```tsx
import { useTour } from './contexts/TourContext';

function MyComponent() {
  const { startTour, stopTour, nextStep, prevStep } = useTour();
  
  const handleStartTour = () => {
    startTour(myTourSteps, 'my-tour');
  };
  
  return (
    <button onClick={handleStartTour}>
      Start Tour
    </button>
  );
}
```

### Checking Tour Status

```tsx
import { useTour } from './contexts/TourContext';

function MyComponent() {
  const { hasSeenTour, markTourAsSeen, resetTour } = useTour();
  
  const hasSeenDashboard = hasSeenTour('dashboard-tour');
  
  const handleResetTour = () => {
    resetTour('dashboard-tour');
  };
  
  return (
    <div>
      {hasSeenDashboard ? (
        <p>You've seen the dashboard tour!</p>
      ) : (
        <p>Take the dashboard tour to get started.</p>
      )}
    </div>
  );
}
```

## Styling

The tour system uses CSS classes that can be customized:

- `.tour-overlay`: Main overlay container
- `.tour-backdrop`: Backdrop behind tooltips
- `.tour-spotlight`: Highlighted element spotlight
- `.tour-tooltip`: Tooltip container
- `.tour-tooltip-header`: Tooltip header section
- `.tour-tooltip-footer`: Tooltip footer section
- `.tour-trigger`: Tour trigger buttons
- `.tour-manager`: Tour management component

### Custom Styling Example

```css
.tour-tooltip {
  border-radius: 16px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
}

.tour-spotlight {
  box-shadow: 
    0 0 0 4px rgba(59, 130, 246, 0.5),
    0 0 0 8px rgba(59, 130, 246, 0.2),
    0 0 20px rgba(59, 130, 246, 0.3);
}
```

## Accessibility

The tour system is built with accessibility in mind:

- **Keyboard Navigation**: Full keyboard support for all interactions
- **Screen Reader Support**: Proper ARIA labels and descriptions
- **Focus Management**: Maintains focus within tour elements
- **High Contrast**: Supports high contrast mode
- **Reduced Motion**: Respects user's motion preferences

## Best Practices

1. **Keep Steps Short**: Each step should focus on one concept
2. **Use Clear Language**: Write in simple, clear language
3. **Test on Mobile**: Ensure tours work well on all screen sizes
4. **Provide Skip Option**: Always allow users to skip tours
5. **Use Visual Cues**: Highlight elements clearly with spotlights
6. **Progressive Disclosure**: Start with basics, then show advanced features
7. **Contextual Help**: Show tours when users need them most

## Examples

### Dashboard Tour
```tsx
const dashboardTourSteps: TourStep[] = [
  {
    id: 'welcome',
    target: '.project-overview-card',
    title: 'Welcome to NotifySuite! 🎉',
    content: 'This is your project dashboard...',
    placement: 'bottom',
  },
  // ... more steps
];
```

### Onboarding Tour
```tsx
const onboardingTourSteps: TourStep[] = [
  {
    id: 'welcome',
    target: 'body',
    title: 'Welcome to Setup! 🎯',
    content: 'This guided setup will help you...',
    placement: 'center',
  },
  // ... more steps
];
```

## Troubleshooting

### Common Issues

1. **Tour not showing**: Check that `TourProvider` wraps your app
2. **Elements not found**: Ensure target selectors are correct
3. **Positioning issues**: Try different `placement` values
4. **Mobile problems**: Test on actual devices, not just browser dev tools

### Debug Mode

Enable debug logging by setting `localStorage.setItem('tour-debug', 'true')` in the browser console.

## Contributing

When adding new tour features:

1. Follow the existing code patterns
2. Add proper TypeScript types
3. Include accessibility features
4. Test on multiple screen sizes
5. Update this documentation

