# NotifySuite Frontend

A modern, responsive web application built with React, TypeScript, and Vite for managing notification services. The frontend provides an intuitive interface for managing projects, subscribers, campaigns, and analytics.

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Development](#development)
- [Build & Deployment](#build--deployment)
- [Project Structure](#project-structure)
- [Key Features](#key-features)
- [Configuration](#configuration)
- [State Management](#state-management)
- [Styling](#styling)
- [API Integration](#api-integration)
- [Available Scripts](#available-scripts)
- [Troubleshooting](#troubleshooting)

## Overview

NotifySuite Frontend is a single-page application (SPA) built with React 18 and TypeScript. It provides a comprehensive dashboard for managing multi-tenant notification services, including project management, subscriber management, campaign creation, analytics, and more.

### Core Capabilities

- **Project Management**: Create and manage multiple notification projects
- **Subscriber Management**: View, manage, and segment subscribers
- **Campaign Management**: Create, schedule, and track notification campaigns
- **Analytics Dashboard**: Real-time metrics and engagement tracking
- **File Operations**: Bulk import/export subscribers via CSV
- **Template Management**: Create and manage notification templates
- **Tag Management**: Organize subscribers with tags for segmentation
- **Settings**: Configure projects, domains, and notification settings

## Tech Stack

### Core Technologies

- **React 18**: UI library with hooks and modern patterns
- **TypeScript**: Type-safe JavaScript
- **Vite**: Fast build tool and development server
- **React Router v6**: Client-side routing
- **TanStack Query (React Query)**: Server state management and caching

### UI & Styling

- **Tailwind CSS**: Utility-first CSS framework
- **Headless UI**: Unstyled, accessible UI components
- **Heroicons**: Icon library
- **Material-UI**: Additional UI components
- **Recharts**: Chart library for analytics

### Additional Libraries

- **Axios**: HTTP client for API requests
- **React Hot Toast**: Toast notifications
- **React Joyride**: Interactive tours
- **React Quill**: Rich text editor
- **React DatePicker**: Date selection component
- **html2canvas**: Screenshot generation

## Architecture

The frontend follows a modular architecture with clear separation of concerns:

```
frontend/
├── src/
│   ├── components/          # Reusable UI components
│   │   ├── auth/           # Authentication components
│   │   ├── common/         # Common components
│   │   ├── modals/         # Modal components
│   │   ├── projects/       # Project-related components
│   │   ├── Tour/           # Interactive tour components
│   │   └── ui/             # Base UI components
│   ├── pages/              # Page components
│   │   ├── auth/           # Authentication pages
│   │   ├── dashboard/      # Dashboard pages
│   │   ├── management/     # Management pages
│   │   ├── billing/        # Billing pages
│   │   └── legal/          # Legal pages
│   ├── services/           # API service layer
│   ├── contexts/           # React contexts
│   │   ├── AuthContext.tsx
│   │   ├── ProjectContext.tsx
│   │   ├── ToastContext.tsx
│   │   └── TourContext.tsx
│   ├── hooks/              # Custom React hooks
│   ├── layouts/            # Layout components
│   ├── routes/             # Route definitions
│   ├── types/              # TypeScript type definitions
│   ├── utils/              # Utility functions
│   ├── config/             # Configuration files
│   ├── constants/          # Constants
│   ├── styles/             # CSS files
│   ├── App.tsx             # Root component
│   └── main.tsx            # Application entry point
├── public/                 # Static assets
│   ├── notifysuite-client.js    # JavaScript SDK
│   └── push-worker.js      # Service worker
└── package.json
```

### Component Organization

- **Pages**: Top-level route components that compose layouts and components
- **Components**: Reusable UI components organized by feature
- **Services**: API communication layer with typed interfaces
- **Contexts**: Global state management for auth, projects, toasts, tours
- **Hooks**: Custom hooks for data fetching and business logic
- **Utils**: Helper functions and utilities

## Prerequisites

- **Node.js**: v16 or higher
- **npm** or **yarn**: Package manager
- **Backend API**: Running NotifySuite backend (see [backend README](../backend/README.md))

## Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd notifysuite/frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp ../example.env.development .env
   # Edit .env with your configuration
   ```

4. **Start development server**:
   ```bash
   npm run dev
   ```

The application will be available at `http://localhost:5173` (or the port specified in your configuration).

## Development

### Development Server

```bash
npm run dev
```

The development server includes:
- Hot Module Replacement (HMR)
- Fast refresh for React components
- API proxying to backend (configured in `vite.config.ts`)
- Source maps for debugging

### Development Workflow

1. **Start backend server** (see [backend README](../backend/README.md))
2. **Start frontend dev server**: `npm run dev`
3. **Open browser**: Navigate to `http://localhost:5173`
4. **Make changes**: Files are automatically reloaded

### Code Formatting

The project uses ESLint and Prettier for code quality:

```bash
# Run linter
npm run lint

# Format code (if configured)
npm run format
```

## Build & Deployment

### Production Build

```bash
npm run build
```

This creates an optimized production build in the `dist/` directory.

### Self-Hosted Build

For self-hosted deployments:

```bash
npm run build:self-hosted
```

This sets `VITE_DEPLOYMENT_MODE=self-hosted` during build.

### Preview Production Build

```bash
npm run preview
```

Starts a local server to preview the production build.

### Docker Build

```bash
docker build -t notifysuite-frontend .
```

### Deployment Options

- **Static Hosting**: Deploy `dist/` to any static hosting service
- **Vercel**: Use `deploy-vercel.sh` script
- **Docker**: Use provided Dockerfile
- **Nginx**: Serve static files with Nginx (see deployment guide)

## Project Structure

### Pages

- **Auth Pages**: Login, Register, Forgot Password, Reset Password, Email/Phone Verification
- **Dashboard Pages**: Overview, Analytics, Events, Projects, Settings
- **Management Pages**: Subscribers, Tags, Templates, Campaigns, File Operations
- **Billing Pages**: Pricing, Billing Management
- **Legal Pages**: Privacy Policy, Terms of Use

### Services

API service layer organized by feature:
- `auth.service.ts`: Authentication API calls
- `project.service.ts`: Project management
- `subscriber.service.ts`: Subscriber operations
- `campaign.service.ts`: Campaign management
- `tag.service.ts`: Tag operations
- `template.service.ts`: Template management
- `fileOps.service.ts`: File import/export
- `analytics.service.ts`: Analytics and metrics
- `usage.service.ts`: Usage tracking
- `billing.service.ts`: Billing operations

### Contexts

- **AuthContext**: User authentication state and methods
- **ProjectContext**: Current project state and selection
- **ToastContext**: Toast notification management
- **TourContext**: Interactive tour state

### Custom Hooks

- `useNotifications.ts`: Tenant notifications
- `usePlanStatus.ts`: Plan and usage status
- `usePlanValidation.ts`: Plan validation
- `useBatchNotification.ts`: Batch notification operations
- `useTenantNotifications.ts`: Tenant notification management

## Key Features

### Dashboard

- Project overview with quick actions
- Real-time analytics and metrics
- Campaign performance tracking
- Subscriber growth charts
- Engagement heatmaps

### Campaign Management

- Create campaigns with rich content
- Schedule campaigns for future delivery
- Target specific subscriber segments
- Preview notifications before sending
- Track campaign performance

### Subscriber Management

- View subscriber list with filtering and search
- Import/export subscribers via CSV
- Tag subscribers for segmentation
- View subscriber engagement metrics
- Manage subscriber tokens

### File Operations

- Bulk import subscribers from CSV
- Export subscribers to CSV
- Import job status tracking
- Error handling and validation

### Analytics

- Campaign delivery metrics
- Open and click rates
- Subscriber engagement analytics
- Platform distribution charts
- Geographic distribution
- Time-based analytics

## Configuration

### Environment Variables

Key environment variables (see [ENV_VARIABLES.md](../ENV_VARIABLES.md) for complete list):

```env
# API Configuration
VITE_API_URL=http://localhost:3000/api

# Environment
VITE_ENVIRONMENT=development

# Site Configuration
VITE_SITE_URL=http://localhost:5173
VITE_HELP_CENTER_URL=https://docs.notifysuite.com
VITE_SUPPORT_EMAIL=support@notifysuite.com

# Deployment Mode
VITE_DEPLOYMENT_MODE=saas  # or 'self-hosted'
```

### Deployment Configuration

The application supports two deployment modes:

- **SaaS Mode**: Multi-tenant with billing, user registration, etc.
- **Self-Hosted Mode**: Single-tenant with simplified features

Configuration is in `src/config/deployment.ts`.

### Vite Configuration

Vite configuration is in `vite.config.ts`:
- Development server settings
- API proxy configuration
- Build optimization
- Asset handling

## State Management

### React Query (TanStack Query)

Used for server state management:
- Automatic caching
- Background refetching
- Optimistic updates
- Error handling
- Loading states

Example:
```typescript
const { data, isLoading, error } = useQuery({
  queryKey: ['projects'],
  queryFn: () => projectService.getProjects(),
});
```

### React Context

Used for global client state:
- Authentication state
- Current project selection
- Toast notifications
- Tour state

### Local State

Component-level state using `useState` and `useReducer` for UI state.

## Styling

### Tailwind CSS

The project uses Tailwind CSS for styling:
- Utility-first approach
- Responsive design
- Custom theme configuration in `tailwind.config.js`
- Custom CSS in `src/styles/` for complex components

### Component Styling

- **Tailwind utilities**: Primary styling method
- **Custom CSS**: For complex components (Compose, Login, etc.)
- **Inline styles**: For dynamic styling
- **CSS Modules**: Not used (Tailwind preferred)

### Responsive Design

The application is fully responsive:
- Mobile-first approach
- Breakpoints: sm, md, lg, xl, 2xl
- Adaptive layouts for all screen sizes

## API Integration

### API Client

The frontend uses Axios for API requests. Base configuration is in service files.

### Authentication

JWT tokens are stored and sent with requests:
- Token stored in localStorage
- Automatically included in Authorization header
- Token refresh handled automatically

### Error Handling

- Global error handling via interceptors
- Toast notifications for errors
- User-friendly error messages
- Retry logic for failed requests

### API Routes

All API routes are defined in `src/constants/api-routes.ts` for consistency.

## Available Scripts

### Development

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run build:self-hosted` - Build for self-hosted deployment
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### Build Scripts

- `npm run build` - Production build
- `npm run build:self-hosted` - Self-hosted build with deployment mode

## Troubleshooting

### Development Server Issues

**Port already in use**:
```bash
# Find process using port 5173
lsof -i :5173

# Kill process
kill -9 <PID>
```

**Module not found errors**:
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Build Issues

**Build fails with TypeScript errors**:
- Check TypeScript configuration in `tsconfig.json`
- Ensure all types are properly defined
- Run `npm run lint` to identify issues

**Build output is too large**:
- Check for unnecessary dependencies
- Use code splitting (already configured in Vite)
- Optimize images and assets

### API Connection Issues

**Cannot connect to backend**:
- Verify backend is running
- Check `VITE_API_URL` in `.env`
- Verify CORS configuration in backend
- Check browser console for errors

**Authentication issues**:
- Clear localStorage: `localStorage.clear()`
- Verify JWT token is valid
- Check token expiration
- Re-login if necessary

### Styling Issues

**Tailwind classes not working**:
- Ensure Tailwind is properly configured
- Check `tailwind.config.js`
- Verify PostCSS configuration
- Restart dev server

**Styles not applying**:
- Check for CSS specificity issues
- Verify class names are correct
- Check for conflicting styles
- Use browser DevTools to inspect

### Performance Issues

**Slow page loads**:
- Check network tab for slow requests
- Verify API response times
- Check for unnecessary re-renders
- Use React DevTools Profiler

**Large bundle size**:
- Analyze bundle with `npm run build -- --analyze` (if configured)
- Check for duplicate dependencies
- Use dynamic imports for large components

## Additional Resources

- [React Documentation](https://react.dev)
- [Vite Documentation](https://vitejs.dev)
- [Tailwind CSS Documentation](https://tailwindcss.com)
- [TanStack Query Documentation](https://tanstack.com/query)
- [React Router Documentation](https://reactrouter.com)
- [Backend README](../backend/README.md)
- [Environment Variables](../ENV_VARIABLES.md)

## Support

For issues, questions, or contributions:
- GitHub Issues: [Create an issue](https://github.com/your-org/notifysuite/issues)
- Documentation: [docs.notifysuite.com](https://docs.notifysuite.com)
- Email: support@notifysuite.com
