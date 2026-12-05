import React, { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Plus,
  Handshake,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Pencil,
  Trash2,
  ChevronRight,
  Receipt,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "./supabaseClient";
import AddExpenseForm from "./AddExpenseForm";
import ExpenseDetailsModal from "./components/expenses/ExpenseDetailsModal";
import SettleUpModal from "./components/settlements/SettleUpModal";
import {
  fetchAllExpensesAndSplits,
  deleteExpense,
} from "./services/expenseService";
import { fetchSettlements } from "./services/settlementService";
import { fetchContacts } from "./services/contactService";
import { fetchUserGroups } from "./services/groupService";
import {
  calculateBalances,
  formatCurrency,
} from "./services/calculationEngine";

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(true);
  const [editingExpense, setEditingExpense] = useState(null);
  const [detailExpense, setDetailExpense] = useState(null);
  const [showSettleModal, setShowSettleModal] = useState(false);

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

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", user?.id],
    queryFn: () => fetchContacts(user?.id),
    enabled: !!user?.id,
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["groups", user?.id],
    queryFn: () => fetchUserGroups(user?.id),
    enabled: !!user?.id,
  });

  const { data: settlements = [] } = useQuery({
    queryKey: ["settlements", user?.id],
    queryFn: () => fetchSettlements(user?.id),
    enabled: !!user?.id,
  });

  const safeExpenses = Array.isArray(expensesData)
    ? expensesData
    : expensesData?.expenses || [];
  const safeSplits = expensesData?.splits || [];

  const balances = calculateBalances({
    expenses: safeExpenses,
    splits: safeSplits,
    settlements,
    currentUserId: user?.id,
    contacts,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => {
      toast.success("Expense deleted");
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["groupExpenses"] });
    },
    onError: (e) => toast.error(e.message),
  });

  function handleDelete(id) {
    if (!window.confirm("Delete this expense?")) return;
    deleteMutation.mutate(id);
  }

  function openEdit(expense) {
    setDetailExpense(null);
    setEditingExpense(expense);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    const editExpense = location.state?.editExpense;
    if (!editExpense) return;

    setDetailExpense(null);
    setEditingExpense(editExpense);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  if (!user) return null;

  const recentExpenses = safeExpenses.slice(0, 6);
  const myExpenseTotal = safeExpenses.reduce((total, expense) => {
    if (!expense.is_split) return total + Number(expense.amount || 0);

    const mySplit = safeSplits.find(
      (split) => split.expense_id === expense.id && split.user_id === user.id,
    );
    return total + Number(mySplit?.share_amount || 0);
  }, 0);

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-24 md:pb-10">
      {/* ── Balance Summary ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-1">
        <div className="col-span-2 md:col-span-1 bg-white border border-gray-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-1">
            <Receipt className="w-3.5 h-3.5 text-indigo-600" />
            My expense
          </div>
          <p className="text-xl font-black text-gray-900">
            {formatCurrency(myExpenseTotal)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            your share of all expenses
          </p>
        </div>
        <div
          onClick={() => navigate("/balances")}
          className="bg-white border border-gray-200 rounded-2xl p-4 cursor-pointer hover:border-green-300 transition group"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-1">
            <TrendingUp className="w-3.5 h-3.5 text-green-500" />
            To receive
          </div>
          <p className="text-xl font-black text-green-600">
            {formatCurrency(balances.totalYouAreOwed)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            from {balances.youAreOwedList.length}{" "}
            {balances.youAreOwedList.length === 1 ? "person" : "people"}
          </p>
        </div>
        <div
          onClick={() => navigate("/balances")}
          className="bg-white border border-gray-200 rounded-2xl p-4 cursor-pointer hover:border-orange-300 transition group"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-1">
            <TrendingDown className="w-3.5 h-3.5 text-orange-500" />
            To pay
          </div>
          <p className="text-xl font-black text-orange-600">
            {formatCurrency(balances.totalYouOwe)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            to {balances.youOweList.length}{" "}
            {balances.youOweList.length === 1 ? "person" : "people"}
          </p>
        </div>
      </div>

      {/* ── Quick Actions ── */}
      <div className="flex gap-3">
        <button
          onClick={() => {
            setEditingExpense(null);
            setShowForm(true);
          }}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add expense
        </button>
        <button
          onClick={() => setShowSettleModal(true)}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-white border border-gray-200 hover:border-green-400 text-gray-700 hover:text-green-700 font-bold rounded-xl text-sm transition cursor-pointer"
        >
          <Handshake className="w-4 h-4" />
          Record a payment
        </button>
      </div>

      {/* ── Add / Edit Form ── */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900 text-base">
              {editingExpense ? "Edit expense" : "New expense"}
            </h2>
            <button
              onClick={() => {
                setShowForm(false);
                setEditingExpense(null);
              }}
              className="text-xs text-gray-400 hover:text-gray-600 font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <AddExpenseForm
            initialData={editingExpense}
            onCancelEdit={() => {
              setShowForm(false);
              setEditingExpense(null);
            }}
          />
        </div>
      )}

      {/* ── Recent Transactions ── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-gray-900 text-base">
            Recent transactions
          </h2>
          <button
            onClick={() => navigate("/activity")}
            className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            See all <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {expLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-400">
            Loading…
          </div>
        ) : recentExpenses.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
            <p className="text-sm font-semibold text-gray-500">
              No expenses yet
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Tap "Add expense" to get started.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
            {recentExpenses.map((e) => {
              const cat = categories.find((c) => c.id === e.category_id);
              const splits = safeSplits.filter((s) => s.expense_id === e.id);
              return (
                <div
                  key={e.id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition"
                >
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() =>
                      setDetailExpense({ ...e, splits, Categories: cat })
                    }
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900 text-sm truncate">
                        {e.title}
                      </span>
                      {e.is_split && (
                        <span className="shrink-0 text-[10px] font-bold bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-md">
                          Shared
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(
                        e.expense_date || e.created_at,
                      ).toLocaleDateString()}{" "}
                      · {cat?.name || "Uncategorised"}
                    </p>
                  </div>
                  <span className="font-bold text-gray-900 text-sm shrink-0">
                    {formatCurrency(e.amount)}
                  </span>
                  {e.user_id === user?.id && (
                    <>
                      <button
                        onClick={() => openEdit(e)}
                        className="p-1.5 text-gray-300 hover:text-indigo-600 cursor-pointer transition rounded-lg hover:bg-indigo-50"
                        aria-label={`Edit ${e.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(e.id)}
                        className="p-1.5 text-gray-300 hover:text-red-500 cursor-pointer transition rounded-lg hover:bg-red-50"
                        aria-label={`Delete ${e.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      {detailExpense && (
        <ExpenseDetailsModal
          expense={detailExpense}
          categories={categories}
          currentUserId={user?.id}
          onClose={() => setDetailExpense(null)}
          onEdit={openEdit}
          onDelete={(id) => {
            setDetailExpense(null);
            handleDelete(id);
          }}
        />
      )}
      {showSettleModal && (
        <SettleUpModal
          isOpen
          onClose={() => setShowSettleModal(false)}
          currentUserId={user?.id}
          contacts={contacts}
          groups={groups}
          onSettlementCreated={() => {
            queryClient.invalidateQueries({ queryKey: ["settlements"] });
            queryClient.invalidateQueries({ queryKey: ["expenses"] });
            queryClient.invalidateQueries({ queryKey: ["groupSettlements"] });
            queryClient.invalidateQueries({ queryKey: ["groupExpenses"] });
          }}
        />
      )}
    </div>
  );
}
