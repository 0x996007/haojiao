import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type ComponentRef } from 'react';
import { ScrollView, type ScrollViewProps, View } from 'react-native';
import { intersectsViewport } from '../data/live-poll-policy';

const Viewport = createContext<{ offset: number; height: number; revision: number } | null>(null);

/** Match rows use content-relative coordinates, including nested detail sections. */
export function MatchScrollView({children,onScroll,onLayout,onContentSizeChange,...props}:ScrollViewProps) {
  const [viewport,setViewport]=useState({offset:0,height:0,revision:0});
  return <ScrollView {...props} scrollEventThrottle={64}
    onLayout={e=>{const height=e.nativeEvent.layout.height;setViewport(v=>({...v,height}));onLayout?.(e);}}
    onContentSizeChange={(w,h)=>{setViewport(v=>({...v,revision:v.revision+1}));onContentSizeChange?.(w,h);}}
    onScroll={e=>{
      const {contentOffset,layoutMeasurement}=e.nativeEvent;
      setViewport(v=>({...v,offset:contentOffset.y,height:layoutMeasurement.height}));onScroll?.(e);
    }}>
    <Viewport.Provider value={viewport}><Content>{children}</Content></Viewport.Provider>
  </ScrollView>;
}
const ContentRef = createContext<React.RefObject<ComponentRef<typeof View> | null> | null>(null);
function Content({ children }: { children: ReactNode }) {
  const ref=useRef<ComponentRef<typeof View>>(null);
  return <View ref={ref} collapsable={false} style={{gap:14}}><ContentRef.Provider value={ref}>{children}</ContentRef.Provider></View>;
}

export function MeasuredMatchRow({ children }: {children: (visible: boolean)=>ReactNode}) {
  const viewport=useContext(Viewport);
  const content=useContext(ContentRef);
  const ref=useRef<ComponentRef<typeof View>>(null);
  const [layout,setLayout]=useState<{top:number;height:number}>();
  const measure=useCallback(()=>{
    if(content?.current) ref.current?.measureLayout(content.current,(_x,top,_w,height)=>setLayout({top,height}),()=>setLayout(undefined));
  },[content]);
  const revision=viewport?.revision;
  useEffect(()=>{measure();},[measure,revision]);
  return <View ref={ref} collapsable={false} onLayout={measure}>
    {children(!!(layout&&viewport&&intersectsViewport(layout.top,layout.height,viewport.offset,viewport.height)))}
  </View>;
}
