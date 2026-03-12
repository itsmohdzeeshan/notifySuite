import React, { useState, useRef, useEffect } from "react";
import { useParams } from 'react-router-dom';
import { projectSettingsService } from '../../services/project-settings.service';
import { projectService } from '../../services/project.service';
import { useToast } from '../../contexts/ToastContext'

const TABS = [
  { 
    key: 'basic', 
    label: 'Basic', 
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    )
  },
  { 
    key: 'defaults', 
    label: 'Defaults', 
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
      </svg>
    )
  },
  { 
    key: 'ui', 
    label: 'UI Design', 
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" />
      </svg>
    )
  },
  { 
    key: 'platform', 
    label: 'Platform', 
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
      </svg>
    )
  },
  { 
    key: 'delivery', 
    label: 'Delivery', 
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )
  },
];

const DEFAULT_ICON = "/default-icon.png";

const ProjectSettings = () => {
  const { projectId } = useParams();
  const [activeTab, setActiveTab] = useState('basic');
  // Basic
  const [projectName, setProjectName] = useState("My Project");
  const [description, setDescription] = useState("A sample project configuration");
  // Defaults
  const [defaultIconUrl, setDefaultIconUrl] = useState("");
  const [defaultClickAction, setDefaultClickAction] = useState("Open App");
  const [defaultPriority, setDefaultPriority] = useState("Default");
  const [enableBadgeCount, setEnableBadgeCount] = useState(false);
  const [enableSound, setEnableSound] = useState(false);
  // UI
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [textColor, setTextColor] = useState("#000000");
  const [borderColor, setBorderColor] = useState("#e5e7eb");
  const [placement, setPlacement] = useState("bottom-right");
  // Icon upload
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Toast state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showLiveToast, setShowLiveToast] = useState(false);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    Promise.all([
      projectSettingsService.getProjectSettings(projectId),
      projectService.getProject(projectId)
    ])
      .then(([settingsData, projectData]) => {
        const s = ((settingsData as any)?.settings || settingsData || {}) as any;
        setBackgroundColor(s.backgroundColor || '#ffffff');
        setTextColor(s.textColor || '#000000');
        setBorderColor(s.borderColor || '#e5e7eb');
        setPlacement(s.placement || 'bottom-right');
        setDefaultIconUrl(s.defaultIconUrl || '');
        setDefaultClickAction(s.defaultClickAction || 'Open App');
        setDefaultPriority(s.defaultPriority || 'Default');
        setEnableBadgeCount(!!s.enableBadgeCount);
        setEnableSound(!!s.enableSound);
        setPreviewUrl(s.defaultIconUrl || '');
        setProjectName(projectData.name || '');
        setDescription(projectData.description || '');
        showToast('Project settings loaded!', 'success');
      })
      .catch(() => showToast('Failed to load settings', 'error'))
      .finally(() => setLoading(false));
  }, [projectId]);

  // Save handler
  const handleSave = async () => {
    if (!projectId) return;
    try {
      await projectSettingsService.updateProjectSettings(projectId, {
        backgroundColor,
        textColor,
        borderColor,
        placement,
        defaultIconUrl,
        defaultClickAction,
        defaultPriority,
        enableBadgeCount,
        enableSound,
        projectName,
        description
      });
      showToast('Settings saved!', 'success');
    } catch {
      showToast('Failed to save settings', 'error');
    }
  };

  // Handlers
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const result = e.target?.result as string;
          setPreviewUrl(result);
          setDefaultIconUrl(result);
        };
        reader.readAsDataURL(file);
    }
  };
  const handleUrlChange = (url: string) => {
    setPreviewUrl(url);
    setDefaultIconUrl(url);
  };
  const clearIcon = () => {
    setPreviewUrl("");
    setDefaultIconUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Color Picker
  const ColorPicker = ({ color, onChange }: { color: string; onChange: (color: string) => void }) => {
    const presetColors = [
      "#ffffff", "#f8f9fa", "#e9ecef", "#dee2e6", "#ced4da", "#adb5bd",
      "#6c757d", "#495057", "#343a40", "#212529", "#000000",
      "#dc3545", "#fd7e14", "#ffc107", "#28a745", "#20c997", "#17a2b8",
      "#6f42c1", "#e83e8c", "#6610f2", "#007bff", "#0056b3"
    ];
    const colorInputRef = React.useRef<HTMLInputElement>(null);
    return (
      <div className="mb-2 flex items-center flex-wrap gap-2">
        <button
          type="button"
          className="w-8 h-8 rounded border border-gray-300 cursor-pointer mr-2"
          style={{ background: color }}
          onClick={() => colorInputRef.current && colorInputRef.current.click()}
          title="Pick color"
        />
        <input
          ref={colorInputRef}
            type="color"
            value={color}
          onChange={e => onChange(e.target.value)}
          className="absolute opacity-0 w-0 h-0 p-0 m-0 border-0"
          tabIndex={-1}
        />
        <input type="text" value={color} onChange={e => onChange(e.target.value)} className="w-24 border border-gray-200 rounded px-2 py-1 mr-2" />
        {presetColors.map((preset) => (
          <button key={preset} className="w-5 h-5 rounded border border-gray-300 mr-1 cursor-pointer" style={{ background: preset }} onClick={() => onChange(preset)} title={preset} />
        ))}
      </div>
    );
  };

  // Notification Preview
  const NotificationPreview = () => {
    // Placement logic for absolute positioning
    let toastPos = '';
    let toastExtra = '';
    if (placement === 'bottom-left') toastPos = 'left-2 bottom-2';
    else if (placement === 'bottom-right') toastPos = 'right-2 bottom-2';
    else if (placement === 'bottom-center') { toastPos = 'left-1/2 bottom-2 -translate-x-1/2'; toastExtra = 'mx-auto'; }
    else if (placement === 'top-left') toastPos = 'left-2 top-2';
    else if (placement === 'top-right') toastPos = 'right-2 top-2';
    else if (placement === 'top-center') { toastPos = 'left-1/2 top-2 -translate-x-1/2'; toastExtra = 'mx-auto'; }

    return (
      <div className="bg-blue-50 rounded-xl p-6 min-h-[420px] mb-2 flex flex-col items-center justify-center relative">
        <div className="text-blue-900 mb-4 font-medium text-base">Website Preview</div>
        <div className="text-gray-600 text-sm mb-4">Preview how notifications will appear on example.com</div>
        <div className="relative w-full max-w-2xl mx-auto bg-white rounded-xl shadow border border-gray-200 min-h-[320px] flex flex-col justify-start items-stretch overflow-hidden" style={{height: 320}}>
          {/* Fake address bar */}
          <div className="flex items-center px-4 py-2 border-b border-gray-100 bg-gray-50">
            <div className="w-6 h-6 rounded bg-blue-600 mr-2" />
            <span className="font-semibold text-gray-800 text-base">example.com</span>
              </div>
          {/* Website hero and content */}
          <div className="flex-1 px-6 py-6">
            <div className="font-bold text-2xl text-gray-800 mb-4">Welcome to example.com</div>
            <div className="h-4 w-2/3 bg-gray-200 rounded mb-3" />
            <div className="h-4 w-1/2 bg-gray-200 rounded mb-3" />
            <div className="h-4 w-5/6 bg-gray-200 rounded mb-3" />
            </div>
          {/* Notification toast */}
          <div className={`absolute z-10 ${toastPos}`} style={{transition: 'all 0.3s', maxWidth: '100%'}}>
            <div
              className={`rounded-xl shadow-lg min-w-[220px] max-w-[300px] p-3 flex items-start gap-3 relative pointer-events-auto w-fit ${toastExtra}`}
              style={{ background: backgroundColor, border: `2px solid ${borderColor}` }}
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden text-xl bg-yellow-100">
                {previewUrl ? (
                  <img src={previewUrl} alt="icon" className="w-8 h-8 object-cover" />
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="#fbbf24" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 17.25v.008m-6.938-2.978A9 9 0 1112 21a9 9 0 01-6.938-6.728zm13.856 0A7.5 7.5 0 003.75 14.25m8.25-6v3.75m0 0h.008v.008H12V12z" />
                  </svg>
                  )}
                </div>
              <div className="flex-1">
                <div className="font-semibold text-sm" style={{ color: textColor }}>New notification from My Notification Service</div>
                <div className="opacity-80 text-xs mt-1" style={{ color: textColor }}>This is how your notification will appear to users</div>
              </div>
              <button className="absolute top-2 right-2 bg-none border-none text-lg opacity-40 cursor-pointer" style={{ color: textColor, lineHeight: 1 }}>×</button>
            </div>
          </div>
        </div>
        <div className="mt-5 text-gray-700 text-sm w-full text-center">
          <span className="mr-4"><b>Position:</b> {placement}</span>
          <span className="mr-4"><b>Background:</b> {backgroundColor}</span>
          <span className="mr-4"><b>Text Color:</b> {textColor}</span>
          <span><b>Border:</b> {borderColor}</span>
        </div>
          </div>
    );
  };

  // Show live toast for 4 seconds
  React.useEffect(() => {
    if (showLiveToast) {
      const timer = setTimeout(() => setShowLiveToast(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [showLiveToast]);

  // Live notification toast (fixed on screen)
  const LiveNotificationToast = () => {
    // Placement logic for fixed positioning
    let fixedPos = '';
    if (placement === 'bottom-left') fixedPos = 'left-4 bottom-4';
    else if (placement === 'bottom-right') fixedPos = 'right-4 bottom-4';
    else if (placement === 'bottom-center') fixedPos = 'left-1/2 bottom-4 -translate-x-1/2';
    else if (placement === 'top-left') fixedPos = 'left-4 top-4';
    else if (placement === 'top-right') fixedPos = 'right-4 top-4';
    else if (placement === 'top-center') fixedPos = 'left-1/2 top-4 -translate-x-1/2';
    return (
      <div className={`fixed z-[9999] ${fixedPos}`} style={{transition: 'all 0.3s', maxWidth: '100%'}}>
        <div
          className="rounded-xl shadow-lg min-w-[220px] max-w-[300px] p-3 flex items-start gap-3 relative pointer-events-auto w-fit"
          style={{ background: backgroundColor, border: `2px solid ${borderColor}` }}
        >
          <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden text-xl bg-yellow-100">
            {previewUrl ? (
              <img src={previewUrl} alt="icon" className="w-8 h-8 object-cover" />
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="#fbbf24" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 17.25v.008m-6.938-2.978A9 9 0 1112 21a9 9 0 01-6.938-6.728zm13.856 0A7.5 7.5 0 003.75 14.25m8.25-6v3.75m0 0h.008v.008H12V12z" />
              </svg>
            )}
          </div>
          <div className="flex-1">
            <div className="font-semibold text-sm" style={{ color: textColor }}>New notification from My Notification Service</div>
            <div className="opacity-80 text-xs mt-1" style={{ color: textColor }}>This is how your notification will appear to users</div>
          </div>
          <button className="absolute top-2 right-2 bg-none border-none text-lg opacity-40 cursor-pointer" style={{ color: textColor, lineHeight: 1 }} onClick={() => setShowLiveToast(false)}>×</button>
        </div>
      </div>
    );
  };

  // Tab Content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'basic':
        return (
          <div className="bg-white rounded-xl shadow p-8 mb-8">
            <div className="font-bold text-xl mb-1">Basic Information</div>
            <div className="text-gray-600 mb-5">Configure your project's basic details</div>
            <div className="mb-5">
              <label className="font-medium">Project Name</label>
              <input type="text" value={projectName} onChange={e => setProjectName(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 mt-1 mb-4 text-base focus:border-blue-400 focus:outline-none transition" placeholder="Enter project name" disabled={loading} />
              <label className="font-medium">Description</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 mt-1 min-h-[60px] text-base focus:border-blue-400 focus:outline-none transition" placeholder="Enter project description" disabled={loading} />
            </div>
          </div>
        );
      case 'defaults':
        return (
          <div className="flex flex-col lg:flex-row gap-8 items-stretch">
            <div className="bg-white rounded-xl shadow p-8 flex-1 min-w-[340px]">
              <div className="font-bold text-xl mb-1">Notification Defaults</div>
              <div className="text-gray-600 mb-5">Set default values for your notifications</div>
              <div className="mb-5">
                <label className="font-medium">Default Icon</label>
                <div className="flex items-center gap-4 mb-2">
                  <div className="w-14 h-14 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center bg-gray-50 overflow-hidden text-2xl">
                    {previewUrl ? <img src={previewUrl} alt="icon" className="w-11 h-11 object-cover" /> : <span role="img" aria-label="upload">⬆️</span>}
                  </div>
                  <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileSelect} disabled={loading} />
                  <button onClick={() => fileInputRef.current?.click()} className="bg-blue-50 border border-gray-200 rounded px-4 py-2 cursor-pointer font-medium text-base hover:bg-blue-100 transition">Upload Image</button>
                  <button onClick={clearIcon} className="bg-none border-none text-gray-500 cursor-pointer text-base">Clear</button>
                </div>
                <div className="mb-2 text-gray-500 text-xs">Or paste image URL</div>
                <input type="text" value={defaultIconUrl} onChange={e => handleUrlChange(e.target.value)} placeholder="https://example.com/icon.png" className="w-full p-2 rounded border border-gray-200 mb-3 text-base" disabled={loading} />
              </div>
              <div className="mb-5">
                <label className="font-medium">Default Click Action</label>
                <select value={defaultClickAction} onChange={e => setDefaultClickAction(e.target.value)} className="w-full p-2 rounded border border-gray-200 mb-3 text-base" disabled={loading}>
                  <option>Open App</option>
                  <option>Open Link</option>
                  <option>Dismiss</option>
                </select>
                <label className="font-medium">Default Priority</label>
                <select value={defaultPriority} onChange={e => setDefaultPriority(e.target.value)} className="w-full p-2 rounded border border-gray-200 mb-3 text-base" disabled={loading}>
                  <option>Default</option>
                  <option>High</option>
                  <option>Low</option>
                </select>
                <div className="flex gap-8 mt-2">
                  <label className="flex items-center gap-2 text-base">
                    <input type="checkbox" checked={enableBadgeCount} onChange={e => setEnableBadgeCount(e.target.checked)} disabled={loading} /> Enable Badge Count
                  </label>
                  <label className="flex items-center gap-2 text-base">
                    <input type="checkbox" checked={enableSound} onChange={e => setEnableSound(e.target.checked)} disabled={loading} /> Enable Sound
                  </label>
                </div>
              </div>
            </div>
            <div className="flex-1 min-w-[340px] max-w-[480px]">
              <NotificationPreview />
            </div>
          </div>
        );
      case 'ui':
        return (
          <div className="flex flex-col lg:flex-row gap-8 items-stretch">
            <div className="bg-white rounded-xl shadow p-8 flex-1 min-w-[340px]">
              <div className="font-bold text-xl mb-1">UI Customization</div>
              <div className="text-gray-600 mb-5">Customize the appearance of your notifications</div>
              <div className="mb-5">
                <label className="font-medium">Background Color</label>
                {loading ? (
                  <div className="w-8 h-8 rounded border border-gray-300 bg-gray-100 animate-pulse" style={{ background: backgroundColor }} />
                ) : (
                  <ColorPicker color={backgroundColor} onChange={setBackgroundColor} />
                )}
                <label className="font-medium">Text Color</label>
                {loading ? (
                  <div className="w-8 h-8 rounded border border-gray-300 bg-gray-100 animate-pulse" style={{ background: textColor }} />
                ) : (
                  <ColorPicker color={textColor} onChange={setTextColor} />
                )}
                <label className="font-medium">Border Color</label>
                {loading ? (
                  <div className="w-8 h-8 rounded border border-gray-300 bg-gray-100 animate-pulse" style={{ background: borderColor }} />
                ) : (
                  <ColorPicker color={borderColor} onChange={setBorderColor} />
                )}
                <label className="font-medium">Notification Placement</label>
                <select value={placement} onChange={e => setPlacement(e.target.value)} className="w-full p-2 rounded border border-gray-200 mb-3 text-base" disabled={loading}>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="bottom-center">Bottom Center</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                  <option value="top-center">Top Center</option>
                </select>
                <button onClick={() => { setToastMsg('Test notification sent!'); setShowLiveToast(true); }} className="mt-2 bg-blue-600 text-white border-none rounded px-5 py-2 cursor-pointer font-medium text-base shadow hover:bg-blue-700 transition" disabled={loading}>Test Notification</button>
              </div>
            </div>
            <div className="flex-1 min-w-[340px] max-w-[480px]">
              <NotificationPreview />
            </div>
            {showLiveToast && <LiveNotificationToast />}
          </div>
        );
      case 'platform':
        return (
          <div className="bg-white rounded-xl shadow p-16 text-center text-yellow-700 flex flex-col items-center justify-center min-h-[240px]">
            <div className="text-5xl mb-4">🚧</div>
            <div className="font-bold text-2xl mb-2">Platform Configuration</div>
            <div className="text-lg mb-2">Coming Soon - Platform-specific settings for Android, iOS, and Web</div>
            <div className="text-gray-500 text-base">Platform-specific configuration options will be available in a future update.</div>
          </div>
        );
      case 'delivery':
        return (
          <div className="bg-white rounded-xl shadow p-16 text-center text-yellow-700 flex flex-col items-center justify-center min-h-[240px]">
            <div className="text-5xl mb-4">🚧</div>
            <div className="font-bold text-2xl mb-2">Delivery Rules</div>
            <div className="text-lg mb-2">Coming Soon - Advanced delivery rules and scheduling options</div>
            <div className="text-gray-500 text-base">Delivery rules, quiet hours, and frequency capping will be available in a future update.</div>
          </div>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600 mb-4"></div>
        <div className="text-blue-700 font-semibold text-lg">Loading project settings...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-10 px-4 bg-gray-50 min-h-screen">
      <div className="font-extrabold text-3xl mb-3 flex items-center gap-3">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        Notification Settings
      </div>
      <div className="text-gray-500 text-lg mb-8">
        Configure your notification system and customize the user experience
      </div>
      <div className="flex flex-wrap gap-4 bg-gray-100 rounded-lg p-2 mb-8 overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-6 py-2 rounded-md font-medium transition
              ${activeTab === tab.key
                ? 'bg-white text-blue-900 shadow font-semibold'
                : 'text-gray-600 hover:bg-white/50'}
            `}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>
      {renderTabContent()}
      {/* Hide Save All Settings button for Platform and Delivery tabs */}
      {activeTab !== 'platform' && activeTab !== 'delivery' && (
        <div className="flex justify-end mt-8">
          <button onClick={handleSave} className="bg-black text-white border-none rounded-lg px-8 py-3 text-lg font-bold shadow hover:bg-black/80 transition w-full sm:w-auto">
            Save All Settings
          </button>
        </div>
      )}
    </div>
  );
};

export default ProjectSettings;
