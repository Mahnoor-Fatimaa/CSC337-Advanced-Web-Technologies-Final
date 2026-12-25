import { render, screen } from '@testing-library/react';
import { ResourceCard } from '@/components/ResourceCard';
import type { ClinicSlot } from '@/lib/types';

const slot: ClinicSlot = { id: 3, name: 'Eye Clinic', date: '2027-01-05', startTime: '11:30', endTime: '12:00', capacity: 2, booked: 1, available: 1 };

describe('ResourceCard', () => {
  it('shows how many places are available', () => {
    render(<ResourceCard slot={slot} />);
    expect(screen.getByRole('heading', { name: 'Eye Clinic' })).toBeInTheDocument();
    expect(screen.getByText('1 of 2 available')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/resources/3');
  });

  it('shows that a full slot is taken', () => {
    render(<ResourceCard slot={{ ...slot, booked: 2, available: 0 }} />);
    expect(screen.getByText('Slot taken')).toBeInTheDocument();
  });
});
