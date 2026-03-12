import React, { useState, useEffect } from 'react';
import { Card, Progress, Alert, Button, Badge, Spinner } from './ui';

interface JobStatus {
  id: string;
  status: string;
  progress: number;
  result?: {
    totalProcessed: number;
    successCount: number;
    errorCount: number;
    processingDuration: number;
  };
  error?: string;
  createdAt: string;
  processedAt?: string;
  failedAt?: string;
}

interface BatchNotificationStatusProps {
  jobId: string;
  projectId: string;
  onComplete?: (result: any) => void;
  onError?: (error: string) => void;
}

export const BatchNotificationStatus: React.FC<BatchNotificationStatusProps> = ({
  jobId,
  projectId,
  onComplete,
  onError,
}) => {
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJobStatus = async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}/notifications/job/${jobId}/status`);
      if (!response.ok) {
        throw new Error('Failed to fetch job status');
      }
      const status = await response.json();
      setJobStatus(status);
      setError(null);

      // Call callbacks based on status
      if (status.status === 'completed' && status.result) {
        onComplete?.(status.result);
      } else if (status.status === 'failed' && status.error) {
        onError?.(status.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      onError?.(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobStatus();
    
    // Poll for status updates every 2 seconds if job is still active
    const interval = setInterval(() => {
      if (jobStatus && ['active', 'waiting'].includes(jobStatus.status)) {
        fetchJobStatus();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [jobId, projectId]);

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center space-x-2">
          <Spinner size="sm" />
          <span>Loading job status...</span>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <Alert variant="destructive">
          <div className="flex items-center justify-between">
            <span>Error loading job status: {error}</span>
            <Button variant="outline" size="sm" onClick={fetchJobStatus}>
              Retry
            </Button>
          </div>
        </Alert>
      </Card>
    );
  }

  if (!jobStatus) {
    return (
      <Card className="p-6">
        <Alert>
          <span>Job not found or has been removed.</span>
        </Alert>
      </Card>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'success';
      case 'failed':
        return 'destructive';
      case 'active':
        return 'default';
      case 'waiting':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Completed';
      case 'failed':
        return 'Failed';
      case 'active':
        return 'Processing';
      case 'waiting':
        return 'Queued';
      default:
        return status;
    }
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Batch Notification Status</h3>
          <Badge variant={getStatusColor(jobStatus.status)}>
            {getStatusText(jobStatus.status)}
          </Badge>
        </div>

        {jobStatus.status === 'active' && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Progress</span>
              <span>{jobStatus.progress}%</span>
            </div>
            <Progress value={jobStatus.progress} className="w-full" />
          </div>
        )}

        {jobStatus.result && (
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
        )}

        {jobStatus.error && (
          <Alert variant="destructive">
            <span>Error: {jobStatus.error}</span>
          </Alert>
        )}

        <div className="text-xs text-muted-foreground">
          <div>Created: {new Date(jobStatus.createdAt).toLocaleString()}</div>
          {jobStatus.processedAt && (
            <div>Processed: {new Date(jobStatus.processedAt).toLocaleString()}</div>
          )}
          {jobStatus.failedAt && (
            <div>Failed: {new Date(jobStatus.failedAt).toLocaleString()}</div>
          )}
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" size="sm" onClick={fetchJobStatus}>
            Refresh
          </Button>
        </div>
      </div>
    </Card>
  );
}; 