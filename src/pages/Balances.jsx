import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  TrendingUp,
  TrendingDown,
  Scale,
  Handshake,
  Plus,
  CheckCircle2,
  ArrowRight,
  Trash2,
  Calendar,
  CreditCard,
} from "lucide-react";
import toast from "react-hot-toast";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "../supabaseClient";
import { fetchAllExpensesAndSplits } from "../services/expenseService";
import {
  fetchSettlements,
  deleteSettlement,
} from "../services/settlementService";
import { fetchContacts } from "../services/contactService";
import { fetchUserGroups } from "../services/groupService";
import {
  calculateBalances,
  formatCurrency,
} from "../services/calculationEngine";
import SettleUpModal from "../components/settlements/SettleUpModal";

export default function Balances() {
  const queryClient = useQueryClient();
  const [settleConfig, setSettleConfig] = useState(null);
  const [tab, setTab] = useState("balances"); // "balances" | "history"

  const { data: user } = useQuery({
    queryKey: ["userSession"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data?.user || null;
    },
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", user?.id],
    queryFn: () => fetchContacts(user.id),
    enabled: !!user?.id,
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["groups", user?.id],
    queryFn: () => fetchUserGroups(user.id),
    enabled: !!user?.id,
  });

  const {
    data: expensesData = { expenses: [], splits: [] },
    isLoading: expLoading,
  } = useQuery({
    queryKey: ["expenses", user?.id],
    queryFn: () => fetchAllExpensesAndSplits(user.id),
    enabled: !!user?.id,
  });

  const { data: settlements = [], isLoading: setLoading } = useQuery({
    queryKey: ["settlements", user?.id],
    queryFn: () => fetchSettlements(user.id),
    enabled: !!user?.id,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSettlement,
    onSuccess: () => {
      toast.success("Settlement deleted");
      queryClient.invalidateQueries({ queryKey: ["settlements"] });
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (!user) return null;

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

  const isLoading = expLoading || setLoading;

  // ── Net summary ──
  const net = balances.netBalance;
  const netPositive = net > 0.009;
  const netNegative = net < -0.009;

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-24 md:pb-10">
      {/* ── Header ── */}
      <div className="pt-1 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-gray-900">Balances</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            What you "To pay" and what you "to receive".
          </p>
        </div>
        <button
          onClick={() => setSettleConfig({})}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-bold transition shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Record a payment</span>
          <span className="sm:hidden">Settle</span>
        </button>
      </div>

      {/* ── Net balance banner ── */}
      {!isLoading && (
        <div
          className={`rounded-2xl p-4 border ${
            netPositive
              ? "bg-green-50 border-green-200"
              : netNegative
                ? "bg-orange-50 border-orange-200"
                : "bg-gray-50 border-gray-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <Scale
              className={`w-5 h-5 ${netPositive ? "text-green-600" : netNegative ? "text-orange-500" : "text-gray-400"}`}
            />
            <div>
              <p
                className={`text-lg font-black ${netPositive ? "text-green-700" : netNegative ? "text-orange-700" : "text-gray-600"}`}
              >
                {netPositive
                  ? `+${formatCurrency(net)}`
                  : netNegative
                    ? `-${formatCurrency(Math.abs(net))}`
                    : "All settled up"}
              </p>
              <p className="text-xs text-gray-500">
                {netPositive
                  ? "Overall, more people owe you than you owe."
                  : netNegative
                    ? "Overall, you need to pay more than you'll receive."
                    : "You have no pending amounts."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Tabs ── */}
      <div className="flex bg-gray-100 p-1 rounded-xl w-fit gap-1">
        {[
          { key: "balances", label: "Balances" },
          { key: "history", label: "Payment history" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === key
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── BALANCES TAB ── */}
      {tab === "balances" &&
        (isLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-400">
            Calculating…
          </div>
        ) : (
          <div className="space-y-4">
            {/* You are owed */}
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-green-500" />
                They need to pay you ({balances.youAreOwedList.length})
              </h2>
              {balances.youAreOwedList.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center">
                  <CheckCircle2 className="w-7 h-7 text-gray-300 mx-auto mb-1" />
                  <p className="text-sm text-gray-500">
                    Nobody has a pending amount to pay you.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
                  {balances.youAreOwedList.map(({ participant, amount }) => (
                    <div
                      key={participant.key}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="w-9 h-9 rounded-full bg-green-100 text-green-700 font-bold flex items-center justify-center text-sm shrink-0">
                        {participant.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900 text-sm">
                          {participant.name}
                        </p>
                        <p className="text-xs text-green-600 font-medium">
                          to pay you {formatCurrency(amount)}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setSettleConfig({
                            payer: participant,
                            payee: { isCurrentUser: true },
                            amount,
                          })
                        }
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-green-600 hover:bg-green-700 rounded-lg transition cursor-pointer"
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        Mark as paid
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* You owe */}
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5 text-orange-500" />
                You need to pay ({balances.youOweList.length})
              </h2>
              {balances.youOweList.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center">
                  <CheckCircle2 className="w-7 h-7 text-gray-300 mx-auto mb-1" />
                  <p className="text-sm text-gray-500">
                    You have no pending payments right now.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
                  {balances.youOweList.map(({ participant, amount }) => (
                    <div
                      key={participant.key}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center text-sm shrink-0">
                        {participant.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900 text-sm">
                          {participant.name}
                        </p>
                        <p className="text-xs text-orange-600 font-medium">
                          pay {formatCurrency(amount)} to them
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setSettleConfig({
                            payer: { isCurrentUser: true },
                            payee: participant,
                            amount,
                          })
                        }
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 rounded-lg transition cursor-pointer"
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        Mark as paid
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ))}

      {/* ── HISTORY TAB ── */}
      {tab === "history" &&
        (settlements.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-1">
            <Handshake className="w-9 h-9 text-gray-300 mx-auto" />
            <p className="font-semibold text-gray-600 text-sm">
              No payments recorded yet
            </p>
            <p className="text-xs text-gray-400">
              Record a payment when someone pays you back or you pay them.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
            {settlements.map((s) => (
              <div
                key={s.id}
                className="px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition"
              >
                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-gray-900 text-sm">
                      {s.payer_name}
                    </span>
                    <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                    <span className="font-semibold text-gray-900 text-sm">
                      {s.payee_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(
                        s.settled_at || s.created_at,
                      ).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <CreditCard className="w-3 h-3" />
                      {s.payment_method}
                    </span>
                    {s.groups?.name && (
                      <span className="text-indigo-500">· {s.groups.name}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="font-bold text-green-600 text-sm">
                    {formatCurrency(s.amount)}
                  </span>
                  <button
                    onClick={() => {
                      if (window.confirm("Delete this settlement?"))
                        deleteMutation.mutate(s.id);
                    }}
                    className="text-gray-300 hover:text-red-500 cursor-pointer transition p-1 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* ── Modal ── */}
      {settleConfig !== null && (
        <SettleUpModal
          isOpen
          onClose={() => setSettleConfig(null)}
          currentUserId={user?.id}
          contacts={contacts}
          groups={groups}
          initialPayer={settleConfig.payer}
          initialPayee={settleConfig.payee}
          initialAmount={settleConfig.amount}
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
