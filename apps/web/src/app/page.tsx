"use client";

import { useEffect, useState } from "react";

const API = "http://localhost:4000/api/v1";

type Item = Record<string, any>;

export default function Home() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("demo2.customer@fincore.test");
  const [password, setPassword] = useState("");
  const [wallets, setWallets] = useState<Item[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Item[]>([]);
  const [transfers, setTransfers] = useState<Item[]>([]);
  const [ledger, setLedger] = useState<Item[]>([]);
  const [receiverWalletId, setReceiverWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("Wallet transfer");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function request(path: string, method = "GET", body?: Item, key?: string) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (token) headers.Authorization = `Bearer ${token}`;
    if (key) headers["Idempotency-Key"] = key;

    const response = await fetch(`${API}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || data.error || `Request failed: ${response.status}`);
    }

    return data;
  }

  function extract(data: any, key: string): Item[] {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[key])) return data[key];
    return [];
  }

  async function loadDashboard(authToken?: string) {
    setLoading(true);
    setMessage("");

    try {
      const headers = { Authorization: `Bearer ${authToken || token}` };

      async function get(path: string) {
        const response = await fetch(`${API}${path}`, { headers });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load data");
        return data;
      }

      const [w, b, t, l] = await Promise.all([
        get("/wallets"),
        get("/beneficiaries"),
        get("/transfers"),
        get("/ledger/entries"),
      ]);

      setWallets(extract(w, "wallets"));
      setBeneficiaries(extract(b, "beneficiaries"));
      setTransfers(extract(t, "transfers"));
      setLedger(extract(l, "entries"));
      setMessage("Dashboard updated successfully.");
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Login failed");

      const accessToken = data.accessToken || data.token;
      if (!accessToken) throw new Error("Login response did not contain an access token.");

      localStorage.setItem("fincore_token", accessToken);
      setToken(accessToken);
      await loadDashboard(accessToken);
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function transfer(event: React.FormEvent) {
    event.preventDefault();

    if (!receiverWalletId.trim() || !amount || Number(amount) <= 0) {
      setMessage("Enter a valid receiver wallet ID and amount.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      await request(
        "/transfers",
        "POST",
        {
          receiverWalletId: receiverWalletId.trim(),
          amount: String(amount),
          description,
        },
        crypto.randomUUID()
      );

      setAmount("");
      setReceiverWalletId("");
      setMessage("Transfer completed successfully.");
      await loadDashboard();
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("fincore_token");
    setToken("");
    setWallets([]);
    setTransfers([]);
    setBeneficiaries([]);
    setLedger([]);
    setMessage("Logged out successfully.");
  }

  useEffect(() => {
    const saved = localStorage.getItem("fincore_token");
    if (saved) {
      setToken(saved);
      loadDashboard(saved);
    }
  }, []);

  const money = (value: any) =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
        <form onSubmit={login} className="w-full max-w-md space-y-5 rounded-2xl border border-slate-700 bg-slate-900 p-8 shadow-2xl">
          <div>
            <h1 className="text-3xl font-bold">FinCore</h1>
            <p className="mt-2 text-slate-400">Secure digital wallet platform</p>
          </div>
          <label className="block text-sm text-slate-300">Email</label>
          <input className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label className="block text-sm text-slate-300">Password</label>
          <input className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          <button disabled={loading} className="w-full rounded-lg bg-blue-600 p-3 font-semibold hover:bg-blue-500 disabled:opacity-50">
            {loading ? "Signing in..." : "Sign in"}
          </button>
          {message && <p className="text-sm text-amber-400">{message}</p>}
          <p className="text-xs text-slate-500">Synthetic assessment environment. No real funds.</p>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 p-4 text-white md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">FinCore</h1>
            <p className="text-slate-400">Financial operations dashboard</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => loadDashboard()} className="rounded-lg border border-slate-700 px-4 py-2 hover:bg-slate-800">Refresh</button>
            <button onClick={logout} className="rounded-lg bg-red-600 px-4 py-2 hover:bg-red-500">Logout</button>
          </div>
        </header>

        {message && (
          <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-blue-300">
            {message}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Wallets", wallets.length],
            ["Beneficiaries", beneficiaries.length],
            ["Transfers", transfers.length],
            ["Ledger entries", ledger.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-800 bg-slate-900 p-6">
              <p className="text-sm text-slate-400">{label}</p>
              <p className="mt-3 text-3xl font-bold">{value}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="mb-5 text-xl font-semibold">My Wallets</h2>
            {wallets.length === 0 && <p className="text-slate-400">No wallets found.</p>}
            {wallets.map((wallet, index) => (
              <div key={wallet.id || index} className="mb-3 rounded-lg bg-slate-800 p-4">
                <p className="text-sm text-slate-400">{wallet.currency || "INR"} Wallet</p>
                <p className="mt-1 text-2xl font-bold">{money(wallet.balance)}</p>
                <p className="mt-2 break-all text-xs text-slate-500">Wallet ID: {wallet.id}</p>
                <p className="text-xs text-slate-500">Status: {wallet.status || "ACTIVE"}</p>
              </div>
            ))}
          </div>

          <form onSubmit={transfer} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">Send Money</h2>
            <label className="block text-sm text-slate-400">Receiver Wallet ID</label>
            <input value={receiverWalletId} onChange={e => setReceiverWalletId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3" placeholder="Enter receiver wallet ID" required />
            <label className="block text-sm text-slate-400">Amount (INR)</label>
            <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3" placeholder="100.00" required />
            <label className="block text-sm text-slate-400">Description</label>
            <input value={description} onChange={e => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3" />
            <button disabled={loading} className="w-full rounded-lg bg-blue-600 p-3 font-semibold hover:bg-blue-500 disabled:opacity-50">
              {loading ? "Processing..." : "Submit Transfer"}
            </button>
          </form>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="mb-4 text-xl font-semibold">Recent Transfers</h2>
            {transfers.length === 0 && <p className="text-slate-400">No transfers found.</p>}
            <div className="space-y-3">
              {transfers.map((item, index) => (
                <div key={item.id || index} className="rounded-lg bg-slate-800 p-4">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{money(item.amount)}</span>
                    <span className="text-sm text-blue-300">{item.status || "COMPLETED"}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{item.description || "Wallet transfer"}</p>
                  <p className="mt-1 break-all text-xs text-slate-500">{item.id}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="mb-4 text-xl font-semibold">Beneficiaries</h2>
            {beneficiaries.length === 0 && <p className="text-slate-400">No beneficiaries found.</p>}
            <div className="space-y-3">
              {beneficiaries.map((item, index) => (
                <div key={item.id || index} className="rounded-lg bg-slate-800 p-4">
                  <p className="font-medium">{item.name || item.accountHolderName || "Beneficiary"}</p>
                  <p className="mt-1 text-xs text-slate-400">{item.bankName || item.bank || ""}</p>
                  <p className="break-all text-xs text-slate-500">{item.accountReference || item.id}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="mb-4 text-xl font-semibold">Ledger Entries</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-400">
                <tr><th className="p-3">Entry</th><th className="p-3">Direction</th><th className="p-3">Amount</th><th className="p-3">Date</th></tr>
              </thead>
              <tbody>
                {ledger.map((item, index) => (
                  <tr key={item.id || index} className="border-t border-slate-800">
                    <td className="break-all p-3">{item.id || "-"}</td>
                    <td className="p-3">{item.direction || item.type || "-"}</td>
                    <td className="p-3">{money(item.amount)}</td>
                    <td className="p-3">{item.createdAt ? new Date(item.createdAt).toLocaleString() : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ledger.length === 0 && <p className="p-3 text-slate-400">No ledger entries found.</p>}
          </div>
        </section>

        <footer className="border-t border-slate-800 pt-5 text-center text-xs text-slate-500">
          FinCore | Synthetic financial platform | Assessment environment only
        </footer>
      </div>
    </main>
  );
}
