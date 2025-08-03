import React, { useState } from 'react';
import styled from 'styled-components';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { ExpenseAnalytics } from '../types';
import { formatCurrency, getChartColors, formatDate } from '../utils';
import { TrendingUp, TrendingDown, Calendar, DollarSign, BarChart3 } from 'lucide-react';

const AnalyticsContainer = styled.div`
  width: 100%;
`;

const AnalyticsGrid = styled.div`
  display: grid;
  gap: 1.5rem;
  
  @media (min-width: 768px) {
    grid-template-columns: 1fr 1fr;
  }
  
  @media (min-width: 1024px) {
    grid-template-columns: 2fr 1fr;
  }
`;

const ChartCard = styled.div`
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 1.5rem;
`;

const ChartHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
`;

const ChartTitle = styled.h3`
  font-size: 1.125rem;
  font-weight: 600;
  color: #1f2937;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

const ChartPeriod = styled.div`
  display: flex;
  gap: 0.5rem;
`;

const PeriodButton = styled.button<{ $active: boolean }>`
  padding: 0.25rem 0.75rem;
  border: 1px solid ${props => props.$active ? '#3b82f6' : '#d1d5db'};
  background: ${props => props.$active ? '#3b82f6' : 'white'};
  color: ${props => props.$active ? 'white' : '#6b7280'};
  border-radius: 6px;
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: #3b82f6;
    color: ${props => props.$active ? 'white' : '#3b82f6'};
  }
`;

const ChartContent = styled.div`
  height: 300px;
  width: 100%;
`;

const StatsGrid = styled.div`
  display: grid;
  gap: 1rem;
  grid-template-columns: 1fr 1fr;
  margin-bottom: 1.5rem;
`;

const StatCard = styled.div`
  padding: 1rem;
  background: #f9fafb;
  border-radius: 8px;
  text-align: center;
`;

const StatValue = styled.div`
  font-size: 1.5rem;
  font-weight: bold;
  color: #1f2937;
  margin-bottom: 0.25rem;
`;

const StatLabel = styled.div`
  color: #6b7280;
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const TopMerchants = styled.div`
  margin-top: 1.5rem;
`;

const MerchantList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const MerchantItem = styled.div`
  display: flex;
  justify-content: between;
  align-items: center;
  padding: 0.75rem;
  background: #f9fafb;
  border-radius: 8px;
`;

const MerchantInfo = styled.div`
  flex: 1;
`;

const MerchantName = styled.div`
  font-weight: 500;
  color: #1f2937;
  font-size: 0.875rem;
`;

const MerchantStats = styled.div`
  color: #6b7280;
  font-size: 0.75rem;
`;

const MerchantAmount = styled.div`
  font-weight: 600;
  color: #1f2937;
  font-size: 0.875rem;
`;

const CustomTooltip = styled.div`
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 0.75rem;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
`;

const TooltipLabel = styled.div`
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 0.25rem;
`;

const TooltipValue = styled.div`
  color: #6b7280;
  font-size: 0.875rem;
`;

interface AnalyticsOverviewProps {
  analytics: ExpenseAnalytics;
}

const AnalyticsOverview: React.FC<AnalyticsOverviewProps> = ({ analytics }) => {
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month');

  const {
    totalExpenses,
    monthlyTotal,
    categoryBreakdown = [],
    monthlyTrends = [],
    topMerchants = [],
  } = analytics;

  // Prepare data for charts
  const pieChartData = categoryBreakdown.map((category, index) => ({
    name: category.category,
    value: category.amount,
    percentage: category.percentage,
    fill: getChartColors(categoryBreakdown.length)[index],
  }));

  const lineChartData = monthlyTrends.map(trend => ({
    month: `${trend.month} ${trend.year}`,
    amount: trend.amount,
    count: trend.count,
  }));

  const barChartData = categoryBreakdown.map((category, index) => ({
    category: category.category,
    amount: category.amount,
    count: category.count,
    fill: getChartColors(categoryBreakdown.length)[index],
  }));

  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <CustomTooltip>
          <TooltipLabel>{data.name}</TooltipLabel>
          <TooltipValue>
            Amount: {formatCurrency(data.value)}
            <br />
            Percentage: {data.percentage.toFixed(1)}%
          </TooltipValue>
        </CustomTooltip>
      );
    }
    return null;
  };

  const CustomBarTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <CustomTooltip>
          <TooltipLabel>{label}</TooltipLabel>
          <TooltipValue>
            Amount: {formatCurrency(payload[0].value)}
            <br />
            Transactions: {payload[0].payload.count}
          </TooltipValue>
        </CustomTooltip>
      );
    }
    return null;
  };

  const CustomLineTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <CustomTooltip>
          <TooltipLabel>{label}</TooltipLabel>
          <TooltipValue>
            Amount: {formatCurrency(payload[0].value)}
            <br />
            Transactions: {payload[1]?.value || 0}
          </TooltipValue>
        </CustomTooltip>
      );
    }
    return null;
  };

  return (
    <AnalyticsContainer>
      <StatsGrid>
        <StatCard>
          <StatValue>{formatCurrency(totalExpenses)}</StatValue>
          <StatLabel>Total Expenses</StatLabel>
        </StatCard>
        <StatCard>
          <StatValue>{formatCurrency(monthlyTotal)}</StatValue>
          <StatLabel>This Month</StatLabel>
        </StatCard>
      </StatsGrid>

      <AnalyticsGrid>
        {/* Spending Trends */}
        <ChartCard>
          <ChartHeader>
            <ChartTitle>
              <TrendingUp size={20} />
              Spending Trends
            </ChartTitle>
            <ChartPeriod>
              {['week', 'month', 'year'].map((period) => (
                <PeriodButton
                  key={period}
                  $active={selectedPeriod === period}
                  onClick={() => setSelectedPeriod(period as any)}
                >
                  {period}
                </PeriodButton>
              ))}
            </ChartPeriod>
          </ChartHeader>
          <ChartContent>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 12 }}
                  stroke="#6b7280"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  stroke="#6b7280"
                  tickFormatter={(value) => `$${value}`}
                />
                <Tooltip content={<CustomLineTooltip />} />
                <Line
                  type="monotone"
                  dataKey="amount"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6, stroke: '#3b82f6', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartContent>
        </ChartCard>

        {/* Category Breakdown */}
        <ChartCard>
          <ChartHeader>
            <ChartTitle>
              <DollarSign size={20} />
              Category Breakdown
            </ChartTitle>
          </ChartHeader>
          <ChartContent>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {pieChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
                <Legend 
                  formatter={(value) => value}
                  wrapperStyle={{ fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </ChartContent>
        </ChartCard>

        {/* Category Spending */}
        <ChartCard>
          <ChartHeader>
            <ChartTitle>
              <BarChart3 size={20} />
              Category Spending
            </ChartTitle>
          </ChartHeader>
          <ChartContent>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} layout="horizontal">
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  type="number" 
                  tick={{ fontSize: 12 }}
                  stroke="#6b7280"
                  tickFormatter={(value) => `$${value}`}
                />
                <YAxis 
                  type="category" 
                  dataKey="category" 
                  tick={{ fontSize: 12 }}
                  stroke="#6b7280"
                  width={80}
                />
                <Tooltip content={<CustomBarTooltip />} />
                <Bar dataKey="amount" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContent>
        </ChartCard>

        {/* Top Merchants */}
        <ChartCard>
          <ChartHeader>
            <ChartTitle>
              <Calendar size={20} />
              Top Merchants
            </ChartTitle>
          </ChartHeader>
          <TopMerchants>
            <MerchantList>
              {topMerchants.slice(0, 5).map((merchant, index) => (
                <MerchantItem key={merchant.merchant}>
                  <MerchantInfo>
                    <MerchantName>{merchant.merchant}</MerchantName>
                    <MerchantStats>
                      {merchant.count} transaction{merchant.count !== 1 ? 's' : ''}
                    </MerchantStats>
                  </MerchantInfo>
                  <MerchantAmount>
                    {formatCurrency(merchant.amount)}
                  </MerchantAmount>
                </MerchantItem>
              ))}
            </MerchantList>
          </TopMerchants>
        </ChartCard>
      </AnalyticsGrid>
    </AnalyticsContainer>
  );
};

export default AnalyticsOverview;