export const colors = {
  bg0: '#ffffff',
  bg0Soft: '#fafafa',
  bg1: '#f5f5f4',
  bg2: '#e7e5e4',
  bg3: '#d6d3d1',
  fg: '#1c1917',
  fg1: '#292524',
  fg2: '#44403c',
  fg3: '#78716c',
  fg4: '#a8a29e',
  red: '#dc2626',
  green: '#16a34a',
  yellow: '#ca8a04',
  blue: '#2563eb',
  purple: '#9333ea',
  aqua: '#0d9488',
  orange: '#ea580c',
} as const;

export const statusConfig = {
  done: { color: colors.green },
  running: { color: colors.fg3 },
  pending: { color: colors.bg3 },
  error: { color: colors.red },
  paused: { color: colors.yellow },
} as const;

export default colors;
