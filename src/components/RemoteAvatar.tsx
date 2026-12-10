import { useState } from 'react';
import { Image, View } from 'react-native';
import { Avatar, useTheme } from 'react-native-paper';
import { imageUrl } from '../data/image-url';

export function RemoteAvatar({ url, label, size }: { url?: string | null; label: string; size: number }) {
  const theme = useTheme();
  const source = imageUrl(url);
  const [failed, setFailed] = useState<string>();
  if (!source || source === failed) return <Avatar.Text size={size} label={label.slice(0,2) || '?'} />;
  return <View style={{width:size,height:size,borderRadius:size/2,overflow:'hidden',backgroundColor:theme.colors.elevation.level1}}>
    <Image source={{uri:source}} resizeMode="contain" style={{width:size,height:size}} onError={()=>setFailed(source)} />
  </View>;
}
