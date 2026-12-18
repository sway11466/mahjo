# リファクタリングの候補

コードを読んで見つけた、動きを変えずに直せる箇所の候補と、やらないと決めた判断。やると決めて人が進めるものは [backlog](../backlog.md) のリファクタリングの節に起票し、ここから消す。同じ件を両方に書かない。

- 候補の各項目は ゴール／背景／直し方／対象外／対応／該当 で記す。行番号は書かず、関数名で示す。
- 対応は「未定」か「自動で実装」。「自動で実装」と書いた候補は、毎日の自動タスクが、その時点のコードで再評価したうえで実装し、main に取り込む。取り込んだ候補はここから消える。

## 方針

- 過剰な共通化はしない。目的が別なら、処理が同一でもまとめない。まとめてよいのは、同じ決まり・値・判断が複数か所に書かれ、片方だけ直すと食い違って壊れるものだけ。
- ツール同士は、極力共通化しない。例外は、本体のロジックを使うべきなのにツールが自前で書いている場合だけで、そのときは本体のロジックを使う形にする。
- 外から見た動作、保存データの形式、設定値を変えない。出題の乱数を使う順番も変えない。

## 候補

### 門前の判定と手牌全体の範囲を 1 か所にする

- ゴール：門前の定義と手牌全体の範囲が 1 か所になり、役・符・点数がずれない。
- 背景：門前の判定 `hand.calledMelds.every((m) => !m.open)`（暗槓は門前を崩さない）が `score.ts` に 2 か所、`fu.ts`、`yaku.ts` にある。役（門前ツモ・門前限定役）、符（門前ロン・喰い平和の繰り上げ）、翻（喰い下がり）がそろっていないと点数が壊れる。手牌全体（伏せた牌・上がり牌・副露）の列挙も、`score.ts` の `allHandTiles` と `fu.ts` の `handTileTargets` にある。
- 直し方：engine に `isMenzen(hand)` と `allHandTiles(hand)` を置き、上の 6 か所から呼ぶ。
- 対象外：`parse.ts` の分解の入力（副露を含まない別の範囲）、`generate.ts` の構築計画の `melds.some(m => m.open)`（型が別）、`yaku.ts` の `allTilesOf`（分解の単位）。テストの中の同じ式。
- 対応：自動で実装。
- 該当：`src/engine/score.ts` の `summarize`・`evaluate`・`allHandTiles`、`fu.ts` の `computeFu`・`handTileTargets`、`yaku.ts` の `detectYaku`。

### ロンで完成した刻子を明刻とみなす決まりを 1 か所にする

- ゴール：三暗刻・四暗刻の判定と、暗刻の符で、同じ刻子の扱いがずれない。
- 背景：「ロンで完成した刻子は明刻」の決まりが、`yaku.ts` の `concealedTriplets`（条件に `wait === 'shanpon'` がある）と `fu.ts` の `isOpenTriplet`（待ちを見ない）にある。刻子が上がり牌で完成すると `parse.ts` が常にシャンポンにするので今は同じ結果だが、片方だけ直すと役と符がずれる。
- 直し方：判定を 1 つの関数にし、両方から呼ぶ。
- 対象外：なし。
- 対応：自動で実装。
- 該当：`src/engine/yaku.ts` の `concealedTriplets`、`fu.ts` の `isOpenTriplet`。

### 回答済みの判定と選択の表示を session から受け取る

- ゴール：4 択の選択の表示と回答済みの判定の出どころが 1 つになり、表示と進行がずれない。
- 背景：`buildViewState` が `selectedIndex` と `revealed` を返しているのに、`MainScreen` が同じものを計算し直して `ChoicePanel` に渡している。回答済みの判定 `session.answers.length > session.index` も `quiz-session.ts`、`view-state.ts` に 3 か所、`MainScreen.tsx` にある。保留中の扱いなどを直すと、片方が古いまま残る。
- 直し方：`ChoicePanel` に `vs.selectedIndex` と `vs.revealed` を渡す。`quiz-session.ts` に `isAnswered(session)` を置き、5 か所から呼ぶ。`MainScreen` の `answered` はローカル変数として残し、中身を `isAnswered` にする。
- 対象外：`MainScreen` の `buildHintSteps`・`buildExplainSteps` の呼び出し（全段の数や操作に使っていて、開いた段だけの `vs.hintSteps` とは目的が別）。保留中もヒントをロックする `hintsRemain`（ui 側の判断）。
- 対応：自動で実装。
- 該当：`src/ui/main/MainScreen.tsx`、`src/session/view-state.ts` の `sceneOf`・`selectedMistakeKind`・`buildViewState`、`src/session/quiz-session.ts` の `answerCurrent`。

### 役牌のハイライトの刻子の取り出しを 1 つにする

- ゴール：役牌（三元・場風・自風）のハイライトの対象の決め方が 1 つになる。
- 背景：`yaku-highlight.ts` の `dragonMeldTiles` と `honorMeldTiles` は本体が同じで、引数の型だけが違う（`honorMeldTiles` は `string` で型の守りも弱い）。三元牌と風牌で、役牌のハイライトの範囲がずれうる。
- 直し方：`honorMeldTiles(triplets, honor: Honor)` 1 つにし、白・發・中・場風・自風の 5 か所から呼ぶ。
- 対象外：`yaku.ts` の三色同順と三色同刻（別の役で、互いの結果がそろう必要がない）。小三元・大三元・四喜系の絞り込み（種類による別の判断）。
- 対応：自動で実装。
- 該当：`src/engine/yaku-highlight.ts` の `dragonMeldTiles`・`honorMeldTiles` と呼び出し元。

### 赤ドラの上限を定数にする

- ゴール：赤ドラの上限を 1 か所で持ち、画面・保存データの検証・生成がずれない。
- 背景：上限 12 が `generate.ts` の `redCopyPlan`、`storage/validate.ts`、`RuleSettingsScreen.tsx`（選択肢の数 `length: 13`）に直書きされ、コメントで「同じ」と言い合っている。片方だけ変えると、画面で選べるのに保存時に既定値へ戻されるといった壊れ方をする。
- 直し方：`src/types/settings.ts` に `AKA_DORA_MAX = 12` を置き（`src/types/miss.ts` の `MISS_HISTORY_CAP` が前例）、3 か所から参照する。画面は `length: AKA_DORA_MAX + 1`。値は変えない。engine の牌の枚数から導く形にはしない（types が engine に依存する）。
- 対象外：`mistakes.ts` の `12`（誤答候補の数で無関係）。
- 対応：自動で実装。
- 該当：`src/engine/generate.ts` の `redCopyPlan`、`src/storage/validate.ts` の `validateRuleSettings`、`src/ui/settings/RuleSettingsScreen.tsx` の `AKA_DORA_OPTIONS`。

### 立ち絵の画面の使われていない口と CSS を消す

- ゴール：立ち絵の画面の土台が、実際に変わるところ（`mode` と `back`）だけを持つ。
- 背景：`CharacterScreenFrame` の `panelClassName` を渡す呼び出し元が無く、`align` は 2 か所とも `center`。設定画面を `end` 寄せにしていた名残で、読む人が「どこかで end を使っている」と誤解する。`align` が無くなると `.cscreen__figure--end` も使われなくなる。`ScoreTable.css` の `.score-table__legend` もどこからも使われていない（動的に組むクラス名も確かめた）。
- 直し方：`align` と `panelClassName` の props を消し、`.cscreen__figure--center` の指定は `.cscreen__figure` 本体へ移し、`--end` を消す。呼び出し元 2 か所から `align="center"` を外す。props と関数のコメントも直す。`.score-table__legend` をコメントごと消す。見た目は変わらない。
- 対象外：`cscreen--${mode}`（grow と scroll の両方が使われている）。
- 対応：自動で実装。
- 該当：`src/ui/character/CharacterScreenFrame.tsx`・`.css`、`src/ui/settings/SettingsLayout.tsx`、`src/ui/start/StartScreen.tsx`、`src/ui/main/score-table/ScoreTable.css`。

## 判断

挙げたが、やらないと決めたもの。前提が変わったときだけ見直す。

### 出題の構築器の盤面と和了状況の組み立てをまとめない

`generate-seeds.ts` の各構築器で重なるのは `makeTable` と `makeCtx` を呼ぶ 2 行だけで、組み立ての中身はすでに 2 つの関数に出ている。場風と自風の役牌の構築器は引数や上書きが違い、まとめると例外扱いが要る。片方だけ直して壊れる決まりはない。（2026-12-18）

### 三色同順と三色同刻の「3 色そろうか」をまとめない

別の役で、互いの結果がそろっている必要がない。片方を直してもう片方とずれても、壊れるものはない。（2026-12-18）

### ヒントの役の並べ替えをモード間でまとめない

`hints/provider.ts` の役モードと点数モードで重なるのは並べ替えの呼び出しだけで、順位の決まりはすでに `spotRank` で共有している。点数モードの並べ方は「暫定。順序は今後精査」とあり、役モードと別の理由で変わる。（2026-12-18）
