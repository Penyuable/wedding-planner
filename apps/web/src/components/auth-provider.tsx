'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { browserSupabase } from '../lib/supabase-browser';
import { message } from '../lib/client-api';

const AuthContext = createContext<{session:Session|null;loading:boolean;error:string}>({session:null,loading:true,error:''});
export function AuthProvider({children}:{children:React.ReactNode}) {
  const [session,setSession] = useState<Session|null>(null), [loading,setLoading] = useState(true), [error,setError] = useState('');
  useEffect(()=>{
    try {
      const client = browserSupabase();
      const {data:{subscription}} = client.auth.onAuthStateChange((_event,current)=>{setSession(current);setLoading(false);});
      void client.auth.getSession().then(({data,error:authError})=>{if(authError) setError(authError.message); setSession(data.session);setLoading(false);}).catch(error=>{setError(message(error));setLoading(false);});
      return ()=>subscription.unsubscribe();
    } catch(error) {setError(message(error));setLoading(false);}
  },[]);
  return <AuthContext.Provider value={{session,loading,error}}>{children}</AuthContext.Provider>;
}
export const useAuth = ()=>useContext(AuthContext);
