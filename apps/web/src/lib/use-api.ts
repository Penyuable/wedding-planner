'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, message } from './client-api';

export function useApi<T>(path: string) {
  const [state,setState]=useState<{path:string;data?:T;error:string}>({path:'',error:''});
  const [version,setVersion]=useState(0);
  const reload=useCallback(()=>setVersion(value=>value+1),[]);
  useEffect(()=>{
    const controller=new AbortController();
    void api<T>(path,{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setState({path,data,error:''});})
      .catch(error=>{if(!controller.signal.aborted)setState({path,error:message(error)});});
    return ()=>controller.abort();
  },[path,version]);
  return {data:state.path===path?state.data:undefined,error:state.path===path?state.error:'',loading:state.path!==path,reload};
}
