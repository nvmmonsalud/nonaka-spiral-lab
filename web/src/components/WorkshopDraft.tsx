"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import { createDraft, NormalizedDraftTooLargeError, parseDraft, serializeDraft, type WorkshopDraft as Draft } from "@/lib/workshop/draft";
import { useWorkshopSession, type DraftSession } from "./WorkshopSession";

const storageKey = "knowledge-spiral-workshop-draft-v2";
const legacyKeys = ["knowledge-spiral-workshop-draft-v1", "knowledge-spiral-workshop-v1"] as const;
const fields = [
  ["task", "Task / 作業"], ["conditions", "Conditions / 条件"],
  ["observations", "Observations / 観察"], ["cues", "Cues / 判断の手がかり"],
  ["alternatives", "Alternatives / 代替案"], ["actions", "Actions / 行動"],
  ["rationale", "Rationale / 理由"], ["exceptions", "Exceptions / 例外"],
  ["escalation", "Escalation / 相談先"], ["sources", "Sources / 出典"],
  ["reviewer", "Reviewer / レビュー担当者"], ["reviewDate", "Review date / 確認日"],
  ["prediction", "Prediction / 予測"], ["observation", "Practice observation / 練習の観察"],
  ["reflection", "Reflection / 振り返り"], ["followUpDate", "Follow-up date / フォローアップ日"],
  ["followUpNotes", "Follow-up notes / フォローアップのメモ"],
] as const;
const caseFields = new Set(["task", "conditions", "observations", "cues", "alternatives", "actions", "rationale", "exceptions", "escalation", "sources", "reviewer", "reviewDate"]);

function loadErrorMessage(cause: unknown, fallback: string) {
  return cause instanceof NormalizedDraftTooLargeError
    ? "This draft would exceed 100,000 characters in version 2. Nothing was changed. Keep the original, shorten a duplicate, and try again. / バージョン2の形式では下書きが10万文字を超えます。データは変更していません。元のデータはそのまま残し、コピーの文章を短くしてから、もう一度お試しください。"
    : fallback;
}

export default function WorkshopDraft() {
  const session = useWorkshopSession();
  const [draft, setDraft] = useState<Draft>(createDraft);
  const [ready, setReady] = useState(false);
  const [legacyAvailable, setLegacyAvailable] = useState<string[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [message, setMessage] = useState("Loading local draft / 保存済み下書きを確認中");
  const [error, setError] = useState("");
  // A slow file read must never replace a newer edit, import or clear action.
  const revision = useRef(0);

  useLayoutEffect(() => {
    const leaveQuestion = "Leave this page? Changes that are not saved or exported will be lost. / このページを離れますか？保存または書き出していない変更は失われます。";
    // Links inside the site change page without unloading, so the browser never asks.
    // Capture phase, so this runs before the router handles the click.
    const linkClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (session.read()?.atRisk) {
        const before = revision.current;
        if (!window.confirm(leaveQuestion) || before !== revision.current) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        session.forget();
      }
      revision.current += 1;
    };
    document.addEventListener("click", linkClick, true);
    return () => {
      // Invalidate reads synchronously on unmount, but keep the draft for history.
      revision.current += 1;
      document.removeEventListener("click", linkClick, true);
    };
  }, [session]);

  useEffect(() => {
    let active = true;
    // Defer browser-only initialization until after the server/client first render.
    void Promise.resolve().then(() => {
      if (!active) return;
      const remembered = session.read();
      if (remembered) {
        setDraft(remembered.draft);
        setMessage("Restored this tab's draft. Changes are not saved automatically. / このタブの下書きを復元しました。変更は自動保存されません。");
      }
      try {
        const available = legacyKeys.filter((key) => localStorage.getItem(key) !== null);
        setLegacyAvailable(available);
        if (remembered) return;
        const saved = localStorage.getItem(storageKey) ?? (available.length === 1 ? localStorage.getItem(available[0]) : null);
        if (saved !== null) {
          setDraft(parseDraft(saved));
          setMessage("Loaded saved copy. New edits are not saved automatically. / 保存済みデータを復元しました。変更は自動保存されません。");
        } else {
          setMessage("Not saved. Edits stay in this tab until reload. / 未保存。再読み込みすると変更は失われます。");
        }
      } catch (cause) {
        if (remembered) {
          setError("Could not check earlier saved copies. This tab's draft is intact. / 以前の保存データを確認できませんでした。このタブの下書きは保持されています。");
        } else {
          setError(loadErrorMessage(cause, "Saved draft could not be loaded. Stored data was not changed. / 保存済み下書きを読み込めませんでした。保存データは変更していません。"));
          setMessage("Current form is empty / 現在のフォームは空です");
        }
      } finally {
        setReady(true);
      }
    });
    return () => { active = false; };
  }, [session]);

  function apply(next: DraftSession, notice: string) {
    revision.current += 1;
    session.remember(next);
    setDraft(next.draft);
    setError("");
    setMessage(notice);
  }

  function edit(next: Draft, notice: string) {
    apply({ draft: next, unsaved: true, atRisk: true }, notice);
  }

  function editField(field: (typeof fields)[number][0], value: string) {
    edit({ ...draft, [field]: value, status: caseFields.has(field) ? "draft" : draft.status },
      "Unsaved changes. Editing a case or review field requires a new review. / 未保存の変更があります。ケースまたはレビューの項目を編集した場合は再レビューが必要です。");
  }

  function changeStatus(status: Draft["status"]) {
    try {
      const validated = parseDraft(JSON.stringify({ ...draft, status }));
      edit(validated, "Review status changed in this tab; save explicitly to keep it. / このタブのレビュー状態を変更しました。保持するには明示的に保存してください。");
    } catch {
      setError("Review requires a task, actions, rationale, escalation, sources, reviewer and valid review date (maximum 100,000 JSON characters). / レビュー済みにするには、作業名、行動、理由、相談先、出典、レビュー担当者、正しい確認日が必要です（JSON全体で10万文字以内）。");
    }
  }

  function tooLongMessage() {
    const excess = JSON.stringify(draft).length - 100_000;
    return excess > 0 ? `This draft is ${excess} characters over the 100,000-character limit. Shorten some text and try again. / 下書きが10万文字の上限を${excess}文字超えています。文章を短くしてから、もう一度お試しください。` : null;
  }

  function save() {
    if (!acknowledged) return;
    try {
      const json = serializeDraft(draft);
      localStorage.setItem(storageKey, json);
      revision.current += 1;
      session.forget();
      setError("");
      setMessage("Saved locally. Later changes require another save. / このブラウザーに保存しました。以後の変更には再度保存が必要です。");
    } catch {
      setError(tooLongMessage() ?? "Save failed. Check browser storage availability. / 保存に失敗しました。ブラウザーの保存設定を確認してください。");
    }
  }

  function clear() {
    const before = revision.current;
    const question = "Clear the visible draft and all workshop copies in this browser (current and earlier versions)? Downloaded files and other open tabs will remain. / 表示中の下書きと、このブラウザーに保存した現在および以前のワークショップデータをすべて消去しますか？ダウンロード済みファイルや他のタブは残ります。";
    if (!window.confirm(question) || before !== revision.current) return;
    revision.current += 1;
    session.forget();
    setDraft(createDraft());
    setAcknowledged(false);
    const failed: { key: string; en: string; ja: string }[] = [];
    for (const copy of [
      { key: storageKey, en: "current copy", ja: "現在のデータ" },
      { key: legacyKeys[0], en: "earlier main copy", ja: "以前のメインデータ" },
      { key: legacyKeys[1], en: "earlier workshop copy", ja: "以前のワークショップデータ" },
    ]) {
      try { localStorage.removeItem(copy.key); }
      catch { failed.push(copy); }
    }
    setLegacyAvailable(legacyAvailable.filter((key) => failed.some((copy) => copy.key === key)));
    if (failed.length) {
      setError(`Some saved copies may remain: ${failed.map((copy) => copy.en).join(", ")}. Remove this site's data in browser settings. / 保存済みデータの一部が残っている可能性があります（${failed.map((copy) => copy.ja).join("、")}）。ブラウザー設定でこのサイトのデータを削除してください。`);
      setMessage("Current form cleared. Downloaded files remain on your device. / 現在のフォームを消去しました。ダウンロード済みファイルは端末に残ります。");
    } else {
      setError("");
      setMessage("Cleared current draft and saved workshop copies. Downloaded files remain on your device. / 下書きと保存済みワークショップデータを消去しました。ダウンロード済みファイルは端末に残ります。");
    }
  }

  function replace(next: Draft, source: "file" | "earlier", requestRevision: number) {
    if (requestRevision !== revision.current) return;
    const fromFile = source === "file";
    const question = fromFile
      ? "Replace your unsaved changes with the imported file? / 未保存の変更を読み込んだファイルで置き換えますか？"
      : "Replace your unsaved changes with the earlier copy? / 未保存の変更を以前のデータで置き換えますか？";
    if (session.read()?.unsaved && !window.confirm(question)) return;
    if (requestRevision !== revision.current) return;
    // Both sources still exist, but only an earlier browser copy is already saved.
    apply({ draft: next, unsaved: fromFile, atRisk: false }, fromFile
      ? "Imported into this tab only. Save explicitly to keep it. / このタブにのみ読み込みました。保持するには明示的に保存してください。"
      : "Earlier copy loaded into this tab; save explicitly to keep changes. / 以前のデータをこのタブに読み込みました。変更を保持するには明示的に保存してください。");
  }

  function loadEarlier(key: string) {
    // Not a new revision: a copy that fails to load, or is declined, must not cancel a file
    // import that is still being read. A copy that does load supersedes it in apply().
    const requestRevision = revision.current;
    try {
      const value = localStorage.getItem(key);
      if (value === null) throw new Error("Missing copy");
      replace(parseDraft(value), "earlier", requestRevision);
    } catch (cause) {
      if (requestRevision !== revision.current) return;
      setError(loadErrorMessage(cause, "Could not load earlier copy; current draft is unchanged. / 以前のデータを読み込めませんでした。現在の下書きは変更していません。"));
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const requestRevision = ++revision.current;
    try {
      // Reject very large files before reading; UTF-8 needs at most four bytes per character.
      if (file.size > 400_000) throw new Error("File too large");
      replace(parseDraft(await file.text()), "file", requestRevision);
    } catch (cause) {
      if (requestRevision !== revision.current) return;
      setError(loadErrorMessage(cause, "Import failed. Current draft and saved copy are unchanged. Use valid version-1 or version-2 JSON up to 100,000 characters. / 読み込みに失敗しました。現在の下書きと保存済みデータは変更していません。有効なバージョン1または2のJSONを10万文字以内で指定してください。"));
    }
  }

  function exportFile() {
    let url: string | undefined;
    try {
      const json = serializeDraft(draft);
      url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "synthetic-workshop-draft.json";
      anchor.click();
      const createdUrl = url;
      setTimeout(() => URL.revokeObjectURL(createdUrl), 0);
      // Requesting a download ends the leave warning but doesn't update browser storage.
      const current = session.read();
      if (current?.draft === draft) session.remember({ ...current, atRisk: false });
      setError("");
      setMessage("Export requested. Check that the unencrypted file downloaded. Browser storage was not changed. / 書き出しをリクエストしました。暗号化されていないファイルがダウンロードされたか確認してください。ブラウザーの保存データは変更していません。");
    } catch {
      if (url) URL.revokeObjectURL(url);
      setError(tooLongMessage() ?? "Export failed. Check draft validity and the 100,000-character JSON limit. / 書き出しに失敗しました。下書きの内容とJSON全体の10万文字制限を確認してください。");
    }
  }

  return (
    <div className="workshop">
      <aside className="callout rust" aria-label="Privacy / プライバシー">
        <p><strong>Synthetic or sanitized examples only</strong></p>
        <p lang="ja"><strong>架空または機密情報を除去した例のみ使用してください</strong></p>
        <p>No customer documents, personal data or secrets. No account, AI service or network upload. / 顧客文書・個人情報・秘密情報を入力しないでください。アカウント、AIサービス、ネットワークへのアップロードはありません。</p>
      </aside>
      <p role="status" aria-live="polite">{message}</p>
      {error && <p role="alert" className="callout rust">{error}</p>}
      {legacyAvailable.length > 0 && <div className="callout">
        <p>Earlier saved copies are preserved. Loading one replaces the visible draft; main v1 reviews require a new review. / 以前の保存データは保持されています。読み込むと表示中の下書きが置き換わります。以前のmainのバージョン1データは再レビューが必要です。</p>
        {legacyAvailable.map((key) => <button type="button" className="btn ghost" key={key} onClick={() => loadEarlier(key)}>
          {key === legacyKeys[0] ? "Load earlier main copy / 以前の保存データ" : "Load earlier workshop copy / ワークショップの保存データ"}
        </button>)}
      </div>}
      <fieldset disabled={!ready}>
        <legend>Capture and review / 記録とレビュー</legend>
        <p>Describe a non-safety-critical practice task, context, observations and source references. / 安全に関わらない練習作業、条件、観察、出典を記録してください。</p>
        {fields.map(([field, label]) => (
          <div className="field" key={field}>
            <label htmlFor={`workshop-${field}`}>{label}</label>
            {field === "reviewDate" || field === "followUpDate"
              ? <input type="date" max="9999-12-31" id={`workshop-${field}`} value={draft[field]} onChange={(event) => editField(field, event.target.value)} />
              : <textarea id={`workshop-${field}`} rows={field === "reviewer" ? 1 : 3} maxLength={100_000} value={draft[field]} onChange={(event) => editField(field, event.target.value)} />}
          </div>
        ))}
        <div className="field">
          <label htmlFor="workshop-practice">Practice result / 練習結果</label>
          <select id="workshop-practice" value={draft.practiceResult} onChange={(event) =>
            edit({ ...draft, practiceResult: event.target.value as Draft["practiceResult"] }, "Unsaved changes / 未保存の変更")}>
            <option value="not-recorded">Not recorded / 未記録</option><option value="needs-practice">Needs practice / 練習が必要</option><option value="completed">Completed / 完了</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="workshop-review-status">Review status / レビュー状態</label>
          <select id="workshop-review-status" value={draft.status} onChange={(event) => changeStatus(event.target.value as Draft["status"])}>
            <option value="draft">Draft / 下書き</option>
            <option value="reviewed">Reviewed / レビュー済み</option>
          </select>
        </div>
        <p>Reviewer sign-off is a manual declaration, not operational approval or verified identity. Editing a case or review field returns the record to draft. / レビュー済みは手動の申告であり、業務の実施承認や本人確認ではありません。ケースまたはレビューの項目を編集すると下書きに戻ります。</p>
        <div className="callout" id="storage-warning">
          <p>Local browser data is unencrypted and available to other users of this browser. It stays until cleared or removed by browser settings. Exported JSON files are also unencrypted. / 保存データは暗号化されず、このブラウザーの他の利用者もアクセスできます。消去またはブラウザー設定で削除するまで残ります。書き出したJSONファイルも暗号化されません。</p>
          <label className="acknowledgement">
            <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} aria-describedby="storage-warning" />
            <span>I understand the local storage privacy warning / ブラウザー保存の注意事項を理解しました</span>
          </label>
        </div>
        <div className="actions">
          <button type="button" className="btn" disabled={!acknowledged} onClick={save}>Save locally / このブラウザーに保存</button>
          <button type="button" className="btn ghost" onClick={exportFile}>Export JSON / JSONを書き出す</button>
          <button type="button" className="btn ghost" onClick={clear}>Clear draft and saved copy / 下書きと保存済みデータを消去</button>
        </div>
        <label className="field">
          <span>Import JSON / JSONを読み込む</span>
          <input type="file" accept=".json,application/json" onChange={importFile} aria-describedby="import-help" />
        </label>
        <p id="import-help">Reads one local file in your browser; nothing is uploaded. Valid import replaces the current form only. Maximum 100,000 JSON characters. / ローカルファイル1件をブラウザー内で読み込みます。アップロードはしません。有効なファイルは現在のフォームのみを置き換えます。JSON全体で10万文字以内。</p>
        <p>Clear removes this draft and all saved workshop copies, including earlier versions. Other open tabs remain. On shared devices, delete downloaded files separately. / 消去はこの下書きと以前のバージョンを含むすべての保存済みワークショップデータが対象です。他のタブは残ります。共有端末ではダウンロード済みファイルを別途削除してください。</p>
      </fieldset>
      <style jsx>{`
        .workshop { overflow-wrap: anywhere; }
        fieldset { border: var(--border); border-radius: var(--radius-panel); padding: 20px; min-width: 0; margin-top: 20px; }
        legend { padding: 0 8px; font-weight: 600; }
        .field { display: flex; flex-direction: column; gap: 6px; margin: 18px 0; }
        .field span, .field > label { font-weight: 600; }
        textarea, select, input[type="date"], input[type="file"] { width: 100%; min-width: 0; max-width: 100%; font: inherit; color: var(--slate); }
        textarea, select, input[type="date"] { padding: 10px; border: var(--border); border-radius: var(--radius-row); background: var(--white); }
        textarea { resize: vertical; }
        .acknowledgement { display: flex; align-items: flex-start; gap: 10px; margin-top: 14px; }
        input[type="checkbox"] { margin-top: 6px; flex-shrink: 0; }
        .actions { display: flex; gap: 12px; flex-wrap: wrap; }
        .btn { white-space: normal; }
        button:disabled { opacity: .5; cursor: not-allowed; }
        textarea:focus-visible, select:focus-visible, input:focus-visible, button:focus-visible { outline: 3px solid var(--clay); outline-offset: 3px; }
        @media (max-width: 480px) { fieldset { padding: 12px; } .actions .btn { width: 100%; } }
      `}</style>
    </div>
  );
}
