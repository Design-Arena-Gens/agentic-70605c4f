'use client';

import { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, CandlestickData, Time } from 'lightweight-charts';

interface OrderBlock {
  top: number;
  bottom: number;
  time: number;
  type: 'bullish' | 'bearish';
}

interface Signal {
  time: number;
  price: number;
  type: 'CHoCH' | 'BOS';
  direction: 'bullish' | 'bearish';
}

export default function Home() {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const [timeframe, setTimeframe] = useState<string>('15');
  const [showOrderBlocks, setShowOrderBlocks] = useState(true);
  const [showSignals, setShowSignals] = useState(true);

  // Generate sample price data
  const generatePriceData = (): CandlestickData[] => {
    const data: CandlestickData[] = [];
    let basePrice = 50000;
    const now = Math.floor(Date.now() / 1000);
    const interval = parseInt(timeframe) * 60;

    for (let i = 200; i >= 0; i--) {
      const time = (now - i * interval) as Time;
      const volatility = 200;
      const trend = Math.sin(i / 20) * 500;

      const open = basePrice + trend;
      const close = open + (Math.random() - 0.5) * volatility * 2;
      const high = Math.max(open, close) + Math.random() * volatility;
      const low = Math.min(open, close) - Math.random() * volatility;

      data.push({
        time,
        open,
        high,
        low,
        close,
      });

      basePrice = close;
    }

    return data;
  };

  // Detect CHoCH and BOS
  const detectSignals = (data: CandlestickData[]): Signal[] => {
    const signals: Signal[] = [];
    let lastHigh = -Infinity;
    let lastLow = Infinity;
    let trend: 'bullish' | 'bearish' | null = null;

    for (let i = 10; i < data.length; i++) {
      const current = data[i];
      const prev = data[i - 1];

      // Bullish CHoCH - break above previous high after downtrend
      if (trend === 'bearish' && current.high > lastHigh) {
        signals.push({
          time: i,
          price: current.high,
          type: 'CHoCH',
          direction: 'bullish',
        });
        trend = 'bullish';
        lastLow = Infinity;
      }

      // Bearish CHoCH - break below previous low after uptrend
      if (trend === 'bullish' && current.low < lastLow) {
        signals.push({
          time: i,
          price: current.low,
          type: 'CHoCH',
          direction: 'bearish',
        });
        trend = 'bearish';
        lastHigh = -Infinity;
      }

      // BOS - continuation pattern
      if (trend === 'bullish' && current.high > lastHigh && i > 20) {
        if (signals.length > 0 && signals[signals.length - 1].time < i - 5) {
          signals.push({
            time: i,
            price: current.high,
            type: 'BOS',
            direction: 'bullish',
          });
        }
      }

      if (trend === 'bearish' && current.low < lastLow && i > 20) {
        if (signals.length > 0 && signals[signals.length - 1].time < i - 5) {
          signals.push({
            time: i,
            price: current.low,
            type: 'BOS',
            direction: 'bearish',
          });
        }
      }

      if (trend === null) {
        trend = current.close > current.open ? 'bullish' : 'bearish';
      }

      lastHigh = Math.max(lastHigh, current.high);
      lastLow = Math.min(lastLow, current.low);
    }

    return signals;
  };

  // Detect Order Blocks
  const detectOrderBlocks = (data: CandlestickData[], signals: Signal[]): OrderBlock[] => {
    const blocks: OrderBlock[] = [];

    signals.forEach(signal => {
      if (signal.type === 'CHoCH') {
        const candle = data[signal.time];
        if (candle) {
          blocks.push({
            top: Math.max(candle.open, candle.close),
            bottom: Math.min(candle.open, candle.close),
            time: signal.time,
            type: signal.direction,
          });
        }
      }
    });

    return blocks;
  };

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 600,
      layout: {
        background: { color: '#0f0f0f' },
        textColor: '#d1d5db',
      },
      grid: {
        vertLines: { color: '#1f2937' },
        horzLines: { color: '#1f2937' },
      },
      crosshair: {
        mode: 1,
      },
      rightPriceScale: {
        borderColor: '#374151',
      },
      timeScale: {
        borderColor: '#374151',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartRef.current = chart;

    // Create candlestick series
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#10b981',
      downColor: '#ef4444',
      borderUpColor: '#10b981',
      borderDownColor: '#ef4444',
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    candlestickSeriesRef.current = candlestickSeries;

    // Generate and set data
    const priceData = generatePriceData();
    candlestickSeries.setData(priceData);

    // Detect signals and order blocks
    const signals = detectSignals(priceData);
    const orderBlocks = detectOrderBlocks(priceData, signals);

    // Draw order blocks
    if (showOrderBlocks) {
      orderBlocks.forEach(block => {
        const candle = priceData[block.time];
        if (candle) {
          const rectSeries = chart.addLineSeries({
            color: 'transparent',
            priceLineVisible: false,
            lastValueVisible: false,
          });

          // Create rectangle effect using price lines
          chart.addAreaSeries({
            topColor: block.type === 'bullish' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            bottomColor: block.type === 'bullish' ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)',
            lineColor: block.type === 'bullish' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(239, 68, 68, 0.5)',
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
          }).setData([
            { time: candle.time, value: block.top },
            { time: priceData[Math.min(block.time + 30, priceData.length - 1)].time, value: block.top },
          ]);
        }
      });
    }

    // Draw signals
    if (showSignals) {
      signals.forEach(signal => {
        const candle = priceData[signal.time];
        if (candle) {
          const markerSeries = chart.addLineSeries({
            color: 'transparent',
            priceLineVisible: false,
            lastValueVisible: false,
          });

          candlestickSeries.setMarkers(
            signals.map(s => {
              const c = priceData[s.time];
              return {
                time: c.time,
                position: (s.direction === 'bullish' ? 'belowBar' : 'aboveBar') as 'belowBar' | 'aboveBar',
                color: s.direction === 'bullish' ? '#10b981' : '#ef4444',
                shape: (s.type === 'CHoCH' ? 'arrowUp' : 'circle') as 'arrowUp' | 'circle',
                text: s.type,
              };
            })
          );
        }
      });
    }

    chart.timeScale().fitContent();

    // Handle resize
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [timeframe, showOrderBlocks, showSignals]);

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2 text-white">مؤشر Smart Money Concepts</h1>
          <p className="text-gray-400">استراتيجية التداول الاحترافية - CHoCH, BOS, Order Blocks</p>
        </div>

        <div className="bg-gray-900 rounded-lg p-6 mb-6">
          <div className="flex flex-wrap gap-4 items-center justify-center">
            <div>
              <label className="block text-sm font-medium mb-2">الإطار الزمني</label>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="bg-gray-800 border border-gray-700 rounded px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="1">1 دقيقة</option>
                <option value="5">5 دقائق</option>
                <option value="15">15 دقيقة</option>
                <option value="30">30 دقيقة</option>
                <option value="60">1 ساعة</option>
                <option value="240">4 ساعات</option>
              </select>
            </div>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOrderBlocks}
                  onChange={(e) => setShowOrderBlocks(e.target.checked)}
                  className="w-4 h-4"
                />
                <span className="text-sm">Order Blocks (OB)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSignals}
                  onChange={(e) => setShowSignals(e.target.checked)}
                  className="w-4 h-4"
                />
                <span className="text-sm">الإشارات (CHoCH/BOS)</span>
              </label>
            </div>
          </div>
        </div>

        <div className="bg-gray-900 rounded-lg p-6 mb-6">
          <div ref={chartContainerRef} />
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-gray-900 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4 text-green-500">CHoCH - تغيير الاتجاه</h3>
            <p className="text-gray-300 mb-3">أهم إشارة في المؤشر</p>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>🟢 CHoCH صاعد (أخضر): ابحث عن فرصة شراء</li>
              <li>🔴 CHoCH هابط (أحمر): ابحث عن فرصة بيع</li>
              <li>✅ يعني أن اتجاه السوق تغير بشكل مؤكد</li>
            </ul>
          </div>

          <div className="bg-gray-900 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4 text-blue-500">BOS - كسر الهيكل</h3>
            <p className="text-gray-300 mb-3">تأكيد استمرار الاتجاه</p>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>📈 BOS صاعد: الاتجاه الصاعد مستمر</li>
              <li>📉 BOS هابط: الاتجاه الهابط مستمر</li>
              <li>💪 يمكنك إضافة لوت أو البقاء في الصفقة</li>
            </ul>
          </div>

          <div className="bg-gray-900 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4 text-purple-500">OB - مناطق الطلب والعرض</h3>
            <p className="text-gray-300 mb-3">المناطق المثالية للدخول</p>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>🟦 مربع أزرق/أخضر: منطقة طلب (شراء)</li>
              <li>🟥 مربع أحمر/رمادي: منطقة عرض (بيع)</li>
              <li>⏳ انتظر السعر حتى يعود للمربع ثم ادخل</li>
            </ul>
          </div>
        </div>

        <div className="bg-gray-900 rounded-lg p-6 mt-6">
          <h3 className="text-2xl font-bold mb-4 text-yellow-500">📋 استراتيجية الدخول الذهبية</h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-gray-800 rounded p-4">
              <div className="text-3xl mb-2">1️⃣</div>
              <h4 className="font-bold mb-2">تحديد الاتجاه</h4>
              <p className="text-sm text-gray-400">انظر إلى آخر CHoCH. إذا كان أخضر، نبحث عن شراء فقط</p>
            </div>
            <div className="bg-gray-800 rounded p-4">
              <div className="text-3xl mb-2">2️⃣</div>
              <h4 className="font-bold mb-2">انتظار التصحيح</h4>
              <p className="text-sm text-gray-400">لا تلاحق السعر. انتظره حتى يعود للـ Order Block</p>
            </div>
            <div className="bg-gray-800 rounded p-4">
              <div className="text-3xl mb-2">3️⃣</div>
              <h4 className="font-bold mb-2">التنفيذ</h4>
              <p className="text-sm text-gray-400">عندما يلمس السعر المربع ويظهر رد فعل، افتح الصفقة</p>
            </div>
          </div>
        </div>

        <div className="bg-gray-900 rounded-lg p-6 mt-6">
          <h3 className="text-2xl font-bold mb-4 text-red-500">🎯 الأهداف ووقف الخسارة</h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-bold mb-2 text-lg">🛑 وقف الخسارة (SL)</h4>
              <p className="text-gray-400">يوضع دائماً خلف منطقة الـ Order Block بقليل</p>
            </div>
            <div>
              <h4 className="font-bold mb-2 text-lg">✅ الهدف (TP)</h4>
              <p className="text-gray-400">ابحث عن مناطق السيولة (EQH أو EQL) - هذه هي الأهداف</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-blue-900 to-purple-900 rounded-lg p-6 mt-6">
          <h3 className="text-2xl font-bold mb-4">💡 نصيحة احترافية - التحليل المتعدد</h3>
          <div className="space-y-3 text-gray-200">
            <p>✅ افتح فريم الساعة أو 4 ساعات لتحديد الاتجاه العام</p>
            <p>✅ انزل إلى فريم 5 أو 15 دقيقة وانتظر CHoCH في نفس اتجاه الفريم الكبير</p>
            <p>✅ هذا يعطيك دخول بدقة عالية جداً وأرباح ممتازة</p>
          </div>
        </div>
      </div>
    </div>
  );
}
