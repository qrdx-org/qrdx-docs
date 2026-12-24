'use client';
import SearchDialog from '@/components/search';
import { NetworkProvider } from '@/components/interactive/network';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { type ReactNode } from 'react';

export function Provider({ children }: { children: ReactNode }) {
  return (
    <NetworkProvider>
      <RootProvider search={{ SearchDialog }} theme={{ defaultTheme: 'dark' }}>
        {children}
      </RootProvider>
    </NetworkProvider>
  );
}
