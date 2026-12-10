import { ThemeAction } from '../../components/ThemeAction';
import { DirectorySearch } from './DirectorySearch';
import { RemoteAvatar } from '../../components/RemoteAvatar';
import type { LiveDirectoryFilters } from '../../data/live-contracts';
import { dateInShanghai, regionLabels } from '../../data/domain';
import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar, Button, Card, Chip, IconButton, Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import { useLiveDirectory, usePlayerRegions } from '../../data/live-repository';
import type { EntityKind } from '../../data/entity-contracts';
import { EmptyState, MainMenu, QueryState, styles, useScreenStyles } from '../../components/common';
const labels={team:'战队',player:'选手',tournament:'赛事'};
const menus={team:'teams',player:'players',tournament:'tournaments'};
export default function LiveDirectoryScreen({kind}:{kind:EntityKind}) {
  const theme = useTheme();
  const themed = useScreenStyles();
 const [draft,setDraft]=useState('');
 const [search,setSearch]=useState('');
 const [page,setPage]=useState(1);
 const [filtersOpen, setFiltersOpen] = useState(false);
 const [filters, setFilters] = useState<LiveDirectoryFilters>({});
 const q=useLiveDirectory(kind,search,page,filters);
 const [parent,setParent]=useState<string>();
 const regions=usePlayerRegions(parent,kind==='player' && filtersOpen);
 const year = Number(dateInShanghai(new Date().toISOString()).slice(0,4));
 const filterRow = <K extends keyof LiveDirectoryFilters>(key: K, label: string, options: [NonNullable<LiveDirectoryFilters[K]>, string][]) =>
  <View style={{gap: 6}}><Text variant="labelMedium">{label}</Text>
   <ScrollView horizontal contentContainerStyle={{gap: 8}}>
    <Chip selected={!filters[key]} onPress={()=>{setFilters({...filters,[key]:undefined});setPage(1);}}>全部</Chip>
    {options.map(([value,name])=><Chip key={value} selected={filters[key]===value} onPress={()=>{setFilters({...filters,[key]:value});setPage(1);}}>{name}</Chip>)}
   </ScrollView>
  </View>;
 const submit=()=>{setSearch(draft.trim());setPage(1);};
 const hasFilters=Object.values(filters).some(Boolean);
 const clearSearch=()=>{setDraft('');setSearch('');setPage(1);};
 const clearFilters=()=>{setFilters({});setParent(undefined);setPage(1);};
 return <SafeAreaView style={themed.page} edges={['top','bottom','left','right']}>
  <Appbar.Header statusBarHeight={0}><Appbar.Content title={labels[kind]} /><Appbar.Action icon="refresh" accessibilityLabel="刷新真实目录" onPress={()=>void q.refetch()}/><ThemeAction /></Appbar.Header>
  <MainMenu active={menus[kind]} />
  <FlatList data={q.isError?[]:q.data?.items??[]} keyExtractor={item=>item.id} contentContainerStyle={styles.content} refreshing={q.isRefetching} onRefresh={()=>void q.refetch()}
   ListHeaderComponent={<View style={{gap:12}}>
    <DirectorySearch maxLength={100} placeholder={`搜索${labels[kind]}名称`} value={draft}
      onChangeText={setDraft} onSubmitEditing={submit} onIconPress={submit} onClearIconPress={clearSearch}
      returnKeyType="search" expanded={filtersOpen} hasFilters={hasFilters}
      onToggleFilters={()=>setFiltersOpen(open=>!open)} />
    {filtersOpen && <View style={themed.section}>
      <View style={styles.between}><Text variant="titleSmall">筛选</Text>
        <Button compact disabled={!hasFilters && !parent} onPress={clearFilters}>重置筛选</Button>
      </View>
    {kind==='team' && <>
      {filterRow('region','赛区',(['CN','Pacific','EMEA','Americas'] as const).map(r=>[r,regionLabels[r]]))}
      {filterRow('teamStatus','运营状态',[['1','现役'],['2','已解散']])}
    </>}
    {kind==='player' && <>
      {filterRow('careerType','身份',[['1','选手'],['2','管理']])}
      <Text variant="labelMedium">国家与地区{filters.country ? ` · ${filters.country}` : ''}</Text>
      {regions.isPending || regions.isError ? <QueryState loading={regions.isPending} error={regions.error} retry={()=>void regions.refetch()}/> :
       <ScrollView horizontal contentContainerStyle={{gap:8}}>
        <Chip selected={!filters.country} onPress={()=>{setParent(undefined);setFilters({...filters,country:undefined});setPage(1);}}>全部</Chip>
        {parent && <Chip onPress={()=>setParent(undefined)}>返回地区</Chip>}
        {regions.data.map(r=><Chip key={r.name} selected={filters.country===r.name}
         onPress={()=>{
          if(!parent&&r.id&&r.name!=='中国'){setParent(r.id);return;}
          setFilters({...filters,country:r.name});setPage(1);
         }}>{r.name}</Chip>)}
       </ScrollView>}
    </>}
    {kind==='tournament' && <>
      {filterRow('region','赛区',(['CN','Pacific','EMEA','Americas'] as const).map(r=>[r,regionLabels[r]]))}
      {filterRow('level','等级',(['S','A','B','C'] as const).map(l=>[l,l+'级']))}
      {filterRow('year','年份',Array.from({length:year-2019},(_,i)=>[String(year-i),String(year-i)]))}
      {filterRow('eventStatus','状态',[['1','未开始'],['2','进行中'],['3','已结束']])}
    </>}
    </View>}
    <Text variant="labelMedium" style={themed.muted}>{q.isError?'—':q.data?.total??'—'} 项</Text>
   </View>}
   renderItem={({item})=><Card style={{backgroundColor:theme.colors.surface}} onPress={()=>router.push(`/entities/${kind}/${item.id}`)}><Card.Content><View style={styles.row}><RemoteAvatar size={44} url={item.iconUrl} label={item.name}/><View style={{flex:1}}><Text variant="titleMedium">{item.name}</Text><Text style={themed.muted}>{item.subtitle}</Text></View></View></Card.Content></Card>}
   ListEmptyComponent={q.isPending||q.isError?<QueryState loading={q.isPending} error={q.error} retry={()=>void q.refetch()}/>:<EmptyState title="暂无匹配资料" message="上游未返回匹配记录，请调整搜索。"/>}
   ListFooterComponent={q.data&&!q.isError?<View style={styles.between}><IconButton icon="chevron-left" accessibilityLabel="上一页" disabled={page===1} onPress={()=>setPage(p=>p-1)}/><Text>{page} / {Math.max(1,Math.ceil(q.data.total/q.data.pageSize))}</Text><IconButton icon="chevron-right" accessibilityLabel="下一页" disabled={!q.data.hasMore} onPress={()=>setPage(p=>p+1)}/></View>:undefined}/>
 </SafeAreaView>;
}
