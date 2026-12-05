import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  PieChart as RechartsPie,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { BarChart2, Calendar } from "lucide-react";
import { supabase } from "../supabaseClient";
import { fetchAllExpensesAndSplits } from "../services/expenseService";
import { formatCurrency } from "../services/calculationEngine";

const PALETTE = [
  "#365B3D",
  "#7FA35A",
  "#F39A43",
  "#D85B45",
  "#91465A",
  "#A86D7C",
  "#8BB8A0",
  "#6F7F72",
];

async function fetchCategories() {
  const { data, error } = await supabase.from("Categories").select("*");
  if (error) throw error;
  return data || [];
}

export default function Insights() {
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);

  const { data: user } = useQuery({
    queryKey: ["userSession"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data?.user || null;
    },
  });

  const { data: categories = [], isLoading: catLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    enabled: !!user,
  });

  const { data: expensesData = { expenses: [], splits: [] }, isLoading: expLoading } =
    useQuery({
      queryKey: ["expenses", user?.id],
      queryFn: () => fetchAllExpensesAndSplits(user?.id),
      enabled: !!user?.id,
    });

  if (!user) return null;

  const safeExpenses = Array.isArray(expensesData)
    ? expensesData
    : expensesData?.expenses || [];
  const safeSplits = expensesData?.splits || [];

  const getMyExpenseAmount = (expense) => {
    if (!expense.is_split) return Number(expense.amount || 0);
    const mySplit = safeSplits.find(
      (split) => split.expense_id === expense.id && split.user_id === user.id,
    );
    return Number(mySplit?.share_amount || 0);
  };

  const monthOptions = [
    ...new Set(
      safeExpenses.map((e) => {
        const d = new Date(e.expense_date || e.created_at);
        return d.toLocaleString("default", { month: "long", year: "numeric" });
      }),
    ),
  ];

  const filtered = selectedMonth
    ? safeExpenses.filter((e) => {
        const d = new Date(e.expense_date || e.created_at);
        return (
          d.toLocaleString("default", { month: "long", year: "numeric" }) ===
          selectedMonth
        );
      })
    : safeExpenses;

  const totalAmount = filtered.reduce((s, e) => s + getMyExpenseAmount(e), 0);

  const pieData = categories
    .map((cat) => ({
      name: cat.name,
      value: filtered
        .filter((e) => e.category_id === cat.id)
        .reduce((s, e) => s + getMyExpenseAmount(e), 0),
      catId: cat.id,
    }))
    .filter((d) => d.value > 0);

  const isLoading = catLoading || expLoading;

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-24 md:pb-10">
      {/* ── Header ── */}
      <div className="pt-1 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900">Insights</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Your spending breakdown by category and month.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-gray-200 px-3 py-1.5 rounded-xl">
          <Calendar className="w-4 h-4 text-indigo-500" />
          <select
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(e.target.value);
              setSelectedCategory(null);
            }}
            className="bg-transparent text-xs font-semibold text-gray-800 focus:outline-none cursor-pointer"
          >
            <option value="">All time</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Summary card ── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-500 font-medium">
            {selectedMonth || "Total spent (all time)"}
          </p>
          <p className="text-2xl font-black text-indigo-600 mt-0.5">
            {formatCurrency(totalAmount)}
          </p>
        </div>
        <BarChart2 className="w-8 h-8 text-indigo-200" />
      </div>

      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-400">
          Loading…
        </div>
      ) : pieData.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-1">
          <BarChart2 className="w-9 h-9 text-gray-300 mx-auto" />
          <p className="font-semibold text-gray-600 text-sm">
            No data for this period
          </p>
          <p className="text-xs text-gray-400">
            Add some expenses to see your spending breakdown.
          </p>
        </div>
      ) : (
        <>
          {/* ── Pie Chart ── */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <h2 className="font-bold text-gray-900 text-sm mb-4">
              Spending by category
            </h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPie>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={40}
                    paddingAngle={2}
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatCurrency(v)}
                    contentStyle={{
                      backgroundColor: "#FFFDF9",
                      borderRadius: "12px",
                      fontSize: "12px",
                      fontWeight: "600",
                      border: "1px solid #D9E2D7",
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={32}
                    iconType="circle"
                    iconSize={8}
                  />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── Category breakdown list ── */}
          <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
            {pieData.map((d, i) => {
              const pct =
                totalAmount > 0
                  ? ((d.value / totalAmount) * 100).toFixed(1)
                  : 0;
              return (
                <button
                  key={d.name}
                  onClick={() =>
                    setSelectedCategory(
                      selectedCategory === d.name ? null : d.name,
                    )
                  }
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition text-left cursor-pointer"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                  />
                  <span className="flex-1 font-semibold text-gray-900 text-sm">
                    {d.name}
                  </span>
                  <span className="text-xs text-gray-400 font-medium">
                    {pct}%
                  </span>
                  <span className="font-bold text-gray-900 text-sm">
                    {formatCurrency(d.value)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Drilldown for selected category ── */}
          {selectedCategory && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <h3 className="font-bold text-gray-900 text-sm">
                  {selectedCategory}
                </h3>
                <button
                  onClick={() => setSelectedCategory(null)}
                  className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer font-semibold"
                >
                  Clear
                </button>
              </div>
              <div className="divide-y divide-gray-100">
                {filtered
                  .filter(
                    (e) =>
                      categories.find((c) => c.id === e.category_id)?.name ===
                        selectedCategory && getMyExpenseAmount(e) > 0,
                  )
                  .map((e) => (
                    <div
                      key={e.id}
                      className="flex items-center justify-between px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">
                          {e.title}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(
                            e.expense_date || e.created_at,
                          ).toLocaleDateString()}
                          {e.is_split ? " · Split" : ""}
                        </p>
                      </div>
                      <span className="font-bold text-gray-900 text-sm">
                        {formatCurrency(getMyExpenseAmount(e))}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
