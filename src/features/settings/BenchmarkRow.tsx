import { Row } from '@/features/settings/Row';
import { LOCAL_MODE } from '@/lib/mode';
import { SPX_GUIDE_URL } from '@/lib/links';

/** Where benchmark prices come from. Nothing to configure, so this only explains. */
export function BenchmarkRow() {
  return (
    <Row id="setup-spx" title="Benchmarks" description="BTC and the S&P 500. No keys or accounts needed.">
      <p className="text-fg-2 max-w-[640px]">
        BTC prices come from Hyperliquid. S&amp;P 500 prices come from Yahoo Finance, which is free but unofficial and
        can stop working without notice.
        {!LOCAL_MODE && (
          <> If an <span className="text-fg">OANDA_API_TOKEN</span> is set in your server's environment variables, OANDA is used instead.</>
        )}{' '}
        <a href={SPX_GUIDE_URL} target="_blank" rel="noreferrer" className="text-accent hover:text-accent-hover underline underline-offset-4">More</a>
      </p>
    </Row>
  );
}
