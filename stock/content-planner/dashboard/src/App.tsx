import { useCallback, useEffect, useState } from "react";
import { api, type StateData } from "./lib/api";
import { CalendarView } from "./components/CalendarView";
import { DraftGenerator } from "./components/DraftGenerator";
import { DraftList } from "./components/DraftList";
import { GapPanel } from "./components/GapPanel";
import { NotesManager } from "./components/NotesManager";
import { ProfileForm } from "./components/ProfileForm";

export function App() {
  const [state, setState] = useState<StateData | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    api
      .getState()
      .then((s) => {
        setState(s);
        setReloadKey((k) => k + 1);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "読み込めませんでした"));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  if (error) return <p className="p-6 text-red-700">{error}</p>;
  if (!state) return <p className="p-6">読み込み中…</p>;

  const usedCount = state.drafts.filter((d) => d.status === "used").length;

  return (
    <main className="mx-auto max-w-6xl space-y-6 bg-gray-50 p-6">
      <header>
        <h1 className="text-2xl font-bold">発信の下書き準備</h1>
        <p className="text-sm text-gray-600">
          登録した材料と型を組み立てて、SNSやブログの下書きを作ります。投稿はしません。下書きは{" "}
          {state.drafts.length} 件（使用済み {usedCount} 件）です。
        </p>
      </header>
      <GapPanel gaps={state.gaps} />
      <ProfileForm profile={state.profile} onSaved={reload} />
      <NotesManager state={state} reload={reload} />
      <DraftGenerator state={state} reload={reload} />
      <CalendarView state={state} reloadKey={reloadKey} />
      <DraftList drafts={state.drafts} reload={reload} />
    </main>
  );
}
