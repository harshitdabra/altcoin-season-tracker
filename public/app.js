const app = document.getElementById("app");
const tip = document.getElementById("tip");

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pct = (n) => `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${Math.abs(n).toFixed(1)}%`;
const price = (n) => "$" + n.toLocaleString("en-US", n >= 1 ? { maximumFractionDigits: 2 } : { maximumSignificantDigits: 3 });
const day = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const season = (v) =>
  v === 50 ? "an even split" : v >= 75 ? "a strong altcoin season" : v > 50 ? "altcoin season" : v >= 25 ? "Bitcoin season" : "a strong Bitcoin season";

function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.hidden = false;
  const box = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - box.width - 8))}px`;
  tip.style.top = `${y - box.height - 14 < 8 ? y + 18 : y - box.height - 14}px`;
}
const hideTip = () => (tip.hidden = true);

// Shrinks long tickers to fit the dot; CJK characters are about twice as wide
const labelSize = (s) => Math.min(10.5, 52 / [...s].reduce((w, ch) => w + (ch > "\u2e80" ? 1.6 : 1), 0));

// Every coin sits at its return relative to Bitcoin, so the line in the middle is Bitcoin itself
function drawSwarm(el, coins) {
  const W = el.clientWidth;
  const small = W < 700;
  const r = small ? 9 : 19;
  const pad = r + 4;
  const logs = coins.map((c) => Math.log2(1 + c.vsBtc / 100));
  const lo = Math.min(-0.6, ...logs);
  const hi = Math.max(0.6, ...logs);
  const x = (v) => pad + ((v - lo) / (hi - lo)) * (W - 2 * pad);

  const placed = [];
  coins
    .map((c, i) => ({ c, x: x(logs[i]) }))
    .sort((a, b) => a.x - b.x)
    .forEach((p) => {
      const near = placed.filter((q) => Math.abs(q.x - p.x) < 2 * r);
      const options = [0];
      near.forEach((q) => {
        const dy = Math.sqrt(4 * r * r - (q.x - p.x) ** 2) + 0.01;
        options.push(q.y + dy, q.y - dy);
      });
      p.y = options
        .sort((a, b) => Math.abs(a) - Math.abs(b))
        .find((y) => near.every((q) => (q.x - p.x) ** 2 + (q.y - y) ** 2 >= 4 * r * r - 0.1));
      placed.push(p);
    });

  const top = Math.min(...placed.map((p) => p.y)) - r - 28;
  const bottom = Math.max(...placed.map((p) => p.y)) + r + 14;
  const ticks = [-75, -50, -25, 25, 50, 100, 200, 400].filter((t) => {
    const v = Math.log2(1 + t / 100);
    return v > lo && v < hi && (!small || ![-25, 25].includes(t));
  });

  el.innerHTML = `<svg height="${bottom - top + 26}" viewBox="0 ${top} ${W} ${bottom - top + 26}" role="group" aria-label="Each coin placed by its 90-day return against Bitcoin">
    <line x1="0" x2="${W}" y1="${bottom}" y2="${bottom}" stroke="var(--line)"/>
    ${ticks.map((t) => `<text x="${x(Math.log2(1 + t / 100))}" y="${bottom + 20}" text-anchor="middle">${t > 0 ? "+" : "\u2212"}${Math.abs(t)}%</text>`).join("")}
    <line x1="${x(0)}" x2="${x(0)}" y1="${top + 20}" y2="${bottom}" stroke="var(--ink)" stroke-width="1.5"/>
    <text x="${x(0)}" y="${top + 13}" text-anchor="middle" style="fill:var(--ink);font-weight:600">Bitcoin</text>
    ${placed
      .map(({ c, x, y }) => `<g class="coin" tabindex="0" data-i="${coins.indexOf(c)}" aria-label="${esc(c.name)}, ${pct(c.vsBtc)} against Bitcoin">
        <circle cx="${x}" cy="${y}" r="${r}" fill="var(--${c.vsBtc > 0 ? "alt" : "btc"})"/>
        ${small ? "" : `<text x="${x}" y="${y + 3.5}" style="font-size:${labelSize(c.coin)}px">${esc(c.coin)}</text>`}</g>`)
      .join("")}
  </svg>`;

  el.querySelectorAll(".coin").forEach((g) => {
    const c = coins[g.dataset.i];
    const show = () => {
      const b = g.getBoundingClientRect();
      showTip(`<b>${esc(c.name)}</b><br>${pct(c.vsBtc)} against Bitcoin<br>${pct(c.change)} in dollars`, b.left + b.width / 2, b.top);
    };
    g.addEventListener("pointerenter", show);
    g.addEventListener("focus", show);
    g.addEventListener("pointerleave", hideTip);
    g.addEventListener("blur", hideTip);
  });
}

function drawHistory(el, history, days) {
  const data = history.slice(-days);
  const W = el.clientWidth;
  const H = W < 700 ? 240 : 320;
  const left = 34;
  const x = (i) => left + (i / (data.length - 1)) * (W - left - 6);
  const y = (v) => 10 + (1 - v / 100) * (H - 40);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.altcoin_index).toFixed(1)}`).join("");
  const area = `${line}L${x(data.length - 1)} ${y(50)}L${left} ${y(50)}Z`;
  const last = data[data.length - 1];
  const n = W < 700 ? 3 : 5;
  const labels = Array.from({ length: n }, (_, k) => Math.round((k * (data.length - 1)) / (n - 1)));

  el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Index over the last ${data.length} days, now ${last.altcoin_index.toFixed(1)}">
    <defs>
      <clipPath id="above"><rect x="0" y="0" width="${W}" height="${y(50)}"/></clipPath>
      <clipPath id="below"><rect x="0" y="${y(50)}" width="${W}" height="${H}"/></clipPath>
    </defs>
    ${[0, 25, 50, 75, 100].map((t) => `<line x1="${left}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join("")}
    <path d="${area}" fill="var(--alt)" opacity=".22" clip-path="url(#above)"/>
    <path d="${area}" fill="var(--btc)" opacity=".22" clip-path="url(#below)"/>
    <path d="${line}" fill="none" stroke="var(--alt)" stroke-width="2" stroke-linejoin="round" clip-path="url(#above)"/>
    <path d="${line}" fill="none" stroke="var(--btc)" stroke-width="2" stroke-linejoin="round" clip-path="url(#below)"/>
    ${labels.map((i, k) => `<text x="${x(i)}" y="${H - 4}" text-anchor="${k === 0 ? "start" : k === n - 1 ? "end" : "middle"}">${day(data[i].timestamp).replace(/ \d+$/, (m) => (days > 90 ? m : ""))}</text>`).join("")}
    <g class="cross" visibility="hidden"><line y1="${y(100)}" y2="${y(0)}" stroke="var(--ink)"/><circle r="5" fill="var(--ink)" stroke="var(--ground)" stroke-width="2"/></g>
  </svg>`;

  const svg = el.firstElementChild;
  const cross = svg.querySelector(".cross");
  svg.addEventListener("pointermove", (e) => {
    const box = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - box.left - left) / (W - left - 6)) * (data.length - 1))));
    const d = data[i];
    cross.setAttribute("visibility", "visible");
    cross.firstElementChild.setAttribute("x1", x(i));
    cross.firstElementChild.setAttribute("x2", x(i));
    cross.lastElementChild.setAttribute("cx", x(i));
    cross.lastElementChild.setAttribute("cy", y(d.altcoin_index));
    const wins = Math.round((d.altcoin_index * d.coins) / 100);
    showTip(`<b>${d.altcoin_index.toFixed(1)}</b> on ${day(d.timestamp)}<br>${wins} of ${d.coins} coins ahead`, box.left + x(i), box.top + y(d.altcoin_index));
  });
  svg.addEventListener("pointerleave", () => {
    cross.setAttribute("visibility", "hidden");
    hideTip();
  });
}

function drawTable(el, coins, btcChange, all) {
  const btc = { coin: "BTC", name: "Bitcoin", change: btcChange, vsBtc: 0, isBtc: true };
  const ranked = [...coins, btc].sort((a, b) => b.change - a.change);
  const rows = all ? ranked : ranked.slice(0, 10);
  el.innerHTML = `<table>
    <thead><tr><th>Coin</th><th class="num price">Price</th><th class="num">In dollars</th><th class="num">Against Bitcoin</th></tr></thead>
    <tbody>${rows
      .map((c) => `<tr class="${c.isBtc ? "bitcoin" : ""}"><td>${esc(c.name)}<small>${esc(c.coin)}</small></td>
        <td class="num price">${c.isBtc ? "" : price(c.end_price)}</td><td class="num">${pct(c.change)}</td><td class="num">${c.isBtc ? "" : pct(c.vsBtc)}</td></tr>`)
      .join("")}</tbody></table>
    <button class="more">${all ? "Show top 10" : `Show all ${ranked.length}`}</button>`;
  el.querySelector(".more").onclick = () => drawTable(el, coins, btcChange, !all);
}

function render({ history, rows, btcChange, overview, updatedAt }) {
  const now = history[history.length - 1];
  const coins = rows.map((c) => ({ ...c, vsBtc: ((1 + c.change / 100) / (1 + btcChange / 100) - 1) * 100 }));
  const ahead = coins.filter((c) => c.vsBtc > 0).length;
  const up = coins.filter((c) => c.change > 0).length;

  app.innerHTML = `
    <header class="brand"><b>Altcoin Season Index</b><span>Updated ${new Date(updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></header>

    <h1>${ahead} of ${coins.length} altcoins are beating Bitcoin</h1>
    <p class="lede">That puts the index at ${now.altcoin_index.toFixed(1)}: ${season(now.altcoin_index)}. Bitcoin is ${btcChange < 0 ? "down" : "up"} ${Math.abs(btcChange).toFixed(1)}% over the same 90 days, and ${up === 0 ? "none" : up} of these coins ${up === 1 ? "is" : "are"} up in dollars.</p>

    <div class="swarm">
      <div class="sides"><span><i></i>Behind Bitcoin</span><span><i></i>Ahead of Bitcoin</span></div>
      <div id="swarm"></div>
    </div>

    <section>
      <div class="head"><div><h2>How the season has moved</h2><p class="note">Above 50, more than half of the coins beat Bitcoin over the previous 90 days.</p></div>
        <div role="group" aria-label="Period">${[[30, "30 days"], [90, "90 days"], [365, "1 year"]].map(([d, t]) => `<button data-days="${d}" aria-pressed="${d === 365}">${t}</button>`).join(" ")}</div></div>
      <div id="history"></div>
    </section>

    <section class="columns">
      <div><h2>Who is leading</h2><p class="note">Change over 90 days.</p><div id="table"></div></div>
      <div>
        <h2>How it is counted</h2>
        <dl>
          <dt>Which coins</dt><dd>The top 50 by market cap with a full price history. Stablecoins, gold tokens and wrapped or staked copies are left out.</dd>
          <dt>What counts as a win</dt><dd>A higher 90-day return than Bitcoin. Coins listed for less than 90 days wait until they qualify.</dd>
          <dt>What to watch for</dt><dd>Past readings use today's top 50. Coins that dropped out are missing, so older values may lean high.</dd>
          <dt>Data</dt><dd>Rankings <a href="https://www.coingecko.com" rel="noopener">provided by CoinGecko</a>.${overview ? ` Bitcoin holds ${overview.btc_dominance.toFixed(1)}% of a $${(overview.total_market_cap_usd / 1e12).toFixed(2)}T market.` : ""}</dd>
        </dl>
      </div>
    </section>`;

  let days = 365;
  const charts = () => {
    drawSwarm(document.getElementById("swarm"), coins);
    drawHistory(document.getElementById("history"), history, days);
  };
  charts();
  drawTable(document.getElementById("table"), coins, btcChange, false);
  app.querySelectorAll("[data-days]").forEach((b) => {
    b.onclick = () => {
      days = Number(b.dataset.days);
      app.querySelectorAll("[data-days]").forEach((o) => o.setAttribute("aria-pressed", o === b));
      charts();
    };
  });

  let width = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === width) return;
    width = innerWidth;
    charts();
  });
}

AltSeason.load()
  .then(render)
  .catch((err) => {
    console.error(err);
    app.innerHTML = `<p class="status">Price data did not load. The free data source may be busy, so wait a minute. <button onclick="location.reload()">Try again</button></p>`;
  });
