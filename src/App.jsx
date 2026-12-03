import { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabaseClient";
import Nav from "./Nav";
import Home from "./Home";
import Activity from "./pages/Activity";
import Balances from "./pages/Balances";
import Insights from "./pages/Insights";
import PeopleGroups from "./pages/PeopleGroups";
import GroupDetails from "./pages/GroupDetails";
import LoginForm from "./LoginForm";
import ErrorBoundary from "./components/common/ErrorBoundary";
import toast, { Toaster } from "react-hot-toast";
import backgroundImage from "./assets/backgroung_image.jpg";

function ScrollToTopOnPageChange() {
  const { pathname } = useLocation();

  useEffect(() => {
    // Home deliberately retains its position while editing/returning to the form.
    if (pathname !== "/home") window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  return null;
}

export default function App() {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1. Get initial session from storage
    supabase.auth.getSession().then(({ data: { session: initSession } }) => {
      setSession(initSession);
      setIsLoading(false);
    });

    // 2. Listen for auth changes (login, logout, token refresh, OAuth redirect callback)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession);
      setIsLoading(false);
      queryClient.invalidateQueries({ queryKey: ["userSession"] });
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      queryClient.invalidateQueries({ queryKey: ["settlements"] });
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  const user = session?.user ?? null;

  const mutation = useMutation({
    mutationFn: async () => {
      await supabase.auth.signOut();
    },
    onSuccess: () => {
      setSession(null);
      toast.success("Logged out successfully!");
      queryClient.clear();
    },
    onError: (error) => toast.error("Logout failed: " + error.message),
  });

  function handleLogout() {
    mutation.mutate();
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-slate-50 text-slate-600 font-semibold gap-3">
        <div className="w-10 h-10 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
        <span>Loading Expense Tracker...</span>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen text-gray-900 font-sans"
        style={{
          backgroundImage: `url(${backgroundImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundAttachment: "fixed",
          backgroundRepeat: "no-repeat",
        }}
      >
        <Toaster
          position="top-center"
          reverseOrder={false}
          toastOptions={{
            duration: 3000,
            style: {
              borderRadius: "14px",
              background: "#365B3D",
              color: "#FFFDF9",
              fontSize: "13px",
              fontWeight: "600",
            },
          }}
        />
        <Router>
          <ScrollToTopOnPageChange />
          {user && <Nav user={user} handleLogout={handleLogout} />}

          <main className="max-w-5xl mx-auto px-4 sm:px-6 mt-5">
            <Routes>
              {!user ? (
                <Route path="*" element={<LoginForm />} />
              ) : (
                <>
                  <Route path="/home" element={<Home />} />
                  <Route path="/activity" element={<Activity />} />
                  <Route path="/balances" element={<Balances />} />
                  <Route path="/insights" element={<Insights />} />
                  <Route path="/people" element={<PeopleGroups />} />
                  <Route path="/groups/:id" element={<GroupDetails />} />
                  <Route path="*" element={<Navigate to="/home" replace />} />
                </>
              )}
            </Routes>
          </main>
        </Router>
      </div>
    </ErrorBoundary>
  );
}
