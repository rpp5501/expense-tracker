import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { useAuth } from '../contexts/AuthContext';
import { Receipt, ExpenseAnalytics, DashboardFilters } from '../types';
import { apiService } from '../services/api';
import { formatCurrency, getErrorMessage } from '../utils';
import DashboardLayout from '../components/DashboardLayout';
import ReceiptUpload from '../components/ReceiptUpload';
import ReceiptList from '../components/ReceiptList';
import AnalyticsOverview from '../components/AnalyticsOverview';
import LoadingSpinner from '../components/LoadingSpinner';

const DashboardContainer = styled.div`
  min-height: 100vh;
  background: #f9fafb;
`;

const ContentArea = styled.div`
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
`;

const WelcomeHeader = styled.div`
  margin-bottom: 2rem;
`;

const WelcomeTitle = styled.h1`
  font-size: 2rem;
  font-weight: bold;
  color: #1f2937;
  margin: 0 0 0.5rem 0;
`;

const WelcomeSubtitle = styled.p`
  color: #6b7280;
  margin: 0;
  font-size: 1rem;
`;

const DashboardGrid = styled.div`
  display: grid;
  gap: 2rem;
  
  @media (min-width: 768px) {
    grid-template-columns: 1fr 1fr;
  }
  
  @media (min-width: 1024px) {
    grid-template-columns: 1fr 1fr 1fr;
  }
`;

const Section = styled.div`
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
  padding: 1.5rem;
`;

const SectionTitle = styled.h2`
  font-size: 1.25rem;
  font-weight: 600;
  color: #1f2937;
  margin: 0 0 1rem 0;
`;

const QuickStats = styled.div`
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  margin-bottom: 2rem;
`;

const StatCard = styled.div`
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
  text-align: center;
`;

const StatValue = styled.div`
  font-size: 1.875rem;
  font-weight: bold;
  color: #1f2937;
  margin-bottom: 0.5rem;
`;

const StatLabel = styled.div`
  color: #6b7280;
  font-size: 0.875rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const ErrorMessage = styled.div`
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
`;

const Dashboard: React.FC = () => {
  const { state } = useAuth();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [analytics, setAnalytics] = useState<ExpenseAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [filters, setFilters] = useState<DashboardFilters>({});

  // Load initial data
  useEffect(() => {
    loadDashboardData();
  }, [filters]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError('');

      // Load receipts and analytics in parallel
      const [receiptsResponse, analyticsResponse] = await Promise.all([
        apiService.getReceipts({
          limit: 10,
          ...filters,
        }),
        apiService.getAnalytics(filters),
      ]);

      if (receiptsResponse.success) {
        setReceipts(receiptsResponse.data.receipts);
      }

      if (analyticsResponse.success) {
        setAnalytics(analyticsResponse.data);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReceiptUploaded = (receipt: Receipt) => {
    setReceipts(prev => [receipt, ...prev.slice(0, 9)]);
    // Reload analytics to reflect new data
    loadDashboardData();
  };

  const handleReceiptUpdated = (updatedReceipt: Receipt) => {
    setReceipts(prev => 
      prev.map(receipt => 
        receipt._id === updatedReceipt._id ? updatedReceipt : receipt
      )
    );
    // Reload analytics to reflect updated data
    loadDashboardData();
  };

  const handleReceiptDeleted = (receiptId: string) => {
    setReceipts(prev => prev.filter(receipt => receipt._id !== receiptId));
    // Reload analytics to reflect deleted data
    loadDashboardData();
  };

  if (loading && !analytics) {
    return (
      <DashboardContainer>
        <LoadingSpinner text="Loading dashboard..." />
      </DashboardContainer>
    );
  }

  return (
    <DashboardLayout>
      <DashboardContainer>
        <ContentArea>
          <WelcomeHeader>
            <WelcomeTitle>
              Welcome back, {state.user?.name}!
            </WelcomeTitle>
            <WelcomeSubtitle>
              Here's an overview of your expenses
            </WelcomeSubtitle>
          </WelcomeHeader>

          {error && <ErrorMessage>{error}</ErrorMessage>}

          {/* Quick Stats */}
          {analytics && (
            <QuickStats>
              <StatCard>
                <StatValue>{analytics ? formatCurrency(analytics.totalExpenses) : formatCurrency(0)}</StatValue>
                <StatLabel>Total Expenses</StatLabel>
              </StatCard>
              <StatCard>
                <StatValue>{analytics ? formatCurrency(analytics.monthlyTotal) : formatCurrency(0)}</StatValue>
                <StatLabel>This Month</StatLabel>
              </StatCard>
              <StatCard>
                <StatValue>{receipts.length}</StatValue>
                <StatLabel>Recent Receipts</StatLabel>
              </StatCard>
              <StatCard>
                <StatValue>{analytics?.categoryBreakdown?.length || 0}</StatValue>
                <StatLabel>Categories</StatLabel>
              </StatCard>
            </QuickStats>
          )}

          {/* Main Dashboard Grid */}
          <DashboardGrid>
            {/* Receipt Upload */}
            <Section>
              <SectionTitle>Upload Receipt</SectionTitle>
              <ReceiptUpload onReceiptUploaded={handleReceiptUploaded} />
            </Section>

            {/* Analytics Overview */}
            {analytics && (
              <Section style={{ gridColumn: '1 / -1' }}>
                <SectionTitle>Expense Analytics</SectionTitle>
                <AnalyticsOverview analytics={analytics} />
              </Section>
            )}

            {/* Recent Receipts */}
            <Section style={{ gridColumn: '1 / -1' }}>
              <SectionTitle>Recent Receipts</SectionTitle>
              <ReceiptList
                receipts={receipts}
                onReceiptUpdated={handleReceiptUpdated}
                onReceiptDeleted={handleReceiptDeleted}
                loading={loading}
              />
            </Section>
          </DashboardGrid>
        </ContentArea>
      </DashboardContainer>
    </DashboardLayout>
  );
};

export default Dashboard;