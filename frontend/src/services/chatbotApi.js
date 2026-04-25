import api from '../api';

const SESSION_KEY = 'chatbotSessionId';

function generateSessionId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `session-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

export function getOrCreateSessionId() {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) {
        return existing;
    }

    const created = generateSessionId();
    localStorage.setItem(SESSION_KEY, created);
    return created;
}

export async function loadChatHistory(sessionId, userId) {
    const query = userId != null
        ? `/public/chatbot/messages?sessionId=${encodeURIComponent(sessionId)}&userId=${userId}`
        : `/public/chatbot/messages?sessionId=${encodeURIComponent(sessionId)}`;
    return api.get(query);
}

export async function saveChatMessage(payload) {
    return api.post('/public/chatbot/messages', payload);
}

export async function fetchUserBookings(userId) {
    return api.get(`/bookings/user/${userId}`);
}

export async function createComplaintTicket({ userId, subject, description, category }) {
    return api.post('/tickets', {
        userId,
        subject,
        description,
        category,
    });
}

/**
 * Call the AI travel assistant endpoint.
 * Falls through to null on network/server error so callers can fallback.
 *
 * @param {object} params
 * @param {string} params.message
 * @param {string} params.sessionId
 * @param {number|null} params.userId
 * @param {Array<{role:string,content:string}>} params.conversationHistory
 * @returns {Promise<{text:string,intent:string,structuredData:object|null,quickActions:string[]}|null>}
 */
export async function callAIChat({ message, sessionId, userId, conversationHistory = [] }) {
    try {
        const response = await api.post('/public/chatbot/ai-chat', {
            message,
            sessionId,
            userId: userId ?? null,
            conversationHistory,
        });
        return response;
    } catch (_) {
        return null;
    }
}

