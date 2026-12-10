import { useEffect, useRef } from 'react';

/** Synchronize on entering a visible foreground surface, leaving initial fetch to the query. */
export function useLiveResume(onScreen: boolean, eligible: boolean, hasData: boolean, refetch: (options: {cancelRefetch: boolean}) => unknown) {
  const previous = useRef(false);
  useEffect(() => {
    if (onScreen && !previous.current && eligible && hasData) void refetch({cancelRefetch:false});
    previous.current=onScreen;
  },[onScreen,eligible,hasData,refetch]);
}
