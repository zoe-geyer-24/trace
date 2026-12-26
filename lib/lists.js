"use client";
import { getSession } from "./db";

async function call(body) {
  const session = await getSession();
  const res = await fetch("/api/lists", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(session ? { Authorization: "Bearer " + session.access_token } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data.lists;
}
export const getCustomLists = () => call({ action: "mine" });
export const createList = (name, restaurantId) => call({ action: "create", name, restaurantId });
export const setInList = (listId, restaurantId, on) => call({ action: on ? "add" : "remove", listId, restaurantId });
export const deleteList = listId => call({ action: "delete", listId });
export const listPath = (owner, id) => `/list/${owner}/${id}`;

export async function shareLink(title, path) {
  const url = window.location.origin + path;
  if (navigator.share) {
    try { await navigator.share({ title, url }); return ""; } catch (e) { if (e.name === "AbortError") return ""; }
  }
  try { await navigator.clipboard.writeText(url); return "Link copied"; }
  catch { window.prompt("Copy this link:", url); return ""; }
}
