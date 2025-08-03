import React, { useState } from 'react';
import styled from 'styled-components';
import { 
  Receipt as ReceiptType, 
  DashboardFilters 
} from '../types';
import { 
  formatCurrency, 
  formatDate, 
  getRelativeDate, 
  capitalizeFirstLetter,
  getErrorMessage 
} from '../utils';
import { 
  Search, 
  Filter, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Download,
  Eye,
  CheckCircle,
  AlertCircle,
  Clock
} from 'lucide-react';
import { apiService } from '../services/api';
import LoadingSpinner from './LoadingSpinner';

const ListContainer = styled.div`
  width: 100%;
`;

const ListHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.5rem;

  @media (min-width: 768px) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
`;

const SearchContainer = styled.div`
  position: relative;
  flex: 1;
  max-width: 300px;
`;

const SearchInput = styled.input`
  width: 100%;
  padding: 0.75rem 0.75rem 0.75rem 2.5rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 0.875rem;
  
  &:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }
`;

const SearchIcon = styled.div`
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #6b7280;
`;

const FilterButton = styled.button`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 8px;
  color: #374151;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: #3b82f6;
    color: #3b82f6;
  }
`;

const ReceiptGrid = styled.div`
  display: grid;
  gap: 1rem;
  
  @media (min-width: 640px) {
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  }
`;

const ReceiptCard = styled.div`
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 1.5rem;
  transition: all 0.2s;
  position: relative;

  &:hover {
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    border-color: #d1d5db;
  }
`;

const ReceiptHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;
`;

const ReceiptInfo = styled.div`
  flex: 1;
`;

const ReceiptMerchant = styled.h3`
  font-weight: 600;
  color: #1f2937;
  margin: 0 0 0.25rem 0;
  font-size: 1rem;
`;

const ReceiptDate = styled.div`
  color: #6b7280;
  font-size: 0.875rem;
`;

const MenuButton = styled.button`
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 4px;
  transition: all 0.2s;

  &:hover {
    color: #1f2937;
    background: #f3f4f6;
  }
`;

const ReceiptAmount = styled.div`
  font-size: 1.5rem;
  font-weight: bold;
  color: #1f2937;
  margin-bottom: 0.75rem;
`;

const ReceiptDetails = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
`;

const ReceiptCategory = styled.span`
  background: #eff6ff;
  color: #2563eb;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 500;
`;

const ReceiptStatus = styled.div<{ status: string }>`
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
  
  ${({ status }) => {
    switch (status) {
      case 'validated':
        return `color: #16a34a;`;
      case 'pending':
        return `color: #ca8a04;`;
      case 'rejected':
        return `color: #dc2626;`;
      default:
        return `color: #6b7280;`;
    }
  }}
`;

const ReceiptActions = styled.div`
  display: flex;
  gap: 0.5rem;
`;

const ActionButton = styled.button`
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 6px;
  color: #374151;
  cursor: pointer;
  font-size: 0.75rem;
  transition: all 0.2s;

  &:hover {
    border-color: #3b82f6;
    color: #3b82f6;
  }

  &.danger:hover {
    border-color: #dc2626;
    color: #dc2626;
  }
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 3rem 1rem;
  color: #6b7280;
`;

const EmptyStateIcon = styled.div`
  margin-bottom: 1rem;
  color: #d1d5db;
`;

const EmptyStateTitle = styled.h3`
  font-size: 1.125rem;
  font-weight: 500;
  color: #1f2937;
  margin: 0 0 0.5rem 0;
`;

const EmptyStateText = styled.p`
  margin: 0;
  font-size: 0.875rem;
`;

const ErrorMessage = styled.div`
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
`;

interface ReceiptListProps {
  receipts: ReceiptType[];
  onReceiptUpdated: (receipt: ReceiptType) => void;
  onReceiptDeleted: (receiptId: string) => void;
  loading?: boolean;
}

const ReceiptList: React.FC<ReceiptListProps> = ({
  receipts,
  onReceiptUpdated,
  onReceiptDeleted,
  loading = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string>('');

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'validated':
        return <CheckCircle size={12} />;
      case 'pending':
        return <Clock size={12} />;
      case 'rejected':
        return <AlertCircle size={12} />;
      default:
        return <Clock size={12} />;
    }
  };

  const handleDeleteReceipt = async (receiptId: string) => {
    if (!window.confirm('Are you sure you want to delete this receipt?')) {
      return;
    }

    try {
      setError('');
      const response = await apiService.deleteReceipt(receiptId);
      
      if (response.success) {
        onReceiptDeleted(receiptId);
      } else {
        throw new Error(response.message || 'Failed to delete receipt');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const filteredReceipts = receipts.filter(receipt =>
    receipt.merchant.toLowerCase().includes(searchTerm.toLowerCase()) ||
    receipt.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <LoadingSpinner text="Loading receipts..." />;
  }

  return (
    <ListContainer>
      <ListHeader>
        <SearchContainer>
          <SearchIcon>
            <Search size={16} />
          </SearchIcon>
          <SearchInput
            type="text"
            placeholder="Search receipts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </SearchContainer>
        <FilterButton>
          <Filter size={16} />
          Filter
        </FilterButton>
      </ListHeader>

      {error && <ErrorMessage>{error}</ErrorMessage>}

      {filteredReceipts.length === 0 ? (
        <EmptyState>
          <EmptyStateIcon>
            <Search size={48} />
          </EmptyStateIcon>
          <EmptyStateTitle>
            {searchTerm ? 'No receipts found' : 'No receipts yet'}
          </EmptyStateTitle>
          <EmptyStateText>
            {searchTerm 
              ? 'Try adjusting your search terms'
              : 'Upload your first receipt to get started'
            }
          </EmptyStateText>
        </EmptyState>
      ) : (
        <ReceiptGrid>
          {filteredReceipts.map((receipt) => (
            <ReceiptCard key={receipt._id}>
              <ReceiptHeader>
                <ReceiptInfo>
                  <ReceiptMerchant>{receipt.merchant}</ReceiptMerchant>
                  <ReceiptDate>{getRelativeDate(receipt.date)}</ReceiptDate>
                </ReceiptInfo>
                <MenuButton>
                  <MoreVertical size={16} />
                </MenuButton>
              </ReceiptHeader>

              <ReceiptAmount>
                {formatCurrency(receipt.amount)}
              </ReceiptAmount>

              <ReceiptDetails>
                <ReceiptCategory>
                  {capitalizeFirstLetter(receipt.category)}
                </ReceiptCategory>
                <ReceiptStatus status={receipt.status}>
                  {getStatusIcon(receipt.status)}
                  {capitalizeFirstLetter(receipt.status)}
                </ReceiptStatus>
              </ReceiptDetails>

              <ReceiptActions>
                <ActionButton>
                  <Eye size={12} />
                  View
                </ActionButton>
                <ActionButton>
                  <Edit size={12} />
                  Edit
                </ActionButton>
                <ActionButton>
                  <Download size={12} />
                  Export
                </ActionButton>
                <ActionButton
                  className="danger"
                  onClick={() => handleDeleteReceipt(receipt._id)}
                >
                  <Trash2 size={12} />
                  Delete
                </ActionButton>
              </ReceiptActions>
            </ReceiptCard>
          ))}
        </ReceiptGrid>
      )}
    </ListContainer>
  );
};

export default ReceiptList;