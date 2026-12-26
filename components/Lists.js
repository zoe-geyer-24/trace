"use client";
import { useEffect, useState } from "react";
import { getCustomLists, createList, setInList } from "../lib/lists";

export function NewList({ onCreate, busy }) {
  const [name, setName] = useState("");
  return (
    <form className="new-list" onSubmit={async e => { e.preventDefault(); if (name.trim() && await onCreate(name)) setName(""); }}>
      <input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="New list, like Safe pizza" aria-label="New list name" />
      <button className="btn btn-sage" disabled={busy || !name.trim()}>Create</button>
    </form>
  );
}

export function AddToListModal({ rest, onClose }) {
  const [lists, setLists] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function run(fn) {
    setBusy(true); setErr("");
    try { setLists(await fn()); return true; } catch (e) { setErr(e.message); return false; } finally { setBusy(false); }
  }
  useEffect(() => { run(getCustomLists); }, []);
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2>Add to a list</h2>
        <div className="hint">Anyone you send a list's link to can see it.</div>
        {lists === null && !err && <div className="list-empty">Loading your lists…</div>}
        <div className="field">
          {(lists || []).map(l => {
            const on = l.places.includes(String(rest.id));
            return <label key={l.id} className="check"><input type="checkbox" checked={on} disabled={busy} onChange={() => run(() => setInList(l.id, String(rest.id), !on))} /> {l.name}</label>;
          })}
        </div>
        {lists && <NewList busy={busy} onCreate={name => run(() => createList(name, String(rest.id)))} />}
        {err && <div className="err">{err}</div>}
        <div className="modal-actions"><button className="btn btn-ghost" onClick={onClose}>Done</button></div>
      </div>
    </div>
  );
}
