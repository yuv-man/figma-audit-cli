# Server Application

This directory contains the backend Express.js server for the Figma Audit Tool.

## Overview

The server provides RESTful API endpoints for running audits that compare Figma designs with live websites. It handles web scraping, screenshot capture, visual comparison, and report generation.

## Technology Stack

- **Express.js** - Web framework
- **TypeScript** - Type safety
- **Playwright** - Browser automation and screenshot capture
- **Axios** - HTTP client for API requests
- **CORS** - Cross-origin resource sharing
- **UUID** - Unique identifier generation

## Key Services

- **auditService.ts** - Main orchestration service that coordinates the audit process
- **figmaService.ts** - Fetches design data from Figma API
- **scraperService.ts** - Scrapes live websites using Playwright
- **screenshotService.ts** - Captures screenshots of web pages
- **comparisonService.ts** - Compares Figma designs with live websites to find mismatches
- **colorUtils.ts** - Color comparison utilities
- **reportStorage.ts** - Manages audit report storage and retrieval

## API Routes

### `/api/audit/run` (POST)

Starts a new audit by:

1. Fetching design data from Figma API
2. Scraping the target URL
3. Capturing screenshots
4. Comparing visual elements
5. Generating an audit report

**Request Body:**

```json
{
  "url": "https://example.com",
  "figmaToken": "your-figma-token",
  "fileKey": "figma-file-key",
  "nodeId": "node-id"
}
```

### `/api/audit/reports` (GET)

Lists all available audit reports.

### `/api/audit/reports/:id` (GET)

Retrieves a specific audit report by ID.

### `/api/health` (GET)

Health check endpoint.

## Static Assets

The server serves screenshots statically from `/screenshots` directory at the `/screenshots` endpoint.

## Development

```bash
npm run dev    # Start development server with hot reload (tsx watch)
npm run build  # Compile TypeScript to JavaScript
npm start      # Run production build
```

## Environment

- Default port: `5002` (configurable via `PORT` environment variable)
- CORS enabled for cross-origin requests
- JSON body parsing enabled

## Audit Process Flow

1. Receive audit request with URL, Figma token, file key, and node ID
2. Fetch design specifications from Figma API
3. Navigate to target URL using Playwright
4. Capture screenshots of the live website
5. Extract visual properties (colors, dimensions, positions)
6. Compare Figma design with live website
7. Generate report with mismatches and differences
8. Store report and return to client
