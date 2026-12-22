const { useState, useEffect, useRef } = React;

const App = () => {
  const [data, setData] = useState([]);
  const [topCoins, setTopCoins] = useState([]);
  const [marketOverview, setMarketOverview] = useState(null);
  const [btcChange, setBtcChange] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [period, setPeriod] = useState("30d");
  const [chartLoaded, setChartLoaded] = useState(false);
  const chartRef = useRef(null);
  const chartInstance = useRef(null);
  const gaugeRef = useRef(null);
  const gaugeInstance = useRef(null);
  const topCoinsChartRef = useRef(null);
  const topCoinsChartInstance = useRef(null);

  const filterDataByPeriod = (data, period) => {
    const now = new Date();
    let startDate;
    if (period === "7d") {
      startDate = new Date(now.setDate(now.getDate() - 7));
    } else if (period === "30d") {
      startDate = new Date(now.setDate(now.getDate() - 30));
    } else if (period === "ytd") {
      startDate = new Date(now.getFullYear(), 0, 1);
    }
    return data.filter((item) => new Date(item.timestamp) >= startDate);
  };

  useEffect(() => {
    if (typeof Chart === "undefined") {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js";
      script.onload = () => setChartLoaded(true);
      document.body.appendChild(script);
    } else {
      setChartLoaded(true);
    }
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const result = await AltSeason.load();
        setData(result.history);
        setTopCoins(result.rows.slice(0, 30));
        setBtcChange(result.btcChange);
        setMarketOverview(result.overview);
        setUpdatedAt(result.updatedAt);
        setError(null);
      } catch (err) {
        setError(`Failed to load data: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (data.length > 0 && chartRef.current && chartLoaded) {
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }
      const filteredData = filterDataByPeriod(data, period);
      const ctx = chartRef.current.getContext("2d");
      chartInstance.current = new Chart(ctx, {
        type: "line",
        data: {
          labels: filteredData.map((item) => new Date(item.timestamp).toLocaleDateString()),
          datasets: [
            {
              label: "Altcoin Season Index",
              data: filteredData.map((item) => item.altcoin_index),
              borderColor: "#3b82f6",
              backgroundColor: "rgba(59, 130, 246, 0.2)",
              fill: true,
              tension: 0.4,
              pointRadius: 3,
              pointHoverRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              grid: { color: "#e5e7eb" },
              ticks: { color: "#4b5563" },
            },
            x: {
              grid: { color: "#e5e7eb" },
              ticks: {
                color: "#4b5563",
                callback: function (value, index) {
                  if (
                    index % Math.ceil(filteredData.length / 10) === 0 ||
                    index === filteredData.length - 1
                  ) {
                    const date = new Date(filteredData[value].timestamp);
                    return `${date.getDate()} ${date.toLocaleString("default", {
                      month: "long",
                    })} ${date.getFullYear()}`;
                  }
                  return null;
                },
                maxRotation: 0,
                minRotation: 0,
              },
            },
          },
          plugins: {
            legend: { labels: { color: "#4b5563" } },
            tooltip: {
              backgroundColor: "#1f2937",
              titleColor: "#f3f4f6",
              bodyColor: "#f3f4f6",
            },
          },
        },
      });
    }
  }, [data, period, chartLoaded]);

  useEffect(() => {
    if (topCoins.length > 0 && topCoinsChartRef.current && chartLoaded) {
      if (topCoinsChartInstance.current) {
        topCoinsChartInstance.current.destroy();
      }
      const ctx = topCoinsChartRef.current.getContext("2d");
      topCoinsChartInstance.current = new Chart(ctx, {
        type: "bar",
        data: {
          labels: topCoins.map((coin) => coin.coin),
          datasets: [
            {
              label: "90-Day Performance (%)",
              data: topCoins.map((coin) => coin.change),
              backgroundColor: topCoins.map((coin) =>
                coin.change >= 0 ? "rgba(75, 192, 192, 0.6)" : "rgba(255, 99, 132, 0.6)"
              ),
              borderColor: topCoins.map((coin) =>
                coin.change >= 0 ? "rgb(75, 192, 192)" : "rgb(255, 99, 132)"
              ),
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              title: {
                display: true,
                text: "Price Change (%)",
                color: "#4b5563",
              },
              grid: { color: "#e5e7eb" },
              ticks: { color: "#4b5563" },
            },
            x: {
              title: {
                display: true,
                text: "Coin",
                color: "#4b5563",
              },
              grid: { display: false },
              ticks: {
                color: "#4b5563",
                maxRotation: 45,
                minRotation: 45,
              },
            },
          },
          plugins: {
            legend: { labels: { color: "#4b5563" } },
            tooltip: {
              backgroundColor: "#1f2937",
              titleColor: "#f3f4f6",
              bodyColor: "#f3f4f6",
              callbacks: {
                label: function (context) {
                  const coin = topCoins[context.dataIndex];
                  return `${coin.name}: ${coin.change}% ($${coin.start_price} to $${coin.end_price})`;
                },
              },
            },
          },
        },
      });
    }
  }, [topCoins, chartLoaded]);

  useEffect(() => {
    if (data.length > 0 && gaugeRef.current && typeof echarts !== "undefined") {
      if (gaugeInstance.current) {
        gaugeInstance.current.dispose();
      }
      const currentIndex = data[data.length - 1]?.altcoin_index || 0;
      const normalizedValue = currentIndex / 100;
      gaugeInstance.current = echarts.init(gaugeRef.current, "light");
      const option = {
        series: [
          {
            type: "gauge",
            startAngle: 180,
            endAngle: 0,
            center: ["50%", "75%"],
            radius: "90%",
            min: 0,
            max: 1,
            splitNumber: 8,
            axisLine: {
              lineStyle: {
                width: 6,
                color: [
                  [0.25, "#FF6E76"],
                  [0.5, "#FDDD60"],
                  [0.75, "#58D9F9"],
                  [1, "#7CFFB2"],
                ],
              },
            },
            pointer: {
              icon: "path://M12.8,0.7l12,40.1H0.7L12.8,0.7z",
              length: "12%",
              width: 20,
              offsetCenter: [0, "-60%"],
              itemStyle: { color: "auto" },
            },
            axisTick: {
              length: 12,
              lineStyle: { color: "auto", width: 2 },
            },
            splitLine: {
              length: 20,
              lineStyle: { color: "auto", width: 5 },
            },
            axisLabel: {
              color: "#464646",
              fontSize: 12,
              distance: -40,
              rotate: "tangential",
              formatter: function (value) {
                if (value === 0.875) return "Strong Alt Season";
                else if (value === 0.625) return "Alt Season";
                else if (value === 0.375) return "Bitcoin Season";
                else if (value === 0.125) return "Strong BTC";
                return "";
              },
            },
            title: {
              offsetCenter: [0, "-10%"],
              fontSize: 14,
              color: "#464646",
            },
            detail: {
              fontSize: 24,
              offsetCenter: [0, "-25%"],
              valueAnimation: true,
              formatter: function (value) {
                return Math.round(value * 100) + "";
              },
              color: "inherit",
            },
            data: [{ value: normalizedValue, name: "Altcoin Season Index" }],
          },
        ],
      };
      gaugeInstance.current.setOption(option);
      const handleResize = () => {
        if (gaugeInstance.current) {
          gaugeInstance.current.resize();
        }
      };
      window.addEventListener("resize", handleResize);
      return () => {
        window.removeEventListener("resize", handleResize);
      };
    }
  }, [data]);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-300">
        <div className="text-center text-gray-900">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <div className="text-2xl font-semibold">Loading Altcoin Season Data...</div>
        </div>
      </div>
    );

  if (error)
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-700 mb-4">Error</h2>
          <p className="text-red-600 mb-4">{error}</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded bg-red-700 text-white">
            Try again
          </button>
        </div>
      </div>
    );

  const currentIndex = data.length > 0 ? data[data.length - 1]?.altcoin_index || 0 : 0;

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <div className="py-12 text-center bg-gradient-to-br from-gray-200 to-gray-300">
        <h1 className="text-3xl font-bold mb-4 text-gray-900">Altcoin Season Index</h1>
        <p className="text-lg text-gray-900">Share of the top 50 altcoins beating Bitcoin over 90 days</p>
        <div className="mt-4">
          <span className="text-2xl font-bold text-blue-600">Current Index: {currentIndex.toFixed(1)}</span>
        </div>
        <p className="mt-2 text-sm text-gray-600">
          {data[data.length - 1]?.coins} coins counted. Bitcoin 90-day change: {btcChange}%. Updated {new Date(updatedAt).toLocaleString()}
        </p>
      </div>
      <div className="container mx-auto px-4 py-8">
        {marketOverview && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900">Market Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600">Total Market Cap (USD)</p>
                <p className="text-lg font-bold text-gray-900">${(marketOverview.total_market_cap_usd / 1e12).toFixed(2)}T</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600">BTC Dominance</p>
                <p className="text-lg font-bold text-gray-900">{marketOverview.btc_dominance.toFixed(2)}%</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600">24h Volume (USD)</p>
                <p className="text-lg font-bold text-gray-900">${(marketOverview.total_volume_usd / 1e9).toFixed(2)}B</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600">24h Market Change</p>
                <p className={`text-lg font-bold ${marketOverview.market_change_24h >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {marketOverview.market_change_24h >= 0 ? '+' : ''}{marketOverview.market_change_24h.toFixed(2)}%
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="bg-white rounded-xl shadow-lg p-8 mb-8 text-center">
          <h2 className="text-2xl font-semibold mb-6 text-gray-900">Current Market Status</h2>
          <div className="flex justify-center items-center" style={{ height: "400px" }}>
            <div ref={gaugeRef} style={{ width: "350px", height: "350px" }}></div>
          </div>
          <div className="mt-4 text-sm text-gray-600">
            <p>
              <strong>0-25:</strong> Strong Bitcoin Season | <strong>25-50:</strong> Bitcoin Season |{" "}
              <strong>50-75:</strong> Altcoin Season | <strong>75-100:</strong> Strong Altcoin Season
            </p>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
          <div className="flex justify-end mb-4">
            <div className="inline-flex rounded-md shadow-sm">
              {["7d", "30d", "ytd"].map((p, i) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-4 py-2 text-sm font-medium border ${
                    period === p ? "bg-gray-600 text-white" : "bg-white text-gray-700"
                  } border-gray-300 ${
                    i === 0 ? "rounded-l-lg" : i === 2 ? "rounded-r-lg" : ""
                  } hover:bg-gray-500 hover:text-white transition-colors duration-200`}
                >
                  {p === "7d" ? "7 Days" : p === "30d" ? "30 Days" : "YTD"}
                </button>
              ))}
            </div>
          </div>
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">Historical Trend</h2>
          <div style={{ height: "400px" }}>
            <canvas ref={chartRef} className="w-full h-full"></canvas>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">Top 30 Altcoins (Past 90 Days)</h2>
          <div style={{ height: "400px" }}>
            <canvas ref={topCoinsChartRef} className="w-full h-full"></canvas>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
          <div className="p-6">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900">Recent Data</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Index</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filterDataByPeriod(data, period)
                  .slice(-10)
                  .reverse()
                  .map((item, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {new Date(item.timestamp).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-700">
                        {item.altcoin_index.toFixed(1)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-8">
          <h2 className="text-2xl font-semibold mb-6 text-gray-900">About</h2>
          <p className="text-lg text-gray-700 mb-4">
            The Altcoin Season Index serves as an analytical tool to monitor the vigor of altcoins, digital currencies
            beyond Bitcoin, in the crypto ecosystem. It empowers users with insights into market shifts, highlighting when
            altcoins may gain traction over Bitcoin, thus supporting informed financial strategies.
          </p>
          <h3 className="text-xl font-semibold mb-4 text-gray-900">What Defines an Altcoin Season?</h3>
          <p className="text-lg text-gray-700 mb-4">
            An Altcoin Season emerges when alternative cryptocurrencies, including Ethereum, Polkadot, or Binance Coin,
            outpace Bitcoin in growth. This phase often reflects heightened investor enthusiasm, spurred by technological
            advancements or changing market preferences.
          </p>
          <h3 className="text-xl font-semibold mb-4 text-gray-900">How the Index is Formulated</h3>
          <p className="text-lg text-gray-700 mb-4">
            For each day, the index takes the top 50 altcoins by market cap that trade on Binance and counts how many
            returned more than Bitcoin over the previous 90 days. A reading of 60 means 60% of them did.
          </p>
          <ul className="list-disc list-inside mb-4 text-lg text-gray-700">
            <li>Stablecoins, gold tokens and wrapped or staked copies are left out.</li>
            <li>A coin counts only on days when it has a full 90 days of price history.</li>
            <li>
              Past readings use today's top 50, so coins that have since dropped out are missing and older values may lean
              high.
            </li>
            <li>Prices come from Binance, rankings and market totals from CoinGecko.</li>
          </ul>
          <h3 className="text-xl font-semibold mb-4 text-gray-900">Leveraging the Index</h3>
          <ul className="list-disc list-inside mb-4 text-lg text-gray-700">
            <li>
              <strong>Detect Market Phases:</strong> The index aids in recognizing whether the market leans toward Bitcoin or
              altcoins, facilitating timely investment moves.
            </li>
            <li>
              <strong>Broaden Investments:</strong> During altcoin seasons, diversifying into various cryptocurrencies can
              optimize returns when Bitcoin lags.
            </li>
            <li>
              <strong>Manage Risks:</strong> With altcoins exhibiting higher volatility, prudent risk controls are essential
              for navigating these periods.
            </li>
          </ul>
          <h3 className="text-xl font-semibold mb-4 text-gray-900">Historical Insights</h3>
          <p className="text-lg text-gray-700 mb-4">
            Altcoin seasons typically align with Bitcoin's flat or declining phases. For instance, the 2021 market surge saw
            altcoins thrive as Bitcoin consolidated, though bear markets often reverse this trend, favoring Bitcoin
            stability.
          </p>
        </div>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById("root")).render(<App />);