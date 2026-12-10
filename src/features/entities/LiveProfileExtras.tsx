import { RemoteAvatar } from '../../components/RemoteAvatar';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, Divider, List, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { MatchCard } from '../../components/MatchCard';
import { QueryState, styles, useScreenStyles } from '../../components/common';
import { dateInShanghai } from '../../data/domain';
import { type ProfileKind, type ProfileSection } from '../../data/profile-extras';
import { useProfile } from '../../data/profile-repository';

export function LiveProfileExtras({kind,id,hidden}:{kind:ProfileKind;id:string;hidden:boolean}) {
  const themed = useScreenStyles();
  const [section,setSection]=useState<ProfileSection>('career');
  const [page,setPage]=useState(1);
  const [rosterGroup,setRosterGroup]=useState<string>();
  const tabs: [ProfileSection,string][] = [
    ['career',kind==='team'?'阵容与历史':'生涯与归属'], ['honors','荣誉'], ['matches','关联赛程'],
    ['stats',kind==='team'?'地图与特工':'生涯与特工统计'], ...(kind==='player'?[['settings','游戏设置'] as const].map(([a,b]):[ProfileSection,string]=>[a,b]):[]),
  ];
  const masked=hidden&&(section==='honors'||section==='stats');
  const q=useProfile(kind,id,section,page,!masked);
  const groups=['现役阵容','历史成员','组织人员'];
  const rows=q.data?.rows.filter(r=>kind!=='team'||section!=='career'||r.group===(rosterGroup??groups[0]))??[];
  return <View style={themed.section}>
    <Text variant="titleMedium">详细档案</Text>
    <ScrollView horizontal contentContainerStyle={{gap:8}}>
      {tabs.map(([value,label])=><Chip key={value} selected={section===value} onPress={()=>{
        setSection(value);setPage(1);
      }}>{label}</Chip>)}
    </ScrollView>
    {masked ? <Text>防剧透已隐藏本区结果。</Text> : q.isPending||q.isError ?
      <QueryState loading={q.isPending} error={q.error} retry={()=>void q.refetch()}/> : <>
        {kind==='team'&&section==='career'&&<ScrollView horizontal contentContainerStyle={{gap:8}}>
          {groups.map(g=><Chip key={g} selected={(rosterGroup??groups[0])===g} onPress={()=>setRosterGroup(g)}>{g}</Chip>)}
        </ScrollView>}
        {!rows.length&&!q.data?.matches.length&&<Text>上游未提供当前范围的数据。</Text>}
        {rows.map((r,i)=><View key={`${r.group}:${r.id}`} style={{gap:5}}>
          {(i===0||rows[i-1].group!==r.group)&&<Text variant="labelMedium">{r.group}</Text>}
          <View style={styles.row}>{r.iconUrl && <RemoteAvatar size={32} url={r.iconUrl} label={r.title}/>}<Text variant="titleSmall">{r.title}{r.description?` · ${r.description}`:''}</Text></View>
          {r.fields.map((f,index)=><Text key={`${f.label}:${index}`} selectable={section==='settings'} variant="bodySmall">
            {f.label}　{typeof f.value==='number'&&section==='stats'?Number(f.value.toFixed(2)):f.value??'未提供'}
          </Text>)}
          {r.links.map(l=><List.Item key={`${l.kind}:${l.id}`} title={l.label} onPress={()=>router.push(`/entities/${l.kind}/${l.id}`)}
            right={props=><List.Icon {...props} icon="chevron-right"/>}/>)}
          <Divider/>
        </View>)}
        {q.data?.matches.map(m=><View key={m.id}><Text variant="labelMedium">{dateInShanghai(m.startsAt)} · 北京时间</Text><MatchCard match={m} live/></View>)}
        {(page>1||q.data?.hasMore)&&<View style={styles.between}>
          <Button disabled={page===1} onPress={()=>setPage(p=>p-1)}>上一页</Button><Text>第 {page} 页</Text>
          <Button disabled={!q.data?.hasMore} onPress={()=>setPage(p=>p+1)}>下一页</Button>
        </View>}
      </>}
  </View>;
}
