'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, message } from './client-api';

export function useApi<T>(path: string) {
  const [state,setState]=useState<{path:string;data?:T;error:string;errorCode?:string}>({path:'',error:''});
  const [version,setVersion]=useState(0);
  const reload=useCallback(()=>setVersion(value=>value+1),[]);
  useEffect(()=>{
    const controller=new AbortController();
    void api<T>(path,{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setState({path,data,error:''});})
      .catch(error=>{if(!controller.signal.aborted)setState({path,error:message(error),errorCode:error instanceof ApiError?error.code:undefined});});
    return ()=>controller.abort();
  },[path,version]);
  return {data:state.path===path?state.data:undefined,error:state.path===path?state.error:'',errorCode:state.path===path?state.errorCode:undefined,loading:state.path!==path,reload};
}
