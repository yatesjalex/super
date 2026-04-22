'use client';

import { createTheme } from '@mui/material/styles';
import type { PaletteColorOptions } from '@mui/material/styles';

export type ActivityStatusTone = {
  main: string;
  soft: string;
  onSoft: string;
  border: string;
};

export type BrandPalette = {
  magenta: string;
  magentaDark: string;
  magentaSoft: string;
  purple: string;
  purpleSoft: string;
  blue: string;
  blueSoft: string;
};

export type GlassPalette = {
  pageBg: string;
  cardBg: string;
  cardBgSoft: string;
  cardBorder: string;
  cardShadow: string;
  cardShadowHover: string;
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
    brand: BrandPalette;
    glass: GlassPalette;
  }
  interface PaletteOptions {
    activity?: Palette['activity'];
    surface?: Palette['surface'];
    brand?: Palette['brand'];
    glass?: Palette['glass'];
  }
}

const brand: BrandPalette = {
  magenta: '#EC1E79',
  magentaDark: '#C51166',
  magentaSoft: '#FFE4F0',
  purple: '#7C3AED',
  purpleSoft: '#F3EEFF',
  blue: '#2563EB',
  blueSoft: '#EFF6FF',
};

const primary: PaletteColorOptions = {
  main: brand.magenta,
  light: '#F472B6',
  dark: brand.magentaDark,
  contrastText: '#FFFFFF',
};

const tracking: ActivityStatusTone = {
  main: brand.purple,
  soft: brand.purpleSoft,
  onSoft: '#3B1A8A',
  border: '#DDD1FF',
};

const inProgress: ActivityStatusTone = {
  main: brand.blue,
  soft: brand.blueSoft,
  onSoft: '#1E3A8A',
  border: '#BFDBFE',
};

const rewarded: ActivityStatusTone = {
  main: brand.magenta,
  soft: brand.magentaSoft,
  onSoft: '#6B0A33',
  border: '#FFC0D9',
};

const needsAttention: ActivityStatusTone = {
  main: '#E85D22',
  soft: '#FFF1EB',
  onSoft: '#7A2E0A',
  border: '#FFC9A8',
};

const glass: GlassPalette = {
  pageBg:
    'radial-gradient(1000px 500px at 12% 0%, rgba(236,30,121,0.06), transparent 60%),' +
    'radial-gradient(900px 500px at 95% 30%, rgba(124,58,237,0.05), transparent 60%),' +
    'linear-gradient(170deg, #FDFDFE 0%, #FBF9FD 55%, #FDF9FC 100%)',
  cardBg: 'linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.68) 100%)',
  cardBgSoft: 'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.5) 100%)',
  cardBorder: 'rgba(255,255,255,0.95)',
  cardShadow:
    '0 1px 0 rgba(255,255,255,0.9) inset, ' +
    '0 1px 3px rgba(16,24,40,0.06), ' +
    '0 12px 28px -8px rgba(236,30,121,0.14), ' +
    '0 24px 48px -20px rgba(124,58,237,0.18)',
  cardShadowHover:
    '0 1px 0 rgba(255,255,255,0.95) inset, ' +
    '0 2px 4px rgba(16,24,40,0.08), ' +
    '0 20px 36px -8px rgba(236,30,121,0.22), ' +
    '0 36px 64px -20px rgba(124,58,237,0.28)',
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
    brand,
    glass,
  },
  typography: {
    fontFamily: 'var(--font-poppins), system-ui, -apple-system, sans-serif',
    fontSize: 16,
    h1: { fontWeight: 800, fontSize: '1.75rem', letterSpacing: '-0.02em' },
    h2: { fontWeight: 700, fontSize: '1.0625rem', letterSpacing: '-0.01em' },
    h3: { fontWeight: 700, fontSize: '1.25rem' },
    subtitle1: { fontWeight: 600, fontSize: '0.9375rem' },
    body1: { fontSize: '0.9375rem', lineHeight: 1.5 },
    body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
    caption: { fontSize: '0.75rem', lineHeight: 1.4 },
    button: { fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
  },
  shape: { borderRadius: 14 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingInline: 20, paddingBlock: 9 },
        sizeSmall: { paddingInline: 14, paddingBlock: 6 },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 6, borderRadius: 999, backgroundColor: '#EEF0F5' },
        bar: { borderRadius: 999 },
      },
    },
  },
});

export default muiTheme;
