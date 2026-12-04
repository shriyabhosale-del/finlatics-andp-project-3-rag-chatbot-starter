import { signIn } from 'next-auth/react';
import { useState } from 'react';

export default function LoginPage() {
  const [mode,setMode]=useState('login');
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        if (password !== confirmPassword) throw new Error('Passwords do not match');

        const registration = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, confirmPassword })
        });
        const result = await registration.json();
        if (!registration.ok) throw new Error(result.error?.message || 'Account creation failed');
      }

      const login = await signIn('credentials', { redirect:false, email, password });
      if (!login?.ok) throw new Error(mode === 'signup' ? 'Account created, but login failed' : 'Invalid email or password');
      window.location.href='/';
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return <main className="login-shell"><form className="login-card" onSubmit={submit}>
    <div className="brand-mark">A</div>
    <h1>{mode === 'signup' ? 'Create account' : 'Welcome back'}</h1>
    <p>{mode === 'signup' ? 'Create your credentials to start using the workspace.' : 'Sign in to continue to your document workspace.'}</p>
    {error&&<div className="error-banner">{error}</div>}
    {mode === 'signup' && <label>Full name<input type="text" value={name} onChange={(e)=>setName(e.target.value)} minLength={2} maxLength={100} required /></label>}
    <label>Email<input type="email" value={email} onChange={(e)=>setEmail(e.target.value)} autoComplete="email" required /></label>
    <label>Password<input type="password" value={password} onChange={(e)=>setPassword(e.target.value)} minLength={8} maxLength={128} autoComplete={mode==='signup'?'new-password':'current-password'} required /></label>
    {mode === 'signup' && <label>Confirm password<input type="password" value={confirmPassword} onChange={(e)=>setConfirmPassword(e.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></label>}
    <button className="primary-button" type="submit" disabled={loading}>{loading ? 'Please wait…' : (mode === 'signup' ? 'Sign up' : 'Sign in')}</button>
    <button type="button" className="ghost-button" style={{width:'100%',marginTop:'10px'}} onClick={()=>{setError('');setMode(mode==='signup'?'login':'signup');}}>
      {mode === 'signup' ? 'Already have an account? Sign in' : 'New user? Create an account'}
    </button>
  </form></main>;
}
