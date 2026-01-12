import axios from 'axios';
import { AuditRequest, AuditReport, ApiResponse } from '@figma-audit/shared';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000, // 2 minutes for audit operations
});

export async function runAudit(request: AuditRequest): Promise<AuditReport> {
  const response = await api.post<ApiResponse<AuditReport>>('/audit/run', request);

  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error || 'Audit failed');
  }

  return response.data.data;
}

export async function getReport(id: string): Promise<AuditReport> {
  const response = await api.get<ApiResponse<AuditReport>>(`/audit/report/${id}`);

  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error || 'Report not found');
  }

  return response.data.data;
}

export async function listReports(): Promise<string[]> {
  const response = await api.get<ApiResponse<string[]>>('/audit/reports');

  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error || 'Failed to list reports');
  }

  return response.data.data;
}

export interface FrameInfo {
  name: string;
  id: string;
  width: number;
  height: number;
}

export async function getFrames(
  fileKey: string,
  nodeId: string,
  figmaToken: string
): Promise<FrameInfo[]> {
  const normalizedNodeId = nodeId.replace(/-/g, ':');
  const response = await api.get<ApiResponse<FrameInfo[]>>('/audit/frames', {
    params: {
      fileKey,
      nodeId: normalizedNodeId,
      figmaToken,
    },
  });

  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error || 'Failed to fetch frames');
  }

  return response.data.data;
}
