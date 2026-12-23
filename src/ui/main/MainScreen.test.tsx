import { render, screen, fireEvent, act } from '@testing-library/react';
import { MainScreen } from './MainScreen.tsx';
import { mulberry32 } from '../../engine/rng.ts';
import { getCharacter } from '../../characters/index.ts';
import { rules } from '../../engine/__tests__/hands.ts';
import { startQuiz, buildHintSteps, buildExplainSteps } from '../../session/index.ts';
import type { Progress, MissRecord } from '../../types/index.ts';

describe('MainScreen — 進捗の反映タイミング', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // bug-8 回帰：進捗は「次へ」でなく回答確定（答え合わせ）時に反映する。「次へ」まで待つと、
  // 押さずにメニューへ戻った1問の progress が消え、計測（quiz_answer＝回答時に発火）ともズレる。
  it('答え合わせの時点で setProgress が呼ばれる（「次へ」を押さなくても）', () => {
    vi.useFakeTimers();
    const saved: Progress[] = [];
    render(
      <MainScreen
        mode="yaku"
        character={getCharacter('mao')}
        progress={{ correctTotal: 0, correctByMode: {} }}
        setProgress={(p) => saved.push(p)}
        recordMiss={() => {}}
        rng={mulberry32(1)}
        rules={rules()}
        randomTileOrder={false}
        onExit={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));

    // 役モードの4択（「N翻」）から1つ選ぶ。御札を置いた直後（答え合わせ前）はまだ反映しない。
    fireEvent.click(screen.getAllByRole('button', { name: /翻$/ })[0]!);
    expect(saved).toHaveLength(0);

    // 答え合わせ（REVEAL_DELAY 経過）で反映される。「次へ」は押していない。
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]!.byTarget?.han?.seen).toBe(1);
  });
});

describe('MainScreen — 間違い履歴（data-model §16）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // 同じシードで startQuiz を再現して正解/誤答の選択肢を特定する（下のバッジテストと同じ手筋）。
  const probeSession = () =>
    startQuiz('yaku', { correctTotal: 0, correctByMode: {} }, mulberry32(1), rules());

  const renderWithRecorder = (misses: MissRecord[]) =>
    render(
      <MainScreen
        mode="yaku"
        character={getCharacter('mao')}
        progress={{ correctTotal: 0, correctByMode: {} }}
        setProgress={() => {}}
        recordMiss={(r) => misses.push(r)}
        rng={mulberry32(1)}
        rules={rules()}
        randomTileOrder={false}
        onExit={() => {}}
      />,
    );

  it('誤答の答え合わせで recordMiss が呼ばれる（盤面・選択値・正解値を写す）', () => {
    vi.useFakeTimers();
    const probe = probeSession();
    const wrong = probe.question.choices.find((c) => !c.correct)!;
    const correct = probe.question.choices.find((c) => c.correct)!;
    const misses: MissRecord[] = [];
    renderWithRecorder(misses);
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));

    fireEvent.click(screen.getByRole('button', { name: wrong.value }));
    expect(misses).toHaveLength(0); // 御札を置いた直後（答え合わせ前）はまだ記録しない
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(misses).toHaveLength(1);
    expect(misses[0]!.selectedValue).toBe(wrong.value);
    expect(misses[0]!.correctValue).toBe(correct.value);
    expect(misses[0]!.hand).toEqual(probe.hand); // 出題の生データ（盤面）を写している
  });

  it('正解の答え合わせでは recordMiss を呼ばない', () => {
    vi.useFakeTimers();
    const probe = probeSession();
    const correct = probe.question.choices.find((c) => c.correct)!;
    const misses: MissRecord[] = [];
    renderWithRecorder(misses);
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));

    fireEvent.click(screen.getByRole('button', { name: correct.value }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(misses).toHaveLength(0);
  });
});

describe('MainScreen — リーチ脇の状況バッジ（feature-8）', () => {
  // シードは startQuiz の1問目の winContext を走査して確定（15＝ダブルリーチ／10＝素のリーチ）。
  // startQuiz が rng を最初に消費するので、MainScreen に同じシードを渡せば同じ出題になる。
  const renderWithSeed = (seed: number) =>
    render(
      <MainScreen
        mode="yaku"
        character={getCharacter('mao')}
        progress={{ correctTotal: 0, correctByMode: {} }}
        setProgress={() => {}}
        recordMiss={() => {}}
        rng={mulberry32(seed)}
        rules={rules()}
        randomTileOrder={false}
        onExit={() => {}}
      />,
    );

  it('ダブルリーチの出題では「第一打」バッジが出る', () => {
    renderWithSeed(15);
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));
    expect(screen.getByText('リーチ')).toBeInTheDocument();
    expect(screen.getByText('第一打')).toBeInTheDocument();
  });

  it('素のリーチでは「第一打」バッジは出ない', () => {
    renderWithSeed(10);
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));
    expect(screen.getByText('リーチ')).toBeInTheDocument();
    expect(screen.queryByText('第一打')).toBeNull();
  });
});

describe('MainScreen — ヒントと解説の段送り（screens.md §3・testing.md §4）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // シード 10 の1問目は、ヒント3段・解説3ステップ（リーチ→役牌→ドラ）。段の数と文は、同じシードの出題から
  // session の組み立て（buildHintSteps・buildExplainSteps）で求める（上の間違い履歴テストと同じ手筋）。
  const SEED = 10;
  const mao = getCharacter('mao');
  const probe = () =>
    startQuiz('yaku', { correctTotal: 0, correctByMode: {} }, mulberry32(SEED), rules());

  const renderMain = () =>
    render(
      <MainScreen
        mode="yaku"
        character={mao}
        progress={{ correctTotal: 0, correctByMode: {} }}
        setProgress={() => {}}
        recordMiss={() => {}}
        rng={mulberry32(SEED)}
        rules={rules()}
        randomTileOrder={false}
        onExit={() => {}}
      />,
    );

  const lineText = () =>
    screen.getByRole('region', { name: 'キャラクター' }).querySelector('.stage__line')?.textContent ?? '';
  // ヒントのボタンは、出さないときも場所を確保したまま不可視＋不活性になる。不可視のときは
  // 役割と名前では引けないので、ボタンの文字で引く。
  const hintButton = () => screen.getByText('ヒント', { selector: 'button' });
  const litInHand = () => screen.getByRole('list', { name: '手牌' }).querySelectorAll('.tile--lit').length;

  it('ヒントは1段ずつ出て、段の数だけ押すとヒントのボタンが押せなくなる', () => {
    const hints = buildHintSteps(probe(), mao);
    expect(hints.length).toBeGreaterThan(1); // 段送りを見るので2段以上の出題であること
    renderMain();
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));

    for (const step of hints) {
      expect(hintButton()).toBeEnabled();
      fireEvent.click(hintButton());
      expect(lineText()).toBe(step.text); // 押すたびに次の1段だけが出る
    }
    expect(hintButton()).toBeDisabled();
    // ヒントは牌を指し示さない（hints.md）＝開ききっても手牌は光らない
    expect(litInHand()).toBe(0);
  });

  it('解説は「解説を見る」から1ステップずつ進み、最後の「次の設問へ」で次の局になる', () => {
    vi.useFakeTimers();
    const session = probe();
    const steps = buildExplainSteps(session, mao);
    expect(steps.length).toBeGreaterThan(1); // 段送りを見るので2ステップ以上の出題であること
    // そのステップで光るはずの手牌の枚数（牌を指す highlightTargets のうち、手にある牌）。
    const handIds = new Set(
      [...session.hand.concealed, session.hand.winningTile, ...session.hand.calledMelds.flatMap((m) => m.tiles)].map(
        (t) => t.id,
      ),
    );
    const expectedLit = (step: (typeof steps)[number]) =>
      step.highlightTargets.filter((t) => t.kind === 'tile' && handIds.has(t.tileId)).length;
    expect(steps.some((s) => expectedLit(s) > 0)).toBe(true); // 手牌が光るステップを含む出題であること

    renderMain();
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));
    expect(screen.getByText('東1局')).toBeInTheDocument();

    // 回答（どれを選んでも解説へ進める）→ 答え合わせ
    fireEvent.click(screen.getByRole('button', { name: session.question.choices[0]!.value }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(litInHand()).toBe(0); // 正誤の段ではまだ光らない

    fireEvent.click(screen.getByRole('button', { name: '解説を見る' }));
    steps.forEach((step, i) => {
      expect(lineText()).toBe(step.text); // キャラがそのステップの解説を話す
      expect(litInHand()).toBe(expectedLit(step)); // そのステップの牌だけが光る
      const last = i === steps.length - 1;
      // 途中は「次へ」、最後のステップは「次の設問へ」
      expect(screen.queryByRole('button', { name: '次の設問へ' }) !== null).toBe(last);
      fireEvent.click(screen.getByRole('button', { name: last ? '次の設問へ' : '次へ' }));
    });

    // 次の局へ進み、解説のハイライトは消える
    expect(screen.getByText('東2局')).toBeInTheDocument();
    expect(litInHand()).toBe(0);
    expect(screen.getByRole('button', { name: 'ヒント' })).toBeEnabled(); // 次の局のヒントはまた開ける
  });
});
