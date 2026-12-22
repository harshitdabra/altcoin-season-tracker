/*
 * Data layer. No API key and no server: everything runs in the visitor's browser
 * against public endpoints.
 *   CoinGecko public API  rankings by market cap, global totals
 *   Binance market data   daily closes
 *
 * Index = share of the top 50 altcoins that beat Bitcoin over the previous 90 days.
 */
(function () {
  const GECKO = "https://api.coingecko.com/api/v3";
  const BINANCE = "https://data-api.binance.vision/api/v3";
  const WINDOW = 90;
  const HISTORY = 365;
  const TARGET = 50;
  const CACHE_KEY = "altseason-v1";
  const CACHE_MS = 60 * 60 * 1000;

  // Dollar and euro tokens, gold tokens and wrapped or staked copies are not altcoins
  const EXCLUDED = /usd|eur|^(btc|dai|usyc|buidl|gho|paxg|xaut|wbtc|cbbtc|weth|steth|wsteth|wbeth|weeth|reth|jitosol|bnsol|figr_heloc)$/i;

  async function getJson(url) {
    const res = await fetch(url);
    if (!res.ok) {
      const err = new Error(`${new URL(url).hostname} returned ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  async function withRetry(fn, tries = 3) {
    for (let i = 0; ; i++) {
      try {
        return await fn();
      } catch (err) {
        if (i === tries - 1) throw err;
        await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
      }
    }
  }

  // Map of day timestamp -> close
  async function getCloses(symbol) {
    const rows = await withRetry(() =>
      getJson(`${BINANCE}/klines?symbol=${symbol}USDT&interval=1d&limit=${HISTORY + WINDOW + 1}`)
    );
    return new Map(rows.map((r) => [r[0], Number(r[4])]));
  }

  async function mapPool(items, size, fn) {
    const out = new Array(items.length);
    let next = 0;
    await Promise.all(
      Array.from({ length: size }, async () => {
        while (next < items.length) {
          const i = next++;
          out[i] = await fn(items[i]);
        }
      })
    );
    return out;
  }

  function buildIndex(btc, coins) {
    const days = [...btc.keys()].sort((a, b) => a - b);
    const history = [];
    for (let i = WINDOW; i < days.length; i++) {
      const now = days[i];
      const then = days[i - WINDOW];
      const btcReturn = btc.get(now) / btc.get(then);
      let total = 0;
      let winners = 0;
      for (const c of coins) {
        const a = c.closes.get(then);
        const b = c.closes.get(now);
        if (!a || !b) continue; // not listed for the full window
        total++;
        if (b / a > btcReturn) winners++;
      }
      if (total) history.push({ timestamp: now, altcoin_index: (winners / total) * 100, coins: total });
    }
    return history;
  }

  function buildPerformance(btc, coins) {
    const days = [...btc.keys()].sort((a, b) => a - b);
    const now = days[days.length - 1];
    const then = days[days.length - 1 - WINDOW];
    const change = (m) => (m.get(now) / m.get(then) - 1) * 100;
    const rows = coins
      .filter((c) => c.closes.get(now) && c.closes.get(then))
      .map((c) => ({
        coin: c.symbol,
        name: c.name,
        start_price: c.closes.get(then),
        end_price: c.closes.get(now),
        change: Number(change(c.closes).toFixed(2)),
      }))
      .sort((a, b) => b.change - a.change);
    return { rows, btcChange: Number(change(btc).toFixed(2)) };
  }

  async function load() {
    const [markets, tickers, btc] = await Promise.all([
      withRetry(() => getJson(`${GECKO}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=200&page=1`)),
      withRetry(() => getJson(`${BINANCE}/ticker/price`)),
      getCloses("BTC"),
    ]);
    const listed = new Set(tickers.map((t) => t.symbol));

    const candidates = markets
      .filter((c) => listed.has(`${c.symbol.toUpperCase()}USDT`) && !EXCLUDED.test(c.symbol))
      .slice(0, TARGET + 15); // spares for coins dropped by the checks below
    let failed = 0;
    const fetched = await mapPool(candidates, 8, async (c) => {
      const symbol = c.symbol.toUpperCase();
      try {
        const closes = await getCloses(symbol);
        const recent = [...closes.values()].slice(-WINDOW);
        const last = recent[recent.length - 1];
        // Tickers can clash between sources, so the price has to match too
        if (!last || Math.abs(last / c.current_price - 1) > 0.1) return null;
        // Pegged tokens barely move, whatever they are called
        if (Math.max(...recent) / Math.min(...recent) < 1.05) return null;
        return { symbol, name: c.name, closes };
      } catch (err) {
        failed++;
        return null;
      }
    });
    const coins = fetched.filter(Boolean).slice(0, TARGET);
    if (coins.length < 20) throw new Error(`Only ${coins.length} coins returned price history (${failed} requests failed)`);

    // Totals are a nice extra: the page still works without them
    let overview = null;
    try {
      const g = (await getJson(`${GECKO}/global`)).data;
      overview = {
        total_market_cap_usd: g.total_market_cap.usd,
        btc_dominance: g.market_cap_percentage.btc,
        total_volume_usd: g.total_volume.usd,
        market_change_24h: g.market_cap_change_percentage_24h_usd,
      };
    } catch (err) {
      console.warn("Market totals unavailable:", err.message);
    }

    return { history: buildIndex(btc, coins), ...buildPerformance(btc, coins), overview, updatedAt: Date.now() };
  }

  async function loadCached() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(CACHE_KEY));
    } catch (err) {}
    if (saved && Date.now() - saved.updatedAt < CACHE_MS) return saved;
    try {
      const fresh = await load();
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      } catch (err) {}
      return fresh;
    } catch (err) {
      if (saved) return saved; // older data beats an error page, and its time is shown
      throw err;
    }
  }

  window.AltSeason = { load: loadCached, buildIndex, buildPerformance };
})();
