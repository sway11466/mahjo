import { render, screen } from '@testing-library/react';
import { BoardInfo } from './BoardInfo.tsx';
import { suited } from '../../../engine/tiles.ts';

describe('BoardInfo', () => {
  it('always shows dora and ura-dora; ura is face-down without riichi', () => {
    render(
      <BoardInfo
        roundWind="east"
        roundIndex={0}
        doraIndicators={[suited('pin', 3)]}
        uraDoraIndicators={[]}
      />,
    );
    expect(screen.getByText('東1局')).toBeInTheDocument();
    expect(screen.getByText('ドラ')).toBeInTheDocument();
    expect(screen.getByText('裏ドラ')).toBeInTheDocument();
    // 未公開の裏ドラは裏向きの牌
    expect(screen.getByRole('img', { name: '裏向きの牌' })).toBeInTheDocument();
  });

  it('reveals the ura-dora tile on riichi (no face-down tile)', () => {
    render(
      <BoardInfo
        roundWind="south"
        roundIndex={5}
        doraIndicators={[suited('sou', 2)]}
        uraDoraIndicators={[suited('pin', 7)]}
      />,
    );
    expect(screen.getByText('南2局')).toBeInTheDocument();
    expect(screen.getByText('裏ドラ')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: '裏向きの牌' })).toBeNull();
  });

  it('場風のハイライトで、局の枠にだけ光るクラスが付く（渡さなければ付かない）', () => {
    // 場風は局の枠（東1局）に含まれるので、場風のハイライトは局の枠を光らせる（screens.md §3）。
    const props = {
      roundWind: 'east' as const,
      roundIndex: 0,
      doraIndicators: [suited('pin', 3)],
      uraDoraIndicators: [],
    };
    const { container, rerender } = render(<BoardInfo {...props} />);
    expect(container.querySelectorAll('.info-box--lit')).toHaveLength(0);

    rerender(<BoardInfo {...props} highlights={[{ kind: 'roundWind' }]} />);
    const lit = container.querySelectorAll('.info-box--lit');
    expect(lit).toHaveLength(1);
    expect(lit[0]).toHaveTextContent('東1局');

    // 自風のハイライトは場の情報の枠を光らせない（自風の枠は SeatInfo）
    rerender(<BoardInfo {...props} highlights={[{ kind: 'seatWind' }]} />);
    expect(container.querySelectorAll('.info-box--lit')).toHaveLength(0);
  });
});
