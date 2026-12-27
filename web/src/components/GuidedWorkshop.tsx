"use client";

import { useState } from "react";
import { exportGuidedNotes, type GuidedRun } from "../lib/guided-notes";
import { translate, type Locale } from "../lib/simulator-copy";
import styles from "./GuidedWorkshop.module.css";

const stages = [
  { title: "workshopPredictTitle", prompt: "workshopPredictPrompt" },
  { title: "workshopObserveTitle", prompt: "workshopObservePrompt" },
  { title: "workshopCompareTitle", prompt: "workshopComparePrompt" },
];

/** `getRun` reads the run on screen at the moment of the download, not when the notes were typed. */
export default function GuidedWorkshop({ locale, getRun }: { locale: Locale; getRun: () => GuidedRun }) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState(0);
  const [notes, setNotes] = useState(["", "", ""]);
  const t = (key: string) => translate(locale, key);
  const current = stages[stage];
  const [status, setStatus] = useState("");
  const download = () => {
    const run = getRun();
    const url = URL.createObjectURL(new Blob([exportGuidedNotes(notes, run, locale)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = `spiral-lab-notes-seed-${run.seed}.json`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("workshopDownloaded");
  };

  return (
    <aside className={styles.workshop} aria-labelledby="workshop-title">
      <div className={styles.header}>
        <h2 id="workshop-title">{t("workshopTitle")}</h2>
        {!open && <button type="button" className={styles.button} onClick={() => setOpen(true)}>{t("workshopOpen")}</button>}
      </div>
      {open && <div className={styles.body}>
        <h3>{t(current.title)}</h3>
        <p>{t(current.prompt)}</p>
        <label htmlFor="workshop-notes">{t("workshopNotes")}</label>
        <textarea id="workshop-notes" value={notes[stage]} onChange={(event) => { setStatus(""); setNotes((previous) => previous.map((note, i) => i === stage ? event.target.value : note)); }} rows={3} />
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={() => setStage((value) => value - 1)} disabled={stage === 0}>{t("workshopBack")}</button>
          {stage < stages.length - 1 && <button type="button" className={styles.button} onClick={() => setStage((value) => value + 1)}>{t("workshopNext")}</button>}
          <button type="button" className={styles.button} onClick={() => setOpen(false)}>{t("workshopExit")}</button>
          <button type="button" className={styles.button} onClick={download} aria-describedby="workshop-download-help">{t("workshopDownload")}</button>
        </div>
        <p id="workshop-download-help" className={styles.help}>{t("workshopDownloadHelp")}</p>
        <p role="status" className={styles.help}>{status && t(status)}</p>
      </div>}
    </aside>
  );
}
