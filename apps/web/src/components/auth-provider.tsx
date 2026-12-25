'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import type { Session, Subscription } from '@supabase/supabase-js';
import { browserSupabase } from '../lib/supabase-browser';
import { message } from '../lib/client-api';

const AuthContext = createContext<{session:Session|null;loading:boolean;error:string}>({session:null,loading:true,error:''});
export function AuthProvider({children}:{children:React.ReactNode}) {
  const [session,setSession] = useState<Session|null>(null), [loading,setLoading] = useState(true), [error,setError] = useState('');
  useEffect(()=>{
    let active=true, subscription:Subscription|undefined;
    void (async()=>{
      await Promise.resolve();
      if(!active)return;
      try {
        const client = browserSupabase();
        subscription = client.auth.onAuthStateChange((_event,current)=>{setSession(current);setLoading(false);}).data.subscription;
        const {data,error:authError} = await client.auth.getSession();
        if(!active)return;
        if(authError) setError(authError.message);
        setSession(data.session);setLoading(false);
      } catch(error) {if(active){setError(message(error));setLoading(false);}}
    })();
    return ()=>{active=false;subscription?.unsubscribe();};
  },[]);
  return <AuthContext.Provider value={{session,loading,error}}>{children}</AuthContext.Provider>;
}
export const useAuth = ()=>useContext(AuthContext);
