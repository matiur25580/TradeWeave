import { useEffect, useState } from 'react';

type ApiStatus = 'checking' | 'online' | 'offline';
export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/health', { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('API health check failed'); setApiStatus('online'); })
      .catch(() => { if (!controller.signal.aborted) setApiStatus('offline'); });
    return () => controller.abort();
  }, []);
  return (
    <main className="shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="TradeWeave home"><span className="brand-mark">T</span><span>TradeWeave</span></a>
        <span className="environment">FOUNDATION PREVIEW</span>
      </nav>
      <section className="hero">
        <p className="eyebrow">GLOBAL TRADE. ONE CONNECTED VIEW.</p>
        <h1>Clarity across every move in global trade.</h1>
        <p className="intro">A unified workspace for the complex journey from supplier coordination to cross-border delivery. The platform foundation is now in place.</p>
        <div className="status-card"><span className={`status-dot ${apiStatus}`} /><span>API status</span><strong>{apiStatus === 'checking' ? 'Checking…' : apiStatus === 'online' ? 'Connected' : 'Unavailable'}</strong></div>
      </section>
      <section className="capabilities" aria-label="Planned platform capabilities">
        <article><span>01</span><h2>Supplier network</h2><p>Centralize supplier profiles and commercial relationships.</p></article>
        <article><span>02</span><h2>Shipment visibility</h2><p>Follow cross-border movements and key logistics milestones.</p></article>
        <article><span>03</span><h2>Trade compliance</h2><p>Organize customs records, evidence, and compliance workflows.</p></article>
      </section>
      <footer>TradeWeave · Milestone 1 · Engineering foundation</footer>
    </main>
  );
}
