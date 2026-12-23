# Altcoin Season Index

Shows whether the market is in Bitcoin season or altcoin season: the share of the top 50 altcoins that beat Bitcoin over the previous 90 days.

Static site in plain JavaScript and SVG, no API key and no backend. The browser reads rankings from CoinGecko's public API and daily closes from Binance's public market data, then computes the index in `public/data.js`. Results are cached for an hour in the browser.

## Run it

```
cd public
python -m http.server 5000
```

Open http://localhost:5000

## Deploy

Push to GitHub. Vercel serves the `public` folder (see `vercel.json`). No environment variables needed.

## Reading the index

* 0 to 25: Strong Bitcoin Season
* 25 to 50: Bitcoin Season
* 50 to 75: Altcoin Season
* 75 to 100: Strong Altcoin Season

Past readings use today's top 50, so older values may lean high.
