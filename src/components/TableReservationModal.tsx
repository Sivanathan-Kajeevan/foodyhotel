import React, { useState } from 'react';
import {
  X,
  Calendar,
  Clock,
  Users,
  UtensilsCrossed,
  CheckCircle2,
  Sparkles,
  Plus,
  Minus,
  Loader2,
  MapPin,
  Ban,
} from 'lucide-react';
import {
  FoodItem,
  RestaurantTable,
  TableReservation,
  OrderItem,
  ReservationAvailabilityResponse,
} from '../types/foody';
import { createReservation, fetchReservationAvailability } from '../api/client';
import { realtimeManager } from '../services/realtime';

interface TableReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  tables: RestaurantTable[];
  foodItems: FoodItem[];
  onReservationCreated?: (reservation: TableReservation) => void;
}

export const TableReservationModal: React.FC<TableReservationModalProps> = ({
  isOpen,
  onClose,
  tables,
  foodItems,
  onReservationCreated,
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [reservationDate, setReservationDate] = useState(todayStr);
  const [reservationTime, setReservationTime] = useState('19:30');
  const [guestCount, setGuestCount] = useState(2);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  // Preorder items state
  const [isPreorderingFood, setIsPreorderingFood] = useState(false);
  const [preorderCart, setPreorderCart] = useState<Record<string, { food: FoodItem; quantity: number }>>({});
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capacityNotice, setCapacityNotice] = useState<string | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState<TableReservation | null>(null);
  const [availability, setAvailability] = useState<ReservationAvailabilityResponse | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const validatePhone = (phone: string): boolean => {
    const cleaned = phone.replace(/[\s\-()]/g, '');
    return /^(?:0|\+?94)?[1-9]\d{8}$/.test(cleaned);
  };

  const isPhoneValid = React.useMemo(() => validatePhone(customerPhone), [customerPhone]);
  const hasInvalidChars = /[^\d\s\-+()]/.test(customerPhone);
  const showPhoneError =
    customerPhone.trim().length > 0 &&
    !isPhoneValid &&
    (phoneTouched || hasInvalidChars || customerPhone.trim().length >= 10);

  const loadAvailability = React.useCallback(async () => {
    if (!reservationDate || !reservationTime) return;
    setLoadingAvailability(true);
    try {
      const res = await fetchReservationAvailability(reservationDate, reservationTime, guestCount);
      if (res) {
        setAvailability(res);
        setSelectedTableId((currentId) => {
          if (!currentId) return '';
          const match = res.tables.find((t) => t.id === currentId);
          return match && (!match.isAvailable || match.capacity < guestCount) ? '' : currentId;
        });
      }
    } finally {
      setLoadingAvailability(false);
    }
  }, [reservationDate, reservationTime, guestCount]);

  React.useEffect(() => {
    if (!isOpen) return;
    loadAvailability();
  }, [isOpen, loadAvailability]);

  React.useEffect(() => {
    if (!isOpen) return;
    const unsubCreated = realtimeManager.subscribe('reservation_created', () => loadAvailability());
    const unsubUpdated = realtimeManager.subscribe('reservation_updated', () => loadAvailability());
    return () => {
      unsubCreated();
      unsubUpdated();
    };
  }, [isOpen, loadAvailability]);

  // Filter active tables enriched with 1-hour slot availability and guest chair capacity
  const matchingTables = tables.filter((t) => t.isActive);
  const eligibleCapacityTables = React.useMemo(
    () => matchingTables.filter((t) => t.capacity >= guestCount),
    [matchingTables, guestCount]
  );
  const hiddenSmallerTables = React.useMemo(
    () => matchingTables.filter((t) => t.capacity < guestCount),
    [matchingTables, guestCount]
  );

  const availabilityByTableId = React.useMemo(() => {
    const map = new Map<string, ReservationAvailabilityResponse['tables'][number]>();
    (availability?.tables || []).forEach((item) => map.set(item.id, item));
    return map;
  }, [availability]);

  const suggestedTables = React.useMemo(() => {
    if (availability) {
      return availability.suggestedTables.filter((t) => t.capacity >= guestCount);
    }
    return matchingTables
      .filter((t) => t.capacity >= guestCount)
      .sort((a, b) => a.capacity - b.capacity || Number(a.tableNumber) - Number(b.tableNumber))
      .map((t) => ({
        id: t.id,
        tableNumber: t.tableNumber,
        tableName: t.tableName,
        capacity: t.capacity,
        isAvailable: true,
        suitableCapacity: true,
        capacityDiff: t.capacity - guestCount,
      }));
  }, [availability, matchingTables, guestCount]);

  const noSuitableTablesAvailable = suggestedTables.length === 0;

  const handleGuestCountChange = (newCount: number) => {
    setGuestCount(newCount);
    setErrorMessage(null);
    if (selectedTableId) {
      const selected = matchingTables.find((t) => t.id === selectedTableId);
      if (selected && selected.capacity < newCount) {
        setSelectedTableId('');
        setCapacityNotice(
          `You can't book ${selected.tableName} (${selected.capacity} chairs) for ${newCount} guests — tables with fewer than ${newCount} chairs are hidden.`
        );
        return;
      }
    }
    setCapacityNotice(null);
  };

  const slotEndTime = React.useMemo(() => {
    if (availability?.endTime) return availability.endTime;
    const parts = reservationTime.split(':').map(Number);
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      const nextH = String((parts[0] + 1) % 24).padStart(2, '0');
      const nextM = String(parts[1]).padStart(2, '0');
      return `${nextH}:${nextM}`;
    }
    return '';
  }, [availability?.endTime, reservationTime]);

  // Time slot presets
  const timeSlots = [
    '11:30', '12:00', '12:30', '13:00', '13:30', '14:00',
    '18:30', '19:00', '19:30', '20:00', '20:30', '21:00',
  ];

  const handleAddPreorderItem = (food: FoodItem) => {
    setPreorderCart((prev) => {
      const currentQty = prev[food.id]?.quantity || 0;
      return {
        ...prev,
        [food.id]: { food, quantity: currentQty + 1 },
      };
    });
  };

  const handleRemovePreorderItem = (foodId: string) => {
    setPreorderCart((prev) => {
      const currentQty = prev[foodId]?.quantity || 0;
      if (currentQty <= 1) {
        const next = { ...prev };
        delete next[foodId];
        return next;
      }
      return {
        ...prev,
        [foodId]: { ...prev[foodId], quantity: currentQty - 1 },
      };
    });
  };

  const preorderTotal = Object.values(preorderCart).reduce(
    (sum, item) => sum + item.food.price * item.quantity,
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setPhoneTouched(true);

    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMessage('Please provide your name and phone number.');
      return;
    }

    if (!validatePhone(customerPhone)) {
      setErrorMessage('Phone number is wrong. Please enter a valid phone number (e.g. 0771234567 or +94771234567).');
      return;
    }

    const selectedTable = tables.find((t) => t.id === selectedTableId);
    if (selectedTable && selectedTable.capacity < guestCount) {
      setSelectedTableId('');
      setErrorMessage(
        `You can't book ${selectedTable.tableName} (${selectedTable.capacity} chairs) for ${guestCount} guests.`
      );
      return;
    }
    if (noSuitableTablesAvailable) {
      setErrorMessage(
        `You can't book for ${guestCount} guests right now — no available table has ${guestCount} or more chairs.`
      );
      return;
    }

    const preorderItemsList: OrderItem[] = Object.values(preorderCart).map(({ food, quantity }) => ({
      foodId: food.id,
      name: food.name,
      price: food.price,
      quantity,
      subtotal: food.price * quantity,
    }));

    setSubmitting(true);
    try {
      const res = await createReservation({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        reservationDate,
        reservationTime,
        guestCount,
        tableId: selectedTable?.id,
        tableNumber: selectedTable?.tableName || (selectedTableId ? selectedTableId : `Table Auto-Assigned`),
        preorderItems: isPreorderingFood ? preorderItemsList : [],
        preorderSubtotal: isPreorderingFood ? preorderTotal : 0,
        specialRequests: specialRequests.trim() || undefined,
      });

      if (res.success && res.reservation) {
        setConfirmedReservation(res.reservation);
        loadAvailability();
        if (onReservationCreated) {
          onReservationCreated(res.reservation);
        }
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create table reservation');
      loadAvailability();
    } finally {
      setSubmitting(false);
    }
  };

  const availableCategories = ['all', ...Array.from(new Set(foodItems.map((f) => f.categoryName)))];

  const filteredFood = foodItems.filter((f) => {
    if (!f.isAvailable) return false;
    if (activeCategory === 'all') return true;
    return f.categoryName === activeCategory;
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div
        className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-150 bg-amber-500 text-stone-950 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-stone-950 text-amber-400 flex items-center justify-center font-black">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-black text-stone-950 text-lg leading-tight">
                Reserve a Table & Preorder Food
              </h3>
              <p className="text-xs text-stone-800 font-medium">
                Reserve your dining table with dishes cooked fresh upon your arrival
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-amber-600/40 text-stone-950 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Confirmed State View */}
        {confirmedReservation ? (
          <div className="p-8 text-center space-y-5 overflow-y-auto flex-1">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h4 className="font-display font-black text-2xl text-stone-900">
                Reservation Confirmed!
              </h4>
              <p className="text-xs text-stone-500 mt-1">
                Your table is confirmed. A notification has been dispatched to the restaurant host.
              </p>
            </div>

            <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 max-w-md mx-auto text-left space-y-2 text-xs font-mono">
              <div className="flex justify-between border-b border-stone-200 pb-2">
                <span className="text-stone-500">Booking Code:</span>
                <span className="font-bold text-amber-700 text-sm">#{confirmedReservation.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Guest:</span>
                <span className="font-bold text-stone-900">{confirmedReservation.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Date & Time (1h):</span>
                <span className="font-bold text-stone-900">
                  {confirmedReservation.reservationDate} · {confirmedReservation.reservationTime}
                  {confirmedReservation.endTime ? ` – ${confirmedReservation.endTime}` : ''} (1 Hour)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Guests & Table:</span>
                <span className="font-bold text-stone-900">{confirmedReservation.guestCount} Guests • {confirmedReservation.tableNumber}</span>
              </div>
              {confirmedReservation.preorderItems && confirmedReservation.preorderItems.length > 0 && (
                <div className="pt-2 border-t border-stone-200">
                  <div className="text-stone-500 font-bold mb-1">Preordered Food:</div>
                  {confirmedReservation.preorderItems.map((pi, idx) => (
                    <div key={idx} className="flex justify-between text-stone-700">
                      <span>{pi.name} × {pi.quantity}</span>
                      <span>Rs. {pi.subtotal.toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-stone-950 pt-1 mt-1 border-t border-stone-150">
                    <span>Preorder Total:</span>
                    <span>Rs. {(confirmedReservation.preorderSubtotal || 0).toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs shadow-xs transition-colors cursor-pointer"
            >
              Done & Return to Menu
            </button>
          </div>
        ) : (
          /* Form */
          <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 flex-1">
            {errorMessage && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {errorMessage}
              </div>
            )}

            {/* Step 1: Date, Time, Guests, Table */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" /> 1. Date, Time & Table Selection
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Date</label>
                  <input
                    type="date"
                    min={todayStr}
                    value={reservationDate}
                    onChange={(e) => setReservationDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Time Slot</label>
                  <select
                    value={reservationTime}
                    onChange={(e) => setReservationTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    {timeSlots.map((time) => (
                      <option key={time} value={time}>
                        {time} ({Number(time.split(':')[0]) >= 12 ? 'PM' : 'AM'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Number of Guests</label>
                  <select
                    value={guestCount}
                    onChange={(e) => handleGuestCountChange(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((num) => (
                      <option key={num} value={num}>
                        {num} Guest{num > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 1-Hour Slot Window & Suitable Table Suggestions */}
              <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-700" />
                    <span>
                      1-Hour Reservation Period: {reservationTime}
                      {slotEndTime ? ` – ${slotEndTime}` : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-amber-900">
                      Guest Total: {guestCount} ({guestCount}+ chairs required)
                    </span>
                    {loadingAvailability && (
                      <span className="text-[11px] text-amber-700 font-semibold flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Checking tables...
                      </span>
                    )}
                  </div>
                </div>

                {suggestedTables.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Suggested Suitable Tables for {guestCount} Guest{guestCount > 1 ? 's' : ''}:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedTables.slice(0, 4).map((sug, idx) => (
                        <button
                          key={sug.id}
                          type="button"
                          onClick={() => {
                            setSelectedTableId(sug.id);
                            setCapacityNotice(null);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                            selectedTableId === sug.id
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                              : 'bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-50'
                          }`}
                        >
                          <span>{sug.tableName}</span>
                          <span className={`text-[10px] ${selectedTableId === sug.id ? 'text-emerald-100' : 'text-emerald-700'}`}>
                            ({sug.capacity} chairs{idx === 0 ? ' · Best Match' : ''})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    You can&apos;t book for {guestCount} guests at this time — no table with {guestCount}+ chairs is available.
                  </p>
                )}
              </div>

              {capacityNotice && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                  <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{capacityNotice}</span>
                </div>
              )}

              {/* Table Selection (Undersized tables hidden) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-stone-700">
                    Select Dining Table ({eligibleCapacityTables.length} matching {guestCount}+ chairs)
                  </label>
                  {hiddenSmallerTables.length > 0 && (
                    <span className="text-[11px] font-semibold text-rose-700">
                      {hiddenSmallerTables.length} smaller table{hiddenSmallerTables.length > 1 ? 's' : ''} (&lt;{guestCount} chairs) hidden — you can&apos;t book smaller tables
                    </span>
                  )}
                </div>

                {eligibleCapacityTables.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold text-center">
                    You can&apos;t book — no table has {guestCount} or more chairs. Please select fewer guests.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      disabled={noSuitableTablesAvailable}
                      onClick={() => {
                        setSelectedTableId('');
                        setCapacityNotice(null);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                        noSuitableTablesAvailable
                          ? 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed opacity-70'
                          : selectedTableId === ''
                          ? 'bg-amber-50 border-amber-400 text-amber-950 ring-2 ring-amber-200 cursor-pointer'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer'
                      }`}
                    >
                      <div>Auto-Assign Table</div>
                      <div className="text-[10px] text-stone-400 font-normal">
                        {suggestedTables[0] ? `Assigns ${suggestedTables[0].tableName} (${suggestedTables[0].capacity} chairs)` : 'No matching table free'}
                      </div>
                    </button>

                    {eligibleCapacityTables.map((t) => {
                      const avail = availabilityByTableId.get(t.id);
                      const isBooked = avail ? !avail.isAvailable : false;
                      const isBestMatch = suggestedTables[0]?.id === t.id && !isBooked;

                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={isBooked}
                          onClick={() => {
                            if (!isBooked) {
                              setSelectedTableId(t.id);
                              setCapacityNotice(null);
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                            isBooked
                              ? 'bg-rose-50/70 border-rose-200 text-rose-400 cursor-not-allowed opacity-75'
                              : selectedTableId === t.id
                              ? 'bg-amber-50 border-amber-400 text-amber-950 ring-2 ring-amber-200 cursor-pointer'
                              : isBestMatch
                              ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 hover:bg-emerald-50 cursor-pointer'
                              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1">
                            {isBooked && <Ban className="w-3 h-3 text-rose-500 shrink-0" />}
                            <span>{t.tableName}</span>
                          </div>
                          <div
                            className={`text-[10px] font-medium mt-0.5 ${
                              isBooked
                                ? 'text-rose-600 font-semibold'
                                : isBestMatch
                                ? 'text-emerald-700 font-semibold'
                                : 'text-stone-500 font-normal'
                            }`}
                          >
                            {isBooked
                              ? 'Not Available (Booked 1h)'
                              : isBestMatch
                              ? `${t.capacity} chairs · Recommended`
                              : `${t.capacity} chairs`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Food Preorder Toggle & Food Selection */}
            <div className="pt-2 border-t border-stone-150 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                    <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" /> 2. Preorder Food (Optional)
                  </h4>
                  <p className="text-[11px] text-stone-500">
                    Have your dishes queued in kitchen so they are served hot as soon as you sit down.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPreorderingFood(!isPreorderingFood)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    isPreorderingFood
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {isPreorderingFood ? 'Preorder Active' : '+ Add Food Preorder'}
                </button>
              </div>

              {isPreorderingFood && (
                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-3">
                  {/* Category Pills */}
                  <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px]">
                    {availableCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg font-bold capitalize whitespace-nowrap cursor-pointer transition-colors ${
                          activeCategory === cat
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Food items mini-grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                    {filteredFood.slice(0, 8).map((food) => {
                      const qty = preorderCart[food.id]?.quantity || 0;
                      return (
                        <div
                          key={food.id}
                          className="bg-white p-2.5 rounded-xl border border-stone-200 flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-bold text-stone-900 truncate">{food.name}</p>
                            <p className="text-[11px] text-amber-700 font-mono">Rs. {food.price.toLocaleString()}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {qty > 0 ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleRemovePreorderItem(food.id)}
                                  className="w-6 h-6 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center font-bold text-stone-700 cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-mono font-bold w-4 text-center">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAddPreorderItem(food)}
                                  className="w-6 h-6 rounded-lg bg-amber-500 hover:bg-amber-400 flex items-center justify-center font-bold text-stone-950 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddPreorderItem(food)}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-200 cursor-pointer"
                              >
                                + Add
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Selected Preorders Summary */}
                  {Object.keys(preorderCart).length > 0 && (
                    <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs font-bold">
                      <span className="text-stone-700">Preorder Subtotal ({Object.values(preorderCart).reduce((s, i) => s + i.quantity, 0)} items):</span>
                      <span className="text-amber-800 text-sm">Rs. {preorderTotal.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 3: Contact Details & Special Requests */}
            <div className="pt-2 border-t border-stone-150 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-600" /> 3. Guest Details & Special Requests
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Your Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Roshan Silva"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Phone Number (WhatsApp)</label>
                  <input
                    type="tel"
                    placeholder="e.g. 0771234567"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    onBlur={() => setPhoneTouched(true)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 ${
                      showPhoneError
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500 text-rose-900'
                        : 'border-stone-200 focus:ring-amber-500'
                    }`}
                    required
                  />
                  {showPhoneError && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">
                      Phone number is wrong. Enter a valid number (e.g. 0771234567 or +94771234567).
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Special Requests (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Window seat, anniversary, high chair for toddler..."
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Submit Bar */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-stone-150">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || noSuitableTablesAvailable}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 text-xs font-black shadow-xs flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                    <span>Confirming Table...</span>
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4 text-stone-950" />
                    <span>
                      {noSuitableTablesAvailable
                        ? `Can't Book (${guestCount} Guests)`
                        : `Confirm Table Reservation${isPreorderingFood && preorderTotal > 0 ? ` (Preorder Rs. ${preorderTotal.toLocaleString()})` : ''}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
