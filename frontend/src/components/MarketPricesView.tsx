import React, { useState, useEffect, useRef } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  MapPin, 
  RefreshCw, 
  AlertCircle, 
  DollarSign, 
  Target, 
  Coins, 
  Calendar, 
  ChevronRight, 
  Scale, 
  ArrowUpRight, 
  ArrowDownRight, 
  Minus, 
  Building2, 
  CheckCircle2, 
  Sparkles,
  Calculator,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  CartesianGrid, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Area, 
  Bar, 
  Line, 
  Legend 
} from 'recharts';
import { type FarmerProfile } from '../db';
import { TRANSLATIONS, type Language } from '../translations';
import { 
  type MarketCommodity, 
  type RegionalMarketHub, 
  getMarketHubForLocation, 
  getAllMarketHubs,
  refreshMarketSnapshot
} from '../../../shared/marketData';

interface MarketPricesViewProps {
  language: Language;
  profile: FarmerProfile | null;
  onOpenLocationModal?: () => void;
}

function TrendLineChart({
  history,
  forecast,
  currencySymbol,
}: {
  history: Array<{ month: string; price: number; low: number; high: number; volume: number; regional: number }>;
  forecast: Array<{ month: string; price: number; confidence: number }>;
  currencySymbol: string;
}) {
  const width = 1000;
  const height = 340;
  const left = 34;
  const right = 76;
  const top = 22;
  const bottom = 50;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const points = history.map((item) => ({
    ...item,
  }));
  const allValues = [
    ...points.flatMap((item) => [item.low, item.high, item.price, item.regional]),
    ...forecast.map((item) => item.price),
  ];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const padding = Math.max((rawMax - rawMin) * 0.12, rawMax * 0.01);
  const min = rawMin - padding;
  const max = rawMax + padding;
  const y = (value: number) => top + ((max - value) / (max - min)) * plotHeight;
  const pointGap = plotWidth / Math.max(points.length - 1, 1);

  const gridValues = Array.from({ length: 6 }, (_, index) => min + ((max - min) * index) / 5);

  const priceSegments = points.slice(1).map((item, index) => {
    const previous = points[index];
    const startX = left + pointGap * index;
    const endX = left + pointGap * (index + 1);
    return {
      path: `M ${startX} ${y(previous.price)} L ${endX} ${y(item.price)}`,
      falling: item.price < previous.price,
    };
  });

  const regionalLine = points.map((item, index) => {
    const x = left + pointGap * index;
    return `${index === 0 ? 'M' : 'L'} ${x} ${y(item.regional)}`;
  }).join(' ');

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-[#dbe6df] bg-white shadow-[0_10px_28px_rgba(38,68,52,0.08)]">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Historical line price chart" className="block h-auto w-full min-h-[240px]">
        <rect x="0" y="0" width={width} height={height} fill="#ffffff" />

        {gridValues.map((value, index) => {
          const yPos = y(value);
          return (
            <g key={index}>
              <line x1={left} x2={width - right} y1={yPos} y2={yPos} stroke="#d7e1d9" strokeWidth="1" />
              <text x={width - 10} y={yPos + 4} fill="#64748b" fontSize="12" fontWeight="700" textAnchor="end">
                {currencySymbol}{value.toFixed(value >= 100 ? 0 : 2)}
              </text>
            </g>
          );
        })}

        <path d={regionalLine} fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="7 7" strokeLinecap="round" />
        {priceSegments.map((segment, index) => (
          <path
            key={index}
            d={segment.path}
            fill="none"
            stroke={segment.falling ? '#dc2626' : '#15803d'}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {points.map((item, index) => {
          const x = left + pointGap * index;
          const isLast = index === points.length - 1;
          const falling = index > 0 && item.price < points[index - 1].price;
          const labelWidth = currencySymbol && item.price >= 100 ? 76 : 68;
          return (
            <g key={`${item.month}-${index}`}>
              <title>{item.month}: Price {currencySymbol}{item.price.toFixed(2)}, Low {currencySymbol}{item.low.toFixed(2)}, High {currencySymbol}{item.high.toFixed(2)}, Regional average {currencySymbol}{item.regional.toFixed(2)}</title>
              <g>
                <rect
                  x={x - labelWidth / 2}
                  y={y(item.price) - 38}
                  width={labelWidth}
                  height="24"
                  rx="12"
                  fill={isLast ? (falling ? '#dc2626' : '#15803d') : '#ffffff'}
                  stroke={falling ? '#dc2626' : '#15803d'}
                  strokeWidth="1.5"
                />
                <text
                  x={x}
                  y={y(item.price) - 22}
                  fill={isLast ? '#ffffff' : falling ? '#b91c1c' : '#166534'}
                  fontSize="11"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {currencySymbol}{item.price}
                </text>
              </g>
              <circle cx={x} cy={y(item.price)} r={isLast ? 7 : 5} fill="#ffffff" stroke={falling ? '#dc2626' : '#15803d'} strokeWidth="4" />
              <circle cx={x} cy={y(item.regional)} r="3.5" fill="#94a3b8" />
              <text x={x} y={height - 16} fill="#475569" fontSize="12" fontWeight="700" textAnchor="middle">
                {item.month}
              </text>
            </g>
          );
        })}

        {forecast.length > 0 && (
          <g>
            <rect x={width - right - 80} y={top} width="80" height={plotHeight} fill="#d1fae5" fillOpacity="0.45" />
            <line x1={width - right - 80} x2={width - right - 80} y1={top} y2={height - bottom} stroke="#22c55e" strokeWidth="1" strokeDasharray="5 5" />
            <rect x={width - right - 62} y={top + 2} width="70" height="24" rx="12" fill="#16a34a" />
            <text x={width - right - 27} y={top + 18} fill="#ffffff" fontSize="11" fontWeight="800" textAnchor="middle">Forecast</text>
          </g>
        )}

        <line x1={left} x2={width - right} y1={height - bottom} y2={height - bottom} stroke="#94a3b8" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export function MarketPricesView({ language, profile, onOpenLocationModal }: MarketPricesViewProps) {
  const t = TRANSLATIONS[language] || TRANSLATIONS.English;
  const [hub, setHub] = useState<RegionalMarketHub | null>(null);
  const [commodities, setCommodities] = useState<MarketCommodity[]>([]);
  const [selectedCommodity, setSelectedCommodity] = useState<MarketCommodity | null>(null);
  const [loading, setLoading] = useState(true);
  const [customHubId, setCustomHubId] = useState<string | null>(null);
  const [allHubs, setAllHubs] = useState<RegionalMarketHub[]>([]);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [calculatorQuantity, setCalculatorQuantity] = useState<string>('10');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const commodityDetailsRef = useRef<HTMLDivElement | null>(null);

  const openCommodityDetails = (commodity: MarketCommodity) => {
    setSelectedCommodity(commodity);
    setIsCalculatorOpen(false);
    window.requestAnimationFrame(() => {
      commodityDetailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };
  const [marketSource, setMarketSource] = useState<'live' | 'fallback' | 'checking'>('checking');

  // Load available market hubs
  useEffect(() => {
    setAllHubs(refreshMarketSnapshot(getAllMarketHubs()));
  }, []);

  const marketPulse = React.useMemo(() => {
    const marketItems = allHubs.flatMap((hub) =>
      hub.commodities.map((commodity) => ({
        ...commodity,
        hubName: hub.name,
        hubId: hub.id,
      }))
    );

    const mover = [...marketItems].sort((a, b) => {
      const aVal = parseFloat(a.changePercent.replace(/[+%\-]/g, ''));
      const bVal = parseFloat(b.changePercent.replace(/[+%\-]/g, ''));
      return bVal - aVal;
    })[0];

    const averageChange = marketItems.length
      ? marketItems.reduce((sum, item) => sum + parseFloat(item.changePercent.replace(/[+%\-]/g, '')), 0) / marketItems.length
      : 0;

    return {
      topMover: mover,
      averageChange,
      marketCount: allHubs.length,
    };
  }, [allHubs]);

  // Fetch or resolve market data whenever profile location or chosen hub changes
  const loadMarketData = () => {
    setLoading(true);
    const targetLocation = profile?.region || profile?.country || 'Harare';
    const targetCountry = profile?.country || 'Zimbabwe';
    const profileHub = getMarketHubForLocation(targetLocation, targetCountry);
    const liveHubs = refreshMarketSnapshot(getAllMarketHubs());
    setAllHubs(liveHubs);

    const applyHub = (marketHub: RegionalMarketHub, live = false) => {
      const refreshed = live ? marketHub : refreshMarketSnapshot([marketHub])[0];
      setHub(refreshed);
      setCommodities(refreshed.commodities);
      if (!selectedCommodity || !refreshed.commodities.some(c => c.crop === selectedCommodity.crop)) {
        setSelectedCommodity(refreshed.commodities[0]);
      }
    };

    if (customHubId) {
      const matched = liveHubs.find(h => h.id === customHubId) || profileHub;
      const sameCountry = matched.country.toLowerCase() === targetCountry.toLowerCase() || matched.district.toLowerCase() === targetLocation.toLowerCase();
      const resolvedHub = sameCountry ? matched : profileHub;
      applyHub(resolvedHub);
      setMarketSource('fallback');
      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setLoading(false);
      return;
    }

    fetch(`/api/market/${encodeURIComponent(targetLocation)}?country=${encodeURIComponent(targetCountry)}`)
      .then(res => res.json())
      .then(data => {
        if (data.hub && Array.isArray(data.commodities)) {
          const hubFromApi = {
            ...(data.hub as RegionalMarketHub),
            commodities: data.commodities,
          };
          const hubCountryMatch = hubFromApi.country?.toLowerCase() === targetCountry.toLowerCase();
          const hubRegionMatch = hubFromApi.district?.toLowerCase() === targetLocation.toLowerCase() || hubFromApi.name?.toLowerCase().includes(targetLocation.toLowerCase());
          const resolvedHub = hubCountryMatch || hubRegionMatch ? hubFromApi : profileHub;
          const hasLiveSource = data.source === 'live' || data.source === 'live_wfp';
          applyHub(resolvedHub, hasLiveSource);
          setMarketSource(hasLiveSource ? 'live' : 'fallback');
        } else if (Array.isArray(data)) {
          applyHub(profileHub);
          setMarketSource('fallback');
        } else {
          applyHub(profileHub);
          setMarketSource('fallback');
        }
      })
      .catch(err => {
        console.warn('Using client-side market data fallback:', err);
        applyHub(profileHub);
        setMarketSource('fallback');
      })
      .finally(() => {
        setLoading(false);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      });
  };

  useEffect(() => {
    loadMarketData();
  }, [profile?.region, profile?.country, customHubId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      loadMarketData();
    }, 60000);

    return () => window.clearInterval(id);
  }, [profile?.region, profile?.country, customHubId]);

  const userLocationLabel = profile?.region 
    ? `${profile.region}${profile.country ? `, ${profile.country}` : ''}`
    : profile?.country || 'Harare, Zimbabwe';

  // Calculator Gross Calculation
  const calcGross = selectedCommodity && calculatorQuantity 
    ? (parseFloat(calculatorQuantity) || 0) * selectedCommodity.rawPrice 
    : 0;

  return (
    <div className="p-4 md:p-5 space-y-5 pb-28 h-full overflow-y-auto bg-gradient-to-b from-stone-50 via-white to-emerald-50/30">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/90 backdrop-blur-sm rounded-[28px] border border-natural-accent/10 p-4 shadow-[0_12px_30px_rgba(24,39,35,0.05)]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-serif font-bold text-natural-primary">{t.market}</h2>
            <span className={`px-2.5 py-0.5 font-black text-[10px] uppercase tracking-wider rounded-full border ${marketSource === 'live' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : marketSource === 'fallback' ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-stone-100 text-stone-700 border-stone-200'}`}>
              {marketSource === 'live' ? 'Live Wholesale' : marketSource === 'fallback' ? 'Fallback Prices' : 'Checking Feed'}
            </span>
          </div>
          <p className="text-xs text-natural-text/60 font-medium mt-0.5">
            Real-time agro-commodity prices, historical trends & trade forecasts
          </p>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-natural-primary bg-stone-50 rounded-full px-3 py-2 border border-natural-accent/10 shadow-sm">
          <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
          <span>Updated {lastUpdated || 'just now'}</span>
        </div>

        {/* Location & Market Hub Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-stone-50 px-3.5 py-2.5 rounded-2xl border border-natural-accent/10 shadow-sm text-xs">
            <MapPin size={14} className="text-natural-accent shrink-0" />
            <select
              value={customHubId || (hub ? hub.id : '')}
              onChange={(e) => setCustomHubId(e.target.value)}
              className="bg-transparent text-natural-primary font-bold text-xs focus:outline-none cursor-pointer"
            >
              {allHubs.map(h => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.district})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => loadMarketData()}
            className="p-2.5 bg-natural-tan/40 hover:bg-natural-tan text-natural-primary rounded-2xl border border-natural-accent/10 transition-colors shadow-sm"
            title="Refresh prices"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Active Market Hub Banner */}
      {hub && (
        <div className="bg-gradient-to-r from-natural-primary to-natural-primary/95 p-5 rounded-[28px] text-white shadow-[0_18px_40px_rgba(18,45,31,0.18)] relative overflow-hidden">
          <div className="absolute right-0 top-0 w-48 h-48 bg-white/5 rounded-full blur-2xl pointer-events-none" />

          <div className="grid gap-4 md:grid-cols-[1.5fr_0.8fr] relative z-10">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-natural-gold" />
                <span className="text-[10px] font-black uppercase tracking-widest text-white/70">
                  Connected Wholesale Terminal
                </span>
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded text-[9px] font-bold">
                  ● Trading Active
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-serif font-bold text-white">
                {hub.name}
              </h3>
              <p className="text-xs text-white/80 font-medium max-w-xl">
                {hub.description} • <span className="text-natural-gold">{hub.tradingDays}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-white/10 p-3 rounded-2xl border border-white/10 backdrop-blur-md self-start md:self-auto">
              <div className="rounded-xl bg-white/5 px-2 py-2">
                <p className="text-[9px] font-black uppercase text-white/60">Markets</p>
                <p className="text-sm font-black text-white">{marketPulse.marketCount}</p>
              </div>
              <div className="rounded-xl bg-white/5 px-2 py-2">
                <p className="text-[9px] font-black uppercase text-white/60">Avg move</p>
                <p className={`text-sm font-black ${marketPulse.averageChange >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                  {marketPulse.averageChange >= 0 ? '+' : ''}{marketPulse.averageChange.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-white rounded-[24px] border border-natural-accent/15 p-4 shadow-[0_10px_24px_rgba(23,32,26,0.04)]">
          <p className="text-[10px] uppercase tracking-wider font-black text-natural-accent">Top mover</p>
          <p className="mt-2 text-sm font-bold text-natural-primary">{marketPulse.topMover?.crop || 'No data'}</p>
          <p className={`mt-1 text-xs font-black ${marketPulse.topMover?.trend === 'up' ? 'text-emerald-700' : marketPulse.topMover?.trend === 'down' ? 'text-red-700' : 'text-stone-700'}`}>
            {marketPulse.topMover?.changePercent || '0.0%'} in {marketPulse.topMover?.hubName || 'market'}
          </p>
        </div>

        <div className="bg-white rounded-[24px] border border-natural-accent/15 p-4 shadow-[0_10px_24px_rgba(23,32,26,0.04)]">
          <p className="text-[10px] uppercase tracking-wider font-black text-natural-accent">National coverage</p>
          <p className="mt-2 text-sm font-bold text-natural-primary">{allHubs.length} wholesale hubs</p>
          <p className="mt-1 text-xs text-natural-text/60">Zimbabwe, Zambia, Kenya, Malawi, South Africa</p>
        </div>

        <div className="bg-white rounded-[24px] border border-natural-accent/15 p-4 shadow-[0_10px_24px_rgba(23,32,26,0.04)]">
          <p className="text-[10px] uppercase tracking-wider font-black text-natural-accent">Best selling window</p>
          <p className="mt-2 text-sm font-bold text-natural-primary">{selectedCommodity?.bestTimeToSell || 'Market dependent'}</p>
          <p className="mt-1 text-xs text-natural-text/60">Updated from live commodity momentum</p>
        </div>
      </div>

      {/* Commodity Quick Selector Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {commodities.map(c => {
          const isSelected = selectedCommodity?.crop === c.crop;
          return (
            <button
              key={c.crop}
              onClick={() => openCommodityDetails(c)}
              className={`px-4 py-3 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                isSelected
                  ? "bg-natural-primary text-white shadow-lg scale-[1.02]"
                  : "bg-white text-natural-primary border border-natural-accent/15 hover:bg-natural-tan/30 shadow-sm"
              }`}
            >
              <span>{c.crop}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-md font-extrabold ${
                isSelected 
                  ? "bg-white/20 text-white" 
                  : c.trend === 'up' ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}>
                {c.price}
              </span>
            </button>
          );
        })}
      </div>

      {selectedCommodity && (
        <motion.div
          ref={commodityDetailsRef}
          key={selectedCommodity.crop}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Main Price & Advanced Volatility Chart */}
          <div className="bg-white p-6 rounded-[36px] card-shadow border border-natural-accent/15 space-y-6">
            {/* Header with Price Details */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-natural-accent/10 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-natural-accent bg-natural-tan/40 px-2.5 py-0.5 rounded-full">
                    {selectedCommodity.category}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    selectedCommodity.supplyStatus.includes('Shortage') 
                      ? 'bg-amber-50 text-amber-800 border-amber-200' 
                      : selectedCommodity.supplyStatus.includes('Surplus')
                      ? 'bg-blue-50 text-blue-800 border-blue-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}>
                    {selectedCommodity.supplyStatus}
                  </span>
                </div>
                <h3 className="font-serif font-bold text-2xl text-natural-primary mt-1">
                  {selectedCommodity.crop}
                </h3>
                <p className="text-xs text-natural-text/60 font-medium">
                  Traded at {selectedCommodity.wholesaleMarket}
                </p>
              </div>

              <div className="flex items-center gap-4 sm:text-right">
                <div>
                  <div className="flex items-center sm:justify-end gap-1 mb-1">
                    <span className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      selectedCommodity.trend === 'up' 
                        ? "bg-emerald-100 text-emerald-800" 
                        : selectedCommodity.trend === 'down' 
                        ? "bg-red-100 text-red-800" 
                        : "bg-stone-100 text-stone-800"
                    }`}>
                      {selectedCommodity.trend === 'up' ? <ArrowUpRight size={13} /> : selectedCommodity.trend === 'down' ? <ArrowDownRight size={13} /> : <Minus size={13} />}
                      {selectedCommodity.changePercent}
                    </span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-serif font-black text-natural-primary">
                    {selectedCommodity.price}
                  </p>
                </div>
              </div>
            </div>

            {/* Historical Trend Line Chart */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-natural-accent">Historical Trends</p>
                  <p className="text-base font-bold text-natural-primary">Monthly price movement</p>
                </div>
                <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
                  <div className="rounded-xl border border-natural-accent/10 bg-natural-tan/20 px-3 py-2">
                    <p className="text-[9px] font-black uppercase text-natural-accent">Period low</p>
                    <p className="text-sm font-black text-natural-primary">{hub?.currencySymbol}{Math.min(...selectedCommodity.history.map(item => item.low))}</p>
                  </div>
                  <div className="rounded-xl border border-natural-accent/10 bg-natural-tan/20 px-3 py-2">
                    <p className="text-[9px] font-black uppercase text-natural-accent">Period high</p>
                    <p className="text-sm font-black text-natural-primary">{hub?.currencySymbol}{Math.max(...selectedCommodity.history.map(item => item.high))}</p>
                  </div>
                  <div className={`rounded-xl border px-3 py-2 ${selectedCommodity.trend === 'down' ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
                    <p className="text-[9px] font-black uppercase text-natural-accent">Direction</p>
                    <p className={`text-sm font-black flex items-center gap-1 ${selectedCommodity.trend === 'down' ? 'text-red-700' : 'text-emerald-700'}`}>
                      {selectedCommodity.trend === 'down' ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                      {selectedCommodity.trend === 'down' ? 'Falling' : 'Rising'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-natural-accent/10 bg-white px-3 py-2.5 shadow-sm" aria-label="Chart color key">
                <span className="text-[9px] font-black uppercase tracking-wider text-natural-accent mr-1">Line key</span>
                <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-black text-emerald-700">
                  <span className="h-1 w-7 rounded-full bg-emerald-600" /> Green: Prices rising
                </span>
                <span className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[10px] font-black text-red-700">
                  <span className="h-1 w-7 rounded-full bg-red-600" /> Red: Prices falling
                </span>
                <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] font-black text-slate-600">
                  <span className="w-7 border-t-2 border-dashed border-slate-400" /> Regional average
                </span>
              </div>

              <TrendLineChart
                history={selectedCommodity.history}
                forecast={selectedCommodity.forecast}
                currencySymbol={hub?.currencySymbol || ''}
              />

              <div className="flex items-center justify-between px-1 text-[10px] font-bold text-natural-text/55">
                <span className="flex items-center gap-2"><span className="h-1 w-7 rounded-full bg-emerald-700" /> Actual price</span>
                <span className="flex items-center gap-2"><span className="w-7 border-t-2 border-dashed border-slate-400" /> Regional average</span>
              </div>

              {(() => {
                const isFalling = selectedCommodity.trend === 'down';
                const latestHistory = selectedCommodity.history[selectedCommodity.history.length - 1];
                const previousHistory = selectedCommodity.history[selectedCommodity.history.length - 2];
                const monthlyChange = previousHistory
                  ? ((latestHistory.price - previousHistory.price) / previousHistory.price) * 100
                  : 0;
                const cause = isFalling
                  ? selectedCommodity.supplyStatus.includes('Surplus')
                    ? 'Peak supply or harvest arrivals may be increasing market volume, giving buyers more choice and putting downward pressure on prices.'
                    : 'Recent selling pressure, slower demand, or higher local availability may be reducing the price.'
                  : selectedCommodity.trend === 'up'
                    ? 'Limited supply, stronger buyer demand, or lower regional availability may be supporting higher prices.'
                    : 'Supply and demand appear relatively balanced, so the market is moving within a stable range.';

                return (
                  <div className={`rounded-2xl border p-4 ${isFalling ? 'border-red-200 bg-red-50/70' : 'border-emerald-200 bg-emerald-50/70'}`}>
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${isFalling ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {isFalling ? <TrendingDown size={20} /> : <TrendingUp size={20} />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-black text-natural-primary">
                            Why prices are {isFalling ? 'falling' : selectedCommodity.trend === 'up' ? 'rising' : 'stable'}
                          </p>
                          <span className="text-[9px] font-black uppercase tracking-wider rounded-full bg-white/80 border border-natural-accent/10 px-2 py-1 text-natural-accent">
                            Market estimate
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm leading-relaxed text-natural-text/70 mt-1">
                          {cause}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-3 text-[10px] font-bold">
                          <span className="rounded-lg bg-white border border-natural-accent/10 px-2.5 py-1.5 text-natural-primary">
                            Monthly change: {monthlyChange >= 0 ? '+' : ''}{monthlyChange.toFixed(1)}%
                          </span>
                          <span className="rounded-lg bg-white border border-natural-accent/10 px-2.5 py-1.5 text-natural-primary">
                            Supply: {selectedCommodity.supplyStatus}
                          </span>
                          <span className="rounded-lg bg-white border border-natural-accent/10 px-2.5 py-1.5 text-natural-primary">
                            Volatility: {selectedCommodity.volatility}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Metrics Footer */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-natural-tan/25 rounded-2xl border border-natural-accent/10 text-center">
              <div>
                <p className="text-[9px] font-black uppercase text-natural-accent">Price Volatility</p>
                <p className={`text-xs font-bold mt-0.5 ${
                  selectedCommodity.volatility === 'High' ? 'text-red-700' : 'text-emerald-700'
                }`}>
                  {selectedCommodity.volatility}
                </p>
              </div>
              <div className="border-x border-natural-accent/15 px-2">
                <p className="text-[9px] font-black uppercase text-natural-accent">Market Volume</p>
                <p className="text-xs font-bold text-natural-primary mt-0.5">
                  {selectedCommodity.volume}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-black uppercase text-natural-accent">Regional Benchmark</p>
                <p className="text-xs font-bold text-natural-primary mt-0.5">
                  {selectedCommodity.regionalAvg}
                </p>
              </div>
            </div>
          </div>

          {/* AI Trading Strategy & Best Time to Sell */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Strategic Advice */}
            <div className="bg-natural-primary p-6 rounded-[36px] text-white shadow-xl space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-natural-gold" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-natural-gold">
                  Farmer Selling Strategy
                </h4>
              </div>
              <p className="text-sm italic font-serif leading-relaxed text-white/90">
                "{selectedCommodity.advice}"
              </p>
              <div className="bg-white/10 p-3.5 rounded-2xl border border-white/10 space-y-1">
                <p className="text-[10px] font-black uppercase tracking-wider text-natural-gold">
                  Recommended Selling Timing:
                </p>
                <p className="text-xs font-bold text-white">
                  {selectedCommodity.bestTimeToSell}
                </p>
              </div>
            </div>

            {/* 2-Month Forecast Projections */}
            <div className="bg-white p-6 rounded-[36px] card-shadow border border-natural-accent/15 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target size={18} className="text-natural-primary" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-natural-primary">
                    AI Price Forecast
                  </h4>
                </div>
                <span className="text-[10px] font-bold text-natural-accent bg-natural-tan/40 px-2 py-0.5 rounded-md">
                  Next 60 Days
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {selectedCommodity.forecast.map((fc, i) => {
                  const previous = i === 0 ? selectedCommodity.rawPrice : selectedCommodity.forecast[i - 1].price;
                  const isRising = fc.price >= previous;
                  return (
                    <div key={i} className={`relative overflow-hidden p-4 rounded-2xl border space-y-1 ${isRising ? 'border-emerald-300/70 bg-emerald-50' : 'border-red-300/70 bg-red-50'}`}>
                      <div className={`absolute right-0 top-0 h-1 w-full ${isRising ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      <p className={`text-[10px] font-black uppercase ${isRising ? 'text-emerald-700' : 'text-red-700'}`}>{fc.month} Forecast</p>
                      <p className="text-xl font-serif font-black text-natural-primary">
                        {hub?.currencySymbol}{fc.price}
                      </p>
                      <div className={`flex items-center gap-1 text-[10px] font-bold ${isRising ? 'text-emerald-700' : 'text-red-700'}`}>
                        {isRising ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        <span>{(fc.confidence * 100).toFixed(0)}% confidence</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Harvest Profit Calculator Toggle */}
              <button
                onClick={() => setIsCalculatorOpen(!isCalculatorOpen)}
                className="w-full py-2.5 bg-natural-tan/40 hover:bg-natural-tan text-natural-primary rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Calculator size={14} />
                <span>{isCalculatorOpen ? "Hide Revenue Calculator" : "Calculate My Harvest Revenue"}</span>
              </button>
            </div>
          </div>

          {/* Revenue Calculator Expansion */}
          {isCalculatorOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="bg-emerald-900 text-white p-6 rounded-[32px] shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator size={18} className="text-natural-gold" />
                  <h4 className="font-serif font-bold text-base text-white">
                    Harvest Revenue Estimator ({selectedCommodity.crop})
                  </h4>
                </div>
                <span className="text-xs text-white/70 font-medium">
                  Unit: {selectedCommodity.unit}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-white/80">
                    How many units will you harvest / sell?
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={calculatorQuantity}
                      onChange={e => setCalculatorQuantity(e.target.value)}
                      className="w-full p-3 bg-white/10 rounded-2xl border border-white/20 text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-natural-gold"
                      placeholder="10"
                    />
                    <span className="text-xs font-bold text-natural-gold whitespace-nowrap">
                      {selectedCommodity.unit}
                    </span>
                  </div>
                </div>

                <div className="bg-white/10 p-4 rounded-2xl border border-white/15 text-center sm:text-right">
                  <p className="text-[10px] font-black uppercase tracking-wider text-natural-gold">
                    Estimated Gross Payout
                  </p>
                  <p className="text-2xl sm:text-3xl font-serif font-black text-white mt-0.5">
                    {hub?.currencySymbol}{calcGross.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                  <p className="text-[10px] text-white/60">
                    Based on spot rate of {selectedCommodity.price}
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Other Regional Commodities in Hub */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <Coins size={16} className="text-natural-accent" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-natural-accent">
                Other Commodities at {hub?.name}
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {commodities.filter(c => c.crop !== selectedCommodity.crop).map((c, i) => (
                <button
                  key={i}
                  onClick={() => openCommodityDetails(c)}
                  className="bg-white p-4 rounded-2xl border border-natural-accent/15 flex items-center justify-between text-left hover:border-natural-accent/40 transition-all card-shadow group"
                >
                  <div>
                    <h5 className="font-bold text-natural-primary text-sm group-hover:text-emerald-700 transition-colors">
                      {c.crop}
                    </h5>
                    <p className={`text-[10px] font-bold flex items-center gap-0.5 ${
                      c.trend === 'up' ? 'text-emerald-700' : 'text-red-700'
                    }`}>
                      {c.trend === 'up' ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                      {c.changePercent}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-serif font-bold text-natural-primary text-sm">
                      {c.price}
                    </p>
                    <p className="text-[9px] text-natural-text/50">View Details →</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
