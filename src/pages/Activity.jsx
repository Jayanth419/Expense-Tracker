import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  ArrowRight,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../supabaseClient";
import {
  fetchAllExpensesAndSplits,
  deleteExpense,
} from "../services/expenseService";
import { fetchSettlements } from "../services/settlementService";
import { fetchContacts } from "../services/contactService";
import { formatCurrency } from "../services/calculationEngine";
import ExpenseDetailsModal from "../components/expenses/ExpenseDetailsModal";

// ── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function monthLabel(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString("default", { month: "long", year: "numeric" });
}

function groupByMonth(items) {
  const map = {};
  items.forEach((item) => {
    const key = monthLabel(item._sortDate);
    if (!map[key]) map[key] = [];
    map[key].push(item);
  });
  return map;
}

// ── Component ────────────────────────────────────────────────────────────────
export default function Activity() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all"); // all | expenses | splits | settlements
  const [selectedItem, setSelectedItem] = useState(null); // expense detail

  const deleteExpenseMutation = useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => {
      toast.success("Expense deleted");
      setSelectedItem(null);
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["groupExpenses"] });
    },
    onError: (err) => toast.error(err.message),
  });

  const { data: user } = useQuery({
    queryKey: ["userSession"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data?.user || null;
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("Categories").select("*");
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const {
    data: expensesData = { expenses: [], splits: [] },
    isLoading: expLoading,
  } = useQuery({
    queryKey: ["expenses", user?.id],
    queryFn: () => fetchAllExpensesAndSplits(user?.id),
    enabled: !!user?.id,
  });

  const { data: settlements = [], isLoading: setLoading } = useQuery({
    queryKey: ["settlements", user?.id],
    queryFn: () => fetchSettlements(user?.id),
    enabled: !!user?.id,
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", user?.id],
    queryFn: () => fetchContacts(user?.id),
    enabled: !!user?.id,
  });

  if (!user) return null;

  const safeExpenses = Array.isArray(expensesData)
    ? expensesData
    : expensesData?.expenses || [];
  const safeSplits = expensesData?.splits || [];

  // ── Merge expenses + settlements into one timeline ──
  const allItems = [
    ...safeExpenses.map((e) => ({
      ...e,
      _type: e.is_split ? "split" : "expense",
      _date: e.expense_date || e.created_at,
      _sortDate: e.created_at || e.expense_date,
      _id: `exp-${e.id}`,
    })),
    ...settlements.map((s) => ({
      ...s,
      _type: "settlement",
      _date: s.settled_at || s.created_at,
      _sortDate: s.created_at || s.settled_at,
      _id: `set-${s.id}`,
    })),
  ].sort((a, b) => new Date(b._sortDate) - new Date(a._sortDate));

  // ── Filter ──
  const q = search.toLowerCase();
  const filtered = allItems.filter((item) => {
    if (filterType === "expenses" && item._type !== "expense") return false;
    if (filterType === "splits" && item._type !== "split") return false;
    if (filterType === "settlements" && item._type !== "settlement")
      return false;

    if (!q) return true;
    if (item._type === "settlement") {
      return (
        item.payer_name?.toLowerCase().includes(q) ||
        item.payee_name?.toLowerCase().includes(q)
      );
    }
    const catName =
      categories.find((c) => c.id === item.category_id)?.name?.toLowerCase() ||
      "";
    return (
      item.title?.toLowerCase().includes(q) ||
      catName.includes(q) ||
      item.paid_by_name?.toLowerCase().includes(q)
    );
  });

  const grouped = groupByMonth(filtered);

  const isLoading = expLoading || setLoading;

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-24 md:pb-10">
      {/* ── Header ── */}
      <div className="pt-1">
        <h1 className="text-xl font-black text-gray-900">Activity</h1>
        <p className="text-xs text-gray-400 mt-0.5">
          All your expenses and settlements in one place.
        </p>
      </div>

      {/* ── Search + Filter ── */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, person, category…"
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {[
            { key: "all", label: "All" },
            { key: "expenses", label: "My expenses" },
            { key: "splits", label: "Shared" },
            { key: "settlements", label: "Payments" },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilterType(key)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filterType === key
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Timeline ── */}
      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-400">
          Loading…
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-1">
          <p className="font-semibold text-gray-600 text-sm">Nothing found</p>
          <p className="text-xs text-gray-400">
            {search
              ? "Try a different search term."
              : "Start adding expenses or settlements."}
          </p>
        </div>
      ) : (
        Object.keys(grouped).map((month) => {
          const monthItems = grouped[month];
          return (
            <div key={month}>
              {/* Month header */}
              <div className="flex items-center gap-2 mb-2 px-1">
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  {month}
                </span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
                {monthItems.map((item) => {
                  if (item._type === "settlement") {
                    return (
                      <div
                        key={item._id}
                        className="flex items-center gap-3 px-4 py-3"
                      >
                        <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-4 h-4 text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-gray-900 text-sm">
                              {item.payer_name}
                            </span>
                            <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                            <span className="font-semibold text-gray-900 text-sm">
                              {item.payee_name}
                            </span>
                            <span className="text-[10px] bg-green-50 text-green-700 font-bold px-1.5 py-0.5 rounded-md">
                              ✓ Cleared
                            </span>
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {formatDate(item._date)} · {item.payment_method}
                          </p>
                        </div>
                        <span className="font-bold text-green-600 text-sm shrink-0">
                          {formatCurrency(item.amount)}
                        </span>
                      </div>
                    );
                  }

                  // Expense or Split
                  const cat = categories.find((c) => c.id === item.category_id);
                  const splits = safeSplits.filter(
                    (s) => s.expense_id === item.id,
                  );
                  const payerIsMe = item.paid_by_user_id === user?.id;
                  const isPayerSplit = (split) =>
                    (split.user_id && split.user_id === item.paid_by_user_id) ||
                    (split.contact_id &&
                      split.contact_id === item.paid_by_contact_id);
                  const payerSplit = splits.find(isPayerSplit);
                  const payerLabel = payerIsMe
                    ? "You"
                    : item.paid_by_name && item.paid_by_name !== "You"
                      ? item.paid_by_name
                      : payerSplit?.participant_name &&
                          payerSplit.participant_name !== "You"
                        ? payerSplit.participant_name
                        : "another participant";
                  const visibleSplits = payerIsMe
                    ? splits.filter((split) => !isPayerSplit(split))
                    : splits.filter(
                        (split) =>
                          !isPayerSplit(split) &&
                          (split.user_id === user?.id ||
                            split.participant_name === "You"),
                      );

                  return (
                    <div
                      key={item._id}
                      className="px-4 py-3 hover:bg-gray-50 transition cursor-pointer"
                      onClick={() =>
                        setSelectedItem({ ...item, splits, Categories: cat })
                      }
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            item._type === "split"
                              ? "bg-indigo-100"
                              : "bg-gray-100"
                          }`}
                        >
                          {item._type === "split" ? (
                            <Users className="w-4 h-4 text-indigo-600" />
                          ) : (
                            <span className="text-xs font-bold text-gray-600">
                              {(cat?.name || "?").charAt(0)}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 justify-between">
                            <span className="font-semibold text-gray-900 text-sm truncate">
                              {item.title}
                            </span>
                            <span className="font-bold text-gray-900 text-sm shrink-0">
                              {formatCurrency(item.amount)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-xs text-gray-400">
                              {formatDate(item._date)}
                            </span>
                            {cat && (
                              <span className="text-xs text-gray-400">
                                · {cat.name}
                              </span>
                            )}
                            {item._type === "split" && (
                              <span className="text-[10px] font-bold bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-md">
                                Shared
                              </span>
                            )}
                          </div>

                          {/* Split detail row */}
                          {item._type === "split" && splits.length > 0 && (
                            <div className="mt-2 bg-gray-50 rounded-lg px-3 py-2 space-y-1">
                              <p className="text-[11px] font-semibold text-gray-500">
                                {`Covered by ${payerLabel} · shared with ${visibleSplits.length} ${visibleSplits.length === 1 ? "person" : "people"}`}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {visibleSplits.map((s) => {
                                  const isMe =
                                    s.user_id && s.user_id === user?.id;
                                  const isPayer =
                                    (s.user_id &&
                                      s.user_id === item.paid_by_user_id) ||
                                    (s.contact_id &&
                                      s.contact_id === item.paid_by_contact_id);
                                  const displayName = isMe
                                    ? "You"
                                    : s.participant_name;
                                  return (
                                    <span
                                      key={s.id}
                                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                        isPayer
                                          ? "bg-green-100 text-green-700"
                                          : "bg-orange-50 text-orange-700"
                                      }`}
                                    >
                                      {displayName} ·{" "}
                                      {formatCurrency(s.share_amount)} ·{" "}
                                      {isPayer ? "✓ covered" : "needs to pay"}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      {/* ── Detail Modal ── */}
      {selectedItem && (
        <ExpenseDetailsModal
          expense={selectedItem}
          categories={categories}
          currentUserId={user?.id}
          onClose={() => setSelectedItem(null)}
          onEdit={(expense) =>
            navigate("/home", { state: { editExpense: expense } })
          }
          onDelete={(id) => {
            if (window.confirm("Delete this expense?")) {
              deleteExpenseMutation.mutate(id);
            }
          }}
        />
      )}
    </div>
  );
}
