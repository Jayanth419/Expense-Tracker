import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Activity, Scale, BarChart2, Users, LogOut } from "lucide-react";

const NAV_ITEMS = [
  { path: "/home", label: "Home", icon: Home },
  { path: "/activity", label: "Activity", icon: Activity },
  { path: "/balances", label: "Balances", icon: Scale },
  { path: "/insights", label: "Insights", icon: BarChart2 },
  { path: "/people", label: "People & Groups", icon: Users },
];

export default function Nav({ user, handleLogout }) {
  const location = useLocation();
  const navigate = useNavigate();

  const userName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "User";
  // Show only first name on desktop to keep nav clean
  const displayName = userName.split(" ")[0] || "You";
  const userAvatar =
    user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <>
      {/* ── Desktop / tablet top bar ── */}
      <header className="hidden md:block bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-6">
          {/* Brand */}
          <span
            onClick={() => navigate("/home")}
            className="text-lg font-black text-indigo-600 tracking-tight cursor-pointer select-none"
          >
            Expense Tracker
          </span>

          {/* Nav links */}
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
                  isActive(path)
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </nav>

          {/* User + logout */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={displayName}
                  className="w-7 h-7 rounded-full object-cover border border-gray-200"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="max-w-[100px] truncate hidden lg:block">
                {displayName}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-lg transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile top bar ── */}
      <header className="md:hidden bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="px-4 h-12 flex items-center justify-between">
          <span
            onClick={() => navigate("/home")}
            className="text-base font-black text-indigo-600 cursor-pointer select-none"
          >
            Expense Tracker
          </span>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
              {userName.charAt(0).toUpperCase()}
            </div>
            <button
              onClick={handleLogout}
              className="text-xs font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile bottom tab bar ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 flex justify-around items-stretch h-16 safe-area-pb">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
          const active = isActive(path);
          return (
            <Link
              key={path}
              to={path}
              className={`flex flex-col items-center justify-center gap-0.5 flex-1 mx-1 my-1 rounded-xl text-[10px] font-semibold transition ${
                active
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-gray-400 hover:bg-gray-50 hover:text-gray-700"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "stroke-[2.5]" : ""}`} />
              <span className="leading-tight truncate">
                {label === "People & Groups" ? "People" : label}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
