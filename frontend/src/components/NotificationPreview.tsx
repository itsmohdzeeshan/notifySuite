import React from 'react';
import { BellIcon, LinkIcon } from '@heroicons/react/24/outline';

interface NotificationPreviewProps {
  title?: string;
  message?: string;
  imageUrl?: string;
  deepLink?: string;
  logoUrl?: string;
  settings?: {
    placement?: string;
    textColor?: string;
    borderColor?: string;
    backgroundColor?: string;
    defaultIconUrl?: string;
    projectName?: string;
  };
}

const NotificationPreview: React.FC<NotificationPreviewProps> = ({
  title,
  message,
  imageUrl,
  deepLink,
  logoUrl,
  settings = {}
}) => {
  const {
    textColor = '#222',
    borderColor = '#e5e7eb',
    backgroundColor = '#fff',
    defaultIconUrl = '',
    projectName = 'Notification',
  } = settings || {};

  return (
    <div
      className="rounded-xl shadow-lg min-w-[220px] max-w-[320px] p-4 flex flex-col gap-2 relative pointer-events-auto w-fit mx-auto"
      style={{
        border: `1px solid ${borderColor}`,
        background: backgroundColor,
        color: textColor,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden text-xl bg-yellow-100">
          {logoUrl || defaultIconUrl ? (
            <img src={logoUrl || defaultIconUrl} alt="logo" className="w-8 h-8 object-cover" />
          ) : (
            <BellIcon className="h-5 w-5 text-yellow-500" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm truncate-2-lines" style={{display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}>
            {title || projectName || 'Notification Title'}
          </div>
          <div className="opacity-80 text-xs mt-1 truncate-2-lines" style={{display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}>
            {message || 'Notification message will appear here...'}
          </div>
        </div>
      </div>
      {imageUrl && (
        <img src={imageUrl} alt="main" className="w-full max-h-32 object-cover rounded mt-2" />
      )}
      {deepLink && (
        <a
          href={deepLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 mt-2 text-xs text-blue-600 underline truncate"
          style={{wordBreak: 'break-all'}}
        >
          <LinkIcon className="h-4 w-4 flex-shrink-0" />
          <span className="truncate" title={deepLink}>{deepLink}</span>
        </a>
      )}
    </div>
  );
};

export default NotificationPreview; 