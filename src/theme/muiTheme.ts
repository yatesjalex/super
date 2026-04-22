'use client';

import { createTheme } from '@mui/material/styles';
import type { PaletteColorOptions } from '@mui/material/styles';

export type ActivityStatusTone = {
  main: string;
  soft: string;
  onSoft: string;
  border: string;
};

declare module '@mui/material/styles' {
  interface Palette {
    activity: {
      tracking: ActivityStatusTone;
      in_progress: ActivityStatusTone;
      rewarded: ActivityStatusTone;
      needs_attention: ActivityStatusTone;
    };
    surface: { page: string; card: string; muted: string };
  }
  interface PaletteOptions {
    activity?: Palette['activity'];
    surface?: Palette['surface'];
  }
}

const primary: PaletteColorOptions = {
  main: '#6E5BFF',
  light: '#8D7FFF',
  dark: '#4A3BD1',
  contrastText: '#FFFFFF',
};

const tracking: ActivityStatusTone = {
  main: '#2563EB',
  soft: '#EFF6FF',
  onSoft: '#1E3A8A',
  border: '#BFDBFE',
};

const inProgress: ActivityStatusTone = {
  main: '#059669',
  soft: '#ECFDF5',
  onSoft: '#065F46',
  border: '#A7F3D0',
};

const rewarded: ActivityStatusTone = {
  main: '#CA8A04',
  soft: '#FEF3C7',
  onSoft: '#78350F',
  border: '#FDE68A',
};

const needsAttention: ActivityStatusTone = {
  main: '#EA580C',
  soft: '#FFEDD5',
  onSoft: '#9A3412',
  border: '#FED7AA',
};

const muiTheme = createTheme({
  palette: {
    mode: 'light',
    primary,
    background: { default: '#FAFAFB', paper: '#FFFFFF' },
    text: { primary: '#141416', secondary: '#5B5F6E' },
    divider: '#E8E9EE',
    surface: { page: '#FAFAFB', card: '#FFFFFF', muted: '#F4F4F7' },
    activity: {
      tracking,
      in_progress: inProgress,
      rewarded,
      needs_attention: needsAttention,
    },
  },
  typography: {
    fontFamily: 'var(--font-poppins), system-ui, -apple-system, sans-serif',
    fontSize: 16,
    h1: { fontWeight: 700, fontSize: '2rem', letterSpacing: '-0.02em' },
    h2: { fontWeight: 700, fontSize: '1.5rem', letterSpacing: '-0.01em' },
    h3: { fontWeight: 700, fontSize: '1.25rem' },
    subtitle1: { fontWeight: 600, fontSize: '1rem' },
    body1: { fontSize: '0.9375rem', lineHeight: 1.5 },
    body2: { fontSize: '0.875rem', lineHeight: 1.5 },
    caption: { fontSize: '0.75rem', lineHeight: 1.4 },
    button: { fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingInline: 18, paddingBlock: 8 },
        sizeSmall: { paddingInline: 14, paddingBlock: 6 },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 8, borderRadius: 999, backgroundColor: '#EEF0F5' },
        bar: { borderRadius: 999 },
      },
    },
  },
});

export default muiTheme;
