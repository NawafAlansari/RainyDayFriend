export const seattleTheme = {
  colors: {
    navy: '#0F4C81',
    deepSea: '#0A2E5C',
    evergreen: '#0A8A6B',
    accentBlue: '#1F7EA8',
    accentTeal: '#1FA097',
    sky: '#E5F2FA',
    fog: '#F4F7FA',
    card: '#FFFFFF',
    border: '#D7E1EA',
    slate: '#374B63',
    muted: '#5B6B79',
    gold: '#F2C14E',
    coral: '#F59F6C',
    success: '#2F855A',
    warning: '#C05621',
    danger: '#B83232',
  },
  fonts: {
    heading:
      '"Public Sans", "Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
    body: '"Source Sans Pro", "Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  },
  radii: {
    card: '18px',
    chip: '999px',
  },
  shadows: {
    card: '0 18px 30px rgba(15, 76, 129, 0.08)',
  },
}

export const applyCardStyle = (overrides = {}) => ({
  backgroundColor: seattleTheme.colors.card,
  borderRadius: seattleTheme.radii.card,
  padding: '24px',
  boxShadow: seattleTheme.shadows.card,
  border: `1px solid ${seattleTheme.colors.border}`,
  fontFamily: seattleTheme.fonts.body,
  ...overrides,
})
