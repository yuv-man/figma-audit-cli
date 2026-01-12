import { Router, Request, Response } from 'express';
import { runAudit } from '../services/auditService';
import { getReport, listReports } from '../services/reportStorage';
import { getFigmaNodeTree } from '../services/figmaService';
import { AuditRequest, ApiResponse, AuditReport } from '@figma-audit/shared';

const router = Router();

// GET /api/audit/frames - Get available child frames for a node
router.get('/frames', async (req: Request, res: Response) => {
  try {
    const { fileKey, nodeId, figmaToken } = req.query;

    if (!fileKey || !nodeId || !figmaToken) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Missing required query parameters: fileKey, nodeId, figmaToken',
      };
      return res.status(400).json(response);
    }

    const nodeInfo = await getFigmaNodeTree(
      fileKey as string,
      nodeId as string,
      figmaToken as string
    );

    const children = (nodeInfo as any).children || [];
    const childFrames = children
      .filter((child: any) => child.type === 'FRAME' && child.visible !== false)
      .map((frame: any) => ({
        name: frame.name,
        id: frame.id,
        width: frame.absoluteBoundingBox?.width || 0,
        height: frame.absoluteBoundingBox?.height || 0,
      }));

    const response: ApiResponse<Array<{ name: string; id: string; width: number; height: number }>> = {
      success: true,
      data: childFrames,
    };
    res.json(response);
  } catch (error) {
    console.error('Failed to fetch frames:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    res.status(500).json(response);
  }
});

// POST /api/audit/run - Start a new audit
router.post('/run', async (req: Request, res: Response) => {
  try {
    const { url, figmaToken, fileKey, nodeId, vueSourceDir, frameName, viewportWidth, viewportHeight } = req.body as AuditRequest;

    // Validate required fields
    if (!url || !figmaToken || !fileKey || !nodeId) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Missing required fields: url, figmaToken, fileKey, nodeId',
      };
      return res.status(400).json(response);
    }

    console.log(`Starting audit for: ${url}`);
    const report = await runAudit({ url, figmaToken, fileKey, nodeId, vueSourceDir, frameName, viewportWidth, viewportHeight });

    const response: ApiResponse<AuditReport> = {
      success: true,
      data: report,
    };
    res.json(response);
  } catch (error) {
    console.error('Audit failed:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    res.status(500).json(response);
  }
});

// GET /api/audit/report/:id - Get a specific report
router.get('/report/:id', async (req: Request, res: Response) => {
  try {
    const report = getReport(req.params.id);
    if (!report) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Report not found',
      };
      return res.status(404).json(response);
    }

    const response: ApiResponse<AuditReport> = {
      success: true,
      data: report,
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    res.status(500).json(response);
  }
});

// GET /api/audit/reports - List all reports
router.get('/reports', async (_req: Request, res: Response) => {
  try {
    const reports = listReports();
    const response: ApiResponse<string[]> = {
      success: true,
      data: reports,
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    res.status(500).json(response);
  }
});

export default router;
