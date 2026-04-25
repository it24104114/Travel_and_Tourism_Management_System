import { DESTINATIONS } from '../data/destinations';

const FAQ_ANSWERS = [
    {
        test: /(visa|passport|entry|documents?)/i,
        answer: 'For most international travelers, a valid passport and visa (if required by your nationality) are needed. Check airline and embassy updates before departure.',
    },
    {
        test: /(best time|season|weather|monsoon)/i,
        answer: 'Sri Lanka has two monsoon patterns. South-west coast is best from Dec to Apr, east coast is best from May to Sep. I can suggest places based on your travel month.',
    },
    {
        test: /(budget|cost|cheap|expensive|price)/i,
        answer: 'A comfortable mid-range daily budget is usually around USD 45 to 90 per person depending on hotels and transport choices.',
    },
    {
        test: /(safety|safe|health|emergency)/i,
        answer: 'Use trusted transport, keep digital copies of documents, and carry travel insurance. For emergencies, keep local police and hospital contacts saved offline.',
    },
];

function trimMessage(value) {
    return value.trim().replace(/\s+/g, ' ');
}

function detectIntent(message) {
    const text = message.toLowerCase();

    if (/(complain|complaint|issue|problem|bad service|refund|ticket|support)/.test(text)) {
        return 'COMPLAINT';
    }
    if (/(book|booking|reservation|status|cancel|checkout|payment)/.test(text)) {
        return 'BOOKING_HELP';
    }
    if (/(guide|tour guide|local guide|driver guide)/.test(text)) {
        return 'GUIDE_SUGGESTION';
    }
    if (/(trip|recommend|mood|prefer|honeymoon|adventure|chill|relax|family|beach|culture|nature)/.test(text)) {
        return 'TRIP_RECOMMENDATION';
    }
    return 'FAQ';
}

function detectMood(message) {
    const text = message.toLowerCase();
    if (/(stress|burnout|calm|peace|relax|quiet)/.test(text)) return 'calm';
    if (/(adventure|thrill|hike|challenge|active)/.test(text)) return 'adventure';
    if (/(romantic|honeymoon|couple)/.test(text)) return 'romantic';
    if (/(family|kids|children|parents)/.test(text)) return 'family';
    return 'explore';
}

function destinationScore(destination, mood, message) {
    const text = message.toLowerCase();
    let score = 0;

    if (mood === 'calm' && /(beach|nature)/i.test(destination.badge)) score += 4;
    if (mood === 'adventure' && /(hiking|nature)/i.test(destination.badge)) score += 4;
    if (mood === 'romantic' && /(beach|cultural)/i.test(destination.badge)) score += 4;
    if (mood === 'family' && /(nature|beach|cultural)/i.test(destination.badge)) score += 3;

    if (text.includes(destination.title.toLowerCase())) score += 4;
    if (text.includes(destination.badge.toLowerCase())) score += 2;

    return score;
}

function buildRecommendationReply(message) {
    const mood = detectMood(message);
    const ranked = [...DESTINATIONS]
        .map((d) => ({ ...d, score: destinationScore(d, mood, message) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

    const intro = {
        calm: 'You sound like you need a peaceful recharge. Here are calm-friendly picks:',
        adventure: 'You seem ready for adventure. These spots match that energy:',
        romantic: 'Romantic vibe detected. These destinations are great for couples:',
        family: 'Family-friendly ideas coming up:',
        explore: 'Great choice. Here are popular destinations based on your preferences:',
    };

    const lines = ranked.map((d, i) => `${i + 1}. ${d.title} (${d.badge}) - ${d.description}`);

    return {
        intent: 'TRIP_RECOMMENDATION',
        text: `${intro[mood]}\n\n${lines.join('\n')}\n\nIf you want, I can also suggest a budget level (low, medium, premium) and trip duration.`,
        quickActions: ['Plan a 3-day trip', 'Show budget tips', 'Help me book this'],
    };
}

function buildGuideReply(message) {
    const text = message.toLowerCase();
    let focus = 'general';

    if (/(history|culture|temple|heritage)/.test(text)) focus = 'cultural';
    if (/(hike|trek|adventure|mountain)/.test(text)) focus = 'adventure';
    if (/(city|food|nightlife)/.test(text)) focus = 'city';

    return {
        intent: 'GUIDE_SUGGESTION',
        text: `I can help you find a ${focus} guide. For the best match, share: destination, language preference, and your trip dates.\n\nAfter that, open your dashboard and use Guide Services to book with confidence.`,
        quickActions: ['I need an English-speaking guide', 'Show guide booking steps', 'Guide pricing tips'],
    };
}

async function buildBookingReply(context) {
    if (!context.isAuthenticated || !context.userId) {
        return {
            intent: 'BOOKING_HELP',
            text: 'I can guide booking as a guest, but booking status and payment history need login.\n\nSteps: choose destination -> open details -> checkout -> confirm details -> place booking.',
            quickActions: ['Open destinations', 'How to pay safely?', 'How to cancel a booking?'],
        };
    }

    try {
        const bookings = await context.fetchUserBookings(context.userId);
        const total = Array.isArray(bookings) ? bookings.length : 0;
        const statusCounts = (Array.isArray(bookings) ? bookings : []).reduce((acc, b) => {
            const key = (b?.bookingStatus || 'UNKNOWN').toUpperCase();
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {});

        return {
            intent: 'BOOKING_HELP',
            text: `I found ${total} booking(s) in your account. Status summary: ${Object.entries(statusCounts).map(([k, v]) => `${k}: ${v}`).join(', ') || 'No statuses yet'}.\n\nNeed help with cancellation, rescheduling, or payment?`,
            quickActions: ['Explain cancellation', 'Payment troubleshooting', 'Contact support now'],
        };
    } catch (error) {
        return {
            intent: 'BOOKING_HELP',
            text: 'I could not load booking history right now, but I can still guide your booking process step-by-step. Please try again in a moment for live status.',
            quickActions: ['Guide me to book', 'Retry booking status', 'Talk to support'],
        };
    }
}

function inferComplaintCategory(message) {
    const text = message.toLowerCase();
    if (/(book|reservation|cancel)/.test(text)) return 'BOOKING';
    if (/(driver|ride|vehicle)/.test(text)) return 'DRIVER';
    if (/(guide|tour guide)/.test(text)) return 'GUIDE';
    if (/(pay|payment|refund|wallet|card)/.test(text)) return 'PAYMENT';
    return 'OTHER';
}

async function buildComplaintReply(message, context) {
    if (!context.isAuthenticated || !context.userId) {
        return {
            intent: 'COMPLAINT',
            text: 'I can collect your issue summary now, but creating an official complaint ticket requires login so we can track and resolve it securely.',
            quickActions: ['How to sign in?', 'Continue with general help'],
        };
    }

    const cleaned = trimMessage(message);
    const category = inferComplaintCategory(cleaned);
    const subject = cleaned.slice(0, 70);

    try {
        const ticket = await context.createComplaintTicket({
            userId: context.userId,
            subject: subject || 'Complaint raised via chatbot',
            description: cleaned,
            category,
        });

        return {
            intent: 'COMPLAINT',
            text: `Your complaint has been submitted successfully. Ticket ID: ${ticket?.ticketId || 'Generated'} and category: ${category}. Our team will follow up soon.`,
            quickActions: ['What happens next?', 'View my tickets', 'Anything else I can do?'],
        };
    } catch (error) {
        return {
            intent: 'COMPLAINT',
            text: 'I could not submit the complaint ticket right now. Please retry in a minute or use Dashboard -> Support & Complaints as a fallback.',
            quickActions: ['Retry complaint', 'Open support form'],
        };
    }
}

function buildFaqReply(message) {
    const answer = FAQ_ANSWERS.find((item) => item.test.test(message))?.answer;
    return {
        intent: 'FAQ',
        text: answer || 'I can help with travel timing, documents, safety, budgeting, trip recommendations, booking guidance, guide selection, and complaint handling. Tell me what you need.',
        quickActions: ['Best time to travel?', 'Travel budget tips', 'Need visa info'],
    };
}

export async function generateChatbotReply(message, context) {
    const cleanedMessage = trimMessage(message);
    if (!cleanedMessage) {
        return {
            intent: 'FAQ',
            text: 'Please type your question or choose one quick option so I can help you faster.',
            quickActions: ['Recommend me a trip', 'Help with booking', 'Raise a complaint'],
        };
    }

    const intent = detectIntent(cleanedMessage);

    if (intent === 'TRIP_RECOMMENDATION') return buildRecommendationReply(cleanedMessage);
    if (intent === 'GUIDE_SUGGESTION') return buildGuideReply(cleanedMessage);
    if (intent === 'BOOKING_HELP') return buildBookingReply(context);
    if (intent === 'COMPLAINT') return buildComplaintReply(cleanedMessage, context);
    return buildFaqReply(cleanedMessage);
}
