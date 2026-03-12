import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

export interface PlanStatus {
  isPro: boolean;
  planName: string;
  features: string[];
  limits: {
    campaigns: number;
    subscribers: number;
    notifications: number;
  };
}

export function usePlanStatus() {
  const [planStatus, setPlanStatus] = useState<PlanStatus>({
    isPro: false,
    planName: 'Free',
    features: ['Basic Analytics', 'Limited Campaigns', 'Community Support'],
    limits: {
      campaigns: 5,
      subscribers: 1000,
      notifications: 10000
    }
  });
  const [loading, setLoading] = useState(true);
  const { currentUser } = useAuth();

  useEffect(() => {
    // Simulate API call to get user's plan status
    const fetchPlanStatus = async () => {
      try {
        setLoading(true);
        
        // Mock data - replace with actual API call
        // const response = await subscriptionService.getPlanStatus();
        
        // For now, simulate checking user's plan
        const mockPlanStatus: PlanStatus = {
          isPro: currentUser?.email?.includes('pro') || false, // Simple check for demo
          planName: currentUser?.email?.includes('pro') ? 'Pro' : 'Free',
          features: currentUser?.email?.includes('pro') 
            ? ['Unlimited Campaigns', 'Advanced Analytics', 'Priority Support', 'Custom Domains']
            : ['Basic Analytics', 'Limited Campaigns', 'Community Support'],
          limits: currentUser?.email?.includes('pro')
            ? {
                campaigns: -1, // Unlimited
                subscribers: -1, // Unlimited
                notifications: -1 // Unlimited
              }
            : {
                campaigns: 5,
                subscribers: 1000,
                notifications: 10000
              }
        };
        
        setPlanStatus(mockPlanStatus);
      } catch (error) {
        console.error('Failed to fetch plan status:', error);
      } finally {
        setLoading(false);
      }
    };

    if (currentUser) {
      fetchPlanStatus();
    }
  }, [currentUser]);

  return { planStatus, loading };
}
