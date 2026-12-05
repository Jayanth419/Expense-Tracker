import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  Plus,
  Search,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  ChevronRight,
  Handshake,
  Phone,
  Mail,
  Home as HomeIcon,
  Briefcase,
  Utensils,
  Calendar,
  Layers,
  Compass,
  Smartphone,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../supabaseClient";
import { fetchContacts, deleteContact } from "../services/contactService";
import { fetchUserGroups } from "../services/groupService";
import {
  fetchAllExpensesAndSplits,
  deleteExpense,
} from "../services/expenseService";
import { fetchSettlements } from "../services/settlementService";
import {
  calculateBalances,
  formatCurrency,
} from "../services/calculationEngine";
import ContactModal from "../components/contacts/ContactModal";
import ContactDetailsModal from "../components/contacts/ContactDetailsModal";
import ImportContactsModal from "../components/contacts/ImportContactsModal";
import GroupModal from "../components/groups/GroupModal";
import SettleUpModal from "../components/settlements/SettleUpModal";
import ExpenseDetailsModal from "../components/expenses/ExpenseDetailsModal";
import {
  isContactPickerSupported,
  pickMobileContacts,
} from "../services/mobileContactService";

const GROUP_ICONS = {
  Trip: Compass,
  Roommates: HomeIcon,
  Office: Briefcase,
  Dining: Utensils,
  Family: Users,
  Event: Calendar,
  Other: Layers,
};

export default function PeopleGroups() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("groups"); // "people" | "groups"
  const [search, setSearch] = useState("");
  const [showAddContact, setShowAddContact] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importPreview, setImportPreview] = useState([]);
  const [editingContact, setEditingContact] = useState(null);
  const [selectedContact, setSelectedContact] = useState(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [settleConfig, setSettleConfig] = useState(null);
  const [viewingExpense, setViewingExpense] = useState(null);

  const { data: user } = useQuery({
    queryKey: ["userSession"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data?.user || null;
    },
  });

  const { data: contacts = [], isLoading: contactsLoading } = useQuery({
    queryKey: ["contacts", user?.id],
    queryFn: () => fetchContacts(user.id),
    enabled: !!user?.id,
  });

  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["groups", user?.id],
    queryFn: () => fetchUserGroups(user.id),
    enabled: !!user?.id,
  });

  const { data: expensesData = { expenses: [], splits: [] } } = useQuery({
    queryKey: ["expenses", user?.id],
    queryFn: () => fetchAllExpensesAndSplits(user.id),
    enabled: !!user?.id,
  });

  const { data: settlements = [] } = useQuery({
    queryKey: ["settlements", user?.id],
    queryFn: () => fetchSettlements(user.id),
    enabled: !!user?.id,
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => {
      toast.success("Expense deleted");
      setViewingExpense(null);
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["groupExpenses"] });
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteContact,
    onSuccess: () => {
      toast.success("Contact removed");
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e) => toast.error(e.message),
  });

  async function handleMobileImport() {
    if (!isContactPickerSupported()) {
      setImportPreview([]);
      setShowImport(true);
      return;
    }

    try {
      const selected = await pickMobileContacts();
      if (!selected.length) return;
      setImportPreview(selected);
      setShowImport(true);
    } catch (error) {
      toast.error(error.message || "Could not open phone contacts");
    }
  }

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

  const q = search.toLowerCase();

  const filteredContacts = contacts.filter(
    (c) =>
      c.name?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q),
  );

  const filteredGroups = groups.filter(
    (g) =>
      g.name?.toLowerCase().includes(q) ||
      g.category?.toLowerCase().includes(q),
  );

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-24 md:pb-10">
      {/* ── Header ── */}
      <div className="pt-1 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900">People & Groups</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Your contacts and shared expense groups.
          </p>
        </div>

        {tab === "people" ? (
          <div className="flex gap-2">
            {/* <button
              onClick={handleMobileImport}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 hover:border-indigo-300 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" /> Import
            </button> */}
            <button
              onClick={() => {
                setEditingContact(null);
                setShowAddContact(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add person</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowCreateGroup(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Group</span>
            <span className="sm:hidden">New</span>
          </button>
        )}
      </div>

      {/* ── Tab switch ── */}
      <div className="flex bg-gray-100 p-1 rounded-xl w-fit gap-1">
        {[
          { key: "people", label: "People" },
          { key: "groups", label: "Groups" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              setSearch("");
            }}
            className={`px-5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === key
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Search ── */}
      <div className="relative">
        <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tab === "people" ? "Search people…" : "Search groups…"}
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
        />
      </div>

      {/* ══ PEOPLE TAB ══ */}
      {tab === "people" &&
        (contactsLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-400">
            Loading…
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-2">
            <Users className="w-9 h-9 text-gray-300 mx-auto" />
            <p className="font-semibold text-gray-600 text-sm">
              {search ? "No matching people" : "No contacts yet"}
            </p>
            <p className="text-xs text-gray-400">
              {search
                ? "Try a different name."
                : "Add people you share expenses with."}
            </p>
            {!search && (
              <button
                onClick={() => setShowAddContact(true)}
                className="inline-flex items-center gap-1.5 mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" /> Add first contact
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
            {filteredContacts.map((c) => {
              const pKey = `contact_${c.id}`;
              const p = balances.participants.find(
                (pp) =>
                  pp.key === pKey ||
                  (c.user_id && pp.key === `user_${c.user_id}`),
              );
              const net = p ? p.netBalance : 0;
              const isOwed = net > 0.009;
              const owes = net < -0.009;

              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedContact(c)}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm shrink-0">
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 text-sm">
                      {c.name}
                    </p>
                    <p className="text-xs text-gray-400">
                      {c.email || c.phone || "No contact info"}
                    </p>
                  </div>
                  {isOwed && (
                    <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-lg">
                      gets back {formatCurrency(net)}
                    </span>
                  )}
                  {owes && (
                    <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-lg">
                      pay {formatCurrency(Math.abs(net))}
                    </span>
                  )}
                  {!isOwed && !owes && (
                    <span className="text-xs text-gray-400 bg-gray-50 px-2 py-0.5 rounded-lg">
                      cleared
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                </div>
              );
            })}
          </div>
        ))}

      {/* ══ GROUPS TAB ══ */}
      {tab === "groups" &&
        (groupsLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-400">
            Loading…
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-2">
            <Users className="w-9 h-9 text-gray-300 mx-auto" />
            <p className="font-semibold text-gray-600 text-sm">
              {search ? "No matching groups" : "No groups yet"}
            </p>
            <p className="text-xs text-gray-400">
              {search
                ? "Try a different name."
                : "Create a group for trips, flatmates, or any shared costs."}
            </p>
            {!search && (
              <button
                onClick={() => setShowCreateGroup(true)}
                className="inline-flex items-center gap-1.5 mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Create first group
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredGroups.map((g) => {
              const Icon = GROUP_ICONS[g.category] || Compass;
              const allExp = safeExpenses.filter((e) => e.group_id === g.id);
              const totalSpend = allExp.reduce(
                (s, e) => s + Number(e.amount || 0),
                0,
              );
              const groupSplits = safeSplits.filter((s) =>
                allExp.some((e) => e.id === s.expense_id),
              );
              const groupSettlements = settlements.filter(
                (s) => s.group_id === g.id,
              );
              const gb = calculateBalances({
                expenses: allExp,
                splits: groupSplits,
                settlements: groupSettlements,
                currentUserId: user?.id,
                members: g.group_members || [],
              });
              const userNet = gb.currentUser?.netBalance || 0;
              const members = g.group_members || [];

              return (
                <div
                  key={g.id}
                  onClick={() => navigate(`/groups/${g.id}`)}
                  className="bg-white border border-gray-200 hover:border-indigo-300 rounded-2xl p-4 cursor-pointer transition group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-50 group-hover:bg-indigo-600 text-indigo-600 group-hover:text-white rounded-xl transition shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-gray-900 text-sm truncate">
                          {g.name}
                        </p>
                        <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        <span className="text-xs text-gray-400">
                          {members.length} members
                        </span>
                        <span className="text-xs text-gray-400">
                          Total: {formatCurrency(totalSpend)}
                        </span>
                        {userNet > 0.009 && (
                          <span className="text-xs font-bold text-green-600">
                            +{formatCurrency(userNet)}
                          </span>
                        )}
                        {userNet < -0.009 && (
                          <span className="text-xs font-bold text-orange-600">
                            -{formatCurrency(Math.abs(userNet))}
                          </span>
                        )}
                        {Math.abs(userNet) <= 0.009 && (
                          <span className="text-xs text-gray-400">
                            all cleared
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* ── Modals ── */}
      <ImportContactsModal
        isOpen={showImport}
        onClose={() => {
          setShowImport(false);
          setImportPreview([]);
        }}
        ownerId={user?.id}
        initialPreview={importPreview}
        onImportComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["contacts"] });
          queryClient.invalidateQueries({ queryKey: ["expenses"] });
        }}
      />

      <ContactModal
        isOpen={showAddContact || !!editingContact}
        onClose={() => {
          setShowAddContact(false);
          setEditingContact(null);
        }}
        initialContact={editingContact}
        ownerId={user?.id}
        onContactSaved={() => {
          queryClient.invalidateQueries({ queryKey: ["contacts"] });
          queryClient.invalidateQueries({ queryKey: ["expenses"] });
        }}
      />

      {selectedContact && (
        <ContactDetailsModal
          isOpen
          onClose={() => setSelectedContact(null)}
          contact={{
            ...selectedContact,
            balance: (() => {
              const pKey = `contact_${selectedContact.id}`;
              const p = balances.participants.find(
                (pp) =>
                  pp.key === pKey ||
                  (selectedContact.user_id &&
                    pp.key === `user_${selectedContact.user_id}`),
              );
              return p ? p.netBalance : 0;
            })(),
          }}
          sharedExpenses={safeExpenses.filter((e) => {
            if (!e.is_split) return false;
            const splits = safeSplits.filter((s) => s.expense_id === e.id);
            return (
              splits.some(
                (s) =>
                  s.contact_id === selectedContact.id ||
                  (selectedContact.user_id &&
                    s.user_id === selectedContact.user_id),
              ) ||
              e.paid_by_contact_id === selectedContact.id ||
              (selectedContact.user_id &&
                e.paid_by_user_id === selectedContact.user_id)
            );
          })}
          sharedSettlements={settlements.filter(
            (s) =>
              s.payer_contact_id === selectedContact.id ||
              s.payee_contact_id === selectedContact.id ||
              (selectedContact.user_id &&
                (s.payer_user_id === selectedContact.user_id ||
                  s.payee_user_id === selectedContact.user_id)),
          )}
          onEditContact={(c) => {
            setSelectedContact(null);
            setEditingContact(c);
            setShowAddContact(true);
          }}
          onDeleteContact={(id) => {
            setSelectedContact(null);
            deleteMutation.mutate(id);
          }}
          onOpenSettleUp={(cfg) => {
            setSelectedContact(null);
            setSettleConfig(cfg);
          }}
          onViewExpense={(exp) => {
            const expSplits = safeSplits.filter((s) => s.expense_id === exp.id);
            setViewingExpense({ ...exp, splits: expSplits });
          }}
        />
      )}

      <GroupModal
        isOpen={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        currentUserId={user?.id}
        currentUserName="You"
        currentUserEmail={user?.email}
        contacts={contacts}
        onGroupSaved={() =>
          queryClient.invalidateQueries({ queryKey: ["groups"] })
        }
      />

      {settleConfig && (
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

      {viewingExpense && (
        <ExpenseDetailsModal
          expense={viewingExpense}
          categories={[]}
          currentUserId={user?.id}
          onClose={() => setViewingExpense(null)}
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
