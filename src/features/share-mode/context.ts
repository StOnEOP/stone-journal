import { createContext, useContext } from 'react';

export interface ShareModeValue {
  shareMode: boolean;
  toggleShareMode: () => void;
}

export const ShareModeContext = createContext<ShareModeValue>({ shareMode: false, toggleShareMode: () => {} });

export function useShareMode(): ShareModeValue {
  return useContext(ShareModeContext);
}
