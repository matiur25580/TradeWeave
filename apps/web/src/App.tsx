import { useEffect, useState, type FormEvent } from 'react';
import { ProcurementWorkspace } from './ProcurementWorkspace.js';

type ApiStatus = 'checking' | 'online' | 'offline';
type User = { id: string; name: string; email: string };
type Organization = { id: string; name: string; slug: string; role: 'owner' | 'admin' | 'member' | 'viewer' };
type Member = { membershipId: string; userId: string; name: string; email: string; role: string; joinedAt: string };
type Supplier = { id: string; supplierCode: string; name: string; supplierType: string; status: string; countryCode: string; primaryContact?: { name?: string; email?: string } };

async function request<T>(path: string, token?: string, organizationId?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (organizationId) headers.set('X-Organization-Id', organizationId);
  const response = await fetch(`/api/v1${path}`, { ...init, headers, credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(payload?.error?.message ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState('');
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierCode, setSupplierCode] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierType, setSupplierType] = useState('manufacturer');
  const [supplierCountry, setSupplierCountry] = useState('US');
  const [supplierQuery, setSupplierQuery] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [newOrganization, setNewOrganization] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<'admin' | 'member' | 'viewer'>('member');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadWorkspace(accessToken: string) {
    const [profile, orgResult] = await Promise.all([
      request<{ user: User }>('/auth/me', accessToken),
      request<{ organizations: Organization[] }>('/organizations', accessToken),
    ]);
    setUser(profile.user);
    setOrganizations(orgResult.organizations);
    setOrganizationId((current) => current || orgResult.organizations[0]?.id || '');
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/health', { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('API health check failed'); setApiStatus('online'); })
      .catch(() => { if (!controller.signal.aborted) setApiStatus('offline'); });
    request<{ accessToken: string }>('/auth/refresh').then(async (session) => {
      setToken(session.accessToken);
      await loadWorkspace(session.accessToken);
    }).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!token || !organizationId) { setMembers([]); return; }
    request<{ members: Member[] }>('/organizations/members', token, organizationId)
      .then((result) => setMembers(result.members))
      .catch(() => setMembers([]));
  }, [token, organizationId]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const body = mode === 'register' ? { name, email, password, organizationName } : { email, password };
      const result = await request<{ accessToken: string }>('/auth/' + (mode === 'register' ? 'register' : 'login'), undefined, undefined, { method: 'POST', body: JSON.stringify(body) });
      setToken(result.accessToken);
      await loadWorkspace(result.accessToken);
      setPassword('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }

  async function createOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      const result = await request<{ organization: Organization }>('/organizations', token, undefined, { method: 'POST', body: JSON.stringify({ name: newOrganization }) });
      setOrganizations((current) => [...current, result.organization]);
      setOrganizationId(result.organization.id); setNewOrganization('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create organization.'); }
  }

  async function createSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      await request('/suppliers', token, organizationId, { method: 'POST', body: JSON.stringify({ supplierCode, name: supplierName, supplierType, countryCode: supplierCountry }) });
      const result = await request<{ suppliers: Supplier[] }>('/suppliers?limit=50', token, organizationId);
      setSuppliers(result.suppliers); setSupplierCode(''); setSupplierName('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create supplier.'); }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      await request('/organizations/members', token, organizationId, { method: 'POST', body: JSON.stringify({ email: memberEmail, role: memberRole }) });
      const result = await request<{ members: Member[] }>('/organizations/members', token, organizationId);
      setMembers(result.members); setMemberEmail('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to add member.'); }
  }

  async function signOut() {
    await request<void>('/auth/logout', undefined, undefined, { method: 'POST' }).catch(() => undefined);
    setUser(null); setToken(''); setOrganizations([]); setOrganizationId(''); setMembers([]);
  }

  useEffect(() => {
    if (!token || !organizationId) { setSuppliers([]); return; }
    request<{ suppliers: Supplier[] }>(`/suppliers?limit=50&q=${encodeURIComponent(supplierQuery)}`, token, organizationId)
      .then((result) => setSuppliers(result.suppliers))
      .catch(() => setSuppliers([]));
  }, [token, organizationId, supplierQuery]);

  const activeOrganization = organizations.find((organization) => organization.id === organizationId);

  return (
    <main className="shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="TradeWeave home"><span className="brand-mark">T</span><span>TradeWeave</span></a>
        <span className="environment">IDENTITY & TENANCY</span>
      </nav>
      {!user ? (
        <section className="auth-layout">
          <div className="auth-intro">
            <p className="eyebrow">YOUR GLOBAL TRADE WORKSPACE</p>
            <h1>One identity.<br />Every organization.</h1>
            <p className="intro">Securely coordinate teams and workspaces across your global trade operations.</p>
            <div className="status-card"><span className={`status-dot ${apiStatus}`} /><span>API status</span><strong>{apiStatus === 'checking' ? 'Checking…' : apiStatus === 'online' ? 'Connected' : 'Unavailable'}</strong></div>
          </div>
          <form className="auth-card" onSubmit={submitAuth}>
            <div className="tabs"><button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign in</button><button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create account</button></div>
            <h2>{mode === 'register' ? 'Create your workspace' : 'Welcome back'}</h2>
            <p className="muted">{mode === 'register' ? 'Start with your identity and first organization.' : 'Sign in to access your organization.'}</p>
            {mode === 'register' && <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required autoComplete="name" /></label>}
            <label>Work email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} maxLength={128} required autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /></label>
            {mode === 'register' && <label>Organization name<input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} minLength={2} maxLength={120} required /></label>}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create secure account' : 'Sign in securely'}</button>
            <p className="hint">Passwords must contain at least 12 characters.</p>
          </form>
        </section>
      ) : (
        <section className="workspace">
          <div className="welcome-row"><div><p className="eyebrow">TRADEWEAVE WORKSPACE</p><h1>Good to see you, {user.name.split(' ')[0]}.</h1><p className="intro">Your identity is verified. Choose an organization to continue.</p></div><button className="secondary" onClick={signOut}>Sign out</button></div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="workspace-grid">
            <article className="panel"><div className="panel-heading"><div><p className="eyebrow">TENANT CONTEXT</p><h2>Your organizations</h2></div><span className="count">{organizations.length}</span></div>
              <label>Active organization<select value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}><option value="">Select organization</option>{organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name} · {organization.role}</option>)}</select></label>
              {activeOrganization && <div className="org-summary"><strong>{activeOrganization.name}</strong><span>{activeOrganization.slug}</span><span className={`role role-${activeOrganization.role}`}>{activeOrganization.role}</span></div>}
              <form className="create-org" onSubmit={createOrganization}><label>Create another organization<input value={newOrganization} onChange={(event) => setNewOrganization(event.target.value)} minLength={2} maxLength={120} placeholder="e.g. Northstar Imports" required /></label><button className="secondary">Create organization</button></form>
            </article>
            <article className="panel"><div className="panel-heading"><div><p className="eyebrow">ACCESS CONTROL</p><h2>Organization members</h2></div><span className="count">{members.length}</span></div>
              {!organizationId ? <p className="muted">Select an organization to view its members.</p> : members.length === 0 ? <p className="muted">No active members found.</p> : <div className="member-list">{members.map((member) => <div className="member" key={member.membershipId}><span className="avatar">{member.name.slice(0, 1).toUpperCase()}</span><div><strong>{member.name}</strong><span>{member.email}</span></div><span className={`role role-${member.role}`}>{member.role}</span></div>)}</div>}
              {activeOrganization && (activeOrganization.role === 'owner' || activeOrganization.role === 'admin') && <form className="create-org" onSubmit={addMember}><label>Add an existing TradeWeave user<input type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="colleague@company.com" required /></label><label>Organization role<select value={memberRole} onChange={(event) => setMemberRole(event.target.value as 'admin' | 'member' | 'viewer')}><option value="member">Member</option><option value="viewer">Viewer</option><option value="admin">Admin</option></select></label><button className="secondary">Add member</button></form>}
              <p className="hint">Membership and permissions are resolved by the API for every organization-scoped request.</p>
            </article>
          </div>
          <article className="panel supplier-panel">
            <div className="panel-heading"><div><p className="eyebrow">TRADE NETWORK</p><h2>Supplier directory</h2></div><span className="count">{suppliers.length}</span></div>
            <label>Search suppliers<input value={supplierQuery} onChange={(event) => setSupplierQuery(event.target.value)} placeholder="Search name or supplier code" /></label>
            {!organizationId ? <p className="muted">Select an organization to view its suppliers.</p> : suppliers.length === 0 ? <p className="muted">No suppliers yet. Add your first trusted trade partner.</p> : <div className="supplier-list">{suppliers.map((supplier) => <div className="supplier-row" key={supplier.id}><div className="supplier-monogram">{supplier.name.slice(0, 1).toUpperCase()}</div><div className="supplier-main"><strong>{supplier.name}</strong><span>{supplier.supplierCode} · {supplier.supplierType.replaceAll('-', ' ')}</span></div><span className={`supplier-status status-${supplier.status}`}>{supplier.status.replaceAll('_', ' ')}</span><span className="supplier-country">{supplier.countryCode}</span></div>)}</div>}
            {activeOrganization && activeOrganization.role !== 'viewer' && <form className="supplier-form" onSubmit={createSupplier}><label>Supplier code<input value={supplierCode} onChange={(event) => setSupplierCode(event.target.value)} minLength={2} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_-]{1,31}" placeholder="SUP-001" required /></label><label>Supplier name<input value={supplierName} onChange={(event) => setSupplierName(event.target.value)} minLength={2} maxLength={160} placeholder="Acme Components Ltd." required /></label><div className="supplier-fields"><label>Supplier type<select value={supplierType} onChange={(event) => setSupplierType(event.target.value)}><option value="manufacturer">Manufacturer</option><option value="distributor">Distributor</option><option value="service-provider">Service provider</option><option value="freight-forwarder">Freight forwarder</option><option value="broker">Broker</option><option value="other">Other</option></select></label><label>Country code<input value={supplierCountry} onChange={(event) => setSupplierCountry(event.target.value.toUpperCase())} minLength={2} maxLength={2} pattern="[A-Za-z]{2}" required /></label></div><button className="secondary">Add supplier</button></form>}
            <p className="hint">Supplier records are isolated by the server-verified organization context. Changes are recorded in supplier history.</p>
          </article>
          {activeOrganization && <ProcurementWorkspace token={token} organizationId={organizationId} role={activeOrganization.role} />}
        </section>
      )}
      <footer>TradeWeave · Milestone 3 · Supplier directory & tenant-scoped trade partners</footer>
    </main>
  );
}
