import React, { useState, useEffect, useRef, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Plus,
  Split,
  CheckCircle,
  Image as ImageIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "./supabaseClient";
import { fetchContacts } from "./services/contactService";
import { fetchUserGroups } from "./services/groupService";
import {
  createExpense,
  updateExpense,
  fetchExpenseDetails,
} from "./services/expenseService";
import {
  PAYMENT_METHODS,
  SPLIT_METHODS,
  calculateEqualSplit,
  calculateExactSplit,
  calculatePercentageSplit,
  calculateShareSplit,
  formatCurrency,
} from "./services/calculationEngine";
import SplitSelector from "./components/splits/SplitSelector";
import QuickAddContactModal from "./components/contacts/QuickAddContactModal";

async function fetchCategories() {
  const { data, error } = await supabase.from("Categories").select("*");
  if (error) throw error;
  return data || [];
}

async function uploadExpenseImage(file) {
  if (!file) return null;
  const ext = file.name.split(".").pop();
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const filePath = `receipts/${fileName}`;
  const { error } = await supabase.storage
    .from("expense-images")
    .upload(filePath, file, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
  if (error) throw error;
  return filePath;
}

export default function AddExpenseForm({ initialData, onCancelEdit }) {
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split("T")[0];
  const fileRef = useRef(null);

  // ── Basic fields ──
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [expenseDate, setExpenseDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [customPaymentMethod, setCustomPaymentMethod] = useState("");
  const [expenseImage, setExpenseImage] = useState(null);
  const [existingImage, setExistingImage] = useState(null);

  // ── Shared expense fields ──
  const [isSplit, setIsSplit] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [splitMethod, setSplitMethod] = useState(SPLIT_METHODS.EQUAL);
  // selectedParticipantIds always includes "user_current" (You) automatically
  const [selectedParticipantIds, setSelectedParticipantIds] = useState(
    new Set(),
  );
  const [exactAmounts, setExactAmounts] = useState({});
  const [percentages, setPercentages] = useState({});
  const [shares, setShares] = useState({});
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);

  // ── Auth user ──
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

  // ── Reset / populate on edit ──
  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || "");
      setAmount(initialData.amount ? String(initialData.amount) : "");
      setCategoryId(initialData.category_id || "");
      setExpenseDate(
        initialData.expense_date ||
          initialData.created_at?.split("T")[0] ||
          today,
      );
      const savedPaymentMethod = initialData.payment_method || "Cash";
      if (PAYMENT_METHODS.includes(savedPaymentMethod)) {
        setPaymentMethod(savedPaymentMethod);
        setCustomPaymentMethod("");
      } else {
        setPaymentMethod("Other");
        setCustomPaymentMethod(savedPaymentMethod);
      }
      setExistingImage(initialData.expense_images || null);
      setIsSplit(Boolean(initialData.is_split));
      setGroupId(initialData.group_id || "");
      setSplitMethod(initialData.split_method || SPLIT_METHODS.EQUAL);

      if (initialData.is_split && initialData.id) {
        fetchExpenseDetails(initialData.id).then((details) => {
          if (details?.splits?.length > 0) {
            const pIds = new Set();
            const exactMap = {};
            const pctMap = {};
            const shareMap = {};
            details.splits.forEach((s) => {
              // Skip the current user's own row — "You" is always auto-included
              if (s.user_id === user?.id) return;
              let pKey;
              if (s.user_id) pKey = `user_${s.user_id}`;
              else if (s.contact_id) pKey = `contact_${s.contact_id}`;
              else pKey = `name_${s.participant_name}`;
              pIds.add(pKey);
              if (s.share_amount) exactMap[pKey] = s.share_amount;
              if (s.share_percentage) pctMap[pKey] = s.share_percentage;
              if (s.share_count) shareMap[pKey] = s.share_count;
            });
            setSelectedParticipantIds(pIds);
            setExactAmounts(exactMap);
            setPercentages(pctMap);
            setShares(shareMap);
          }
        });
      }
    } else {
      setTitle("");
      setAmount("");
      setCategoryId("");
      setExpenseDate(today);
      setPaymentMethod("Cash");
      setExpenseImage(null);
      setExistingImage(null);
      setIsSplit(false);
      setGroupId("");
      setSplitMethod(SPLIT_METHODS.EQUAL);
      setSelectedParticipantIds(new Set());
      setExactAmounts({});
      setPercentages({});
      setShares({});
      setCustomPaymentMethod("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }, [initialData, user?.id, today]);

  // ── "You" participant — always first, never from contacts ──
  const youParticipant = useMemo(
    () => ({
      id: "user_current",
      key: "user_current",
      name: "You",
      isCurrentUser: true,
      user_id: user?.id || null,
      contact_id: null,
    }),
    [user?.id],
  );

  // ── Other participants (contacts or group members), excluding current user ──
  const otherParticipants = useMemo(() => {
    const seen = new Set(); // deduplicate by user_id or contact_id

    if (groupId) {
      const grp = groups.find((g) => g.id === groupId);
      return (grp?.group_members || [])
        .filter((m) => m.registered_user_id !== user?.id)
        .map((m) => {
          const id = m.registered_user_id
            ? `user_${m.registered_user_id}`
            : m.contact_id
              ? `contact_${m.contact_id}`
              : `member_${m.id}`;
          const uid = m.registered_user_id || null;
          const cid = m.contact_id || null;
          const dedupeKey = uid ? `u:${uid}` : cid ? `c:${cid}` : id;
          if (seen.has(dedupeKey)) return null;
          seen.add(dedupeKey);
          return {
            id,
            key: id,
            name: m.name,
            isCurrentUser: false,
            user_id: uid,
            contact_id: cid,
          };
        })
        .filter(Boolean);
    }

    return contacts
      .filter((c) => {
        // Drop contact that IS the logged-in user (same user_id)
        if (c.user_id && c.user_id === user?.id) return false;
        const dedupeKey = c.user_id ? `u:${c.user_id}` : `c:${c.id}`;
        if (seen.has(dedupeKey)) return false;
        seen.add(dedupeKey);
        return true;
      })
      .map((c) => ({
        id: `contact_${c.id}`,
        key: `contact_${c.id}`,
        name: c.name,
        isCurrentUser: false,
        user_id: c.user_id || null,
        contact_id: c.id,
        // keep phone/email only for disambiguation — shown only if two contacts share a name
        _phone: c.phone,
        _email: c.email,
      }));
  }, [user?.id, contacts, groups, groupId]);

  // ── All participants for split calculation: You first, then selected others ──
  const selectedOthers = useMemo(
    () => otherParticipants.filter((p) => selectedParticipantIds.has(p.id)),
    [otherParticipants, selectedParticipantIds],
  );

  // The full list used for calculation always includes You
  const allSplitParticipants = useMemo(
    () => (isSplit ? [youParticipant, ...selectedOthers] : [youParticipant]),
    [isSplit, youParticipant, selectedOthers],
  );

  // ── Duplicate-name detection (to show helper text) ──
  const nameCounts = useMemo(() => {
    const c = {};
    otherParticipants.forEach((p) => {
      c[p.name] = (c[p.name] || 0) + 1;
    });
    return c;
  }, [otherParticipants]);

  // ── Split calculation ──
  const splitCalculation = useMemo(() => {
    const n = Number(amount) || 0;
    if (n <= 0 || allSplitParticipants.length === 0) {
      return {
        splits: [],
        shares: [],
        isValid: false,
        totalAssigned: 0,
        remaining: n,
        error: null,
      };
    }
    switch (splitMethod) {
      case SPLIT_METHODS.EQUAL:
        return calculateEqualSplit(n, allSplitParticipants);
      case SPLIT_METHODS.EXACT:
        return calculateExactSplit(n, allSplitParticipants, exactAmounts);
      case SPLIT_METHODS.PERCENTAGE:
        return calculatePercentageSplit(n, allSplitParticipants, percentages);
      case SPLIT_METHODS.SHARES:
        return calculateShareSplit(n, allSplitParticipants, shares);
      default:
        return calculateEqualSplit(n, allSplitParticipants);
    }
  }, [
    amount,
    splitMethod,
    allSplitParticipants,
    exactAmounts,
    percentages,
    shares,
  ]);

  // ── Toggle other participant ──
  function handleToggleOther(id) {
    setSelectedParticipantIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleSelectAll() {
    setSelectedParticipantIds(new Set(otherParticipants.map((p) => p.id)));
  }

  function handleClearAll() {
    setSelectedParticipantIds(new Set());
  }

  function handleInlineContactCreated(newContact) {
    queryClient.invalidateQueries({ queryKey: ["contacts"] });
    setSelectedParticipantIds(
      (prev) => new Set([...prev, `contact_${newContact.id}`]),
    );
  }

  // ── Submit ──
  const mutation = useMutation({
    mutationFn: async () => {
      let imagePath = existingImage;
      if (expenseImage) imagePath = await uploadExpenseImage(expenseImage);

      const payerName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Expense creator";

      const expenseData = {
        title: title.trim(),
        amount: Number(amount),
        category_id: categoryId,
        expense_date: expenseDate,
        payment_method:
          paymentMethod === "Other"
            ? customPaymentMethod.trim()
            : paymentMethod,
        expense_images: imagePath,
        user_id: user.id, // creator = logged-in user
        is_split: isSplit,
        group_id: isSplit && groupId ? groupId : null,
        split_method: isSplit ? splitMethod : null,
        paid_by_user_id: user.id, // always You paid
        paid_by_contact_id: null,
        // Persist a real name, never the viewer-relative label "You".
        // Other participants need to see who actually covered the expense.
        paid_by_name: payerName,
      };

      let splitsData = [];
      if (isSplit && splitCalculation?.isValid) {
        const list = splitCalculation?.splits || splitCalculation?.shares || [];
        splitsData = list.map((s) => {
          const isYou = s.id === "user_current" || s.key === "user_current";
          return {
            user_id: isYou ? user.id : s.user_id || null,
            contact_id: isYou ? null : s.contact_id || null,
            participant_name: isYou ? payerName : s.name || "Participant",
            share_amount: Number(s.share_amount ?? s.amount ?? 0),
            share_percentage:
              s.share_percentage != null ? Number(s.share_percentage) : null,
            share_count: s.share_count != null ? Number(s.share_count) : null,
          };
        });
      }

      if (initialData?.id)
        return await updateExpense(initialData.id, expenseData, splitsData);
      return await createExpense(expenseData, splitsData);
    },
    onSuccess: () => {
      toast.success(initialData ? "Expense updated!" : "Expense saved!");
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["settlements"] });
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      if (onCancelEdit) {
        onCancelEdit();
      } else {
        setTitle("");
        setAmount("");
        setCategoryId("");
        setExpenseDate(today);
        setPaymentMethod("Cash");
        setExpenseImage(null);
        setExistingImage(null);
        setIsSplit(false);
        setGroupId("");
        setSplitMethod(SPLIT_METHODS.EQUAL);
        setSelectedParticipantIds(new Set());
        setExactAmounts({});
        setPercentages({});
        setShares({});
        setCustomPaymentMethod("");
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    onError: (err) => toast.error("Could not save expense: " + err.message),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim())
      return toast.error("Please enter a name for this expense.");
    if (Number(amount) <= 0)
      return toast.error("Amount must be greater than ₹0.");
    if (!categoryId) return toast.error("Please choose a category.");
    if (paymentMethod === "Other" && !customPaymentMethod.trim())
      return toast.error("Please enter the payment method.");
    if (isSplit) {
      if (selectedOthers.length === 0)
        return toast.error(
          "Choose at least one person to share this expense with.",
        );
      if (!splitCalculation.isValid)
        return toast.error(
          splitCalculation.error ||
            "Amounts don't add up to the total. Please adjust.",
        );
    }
    mutation.mutate();
  }

  // ── Render ──
  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Expense name */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">
            Expense name
          </label>
          <input
            type="text"
            placeholder="e.g. Dinner, Groceries, Petrol…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-gray-900 font-medium placeholder-gray-400 focus:ring-2 focus:ring-indigo-400 focus:outline-none bg-white text-sm"
            required
          />
        </div>

        {/* 2 & 3. Amount + Date */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Total amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-gray-900 font-bold placeholder-gray-400 focus:ring-2 focus:ring-indigo-400 focus:outline-none bg-white text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Date
            </label>
            <input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-gray-900 font-medium focus:ring-2 focus:ring-indigo-400 focus:outline-none bg-white text-sm"
              required
            />
          </div>
        </div>

        {/* 4. Category + Payment method */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 bg-white text-gray-800 font-medium focus:ring-2 focus:ring-indigo-400 focus:outline-none text-sm"
              required
            >
              <option value="">Choose…</option>
              {catLoading ? (
                <option>Loading…</option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Payment method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                if (e.target.value !== "Other") setCustomPaymentMethod("");
              }}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 bg-white text-gray-800 font-medium focus:ring-2 focus:ring-indigo-400 focus:outline-none text-sm"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
            {paymentMethod === "Other" && (
              <input
                type="text"
                value={customPaymentMethod}
                onChange={(e) => setCustomPaymentMethod(e.target.value)}
                placeholder="Enter payment method"
                aria-label="Custom payment method"
                className="w-full mt-2 rounded-xl border border-gray-300 px-3.5 py-2.5 text-gray-900 font-medium placeholder-gray-400 focus:ring-2 focus:ring-indigo-400 focus:outline-none bg-white text-sm"
                required
              />
            )}
          </div>
        </div>

        {/* Receipt image */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">
            Receipt image (optional)
          </label>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => setExpenseImage(e.target.files[0])}
            className="w-full file:border file:rounded-lg file:px-3 file:py-1 file:border-gray-300 file:bg-gray-50 file:text-gray-700 file:font-semibold text-xs text-gray-500 border border-gray-300 rounded-xl p-2 bg-white focus:ring-2 focus:ring-indigo-400 focus:outline-none"
          />
        </div>

        {/* ── Shared expense toggle ── */}
        <div className="border-t border-gray-100 pt-4">
          <label
            className={`w-full flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition select-none ${
              isSplit
                ? "bg-indigo-50 border-indigo-200"
                : "bg-gray-50 border-gray-200 hover:border-indigo-200"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-xl transition ${isSplit ? "bg-indigo-600 text-white" : "bg-gray-200 text-gray-500"}`}
              >
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p
                  className={`text-sm font-bold ${isSplit ? "text-indigo-800" : "text-gray-700"}`}
                >
                  Shared expense
                </p>
                <p className="text-xs text-gray-500">
                  Split this cost with other people
                </p>
              </div>
            </div>
            {/* Native checkbox hidden, visual toggle shown */}
            <input
              type="checkbox"
              checked={isSplit}
              onChange={(e) => setIsSplit(e.target.checked)}
              className="sr-only"
            />
            <div
              className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${isSplit ? "bg-indigo-600" : "bg-gray-300"}`}
            >
              <span
                className={`absolute top-[2px] left-[2px] h-5 w-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${isSplit ? "translate-x-5" : "translate-x-0"}`}
              />
            </div>
          </label>
        </div>

        {/* ── Shared expense details ── */}
        {isSplit && (
          <div className="space-y-5 bg-gray-50 border border-gray-200 rounded-2xl p-4">
            {/* Optional: group selector */}
            {groups.length > 0 && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Group (optional)
                </label>
                <select
                  value={groupId}
                  onChange={(e) => {
                    setGroupId(e.target.value);
                    setSelectedParticipantIds(new Set());
                  }}
                  className="w-full rounded-xl border border-gray-300 p-2.5 bg-white text-gray-900 font-medium text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                >
                  <option value="">No group — direct split</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* 5. Who paid? — always You */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                Who paid?
              </label>
              <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3">
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm">
                  Y
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">You</p>
                  {amount && Number(amount) > 0 && (
                    <p className="text-xs text-gray-500">
                      You paid {formatCurrency(Number(amount))}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 6. Shared with */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Shared with ({selectedOthers.length} selected)
                </label>
                <div className="flex gap-2 text-xs font-semibold text-indigo-600">
                  {otherParticipants.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="hover:underline cursor-pointer"
                      >
                        All
                      </button>
                      <span className="text-gray-300">·</span>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="hover:underline cursor-pointer"
                      >
                        None
                      </button>
                      <span className="text-gray-300">·</span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsAddContactModalOpen(true)}
                    className="hover:underline cursor-pointer text-indigo-600"
                  >
                    + Add person
                  </button>
                </div>
              </div>

              {otherParticipants.length === 0 ? (
                <div className="bg-white border border-dashed border-gray-300 rounded-xl p-4 text-center">
                  <p className="text-sm text-gray-500">No contacts yet.</p>
                  <button
                    type="button"
                    onClick={() => setIsAddContactModalOpen(true)}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add a person
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {otherParticipants.map((p) => {
                    const isSelected = selectedParticipantIds.has(p.id);
                    const isDuplicate = nameCounts[p.name] > 1;
                    const hint = isDuplicate
                      ? p._phone || p._email || null
                      : null;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleToggleOther(p.id)}
                        className={`inline-flex flex-col items-start px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                          isSelected
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-gray-700 border-gray-200 hover:border-indigo-300"
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          {p.name}
                          {isSelected && <CheckCircle className="w-3 h-3" />}
                        </span>
                        {hint && (
                          <span
                            className={`text-[10px] mt-0.5 ${isSelected ? "text-indigo-200" : "text-gray-400"}`}
                          >
                            {hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 7. Divide amount — only shown when at least one other person is selected */}
            {selectedOthers.length > 0 && (
              <SplitSelector
                splitMethod={splitMethod}
                onSplitMethodChange={setSplitMethod}
                totalAmount={Number(amount) || 0}
                participants={allSplitParticipants}
                exactAmounts={exactAmounts}
                onExactAmountsChange={setExactAmounts}
                percentages={percentages}
                onPercentagesChange={setPercentages}
                shares={shares}
                onSharesChange={setShares}
                splitCalculation={splitCalculation}
                currentUserId={user?.id}
              />
            )}
          </div>
        )}

        {/* 9. Save */}
        <div className="pt-1">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition disabled:opacity-50 shadow-sm cursor-pointer text-sm"
          >
            {mutation.isPending
              ? "Saving…"
              : initialData
                ? "Save changes"
                : isSplit
                  ? "Save shared expense"
                  : "Save expense"}
          </button>
          {initialData && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="w-full mt-2 py-2.5 border border-gray-300 rounded-xl text-gray-600 font-semibold hover:bg-gray-50 transition cursor-pointer text-xs"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <QuickAddContactModal
        isOpen={isAddContactModalOpen}
        onClose={() => setIsAddContactModalOpen(false)}
        userId={user?.id}
        onContactCreated={handleInlineContactCreated}
      />
    </>
  );
}
