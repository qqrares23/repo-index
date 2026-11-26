import { useState, type FormEvent } from "react";
import { useApiToken } from "../../hooks/useApiToken";

export function ApiTokenForm() {
  const { token, hasToken, setToken } = useApiToken();
  const [draft, setDraft] = useState(token);

  const save = (e: FormEvent) => {
    e.preventDefault();
    setToken(draft.trim());
  };

  return (
    <form onSubmit={save} className="card card-border bg-base-100">
      <div className="card-body">
        <h2 className="card-title">API token</h2>
        <p className="text-base-content/70">
          Needed to add, edit or remove repos from this browser. Use the <code>API_TOKEN</code> value from the server's <code>.env</code>. It is stored only in this browser.
        </p>
        <div className="join w-full">
          <input type="password" className="input join-item w-full" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste your API token" autoComplete="off" />
          <button type="submit" className="btn btn-primary join-item">Save</button>
        </div>
        {hasToken && (
          <div className="flex items-center justify-between">
            <span className="badge badge-success badge-soft">Token saved</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setToken(""); setDraft(""); }}>Forget token</button>
          </div>
        )}
      </div>
    </form>
  );
}
