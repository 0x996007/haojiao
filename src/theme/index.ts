import { MD3LightTheme } from 'react-native-paper';
export const theme = {
  ...MD3LightTheme, roundness: 5,
  colors: { ...MD3LightTheme.colors,
    primary: '#285C45', onPrimary: '#FFFFFF', primaryContainer: '#D0EBD9', onPrimaryContainer: '#113B28',
    secondary: '#526458', secondaryContainer: '#E0EADF', onSecondaryContainer: '#22362B',
    background: '#F7F8F4', surface: '#FFFFFF', surfaceVariant: '#E9EDE5', onSurface: '#19221C', onSurfaceVariant: '#536057',
    outline: '#7B887F', outlineVariant: '#DDE3DA', error: '#BA1A1A',
  },
};
