import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { superAdminService, Tenant, TenantDetails, SuperAdminStats, Blog, BlogQuery, BlogResponse, BlogStats } from '../../services/super-admin.service';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { 
  UsersIcon, 
  BuildingOfficeIcon, 
  CreditCardIcon, 
  ChartBarIcon,
  EyeIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon
} from '@heroicons/react/24/outline';

type TabType = 'tenants' | 'newsletter' | 'blogs';

// Tenant Details Modal Component
interface TenantDetailsModalProps {
  tenant: Tenant;
  tenantDetails: TenantDetails | null;
  isLoading: boolean;
  onClose: () => void;
}

const TenantDetailsModal: React.FC<TenantDetailsModalProps> = ({
  tenant,
  tenantDetails,
  isLoading,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50 flex items-start justify-center pt-16 px-4">
      <div className="relative p-6 border w-full max-w-2xl shadow-xl rounded-lg bg-white">
        <div className="mt-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">
              Tenant Details: {tenant.name}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <span className="sr-only">Close</span>
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500"></div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Tenant Name</label>
                  <p className="mt-1 text-sm text-gray-900">{tenant.name}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Slug</label>
                  <p className="mt-1 text-sm text-gray-900">@{tenant.slug}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Full Name</label>
                  <p className="mt-1 text-sm text-gray-900">{tenant.fullName || 'Not provided'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email</label>
                  <p className="mt-1 text-sm text-gray-900">{tenant.email || 'Not provided'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Phone Number</label>
                  <p className="mt-1 text-sm text-gray-900">{tenant.phoneNumber || 'Not provided'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Status</label>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    tenant.status === 'active' 
                      ? 'bg-green-100 text-green-800'
                      : tenant.status === 'inactive'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {tenant.status}
                  </span>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Plan</label>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    tenant.plan === 'enterprise' 
                      ? 'bg-purple-100 text-purple-800'
                      : tenant.plan === 'pro'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {tenant.plan}
                  </span>
                </div>
              </div>

              {/* Stats */}
              {tenantDetails && (
                <div className="border-t pt-4">
                  <h4 className="text-md font-medium text-gray-900 mb-4">Usage Statistics</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-indigo-600">{tenantDetails.totalProjects || 0}</p>
                      <p className="text-sm text-gray-500">Projects</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{tenantDetails.totalSubscribers || 0}</p>
                      <p className="text-sm text-gray-500">Subscribers</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-blue-600">{tenantDetails.totalCampaigns || 0}</p>
                      <p className="text-sm text-gray-500">Campaigns</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-purple-600">{tenantDetails.totalNotificationsSent || 0}</p>
                      <p className="text-sm text-gray-500">Notifications</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Subscription Info */}
              {tenantDetails?.subscription && (
                <div className="border-t pt-4">
                  <h4 className="text-md font-medium text-gray-900 mb-4">Subscription Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Plan</label>
                      <p className="mt-1 text-sm text-gray-900">{tenantDetails.subscription.plan}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Status</label>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        tenantDetails.subscription.status === 'active' 
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {tenantDetails.subscription.status}
                      </span>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Billing Cycle</label>
                      <p className="mt-1 text-sm text-gray-900">{tenantDetails.subscription.billingCycle || 'N/A'}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Amount</label>
                      <p className="mt-1 text-sm text-gray-900">
                        ${tenantDetails.subscription.amount || 0} {tenantDetails.subscription.currency || 'USD'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Edit Plan Modal Component
interface EditPlanModalProps {
  tenant: Tenant;
  newPlan: string;
  setNewPlan: (plan: string) => void;
  reason: string;
  setReason: (reason: string) => void;
  onUpdate: () => void;
  onClose: () => void;
}

const EditPlanModal: React.FC<EditPlanModalProps> = ({
  tenant,
  newPlan,
  setNewPlan,
  reason,
  setReason,
  onUpdate,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50 flex items-start justify-center pt-16 px-4">
      <div className="relative p-6 border w-full max-w-2xl shadow-xl rounded-lg bg-white">
        <div className="mt-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">
              Edit Plan - {tenant.name}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <span className="sr-only">Close</span>
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Current Plan
              </label>
              <div className="px-3 py-2 bg-gray-100 rounded-md text-sm text-gray-600">
                {tenant.plan.charAt(0).toUpperCase() + tenant.plan.slice(1)}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                New Plan
              </label>
              <select
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="free">Free</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for Change (Optional)
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter reason for plan change..."
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500"
            >
              Cancel
            </button>
            <button
              onClick={onUpdate}
              disabled={!newPlan || newPlan === tenant.plan}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Update Plan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// Newsletter Management Component
const NewsletterManagement: React.FC = () => {
  const [newsletters, setNewsletters] = useState([
    { id: 1, title: 'Monthly Update', recipients: 45, sent: '2024-12-01', status: 'sent', content: 'Monthly platform updates and new features' },
    { id: 2, title: 'Feature Announcement', recipients: 0, sent: null, status: 'draft', content: 'New advanced analytics features now available' },
    { id: 3, title: 'Holiday Schedule', recipients: 52, sent: '2024-11-25', status: 'sent', content: 'Platform maintenance schedule for holidays' }
  ]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [editingNewsletter, setEditingNewsletter] = useState<any>(null);
  const [newNewsletter, setNewNewsletter] = useState({
    title: '',
    content: '',
    recipients: 0
  });

  // Rich text editor configuration
  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'color': [] }, { 'background': [] }],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      [{ 'indent': '-1'}, { 'indent': '+1' }],
      [{ 'align': [] }],
      ['link', 'image'],
      ['clean']
    ],
  };

  const quillFormats = [
    'header', 'bold', 'italic', 'underline', 'strike',
    'color', 'background', 'list', 'bullet', 'indent',
    'align', 'link', 'image'
  ];

  const handleCreateNewsletter = () => {
    const newsletter = {
      id: newsletters.length + 1,
      title: newNewsletter.title,
      content: newNewsletter.content,
      recipients: newNewsletter.recipients,
      sent: null,
      status: 'draft'
    };
    setNewsletters(prev => [...prev, newsletter]);
    setNewNewsletter({ title: '', content: '', recipients: 0 });
    setShowCreateModal(false);
    setShowPreview(false);
  };

  const handlePreviewToggle = () => {
    setShowPreview(!showPreview);
  };

  const handleEditNewsletter = (newsletter: any) => {
    setEditingNewsletter(newsletter);
    setNewNewsletter({
      title: newsletter.title,
      content: newsletter.content,
      recipients: newsletter.recipients
    });
    setShowEditModal(true);
  };

  const handleUpdateNewsletter = () => {
    if (!editingNewsletter) return;
    
    setNewsletters(prev => 
      prev.map(newsletter => 
        newsletter.id === editingNewsletter.id 
          ? { ...newsletter, ...newNewsletter }
          : newsletter
      )
    );
    setEditingNewsletter(null);
    setNewNewsletter({ title: '', content: '', recipients: 0 });
    setShowEditModal(false);
    setShowPreview(false);
  };

  const handleCloseEditModal = () => {
    setEditingNewsletter(null);
    setNewNewsletter({ title: '', content: '', recipients: 0 });
    setShowEditModal(false);
    setShowPreview(false);
  };

  const handleSendNewsletter = (id: number) => {
    setNewsletters(prev => 
      prev.map(newsletter => 
        newsletter.id === id 
          ? { ...newsletter, status: 'sent', sent: new Date().toISOString().split('T')[0] }
          : newsletter
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Newsletter Management Header */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">Newsletter Management</h3>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 text-sm"
            >
              Create Newsletter
            </button>
          </div>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {newsletters.map((newsletter) => (
              <div key={newsletter.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-gray-900">{newsletter.title}</h4>
                    <div 
                      className="text-sm text-gray-500 mt-1 prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{ 
                        __html: newsletter.content.length > 100 
                          ? newsletter.content.substring(0, 100) + '...' 
                          : newsletter.content 
                      }}
                    />
                    <div className="flex items-center space-x-4 mt-2">
                      <span className="text-xs text-gray-500">
                        {newsletter.recipients} recipients
                      </span>
                      {newsletter.sent && (
                        <span className="text-xs text-gray-500">
                          Sent on {newsletter.sent}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      newsletter.status === 'sent' 
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {newsletter.status}
                    </span>
                    {newsletter.status === 'draft' && (
                      <button 
                        onClick={() => handleSendNewsletter(newsletter.id)}
                        className="px-3 py-1 bg-indigo-600 text-white rounded text-xs hover:bg-indigo-700"
                      >
                        Send
                      </button>
                    )}
                    <button 
                      onClick={() => handleEditNewsletter(newsletter)}
                      className="px-3 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-700"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create Newsletter Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50 flex items-start justify-center pt-16 px-4">
          <div className="relative p-6 border w-full max-w-2xl shadow-xl rounded-lg bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">Create Newsletter</h3>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <span className="sr-only">Close</span>
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Newsletter Title
                  </label>
                  <input
                    type="text"
                    value={newNewsletter.title}
                    onChange={(e) => setNewNewsletter(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Enter newsletter title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Content
                  </label>
                  <div className="border border-gray-300 rounded-md">
                    <ReactQuill
                      value={newNewsletter.content}
                      onChange={(content) => setNewNewsletter(prev => ({ ...prev, content }))}
                      modules={quillModules}
                      formats={quillFormats}
                      placeholder="Enter newsletter content..."
                      style={{ minHeight: '200px' }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Use the toolbar above to format your newsletter content with rich text, links, and images.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Recipients (will be calculated automatically)
                  </label>
                  <input
                    type="number"
                    value={newNewsletter.recipients}
                    onChange={(e) => setNewNewsletter(prev => ({ ...prev, recipients: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Preview Section */}
              {showPreview && (
                <div className="mt-6 border-t pt-6">
                  <h4 className="text-lg font-medium text-gray-900 mb-4">Preview</h4>
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <h3 className="text-xl font-bold text-gray-900 mb-3">{newNewsletter.title || 'Newsletter Title'}</h3>
                    <div 
                      className="prose max-w-none"
                      dangerouslySetInnerHTML={{ __html: newNewsletter.content || '<p>Newsletter content will appear here...</p>' }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-6 flex justify-between">
                <button
                  onClick={handlePreviewToggle}
                  className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
                >
                  {showPreview ? 'Hide Preview' : 'Preview'}
                </button>
                <div className="flex space-x-3">
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setShowPreview(false);
                    }}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreateNewsletter}
                    disabled={!newNewsletter.title.trim() || !newNewsletter.content.trim()}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Create Newsletter
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Newsletter Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50 flex items-start justify-center pt-16 px-4">
          <div className="relative p-6 border w-full max-w-2xl shadow-xl rounded-lg bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">Edit Newsletter</h3>
                <button
                  onClick={handleCloseEditModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <span className="sr-only">Close</span>
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Newsletter Title
                  </label>
                  <input
                    type="text"
                    value={newNewsletter.title}
                    onChange={(e) => setNewNewsletter(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Enter newsletter title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Content
                  </label>
                  <div className="border border-gray-300 rounded-md">
                    <ReactQuill
                      value={newNewsletter.content}
                      onChange={(content) => setNewNewsletter(prev => ({ ...prev, content }))}
                      modules={quillModules}
                      formats={quillFormats}
                      placeholder="Enter newsletter content..."
                      style={{ minHeight: '200px' }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Use the toolbar above to format your newsletter content with rich text, links, and images.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Recipients (will be calculated automatically)
                  </label>
                  <input
                    type="number"
                    value={newNewsletter.recipients}
                    onChange={(e) => setNewNewsletter(prev => ({ ...prev, recipients: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Preview Section */}
              {showPreview && (
                <div className="mt-6 border-t pt-6">
                  <h4 className="text-lg font-medium text-gray-900 mb-4">Preview</h4>
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <h3 className="text-xl font-bold text-gray-900 mb-3">{newNewsletter.title || 'Newsletter Title'}</h3>
                    <div 
                      className="prose max-w-none"
                      dangerouslySetInnerHTML={{ __html: newNewsletter.content || '<p>Newsletter content will appear here...</p>' }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-6 flex justify-between">
                <button
                  onClick={handlePreviewToggle}
                  className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
                >
                  {showPreview ? 'Hide Preview' : 'Preview'}
                </button>
                <div className="flex space-x-3">
                  <button
                    onClick={handleCloseEditModal}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateNewsletter}
                    disabled={!newNewsletter.title.trim() || !newNewsletter.content.trim()}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Update Newsletter
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Blogs Management Component
const BlogsManagement: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedBlog, setSelectedBlog] = useState<Blog | null>(null);
  const [showBlogDetails, setShowBlogDetails] = useState(false);
  const [showCreateBlogModal, setShowCreateBlogModal] = useState(false);
  const [showEditBlogModal, setShowEditBlogModal] = useState(false);
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null);
  const [newBlog, setNewBlog] = useState({
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    metaTitle: '',
    metaDescription: '',
    metaKeywords: '',
    category: '',
    tags: '',
    status: 'draft' as 'draft' | 'published' | 'archived',
    featuredImage: '',
    author: '',
    publishedAt: ''
  });
  const [showValidation, setShowValidation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Fetch blogs with real API
  const { data: blogsData, isLoading: blogsLoading, error: blogsError, refetch: refetchBlogs } = useQuery({
    queryKey: ['blogs', searchTerm, statusFilter, categoryFilter, currentPage, pageSize],
    queryFn: () => superAdminService.getBlogs({
      page: currentPage,
      limit: pageSize,
      search: searchTerm || undefined,
      status: statusFilter !== 'all' ? statusFilter as any : undefined,
      category: categoryFilter !== 'all' ? categoryFilter as any : undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc'
    }),
    onError: (error) => {
      console.error('Blogs fetch error:', error);
    },
    retry: false,
    staleTime: 0
  });

  // Fetch blog stats
  const { data: blogStats, isLoading: statsLoading } = useQuery({
    queryKey: ['blog-stats'],
    queryFn: () => superAdminService.getBlogStats(),
  });

  const categories = ['All', 'Tutorials', 'Best Practices', 'Developer', 'News', 'Updates'];
  const statuses = ['All', 'Draft', 'Published', 'Archived'];

  const handleViewBlog = (blog: Blog) => {
    setSelectedBlog(blog);
    setShowBlogDetails(true);
  };

  const handleCloseBlogDetails = () => {
    setShowBlogDetails(false);
    setSelectedBlog(null);
  };

  const handleCreateBlog = () => {
    setNewBlog({
      title: '',
      slug: '',
      excerpt: '',
      content: '',
      metaTitle: '',
      metaDescription: '',
      metaKeywords: '',
      category: '',
      tags: '',
      status: 'draft',
      featuredImage: '',
      author: '',
      publishedAt: ''
    });
    setShowValidation(false);
    setShowCreateBlogModal(true);
  };

  const handleEditBlog = (blog: Blog) => {
    setEditingBlog(blog);
    setNewBlog({
      title: blog.title,
      slug: blog.slug,
      excerpt: blog.excerpt,
      content: blog.content,
      metaTitle: blog.metaTitle,
      metaDescription: blog.metaDescription,
      metaKeywords: blog.metaKeywords,
      category: blog.category,
      tags: blog.tags?.join(', '),
      status: blog.status,
      featuredImage: blog.featuredImage,
      author: blog.author,
      publishedAt: blog.publishedAt || ''
    });
    setShowValidation(false);
    setShowEditBlogModal(true);
  };

  const handleSaveBlog = async () => {
    setShowValidation(true);
    
    // Check if all required fields are filled
    if (!newBlog.title.trim() || !newBlog.slug.trim() || !newBlog.content.trim() || !newBlog.category) {
      return;
    }

    setIsSaving(true);
    try {
      const blogData = {
        title: newBlog.title,
        slug: newBlog.slug,
        content: newBlog.content,
        category: newBlog.category as any,
        status: newBlog.status as any,
        // Only include optional fields if they have values
        ...(newBlog.excerpt && newBlog.excerpt.trim() !== '' && { excerpt: newBlog.excerpt }),
        ...(newBlog.metaTitle && newBlog.metaTitle.trim() !== '' && { metaTitle: newBlog.metaTitle }),
        ...(newBlog.metaDescription && newBlog.metaDescription.trim() !== '' && { metaDescription: newBlog.metaDescription }),
        ...(newBlog.metaKeywords && newBlog.metaKeywords.trim() !== '' && { metaKeywords: newBlog.metaKeywords }),
        ...(newBlog.tags && newBlog.tags.trim() !== '' && { tags: newBlog.tags.split(',').map(tag => tag.trim()).filter(tag => tag) }),
        ...(newBlog.featuredImage && newBlog.featuredImage.trim() !== '' && { featuredImage: newBlog.featuredImage }),
        ...(newBlog.author && newBlog.author.trim() !== '' && { author: newBlog.author }),
        ...(newBlog.publishedAt && newBlog.publishedAt.trim() !== '' && { publishedAt: newBlog.publishedAt }),
      };

      if (showCreateBlogModal) {
        await superAdminService.createBlog(blogData);
      } else if (editingBlog) {
        await superAdminService.updateBlog(editingBlog.id, blogData);
      }

      setShowCreateBlogModal(false);
      setShowEditBlogModal(false);
      setShowValidation(false);
      setToast({ message: showCreateBlogModal ? 'Blog post created successfully!' : 'Blog post updated successfully!', type: 'success' });
      refetchBlogs();
    } catch (error) {
      console.error('Failed to save blog:', error);
      setToast({ message: 'Failed to save blog post. Please try again.', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBlog = async (blogId: string) => {
    if (window.confirm('Are you sure you want to delete this blog post?')) {
      setIsDeleting(blogId);
      try {
        await superAdminService.deleteBlog(blogId);
        setToast({ message: 'Blog post deleted successfully!', type: 'success' });
        refetchBlogs();
      } catch (error) {
        console.error('Failed to delete blog:', error);
        setToast({ message: 'Failed to delete blog post. Please try again.', type: 'error' });
      } finally {
        setIsDeleting(null);
      }
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const isValidUrl = (string: string) => {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  };

  const handleTitleChange = (title: string) => {
    setNewBlog(prev => ({
      ...prev,
      title,
      slug: generateSlug(title)
    }));
  };

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, categoryFilter]);

  // Auto-hide toast after 5 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const blogs = blogsData?.data || [];
  const totalPages = blogsData?.totalPages || 1;
  const total = blogsData?.total || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Blogs Management</h2>
          <p className="text-gray-600">Manage blog posts, content, and SEO settings</p>
        </div>
        <button
          onClick={handleCreateBlog}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          <PlusIcon className="h-4 w-4 mr-2" />
          New Blog Post
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <div className="relative">
              <MagnifyingGlassIcon className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search blogs..."
                className="pl-10 w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {statuses.map(status => (
                <option key={status} value={status.toLowerCase()}>{status}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {categories.map(category => (
                <option key={category} value={category.toLowerCase()}>{category}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Blogs List */}
      <div className="bg-white shadow rounded-lg">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 table-fixed">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-2/5">
                  Blog Post
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                  Views
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                  Published
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {blogsLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center">
                    <div className="flex flex-col items-center space-y-3">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      <p className="text-sm text-gray-500">Loading blogs...</p>
                    </div>
                  </td>
                </tr>
              ) : blogsError ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center">
                    <div className="flex flex-col items-center space-y-3">
                      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                        <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-red-600">Error loading blogs</p>
                        <p className="text-xs text-gray-500 mt-1">Please try again or contact support</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : blogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center space-y-4">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 7h3m-3 4h3m-3 4h3" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-lg font-medium text-gray-900">No blogs found</p>
                        <p className="text-sm text-gray-500 mt-1">Get started by creating your first blog post</p>
                      </div>
                      <button
                        onClick={handleCreateBlog}
                        className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                      >
                        <PlusIcon className="h-4 w-4 mr-2" />
                        Create Blog Post
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                blogs.map((blog) => (
                <tr key={blog.id} className="hover:bg-gray-50 transition-colors duration-150">
                  <td className="px-6 py-4">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-16 w-24">
                        {blog.featuredImage ? (
                          <img
                            className="h-16 w-24 rounded-lg object-cover border border-gray-200"
                            src={blog.featuredImage}
                            alt={blog.title}
                            onError={(e) => {
                              e.currentTarget.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iOTYiIGhlaWdodD0iNjQiIHZpZXdCb3g9IjAgMCA5NiA2NCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9Ijk2IiBoZWlnaHQ9IjY0IiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0yNCAyNEg3MlY0MEgyNFYyNFoiIGZpbGw9IiNFNUU3RUIiLz4KPHBhdGggZD0iTTMyIDMySDY0VjM2SDMyVjMyWiIgZmlsbD0iI0QxRDVEOSIvPgo8cGF0aCBkPSJNMzIgNDBINjRWNEMzMlY0MFoiIGZpbGw9IiNEQURERUQiLz4KPC9zdmc+';
                            }}
                          />
                        ) : (
                          <div className="h-16 w-24 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center">
                            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="ml-4 flex-1 min-w-0 max-w-xs">
                        <div 
                          className="text-sm font-medium text-gray-900 break-words leading-tight overflow-hidden"
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            maxHeight: '2.5rem'
                          }}
                        >
                          {blog.title}
                        </div>
                        <div className="text-sm text-gray-500 truncate mt-1">{blog.excerpt || 'No excerpt provided'}</div>
                        <div className="flex items-center mt-1 space-x-2">
                          <span className="text-xs text-gray-400">by {blog.author || 'Unknown'}</span>
                          {blog.isFeatured && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              Featured
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {blog.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      blog.status === 'published' 
                        ? 'bg-green-100 text-green-800'
                        : blog.status === 'draft'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {blog.status.charAt(0).toUpperCase() + blog.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {blog.views.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {blog.publishedAt ? new Date(blog.publishedAt).toLocaleDateString() : 'Not published'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => handleViewBlog(blog)}
                        className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        title="View blog details"
                      >
                        <EyeIcon className="h-3 w-3 mr-1" />
                        View
                      </button>
                      <button
                        onClick={() => handleEditBlog(blog)}
                        className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        title="Edit blog post"
                      >
                        <PencilIcon className="h-3 w-3 mr-1" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteBlog(blog.id)}
                        disabled={isDeleting === blog.id}
                        className="inline-flex items-center px-3 py-1.5 border border-red-300 shadow-sm text-xs font-medium rounded text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Delete blog post"
                      >
                        {isDeleting === blog.id ? (
                          <div className="animate-spin rounded-full h-3 w-3 mr-1 border-b-2 border-red-600"></div>
                        ) : (
                          <TrashIcon className="h-3 w-3 mr-1" />
                        )}
                        {isDeleting === blog.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing{' '}
                  <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span>
                  {' '}to{' '}
                  <span className="font-medium">
                    {Math.min(currentPage * pageSize, total)}
                  </span>
                  {' '}of{' '}
                  <span className="font-medium">{total}</span>
                  {' '}results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    First
                  </button>
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Last
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Blog Details Modal */}
      {showBlogDetails && selectedBlog && (
        <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50 flex items-start justify-center pt-16 px-4">
          <div className="relative p-6 border w-full max-w-4xl shadow-xl rounded-lg bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-lg font-medium text-gray-900">{selectedBlog.title}</h3>
                <button
                  onClick={handleCloseBlogDetails}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Status</label>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      selectedBlog.status === 'published' 
                        ? 'bg-green-100 text-green-800'
                        : selectedBlog.status === 'draft'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {selectedBlog.status.charAt(0).toUpperCase() + selectedBlog.status.slice(1)}
                    </span>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Category</label>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {selectedBlog.category}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Excerpt</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedBlog.excerpt}</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Content</label>
                  <div 
                    className="mt-1 text-sm text-gray-900 prose max-w-none"
                    dangerouslySetInnerHTML={{ __html: selectedBlog.content }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Meta Title</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedBlog.metaTitle}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Meta Description</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedBlog.metaDescription}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Tags</label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {selectedBlog.tags.map((tag: string, index: number) => (
                      <span key={index} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Views</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedBlog.views.toLocaleString()}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Likes</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedBlog.likes}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Author</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedBlog.author}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Blog Modal */}
      {(showCreateBlogModal || showEditBlogModal) && (
        <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-6xl max-h-[90vh] shadow-xl rounded-lg bg-white flex flex-col">
            {/* Fixed Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-200 flex-shrink-0">
              <h3 className="text-lg font-medium text-gray-900">
                {showCreateBlogModal ? 'Create New Blog Post' : 'Edit Blog Post'}
              </h3>
              <button
                onClick={() => {
                  setShowCreateBlogModal(false);
                  setShowEditBlogModal(false);
                  setNewBlog({
                    title: '',
                    slug: '',
                    excerpt: '',
                    content: '',
                    metaTitle: '',
                    metaDescription: '',
                    metaKeywords: '',
                    category: '',
                    tags: '',
                    status: 'draft' as 'draft' | 'published' | 'archived',
                    featuredImage: '',
                    author: '',
                    publishedAt: ''
                  });
                  setShowValidation(false);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors duration-150"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-6">
                {/* Basic Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newBlog.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        showValidation && !newBlog.title.trim() ? 'border-red-300 focus:ring-red-500' : 'border-gray-300 focus:ring-indigo-500'
                      }`}
                      placeholder="Enter blog title"
                    />
                    {showValidation && !newBlog.title.trim() && (
                      <p className="mt-1 text-sm text-red-600">Title is required</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Slug <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newBlog.slug}
                      onChange={(e) => setNewBlog(prev => ({ ...prev, slug: e.target.value }))}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        showValidation && !newBlog.slug.trim() ? 'border-red-300 focus:ring-red-500' : 'border-gray-300 focus:ring-indigo-500'
                      }`}
                      placeholder="blog-post-slug"
                    />
                    {showValidation && !newBlog.slug.trim() && (
                      <p className="mt-1 text-sm text-red-600">Slug is required</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Excerpt</label>
                  <textarea
                    value={newBlog.excerpt}
                    onChange={(e) => setNewBlog(prev => ({ ...prev, excerpt: e.target.value }))}
                    rows={3}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Brief description of the blog post"
                  />
                </div>

                {/* Rich Text Editor */}
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Content <span className="text-red-500">*</span>
                  </label>
                  <div className="mt-1">
                    <div className={`border rounded-md overflow-hidden ${
                      showValidation && !newBlog.content.trim() ? 'border-red-300' : 'border-gray-300'
                    }`}>
                      <ReactQuill
                        value={newBlog.content}
                        onChange={(content) => setNewBlog(prev => ({ ...prev, content }))}
                        modules={{
                          toolbar: [
                            [{ 'header': [1, 2, 3, false] }],
                            ['bold', 'italic', 'underline', 'strike'],
                            [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                            [{ 'color': [] }, { 'background': [] }],
                            [{ 'align': [] }],
                            ['link', 'image'],
                            ['clean']
                          ],
                        }}
                        formats={[
                          'header', 'bold', 'italic', 'underline', 'strike',
                          'list', 'bullet', 'color', 'background', 'align',
                          'link', 'image'
                        ]}
                        placeholder="Write your blog content here..."
                        style={{ 
                          minHeight: '400px'
                        }}
                        className="[&_.ql-editor]:min-h-[350px] [&_.ql-editor]:text-sm [&_.ql-editor]:leading-relaxed [&_.ql-toolbar]:border-gray-300 [&_.ql-container]:border-gray-300"
                      />
                    </div>
                    {showValidation && !newBlog.content.trim() && (
                      <p className="mt-1 text-sm text-red-600">Content is required</p>
                    )}
                  </div>
                </div>

                {/* SEO Section */}
                <div className="border-t pt-6">
                  <h4 className="text-lg font-medium text-gray-900 mb-4">SEO Settings</h4>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Meta Title</label>
                      <input
                        type="text"
                        value={newBlog.metaTitle}
                        onChange={(e) => setNewBlog(prev => ({ ...prev, metaTitle: e.target.value }))}
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="SEO optimized title"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Meta Description</label>
                      <textarea
                        value={newBlog.metaDescription}
                        onChange={(e) => setNewBlog(prev => ({ ...prev, metaDescription: e.target.value }))}
                        rows={3}
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="SEO description (150-160 characters)"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Meta Keywords</label>
                      <input
                        type="text"
                        value={newBlog.metaKeywords}
                        onChange={(e) => setNewBlog(prev => ({ ...prev, metaKeywords: e.target.value }))}
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="keyword1, keyword2, keyword3"
                      />
                    </div>
                  </div>
                </div>

                {/* Additional Settings */}
                <div className="border-t pt-6">
                  <h4 className="text-lg font-medium text-gray-900 mb-4">Additional Settings</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Category <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={newBlog.category}
                        onChange={(e) => setNewBlog(prev => ({ ...prev, category: e.target.value }))}
                        className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                          showValidation && !newBlog.category ? 'border-red-300 focus:ring-red-500' : 'border-gray-300 focus:ring-indigo-500'
                        }`}
                      >
                        <option value="">Select category</option>
                        {categories.slice(1).map(category => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                      {showValidation && !newBlog.category && (
                        <p className="mt-1 text-sm text-red-600">Category is required</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Status</label>
                      <select
                        value={newBlog.status}
                        onChange={(e) => setNewBlog(prev => ({ ...prev, status: e.target.value as any }))}
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700">Tags</label>
                    <input
                      type="text"
                      value={newBlog.tags}
                      onChange={(e) => setNewBlog(prev => ({ ...prev, tags: e.target.value }))}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="tag1, tag2, tag3"
                    />
                  </div>

                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700">Featured Image URL</label>
                    <input
                      type="url"
                      value={newBlog.featuredImage}
                      onChange={(e) => setNewBlog(prev => ({ ...prev, featuredImage: e.target.value }))}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        newBlog.featuredImage && !isValidUrl(newBlog.featuredImage) 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-indigo-500'
                      }`}
                      placeholder="https://example.com/image.jpg"
                    />
                    {newBlog.featuredImage && !isValidUrl(newBlog.featuredImage) && (
                      <p className="mt-1 text-sm text-red-600">Please enter a valid URL</p>
                    )}
                  </div>

                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700">Author</label>
                    <input
                      type="text"
                      value={newBlog.author}
                      onChange={(e) => setNewBlog(prev => ({ ...prev, author: e.target.value }))}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="Author name"
                    />
                  </div>
                </div>

                {/* Preview */}
                {newBlog.content && (
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-medium text-gray-900 mb-4">Preview</h4>
                    <div className="border rounded-lg p-4 bg-gray-50">
                      <div 
                        className="prose max-w-none"
                        dangerouslySetInnerHTML={{ __html: newBlog.content }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="flex justify-end space-x-3 p-6 border-t border-gray-200 flex-shrink-0 bg-gray-50">
              <button
                onClick={() => {
                  setShowCreateBlogModal(false);
                  setShowEditBlogModal(false);
                }}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveBlog}
                disabled={
                  isSaving ||
                  !newBlog.title.trim() || 
                  !newBlog.slug.trim() || 
                  !newBlog.content.trim() || 
                  !newBlog.category.trim() ||
                  !!(newBlog.featuredImage  && newBlog.featuredImage.trim() !== '' && !isValidUrl(newBlog.featuredImage)
                )
                }
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 mr-2 border-b-2 border-white"></div>
                    {showCreateBlogModal ? 'Creating...' : 'Updating...'}
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    {showCreateBlogModal ? 'Create Blog Post' : 'Update Blog Post'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm w-full">
          <div className={`rounded-md shadow-lg p-4 ${
            toast.type === 'success' 
              ? 'bg-green-50 border border-green-200' 
              : 'bg-red-50 border border-red-200'
          }`}>
            <div className="flex">
              <div className="flex-shrink-0">
                {toast.type === 'success' ? (
                  <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
              <div className="ml-3">
                <p className={`text-sm font-medium ${
                  toast.type === 'success' ? 'text-green-800' : 'text-red-800'
                }`}>
                  {toast.message}
                </p>
              </div>
              <div className="ml-auto pl-3">
                <div className="-mx-1.5 -my-1.5">
                  <button
                    onClick={() => setToast(null)}
                    className={`inline-flex rounded-md p-1.5 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                      toast.type === 'success'
                        ? 'text-green-500 hover:bg-green-100 focus:ring-green-600'
                        : 'text-red-500 hover:bg-red-100 focus:ring-red-600'
                    }`}
                  >
                    <span className="sr-only">Dismiss</span>
                    <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// System Administration Component
const SystemAdministration: React.FC = () => {
  const [systemHealth, setSystemHealth] = useState({
    server: 'healthy',
    database: 'healthy',
    api: 'healthy',
    redis: 'healthy',
  });

  const [performanceMetrics, setPerformanceMetrics] = useState({
    avgResponseTime: 120,
    errorRate: 0.02,
    uptime: 99.9,
    activeConnections: 156,
  });

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [featureFlags, setFeatureFlags] = useState({
    newDashboard: true,
    advancedAnalytics: false,
    betaFeatures: false,
    maintenanceMode: false,
  });

  const [announcements, setAnnouncements] = useState([
    { id: 1, title: 'System Maintenance', message: 'Scheduled maintenance on Dec 15th', date: '2024-12-10', status: 'active' },
    { id: 2, title: 'New Features', message: 'Advanced analytics now available', date: '2024-12-08', status: 'draft' }
  ]);

  return (
    <div className="space-y-6">
      {/* System Health */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">System Health</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-gray-600">Server Status</p>
                <div className="flex items-center mt-1">
                  <div className={`w-2 h-2 rounded-full mr-2 ${
                    systemHealth.server === 'healthy' ? 'bg-green-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-sm text-gray-900 capitalize">{systemHealth.server}</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-gray-600">Database</p>
                <div className="flex items-center mt-1">
                  <div className={`w-2 h-2 rounded-full mr-2 ${
                    systemHealth.database === 'healthy' ? 'bg-green-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-sm text-gray-900 capitalize">{systemHealth.database}</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-gray-600">API Health</p>
                <div className="flex items-center mt-1">
                  <div className={`w-2 h-2 rounded-full mr-2 ${
                    systemHealth.api === 'healthy' ? 'bg-green-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-sm text-gray-900 capitalize">{systemHealth.api}</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-gray-600">Redis Cache</p>
                <div className="flex items-center mt-1">
                  <div className={`w-2 h-2 rounded-full mr-2 ${
                    systemHealth.redis === 'healthy' ? 'bg-green-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-sm text-gray-900 capitalize">{systemHealth.redis}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Performance Metrics</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{performanceMetrics.avgResponseTime}ms</p>
              <p className="text-sm text-gray-600">Avg Response Time</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{(performanceMetrics.errorRate * 100).toFixed(2)}%</p>
              <p className="text-sm text-gray-600">Error Rate</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{performanceMetrics.uptime}%</p>
              <p className="text-sm text-gray-600">Uptime</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{performanceMetrics.activeConnections}</p>
              <p className="text-sm text-gray-600">Active Connections</p>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Flags */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Feature Flags</h3>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {Object.entries(featureFlags).map(([flag, enabled]) => (
              <div key={flag} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900 capitalize">
                    {flag.replace(/([A-Z])/g, ' $1').trim()}
                  </p>
                  <p className="text-sm text-gray-500">
                    {enabled ? 'Enabled for all tenants' : 'Disabled'}
                  </p>
                </div>
                <button
                  onClick={() => setFeatureFlags(prev => ({ ...prev, [flag]: !enabled }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    enabled ? 'bg-indigo-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Maintenance Mode */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Maintenance Mode</h3>
        </div>
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">System Maintenance</p>
              <p className="text-sm text-gray-500">
                {maintenanceMode ? 'System is in maintenance mode' : 'System is operational'}
              </p>
            </div>
            <button
              onClick={() => setMaintenanceMode(!maintenanceMode)}
              className={`px-4 py-2 rounded-md text-sm font-medium ${
                maintenanceMode
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              {maintenanceMode ? 'Exit Maintenance' : 'Enter Maintenance'}
            </button>
          </div>
        </div>
      </div>

      {/* Announcements */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">Announcements</h3>
            <button className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 text-sm">
              New Announcement
            </button>
          </div>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {announcements.map((announcement) => (
              <div key={announcement.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium text-gray-900">{announcement.title}</h4>
                    <p className="text-sm text-gray-500 mt-1">{announcement.message}</p>
                    <p className="text-xs text-gray-400 mt-1">{announcement.date}</p>
                  </div>
                  <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                    announcement.status === 'active' 
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {announcement.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
};

const SuperAdminDashboard: React.FC = () => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [showTenantDetails, setShowTenantDetails] = useState(false);
  const [showEditPlanModal, setShowEditPlanModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [newPlan, setNewPlan] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeTab, setActiveTab] = useState<TabType>('tenants');


  // Fetch all tenants
  const { data: tenants, isLoading: tenantsLoading, error: tenantsError, refetch: refetchTenants } = useQuery({
    queryKey: ['super-admin', 'tenants', searchTerm, statusFilter, planFilter, currentPage, pageSize],
    queryFn: () => superAdminService.getAllTenants(
      { page: currentPage, limit: pageSize },
      { search: searchTerm, status: statusFilter !== 'all' ? statusFilter : undefined, plan: planFilter !== 'all' ? planFilter : undefined }
    ),
  });

  // Fetch super admin stats
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['super-admin', 'stats'],
    queryFn: () => superAdminService.getSuperAdminStats(),
  });


  // Fetch tenant details
  const { data: tenantDetails, isLoading: tenantDetailsLoading } = useQuery({
    queryKey: ['super-admin', 'tenant-details', selectedTenant?.id],
    queryFn: () => selectedTenant ? superAdminService.getTenantDetails(selectedTenant.id) : null,
    enabled: !!selectedTenant,
  });

  const filteredTenants = tenants?.tenants || [];

  const handleViewTenant = (tenant: Tenant) => {
    setSelectedTenant(tenant);
    setShowTenantDetails(true);
  };

  const handleCloseTenantDetails = () => {
    setSelectedTenant(null);
    setShowTenantDetails(false);
  };

  const handleRefreshToken = async () => {
    await logout();
    navigate('/login');
  };

  const handleEditPlan = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setNewPlan(tenant.plan);
    setReason('');
    setShowEditPlanModal(true);
  };

  const handleCloseEditPlanModal = () => {
    setShowEditPlanModal(false);
    setEditingTenant(null);
    setNewPlan('');
    setReason('');
  };

  const handleUpdatePlan = async () => {
    if (!editingTenant || !newPlan) return;

    try {
      await superAdminService.updateTenantPlan(editingTenant.id, newPlan, reason);
      // Refresh the tenants list
      refetchTenants();
      handleCloseEditPlanModal();
    } catch (error) {
      console.error('Failed to update tenant plan:', error);
      // You could add a toast notification here
    }
  };

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, planFilter]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <button
                  onClick={() => navigate(-1)}
                  className="mr-4 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
                  title="Go back"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Super Admin Dashboard</h1>
                  <p className="mt-1 text-sm text-gray-500">
                    Manage all tenants, subscriptions, and platform statistics
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => refetchTenants()}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <ChartBarIcon className="h-4 w-4 mr-2" />
                  Refresh
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
  
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Tabs */}
        <div className="mb-8">
          <nav className="flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('tenants')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'tenants'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Tenants Management
            </button>
            {/* Temporarily hidden - System Administration */}
            {/* <button
              onClick={() => setActiveTab('system')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'system'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              System Administration
            </button> */}
            <button
              onClick={() => setActiveTab('newsletter')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'newsletter'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Newsletter Management
            </button>
            <button
              onClick={() => setActiveTab('blogs')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'blogs'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Blogs Management
            </button>
          </nav>
        </div>
  
        {/* Tenants Management Tab */}
        {activeTab === 'tenants' && (
          <>
            {/* Stats Overview - Only in Tenants Management */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <BuildingOfficeIcon className="h-6 w-6 text-gray-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Tenants</dt>
                        <dd className="text-lg font-medium text-gray-900">
                          {statsLoading ? (
                            <div className="animate-pulse bg-gray-200 h-6 w-16 rounded" />
                          ) : (
                            stats?.totalTenants || 0
                          )}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <UsersIcon className="h-6 w-6 text-green-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Active Tenants</dt>
                        <dd className="text-lg font-medium text-gray-900">
                          {statsLoading ? (
                            <div className="animate-pulse bg-gray-200 h-6 w-16 rounded" />
                          ) : (
                            stats?.activeTenants || 0
                          )}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <CreditCardIcon className="h-6 w-6 text-blue-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Revenue</dt>
                        <dd className="text-lg font-medium text-gray-900">
                          {statsLoading ? (
                            <div className="animate-pulse bg-gray-200 h-6 w-20 rounded" />
                          ) : stats && typeof stats.totalRevenue === 'number' ? (
                            `$${stats.totalRevenue.toLocaleString()}`
                          ) : (
                            '$0'
                          )}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <ChartBarIcon className="h-6 w-6 text-purple-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Notifications Sent</dt>
                        <dd className="text-lg font-medium text-gray-900">
                          {statsLoading ? (
                            <div className="animate-pulse bg-gray-200 h-6 w-20 rounded" />
                          ) : (
                            stats?.totalNotificationsSent?.toLocaleString() || 0
                          )}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white shadow rounded-lg mb-6">
              <div className="px-6 py-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Search Tenants
                    </label>
                    <div className="relative">
                      <MagnifyingGlassIcon className="h-5 w-5 absolute left-3 top-3 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search by name or slug..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 pr-3 py-2 border border-gray-300 rounded-md w-full focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status
                    </label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Plan
                    </label>
                    <select
                      value={planFilter}
                      onChange={(e) => setPlanFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="all">All Plans</option>
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                      <option value="enterprise">Enterprise</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
  
            {/* Tenants Table */}
            <div className="bg-white shadow overflow-hidden sm:rounded-md">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-medium text-gray-900">All Tenants</h3>
                <p className="mt-1 text-sm text-gray-500">{filteredTenants.length} tenant(s) found</p>
              </div>
  
              <div className="overflow-x-auto">
                {tenantsLoading ? (
                  <div className="p-8">
                    <div className="animate-pulse space-y-4">
                      {[...Array(5)].map((_, i) => (
                        <div key={i} className="flex space-x-4">
                          <div className="flex-1 space-y-2 py-1">
                            <div className="h-4 bg-gray-200 rounded w-3/4" />
                            <div className="h-3 bg-gray-200 rounded w-1/2" />
                          </div>
                          <div className="h-4 bg-gray-200 rounded w-16" />
                          <div className="h-4 bg-gray-200 rounded w-16" />
                          <div className="h-4 bg-gray-200 rounded w-20" />
                          <div className="h-4 bg-gray-200 rounded w-12" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Tenant
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Plan
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Created
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredTenants.map((tenant: Tenant) => (
                        <tr key={tenant.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-10 w-10">
                                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center">
                                  <BuildingOfficeIcon className="h-6 w-6 text-indigo-600" />
                                </div>
                              </div>
                              <div className="ml-4">
                                <div className="text-sm font-medium text-gray-900">{tenant.name}</div>
                                <div className="text-sm text-gray-500">@{tenant.slug}</div>
                              </div>
                            </div>
                          </td>
  
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                tenant.status === 'active'
                                  ? 'bg-green-100 text-green-800'
                                  : tenant.status === 'inactive'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {tenant.status}
                            </span>
                          </td>
  
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                tenant.plan === 'enterprise'
                                  ? 'bg-purple-100 text-purple-800'
                                  : tenant.plan === 'pro'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {tenant.plan}
                            </span>
                          </td>
  
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(tenant.createdAt).toLocaleDateString()}
                          </td>
  
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleViewTenant(tenant)}
                                className="text-indigo-600 hover:text-indigo-900"
                              >
                                <EyeIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleEditPlan(tenant)}
                                className="text-gray-600 hover:text-gray-900"
                                title="Edit Plan"
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
  
            {/* Pagination Controls */}
            {tenants && tenants.totalPages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(Math.min(tenants.totalPages, currentPage + 1))}
                    disabled={currentPage === tenants.totalPages}
                    className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
  
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span> to{' '}
                      <span className="font-medium">{Math.min(currentPage * pageSize, tenants.total)}</span> of{' '}
                      <span className="font-medium">{tenants.total}</span> results
                    </p>
                  </div>
  
                  <div className="flex items-center space-x-2">
                    <label className="text-sm text-gray-700">Show:</label>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
  
                    <div className="flex space-x-1">
                      <button
                        onClick={() => setCurrentPage(1)}
                        disabled={currentPage === 1}
                        className="px-3 py-1 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        First
                      </button>
                      <button
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                        className="px-3 py-1 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Previous
                      </button>
                      <span className="px-3 py-1 text-sm text-gray-700">
                        Page {currentPage} of {tenants.totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage(Math.min(tenants.totalPages, currentPage + 1))}
                        disabled={currentPage === tenants.totalPages}
                        className="px-3 py-1 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Next
                      </button>
                      <button
                        onClick={() => setCurrentPage(tenants.totalPages)}
                        disabled={currentPage === tenants.totalPages}
                        className="px-3 py-1 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Last
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
  
        {/* System Administration Tab */}
        {/* Temporarily hidden - System Administration */}
        {/* {activeTab === 'system' && <SystemAdministration />} */}


        {/* Newsletter Management Tab */}
        {activeTab === 'newsletter' && <NewsletterManagement />}

        {/* Blogs Management Tab */}
        {activeTab === 'blogs' && <BlogsManagement />}
  
        {/* Tenant Details Modal */}
        {showTenantDetails && selectedTenant && (
          <TenantDetailsModal
            tenant={selectedTenant}
            tenantDetails={tenantDetails || null}
            isLoading={tenantDetailsLoading}
            onClose={handleCloseTenantDetails}
          />
        )}
  
        {/* Edit Plan Modal */}
        {showEditPlanModal && editingTenant && (
          <EditPlanModal
            tenant={editingTenant}
            newPlan={newPlan}
            setNewPlan={setNewPlan}
            reason={reason}
            setReason={setReason}
            onUpdate={handleUpdatePlan}
            onClose={handleCloseEditPlanModal}
          />
        )}
      </div>
    </div>
  );  
  
};

export default SuperAdminDashboard;