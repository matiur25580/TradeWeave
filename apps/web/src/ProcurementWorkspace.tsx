import { useEffect, useState, type FormEvent } from 'react';

type Supplier = { id: string; supplierCode: string; name: string; status: string };
type PurchaseOrder = { id: string; purchaseOrderNumber: string; supplierId: string; supplier?: { name: string; supplierCode: string }; status: string; currency: string; subtotal: number; lines: Array<{ description: string; quantity: number; unitPrice: number; lineTotal: number }>; expectedDeliveryDate?: string };
async function api<T>(path: string, token: string, organizationId: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('X-Organization-Id', organizationId);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api/v1' + path, { ...init, headers, credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(payload?.error?.message ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}
const money = (value: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
export function ProcurementWorkspace({ token, organizationId, role }: { token: string; organizationId: string; role: string }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('0');
  const [currency, setCurrency] = useState('USD');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canWrite = role !== 'viewer';
  const canApprove = role === 'owner' || role === 'admin';

  async function refresh() {
    const [supplierResult, orderResult] = await Promise.all([
      api<{ suppliers: Supplier[] }>('/suppliers?limit=100&status=active', token, organizationId),
      api<{ purchaseOrders: PurchaseOrder[] }>('/purchase-orders?limit=50' + (statusFilter ? '&status=' + statusFilter : ''), token, organizationId),
    ]);
    setSuppliers(supplierResult.suppliers);
    setOrders(orderResult.purchaseOrders);
    setSupplierId((current) => current || supplierResult.suppliers[0]?.id || '');
  }
  useEffect(() => { setError(''); void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load procurement data.')); }, [token, organizationId, statusFilter]);

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/purchase-orders', token, organizationId, { method: 'POST', body: JSON.stringify({
        supplierId, currency, lines: [{ description, quantity: Number(quantity), unitPrice: Number(unitPrice) }],
        ...(expectedDeliveryDate ? { expectedDeliveryDate: new Date(expectedDeliveryDate + 'T00:00:00.000Z').toISOString() } : {}),
      }) });
      setDescription(''); setQuantity('1'); setUnitPrice('0'); setExpectedDeliveryDate('');
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create purchase order.'); }
    finally { setBusy(false); }
  }
  async function transition(orderId: string, action: string) {
    setBusy(true); setError('');
    try {
      await api('/purchase-orders/' + orderId + '/transitions', token, organizationId, { method: 'POST', body: JSON.stringify({ action }) });
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update purchase order.'); }
    finally { setBusy(false); }
  }
  const actions: Record<string, Array<{ action: string; label: string }>> = {
    draft: [{ action: 'submit', label: 'Submit for approval' }],
    submitted: canApprove ? [{ action: 'approve', label: 'Approve' }, { action: 'cancel', label: 'Cancel' }] : [],
    approved: canApprove ? [{ action: 'issue', label: 'Issue PO' }, { action: 'cancel', label: 'Cancel' }] : [],
    issued: [{ action: 'acknowledge', label: 'Acknowledge receipt' }, ...(canApprove ? [{ action: 'cancel', label: 'Cancel' }] : [])],
    acknowledged: canApprove ? [{ action: 'close', label: 'Close order' }] : [],
  };
  return <article className="panel supplier-panel">
    <div className="panel-heading"><div><p className="eyebrow">PROCUREMENT OPERATIONS · MILESTONE 4</p><h2>Purchase orders</h2></div><span className="count">{orders.length}</span></div>
    {error && <p className="error" role="alert">{error}</p>}
    <label>Filter by lifecycle<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option>{['draft','submitted','approved','issued','acknowledged','closed','cancelled'].map((status) => <option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select></label>
    {!organizationId ? <p className="muted">Select an organization to view purchase orders.</p> : orders.length === 0 ? <p className="muted">No purchase orders match this filter.</p> : <div className="supplier-list">{orders.map((order) => <div className="supplier-row" key={order.id}>
      <div className="supplier-monogram">PO</div><div className="supplier-main"><strong>{order.purchaseOrderNumber} · {order.supplier?.name ?? 'Supplier'}</strong><span>{order.lines.length} line(s) · {order.currency} · {money(order.subtotal, order.currency)}</span></div><span className={`supplier-status status-${order.status}`}>{order.status.replaceAll('_',' ')}</span>
      {canWrite && (actions[order.status] ?? []).map((item) => <button key={item.action} className="secondary" disabled={busy} onClick={() => void transition(order.id, item.action)}>{item.label}</button>)}
    </div>)}</div>}
    {canWrite && <form className="supplier-form procurement-form" onSubmit={createOrder}>
      <label>Active supplier<select value={supplierId} onChange={(event) => setSupplierId(event.target.value)} required><option value="">Choose supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.supplierCode} · {supplier.name}</option>)}</select></label>
      <label>Purchase description<input value={description} onChange={(event) => setDescription(event.target.value)} minLength={2} maxLength={240} placeholder="Industrial pump assembly" required /></label>
      <div className="supplier-fields"><label>Quantity<input type="number" min="0.0001" max="1000000" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label><label>Unit price<input type="number" min="0" max="1000000000" step="0.01" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)} required /></label></div>
      <div className="supplier-fields"><label>Currency<input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} minLength={3} maxLength={3} pattern="[A-Za-z]{3}" required /></label><label>Expected delivery<input type="date" value={expectedDeliveryDate} onChange={(event) => setExpectedDeliveryDate(event.target.value)} /></label></div>
      <button className="secondary" disabled={busy || !supplierId}>{busy ? 'Saving…' : 'Create draft purchase order'}</button>
    </form>}
    <p className="hint">Amounts are calculated by the API and stored in the selected currency. Drafts are editable; approvals and lifecycle transitions are recorded in an append-only history. No supplier transmission, payment or carrier integration is triggered.</p>
  </article>;
}
