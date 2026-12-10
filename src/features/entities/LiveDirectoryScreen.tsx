import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar, Avatar, Button, Card, IconButton, Searchbar, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { useLiveDirectory } from '../../data/live-repository';
import type { EntityKind } from '../../data/entity-contracts';
import { EmptyState, MainMenu, QueryState, SourceNotice, styles } from '../../components/common';
const labels={team:'战队',player:'选手',tournament:'赛事'};
const menus={team:'teams',player:'players',tournament:'tournaments'};
export default function LiveDirectoryScreen({kind}:{kind:EntityKind}) {
 const [draft,setDraft]=useState('');
 const [search,setSearch]=useState('');
 const [page,setPage]=useState(1);
 const q=useLiveDirectory(kind,search,page);
 const submit=()=>{setSearch(draft.trim());setPage(1);};
 return <SafeAreaView style={styles.page} edges={['top','bottom','left','right']}>
  <Appbar.Header statusBarHeight={0}><Appbar.Content title={labels[kind]} /><Appbar.Action icon="refresh" accessibilityLabel="刷新真实目录" onPress={()=>void q.refetch()}/></Appbar.Header>
  <MainMenu active={menus[kind]} />
  <FlatList data={q.isError?[]:q.data?.items??[]} keyExtractor={item=>item.id} contentContainerStyle={styles.content} refreshing={q.isRefetching} onRefresh={()=>void q.refetch()}
   ListHeaderComponent={<View style={{gap:14}}><SourceNotice source={q.data?.source}/><Text variant="headlineMedium">{labels[kind]}资料库</Text>
    <Searchbar maxLength={100} placeholder={`搜索${labels[kind]}名称`} value={draft} onChangeText={setDraft} onSubmitEditing={submit}/>
    <View style={styles.between}><Button onPress={submit}>搜索</Button><Text>{q.isError?'—':q.data?.total??'—'} 项</Text><Button onPress={()=>{setDraft('');setSearch('');setPage(1);}}>清除</Button></View>
    <Text style={styles.muted}>号角接口原始排序。已接入搜索与分页；高级筛选尚未接通。</Text>
   </View>}
   renderItem={({item})=><Card style={{backgroundColor:'#FFFFFF'}} onPress={()=>router.push(`/entities/${kind}/${item.id}`)}><Card.Content><View style={styles.row}><Avatar.Text size={44} label={item.name.slice(0,2)}/><View style={{flex:1}}><Text variant="titleMedium">{item.name}</Text><Text style={styles.muted}>{item.subtitle}</Text></View></View></Card.Content></Card>}
   ListEmptyComponent={q.isPending||q.isError?<QueryState loading={q.isPending} error={q.error} retry={()=>void q.refetch()}/>:<EmptyState title="暂无匹配资料" message="上游未返回匹配记录，请调整搜索。"/>}
   ListFooterComponent={q.data&&!q.isError?<View style={styles.between}><IconButton icon="chevron-left" accessibilityLabel="上一页" disabled={page===1} onPress={()=>setPage(p=>p-1)}/><Text>{page} / {Math.max(1,Math.ceil(q.data.total/q.data.pageSize))}</Text><IconButton icon="chevron-right" accessibilityLabel="下一页" disabled={!q.data.hasMore} onPress={()=>setPage(p=>p+1)}/></View>:undefined}/>
 </SafeAreaView>;
}
