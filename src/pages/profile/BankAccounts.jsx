import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { Landmark, Pencil, Trash2 } from "lucide-react";
import { deleteApiWithToken, getApiWithToken, postApiWithToken } from "../../api/api";
import { fetchInvestorData } from "../../redux/investorDataSlice";
import { toastError, toastSuccess } from "../../utils/notifyCustom";

// QA I15 — bank add, modify, delete and set primary. The primary bank is the one new orders
// and auto-debit mandates use (the server lists it first, as bank_accounts[0]).
const url = (path = "") => `${import.meta.env.VITE_URL}/kyc${path}`;
const BLANK = { id: null, bank_name: "", account_holder_name: "", account_number: "", ifsc_code: "" };
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const field =
  "mt-1 w-full rounded-lg border border-gray-300 dark:border-[var(--border-color)] bg-white dark:bg-[var(--white-5)] px-3 py-2 text-sm text-gray-900 dark:text-[var(--text-primary)]";
const mask = (n) => `•••• ${String(n || "").slice(-4)}`;

export default function BankAccounts() {
  const dispatch = useDispatch();
  const [banks, setBanks] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await getApiWithToken(url("/banks"));
    setBanks(res?.data?.data || []);
  };
  useEffect(() => {
    load();
  }, []);

  // Every change also refreshes investor data, which the KYC step and order pages read.
  const after = async (message) => {
    toastSuccess(message);
    await load();
    dispatch(fetchInvestorData());
  };

  const save = async (e) => {
    e.preventDefault();
    const ifsc = form.ifsc_code.trim().toUpperCase();
    if (!IFSC.test(ifsc)) return toastError("Enter a valid IFSC, e.g. HDFC0001234.");
    if (!/^\d{6,18}$/.test(form.account_number.trim())) return toastError("The account number is 6 to 18 digits.");
    const payload = { ...form, ifsc_code: ifsc, account_number: form.account_number.trim(), ...(form.id ? {} : { add: banks.length > 0 }) };
    if (!form.id) delete payload.id;
    setBusy(true);
    const res = await postApiWithToken(url("/bank"), payload);
    setBusy(false);
    if (res?.status) {
      setForm(null);
      after(form.id ? "Bank account updated" : "Bank account added");
    }
  };

  const makePrimary = async (b) => {
    const res = await postApiWithToken(url(`/bank/${b.id}/primary`), {});
    if (res?.status) after(`${b.bank_name} is now your primary bank`);
  };

  const remove = async (b) => {
    if (!window.confirm(`Remove ${b.bank_name} ${mask(b.account_number)}?`)) return;
    const res = await deleteApiWithToken(url(`/bank/${b.id}`));
    if (res) after("Bank account removed");
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="p-4 md:p-6 max-w-3xl">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">Bank accounts</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            The primary bank is used for new orders and auto-debit mandates. Up to 5 accounts.
          </p>
        </div>
        {!form && banks.length < 5 && (
          <button type="button" onClick={() => setForm(BLANK)} className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
            Add bank
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-3 rounded-xl border border-[var(--border-color)] p-4 mb-4">
          <label className="text-sm text-[var(--text-secondary)]">
            Bank name
            <input required value={form.bank_name} onChange={set("bank_name")} maxLength={100} className={field} />
          </label>
          <label className="text-sm text-[var(--text-secondary)]">
            Account holder
            <input required value={form.account_holder_name} onChange={set("account_holder_name")} maxLength={100} className={field} />
          </label>
          <label className="text-sm text-[var(--text-secondary)]">
            Account number
            <input required inputMode="numeric" value={form.account_number} onChange={set("account_number")} maxLength={18} className={field} />
          </label>
          <label className="text-sm text-[var(--text-secondary)]">
            IFSC
            <input required value={form.ifsc_code} onChange={set("ifsc_code")} maxLength={11} className={`${field} uppercase`} />
          </label>
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" disabled={busy} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg">
              {busy ? "Saving…" : form.id ? "Update" : "Save"}
            </button>
            <button type="button" onClick={() => setForm(null)} className="text-sm px-4 py-2 rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]">
              Cancel
            </button>
          </div>
        </form>
      )}

      {banks.length === 0 && !form ? (
        <p className="text-sm text-[var(--text-secondary)]">No bank account yet. Add one, or finish the bank step in <Link to="/kyc?step=bank" className="text-blue-600">KYC</Link>.</p>
      ) : (
        <ul className="space-y-3">
          {banks.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <Landmark size={20} className="text-[var(--text-secondary)] shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-[var(--text-primary)] truncate">
                    {b.bank_name} {mask(b.account_number)}
                    {b.is_primary && <span className="ml-2 text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Primary</span>}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {b.ifsc_code} · {Number(b.is_verified) ? "Verified" : "Not verified yet"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!b.is_primary && (
                  <button type="button" onClick={() => makePrimary(b)} className="text-xs font-medium px-3 py-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]">
                    Make primary
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Edit ${b.bank_name}`}
                  onClick={() => setForm({ id: b.id, bank_name: b.bank_name || "", account_holder_name: b.account_holder_name || "", account_number: String(b.account_number || ""), ifsc_code: b.ifsc_code || "" })}
                  className="p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]"
                >
                  <Pencil size={14} />
                </button>
                {/* The exchange needs a bank on file: the last one stays (edit it instead). */}
                {banks.length > 1 && (
                  <button type="button" aria-label={`Remove ${b.bank_name}`} onClick={() => remove(b)} className="p-2 rounded-lg border border-[var(--border-color)] text-red-600">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-[var(--text-secondary)]">
        A change of primary bank applies to new orders and mandates here. The bank on your exchange account (UCC) is
        updated by our team — raise a <Link to="/support" className="text-blue-600">Bank or nominee update</Link> request if you also want redemptions paid there.
      </p>
    </div>
  );
}
