import React, { useState } from 'react';
import { Card, Button, Input, Textarea, Select, Alert, Badge, Progress } from './ui';
import { useBatchNotification } from '../hooks/useBatchNotification';
import { BatchNotificationStatus } from './BatchNotificationStatus';

interface BatchNotificationComposerProps {
  projectId: string;
  onSuccess?: (result: any) => void;
}

export const BatchNotificationComposer: React.FC<BatchNotificationComposerProps> = ({
  projectId,
  onSuccess,
}) => {
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    channel: 'WEB_PUSH',
    status: 'ACTIVE',
    tags: '',
  });

  const {
    loading,
    error,
    jobStatus,
    result,
    composeNotification,
    reset,
  } = useBatchNotification(projectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.message) {
      return;
    }

    try {
      const notificationData = {
        title: formData.title,
        message: formData.message,
        channel: formData.channel,
        status: formData.status,
        tags: formData.tags ? formData.tags.split(',').map(tag => tag.trim()) : undefined,
      };

      const result = await composeNotification(notificationData);
      onSuccess?.(result);
    } catch (err) {
      console.error('Failed to compose notification:', err);
    }
  };

  const handleReset = () => {
    reset();
    setFormData({
      title: '',
      message: '',
      channel: 'WEB_PUSH',
      status: 'ACTIVE',
      tags: '',
    });
  };

  const getStatusBadge = () => {
    if (!result && !jobStatus) return null;

    if (result?.jobId === 'direct') {
      return <Badge variant="success">Direct Processing</Badge>;
    }

    if (jobStatus) {
      switch (jobStatus.status) {
        case 'completed':
          return <Badge variant="success">Completed</Badge>;
        case 'failed':
          return <Badge variant="destructive">Failed</Badge>;
        case 'active':
          return <Badge variant="default">Processing</Badge>;
        case 'waiting':
          return <Badge variant="secondary">Queued</Badge>;
        default:
          return <Badge variant="outline">{jobStatus.status}</Badge>;
      }
    }

    return <Badge variant="secondary">Queued</Badge>;
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Compose Batch Notification</h2>
            {getStatusBadge()}
          </div>

          {error && (
            <Alert variant="destructive">
              <span>{error}</span>
            </Alert>
          )}

          {result && (
            <Alert>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{result.message}</span>
                  {result.jobId !== 'direct' && (
                    <span className="text-sm text-muted-foreground">
                      Job ID: {result.jobId}
                    </span>
                  )}
                </div>
                <div className="text-sm text-muted-foreground">
                  Estimated subscribers: {result.estimatedSubscribers.toLocaleString()}
                </div>
              </div>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Title</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Notification title"
                required
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Message</label>
              <Textarea
                value={formData.message}
                onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                placeholder="Notification message"
                required
                disabled={loading}
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Channel</label>
                <Select
                  value={formData.channel}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, channel: value }))}
                  disabled={loading}
                >
                  <option value="WEB_PUSH">Web Push</option>
                  <option value="PUSH">Push</option>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Subscriber Status</label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
                  disabled={loading}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </Select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Tags (comma-separated)</label>
              <Input
                value={formData.tags}
                onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                placeholder="tag1, tag2, tag3"
                disabled={loading}
              />
            </div>

            <div className="flex space-x-2">
              <Button type="submit" disabled={loading || !formData.title || !formData.message}>
                {loading ? 'Composing...' : 'Compose Notification'}
              </Button>
              {(result || jobStatus) && (
                <Button type="button" variant="outline" onClick={handleReset}>
                  Reset
                </Button>
              )}
            </div>
          </form>
        </div>
      </Card>

      {/* Job Status Display */}
      {result?.jobId && result.jobId !== 'direct' && (
        <BatchNotificationStatus
          jobId={result.jobId}
          projectId={projectId}
          onComplete={(result) => {
            console.log('Batch notification completed:', result);
            onSuccess?.(result);
          }}
          onError={(error) => {
            console.error('Batch notification failed:', error);
          }}
        />
      )}

      {/* Processing Progress */}
      {jobStatus?.status === 'active' && (
        <Card className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Processing Progress</h3>
              <span className="text-sm text-muted-foreground">
                {jobStatus.progress}% Complete
              </span>
            </div>
            <Progress value={jobStatus.progress} className="w-full" />
            <div className="text-sm text-muted-foreground">
              Processing subscribers in batches of 100...
            </div>
          </div>
        </Card>
      )}

      {/* Results Summary */}
      {jobStatus?.result && (
        <Card className="p-6">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Processing Results</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">Total Processed:</span>
                <span className="ml-2">{jobStatus.result.totalProcessed.toLocaleString()}</span>
              </div>
              <div>
                <span className="font-medium">Successful:</span>
                <span className="ml-2 text-green-600">{jobStatus.result.successCount.toLocaleString()}</span>
              </div>
              <div>
                <span className="font-medium">Failed:</span>
                <span className="ml-2 text-red-600">{jobStatus.result.errorCount.toLocaleString()}</span>
              </div>
              <div>
                <span className="font-medium">Duration:</span>
                <span className="ml-2">{jobStatus.result.processingDuration}s</span>
              </div>
            </div>
            <div className="text-sm text-muted-foreground">
              Success Rate: {((jobStatus.result.successCount / jobStatus.result.totalProcessed) * 100).toFixed(1)}%
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}; 