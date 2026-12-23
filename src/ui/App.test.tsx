import { render, screen, within, fireEvent } from '@testing-library/react';
import { App } from './App.tsx';

describe('App', () => {
  // 出題の乱数の種は起動時刻（App.tsx の Date.now()）。時刻を止めて、毎回同じ出題で走らせる
  // （アプリに種の口は足さない＝testing.md §5 の E2E と同じ考え方）。
  const fixNow = () => vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 1));

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts on the start screen with the character and menu', () => {
    render(<App />);
    expect(screen.getByText('Mahjo')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '練習開始' }),
    ).toBeInTheDocument();
    // 立ち絵（全身）がキャラ名の alt で出る
    expect(screen.getByAltText('まお')).toBeInTheDocument();
  });

  it('右上の音符ボタンはオフで始まり、設定画面の音楽トグルと同じ状態を共有する', () => {
    render(<App />);
    const note = () => screen.getByRole('button', { name: '音楽' });
    expect(note()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(note());
    expect(note()).toHaveAttribute('aria-pressed', 'true');

    // 画面が変わっても常駐し、設定トグルも同じ状態を出す
    fireEvent.click(screen.getByRole('button', { name: 'アプリ設定' }));
    expect(note()).toHaveAttribute('aria-pressed', 'true');
    const toggle = screen.getByRole('switch', { name: '音楽' });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(note()).toHaveAttribute('aria-pressed', 'false');
  });

  it('練習開始 → モード選択 → あいさつ → はじめる で和了形が出る', () => {
    fixNow();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '練習開始' }));
    // 役/点数のモード選択にインライン展開する
    fireEvent.click(screen.getByRole('button', { name: '役モード' }));
    // あいさつ中は盤面（手牌）を出さない。「はじめる」で1問目へ。
    expect(screen.queryByRole('list', { name: '手牌' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));
    // メイン画面：生成された和了形の牌が並び、キャラの会話窓が出る
    const hand = screen.getByRole('list', { name: '手牌' });
    expect(within(hand).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(screen.getByText('まお')).toBeInTheDocument();
  });

  it('ヒントを開くと会話が場面セリフからヒント文へ変わる（view-state 配線の通し確認）', () => {
    fixNow();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '練習開始' }));
    fireEvent.click(screen.getByRole('button', { name: '役モード' }));
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }));

    const stage = screen.getByRole('region', { name: 'キャラクター' });
    const lineText = () => stage.querySelector('.stage__line')?.textContent ?? '';
    const sceneLine = lineText(); // 出題中の場面セリフ（charView.line）

    // 生成手は必ず役ありなのでヒント段が1つ以上ある＝出題中はヒントを開ける。
    const hintBtn = screen.getByRole('button', { name: 'ヒント' });
    expect(hintBtn).toBeEnabled();
    fireEvent.click(hintBtn);

    // 会話枠のセリフが場面→ヒント文に切り替わる（line が buildViewState の hinting 分岐を通る）。
    const hintLine = lineText();
    expect(hintLine).not.toBe(sceneLine);
    expect(hintLine).toBeTruthy();
  });
});
