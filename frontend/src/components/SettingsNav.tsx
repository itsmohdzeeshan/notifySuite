import { Link, useLocation } from 'react-router-dom';

export default function SettingsNav() {
  const location = useLocation();
  const isUniversal = location.pathname === '/settings' || location.pathname === '/settings/universal';

  return (
    <div className="mb-8">
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8" aria-label="Settings navigation">
          <Link
            to="/settings"
            className={`${
              isUniversal
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
            } whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium`}
          >
            Universal Settings
          </Link>
        </nav>
      </div>
    </div>
  );
} 