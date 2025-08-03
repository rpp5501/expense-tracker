import React, { useState, useCallback } from 'react';
import styled from 'styled-components';
import { Upload, FileImage, X, CheckCircle, AlertCircle } from 'lucide-react';
import { Receipt, UploadProgress } from '../types';
import { apiService } from '../services/api';
import { validateImageFile, getFileSize, getErrorMessage } from '../utils';

const UploadContainer = styled.div`
  width: 100%;
`;

const DropZone = styled.div<{ $isDragOver: boolean; $hasError: boolean }>`
  border: 2px dashed ${props => 
    props.$hasError ? '#ef4444' : 
    props.$isDragOver ? '#3b82f6' : '#d1d5db'
  };
  border-radius: 12px;
  padding: 2rem;
  text-align: center;
  background: ${props => 
    props.$hasError ? '#fef2f2' :
    props.$isDragOver ? '#eff6ff' : '#fafafa'
  };
  transition: all 0.2s ease;
  cursor: pointer;
  position: relative;

  &:hover {
    border-color: #3b82f6;
    background: #eff6ff;
  }
`;

const HiddenInput = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
`;

const UploadIcon = styled.div<{ $hasError: boolean }>`
  display: flex;
  justify-content: center;
  margin-bottom: 1rem;
  color: ${props => props.$hasError ? '#ef4444' : '#6b7280'};
`;

const UploadText = styled.div`
  margin-bottom: 0.5rem;
`;

const UploadTitle = styled.div<{ $hasError: boolean }>`
  font-weight: 600;
  color: ${props => props.$hasError ? '#dc2626' : '#1f2937'};
  margin-bottom: 0.25rem;
`;

const UploadSubtitle = styled.div`
  color: #6b7280;
  font-size: 0.875rem;
`;

const ErrorMessage = styled.div`
  color: #dc2626;
  font-size: 0.875rem;
  margin-top: 0.5rem;
`;

const FilePreview = styled.div`
  margin-top: 1rem;
  padding: 1rem;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
`;

const FileInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
`;

const FileIcon = styled.div`
  color: #3b82f6;
`;

const FileDetails = styled.div`
  flex: 1;
`;

const FileName = styled.div`
  font-weight: 500;
  color: #1f2937;
  font-size: 0.875rem;
`;

const FileSize = styled.div`
  color: #6b7280;
  font-size: 0.75rem;
`;

const RemoveButton = styled.button`
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 4px;
  transition: all 0.2s;

  &:hover {
    color: #dc2626;
    background: #fef2f2;
  }
`;

const ProgressBar = styled.div`
  width: 100%;
  height: 4px;
  background: #e5e7eb;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 0.5rem;
`;

const ProgressFill = styled.div<{ $progress: number }>`
  height: 100%;
  background: #3b82f6;
  border-radius: 2px;
  width: ${props => props.$progress}%;
  transition: width 0.3s ease;
`;

const ProgressText = styled.div`
  font-size: 0.75rem;
  color: #6b7280;
  text-align: center;
`;

const UploadButton = styled.button`
  width: 100%;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
  margin-top: 1rem;

  &:hover:not(:disabled) {
    background: #2563eb;
  }

  &:disabled {
    background: #9ca3af;
    cursor: not-allowed;
  }
`;

const StatusMessage = styled.div<{ type: 'success' | 'error' | 'info' }>`
  padding: 0.75rem;
  border-radius: 8px;
  font-size: 0.875rem;
  margin-top: 1rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  
  ${({ type }) => {
    switch (type) {
      case 'success':
        return `
          background: #f0fdf4;
          color: #16a34a;
          border: 1px solid #bbf7d0;
        `;
      case 'error':
        return `
          background: #fef2f2;
          color: #dc2626;
          border: 1px solid #fecaca;
        `;
      default:
        return `
          background: #eff6ff;
          color: #2563eb;
          border: 1px solid #bfdbfe;
        `;
    }
  }}
`;

interface ReceiptUploadProps {
  onReceiptUploaded: (receipt: Receipt) => void;
}

const ReceiptUpload: React.FC<ReceiptUploadProps> = ({ onReceiptUploaded }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelect = useCallback((file: File) => {
    setError('');
    
    const validation = validateImageFile(file);
    if (!validation.isValid) {
      setError(validation.error || 'Invalid file');
      return;
    }

    setSelectedFile(file);
  }, []);

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
    
    const file = event.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setError('');
    setUploadProgress(null);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setIsUploading(true);
      setError('');
      setUploadProgress({
        progress: 0,
        status: 'uploading',
        message: 'Uploading receipt...',
      });

      // Upload the receipt
      const uploadResponse = await apiService.uploadReceipt(
        selectedFile,
        (progress) => {
          setUploadProgress(prev => prev ? {
            ...prev,
            progress,
          } : null);
        }
      );

      if (!uploadResponse.success) {
        throw new Error(uploadResponse.message || 'Upload failed');
      }

      // Success
      setUploadProgress({
        progress: 100,
        status: 'completed',
        message: 'Receipt processed successfully!',
      });

      // Call the callback with the processed receipt
      onReceiptUploaded(uploadResponse.data);

      // Reset the form after a short delay
      setTimeout(() => {
        setSelectedFile(null);
        setUploadProgress(null);
      }, 2000);

    } catch (err) {
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
      setUploadProgress({
        progress: 0,
        status: 'error',
        message: errorMessage,
      });
    } finally {
      setIsUploading(false);
    }
  };

  const hasError = !!error;

  return (
    <UploadContainer>
      {!selectedFile ? (
        <DropZone
          $isDragOver={isDragOver}
          $hasError={hasError}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <HiddenInput
            type="file"
            accept="image/*"
            onChange={handleFileInputChange}
          />
          <UploadIcon $hasError={hasError}>
            <Upload size={48} />
          </UploadIcon>
          <UploadText>
            <UploadTitle $hasError={hasError}>
              {hasError ? 'Upload Error' : 'Upload Receipt'}
            </UploadTitle>
            <UploadSubtitle>
              {hasError 
                ? 'Please select a valid image file' 
                : 'Click to browse or drag and drop your receipt image'
              }
            </UploadSubtitle>
          </UploadText>
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </DropZone>
      ) : (
        <FilePreview>
          <FileInfo>
            <FileIcon>
              <FileImage size={24} />
            </FileIcon>
            <FileDetails>
              <FileName>{selectedFile.name}</FileName>
              <FileSize>{getFileSize(selectedFile.size)}</FileSize>
            </FileDetails>
            <RemoveButton onClick={handleRemoveFile}>
              <X size={16} />
            </RemoveButton>
          </FileInfo>

          {uploadProgress && (
            <>
              <ProgressBar>
                <ProgressFill $progress={uploadProgress.progress} />
              </ProgressBar>
              <ProgressText>
                {uploadProgress.progress}% - {uploadProgress.message}
              </ProgressText>
            </>
          )}

          {!uploadProgress && (
            <UploadButton
              onClick={handleUpload}
              disabled={isUploading}
            >
              {isUploading ? 'Processing...' : 'Upload & Process Receipt'}
            </UploadButton>
          )}
        </FilePreview>
      )}

      {uploadProgress?.status === 'completed' && (
        <StatusMessage type="success">
          <CheckCircle size={16} />
          Receipt uploaded and processed successfully!
        </StatusMessage>
      )}

      {uploadProgress?.status === 'error' && (
        <StatusMessage type="error">
          <AlertCircle size={16} />
          {uploadProgress.message}
        </StatusMessage>
      )}
    </UploadContainer>
  );
};

export default ReceiptUpload;