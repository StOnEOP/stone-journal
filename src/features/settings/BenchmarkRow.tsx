import { useState } from 'react';
import { Input, TextButton } from '@/ui/primitives';
import { Row } from '@/features/settings/Row';
import { LOCAL_MODE } from '@/lib/mode';
import { getSpxApiKey, setSpxApiKey } from '@/features/performance/benchmarkSources';
import { SPX_GUIDE_URL } from '@/lib/links';

const BENCH_CACHE = 'pq-journal-bench-v2-spx';

/** Where the S&P 500 comparison gets its prices. BTC needs no setup. */
export function BenchmarkRow() {
  const [key, setKey] = useState(getSpxApiKey);
  const [saved, setSaved] = useState(false);

  if (!LOCAL_MODE) {
    return (
      <Row id="setup-spx" title="S&P 500 comparison" description="BTC prices need no setup.">
        <p className="text-fg-2 max-w-[640px]">
          Prices come from OANDA when an <span className="text-fg">OANDA_API_TOKEN</span> is set in your server's
          environment variables. Without one they come from Yahoo Finance, which needs no key but is unofficial and
          can stop working without notice.{' '}
          <a href={SPX_GUIDE_URL} target="_blank" rel="noreferrer" className="text-accent hover:text-accent-hover underline underline-offset-4">How to set it up</a>
        </p>
      </Row>
    );
  }

  function save() {
    setSpxApiKey(key);
    try { localStorage.removeItem(BENCH_CACHE); } catch { /* blocked */ }
    setSaved(true);
  }

  return (
    <Row
      id="setup-spx"
      title="S&P 500 comparison"
      description="BTC prices need no setup. The S&P 500 (tracked through SPY) needs a free Twelve Data key, saved in this browser only."
    >
      <div className="flex flex-wrap items-end gap-4">
        <label className="w-80 max-w-full">
          <span className="block mb-1.5 text-fg-3">Twelve Data API key</span>
          <Input type="password" autoComplete="off" value={key} placeholder="Not set" onChange={(e) => { setSaved(false); setKey(e.target.value); }} />
        </label>
        <TextButton onClick={save} className="pb-2 text-fg">Save key</TextButton>
        {saved && <span className="pb-2 text-fg-3">Saved. Reload to fetch prices.</span>}
      </div>
      <p className="mt-2 text-[12px] text-fg-3">
        Sign up free at twelvedata.com, then copy the key from your dashboard.{' '}
        <a href={SPX_GUIDE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-fg">Step by step</a>
      </p>
    </Row>
  );
}
