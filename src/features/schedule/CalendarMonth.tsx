import { View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { monthDays, shiftMonth, type CalendarQuery } from '../../data/calendar';
import { useCalendar } from '../../data/live-repository';
import { QueryState, styles } from '../../components/common';
export function CalendarMonth({month,onMonth,selected,onSelect,filters}:{month:string;onMonth:(m:string)=>void;selected:string;onSelect:(d:string)=>void;filters:Pick<CalendarQuery,'region'|'level'>}) {
 const result=useCalendar({month,region:filters.region,level:filters.level},true);
 const offset=(new Date(`${month}-01T00:00:00Z`).getUTCDay()+6)%7;
 const days=monthDays(month);
 const counts=new Map(result.isError?[]:result.data?.days.map(d=>[d.date,d.count]));
 return <View style={{gap:8}}>
  <View style={styles.between}><IconButton icon="chevron-left" accessibilityLabel="上个月" onPress={()=>onMonth(shiftMonth(month,-1))}/><Text variant="titleMedium">{month}</Text><IconButton icon="chevron-right" accessibilityLabel="下个月" onPress={()=>onMonth(shiftMonth(month,1))}/></View>
  <Text variant="bodySmall">计数按赛区、等级筛选；不含比赛状态。— 表示上游未提供，不能视为 0 场。</Text>
  <View style={{flexDirection:'row'}}>{['一','二','三','四','五','六','日'].map(d=><Text key={d} style={{width:'14.2857%',textAlign:'center'}}>{d}</Text>)}</View>
  <View style={{flexDirection:'row',flexWrap:'wrap'}}>
   {Array.from({length:offset},(_,i)=><View key={`blank-${i}`} style={{width:'14.2857%'}}/>)}
   {days.map(date=><View key={date} style={{width:'14.2857%',alignItems:'center',paddingVertical:3}}>
    <Button compact mode={selected===date?'contained':'text'} style={{minWidth:0}} contentStyle={{minWidth:0}} labelStyle={{marginHorizontal:0}} accessibilityLabel={`${date}，${counts.get(date)==null?'场次未提供':`${counts.get(date)} 场`}`} onPress={()=>onSelect(date)}>{Number(date.slice(-2))}</Button>
    <Text variant="labelSmall">{counts.get(date)??'—'}</Text>
   </View>)}
  </View>
  {(result.isPending||result.isError)&&<QueryState loading={result.isPending} error={result.error} retry={()=>void result.refetch()}/>}
 </View>;
}
