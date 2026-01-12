import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuditReport, Mismatch } from '@figma-audit/shared';

interface FixedItemsMap {
  [reportId: string]: string[];
}

interface OverlayOffset {
  x: number;
  y: number;
}

interface OverlayOffsetsMap {
  [reportId: string]: OverlayOffset;
}

interface OverlayScaleMap {
  [reportId: string]: number;
}

interface AuditState {
  // Persisted settings
  figmaToken: string;
  lastFileKey: string;
  lastNodeId: string;
  rememberToken: boolean;
  fixedItems: FixedItemsMap;
  figmaOverlayOpacity: number; // 0-100, persisted
  overlayOffsets: OverlayOffsetsMap; // Per-report X/Y offsets
  overlayScales: OverlayScaleMap; // Per-report scale factors

  // Session state
  currentReport: AuditReport | null;
  selectedMismatch: Mismatch | null;
  isLoading: boolean;

  // Actions
  setFigmaToken: (token: string) => void;
  setLastFileKey: (key: string) => void;
  setLastNodeId: (id: string) => void;
  setRememberToken: (remember: boolean) => void;
  setCurrentReport: (report: AuditReport | null) => void;
  setSelectedMismatch: (mismatch: Mismatch | null) => void;
  toggleFixed: (reportId: string, mismatchId: string) => void;
  isFixed: (reportId: string, mismatchId: string) => boolean;
  setIsLoading: (loading: boolean) => void;
  clearReport: () => void;
  setFigmaOverlayOpacity: (opacity: number) => void;
  setOverlayOffset: (reportId: string, offset: OverlayOffset) => void;
  getOverlayOffset: (reportId: string) => OverlayOffset;
  setOverlayScale: (reportId: string, scale: number) => void;
  getOverlayScale: (reportId: string) => number;
}

export const useAuditStore = create<AuditState>()(
  persist(
    (set, get) => ({
      // Defaults
      figmaToken: '',
      lastFileKey: '',
      lastNodeId: '',
      rememberToken: true,
      fixedItems: {},
      figmaOverlayOpacity: 50, // Default 50% opacity
      overlayOffsets: {},
      overlayScales: {},
      currentReport: null,
      selectedMismatch: null,
      isLoading: false,

      // Actions
      setFigmaToken: (token) => set({ figmaToken: token }),
      setLastFileKey: (key) => set({ lastFileKey: key }),
      setLastNodeId: (id) => set({ lastNodeId: id }),
      setRememberToken: (remember) => {
        set({ rememberToken: remember });
        if (!remember) {
          set({ figmaToken: '' });
        }
      },

      setCurrentReport: (report) =>
        set({ currentReport: report, selectedMismatch: null }),

      setSelectedMismatch: (mismatch) => set({ selectedMismatch: mismatch }),

      toggleFixed: (reportId, mismatchId) => {
        const current = get().fixedItems[reportId] || [];
        const isCurrentlyFixed = current.includes(mismatchId);

        const updated = isCurrentlyFixed
          ? current.filter((id) => id !== mismatchId)
          : [...current, mismatchId];

        set({
          fixedItems: {
            ...get().fixedItems,
            [reportId]: updated,
          },
        });
      },

      isFixed: (reportId, mismatchId) => {
        const items = get().fixedItems[reportId] || [];
        return items.includes(mismatchId);
      },

      setIsLoading: (loading) => set({ isLoading: loading }),

      clearReport: () => set({ currentReport: null, selectedMismatch: null }),

      setFigmaOverlayOpacity: (opacity) => set({ figmaOverlayOpacity: opacity }),

      setOverlayOffset: (reportId, offset) => {
        set({
          overlayOffsets: {
            ...get().overlayOffsets,
            [reportId]: offset,
          },
        });
      },

      getOverlayOffset: (reportId) => {
        const offset = get().overlayOffsets[reportId];
        // Ensure we always return a valid offset object with x and y
        if (!offset || typeof offset.x !== 'number' || typeof offset.y !== 'number') {
          return { x: 0, y: 0 };
        }
        return offset;
      },

      setOverlayScale: (reportId, scale) => {
        set({
          overlayScales: {
            ...get().overlayScales,
            [reportId]: scale,
          },
        });
      },

      getOverlayScale: (reportId) => {
        return get().overlayScales[reportId] ?? 1; // Default to 1 (100%)
      },
    }),
    {
      name: 'figma-audit-storage',
      partialize: (state) => ({
        figmaToken: state.rememberToken ? state.figmaToken : '',
        lastFileKey: state.lastFileKey,
        lastNodeId: state.lastNodeId,
        rememberToken: state.rememberToken,
        fixedItems: state.fixedItems,
        figmaOverlayOpacity: state.figmaOverlayOpacity,
        overlayOffsets: state.overlayOffsets,
        overlayScales: state.overlayScales,
      }),
    }
  )
);
