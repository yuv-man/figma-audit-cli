# Client Application

This directory contains the frontend React application for the Figma Audit Tool.

## Overview

The client is a modern React-based web application built with Vite that provides a user interface for auditing Figma designs against live websites. It allows users to compare visual designs from Figma with actual web pages to identify discrepancies.

## Technology Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Zustand** - State management
- **Axios** - HTTP client for API communication
- **React Hot Toast** - Toast notifications

## Key Components

- **App.tsx** - Main application component with header and layout
- **AuditForm.tsx** - Form for submitting audit requests (URL, Figma token, file key, node ID)
- **ReportViewer.tsx** - Displays audit results and comparison reports
- **MismatchList.tsx** - Lists visual mismatches found during audit
- **ScreenshotViewer.tsx** - Shows screenshots of Figma designs vs live websites
- **LoadingOverlay.tsx** - Loading indicator during audit processing

## State Management

The application uses Zustand for state management (`store/auditStore.ts`), managing:
- Figma API token
- Last used file key and node ID
- Current audit report
- Loading states

## API Integration

The client communicates with the server API through `services/api.ts`, which handles:
- Running audits (`/api/audit/run`)
- Fetching reports (`/api/audit/reports/:id`)
- Listing all reports (`/api/audit/reports`)

## Development

```bash
npm run dev    # Start development server
npm run build  # Build for production
npm run preview # Preview production build
```

## Build Output

The production build is output to a `dist` directory and can be served statically or integrated with the server.
