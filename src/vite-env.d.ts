/// <reference types="vite/client" />

import type React from 'react';

export interface ElectronWebviewElement extends HTMLElement {
  src: string;
  partition?: string;
  allowpopups?: string;
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  loadURL: (url: string) => Promise<void>;
  setZoomFactor: (factor: number) => void;
  setAudioMuted: (muted: boolean) => void;
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<ElectronWebviewElement> & {
          src?: string;
          partition?: string;
          allowpopups?: string;
        },
        ElectronWebviewElement
      >;
    }
  }
}
