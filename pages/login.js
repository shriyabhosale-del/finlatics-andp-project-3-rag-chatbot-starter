import { signIn } from 'next-auth/react';
import { useState } from 'react';

export default function LoginPage() {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();
    const result=await signIn('credentials',{redirect:false,email,password});
    if (result?.ok) window.location.href='/'; else setError('Invalid email or password');
  }
  return <main className="login-shell"><form className="login-card" onSubmit={submit}><div className="brand-mark">A</div><h1>Welcome back</h1><p>Sign in to continue to your document workspace.</p>{error&&<div className="error-banner">{error}</div>}<label>Email<input type="email" value={email} onChange={(e)=>setEmail(e.target.value)} required /></label><label>Password<input type="password" value={password} onChange={(e)=>setPassword(e.target.value)} required /></label><button className="primary-button" type="submit">Sign in</button></form></main>;
}
