import React, { useState, useEffect, useMemo } from 'react';
import { useRepository } from '../context/RepositoryContext';
import { Expense } from '../data/repository';
import { generateInsights } from '../lib/insights';
import { formatPaise, paiseToRupeeNumber } from '../lib/money';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
} from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import {
  PieChart,
  Lightbulb,
  Info,
} from 'lucide-react';

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title
);

export const Insights: React.FC = () => {
  const { runway, ledger, repository, userId } = useRepository();
  const [expenses, setExpenses] = useState<Expense[]>([]);

  useEffect(() => {
    async function loadExps() {
      try {
        const all = await repository.getExpenses(userId);
        setExpenses(all);
      } catch (err) {
        console.error('Failed to load expenses for insights:', err);
      }
    }
    loadExps();
  }, [repository, userId]);

  // Generate plain-text template insights
  const insightSentences = useMemo(() => {
    if (!runway || !ledger) return [];
    return generateInsights({
      expenses,
      personalSpend: ledger.personalSpend,
      daysElapsed: runway.daysElapsed,
      daysLeft: runway.daysLeft,
      available: ledger.available,
      allowancePaise: runway.allowancePaise,
      burnRate: runway.burnRate,
    });
  }, [expenses, runway, ledger]);

  // Donut Chart Data: Category Breakdown
  const categoryChartData = useMemo(() => {
    const catTotals: Record<string, bigint> = {};
    for (const exp of expenses) {
      catTotals[exp.category] = (catTotals[exp.category] || 0n) + exp.amount_paise;
    }

    const labels = Object.keys(catTotals);
    const data = Object.values(catTotals).map(p => paiseToRupeeNumber(p));

    const colorPalette = [
      '#f97316', // Food orange
      '#3b82f6', // Travel blue
      '#6366f1', // College indigo
      '#ec4899', // Shopping pink
      '#10b981', // Rent emerald
      '#a855f7', // Fun purple
      '#94a3b8', // Other slate
    ];

    return {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colorPalette.slice(0, labels.length),
          borderColor: '#0f172a',
          borderWidth: 2,
        },
      ],
    };
  }, [expenses]);

  // Line Chart Data: Daily Spend Burn vs Safe Daily Spend
  const dailySpendChartData = useMemo(() => {
    const dailyMap: Record<string, bigint> = {};
    for (const exp of expenses) {
      dailyMap[exp.spent_on] = (dailyMap[exp.spent_on] || 0n) + exp.amount_paise;
    }

    const sortedDates = Object.keys(dailyMap).sort((a, b) => a.localeCompare(b));
    const labels = sortedDates.map(d => d.slice(5)); // MM-DD
    const spendData = sortedDates.map(d => paiseToRupeeNumber(dailyMap[d]));
    const safeDailyRupees = runway ? paiseToRupeeNumber(runway.safeDaily) : 0;
    const safeLimitData = sortedDates.map(() => safeDailyRupees);

    return {
      labels,
      datasets: [
        {
          label: 'Daily Spend (₹)',
          data: spendData,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.2)',
          tension: 0.3,
          fill: true,
        },
        {
          label: 'Safe Daily Limit (₹)',
          data: safeLimitData,
          borderColor: '#f59e0b',
          borderDash: [5, 5],
          pointRadius: 0,
        },
      ],
    };
  }, [expenses, runway]);

  return (
    <div className="space-y-5 pb-8">
      {/* Top Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
            <PieChart size={18} />
          </div>
          <h1 className="text-lg font-bold text-white">Spend Insights & Charts</h1>
        </div>
        <p className="text-xs text-slate-400">
          Deterministic statistics computed strictly in code without external AI.
        </p>
      </div>

      {/* Generated Insights Sentences */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-lg space-y-3">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <Lightbulb size={16} className="text-amber-400" />
          <span>Automated Observations</span>
        </h3>

        {insightSentences.length === 0 ? (
          <div className="p-4 bg-slate-900/60 rounded-2xl text-center space-y-1 text-slate-400 text-xs">
            <Info size={20} className="mx-auto text-slate-500 mb-1" />
            <p className="font-semibold text-slate-300">Collecting Data</p>
            <p className="text-[11px]">Insights generate automatically after 5 days of expense logging.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {insightSentences.map(s => (
              <div
                key={s.id}
                className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3 text-xs text-slate-200 leading-relaxed flex items-start gap-2.5"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span>{s.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Category Donut Chart */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-lg space-y-3">
        <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
          Category Distribution
        </span>
        {expenses.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">No expenses logged yet.</p>
        ) : (
          <div className="h-64 flex items-center justify-center">
            <Doughnut
              data={categoryChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { color: '#cbd5e1', font: { size: 10 } },
                  },
                },
              }}
            />
          </div>
        )}
      </div>

      {/* Daily Spend Burn Line Chart */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-lg space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
            Daily Burn vs Safe Limit
          </span>
          {runway && (
            <span className="text-[11px] text-amber-400 font-bold">
              Safe: {formatPaise(runway.safeDaily)}/d
            </span>
          )}
        </div>
        {expenses.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">No spend activity to plot.</p>
        ) : (
          <div className="h-56">
            <Line
              data={dailySpendChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: { ticks: { color: '#94a3b8', font: { size: 9 } } },
                  y: { ticks: { color: '#94a3b8', font: { size: 9 } } },
                },
                plugins: {
                  legend: {
                    position: 'top',
                    labels: { color: '#cbd5e1', font: { size: 10 } },
                  },
                },
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
