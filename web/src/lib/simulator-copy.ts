import presets from "../../data/presets.json";
import type { ImportFailure, ImportFailureCode } from "./run-config";
import { ENGINE_VERSION, type SimulationEvent } from "./simulation";

export type Locale = "en" | "ja";
export type CopyKey = string;

const en = {
  legendHuman: "Green = human", legendAgent: "Orange = agent", legendCorrupted: "Red = corrupted", legendLevel: "Dashed ring = level 3+ knowledge", corruptedRule: "Knowledge needs more clean cycles to reach each wider level: 1, then 3, then 6. Knowledge that becomes corrupted falls back one level and earns nothing for a cycle until human feedback repairs it.", historyValues: "history values", historyTable: "History data table",
  title: "Knowledge Spiral Lab", intro: "Explore how knowledge moves through the SECI spiral.", illustrative: "These outcomes are illustrative, not measurements of actual business performance or AI behavior.", language: "Language",
  humans: "Humans", agents: "Agents", baRedundancy: "Ba redundancy", baChaos: "Ba creative chaos", baAutonomy: "Ba autonomy", feedbackRate: "Feedback rate", machineTransfer: "Machine transfer", hallucinationRisk: "Hallucination risk",
  exactLeverLabel: "≈{percent} (exact: {value})",
  exactLeverValue: "About {percent}, exact value applied: {value}",
  transferEligible: "Above 60% (0.6): agents may transfer knowledge directly.",
  transferIneligible: "At or below 60% (0.6): no machine transfer.",
  contextRisk: "Below 25% (0.25): knowledge may lose context during combination.",
  noContextRisk: "At or above 25% (0.25): no context loss during combination.",
  regressionPossible: "Above 70% (0.7): failed conversions may cause regression.",
  noRegression: "At or below 70% (0.7): no regression on failed conversions.",
  feedbackRule: "In v4, feedback affects conversion chances even without humans. Repairs require at least one human.",
  seed: "Seed", applySeed: "Apply seed", pause: "Pause", resume: "Resume", reset: "Reset", step: "Step", compare: "Compare", primaryRun: "Primary run", comparisonRun: "Comparison run", comparisonPreset: "Comparison preset", sameSeed: "Both runs use the same seed.",
  score: "Score", cycles: "Cycles", transfers: "Transfers", failures: "Failures", repairs: "Repairs", corrupted: "Corrupted", meanLevel: "Mean level", individual: "Individual", group: "Group", organization: "Organization", interOrganization: "Inter-organization",
  socialization: "Socialization", externalization: "Externalization", combination: "Combination", internalization: "Internalization", tacit: "Tacit", explicit: "Explicit",
  history: "History", historyDescription: "Track how the spiral changes over time.", rollingHistory: "History shows a rolling window of up to 600 samples.", exportCsv: "Export CSV", inspector: "Particle inspector", selectParticle: "Select a particle to inspect it.", noParticles: "No particles in this run.", particle: "Particle", human: "Human", agent: "Agent", quadrant: "Quadrant", level: "Level", levelProgress: "Progress to next level", topLevel: "Top level reached", status: "Status", healthy: "Healthy", lastTransition: "Last transition", noTransition: "No transition yet", eventLog: "Event log", noEvents: "No events yet.",
  copyLink: "Copy link", exportJson: "Export JSON", importJson: "Import JSON", copied: "Link copied.", clipboardFailed: "Could not reach the clipboard. Copy the link from the address bar.", exported: "Configuration exported.", imported: "Configuration imported.", importTooLarge: "Could not import: the file is larger than 4 KB, so it is not a Spiral Lab file.", importUnreadable: "Could not import: the file could not be read.", importNotJson: "Could not import: the file is not valid JSON.", importRepeatedKey: "Could not import: the file repeats a key, so its values are ambiguous.", importNotReplay: "Could not import: this is not a Spiral Lab replay or configuration file.", importFormatVersion: "Could not import: file format version {found} is not supported.", importEngineVersion: "Could not import: this replay was saved by engine version {found}, and this simulator runs version {current}. A replay only reproduces on the engine that saved it. Set the same levers and seed by hand to start a comparable run.", importUnknownField: "Could not import: the file contains a field this simulator does not know.", importSeed: "Could not import: the seed must be a whole number from 0 to 4294967295.", importLevers: "Could not import: a lever is missing or out of range ({found}).", invalidSeed: "Enter a valid seed.", linkInvalid: "This link could not be applied, so the default run is shown: {found}", home: "Home", manualWorkshop: "Manual Workshop", research: "Research", preset: "Preset", seconds: "seconds", running: "Running", paused: "Paused",
  exportCsvHint: "CSV includes the retained rolling history.", transitionOk: "Converted", transitionStall: "Stalled", transitionRegress: "Regressed", transitionTransfer: "Machine transfer",
  workshopTitle: "Guided workshop", workshopOpen: "Start workshop", workshopExit: "Exit workshop", workshopBack: "Back", workshopNext: "Next", workshopNotes: "Your observations (kept only while this page is open)", workshopDownload: "Download notes with this run", workshopDownloadHelp: "Saves one file with all three notes and the levers, seed and engine version on screen. Nothing is stored in the browser or sent anywhere.", workshopDownloaded: "Notes downloaded. Later edits need another download.", workshopPredictTitle: "1. Predict a bottleneck", workshopPredictPrompt: "Choose a starting preset and predict where knowledge might stall. Which condition might explain it?", workshopObserveTitle: "2. Observe and inspect", workshopObservePrompt: "Run the simulation, watch the history, and inspect a particle. What happened compared with your prediction?", workshopCompareTitle: "3. Change one lever and compare", workshopComparePrompt: "Enable comparison and change one lever yourself. With the same seed, what differs between the runs? Record your interpretation.",
} satisfies Record<string, string>;

const ja: Record<keyof typeof en, string> = {
  legendHuman: "緑 = 人間", legendAgent: "オレンジ = エージェント", legendCorrupted: "赤 = 破損した知識", legendLevel: "破線の輪 = レベル3以上の知識", corruptedRule: "知識がより広いレベルに届くには、正常な循環が1回、3回、6回と多く必要になります。破損した知識はレベルが1つ下がり、人間のフィードバックで修復されるまで、一周しても何も得られません。", historyValues: "の履歴値", historyTable: "履歴データ表",
  title: "知識スパイラル・ラボ", intro: "SECIスパイラルの中で知識がどのように移動するかを探ります。", illustrative: "このシミュレーションの結果は例示であり、実際の事業成果やAIの振る舞いを測定するものではありません。", language: "言語",
  humans: "人間", agents: "エージェント", baRedundancy: "場の冗長性", baChaos: "場の創造的カオス", baAutonomy: "場の自律性", feedbackRate: "フィードバック率", machineTransfer: "機械間移転", hallucinationRisk: "幻覚のリスク",
  exactLeverLabel: "約{percent}（設定値：{value}）",
  exactLeverValue: "約{percent}、実際の設定値は{value}",
  transferEligible: "60%（0.6）超：機械間移転が起こることがあります。",
  transferIneligible: "60%（0.6）以下：機械間移転は起こりません。",
  contextRisk: "25%（0.25）未満：連結化で文脈が失われることがあります。",
  noContextRisk: "25%（0.25）以上：連結化で文脈は失われません。",
  regressionPossible: "70%（0.7）超：変換に失敗すると後退することがあります。",
  noRegression: "70%（0.7）以下：変換に失敗しても後退しません。",
  feedbackRule: "v4では人間がいなくても、フィードバック率が変換の確率に影響します。修復には人間が1人以上必要です。",
  seed: "シード", applySeed: "シードを適用", pause: "一時停止", resume: "再開", reset: "リセット", step: "1ステップ進む", compare: "比較", primaryRun: "主実行", comparisonRun: "比較実行", comparisonPreset: "比較用プリセット", sameSeed: "両方の実行で同じシードを使います。",
  score: "スコア", cycles: "循環数", transfers: "移転数", failures: "失敗数", repairs: "修復数", corrupted: "破損", meanLevel: "平均レベル", individual: "個人", group: "グループ", organization: "組織", interOrganization: "組織間",
  socialization: "共同化", externalization: "表出化", combination: "連結化", internalization: "内面化", tacit: "暗黙知", explicit: "形式知",
  history: "履歴", historyDescription: "スパイラルの時間変化を確認します。", rollingHistory: "履歴には直近の最大600サンプルを表示します。", exportCsv: "CSVを書き出す", inspector: "粒子の詳細", selectParticle: "粒子を選択して詳細を確認します。", noParticles: "この実行には粒子がありません。", particle: "粒子", human: "人間", agent: "エージェント", quadrant: "象限", level: "レベル", levelProgress: "次のレベルまでの進み", topLevel: "最上位レベルに到達", status: "状態", healthy: "正常", lastTransition: "最後の遷移", noTransition: "遷移はまだありません", eventLog: "イベント履歴", noEvents: "イベントはまだありません。",
  copyLink: "リンクをコピー", exportJson: "JSONを書き出す", importJson: "JSONを読み込む", copied: "リンクをコピーしました。", clipboardFailed: "クリップボードにアクセスできません。アドレスバーのリンクをコピーしてください。", exported: "設定を書き出しました。", imported: "設定を読み込みました。", importTooLarge: "読み込めません：ファイルが4 KBを超えているため、Spiral Labのファイルではありません。", importUnreadable: "読み込めません：ファイルを開けませんでした。", importNotJson: "読み込めません：ファイルが正しいJSONではありません。", importRepeatedKey: "読み込めません：同じキーが重複しており、値を特定できません。", importNotReplay: "読み込めません：Spiral Labのリプレイまたは設定ファイルではありません。", importFormatVersion: "読み込めません：ファイル形式のバージョン {found} には対応していません。", importEngineVersion: "読み込めません：このリプレイはエンジンのバージョン {found} で保存されましたが、このシミュレーターはバージョン {current} です。リプレイは保存時と同じエンジンでのみ再現できます。同じレバーとシードを手動で設定すると、近い条件で実行できます。", importUnknownField: "読み込めません：このシミュレーターが認識できない項目が含まれています。", importSeed: "読み込めません：シードは0から4294967295までの整数にしてください。", importLevers: "読み込めません：レバーの値が不足しているか、範囲外です（{found}）。", invalidSeed: "有効なシードを入力してください。", linkInvalid: "このリンクを適用できなかったため、既定の実行を表示しています：{found}", home: "ホーム", manualWorkshop: "手動ワークショップ", research: "研究", preset: "プリセット", seconds: "秒", running: "実行中", paused: "停止中",
  exportCsvHint: "CSVには保持された直近の履歴が含まれます。", transitionOk: "変換", transitionStall: "停滞", transitionRegress: "後退", transitionTransfer: "機械間移転",
  workshopTitle: "ガイド付きワークショップ", workshopOpen: "ワークショップを始める", workshopExit: "ワークショップを終了", workshopBack: "戻る", workshopNext: "次へ", workshopNotes: "観察メモ（このページを開いている間のみ保持）", workshopDownload: "メモと実行条件をダウンロード", workshopDownloadHelp: "3つのメモと、表示中のレバー・シード・エンジンのバージョンを1つのファイルに保存します。ブラウザーには保存されず、どこにも送信されません。", workshopDownloaded: "メモをダウンロードしました。以後の変更には再度ダウンロードが必要です。", workshopPredictTitle: "1. ボトルネックを予測する", workshopPredictPrompt: "開始するプリセットを選び、知識がどこで停滞しそうか予測しましょう。その理由となる条件は何でしょうか。", workshopObserveTitle: "2. 観察して詳しく調べる", workshopObservePrompt: "シミュレーションを実行し、履歴と粒子の詳細を見ましょう。予測と比べて何が起きましたか。", workshopCompareTitle: "3. 一つの条件を変えて比較する", workshopComparePrompt: "比較を有効にして、条件を一つだけ自分で変えましょう。同じシードで実行結果にどんな違いが出ましたか。解釈を記録しましょう。",
};

export function translate(locale: Locale, key: CopyKey): string {
  const dictionary: Record<string, string> = locale === "ja" ? ja : en;
  return dictionary[key] ?? key;
}

const japanesePresets: Record<string, { name: string; tagline: string; description: string }> = {
  notco: { name: "NotCo / Giuseppe", tagline: "加速する人間と機械のスパイラル", description: "AIが配合を提案し、シェフが試食・判断し、そのフィードバックがモデルに戻ります。機械の暗黙知が移転・販売できるものになります。" },
  matsushita: { name: "松下電器 ホームベーカリー", tagline: "表出化の典型例", description: "見習いによる学習から言語化へ。「ひねり伸ばし」が製品仕様になります。主に人間による古典的なSECIスパイラルです。" },
  siloed: { name: "縦割り組織", tagline: "停滞するスパイラル", description: "知識が個人やチームに閉じ込められます。冗長性とカオスが低く、フィードバックもないため、変換が失敗し、連結された知識は共有文脈を失います。" },
  "ai-native": { name: "AIネイティブ組織", tagline: "機械間移転が中心のスパイラル", description: "エージェントが機械の規模で連結化と内面化を行います。共有文脈の層（デジタルな場）が機械間移転を支えます。" },
  "green-milk": { name: "緑のミルク", tagline: "文脈の欠如を示す例", description: "共有文脈のない機械知。Giuseppeがディルを提案し、牛乳が緑色になります。誤った表出化でスパイラルが停滞します。" },
  khanmigo: { name: "Khanmigoの教室", tagline: "設計された内面化", description: "答えを与えず導くチューター。段階的な練習を通して形式知を暗黙の技能に変えます。内面化が主役です。" },
};

export function getPresetCopy(locale: Locale, id: string): { name: string; tagline: string; description: string } {
  const preset = presets.presets.find((item) => item.id === id);
  if (locale === "ja" && japanesePresets[id]) return japanesePresets[id];
  return preset ? { name: preset.name, tagline: preset.tagline, description: preset.description } : { name: id, tagline: "", description: "" };
}

const importFailureKeys: Record<ImportFailureCode, keyof typeof en> = {
  tooLarge: "importTooLarge", unreadable: "importUnreadable", notJson: "importNotJson", repeatedKey: "importRepeatedKey",
  notReplay: "importNotReplay", formatVersion: "importFormatVersion", engineVersion: "importEngineVersion",
  unknownField: "importUnknownField", seed: "importSeed", levers: "importLevers",
};

/** The reason an import was refused, in the reader's language, with the detail filled in. */
export function getImportFailureCopy(locale: Locale, failure: ImportFailure): string {
  return translate(locale, importFailureKeys[failure.code])
    .replace("{found}", failure.found ?? "?")
    .replace("{current}", ENGINE_VERSION);
}

export function getEventCopy(locale: Locale, event: SimulationEvent): string {
  const { code, levelBefore: before, levelAfter: after, particleKind } = event;
  switch (code) {
    case "hallucination":
    case "contextFailure": {
      const fell = after < before;
      if (locale === "ja") {
        const incident = code === "hallucination"
          ? `レベル${before}のエージェントが表出化で幻覚を生成しました。`
          : `レベル${before}で共通の理解がないまま知識を連結したため、文脈が失われました。`;
        const consequence = fell
          ? `破損した知識はレベル${after}に下がりました。`
          : `破損した知識はレベル${after}のままです。`;
        return incident + consequence;
      }
      const incident = code === "hallucination"
        ? `An agent at level ${before} hallucinated during externalization.`
        : `Context failure at level ${before}: knowledge was combined without shared meaning.`;
      const consequence = fell
        ? `The corrupted knowledge fell to level ${after}.`
        : `The corrupted knowledge stayed at level ${after}.`;
      return `${incident} ${consequence}`;
    }
    case "transferRefused":
      return locale === "ja"
        ? `レベル${before}の知識が破損しているため、機械間移転が拒否されました。人間による確認が必要です。`
        : `Machine transfer refused: corrupted knowledge at level ${before} needs human review.`;
    case "transfer":
      return locale === "ja"
        ? `機械の暗黙知が組織の境界を越え、レベル${before}からレベル${after}に上がりました。`
        : `Tacit machine knowledge crossed the organizational boundary, rising from level ${before} to level ${after}.`;
    case "repair":
      return locale === "ja"
        ? `人間のフィードバックで、レベル${before}の破損した知識が修復されました。`
        : `Human feedback repaired the corrupted knowledge at level ${before}.`;
    case "levelUp": {
      const who = translate(locale, particleKind);
      return locale === "ja"
        ? `${who}の知識がレベル${before}からレベル${after}に上がりました。`
        : `${who} knowledge advanced from level ${before} to level ${after}.`;
    }
  }
}
