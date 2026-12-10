import { SegmentedButtons } from 'react-native-paper';
export function PreviewRangeButtons({ value, onChange, options }: {
  value: string;
  onChange: (value: string) => void;
  options: { id: string; label: string }[];
}) {
  return <SegmentedButtons value={value} onValueChange={onChange} buttons={options.map(o => ({ value: o.id, label: o.label }))} />;
}
