import { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

// API: physical device must use your computer's IP (same Wi‑Fi as phone).
// Run: EXPO_PUBLIC_API_URL=http://YOUR_IP:8000 npx expo start  (find IP: ipconfig getifaddr en0)
const API_BASE =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) ||
  'http://localhost:8000';
const DEFAULT_USER_ID = 1;

function getNextSevenDays() {
  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    days.push({
      key: d.toISOString().slice(0, 10),
      dayName: dayNames[d.getDay()],
      date: d.getDate(),
      month: monthNames[d.getMonth()],
      full: d,
    });
  }
  return days;
}

const DAYS = getNextSevenDays();

/** Group API available slots by date_key into array per day (same order as DAYS). */
function groupSlotsByDay(slots) {
  const byKey = {};
  slots.forEach((s) => {
    if (!byKey[s.date_key]) byKey[s.date_key] = [];
    byKey[s.date_key].push({
      id: s.id,
      restaurant_id: s.restaurant_id,
      restaurant: s.restaurant,
      address: s.address,
      area: s.area,
      time: s.time,
      party: s.party,
      date_key: s.date_key,
      day_name: s.day_name,
      date_day: s.date_day,
      month: s.month,
    });
  });
  return DAYS.map((d) => (byKey[d.key] || []).sort((a, b) => a.time.localeCompare(b.time)));
}

function ConfirmBookingView({ booking, day, onConfirm, onCancel, isBooking }) {
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const handleBook = async () => {
    if (!agreedToTerms) return;
    await onConfirm({
      ...booking,
      dateKey: day.key,
      dayName: day.dayName,
      date: day.date,
      month: day.month,
    });
    onCancel();
  };
  return (
    <View style={styles.confirmScreen}>
      <TouchableOpacity onPress={onCancel} style={styles.confirmBack}>
        <Text style={styles.confirmBackText}>Cancel</Text>
      </TouchableOpacity>
      <Text style={styles.confirmTitle}>Confirm reservation</Text>
      <View style={styles.confirmSummary}>
        <Text style={styles.confirmRestaurant}>{booking.restaurant}</Text>
        {booking.address != null && (
          <Text style={styles.confirmDetail}>{booking.address} · {booking.area}</Text>
        )}
        <Text style={styles.confirmDetail}>
          {day.dayName} {day.date} {day.month} · {booking.time}
        </Text>
        <Text style={styles.confirmDetail}>Table for {booking.party}</Text>
      </View>
      <TouchableOpacity
        style={[styles.termsRow, agreedToTerms && styles.termsRowChecked]}
        onPress={() => setAgreedToTerms((v) => !v)}
        activeOpacity={0.8}
      >
        <View style={[styles.checkbox, agreedToTerms && styles.checkboxChecked]} />
        <Text style={styles.termsText}>I agree to the booking terms and cancellation policy</Text>
      </TouchableOpacity>
        <TouchableOpacity
          style={[styles.bookButton, (!agreedToTerms || isBooking) && styles.bookButtonDisabled]}
          onPress={handleBook}
          disabled={!agreedToTerms || isBooking}
          activeOpacity={0.8}
        >
          <Text style={[styles.bookButtonText, (!agreedToTerms || isBooking) && styles.bookButtonTextDisabled]}>
            {isBooking ? 'Booking…' : 'Book'}
          </Text>
        </TouchableOpacity>
    </View>
  );
}

function UpcomingBookingsView({ upcomingReservations }) {
  return (
    <>
      <View style={styles.header}>
        <Text style={styles.logo}>SupperClub</Text>
        <Text style={styles.sub}>Upcoming bookings</Text>
      </View>
      {upcomingReservations.length === 0 ? (
        <Text style={styles.emptyState}>No upcoming reservations</Text>
      ) : (
        <>
          <Text style={styles.sectionLabel}>Your reservations</Text>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {upcomingReservations.map((u) => (
              <View key={u.id} style={styles.upcomingCard}>
                <Text style={styles.restaurantName}>{u.restaurant}</Text>
                {u.address != null && (
                  <Text style={styles.address}>{u.address} · {u.area}</Text>
                )}
                <Text style={styles.time}>
                  {u.dayName} {u.date} {u.month} · {u.time}
                </Text>
                <Text style={styles.party}>Table for {u.party}</Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </>
  );
}

function NewBookingsView({ reservationsByDay, addUpcomingReservation, isBooking }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [confirming, setConfirming] = useState(null);
  const day = DAYS[selectedIndex];
  const available = reservationsByDay[selectedIndex] || [];

  if (confirming) {
    return (
      <ConfirmBookingView
        booking={confirming.booking}
        day={confirming.day}
        onConfirm={addUpcomingReservation}
        onCancel={() => setConfirming(null)}
        isBooking={isBooking}
      />
    );
  }

  return (
    <>
      <View style={styles.header}>
        <Text style={styles.logo}>SupperClub</Text>
        <Text style={styles.sub}>New bookings</Text>
      </View>
      <Text style={styles.sectionLabel}>Next 7 days</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.daysScroll}
        style={styles.daysScrollView}
      >
        {DAYS.map((day, i) => {
          const isSelected = i === selectedIndex;
          return (
            <TouchableOpacity
              key={day.key}
              style={[styles.dayPill, isSelected && styles.dayPillSelected]}
              onPress={() => setSelectedIndex(i)}
              activeOpacity={0.8}
            >
              <Text style={[styles.dayName, isSelected && styles.dayPillTextSelected]}>
                {day.dayName}
              </Text>
              <Text style={[styles.dayDate, isSelected && styles.dayPillTextSelected]}>
                {day.date} {day.month}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <Text style={styles.sectionLabel}>Available</Text>
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {available.map((r) => (
          <TouchableOpacity
            key={r.id}
            style={styles.card}
            onPress={() => setConfirming({ booking: r, day })}
            activeOpacity={0.8}
          >
            <View style={styles.cardMain}>
              <Text style={styles.restaurantName}>{r.restaurant}</Text>
              {r.address != null && (
                <Text style={styles.address}>{r.address} · {r.area}</Text>
              )}
              <Text style={styles.time}>{r.time}</Text>
            </View>
            <Text style={styles.party}>Table for {r.party}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </>
  );
}

const CONFIRMATION_PLACEHOLDER = 'e.g. Accept your invite for Ochi Restaurant on Monday 18 May at 20:45';
const URL_PLACEHOLDER = 'https://www.opentable.com/book/view?rid=...';
const DATE_PLACEHOLDER = 'YYYY-MM-DD (e.g. 2025-05-18)';

function todayKey() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function SubmitToMarketView({ marketListings, onAddListing, isSubmitting }) {
  const [confirmationText, setConfirmationText] = useState('');
  const [url, setUrl] = useState('');
  const [bookingDate, setBookingDate] = useState('');

  const handleSubmit = async () => {
    Keyboard.dismiss();
    const title = confirmationText.trim();
    const link = url.trim();
    const date = bookingDate.trim();
    if (!title || !link || !date) return;
    await onAddListing({ title, url: link, bookingDate: date });
    setConfirmationText('');
    setUrl('');
    setBookingDate('');
  };

  const canSubmit =
    confirmationText.trim().length > 0 &&
    url.trim().length > 0 &&
    bookingDate.trim().length > 0 &&
    !isSubmitting;

  return (
    <>
      <View style={styles.header}>
        <Text style={styles.logo}>SupperClub</Text>
        <Text style={styles.sub}>Submit to market</Text>
      </View>
      <Text style={styles.sectionLabel}>Share your booking</Text>
      <Text style={styles.submitIntro}>
        Paste your booking confirmation and link to offer it to the market.
      </Text>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.submitForm}
      >
        <Text style={styles.inputLabel}>Booking confirmation</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          placeholder={CONFIRMATION_PLACEHOLDER}
          placeholderTextColor="#999"
          value={confirmationText}
          onChangeText={setConfirmationText}
          multiline
          numberOfLines={2}
        />
        <Text style={styles.inputLabel}>Confirmation URL</Text>
        <TextInput
          style={styles.input}
          placeholder={URL_PLACEHOLDER}
          placeholderTextColor="#999"
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Text style={styles.inputLabel}>Booking date</Text>
        <TextInput
          style={styles.input}
          placeholder={DATE_PLACEHOLDER}
          placeholderTextColor="#999"
          value={bookingDate}
          onChangeText={setBookingDate}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={[styles.submitMarketButton, !canSubmit && styles.submitMarketButtonDisabled]}
          onPress={handleSubmit}
          disabled={!canSubmit}
          activeOpacity={0.8}
        >
          <Text style={[styles.submitMarketButtonText, !canSubmit && styles.submitMarketButtonTextDisabled]}>
            {isSubmitting ? 'Submitting…' : 'Submit to market'}
          </Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
      {marketListings.length > 0 && (
        <>
          <Text style={[styles.sectionLabel, styles.listedLabel]}>Your listed bookings</Text>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {marketListings.map((listing) => (
              <View key={listing.id} style={styles.listedCard}>
                <Text style={styles.listedTitle}>{listing.title}</Text>
                {(listing.bookingDate ?? listing.booking_date) != null && (
                  <Text style={styles.listedDate}>{listing.bookingDate ?? listing.booking_date}</Text>
                )}
                <Text style={styles.listedUrl} numberOfLines={1}>{listing.url}</Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </>
  );
}

function ProfileView({ profile, marketListings }) {
  const today = todayKey();
  const live = marketListings.filter((l) => (l.bookingDate || l.booking_date || '') >= today);
  const expired = marketListings.filter((l) => (l.bookingDate || l.booking_date || '') < today);

  return (
    <View style={styles.profileContainer}>
      <ScrollView style={styles.profileScroll} contentContainerStyle={styles.profileScrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.logo}>SupperClub</Text>
          <Text style={styles.sub}>Profile</Text>
        </View>
        <View style={styles.profileCard}>
          <Text style={styles.profileLabel}>Name</Text>
          <Text style={styles.profileValue}>{profile?.name ?? '—'}</Text>
        </View>
        <View style={styles.profileCard}>
          <Text style={styles.profileLabel}>Credits</Text>
          <Text style={styles.profileValue}>{profile?.credits ?? '—'}</Text>
        </View>
        <Text style={styles.sectionLabel}>Submitted bookings</Text>
        <Text style={styles.profileSubsection}>Live</Text>
        {live.length === 0 ? (
          <Text style={styles.emptyState}>No live listings</Text>
        ) : (
          live.map((listing) => (
            <View key={listing.id} style={styles.submittedCard}>
              <Text style={styles.listedTitle}>{listing.title}</Text>
              {(listing.bookingDate ?? listing.booking_date) != null && (
                <Text style={styles.listedDate}>{listing.bookingDate ?? listing.booking_date}</Text>
              )}
              <Text style={styles.listedUrl} numberOfLines={1}>{listing.url}</Text>
            </View>
          ))
        )}
        <Text style={[styles.profileSubsection, styles.profileSubsectionExpired]}>Expired</Text>
        {expired.length === 0 ? (
          <Text style={styles.emptyState}>No expired listings</Text>
        ) : (
          expired.map((listing) => (
            <View key={listing.id} style={styles.submittedCardExpired}>
              <Text style={styles.listedTitleExpired}>{listing.title}</Text>
              {(listing.bookingDate ?? listing.booking_date) != null && (
                <Text style={styles.listedDateExpired}>{listing.bookingDate ?? listing.booking_date}</Text>
              )}
              <Text style={styles.listedUrlExpired} numberOfLines={1}>{listing.url}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

export default function App() {
  const [tab, setTab] = useState('upcoming');
  const [profile, setProfile] = useState(null);
  const [upcomingReservations, setUpcomingReservations] = useState([]);
  const [marketListings, setMarketListings] = useState([]);
  const [reservationsByDay, setReservationsByDay] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isBooking, setIsBooking] = useState(false);
  const [isSubmittingListing, setIsSubmittingListing] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/users/${DEFAULT_USER_ID}`);
      if (!r.ok) throw new Error(r.statusText);
      const data = await r.json();
      setProfile(data);
    } catch (e) {
      setError(e.message || 'Failed to load profile');
    }
  }, []);

  const fetchUpcoming = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/reservations/upcoming?user_id=${DEFAULT_USER_ID}`);
      if (!r.ok) throw new Error(r.statusText);
      const data = await r.json();
      setUpcomingReservations(
        data.map((u) => ({
          id: u.id,
          restaurant: u.restaurant_name,
          address: u.address,
          area: u.area,
          time: u.time_slot,
          party: u.party_size,
          dayName: u.day_name,
          date: u.date_day,
          month: u.month,
        }))
      );
    } catch (e) {
      setError(e.message || 'Failed to load reservations');
    }
  }, []);

  const fetchMarketListings = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/market-listings?user_id=${DEFAULT_USER_ID}`);
      if (!r.ok) throw new Error(r.statusText);
      const data = await r.json();
      setMarketListings(data.map((l) => ({ ...l, bookingDate: l.booking_date })));
    } catch (e) {
      setError(e.message || 'Failed to load market listings');
    }
  }, []);

  const fetchAvailableSlots = useCallback(async () => {
    try {
      const r = await fetch(
        `${API_BASE}/reservations/available?user_id=${DEFAULT_USER_ID}&days=7`
      );
      if (!r.ok) throw new Error(r.statusText);
      const data = await r.json();
      setReservationsByDay(groupSlotsByDay(data));
    } catch (e) {
      setError(e.message || 'Failed to load available slots');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    (async () => {
      setLoading(true);
      await Promise.all([
        fetchProfile(),
        fetchUpcoming(),
        fetchMarketListings(),
        fetchAvailableSlots(),
      ]);
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [fetchProfile, fetchUpcoming, fetchMarketListings, fetchAvailableSlots]);

  const addUpcomingReservation = useCallback(
    async (booking) => {
      setIsBooking(true);
      setError(null);
      try {
        const r = await fetch(`${API_BASE}/reservations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: DEFAULT_USER_ID,
            restaurant_id: booking.restaurant_id,
            reservation_date: booking.dateKey,
            time_slot: booking.time,
            party_size: booking.party,
          }),
        });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.detail || r.statusText);
        }
        await Promise.all([fetchUpcoming(), fetchAvailableSlots()]);
      } catch (e) {
        setError(e.message || 'Booking failed');
      } finally {
        setIsBooking(false);
      }
    },
    [fetchUpcoming, fetchAvailableSlots]
  );

  const addMarketListing = useCallback(
    async ({ title, url, bookingDate }) => {
      setIsSubmittingListing(true);
      setError(null);
      try {
        const r = await fetch(`${API_BASE}/market-listings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: DEFAULT_USER_ID,
            title,
            url,
            booking_date: bookingDate,
          }),
        });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.detail || r.statusText);
        }
        await fetchMarketListings();
      } catch (e) {
        setError(e.message || 'Submit failed');
      } finally {
        setIsSubmittingListing(false);
      }
    },
    [fetchMarketListings]
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={[styles.container, styles.loadingContainer]}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      {error != null && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      <View style={styles.container}>
        <View style={styles.content}>
          {tab === 'upcoming' && <UpcomingBookingsView upcomingReservations={upcomingReservations} />}
          {tab === 'new' && (
            <NewBookingsView
              reservationsByDay={reservationsByDay}
              addUpcomingReservation={addUpcomingReservation}
              isBooking={isBooking}
            />
          )}
          {tab === 'market' && (
            <SubmitToMarketView
              marketListings={marketListings}
              onAddListing={addMarketListing}
              isSubmitting={isSubmittingListing}
            />
          )}
          {tab === 'profile' && (
            <ProfileView profile={profile} marketListings={marketListings} />
          )}
        </View>
        <View style={styles.ribbon}>
          <TouchableOpacity
            style={[styles.ribbonItem, tab === 'upcoming' && styles.ribbonItemActive]}
            onPress={() => setTab('upcoming')}
            activeOpacity={0.8}
          >
            <Text style={[styles.ribbonText, tab === 'upcoming' && styles.ribbonTextActive]}>
              Upcoming
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.ribbonItem, tab === 'new' && styles.ribbonItemActive]}
            onPress={() => setTab('new')}
            activeOpacity={0.8}
          >
            <Text style={[styles.ribbonText, tab === 'new' && styles.ribbonTextActive]}>
              New
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.ribbonItem, tab === 'market' && styles.ribbonItemActive]}
            onPress={() => setTab('market')}
            activeOpacity={0.8}
          >
            <Text style={[styles.ribbonText, tab === 'market' && styles.ribbonTextActive]}>
              To market
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.ribbonItem, tab === 'profile' && styles.ribbonItemActive]}
            onPress={() => setTab('profile')}
            activeOpacity={0.8}
          >
            <Text style={[styles.ribbonText, tab === 'profile' && styles.ribbonTextActive]}>
              Profile
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    color: '#666',
  },
  errorBanner: {
    backgroundColor: '#fee',
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
  errorText: {
    fontSize: 13,
    color: '#c00',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  ribbon: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#fff',
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 8,
  },
  ribbonItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 2,
  },
  ribbonItemActive: {
    borderColor: '#000',
    backgroundColor: '#000',
  },
  ribbonText: {
    fontSize: 11,
    color: '#666',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  ribbonTextActive: {
    color: '#fff',
  },
  header: {
    paddingTop: 8,
    paddingBottom: 32,
  },
  logo: {
    fontSize: 28,
    fontWeight: '300',
    color: '#000',
    letterSpacing: 4,
  },
  sub: {
    fontSize: 12,
    color: '#666',
    letterSpacing: 2,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  sectionLabel: {
    fontSize: 11,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  emptyState: {
    fontSize: 15,
    color: '#888',
    marginTop: 24,
  },
  submitIntro: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
    lineHeight: 20,
  },
  marketCard: {
    borderWidth: 1,
    borderColor: '#eee',
    padding: 20,
    marginBottom: 16,
  },
  submitMarketButton: {
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#000',
    backgroundColor: '#000',
    marginTop: 16,
  },
  submitMarketButtonDone: {
    borderColor: '#ccc',
    backgroundColor: 'transparent',
  },
  submitMarketButtonDisabled: {
    borderColor: '#ddd',
    backgroundColor: '#f5f5f5',
  },
  submitMarketButtonText: {
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: '#fff',
  },
  submitMarketButtonTextDone: {
    color: '#999',
  },
  submitMarketButtonTextDisabled: {
    color: '#999',
  },
  submitForm: {
    marginBottom: 32,
  },
  inputLabel: {
    fontSize: 11,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
    padding: 14,
    fontSize: 15,
    color: '#000',
    marginBottom: 20,
    minHeight: 44,
  },
  inputMultiline: {
    minHeight: 56,
  },
  listedLabel: {
    marginTop: 8,
  },
  listedCard: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 16,
  },
  listedTitle: {
    fontSize: 15,
    color: '#000',
    marginBottom: 4,
  },
  listedDate: {
    fontSize: 12,
    color: '#555',
    marginBottom: 4,
  },
  listedUrl: {
    fontSize: 12,
    color: '#666',
  },
  profileScroll: {
    flex: 1,
  },
  profileScrollContent: {
    paddingBottom: 48,
  },
  profileSubsection: {
    fontSize: 11,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 24,
    marginBottom: 12,
  },
  profileSubsectionExpired: {
    marginTop: 20,
  },
  submittedCard: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 16,
  },
  submittedCardExpired: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 16,
    opacity: 0.7,
  },
  listedTitleExpired: {
    fontSize: 15,
    color: '#666',
    marginBottom: 4,
  },
  listedDateExpired: {
    fontSize: 12,
    color: '#888',
    marginBottom: 4,
  },
  listedUrlExpired: {
    fontSize: 12,
    color: '#999',
  },
  daysScrollView: {
    maxHeight: 80,
    marginBottom: 32,
  },
  daysScroll: {
    paddingRight: 24,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayPill: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fafafa',
    minWidth: 88,
    alignItems: 'center',
  },
  dayPillSelected: {
    borderColor: '#000',
    backgroundColor: '#000',
  },
  dayName: {
    fontSize: 12,
    color: '#666',
    letterSpacing: 1,
  },
  dayDate: {
    fontSize: 14,
    color: '#000',
    fontWeight: '500',
    marginTop: 2,
  },
  dayPillTextSelected: {
    color: '#fff',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 48,
  },
  upcomingCard: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 16,
  },
  confirmScreen: {
    flex: 1,
    paddingTop: 8,
  },
  confirmBack: {
    marginBottom: 32,
  },
  confirmBackText: {
    fontSize: 14,
    color: '#666',
    letterSpacing: 0.5,
  },
  confirmTitle: {
    fontSize: 11,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 24,
  },
  confirmSummary: {
    borderWidth: 1,
    borderColor: '#eee',
    padding: 24,
    marginBottom: 32,
  },
  confirmRestaurant: {
    fontSize: 22,
    fontWeight: '400',
    color: '#000',
    letterSpacing: 0.5,
  },
  confirmDetail: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  termsRowChecked: {},
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderColor: '#333',
    marginRight: 14,
  },
  checkboxChecked: {
    borderColor: '#000',
    backgroundColor: '#000',
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: '#666',
  },
  bookButton: {
    paddingVertical: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#000',
    backgroundColor: '#000',
  },
  bookButtonDisabled: {
    borderColor: '#ccc',
    backgroundColor: 'transparent',
  },
  bookButtonText: {
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: '#fff',
  },
  bookButtonTextDisabled: {
    color: '#999',
  },
  card: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardMain: {
    flex: 1,
  },
  restaurantName: {
    fontSize: 17,
    fontWeight: '400',
    color: '#000',
    letterSpacing: 0.5,
  },
  address: {
    fontSize: 12,
    color: '#555',
    marginTop: 4,
  },
  time: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  party: {
    fontSize: 12,
    color: '#555',
    letterSpacing: 0.5,
  },
  profileContainer: {
    flex: 1,
  },
  profileCard: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 24,
  },
  profileLabel: {
    fontSize: 11,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  profileValue: {
    fontSize: 20,
    fontWeight: '400',
    color: '#000',
    letterSpacing: 0.5,
  },
});
