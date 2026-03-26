import { useState, useEffect } from 'react';

const HOTEL_ICONS = {
    'Sigiriya': '🏯',
    'Ella': '⛰️',
    'Mirissa': '🌊',
    'Kandy': '🕌',
    'Colombo': '🏙️',
};
const getIcon = (location) => HOTEL_ICONS[location] || '🏨';

const statusStyle = (status) => {
    const s = (status || '').toUpperCase();
    if (s === 'CONFIRMED' || s === 'COMPLETED')
        return { bg: '#ecfdf5', border: '#a7f3d0', color: '#047857', label: 'Confirmed' };
    if (s === 'PENDING')
        return { bg: '#fefce8', border: '#fde68a', color: '#b45309', label: 'Pending' };
    return { bg: '#f1f5f9', border: '#e2e8f0', color: '#475569', label: status || 'Unknown' };
};

const MyBookingsPanel = ({ onNewTrip }) => {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState(null);

    useEffect(() => {
        const userId = localStorage.getItem('userId');
        const token = localStorage.getItem('token');
        if (!userId || !token) { setLoading(false); return; }

        fetch(`http://localhost:8081/api/bookings/hotel-bookings/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.ok ? res.json() : [])
            .then(data => {
                setBookings(Array.isArray(data) ? data : []);
            })
            .catch(err => console.error('Failed to fetch hotel bookings:', err))
            .finally(() => setLoading(false));
    }, []);

    if (loading) return (
        <div style={{ padding: '60px', textAlign: 'center', color: '#64748b' }}>
            <div style={{ fontSize: '2rem', marginBottom: '12px' }}>⏳</div>
            Loading your bookings...
        </div>
    );

    if (bookings.length === 0) return (
        <div>
            <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2 className="panel-title">My Bookings</h2>
                <button className="btn btn-primary btn-sm" onClick={onNewTrip}>+ New Trip</button>
            </div>
            <div className="empty-state">
                <div className="empty-icon">🧳</div>
                <p>You have no upcoming trips yet.<br />Start exploring and plan your dream Sri Lanka adventure!</p>
                <button className="btn btn-outline-dark" onClick={onNewTrip}>Explore Destinations →</button>
            </div>
        </div>
    );

    return (
        <div>
            <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2 className="panel-title">My Bookings</h2>
                <button className="btn btn-primary btn-sm" onClick={onNewTrip}>+ New Trip</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {bookings.map(b => {
                    const st = statusStyle(b.status);
                    const isOpen = expanded === b.id;
                    return (
                        <div key={b.id} style={{
                            background: '#fff', borderRadius: '16px',
                            border: '1px solid #e2e8f0', overflow: 'hidden',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.04)', transition: 'box-shadow 0.2s'
                        }}>
                            {/* Summary row */}
                            <div
                                onClick={() => setExpanded(isOpen ? null : b.id)}
                                style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', gap: '20px', cursor: 'pointer' }}
                                onMouseEnter={e => e.currentTarget.parentElement.style.boxShadow = '0 4px 16px rgba(0,0,0,0.08)'}
                                onMouseLeave={e => e.currentTarget.parentElement.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)'}
                            >
                                <div style={{
                                    width: '60px', height: '60px', borderRadius: '14px',
                                    background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '1.8rem', flexShrink: 0
                                }}>
                                    {getIcon(b.location)}
                                </div>

                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <h3 style={{ margin: '0 0 4px', fontSize: '1.05rem', color: '#0f172a', fontWeight: '600' }}>
                                        {b.hotelName}
                                    </h3>
                                    <p style={{ margin: '0 0 6px', color: '#64748b', fontSize: '0.88rem' }}>
                                        📍 {b.location}
                                        {b.nights && <span style={{ marginLeft: '12px' }}>🌙 {b.nights} Nights</span>}
                                    </p>
                                    <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                                        {b.checkIn && <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>📅 Check-in: {b.checkIn}</span>}
                                        {b.checkOut && <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>📅 Check-out: {b.checkOut}</span>}
                                        {b.paymentMethod && <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>💳 {b.paymentMethod}</span>}
                                    </div>
                                </div>

                                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                    <div style={{ fontSize: '1.25rem', fontWeight: '700', color: '#0f172a', marginBottom: '8px' }}>
                                        {b.amount === 0 ? 'Free (Points)' : `$${Number(b.amount).toFixed(2)}`}
                                    </div>
                                    <span style={{
                                        display: 'inline-block', padding: '4px 12px', borderRadius: '20px',
                                        fontSize: '0.78rem', fontWeight: '600',
                                        background: st.bg, border: `1px solid ${st.border}`, color: st.color
                                    }}>{st.label}</span>
                                    <div style={{ marginTop: '6px', fontSize: '0.72rem', color: '#cbd5e1' }}>
                                        {isOpen ? '▲ Hide details' : '▼ View details'}
                                    </div>
                                </div>
                            </div>

                            {/* Expanded detail grid */}
                            {isOpen && (
                                <div style={{
                                    borderTop: '1px solid #f1f5f9', padding: '20px 24px',
                                    background: '#f8fafc',
                                    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px'
                                }}>
                                    <Detail icon="🏨" label="Property" value={b.hotelName} />
                                    <Detail icon="📍" label="Destination" value={`${b.location}, Sri Lanka`} />
                                    {b.nights && <Detail icon="🌙" label="Duration" value={`${b.nights} nights`} />}
                                    {b.checkIn && <Detail icon="📅" label="Check-in" value={b.checkIn} />}
                                    {b.checkOut && <Detail icon="📅" label="Check-out" value={b.checkOut} />}
                                    <Detail icon="💰" label="Total Paid" value={b.amount === 0 ? 'Free (Star Points)' : `$${Number(b.amount).toFixed(2)}`} />
                                    {b.paymentMethod && <Detail icon="💳" label="Payment" value={b.paymentMethod} />}
                                    <Detail icon="✅" label="Status" value={st.label} />
                                    <Detail icon="🔖" label="Booking Ref" value={`#${b.id}`} />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <p style={{ marginTop: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                {bookings.length} booking{bookings.length !== 1 ? 's' : ''} found
                &nbsp;·&nbsp; Full receipt available in Billing &amp; Payments
            </p>
        </div>
    );
};

const Detail = ({ icon, label, value }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {icon} {label}
        </span>
        <span style={{ fontSize: '0.95rem', color: '#0f172a', fontWeight: '500' }}>{value}</span>
    </div>
);

export default MyBookingsPanel;
