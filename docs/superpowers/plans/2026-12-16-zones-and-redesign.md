# 領域の追加・シミュレーションのみ・画面の作り直し 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 初手のほかに領域（シールドなど）を追加し、「グループを、どの領域に、◯枚以上・◯枚以下」の条件の確率をシミュレーションだけで出す画面を、ダーク・ネオンの見た目で作り直す。

**Architecture:** 新しい計算と状態は、古いものと別の名前のファイルに作る（`src/calc/model.ts`・`check.ts`・`deal.ts`、`src/state/tableReducer.ts`）。画面を切り替えたあとで古いファイル（厳密な計算を含む）を消す。途中の状態が公開されないよう、作業は統合用ブランチ `redesign` に積み、最後に `redesign` → `main` のプルリクエスト 1 件で公開する。

**Tech Stack:** 既存のまま（Vite / React 19 / TypeScript / Tailwind CSS 4 / Vitest + React Testing Library / oxlint）。新しい依存は足さない。

**Spec:** `docs/superpowers/specs/2026-12-16-zones-and-redesign-design.md`（改訂版）。書いていないことは初版 `docs/superpowers/specs/2026-11-16-hand-odds-design.md` のとおり。

## Global Constraints

- 返答・文書・コメント・コミットメッセージ・プルリクエストは日本語。末尾に、作業しているモデル名で `Co-Authored-By: Claude <モデル名> <noreply@anthropic.com>`
- 特定のゲームの名前・カード名・ロゴを使わない。「シールド」は入力欄の見本文字（例：シールド）としてだけ使い、既定の名前にしない
- 制限：デッキ 1〜100／初手 1〜20／追加する領域 0〜3 個・各 1〜20 枚／配る枚数の合計 ≦ デッキ枚数／グループ 1〜10／パターン 1〜6／1 パターンの条件 0〜10／条件は最小 0 以上・最小 ≦ 最大・最大の空欄は上限なし
- シミュレーションは 10 万回。計算（`src/calc/`）は React を使わない純粋な関数
- 検算表（`docs/acceptance/kensan.md`）の正解の数字は変えない。書き方の説明と列名の変更だけ、設計書の承認で許可済み（設計書 6 章・9 章）
- プルリクエストの取り込み先は `redesign`（タスク 7 の最後の 1 件だけ `main`）。取り込むのは依頼者
- テストを除くコードの合計は 800 行以内を保つ（作り手の提案、初版の上限を引き継ぐ）
- 幅 360px で横にはみ出さない。文字と背景のコントラストは WCAG AA

## Review Focus

1. **配る枚数の合計がデッキ枚数を超える／ちょうど同じ**：超えたら誤りを出して計算しない。ちょうどなら山札 0 枚で正しく動く（タスク 1・2）
2. **グループや領域を消したとき、それを使う条件が残る**：残らずに消える（タスク 4）
3. **すばやく入力し続けたとき**：最後の入力に対する結果だけが出る。古い入力の結果に差し替わらない（タスク 6）
4. **「その他」や「山札」を条件に使う、成立しえない条件**：その他・山札も正しく数え、成立しえない条件は 0 ちょうど（タスク 2）
5. **上限いっぱいの入力**（デッキ 100・初手 20・領域 3×20・グループ 10・パターン 6×条件 10）：10 万回が手元で 0.3 秒以内、テストでは 1 秒以内（タスク 2）

---

## 共通の型（`src/calc/model.ts`、タスク 1 で作る）

```ts
export const LIMITS = {
  deckMax: 100, handMax: 20, zoneMax: 3, zoneSizeMax: 20,
  groupMax: 10, patternMax: 6, conditionMax: 10, trials: 100_000,
} as const
/** 条件の zoneId に使う特別な値。HAND は初手、DECK は配ったあとに残る山札 */
export const HAND = 'hand'
export const DECK = 'deck'
/** 条件の groupId に使う特別な値。どのグループにも入らない残りのカード */
export const OTHER = 'other'

export type Zone = { id: string; name: string; size: number }
export type Group = { id: string; name: string; count: number }
/** max が null のときは上限なし */
export type Condition = { id: string; groupId: string; zoneId: string; min: number; max: number | null }
/** conditions はすべて「かつ」。空なら必ず成立 */
export type Pattern = { id: string; name: string; conditions: Condition[] }
export type TableInput = { deckSize: number; handSize: number; zones: Zone[]; groups: Group[]; patterns: Pattern[] }
/** patterns[i] は TableInput.patterns[i] の成立確率（0〜1）。any は「どれか1つでも成立」 */
export type Probabilities = { patterns: number[]; any: number }
/** field：'deckSize' / 'handSize' / `zone:${id}` / 'zones' / `group:${id}` / 'groups' / `condition:${id}` */
export type InputError = { field: string; message: string }
```

存在しないグループや領域を指す条件は、検査でも計算でも無視する（状態の側で消すので通常は起きない）。

---

### Task 0: 統合用ブランチ（作り手、コード変更なし）

- [ ] 承認済みの設計書のコミット（ブランチ `redesign-spec`）を含めて、`main` から `redesign` を作って push する。採用した見本の画像を `docs/screenshots/redesign-mockup.png` として同じブランチに入れる（見本 `layout-b2.html` を幅 720px で撮影）
- [ ] 課題を作る：タスク 1〜7 と、依頼者あての「検算表：領域の行の記入」

---

### Task 1: 新しい型と入力の検査

**Files:** Create `src/calc/model.ts`, `src/calc/check.ts`; Test `src/calc/check.test.ts`

**Interfaces:**
- Produces: 上の「共通の型」すべて。`check(input: TableInput): InputError[]`

誤りの文言（この文字列のまま）：

| 条件 | field | message |
|---|---|---|
| デッキ枚数が 1〜100 の整数でない | `deckSize` | `デッキ枚数は 1〜100 の整数で入力してください` |
| 初手の枚数が 1〜20 の整数でない | `handSize` | `初手の枚数は 1〜20 の整数で入力してください` |
| 領域の枚数が 1〜20 の整数でない | `zone:${id}` | `枚数は 1〜20 の整数で入力してください` |
| 初手＋領域の合計がデッキ枚数を超える | `zones` | `配る枚数の合計（◯枚）がデッキ枚数を超えています` |
| グループの枚数が 0 以上の整数でない | `group:${id}` | `枚数は 0 以上の整数で入力してください` |
| グループの合計がデッキ枚数を超える | `groups` | `グループの合計（◯枚）がデッキ枚数を超えています` |
| 条件の最小・最大が 0 以上の整数でない | `condition:${id}` | `条件は 0 以上の整数で入力してください` |
| 最小が最大より大きい | `condition:${id}` | `「以上」は「以下」より大きくできません` |

比較の相手（デッキ枚数・各枚数）が誤っているときは、合計の比較の誤りは出さない（初版の `validate` と同じ考え方）。

- [ ] **Step 1: 失敗するテストを書く**（`base` は デッキ 40・初手 5・領域なし・グループ A 4 枚・パターン 1 つで条件 `{ id:'c1', groupId:'A', zoneId: HAND, min:1, max:null }`）
  - `check(base)` は `[]`
  - 上の表の各行を 1 件ずつ（境界：初手 20 は通り 21 は誤り、領域 0 枚は誤り）
  - 初手 5＋領域 5＋領域 30 がデッキ 40 を超える → `配る枚数の合計（40枚）…` ではなく合計の値が入ること（例：5＋20＋20＝45 → `（45枚）`）
  - 合計がデッキ枚数ちょうど（初手 20＋領域 20、デッキ 40）は誤りなし
  - 条件の groupId が `OTHER`、zoneId が `DECK` でも誤りなし
  - 存在しない groupId・zoneId の条件は無視（誤りにしない）
  - 成立しえない条件（A 4 枚に最小 5）は誤りにしない
  - 空欄（NaN）、小数、負の数は誤り
- [ ] **Step 2:** `npx vitest run src/calc/check.test.ts` が失敗することを確かめる
- [ ] **Step 3:** `model.ts` と `check` を実装する
- [ ] **Step 4:** 通ることを確かめ、`npm run lint && npm test && npm run build` を 1 回
- [ ] **Step 5:** コミット

---

### Task 2: 領域に対応したシミュレーション

**Files:** Create `src/calc/deal.ts`; Test `src/calc/deal.test.ts`; Create `docs/decisions/0005-simulation-only.md`（下書き。タスク 7 で仕上げる）

**Interfaces:**
- Consumes: タスク 1 の型
- Produces: `simulate(input: TableInput, options: { trials: number; seed: number }): Probabilities` — 前提：`check(input)` が空、`trials >= 1`

方法（初版の `src/calc/simulate.ts` を広げる。読んでから書く）：
- 配る枚数 `dealt = handSize + Σ zone.size` ぶんだけ Fisher–Yates を回し、位置 0〜handSize−1 を初手、続く位置を領域の順に割り当てる。残りが山札
- 数える表は `counts[z][g]`（z：0＝初手、1..k＝領域、k+1＝山札。g：グループの順、最後が「その他」）。山札の行は「グループの枚数 − 配った枚数」で求める
- 条件はループの前に `{ z, g, min, max }`（max の null は Infinity）の配列に変換し、存在しない groupId・zoneId の条件は捨てる。試行ごとに作り直さない
- 乱数は初版と同じ mulberry32（初版の関数を `deal.ts` に移す）。`Math.random` は使わない

- [ ] **Step 1: 失敗するテストを書く**（回数と種はテストごとに固定。比べる幅は `4 * Math.sqrt(p * (1 - p) / trials) + 1e-12`）
  - 同じ種なら同じ結果、違う種なら違う結果
  - 条件なしのパターンは 1 ちょうど。成立しえない条件（A 4 枚を初手に 5 枚以上）は 0 ちょうど
  - **対称性**：デッキ 40・初手 5・領域 5・A 4 枚で、「A を初手に 1 枚以上」と「A を領域に 1 枚以上」がどちらも `1 - C(36,5)/C(40,5)` に幅の中で一致（20 万回）
  - 「A を領域に 1 枚以上」と「A を領域に 0 枚以下」の和が 1 ちょうど（同じ試行で数えるため）
  - **総当たりとの一致**：デッキ 8 枚（A 2・B 3・その他 3）、初手 2・領域 2。初手の選び方 C(8,2)=28 × 領域の選び方 C(6,2)=15 の 420 通りをテストの中で全部数え、次の 4 パターンの確率とシミュレーション（20 万回）が幅の中で一致：①A を初手に 1 枚以上 ②B を領域に 2 枚以上 ③その他を山札に 2 枚以上 ④A を初手に 1 枚以上かつ B を領域に 1 枚以上。any（①〜④のどれか）も比べる
  - 山札ちょうど 0 枚（デッキ 10・初手 5・領域 5）でも動き、「A を山札に 1 枚以上」は 0 ちょうど
  - 上限いっぱいの入力（デッキ 100・初手 20・領域 20×3・グループ 10×9 枚・パターン 6×条件 10）で 10 万回が 1 秒以内
- [ ] **Step 2:** 失敗を確かめる
- [ ] **Step 3:** `simulate` を実装する
- [ ] **Step 4:** 通ることを確かめる。上限いっぱいの時間を手元で測り、0005 の下書きに書く（0.3 秒を超えたら、Web Worker が必要だと書いて報告）
- [ ] **Step 5:** `npm run lint && npm test && npm run build`、コミット

---

### Task 3: 検算表を新しいシミュレーションで確かめる

**Files:** Modify `docs/acceptance/kensan.md`（説明と列名だけ）, `src/calc/kensan.test.ts`

**Interfaces:** Consumes: タスク 2 の `simulate`

- [ ] **Step 1: `kensan.md` を直す**（数字・式・行は一切変えない）
  - 「引く枚数」の列名を「領域と枚数」にし、説明を「初手と追加した領域の枚数（例：初手 5、シールド 5）」にする。既存 5 行のその欄は `5` のままでよいことを、表の上に 1 行で書く（「既存の行の `5` は『初手 5』と読む」）
  - 「パターンの条件」の説明に「どの領域か」を書く、と足す
  - 一致の基準の文を「シミュレーション（100 万回、種を固定）の値が、正解から標準誤差の 4 倍以内なら一致とみなす」に変える
  - 冒頭の「この表は依頼者のもの…」は残す
- [ ] **Step 2: `kensan.test.ts` を書き直す**
  - 期待値（0.427071 など）はそのまま写す。入力は新しい型に直す（`handSize: 5, zones: []`、条件は `zoneId: HAND` の配列）
  - `simulate(input, { trials: 1_000_000, seed: 行番号 })` の値と期待値の差が `4 * Math.sqrt(p * (1 - p) / 1_000_000)` 未満
  - ファイル先頭の注意書きは残し、一致の基準の行だけ新しい基準に変える
- [ ] **Step 3:** `npx vitest run src/calc/kensan.test.ts` が通ること。実行時間を報告に書く（目安 10 秒以内。超えるなら 50 万回に下げて報告）
- [ ] **Step 4:** コミット

依頼者が領域の行を記入したら、同じ形で行を足す（別のプルリクエスト）。

---

### Task 4: 画面の状態

**Files:** Create `src/state/tableReducer.ts`; Test `src/state/tableReducer.test.ts`

**Interfaces:**
- Consumes: タスク 1 の型と `LIMITS`, `HAND`
- Produces:
  - `initialTable: TableInput` — デッキ 40・初手 5・領域なし・グループ 1 つ（名前なし・0 枚）・パターン 1 つ（名前なし・条件なし）
  - `tableReducer(state: TableInput, action: TableAction): TableInput`
  - `TableAction`：
    `setDeckSize {value}` / `setHandSize {value}` /
    `addZone` / `removeZone {id}` / `updateZone {id, patch: Partial<Pick<Zone,'name'|'size'>>}` /
    `addGroup` / `removeGroup {id}` / `updateGroup {id, patch: Partial<Pick<Group,'name'|'count'>>}` /
    `addPattern` / `removePattern {id}` / `renamePattern {id, name}` /
    `addCondition {patternId}` / `removeCondition {patternId, conditionId}` /
    `updateCondition {patternId, conditionId, patch: Partial<Omit<Condition,'id'>>}`
  - `displayName(item: { name: string }, index: number, kind: 'グループ' | 'パターン' | '領域'): string` — 空白だけの名前も空として扱う
- 決まり：新しい領域は名前なし・5 枚。新しい条件は「最初のグループ・初手・最小 1・最大なし」。上限（領域 3・グループ 10・パターン 6・条件 10）で追加しない。最後のグループ・最後のパターンは消さない。領域は 0 個まで消せる。**グループや領域を消すと、それを使う条件を全パターンから消す**。存在しない id への操作は状態を変えない（同じ参照を返す）。前の状態を書き換えない

- [ ] **Step 1: 失敗するテストを書く**：初期状態／各上限／最後の 1 つ／領域を消すとその条件が全パターンから消え、他の条件は残る／グループも同様／新しい条件の既定値／`updateCondition` で領域を `DECK` に変えられる／存在しない id は同じ参照／前の状態を書き換えない（`structuredClone` と比べる）／`displayName({ name: '  ' }, 0, '領域')` は `領域1`
- [ ] **Step 2〜4:** 失敗 → 実装 → 通過、`npm run lint && npm test && npm run build`
- [ ] **Step 5:** コミット

---

### Task 5: 入力の画面（B の見た目）

**Files:**
- Modify: `src/index.css`（色の定義）, `src/ui/App.tsx`, `src/ui/fields.tsx`（`SectionProps` を新しい型に）, `index.html`（背景色）
- Create: `src/ui/ZoneSection.tsx`, `src/ui/GroupSection.tsx`, `src/ui/PatternSection.tsx`, `src/ui/ConditionRow.tsx`
- Delete: `src/ui/DeckFields.tsx`, `src/ui/GroupList.tsx`, `src/ui/PatternList.tsx`（古い画面の部品）
- Test: `src/ui/App.test.tsx`（書き直す）

**Interfaces:**
- Consumes: タスク 1 の `check`、タスク 4 の `tableReducer`・`initialTable`・`displayName`・`TableAction`
- Produces: `SectionProps = { state: TableInput; errors: InputError[]; dispatch: React.Dispatch<TableAction> }`。`App` は結果の場所に `<section aria-labelledby>` の見出し「結果」だけを置く（中身はタスク 6）

見た目（設計書 4.5、見本 `docs/screenshots/redesign-mockup.png`）：
- 色は `src/index.css` の `@theme` に名前を付けて定義する：背景 `#0b0f1a`→`#141a2e` のグラデーション、文字 `#dbe4ff`、線 `#2a3558`、入力欄 `#1c2442`、強調の青 `#7aa2ff`、紫 `#c084fc`、領域の色（初手 青 `#7aa2ff`／追加した領域 紫 `#c084fc`・緑 `#4ade80`・橙 `#fb923c` の順／山札 灰 `#94a3b8`）。誤りの赤は背景に対して AA を満たす明るさ（例 `#f87171`）
- 見出し「HAND ODDS」（英字、字間を広く）と副題「初手の確率計算」。`<h1>` は「初手の確率計算」
- 区切りの見出し（`<h2>`）：「① 領域」「② グループ」「③ 知りたいこと」
- 領域は札の形で横に並べる：山札（残り枚数、自動）・初手・追加した領域。札の縁と光を領域の色にする。名前の欄の見本文字は「例：シールド」
- 「その他 ◯ 枚（自動）」と「山札 ◯ 枚（自動）」は、誤りがないときだけ出す
- 条件の行は文章の形：`[グループ▼] を [領域▼] に [最小] 枚以上 [最大] 枚以下 [×]`。選択欄はネイティブの `<select>`。領域の選択肢に色の印（●）を付け、名前も必ず文字で出す。グループの選択肢の最後に「その他」、領域の選択肢は「初手・追加した領域・山札」の順
- 広い画面（`md` 以上）では入力と結果を左右 2 列、幅 360px では上下

読み上げ用の名前（テストもこの名前で探す）：

| 部品 | 名前 |
|---|---|
| 数の欄 | `デッキ枚数`、`初手の枚数`、`<領域名>の枚数`、`<グループ名>の枚数` |
| 名前の欄 | `領域1の名前`、`グループ1の名前`、`パターン1の名前`（番号で固定） |
| 追加 | `領域を追加`、`グループを追加`、`パターンを追加`、`<パターン名>に条件を追加` |
| 削除 | `<領域名>を削除`、`<グループ名>を削除`、`<パターン名>を削除`、`<パターン名>・条件1を削除` |
| 条件 | `<パターン名>・条件1のグループ`、`…の領域`、`…の最小`、`…の最大` |

数の欄は既存の `NumberInput` を使う（途中の入力の扱いを引き継ぐ）。条件の最大だけ、空欄は null（既存の `maxFromInput`）。誤りは既存の `FieldErrors` で、その欄の近くに `role="alert"`。`zones` の誤りは領域の札の下、`groups` の誤りはグループの一覧の下。

- [ ] **Step 1: 失敗するテストを書く**（`user-event`）
  - 初期表示：デッキ 40、初手 5、山札 35 枚（自動）、領域の追加ボタンがある
  - 「領域を追加」→ `領域1の枚数` が 5、山札が 30 枚になる。3 つで追加ボタンが押せない
  - 「パターン1に条件を追加」→ グループ欄が最初のグループ、領域欄が「初手」、最小 1
  - 条件の領域を追加した領域に変えられる。グループに「その他」、領域に「山札」が選べる
  - 領域を削除すると、その領域を使う条件の行が消える
  - 初手 20＋領域 20 がデッキ 30 を超えると `配る枚数の合計（40枚）がデッキ枚数を超えています` が出る
  - 最小 > 最大で `「以上」は「以下」より大きくできません`
- [ ] **Step 2〜4:** 失敗 → 実装 → 通過、`npm run lint && npm test && npm run build`
- [ ] **Step 5:** コミット（実ブラウザの確認と画像は作り手の統括が行う）

---

### Task 6: 結果（自動の再計算）と、古いコードの削除

**Files:**
- Create: `src/ui/ResultPanel.tsx`, `src/ui/useSimulation.ts`
- Modify: `src/ui/App.tsx`, `src/ui/format.ts`（`formatPercent1` を足し、古い `formatPercent` は消す）
- Delete: `src/calc/types.ts`, `validate.ts`, `simulate.ts`, `exact.ts`, `compare.ts` とそれぞれのテスト、`src/state/deckReducer.ts` とテスト、`src/ui/ResultTable.tsx` とテスト、`src/ui/format.test.ts` の古い部分
- Test: `src/ui/ResultPanel.test.tsx`, `src/ui/format.test.ts`

**Interfaces:**
- Consumes: タスク 2 の `simulate`、タスク 1 の `check`・`LIMITS`、タスク 4 の `displayName`
- Produces:
  - `formatPercent1(p: number): string` — 小数第 1 位まで、`-0` は `0.0%`
  - `useSimulation(input: TableInput, enabled: boolean, run?: typeof simulate): { result: Probabilities | null; pending: boolean; rerun: () => void }`
  - `ResultPanel({ input, hasErrors, runSimulation? })`

決まり（設計書 4.4 と 9 章）：
- 入力が変わったら 300 ミリ秒待ってから、種 `AUTO_SEED = 1` で計算する。待っているあいだにまた入力が変わったら、前の予約を取り消す
- 結果は計算した入力と組で持つ。表示中の結果の入力が今の入力と違うあいだは `pending: true`（結果は薄く表示し、`aria-busy="true"`）。計算が終わったら差し替える
- 「もう一度」ボタン（読み上げ名 `もう一度シミュレーション`）は `Date.now()` を種にしてすぐ計算する
- `hasErrors` のあいだは結果を出さず「入力を直すと、確率が表示されます」
- パターンごとにカード：名前、確率（`formatPercent1`、大きな数字、青→紫のグラデーション。最初のカードだけ強調の枠）、横向きのバー（`role="meter"` と `aria-valuenow`/`min 0`/`max 100`/`aria-label` に名前）。最後に「どれか 1 つでも成立」
- 下に `10万回のシミュレーション。±◯.◯ 程度の誤差があります。` — ◯.◯ は表示中の値の最大の `3 * sqrt(p(1-p)/100000) * 100` を小数第 1 位で

- [ ] **Step 1: 失敗するテストを書く**（`vi.useFakeTimers()`、`runSimulation` を差し替え）
  - 最初の表示から 300 ミリ秒進めると `runSimulation` が `{ trials: 100_000, seed: 1 }` で 1 回呼ばれ、値が出る
  - 300 ミリ秒以内に入力が 3 回変わっても、呼ばれるのは最後の入力で 1 回だけ（Review Focus 3）
  - 入力が変わってから計算が終わるまで、前の結果が `aria-busy="true"` 付きで残る
  - 「もう一度シミュレーション」で `Date.now()` の種ですぐ呼ばれる
  - `hasErrors` で案内の文が出て、`runSimulation` は呼ばれない
  - 誤差の行が最大の値から計算されている（0.5 と 0.1 のとき ±0.5）
  - `formatPercent1`：0.42707 → `42.7%`、1 → `100.0%`、-0 → `0.0%`
- [ ] **Step 2〜3:** 失敗 → `useSimulation`・`ResultPanel` を実装し、`App` に組み込む
- [ ] **Step 4:** 古いファイルを削除し、`grep -rn "calc/types\|calc/exact\|calc/simulate'\|calc/validate\|calc/compare\|deckReducer\|ResultTable" src` が何も返さないこと
- [ ] **Step 5:** `npm run lint && npm test && npm run build`、テストを除く行数を README の方法で数えて報告（800 行以内）、コミット

---

### Task 7: 文書と公開

**Files:** Modify `README.md`, `docs/decisions/0003-exact-calculation.md`, `docs/decisions/0004-simulation.md`; finish `docs/decisions/0005-simulation-only.md`; Create `docs/screenshots/redesign-input-360.png`, `redesign-result-360.png`, `redesign-wide.png`

- [ ] 0005 を仕上げる（背景／決めたこと／理由／捨てた案。設計書 3 章のとおり。依頼者の理由「使って誤差は気にならず、厳密な計算は必要ないと感じた」と、代わりの正しさの守り方 6 章を書く）。0003・0004 の冒頭に「2026-12-16、0005 で変更」と 1 行足す
- [ ] README：概要・できること（領域、条件の書き方、自動の再計算）・画面の画像・テストの種類と件数・行数を最新にする。「この作品の作り方」の「独立した 2 つの方法で突き合わせ」は、**初版での経緯として残し**、改訂で外した理由（0005）を足す。数字はすべて測った値
- [ ] 画像は作り手の統括が実ブラウザで撮る（幅 360px の入力・結果、幅 1280px）
- [ ] `redesign` → `main` のプルリクエストを作る（説明に、改訂のプルリクエスト一覧と、検算表の全件が通っていることを書く）。**検算表の領域の行が入るまでは作らない**

---

## 順番

```
Task 0 → Task 1 → Task 2 → Task 3 ─────────┐
              └→ Task 4 → Task 5 → Task 6 ──┴→（依頼者：領域の検算行）→ 検算行のテスト → Task 7 → main へ
```

依頼者の出番：各プルリクエストの判定（取り込み先は `redesign`）、検算表の領域の行の記入（ツールの結果を見る前に）、最後の `main` への取り込みとスマートフォンでの確認。
