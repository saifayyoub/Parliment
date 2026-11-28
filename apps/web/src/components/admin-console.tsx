"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  fieldsForEntity,
  OVERRIDABLE_FIELDS,
  type OverrideEntity,
  type OverrideValue,
} from "@/data/override-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardText, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";

type RecordHit = {
  id: string;
  label: string;
  officialNumber: number | null;
  sourceUrl: string;
};

type OverrideItem = {
  id: string;
  entityTable: string;
  entityId: string;
  field: string;
  value: OverrideValue;
  reason: string;
  author: string;
  createdAt: string;
  approvedAt: string | null;
};

const ENTITIES: OverrideEntity[] = ["sittings", "questions", "gazette_issues"];
const DEFAULT_FIELD: Record<OverrideEntity, string> = {
  sittings: "titleAr",
  questions: "subjectAr",
  gazette_issues: "indexTextAr",
};

export function AdminConsole({ authed, enabled }: { authed: boolean; enabled: boolean }) {
  const t = useTranslations("admin");
  const tf = useTranslations("admin.fields");
  const te = useTranslations("admin.entities");
  const router = useRouter();

  const [isAuthed, setIsAuthed] = useState(authed);
  const [password, setPassword] = useState("");
  const [entity, setEntity] = useState<OverrideEntity>("sittings");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<RecordHit[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [field, setField] = useState(DEFAULT_FIELD.sittings);
  const [rawValue, setRawValue] = useState("");
  const [asNull, setAsNull] = useState(false);
  const [reason, setReason] = useState("");
  const [overrides, setOverrides] = useState<OverrideItem[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAuthed) return;
    let cancelled = false;
    const params = new URLSearchParams({ entity });
    if (selectedId) params.set("entityId", selectedId);
    fetch(`/api/admin/overrides?${params.toString()}`, { credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { items?: OverrideItem[] }) => {
        if (!cancelled) setOverrides(data.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setOverrides([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthed, entity, selectedId]);

  async function callApi<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) throw new Error(data.error ?? t("requestFailed"));
    return data;
  }

  async function onSubmitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await callApi("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setIsAuthed(true);
      setPassword("");
      setMessage(t("loggedIn"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("requestFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    setBusy(true);
    try {
      await callApi("/api/admin/logout", { method: "POST" });
      setIsAuthed(false);
      setHits([]);
      setOverrides([]);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("requestFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function onFind(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const params = new URLSearchParams({ entity, q: query });
      const data = await callApi<{ items: RecordHit[] }>(`/api/admin/records?${params.toString()}`);
      setHits(data.items);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("requestFailed"));
    } finally {
      setBusy(false);
    }
  }

  function selectRecord(hit: RecordHit) {
    setSelectedId(hit.id);
    setField(DEFAULT_FIELD[entity]);
    setRawValue("");
    setAsNull(false);
    setReason("");
    setMessage("");
  }

  function changeEntity(next: OverrideEntity) {
    setEntity(next);
    setField(DEFAULT_FIELD[next]);
    setSelectedId("");
    setHits([]);
    setRawValue("");
    setAsNull(false);
  }

  async function onSubmitOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) {
      setMessage(t("selectFirst"));
      return;
    }
    const rule = fieldsForEntity(entity)[field];
    let value: OverrideValue = null;
    if (!asNull) {
      if (rule?.kind === "number") {
        if (!/^\d+$/.test(rawValue.trim())) {
          setMessage(t("invalidNumber"));
          return;
        }
        value = Number(rawValue.trim());
      } else {
        value = rawValue;
      }
    }
    setBusy(true);
    setMessage("");
    try {
      await callApi("/api/admin/overrides", {
        method: "POST",
        body: JSON.stringify({
          entityTable: entity,
          entityId: selectedId,
          field,
          value,
          reason,
        }),
      });
      setRawValue("");
      setAsNull(false);
      setReason("");
      setMessage(t("submitted"));
      const params = new URLSearchParams({ entity, entityId: selectedId });
      const data = await callApi<{ items: OverrideItem[] }>(
        `/api/admin/overrides?${params.toString()}`,
      );
      setOverrides(data.items);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("requestFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function onApprove(id: string) {
    setBusy(true);
    setMessage("");
    try {
      await callApi(`/api/admin/overrides/${id}/approve`, { method: "POST" });
      setMessage(t("approvedMessage"));
      const params = new URLSearchParams({ entity });
      if (selectedId) params.set("entityId", selectedId);
      const data = await callApi<{ items: OverrideItem[] }>(
        `/api/admin/overrides?${params.toString()}`,
      );
      setOverrides(data.items);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("requestFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) {
    return (
      <Card>
        <CardTitle>{t("title")}</CardTitle>
        <CardText className="mt-2">{t("disabled")}</CardText>
      </Card>
    );
  }

  if (!isAuthed) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-3xl font-black">{t("loginTitle")}</h1>
        <Card>
          <form onSubmit={onSubmitLogin} className="space-y-4">
            <label className="block text-sm font-semibold" htmlFor="admin-password">
              {t("password")}
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line px-3 py-2 font-normal"
              />
            </label>
            <Button type="submit" disabled={busy}>
              {t("signIn")}
            </Button>
          </form>
        </Card>
        {message && <p className="text-sm font-semibold text-mint">{message}</p>}
      </div>
    );
  }

  const fields = Object.keys(OVERRIDABLE_FIELDS[entity]);
  const selected = hits.find((hit) => hit.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">{t("title")}</h1>
          <p className="mt-2 text-muted">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm font-semibold text-mint hover:underline">
            {t("backToSite")}
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={onLogout} disabled={busy}>
            {t("logout")}
          </Button>
        </div>
      </div>

      {message && <p className="rounded-lg bg-mint-soft p-3 text-sm font-semibold">{message}</p>}

      <Card>
        <CardTitle>{t("lookupTitle")}</CardTitle>
        <form onSubmit={onFind} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold" htmlFor="admin-entity">
            {t("entity")}
            <select
              id="admin-entity"
              value={entity}
              onChange={(event) => changeEntity(event.target.value as OverrideEntity)}
              className="mt-2 block rounded-lg border border-line px-3 py-2 font-normal"
            >
              {ENTITIES.map((item) => (
                <option key={item} value={item}>
                  {te(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex-1 text-sm font-semibold" htmlFor="admin-query">
            {t("query")}
            <input
              id="admin-query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("queryPlaceholder")}
              className="mt-2 w-full rounded-lg border border-line px-3 py-2 font-normal"
            />
          </label>
          <Button type="submit" disabled={busy}>
            {t("find")}
          </Button>
        </form>

        {hits.length > 0 && (
          <ul className="mt-4 space-y-2">
            {hits.map((hit) => (
              <li key={hit.id}>
                <button
                  type="button"
                  onClick={() => selectRecord(hit)}
                  className={`w-full rounded-lg border p-3 text-start text-sm hover:border-mint ${
                    selectedId === hit.id ? "border-mint bg-mint-soft" : "border-line bg-white"
                  }`}
                >
                  <span className="font-bold">{hit.label}</span>
                  <span className="block text-xs text-muted" dir="ltr">
                    {hit.id}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {hits.length === 0 && query && <CardText className="mt-4">{t("noResults")}</CardText>}
      </Card>

      <Card>
        <CardTitle>{t("correctionTitle")}</CardTitle>
        {selected ? (
          <p className="mt-2 break-all text-xs text-muted" dir="ltr">
            {selected.id} — {selected.sourceUrl}
          </p>
        ) : (
          <CardText className="mt-2">{t("selectFirst")}</CardText>
        )}
        <form onSubmit={onSubmitOverride} className="mt-4 space-y-4">
          <label className="block text-sm font-semibold" htmlFor="admin-field">
            {t("field")}
            <select
              id="admin-field"
              value={field}
              onChange={(event) => setField(event.target.value)}
              className="mt-2 block w-full rounded-lg border border-line px-3 py-2 font-normal"
            >
              {fields.map((item) => (
                <option key={item} value={item}>
                  {tf(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            <span>{t("value")}</span>
            <textarea
              value={rawValue}
              disabled={asNull}
              onChange={(event) => setRawValue(event.target.value)}
              rows={4}
              className="mt-2 w-full rounded-lg border border-line px-3 py-2 font-normal disabled:opacity-50"
            />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={asNull}
              onChange={(event) => setAsNull(event.target.checked)}
            />
            {t("nullValue")}
          </label>
          <label className="block text-sm font-semibold" htmlFor="admin-reason">
            {t("reason")}
            <input
              id="admin-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              className="mt-2 w-full rounded-lg border border-line px-3 py-2 font-normal"
            />
          </label>
          <Button type="submit" disabled={busy || !selectedId}>
            {t("submit")}
          </Button>
          <CardText>{t("sourceNotice")}</CardText>
        </form>
      </Card>

      <Card>
        <CardTitle>{t("history")}</CardTitle>
        {overrides.length === 0 ? (
          <CardText className="mt-2">{t("noOverrides")}</CardText>
        ) : (
          <ul className="mt-4 space-y-3">
            {overrides.map((item) => (
              <li key={item.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge>{tf(item.field)}</Badge>
                  <Badge>{item.approvedAt ? t("approved") : t("pending")}</Badge>
                  <span className="text-xs text-muted" dir="ltr">
                    {item.entityTable}/{item.entityId}
                  </span>
                </div>
                <p className="mt-2 break-words text-sm font-semibold" dir="auto">
                  {JSON.stringify(item.value)}
                </p>
                <p className="mt-1 text-sm text-muted">{item.reason}</p>
                <p className="mt-1 text-xs text-muted">
                  {t("by")} {item.author} — {new Date(item.createdAt).toLocaleString()}
                </p>
                {!item.approvedAt && (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3"
                    onClick={() => onApprove(item.id)}
                    disabled={busy}
                  >
                    {t("approve")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
