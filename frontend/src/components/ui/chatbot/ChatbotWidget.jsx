import { useEffect, useMemo, useRef, useState } from 'react';
import {
    callAIChat,
    createComplaintTicket,
    fetchUserBookings,
    getOrCreateSessionId,
    loadChatHistory,
    saveChatMessage,
} from '../../../services/chatbotApi';
import { generateChatbotReply } from '../../../services/chatbotIntentRouter';
import './ChatbotWidget.css';

// Predefined trip options
const TRIP_TYPES = [
    { icon: '🏖️', label: 'Beach', query: 'I want a relaxing beach destination' },
    { icon: '⛰️', label: 'Mountain', query: 'I love hiking and mountain scenery' },
    { icon: '🏛️', label: 'Cultural', query: 'I want to explore culture and history' },
    { icon: '🎯', label: 'Adventure', query: 'I want an adventurous trip' },
    { icon: '🦁', label: 'Wildlife', query: 'I want to see wildlife and nature' },
];

const DURATIONS = [
    { label: 'Weekend', query: '2-3 days' },
    { label: '1 Week', query: '7 days' },
    { label: '2 Weeks', query: '14 days' },
    { label: '3+ Weeks', query: 'more than 21 days' },
];

const BUDGETS = [
    { label: 'Budget', query: 'budget-friendly under $500' },
    { label: 'Mid-range', query: '$500-$1500' },
    { label: 'Luxury', query: '$1500-$3000' },
    { label: 'All-inclusive', query: 'all-inclusive luxury package' },
];

const QUICK_QUESTIONS = [
    { icon: '📋', label: 'My Bookings', query: 'What is my booking status?' },
    { icon: '🎫', label: 'Raise Ticket', query: 'I want to raise a complaint' },
    { icon: '👨‍🏫', label: 'Find Guides', query: 'Suggest me a travel guide' },
    { icon: '🌍', label: 'Tips', query: 'Give me travel tips and advice' },
];

const DEFAULT_QUICK_ACTIONS = [
    'Plan a weekend getaway',
    'Suggest budget-friendly destinations',
    'Create a 1-week itinerary',
    'Find adventure activities',
];

function normalizeIncomingMessages(history = []) {
    return history.map((item) => ({
        sender: item.sender || 'bot',
        message: item.message || '',
        intent: item.intent || 'FAQ',
        structuredData: null,
        createdAt: item.createdAt || new Date().toISOString(),
    }));
}

function formatTime(isoDate) {
    const dt = isoDate ? new Date(isoDate) : new Date();
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ── Structured-data card renderers ────────────────────────────────────────────

function ItineraryCards({ data }) {
    if (!data || !Array.isArray(data.itinerary) || data.itinerary.length === 0) return null;
    return (
        <div className="chatbot-itinerary">
            <div className="chatbot-itinerary-header">
                <strong>{data.destination}</strong>
                <span>{data.days}-day trip · est. ${data.estimated_cost_usd ?? data.budget_usd ?? '?'}</span>
            </div>
            {data.itinerary.map((day) => (
                <div key={day.day} className="chatbot-day-card">
                    <div className="chatbot-day-label">Day {day.day} — {day.title}</div>
                    <ul className="chatbot-day-schedule">
                        {day.morning && <li><span className="chatbot-day-icon">🌅</span>{day.morning}</li>}
                        {day.afternoon && <li><span className="chatbot-day-icon">☀️</span>{day.afternoon}</li>}
                        {day.evening && <li><span className="chatbot-day-icon">🌙</span>{day.evening}</li>}
                    </ul>
                    {day.estimated_day_cost != null && (
                        <span className="chatbot-day-cost">~${day.estimated_day_cost}/day</span>
                    )}
                </div>
            ))}
            {data.travel_tips && data.travel_tips.length > 0 && (
                <div className="chatbot-tips">
                    <strong>Tips:</strong> {data.travel_tips.join(' · ')}
                </div>
            )}
        </div>
    );
}

function DestinationCards({ destinations }) {
    if (!destinations || destinations.length === 0) return null;
    return (
        <div className="chatbot-card-list">
            {destinations.slice(0, 4).map((d) => (
                <div key={d.trip_id} className="chatbot-dest-card">
                    <div className="chatbot-dest-name">{d.trip_name}</div>
                    <div className="chatbot-dest-meta">
                        <span>{d.location}</span>
                        {d.price != null && <span className="chatbot-dest-price">${d.price}</span>}
                    </div>
                    {d.description && (
                        <div className="chatbot-dest-desc">
                            {d.description.length > 90
                                ? `${d.description.slice(0, 90)}…`
                                : d.description}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}

function HotelCards({ hotels }) {
    if (!hotels || hotels.length === 0) return null;
    return (
        <div className="chatbot-card-list">
            {hotels.slice(0, 3).map((h) => (
                <div key={h.package_id} className="chatbot-hotel-card">
                    <div className="chatbot-hotel-name">{h.package_name}</div>
                    {h.base_price != null && (
                        <div className="chatbot-hotel-price">${h.base_price} total</div>
                    )}
                    {h.description && (
                        <div className="chatbot-dest-desc">
                            {h.description.length > 90
                                ? `${h.description.slice(0, 90)}…`
                                : h.description}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}

function StructuredDataView({ structuredData }) {
    if (!structuredData) return null;
    if (structuredData.type === 'itinerary') {
        return <ItineraryCards data={structuredData.data} />;
    }
    if (structuredData.type === 'destinations') {
        return <DestinationCards destinations={structuredData.data} />;
    }
    if (structuredData.type === 'hotels') {
        return <HotelCards hotels={structuredData.data} />;
    }
    return null;
}

// ── Main widget ───────────────────────────────────────────────────────────────

const ChatbotWidget = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState([]);
    const [quickActions, setQuickActions] = useState(DEFAULT_QUICK_ACTIONS);
    const [conversationHistory, setConversationHistory] = useState([]);
    const [showQuickMenu, setShowQuickMenu] = useState(true);
    const messagesRef = useRef(null);

    const userIdRaw = localStorage.getItem('userId');
    const userId = userIdRaw ? Number(userIdRaw) : null;
    const isAuthenticated = Boolean(localStorage.getItem('token') && userId);
    const sessionId = useMemo(() => getOrCreateSessionId(), []);

    useEffect(() => {
        let mounted = true;

        async function hydrate() {
            try {
                const history = await loadChatHistory(sessionId, isAuthenticated ? userId : null);
                if (!mounted) return;
                const normalized = normalizeIncomingMessages(history);
                if (normalized.length > 0) {
                    setMessages(normalized);
                    // Rebuild conversationHistory from persisted messages
                    const rebuilt = normalized
                        .filter((m) => m.sender === 'user' || m.sender === 'bot')
                        .map((m) => ({
                            role: m.sender === 'user' ? 'user' : 'assistant',
                            content: m.message,
                        }))
                        .slice(-10);
                    setConversationHistory(rebuilt);
                    return;
                }
            } catch (_) { /* network unavailable */ }

            if (!mounted) return;

            const welcome = {
                sender: 'bot',
                message: 'Hi! 👋 I\'m here to help you plan the perfect trip. Whether you\'re looking for a relaxing beach escape, an adventurous mountain trek, or cultural exploration, I\'ve got you covered. Let\'s make your next journey unforgettable!',
                intent: 'WELCOME',
                structuredData: null,
                createdAt: new Date().toISOString(),
            };
            setMessages([welcome]);
            try {
                await saveChatMessage({
                    sessionId,
                    userId: isAuthenticated ? userId : null,
                    sender: 'bot',
                    intent: 'WELCOME',
                    message: welcome.message,
                });
            } catch (_) { /* non-critical */ }
        }

        hydrate();
        return () => { mounted = false; };
    }, [sessionId, isAuthenticated, userId]);

    useEffect(() => {
        if (!messagesRef.current) return;
        messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }, [messages, isOpen]);

    async function persistMessage(messageObj) {
        try {
            await saveChatMessage({
                sessionId,
                userId: isAuthenticated ? userId : null,
                sender: messageObj.sender,
                intent: messageObj.intent,
                message: messageObj.message,
            });
        } catch (_) { /* non-critical */ }
    }

    async function sendMessage(rawMessage) {
        const text = rawMessage.trim();
        if (!text || isLoading) return;

        if (text.length > 2000) {
            alert('Message is too long. Please keep it under 2000 characters.');
            return;
        }

        const userMsg = {
            sender: 'user',
            message: text,
            intent: 'USER_QUERY',
            structuredData: null,
            createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);
        void persistMessage(userMsg);

        // Snapshot of history before this turn
        const historySnapshot = conversationHistory.slice(-10);

        // ── Try AI endpoint first ──────────────────────────────────────────────
        let reply = null;
        const aiResponse = await callAIChat({
            message: text,
            sessionId,
            userId: isAuthenticated ? userId : null,
            conversationHistory: historySnapshot,
        });

        if (aiResponse && aiResponse.text) {
            reply = {
                text: aiResponse.text,
                intent: aiResponse.intent || 'FAQ',
                quickActions: aiResponse.quickActions || [],
                structuredData: aiResponse.structuredData ?? null,
            };
        }

        // ── Fallback to rule-based intent router ──────────────────────────────
        if (!reply) {
            const context = {
                isAuthenticated,
                userId,
                fetchUserBookings,
                createComplaintTicket,
            };
            const fallback = await generateChatbotReply(text, context);
            reply = {
                text: fallback.text,
                intent: fallback.intent,
                quickActions: fallback.quickActions || [],
                structuredData: null,
            };
        }

        const botMsg = {
            sender: 'bot',
            message: reply.text,
            intent: reply.intent,
            structuredData: reply.structuredData,
            createdAt: new Date().toISOString(),
        };

        // Update conversation history (user + assistant turns)
        setConversationHistory((prev) => [
            ...prev,
            { role: 'user', content: text },
            { role: 'assistant', content: reply.text },
        ].slice(-20));

        setMessages((prev) => [...prev, botMsg]);
        setQuickActions(reply.quickActions.length ? reply.quickActions : DEFAULT_QUICK_ACTIONS);
        setIsLoading(false);
        void persistMessage(botMsg);
    }

    const onSubmit = async (event) => {
        event.preventDefault();
        await sendMessage(input);
    };

    return (
        <div className="chatbot-root" aria-live="polite">
            {isOpen ? (
                <section className="chatbot-panel" aria-label="Travel planning assistant">
                    <header className="chatbot-header">
                        <div className="chatbot-header-info">
                            <h4>✈️ Trip Planner</h4>
                            <span className="chatbot-header-subtitle">Plan your perfect journey</span>
                        </div>
                        <button
                            type="button"
                            className="chatbot-close"
                            onClick={() => setIsOpen(false)}
                            aria-label="Close planner"
                        >
                            ✕
                        </button>
                    </header>

                    {showQuickMenu && messages.length === 1 ? (
                        <div className="chatbot-quick-menu">
                            <div className="chatbot-messages-mini" ref={messagesRef}>
                                {messages.map((item, idx) => (
                                    <article
                                        key={`${item.sender}-${idx}-${item.createdAt}`}
                                        className={`chatbot-bubble ${item.sender}`}
                                    >
                                        <span className="chatbot-bubble-text">{item.message}</span>
                                    </article>
                                ))}
                            </div>

                            <div className="chatbot-menu-section">
                                <div className="chatbot-menu-label">What kind of trip?</div>
                                <div className="chatbot-menu-grid">
                                    {TRIP_TYPES.map((trip) => (
                                        <button
                                            key={trip.label}
                                            className="chatbot-menu-item"
                                            onClick={() => {
                                                setShowQuickMenu(false);
                                                sendMessage(trip.query);
                                            }}
                                            disabled={isLoading}
                                        >
                                            <span className="chatbot-menu-icon">{trip.icon}</span>
                                            <span className="chatbot-menu-text">{trip.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="chatbot-menu-section">
                                <div className="chatbot-menu-label">How long?</div>
                                <div className="chatbot-menu-grid-row">
                                    {DURATIONS.map((dur) => (
                                        <button
                                            key={dur.label}
                                            className="chatbot-menu-item-small"
                                            onClick={() => {
                                                setShowQuickMenu(false);
                                                sendMessage(`I'm looking for a ${dur.query} trip`);
                                            }}
                                            disabled={isLoading}
                                        >
                                            {dur.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="chatbot-menu-section">
                                <div className="chatbot-menu-label">Budget preference?</div>
                                <div className="chatbot-menu-grid-row">
                                    {BUDGETS.map((budget) => (
                                        <button
                                            key={budget.label}
                                            className="chatbot-menu-item-small"
                                            onClick={() => {
                                                setShowQuickMenu(false);
                                                sendMessage(`Show me ${budget.query} options`);
                                            }}
                                            disabled={isLoading}
                                        >
                                            {budget.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="chatbot-menu-section">
                                <div className="chatbot-menu-label">Quick answers</div>
                                <div className="chatbot-quick-answers">
                                    {QUICK_QUESTIONS.map((q) => (
                                        <button
                                            key={q.label}
                                            className="chatbot-quick-answer-btn"
                                            onClick={() => {
                                                setShowQuickMenu(false);
                                                sendMessage(q.query);
                                            }}
                                            disabled={isLoading}
                                        >
                                            <span>{q.icon}</span> {q.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="chatbot-messages" ref={messagesRef}>
                                {messages.map((item, idx) => (
                                    <article
                                        key={`${item.sender}-${idx}-${item.createdAt}`}
                                        className={`chatbot-bubble ${item.sender}`}
                                    >
                                        <span className="chatbot-bubble-text">{item.message}</span>
                                        {item.sender === 'bot' && item.structuredData && (
                                            <StructuredDataView structuredData={item.structuredData} />
                                        )}
                                        <span className="chatbot-time">{formatTime(item.createdAt)}</span>
                                    </article>
                                ))}
                                {isLoading && (
                                    <article className="chatbot-bubble bot chatbot-bubble-loading">
                                        <span className="chatbot-typing">
                                            <span />
                                            <span />
                                            <span />
                                        </span>
                                    </article>
                                )}
                            </div>

                            <div className="chatbot-quick-actions">
                                {quickActions.slice(0, 4).map((action) => (
                                    <button
                                        key={action}
                                        type="button"
                                        className="chatbot-chip"
                                        onClick={() => sendMessage(action)}
                                        disabled={isLoading}
                                    >
                                        {action}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}

                    <div className="chatbot-input-wrap">
                        <form className="chatbot-input-form" onSubmit={onSubmit}>
                            <input
                                type="text"
                                className="chatbot-input"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Tell me about your dream trip..."
                                aria-label="Chat input"
                                disabled={isLoading}
                            />
                            <button className="chatbot-send" type="submit" disabled={isLoading} aria-label="Send message">
                                ➤
                            </button>
                        </form>
                    </div>
                </section>
            ) : (
                <button
                    type="button"
                    className="chatbot-launcher"
                    onClick={() => setIsOpen(true)}
                    aria-label="Open trip planner"
                >
                    <span className="chatbot-launcher-icon">✈️</span>
                    <span>Trip Planner</span>
                </button>
            )}
        </div>
    );
};

export default ChatbotWidget;
