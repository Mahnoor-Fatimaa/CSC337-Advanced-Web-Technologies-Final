import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingForm } from '@/components/BookingForm';
import type { ClinicSlot } from '@/lib/types';

const slot: ClinicSlot = { id: 7, name: 'Dental Clinic', date: '2027-01-05', startTime: '09:00', endTime: '09:30', capacity: 1, booked: 0, available: 1 };

describe('BookingForm', () => {
  it('shows a validation message and does not submit when no slot is chosen', async () => {
    const onSubmit = jest.fn();
    render(<BookingForm slots={[slot]} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Book appointment' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please choose a clinic slot.');
    expect(screen.getByLabelText('Clinic slot')).toBeInvalid();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the chosen slot', async () => {
    const onSubmit = jest.fn();
    render(<BookingForm slots={[slot]} onSubmit={onSubmit} />);

    await userEvent.selectOptions(screen.getByLabelText('Clinic slot'), '7');
    await userEvent.click(screen.getByRole('button', { name: 'Book appointment' }));

    expect(onSubmit).toHaveBeenCalledWith(slot);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the message returned by the API for a 409 conflict', () => {
    render(<BookingForm slots={[slot]} onSubmit={jest.fn()} error={{ status: 409, message: 'Slot already taken.' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Slot already taken.');
  });
});
