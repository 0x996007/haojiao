import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { IconButton, Searchbar } from 'react-native-paper';
import { styles } from '../../components/common';

type Props = ComponentProps<typeof Searchbar> & {
  expanded: boolean;
  hasFilters: boolean;
  onToggleFilters: () => void;
};

export function DirectorySearch({ expanded, hasFilters, onToggleFilters, ...search }: Props) {
  return <View style={styles.row}>
    <Searchbar {...search} style={{ flex: 1, minWidth: 0 }} inputStyle={{ minWidth: 0 }} />
    <IconButton
      icon="filter-variant"
      mode={expanded || hasFilters ? 'contained-tonal' : 'outlined'}
      accessibilityLabel={expanded ? '收起筛选' : '展开筛选'}
      accessibilityState={{ expanded }}
      onPress={onToggleFilters}
      style={{ margin: 0, width: 48, height: 48 }}
    />
  </View>;
}
