import React, { useState } from 'react';
import { bookingService } from '../../services/bookingService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import {
  PT_COURSE_DURATIONS,
  PT_FIXED_SLOTS,
  PT_WEEKLY_SCHEDULES,
  isSlotInPast,
  toLocalDateInputValue,
} from '../../utils/ptSchedule';

const FIELD_CLASS =
  'w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none bg-white';
const LABEL_CLASS = 'block text-xs font-semibold text-zinc-700 mb-1.5';
const FORM_ID = 'create-pt-booking-form';

// Lễ tân đặt lịch PT cho học viên; backend lưu thẳng trạng thái CONFIRMED.
// Chỉ mount khi mở để form luôn bắt đầu từ giá trị mặc định.
export const CreatePtBookingModal = ({ trainers, clients, initialTrainerId, initialClientId, onClose, onCreated }) => {
  const { showToast } = useToast();
  const bookableClients = clients.filter((c) => c.status !== 'LOCKED');
  const [form, setForm] = useState({
    userId: bookableClients.some((c) => String(c.id) === initialClientId) ? initialClientId : '',
    trainerId: trainers.some((t) => String(t.id) === initialTrainerId) ? initialTrainerId : '',
    startDate: toLocalDateInputValue(),
    timeSlot: PT_FIXED_SLOTS[0].code,
    scheduleDays: PT_WEEKLY_SCHEDULES[0].code,
    durationWeeks: PT_COURSE_DURATIONS[0].weeks,
    note: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (name) => (e) => setForm((prev) => ({ ...prev, [name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (isSlotInPast(form.startDate, form.timeSlot.split('-')[0])) {
      setError('This slot has already started. Choose a later slot or date.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await bookingService.createStaffBooking({
        userId: Number(form.userId),
        trainerId: Number(form.trainerId),
        startDate: form.startDate,
        timeSlot: form.timeSlot,
        scheduleDays: form.scheduleDays,
        durationWeeks: Number(form.durationWeeks),
        note: form.note.trim() || null,
      });
      showToast(`Booking #${created.id} created and confirmed.`, 'success');
      onCreated(created);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Couldn’t create the booking.'));
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Create PT booking"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" form={FORM_ID} size="sm" isLoading={saving}>
            Create booking
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-zinc-500">The booking is confirmed immediately. The client and trainer are notified.</p>

        <div>
          <label htmlFor="create-client" className={LABEL_CLASS}>Client *</label>
          <select id="create-client" value={form.userId} onChange={setField('userId')} required className={FIELD_CLASS}>
            <option value="">Select a client</option>
            {bookableClients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName} ({c.phone || c.email || `#${c.id}`})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="create-trainer" className={LABEL_CLASS}>Trainer *</label>
          <select id="create-trainer" value={form.trainerId} onChange={setField('trainerId')} required className={FIELD_CLASS}>
            <option value="">Select a trainer</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>{t.fullName}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="create-date" className={LABEL_CLASS}>Start date *</label>
            <input
              id="create-date"
              type="date"
              value={form.startDate}
              min={toLocalDateInputValue()}
              onChange={setField('startDate')}
              required
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="create-slot" className={LABEL_CLASS}>Fixed 90-minute slot *</label>
            <select id="create-slot" value={form.timeSlot} onChange={setField('timeSlot')} className={FIELD_CLASS}>
              {PT_FIXED_SLOTS.map((s) => (
                <option key={s.code} value={s.code}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="create-days" className={LABEL_CLASS}>Weekly schedule *</label>
            <select id="create-days" value={form.scheduleDays} onChange={setField('scheduleDays')} className={FIELD_CLASS}>
              {PT_WEEKLY_SCHEDULES.map((p) => (
                <option key={p.code} value={p.code}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="create-duration" className={LABEL_CLASS}>Duration *</label>
            <select id="create-duration" value={form.durationWeeks} onChange={setField('durationWeeks')} className={FIELD_CLASS}>
              {PT_COURSE_DURATIONS.map((d) => (
                <option key={d.weeks} value={d.weeks}>{d.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="create-note" className={LABEL_CLASS}>Note</label>
          <textarea id="create-note" rows={2} maxLength={1000} value={form.note} onChange={setField('note')} className={FIELD_CLASS} />
        </div>

        {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
      </form>
    </Modal>
  );
};

export default CreatePtBookingModal;
