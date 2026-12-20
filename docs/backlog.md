# バックログ

未完了の作業（バグ・機能追加・リファクタリング）を追跡する統合リスト。学習順（役→点数）に合わせ、エンジンは「役判定 → 符・点数」の順に積んである（役モードは役判定と生成まで、点数モードで符・点数を使う）。

## index

次回採番: bug=16 / feature=23 / refactoring=20

項目（バグ bug / 機能追加 feature / リファクタリング refactoring）を追加するときは、該当カテゴリの採番を +1 して ID を継ぐ。完了した項目は本書から削除し、番号は再利用しない（過去の使用済み番号は `git log -p -- docs/backlog.md | grep -oE '(feature|refactoring)-[0-9]+' | sort -u` で確認できる）。状態は「本書に載っていれば未完了／消えていれば完了」で表す（状態列は持たない）。優先度は各エントリ見出しに 高（設計の背骨に関わる）／中／低（飾り・潜在）で記す。

## バグ

判明済みの不具合。採番は本書冒頭「index」。各エントリは 背景／対応／該当 で記す（優先度順）。

対応の先頭に「自動で修正。」と書いたエントリは、毎日の自動タスク（products の auto-tasks.md）が、その時点のコードで再評価したうえで、再現テストを書いてから直し、main に取り込む。取り込んだエントリは本書から消える。この印を付けるのは、型チェックと vitest だけで直ったことを確かめられるものに限る（画面や実機での確認が要るものには付けない）。

### bug-9

**保存領域へのアクセスが拒否されると、起動時に例外が漏れる**
- 背景：`createStorage` の引数の既定値は `globalThis.localStorage`。読み書きの中身（`read`・`write`）は例外を受け止めるが、既定値の評価はその外にある。保存領域へのアクセスを拒否するブラウザの設定では、`localStorage` に触っただけで例外が出るので、`createStorage()` を呼んだ時点で例外が漏れ、起動時なら画面が出ないおそれがある。[storage.md §5](design/storage.md) は「読込は常に妥当な値を返し、例外を ui へ漏らさない」「書込はベストエフォート」としている。2026-12-18 の自動タスクがコードを読んで見つけた（ブラウザでの再現はしていない）。
- 対応：自動で修正。先に、`localStorage` に触ると例外が出る状態（`globalThis.localStorage` の取得が投げる）を作り、`createStorage()` が例外を出さないこと、読み込みが既定値を返すこと、書き込みが例外を出さないことを確かめるテストを書いて、失敗させてから直す。既定の保存先を取るところを例外から守り、取れないときは storage.md §5 のとおりに動く保存先（読み込みは既定値、書き込みは何もしない）に替える。保存先を引数で渡したときの動きと、保存データの形式は変えない。
- 該当：`src/storage/index.ts` の `createStorage`。

### bug-10

**二盃口をオフにすると、一盃口も付かない**
- 背景：`yaku.ts` の検出は、同種同順の組が 2 つなら二盃口だけ、1 つなら一盃口だけを出す。仕上げ（`finalize`）は、オフの役を除いてから上位の役で下位の役を置き換える作りで、コメントも「オフで上位が消えていれば下位が生きる＝格下げ」と言っている。ところが、二盃口の形のときは一盃口が検出されていないので、二盃口をオフにすると、どちらも付かない。1 翻少なくなり、ほかに役が無ければ役なしになる。2026-12-19 にオーナーが、二盃口がオフのときは同じ形を一盃口として数える、と決めた（[scoring-rules.md §1.1](spec/scoring-rules.md) の二盃口の行に書いた）。
- 対応：自動で修正。先に、二盃口の形の手で、(1) 二盃口がオンなら二盃口だけが付く（今までどおり）、(2) 二盃口がオフなら一盃口が付き、翻と点数が一盃口の分になる、(3) 二盃口も一盃口もオフなら、どちらも付かない、を確かめるテストを書いて、(2) が失敗することを見てから直す。期待値は scoring-rules.md から計算する。検出で一盃口も出しておき、置き換えは今の仕上げに任せる形にする。役のハイライト（`yaku-highlight.ts`）が一盃口として光らせる組が、二盃口の形のときにも決まること（どの 2 組を光らせるか）を確かめ、決められないときは、その点を自動タスクの記録に書く。出題の生成が、二盃口をオフにした設定で二盃口の形の手を一盃口の問題として出しうるかも確かめ、動きが変わるなら記録に書く。
- 該当：`src/engine/yaku.ts` の `detectYaku`・`finalize`、`src/engine/yaku-highlight.ts`。

### bug-11

**点数あてに、符のズレた誤答が出るかを調べる**（優先度：中）
- 背景：誤答の種類 `fu-miscount`（符の数え違い）は、型（`src/types/quiz.ts`）、文書（[data-model.md §12](design/data-model.md)、[hint-base.md](spec/hint-base.md)「誤答の諭し素」）、3 人のキャラの諭しのセリフにある。ところが、2026-12-19 の時点の `src/engine/mistakes.ts` には `fu-miscount` を付ける処理が無く、点数あて（`buildScoreQuiz`）の誤答は符を正解と同じ値に据え置く（コメントにも「翻違いの誤答は符を据え置き」とある）。コードのとおりなら、4 つの選択肢の符がすべて同じになり、符を数えなくても翻と親子だけで正解を選べる。ツモとロンの取り違え（`tsumo-ron-swap`）も、点数あてでは出ない。一方でオーナーには、符の間違いが解答に並んでいた覚えがある（はっきりした記憶ではない）。点数あての選択肢は「3翻 40符 5200点」の形で、符は必ず表示されるが、今のコードでは 4 つとも同じ値になる。オーナーが遊んで見たのは、「2翻30符」「2翻40符」のように符の値が違う選択肢が並んでいる画面。これを裏づける手がかりが 1 つある：手元の古いブランチ `production`・`preview`（a78a704。main はそこから 223 コミット進んでいる）の `src/engine/mistakes.ts` には、`mistakeKind: 'fu-miscount'` を付ける処理が 165 行にある。`origin/production`（b04f227）と main には無い。つまり、以前は符の誤答を作る処理があり、その後のどこかで無くなった。いつ、なぜ無くなったか（意図した変更か、退行か）は調べていない。2026-12-18 の自動タスクがコードを読んで見つけた。2026-12-19 に `buildScoreQuiz` を 5 つの手（3翻40符、2翻30符、1翻50符、4翻25符、3翻60符）で実際に動かし、どの問題でも 4 つの選択肢の符が同じ値になることを確かめた（例：正解「3翻 40符 5200点」に対して「4翻 40符 8000点」「3翻 40符 7700点」「2翻 40符 2600点」）。画面での確認と、履歴の確認はしていない（2026-12-19 は、git の履歴の読み取りが `mmap failed` で失敗した）。
- 対応：まず調査（自動タスクでは直さない）。(1) 画面で点数あてを何問か解き、符の違う選択肢が出るかを見る。(2) 履歴で、`mistakes.ts` に符をずらす処理が以前あったか、あったならいつ、なぜ消えたかを見る。(3) その結果で、実装漏れ・退行なら、符をどうずらした誤答を出すか（1 段階ずらす、切り上げ忘れ、待ちの符の付け忘れなど）を決めて、直す項目に書き換える。出さないと決めたなら、文書・型・セリフから `fu-miscount` を外す。
- 該当：`src/engine/mistakes.ts` の `buildScoreQuiz`、`src/types/quiz.ts` の `MistakeKind`、`docs/design/screens.md` §3、`docs/design/data-model.md` §12。

### bug-12

**解説で千点棒が光るかを調べる**（優先度：低）
- 背景：[screens.md §3](design/screens.md) の「ハイライト連携」は、解説のステップが光らせる画面要素の例に「千点棒」を挙げている。ところが、`src/types/highlight.ts` には千点棒を指す種類が無い。文書の書きすぎか、未実装か、以前あって無くなったのかは分かっていない。2026-12-18 の自動タスクが文書とコードを見比べて見つけた。画面と履歴では確かめていない。
- 対応：まず調査（自動タスクでは直さない）。(1) 画面で、リーチの手の解説を見て、千点棒（リーチ棒）が光るかを見る。(2) 履歴で、千点棒を光らせる種類が以前あったかを見る。(3) その結果で、未実装・退行なら直す項目に書き換える。光らせないと決めたなら、screens.md の例から「千点棒」を外す。
- 該当：`src/types/highlight.ts`、`docs/design/screens.md` §3。

### bug-13

**出題の作り直しの回数が、仕様の文とコードで違う（役満のとき）**（優先度：低）
- 背景：出題の手は、乱数で作る。作った手が、いまの学習者に解放されている難易度より難しい役を含んでしまうことがある（例：初級だけ解放なのに、偶然むずかしい役が重なった）。そのときの扱いを、[generation.md §3](spec/generation.md) は「作り直すのは 1 回だけ。それでも難しければ、そのまま出す。役満も同じ扱い」と書いている。コード（`src/engine/generate.ts` の `generate`）は、ふつうの役については仕様どおり 1 回だけ作り直す。ただし、偶然に役満の手ができたときだけは、役満でなくなるまで作り直す（最大 300 回）。コードのコメントに理由がある：役満の出題にはまだ対応しておらず、役満の手がそのまま出ると、翻数あての正解が壊れる。つまり、動きはコードのほうが理にかなっていて、仕様の文が古いように見える。2026-12-18 の自動タスクが文書とコードを見比べて見つけた。
- 対応：オーナーが内容を確かめてから決める（自動タスクでは直さない）。コードの動きでよければ、generation.md §3 に「役満だけは、役満でなくなるまで作り直す」と書き足す。文書だけの変更で済む。
- 該当：`docs/spec/generation.md` §3、`src/engine/generate.ts` の `generate`。

### bug-14

**役一覧で、三色同刻と小三元の難易度の表示が仕様と違う**（優先度：低）
- 背景：役には、初級・中級・上級のような難易度の区分がある。区分の正本は [generation.md](spec/generation.md) の役の表で、三色同刻と小三元は「中」になっている。一方、画面の役一覧（左上のメニューから開く参照用の一覧）は、この 2 つを「上級」と表示する。役一覧のコード（`yakuReference.ts`）には「仕様の表と同じ区分に合わせる」というコメントがあるので、役一覧のほうが仕様からずれたように見える。出題の難易度そのもの（どの役がいつ出るか）には関わらず、一覧の表示だけの話。2026-12-18 の自動タスクが文書とコードを見比べて見つけた。画面では確かめていない。
- 対応：オーナーが内容を確かめてから決める（自動タスクでは直さない）。仕様が正しければ、役一覧の 2 つの役の区分を「中」に直す。役一覧の表示が正しければ、generation.md の表を直す。
- 該当：`src/ui/main/yaku-list/yakuReference.ts`（三色同刻・小三元の行）、`docs/spec/generation.md` の役の表。

### bug-15

**「難易度の解放」の記述が仕様書とコードに残っている。実際に動いているかを調べる**（優先度：中）
- 背景：オーナーの認識では、学習が進むと新しい難易度の役が「解放」される、という機能は無く、作る予定も無い（2026-12-19 に確認）。ところが、仕様書とコードには解放の話が残っている。(a) [session.md](spec/session.md) の結果画面の説明は「難易度帯の解放を知らせ、『もう1セッション／ホームへ』を出す」と書く。実際の結果画面は、正解数と「もう一度」「スタートへ」だけ。(b) [generation.md](spec/generation.md) は「解放帯」を前提に出題の難易度を説明している。(c) 出題を作るコード（`src/engine/generate.ts`）に、学習の進み具合から「解放されている区分」を求める処理（`unlockedBands`）がある。昔の構想が残っているだけなのか、実際に進み具合で出題が変わっているのかは、分かっていない。2026-12-18 の自動タスクが (a) を文書と画面のコードの食い違いとして見つけた。動かしての確認はしていない。
- 対応：まず調査（自動タスクでは直さない）。(1) 学習の進み具合で、出る役が実際に変わるかを確かめる（コードを追う、または進み具合の違うデータで出題を作って比べる）。(2) 変わるなら、それを残すか外すかをオーナーが決める。(3) 変わらない、または外すと決めたなら、仕様書（session.md・generation.md ほか）から解放の記述を外し、使われないコードを消す。結果画面の説明は、今の画面（正解数と「もう一度」「スタートへ」）に合わせる。
- 該当：`docs/spec/session.md` の結果画面の説明、`docs/spec/generation.md`、`src/engine/generate.ts` の `unlockedBands`、`src/ui/main/MainScreen.tsx` の結果画面。

## 機能追加

実装済みコードに足す機能。採番は本書冒頭「index」。各エントリは 背景／対応／該当 で記す。

### feature-9

**効果音（SE）素材の収集・整備**（優先度：低）

- 背景：[sound](./design/sound.md) は SE の方針・効果音一覧を定めたが、素材ファイルが未収集。ライセンスは表記不要に統一する方針（CC0／自作 AI 生成。public リポ＋静的配信での再配布グレーを回避）。音の実装（再生配線・BGM）は parking lot「音（SE/BGM）の実装」だが、SE 素材はその前提として先に揃える必要がある。
- 対応：[sound](./design/sound.md)「効果音一覧」の MVP 分（牌を置く・選択肢・正解・不正解・終了）から着手。Kenney（UI 系まとめ取り）・Pixabay（牌音・正解・不正解・ファンファーレ）等の表記不要ソースで候補を集めて選定 → 静的アセット化（[character-guide](./characters/character-guide.md) §3 の WebP/最適化に準じる）→ ライセンス台帳（ファイル名／出所URL／ライセンス種別）を作成（置き場は着手時に決定）。選定は人手の感性領域（[testing](./dev/testing.md) §6）。次・後の優先度分（ヒント・解説ハイライト・メニュー・あいさつ）は順次。
- 該当：新規（資産。`src/assets/` 配下＋台帳）。方針の正は [sound](./design/sound.md)「制作」。再生実装は parking lot「音（SE/BGM）の実装」。

### feature-12

**設定画面に並べただけで未実装の項目を、実際に動くよう配線する**（優先度：低）

- 背景：設定画面とその保存（`src/storage/`）は実装済みで、設定項目は2種類ある。**すでに採点エンジンに効くもの**（`kuitan`・`kiriageMangan`・`kazoeYakuman`・`doubleYakuman`・`enabledYaku`）は動作する。一方**挙動が未実装のもの**は、設定画面に項目だけ並べて「機能追加予定」表示でグレーアウトし（コード上は `RuleSettingsScreen.tsx`・`AppSettingsScreen.tsx` の `soon` 行）、値の保存だけ通している＝操作しても何も起きない。この「保存はされるが挙動が無い」項目を1つずつ「設定 → 実際の挙動」に繋ぐのが本項。配線できた項目から `soon` を外して編集可へ昇格する。
- 対応：項目ごとに独立して着手できる（赤ドラ〔`akaDoraCount`〕・牌のランダム並び〔`randomTileOrder`〕は対応済み）。
  - 呼び方（`playerName`）：プレイヤーの呼び名を Persona のセリフに差し込む（[character-guide](./characters/character-guide.md) §2）。差し込みの仕組み（テンプレート）自体が未実装なので機構ごと用意する。
  - 後付け（`atozuke`）：生成・和了可否の判定に反映する（採点には影響しない。[scoring-rules](./spec/scoring-rules.md) §5）。
  - 対象外（別項目で追跡）：効果音・音楽（`se`/`bgm`）＝parking lot「音（SE/BGM）の実装」＋[feature-9](#feature-9)／レア役（`rareYaku`）＝parking lot・[scoring-rules](./spec/scoring-rules.md) §1.3（未対応）。
- 該当：`src/ui/settings/RuleSettingsScreen.tsx`・`src/ui/settings/AppSettingsScreen.tsx`（`soon` 行の解除）・`src/engine/generate.ts`（後付け）・`src/characters/`＋`src/session/`（呼び方差し込み）。

### feature-14

**苦手データをキャラの寄り添いアドバイスに活かす**（優先度：低。だいぶ先）

- 背景：`Progress` に苦手集計（`byTarget`＝出題種類ごとの `{seen, correct}`）を貯める土台ができた（[data-model.md §16](./design/data-model.md)・[session.md](./spec/session.md) §5）。これは「苦手な問題に寄り添ったアドバイスをする」ための素材で、貯めるところまでが実装済み・**活用は未着手**。誤り方の素材は間違い履歴（実装済み＝[data-model.md §16](./design/data-model.md) `MissHistory`）が担う。本項は貯まったデータをキャラのセリフに反映する出口。
- 対応：苦手（率が一定以下かつ `seen` が閾値以上の出題種類／間違い履歴に見える傾向）を検出し、キャラがやわらかく寄り添う文言を出す。`プレッシャーをかけない`（[product-concept.md](./product-concept.md) §3・session.md §6）を厳守＝失敗の採点表として突きつけず、誤り方の推測は真因の診断でなくヒント扱い（断定しない。履歴＝事実から表示時に都度計算する）。実現には characters に**新カテゴリ（苦手寄り添い script）**が要る見込み（型・authoring がキャラ人数分ファンアウト）。検出ロジックは session 寄りの純関数に置きテスト対象。
- 関連（出口は2系統で別物・素材は共有）：もう一方の出口＝**苦手を多めに再出題**は parking lot「間違い復習、出題範囲の細かな調整」。好感度アンロック（parking lot）とも素材を共有しうる。前提＝苦手データが貯まっていること（`byTarget`・間違い履歴とも保存は稼働済み＝出口はいつでも作れる）。
- 該当：新規（`src/session/` の苦手検出＋`src/characters/`＋各 `character-<id>-script.md` の寄り添い文言）。型は data-model §16、思想は session.md §5/§6。

### feature-22

**りんのリアクションに「照れ隠し」表情を入れるか決めて配線する**（優先度：低。飾り）

- 背景：りんの「照れ隠し」はストーリー用の表情トークン `bashful` として作成済み（[story/episode-01.md](./story/episode-01.md)・素材は `docs/characters/rin/original/`。パス参照の別系統＝[character-guide](./characters/character-guide.md) §3）。リアクション系（`Expression` パレット）でも照れ隠しを使うかは「rin 実装時に判断」としていたが、りんは実装済みで `reactions` は `{ greeting: 'smug', correct: 'mischievous' }` のまま＝判断が宙に浮いている（旧 parking lot 項目から格上げ）。
- 対応：(1) リアクションで照れ隠しを出す場面があるか決める（候補＝`finished` のお祝い等）。(2) 要るなら、既存の飾り表情 `flustered` を兼用して `bashful` の画像を当てるか、`Expression` に専用キーを足すかを決める（後者は型＝[data-model](./design/data-model.md) §13 の変更）。(3) 画像を WebP 化して配布に置き、`expressions[]`・`reactions` に登録する。要らないと決めたら本項を閉じる。
- 該当：`src/characters/rin/index.ts`・`src/assets/characters/rin/`・[character-rin.md](./characters/rin/character-rin.md) §3「表情アセット」（専用キーなら `src/types/` と data-model §13・character-guide §3 も）。

## リファクタリング

メイン画面（役モード）実装後のレビューで挙がった改善項目。採番は本書冒頭「index」。各エントリは 背景／対応／該当 で記す（優先度順）。

（現在、リファクタリング項目はなし）

## parking lot

後回し・いつかやる候補の置き場（特定の作業に紐付かない将来アイデア）。着手が決まった段で機能追加・リファクタリングへ引き上げる。テーマ別に並べる。

### 学習・出題

- 役満シード生成、手続き的な任意合法和了形の生成。
- 間違い復習、出題範囲の細かな調整（苦手を多めに再出題。苦手データのもう一方の出口＝寄り添いアドバイスは [feature-14](#feature-14)）。
- 実機での感性チェック（hinting=insight の強さ・ヒントの“気づきビート”（「…あ。」等）の単調さ・smile↔happy の見分け）。[testing](./dev/testing.md) §6 のチェックリストで回す。

### キャラ・演出

- サポートキャラの追加（順次）。好きな役は [decisions.md](./decisions.md) 2026-06-21 の予約表から引く。
- 使い魔アイコン `<id>-familiar.webp` の制作・配置（ヒントボタン＝使い魔。UI の枠は実装済みで、素材未配置の間はテキスト「ヒント」にフォールバック中。[character-guide](./characters/character-guide.md) §2・[hints](./spec/hints.md) §1）。配置して未決が無くなったら [decisions.md](./decisions.md) 2026-06-10 エントリを削除する。
- 頻出表情の差分バリアント（`<id>-portrait-<expr>-b.webp` 等）の用意（`srcs` ローテーションは配線済み＝旧 refactoring-8・素材待ちで休眠。各キャラ `expressions[].srcs` に追記すれば有効化。[character-guide](./characters/character-guide.md) §4）。
- 累計正答数による表情/衣装/特別セリフのアンロック・節目演出（好感度）。
- 連続正解などのゲーム要素。
- 看板牌以外の牌へのキャラ固有絵（低優先・飾り）：1筒/1索の看板牌はキャラ別画像の差し替え機構が実装済み（`src/ui/common/tiles/heroTiles.ts`・[architecture](./design/architecture.md) §5・[character-guide](./characters/character-guide.md) §3「看板牌」）。これを字牌など他の牌へ広げる案。牌SVG（下層）はそのまま描き、その上にキャラのラスター画像を重ねる（ハイライト・赤ドラ・上がり牌マーカーは下層SVGで従来どおり効く）。`Tile`・engine は不変。字牌は嘘字回避のため正字SVGベース＋装飾どまり（[character-guide](./characters/character-guide.md) §4）。アンロック報酬として解放（お祝い止まり）。

### 音

- 音の実装の残り（[sound](./design/sound.md)。BGM の再生部とまお／りんの第1版は実装・配置済み）：(1) SE の再生配線（`AppSettings.se`／autoplay／precache。SE 素材の収集は [feature-9](#feature-9) が先）、(2) 音量スライダー等の拡張（任意）、(3) BGM の音色・ミックスの仕上げ（まお／りんとも MuseScore 基本音源のたたき台のまま。仕上げたら同名上書きで差し替え＝[sound](./design/sound.md)「BGM の制作」）とアプリでの継ぎ目の実聴（任意・気になったら）。

### ストーリーモード

- ストーリーモード（兼ハードモード｜将来・新ゲームモード）：厄災を、麻雀の和了を正しく読んで防ぐタイムアタックの物語モード。「プレッシャーをかけない」方針からの唯一の意図的な例外。構想（システム・物語・実装で新しく要るもの）の正は [story/story-mode.md](./story/story-mode.md)、第1話の台本は [story/episode-01.md](./story/episode-01.md)。

### 計測

- 学習イベント計測のフェーズ2（行動の質）：旧 feature-18 フェーズ1（6イベント＝`track()` ラッパ＋GTM/GA4 配信）は実装・本番稼働済み（契約は [analytics.md](./spec/analytics.md)）。任意の追加計測＝`highlight_click`（クリック内訳ハイライトの利用・`category`）・`character_select`（キャラ選択画面の探索）・`setting_change`（どのルールで遊ぶか・`key`/`value`。`playerName` 除外）・画面遷移の仮想ページビュー・PWA インストール／`display-mode: standalone` 判定（リピーター把握、下記「オフライン計測（GA4）」の前段）・不正解時の `mistake_kind`（`MistakeKind` は諭し表示専用の語彙＝永続化しない〔[data-model.md §16](./design/data-model.md)〕。罠ラベルとして計測に載せる意味があるかは要判断）。発火点（`track()` 呼び出し）を足すだけで取れる（土台は不変）。
- オフライン計測（GA4）：オフライン起動分は素の GTM/GA だと取りこぼす（`gtm.js` 未キャッシュで GTM 自体が起動しない）。取るなら Workbox の offline-google-analytics（`workbox-google-analytics`）で収集リクエストを横取りし Background Sync キュー→再接続時に元タイムスタンプで再送（GA4 のタイムスタンプ補正ウィンドウ〔約72h〕超過は破棄・再接続しない端末は不可）。precache 込みで導入するか判断。GTM の素の導入・オンライン計測は稼働済み。

### 配信・基盤

- LP／キャラ紹介ページからアプリへのキャラ指定ディープリンク（URL でキャラを選択状態にして起動）。ルーティング未整備（[screens.md](./design/screens.md) §6。旧 feature-1／feature-5 から引き継ぐ将来分）。
- 多言語化（i18n）：日本語のみの割り切り（[architecture](./design/architecture.md)「対象環境・非機能の割り切り」）の再評価。機構より authored セリフ（キャラ script×言語数）と手書き静的サイトの再オーサリングが本体コスト。偶発的な海外閲覧はブラウザの機械翻訳で足りる（役名の誤訳・キャラの口調は保証外）ため、ユーザー要望が出たら検討。
- Error Boundary の導入（`src/ui/App.tsx`）：予期しない throw で白画面にせず復旧導線を出す一般防御。既知のクラッシュ経路（enabledYaku 全オフ＝旧 bug-7）は出題入口の無害化（`sanitizeForGeneration`）で塞ぎ済みで、残りは未知の例外への保険。
- Cloudflare への移行（DNS／配信／監視）：作者の他プロダクトを Cloudflare に寄せている流れに合わせ、管理を1か所にまとめる（配信費は GitHub Pages も無料で差はなく、削減は Route 53 の月額・クエリ課金＋登録移管できればドメイン更新費）。段階は (1) DNS を Route 53 → Cloudflare、(2) 配信を GitHub Pages → Cloudflare（Pages か Workers の静的アセット配信かは着手時に公式で確認。`production`→`mahjo.academy`・`preview`→`preview.mahjo.academy` のサブドメイン化で、`/preview/` サブパス＋base 出し分け＋両ブランチ束ねビルドが不要になり、PWA キャッシュも origin で分離）、(3) ドメイン登録の移管（Cloudflare Registrar が `.academy` に対応していれば）、(4) 死活監視＝Workers の Cron Triggers でプロダクト横断の監視スクリプト（落ちたら通知）。新配信先へ E2E のスモーク（`E2E_BASE_URL` で接続先を指定＝[testing](./dev/testing.md) §5）を流して確認してから DNS を切り替える。デプロイ直後に本番／preview へスモークを流す仕組みもこのとき合わせて検討。該当：[development](./dev/development.md)「配布」「デプロイ／ブランチ戦略」・`.github/workflows/deploy-pages.yml`・PWA の base 前提（[architecture](./design/architecture.md) §4）。

### 様子見

- 肥大化の様子見（2026-07-19 調査・起票せず。2026-10-15 に行数を更新。旧 refactoring-19＝generate.ts の SEEDS 切り出しは完了）：`src/ui/main/MainScreen.tsx`（約390行。進行ハンドラ・計測・提示組み立て・オーバーレイ開閉が同居＝画面責務の上限近く。次に状態・演出を足す時に進行系のフック切り出しを検討）／`src/engine/score.ts`（約400行。ドラ計算一式は `fu.ts` と同格の独立関心事＝伸びるなら `dora.ts` へ）。
