import { useState, useCallback } from 'react';

interface ComposeNotificationData {
  title: string;
  message: string;
  channel?: string;
  data?: Record<string, any>;
  scheduledFor?: string;
  cronExpression?: string;
  status?: string;
  tags?: string[];
}

interface BatchNotificationResult {
  jobId: string;
  message: string;
  estimatedSubscribers: number;
}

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

export const useBatchNotification = (projectId: string) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [result, setResult] = useState<BatchNotificationResult | null>(null);

  const composeNotification = useCallback(async (data: ComposeNotificationData) => {
    setLoading(true);
    setError(null);
    setJobStatus(null);
    setResult(null);

    try {
      const response = await fetch(`/api/projects/${projectId}/notifications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to compose notification');
      }

      const batchResult = await response.json();
      setResult(batchResult);

      // If it's a batch job, start polling for status
      if (batchResult.jobId && batchResult.jobId !== 'direct') {
        await pollJobStatus(batchResult.jobId);
      }

      return batchResult;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const pollJobStatus = useCallback(async (jobId: string) => {
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/projects/${projectId}/notifications/job/${jobId}/status`);
        if (!response.ok) {
          throw new Error('Failed to fetch job status');
        }

        const status = await response.json();
        setJobStatus(status);

        // Stop polling if job is completed or failed
        if (['completed', 'failed'].includes(status.status)) {
          clearInterval(pollInterval);
        }
      } catch (err) {
        console.error('Error polling job status:', err);
        clearInterval(pollInterval);
      }
    }, 2000); // Poll every 2 seconds

    // Initial fetch
    try {
      const response = await fetch(`/api/projects/${projectId}/notifications/job/${jobId}/status`);
      if (response.ok) {
        const status = await response.json();
        setJobStatus(status);
      }
    } catch (err) {
      console.error('Error fetching initial job status:', err);
    }

    return () => clearInterval(pollInterval);
  }, [projectId]);

  const getJobStatus = useCallback(async (jobId: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/notifications/job/${jobId}/status`);
      if (!response.ok) {
        throw new Error('Failed to fetch job status');
      }
      const status = await response.json();
      setJobStatus(status);
      return status;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      throw err;
    }
  }, [projectId]);

  const reset = useCallback(() => {
    setLoading(false);
    setError(null);
    setJobStatus(null);
    setResult(null);
  }, []);

  return {
    loading,
    error,
    jobStatus,
    result,
    composeNotification,
    getJobStatus,
    reset,
  };
}; 