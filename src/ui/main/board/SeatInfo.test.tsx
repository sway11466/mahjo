import { render, screen } from '@testing-library/react';
import { SeatInfo } from './SeatInfo.tsx';

describe('SeatInfo', () => {
  it('shows the seat wind label and non-dealer role', () => {
    render(<SeatInfo seatWind="south" />);
    expect(screen.getByText('自風')).toBeInTheDocument();
    expect(screen.getByText('子')).toBeInTheDocument();
  });

  it('marks east as dealer (親)', () => {
    render(<SeatInfo seatWind="east" />);
    expect(screen.getByText('親')).toBeInTheDocument();
  });

  it('自風のハイライトで、自風の枠にだけ光るクラスが付く（渡さなければ付かない）', () => {
    const { container, rerender } = render(<SeatInfo seatWind="south" />);
    expect(container.querySelectorAll('.info-box--lit')).toHaveLength(0);

    rerender(<SeatInfo seatWind="south" highlights={[{ kind: 'seatWind' }]} />);
    const lit = container.querySelectorAll('.info-box--lit');
    expect(lit).toHaveLength(1);
    expect(lit[0]).toHaveTextContent('自風');

    // 場風のハイライトは自風の枠を光らせない（場風の枠は BoardInfo）
    rerender(<SeatInfo seatWind="south" highlights={[{ kind: 'roundWind' }]} />);
    expect(container.querySelectorAll('.info-box--lit')).toHaveLength(0);
  });
});
