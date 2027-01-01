import { createContext, useContext } from 'react';

export interface FrameActions {
  openSearch(): void;
}

const noop: FrameActions = { openSearch: () => {} };

export const FrameActionsContext = createContext<FrameActions>(noop);

export function useFrameActions(): FrameActions {
  return useContext(FrameActionsContext);
}
