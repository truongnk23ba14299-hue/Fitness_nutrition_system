import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, MessageCircle, CheckCheck, Check, RefreshCw } from 'lucide-react';
import { nutritionService } from '../../services/nutritionService';
import { getApiErrorMessage } from '../../services/api';
import Spinner from '../common/Spinner';

// Chu kỳ polling khi đang mở khung chat (ms)
export const CONSULTATION_POLL_MS = 4000;

const formatTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? time : `${time} • ${d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}`;
};

// Chữ ký để biết danh sách có thay đổi thật không (tránh re-render & nhảy cuộn mỗi lần poll)
const signatureOf = (list) =>
  list.map((m) => `${m.id}:${m.readAt ? 1 : 0}`).join('|');

/**
 * Khung chat tư vấn dinh dưỡng (polling, không dùng WebSocket).
 * - clientId: id user của học viên (bắt buộc)
 * - trainerId: chỉ cần khi học viên muốn chọn HLV cụ thể; bỏ trống = HLV phụ trách gần nhất
 * - title / subtitle: tiêu đề hiển thị trên khung chat
 */
export const ConsultationChat = ({ clientId, trainerId, title, subtitle, emptyHint, className = '' }) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const listRef = useRef(null);
  const signatureRef = useRef('');
  const inFlightRef = useRef(false);
  const stickToBottomRef = useRef(true);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const fetchMessages = useCallback(
    async ({ silent = false } = {}) => {
      if (!clientId || inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const list = await nutritionService.getMessages(clientId, trainerId);
        const sig = signatureOf(list);
        if (sig !== signatureRef.current) {
          signatureRef.current = sig;
          setMessages(list);
        }
        setError('');
        setLastSyncedAt(new Date());
      } catch (err) {
        if (!silent || err?.response) {
          setError(getApiErrorMessage(err, 'Couldn’t load messages.'));
        }
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [clientId, trainerId]
  );

  // Tải lần đầu khi đổi hội thoại
  useEffect(() => {
    signatureRef.current = '';
    stickToBottomRef.current = true;
    setMessages([]);
    setError('');
    setLoading(true);
    fetchMessages();
  }, [fetchMessages]);

  // Polling: chỉ chạy khi tab đang hiển thị; quay lại tab thì tải ngay
  useEffect(() => {
    if (!clientId) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchMessages({ silent: true });
    }, CONSULTATION_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchMessages({ silent: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [clientId, fetchMessages]);

  // Tự cuộn xuống khi có tin mới, trừ khi người dùng đang cuộn đọc tin cũ
  useEffect(() => {
    if (stickToBottomRef.current) scrollToBottom(messages.length > 0);
  }, [messages, scrollToBottom]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const sent = await nutritionService.sendMessage(clientId, content, trainerId);
      setDraft('');
      stickToBottomRef.current = true;
      setMessages((prev) => {
        const next = prev.some((m) => m.id === sent.id) ? prev : [...prev, sent];
        signatureRef.current = signatureOf(next);
        return next;
      });
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Message failed to send. Try again.'));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      handleSend(e);
    }
  };

  const partnerName = messages.find((m) => !m.mine)?.senderName;

  return (
    <div className={`bg-white rounded-3xl border border-zinc-200/80 shadow-2xs flex flex-col overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-zinc-100 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2 truncate">
            <MessageCircle className="w-4 h-4 text-brand-600 shrink-0" />
            <span className="truncate">{title || partnerName || 'Nutrition coaching'}</span>
          </h3>
          {subtitle && <p className="text-xs text-zinc-500 truncate mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => fetchMessages()}
          className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-brand-700 px-2.5 py-1.5 rounded-lg hover:bg-green-50 cursor-pointer"
          title="Reload messages"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {lastSyncedAt ? `Updated ${lastSyncedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Reload'}
          </span>
        </button>
      </div>

      {/* Messages */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="flex-1 min-h-[320px] max-h-[60vh] overflow-y-auto px-4 sm:px-5 py-4 space-y-3 bg-zinc-50/60"
      >
        {loading ? (
          <Spinner />
        ) : messages.length === 0 ? (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center gap-2 text-zinc-500">
            <MessageCircle className="w-9 h-9 text-zinc-300" />
            <p className="text-sm font-semibold text-zinc-500">No messages yet</p>
            <p className="text-xs max-w-xs">{emptyHint || 'Send your first question about your diet.'}</p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[82%] sm:max-w-[70%] ${m.mine ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                {!m.mine && (
                  <span className="text-xs font-semibold text-zinc-500 px-1">{m.senderName}</span>
                )}
                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    m.mine
                      ? 'bg-brand-500 text-ink rounded-br-md'
                      : 'bg-white text-zinc-800 border border-zinc-200/80 rounded-bl-md'
                  }`}
                >
                  {m.content}
                </div>
                <span className="text-xs text-zinc-500 px-1 flex items-center gap-1">
                  {formatTime(m.createdAt)}
                  {m.mine &&
                    (m.readAt ? (
                      <CheckCheck className="w-3 h-3 text-brand-600" aria-label="Seen" />
                    ) : (
                      <Check className="w-3 h-3" aria-label="Sent" />
                    ))}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {error && (
        <div className="px-5 py-2 text-xs text-rose-700 bg-rose-50 border-t border-rose-100">{error}</div>
      )}

      {/* Composer */}
      <form onSubmit={handleSend} className="p-3 sm:p-4 border-t border-zinc-100 flex items-end gap-2.5 bg-white">
        <textarea
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={2000}
          placeholder="Type a message... (Enter to send, Shift+Enter for a new line)"
          className="flex-1 resize-none max-h-32 bg-zinc-50 text-zinc-800 text-sm rounded-2xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="shrink-0 w-11 h-11 rounded-2xl bg-brand-500 hover:bg-brand-600 text-ink flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

export default ConsultationChat;
