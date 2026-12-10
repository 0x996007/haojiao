import { useLiveSurface } from '../../components/use-live-surface';
import { RemoteAvatar } from '../../components/RemoteAvatar';
import {useState} from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import {Button,Chip,Dialog,Portal,SegmentedButtons,Text, useTheme } from 'react-native-paper';
import {useMatchData} from '../../data/match-data-repository';
import { EmptyState, QueryState, SourceNotice, styles, useScreenStyles } from '../../components/common';
import {StatsTable} from './StatsTable';
const reasons={time:'时间耗尽',spike:'爆能器爆炸',elimination:'消灭对方',defuse:'拆除爆能器'};
export function LiveMatchData({id,hidden,status,homeName,awayName}:{id:string;hidden:boolean;status:number|null;homeName:string;awayName:string}) {
  const theme = useTheme();
  const themed = useScreenStyles();
 const active=useLiveSurface();
 const result=useMatchData(id,status,active&&!hidden);
 const [map,setMap]=useState('all');
 const [side,setSide]=useState('all');
 const [round,setRound]=useState<number|null>(null);
 const data=result.data;
 const selected=data?.maps.find(m=>m.id===map);
 const roundData=selected?.rounds.find(r=>r.number===round);
 const rows=data?.stats.filter(p=>p.mapId===(map==='all'?null:map)&&p.side===side)??[];
 const names={home:selected?.homeName??homeName,away:selected?.awayName??awayName};
 if(hidden)return <EmptyState title="比赛数据已隐藏" message="单图比分、回合与双方选手统计均受防剧透保护。"/>;
 return <View style={{gap:16}}>
  <View style={styles.between}><Text variant="titleLarge">比赛数据</Text><Button icon="refresh" loading={result.isRefetching} onPress={()=>void result.refetch()}>刷新数据</Button></View>
  {result.isPending||result.isError||!data?<QueryState loading={result.isPending} error={result.error} retry={()=>void result.refetch()}/>:<>
   <SourceNotice source={data.source}/>
   <View style={themed.section}><Text variant="titleMedium">地图比分 · 回合数</Text>
    {!data.maps.length&&<Text>上游未提供单图记录。</Text>}
    {data.maps.map(m=><Pressable key={m.id} accessibilityRole="button" onPress={()=>{setMap(m.id);setRound(null);}} style={[styles.between,{paddingVertical:8}]}>
     <RemoteAvatar size={32} url={m.iconUrl} label={m.name}/><Text style={{flex:1}}>{m.number}. {m.name}</Text><Text variant="titleMedium">{m.dropped?'已弃用':`${m.homeRounds??'—'} : ${m.awayRounds??'—'}`}</Text>
     <Text style={themed.muted}>{m.ended===true?'已结束':m.ended===false?'未结束':'状态未提供'}</Text>
    </Pressable>)}
   </View>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
    <Chip selected={map==='all'} onPress={()=>{setMap('all');setRound(null);}}>全场</Chip>
    {data.maps.map(m=><Chip key={m.id} selected={map===m.id} onPress={()=>{setMap(m.id);setRound(null);}}>{m.number}. {m.name}</Chip>)}
   </ScrollView>
   {map!=='all'&&!selected&&<Text>该单图已不在最新响应中，请重新选择。</Text>}
   {selected&&<View style={themed.section}><Text variant="titleMedium">回合记录 · {selected.name}</Text>
    <Text variant="bodySmall">绿色：{names.home}获胜 · 棕色：{names.away}获胜 · 灰色：胜方未提供</Text>
    {selected.rounds.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{selected.rounds.map(r=><Pressable key={r.number} accessibilityRole="button" accessibilityLabel={`第${r.number}回合`} onPress={()=>setRound(r.number)} style={{width:40,height:44,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:r.winner==='home'?theme.colors.primaryContainer:r.winner==='away'?theme.colors.tertiaryContainer:theme.colors.elevation.level1}}><Text>{r.number}</Text></Pressable>)}</View>:<Text>上游未提供该图回合记录。</Text>}
   </View>}
   <SegmentedButtons value={side} onValueChange={setSide} buttons={[{value:'all',label:'全部'},{value:'attack',label:'进攻'},{value:'defense',label:'防守'}]}/>
   {(['home','away'] as const).map(camp=><View key={camp} style={themed.section}><Text variant="titleMedium">{names[camp]}</Text>
    {rows.some(p=>p.camp===camp)?<StatsTable live players={rows.filter(p=>p.camp===camp)}/>:<Text>上游未提供本队在当前地图/攻防范围的选手统计。</Text>}
   </View>)}
   <Text variant="bodySmall" style={themed.muted}>全场直接使用上游汇总；不平均单图比例。攻防缺失的 Clutch、多杀、Ace 显示 —。多杀为 2–5 杀次数之和；百分比沿用上游单位。选手按本场主客方归属。</Text>
  </>}
  <Portal><Dialog visible={!!roundData&&!result.isError} onDismiss={()=>setRound(null)}><Dialog.Title>第 {round} 回合</Dialog.Title><Dialog.Content><Text style={{lineHeight:24}}>
   胜方：{roundData?.winner?names[roundData.winner]:'未提供'}{'\n'}胜方阵营：{roundData?.winningSide==='attack'?'进攻':roundData?.winningSide==='defense'?'防守':'未提供'}{'\n'}结束方式：{roundData?.reason?reasons[roundData.reason]:'未提供'}{'\n\n'}装备、经济及击杀时间线尚未接入。
  </Text></Dialog.Content><Dialog.Actions><Button onPress={()=>setRound(null)}>关闭</Button></Dialog.Actions></Dialog></Portal>
 </View>;
}
