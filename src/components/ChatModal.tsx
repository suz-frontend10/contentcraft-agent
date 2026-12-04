'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Creator, UserAccount, ChatMessage } from '../types';
import { 
  X, 
  Send, 
  Sparkles, 
  CheckCheck, 
  Clock, 
  Smile, 
  Paperclip, 
  MessageSquare, 
  IndianRupee, 
  ShieldCheck, 
  Instagram,
  ExternalLink,
  ArrowLeft
} from 'lucide-react';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetCreator: Creator | null;
  creators: Creator[];
  currentUser: UserAccount | null;
  onOpenBriefBuilderWithCreator?: (creator: Creator) => void;
}

export const ChatModal: React.FC<ChatModalProps> = ({
  isOpen,
  onClose,
  targetCreator,
  creators,
  currentUser,
  onOpenBriefBuilderWithCreator,
}) => {
  const [selectedCreatorId, setSelectedCreatorId] = useState<string>(
    targetCreator ? targetCreator.id : creators[0]?.id || ''
  );
  const [mobileShowList, setMobileShowList] = useState<boolean>(!targetCreator);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Thread store by creatorId
  const [conversations, setConversations] = useState<Record<string, ChatMessage[]>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Update selected creator when targetCreator prop changes
  useEffect(() => {
    if (targetCreator) {
      setSelectedCreatorId(targetCreator.id);
      setMobileShowList(false);
    } else if (isOpen) {
      setMobileShowList(true);
    }
  }, [targetCreator, isOpen]);

  // Active selected creator object
  const activeCreator = creators.find(c => c.id === selectedCreatorId) || creators[0] || targetCreator;

  // Load persisted messages from backend when active creator changes
  useEffect(() => {
    if (!isOpen || !activeCreator) return;
    let isCancelled = false;

    const loadMessages = async () => {
      try {
        const userId = encodeURIComponent(currentUser?.id || 'user-brand-kaveri');
        const res = await fetch(`/api/messages?creatorId=${encodeURIComponent(activeCreator.id)}&userId=${userId}`);
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled && Array.isArray(data.messages)) {
            const loaded: ChatMessage[] = data.messages.map((m: any) => ({
              id: m.id,
              senderId: m.senderId,
              senderName: m.senderName,
              senderRole: m.senderRole,
              text: m.text,
              timestamp: m.timestamp,
              isCreatorReply: m.senderId === activeCreator.id,
            }));

            setConversations((prev) => ({
              ...prev,
              [activeCreator.id]: loaded,
            }));
          }
        }
      } catch (err) {
        console.warn('Could not fetch messages:', err);
      }
    };

    loadMessages();
    return () => {
      isCancelled = true;
    };
  }, [isOpen, activeCreator?.id, currentUser?.id]);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, isSending, selectedCreatorId]);

  if (!isOpen || !activeCreator) return null;

  const currentMessages = conversations[activeCreator.id] || [];
  const cleanIgHandle = (activeCreator.handle || activeCreator.name.toLowerCase().replace(/\s+/g, '')).replace(/^@/, '');
  const instagramDmUrl = `https://ig.me/m/${encodeURIComponent(cleanIgHandle)}`;

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputText;
    if (!textToSend.trim() || isSending) return;

    const trimmed = textToSend.trim();
    const optimisticMsg: ChatMessage = {
      id: `msg-local-${Date.now()}`,
      senderId: currentUser?.id || 'user-brand-kaveri',
      senderName: currentUser?.name || 'Brand Partner',
      senderRole: currentUser?.role || 'brand',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setConversations((prev) => ({
      ...prev,
      [activeCreator.id]: [...(prev[activeCreator.id] || []), optimisticMsg],
    }));
    setInputText('');
    setIsSending(true);

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: activeCreator.id,
          userId: currentUser?.id || 'user-brand-kaveri',
          senderId: currentUser?.id || 'user-brand-kaveri',
          senderName: currentUser?.name || 'Brand Partner',
          senderRole: currentUser?.role || 'brand',
          text: trimmed,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.message) {
          setConversations((prev) => ({
            ...prev,
            [activeCreator.id]: (prev[activeCreator.id] || []).map((m) =>
              m.id === optimisticMsg.id ? { ...m, id: data.message.id, timestamp: data.message.timestamp } : m
            ),
          }));
        }
      }
    } catch (err) {
      console.warn('Message persistence warning:', err);
    } finally {
      setIsSending(false);
    }
  };

  const QUICK_PROMPTS = [
    `Are you available for a campaign this week?`,
    `What are your rates for ${activeCreator.tools[0] || 'Instagram Reels'}?`,
    `Do you offer 30-day Paid Partnership whitelisting?`,
    `Can we share our campaign brief & moodboard?`
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in">
      <div 
        className="w-full max-w-4xl h-[92dvh] sm:h-[85vh] sm:max-h-[700px] rounded-t-2xl sm:rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col md:flex-row overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Left Sidebar: Creator Conversations List */}
        <div className={`${mobileShowList ? 'flex flex-1 min-h-0' : 'hidden'} md:flex md:flex-initial w-full md:w-80 border-b md:border-b-0 md:border-r border-zinc-850 bg-zinc-900/60 flex-col shrink-0`}>
          <div className="p-3.5 sm:p-4 border-b border-zinc-850 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-4 h-4 text-zinc-300 shrink-0" />
              <h2 className="text-sm font-semibold text-white truncate">Direct Messaging</h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded-full whitespace-nowrap">
                Client ⇄ Creator
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close messaging"
                className="md:hidden w-9 h-9 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Creators List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
            {creators.map((c) => {
              const isSelected = c.id === selectedCreatorId;
              const hasMessages = conversations[c.id]?.length || 0;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedCreatorId(c.id);
                    setMobileShowList(false);
                  }}
                  className={`w-full p-2.5 min-h-[56px] rounded-xl text-left transition-all flex items-center gap-3 ${
                    isSelected
                      ? 'bg-zinc-800 text-white border border-zinc-700/80 shadow-sm'
                      : 'hover:bg-zinc-850/60 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={c.avatar}
                      alt={c.name}
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700 bg-zinc-900"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-zinc-950" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white truncate">
                        {c.name}
                      </span>
                      {hasMessages > 1 && (
                        <span className="text-[10px] text-zinc-500">Active</span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {c.specialization}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 text-[10px] font-mono text-zinc-500">
                      <span>₹{c.hourlyRate.toLocaleString('en-IN')}/hr</span>
                      <span>•</span>
                      <span>{c.tools.slice(0, 2).join(', ')}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-3 border-t border-zinc-850 text-[11px] text-zinc-500 flex items-center justify-between bg-zinc-950/40 font-mono">
            <span>Secure Indian Rupee Escrow</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>

        {/* Right Main Chat Thread Area */}
        <div className={`${mobileShowList ? 'hidden' : 'flex'} md:flex flex-1 flex-col bg-zinc-950 min-w-0 min-h-0`}>
          
          {/* Active Creator Header */}
          <div className="p-3 sm:p-4 border-b border-zinc-850 flex items-center justify-between gap-2 bg-zinc-900/40 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileShowList(true)}
                aria-label="Back to creators list"
                className="md:hidden w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="relative shrink-0">
                <img
                  src={activeCreator.avatar}
                  alt={activeCreator.name}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-zinc-700 bg-zinc-900"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-zinc-950" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white truncate">
                    {activeCreator.name}
                  </h3>
                  <span className="hidden sm:inline-flex text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 whitespace-nowrap">
                    Instagram Creator
                  </span>
                </div>
                <div className="text-xs text-zinc-400 flex items-center gap-1.5 truncate">
                  <span className="truncate">{activeCreator.specialization}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="hidden sm:inline font-mono text-[11px]">{activeCreator.handle}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <a
                href={instagramDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] sm:min-h-0 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-medium text-white transition-colors whitespace-nowrap"
                title={`Open @${cleanIgHandle} on Instagram`}
              >
                <Instagram className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">DM on Instagram</span>
                <span className="sm:hidden">IG DM</span>
                <ExternalLink className="w-3 h-3 opacity-80 hidden sm:inline" />
              </a>

              {onOpenBriefBuilderWithCreator && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenBriefBuilderWithCreator(activeCreator);
                    onClose();
                  }}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-xs font-medium text-zinc-200 border border-zinc-700 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Send Brief</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close messaging"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Thread Container */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 text-xs text-zinc-400 flex items-center justify-between gap-3">
              <span>
                Messages sent here are saved in your <strong className="text-zinc-200">GenCraft</strong> thread. Need to ping them directly on IG? Click <strong className="text-zinc-200">DM on Instagram</strong> above.
              </span>
            </div>

            {currentMessages.length === 0 && (
              <div className="py-10 text-center text-xs text-zinc-500">
                No messages yet with <strong className="text-zinc-300">{activeCreator.name}</strong>. Send an inquiry below or open their Instagram DM directly.
              </div>
            )}

            {currentMessages.map((msg) => {
              const isMe = !msg.isCreatorReply;
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMe && (
                    <img
                      src={activeCreator.avatar}
                      alt={activeCreator.name}
                      className="w-7 h-7 rounded-full object-cover border border-zinc-700 shrink-0 mt-0.5"
                    />
                  )}

                  <div
                    className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      isMe
                        ? 'bg-white text-zinc-950 font-normal shadow-sm rounded-tr-xs'
                        : 'bg-zinc-900 text-zinc-100 border border-zinc-800 rounded-tl-xs'
                    }`}
                  >
                    {!isMe && (
                      <div className="text-[11px] font-semibold text-zinc-400 mb-1 flex items-center justify-between gap-3">
                        <span>{activeCreator.name}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">{msg.timestamp}</span>
                      </div>
                    )}

                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {isMe && (
                      <div className="text-[10px] text-zinc-500 flex items-center justify-end gap-1 mt-1 font-mono">
                        <span>{msg.timestamp}</span>
                        <CheckCheck className="w-3 h-3 text-zinc-600" />
                      </div>
                    )}
                  </div>

                  {isMe && (
                    <img
                      src={currentUser?.avatar || 'https://api.dicebear.com/7.x/identicon/svg?seed=ClientUser'}
                      alt="You"
                      className="w-7 h-7 rounded-full object-cover border border-zinc-700 shrink-0 mt-0.5"
                    />
                  )}
                </div>
              );
            })}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Inquiry Chips */}
          <div className="px-4 py-2 border-t border-zinc-850/80 bg-zinc-950/60 overflow-x-auto flex items-center gap-2 no-scrollbar">
            <span className="text-[10px] uppercase font-mono text-zinc-500 shrink-0">
              Quick Inquiries:
            </span>
            {QUICK_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 text-[11px] shrink-0 transition-colors whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Input Bar */}
          <div className="p-3.5 sm:p-4 border-t border-zinc-850 bg-zinc-900/40">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`Message ${activeCreator.name} about Reels deliverables, usage rights, or dates...`}
                className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600 transition-all"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isSending}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-sm shrink-0"
              >
                <Send className="w-3.5 h-3.5 text-zinc-950" />
                <span className="hidden sm:inline">{isSending ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </div>

        </div>

      </div>
    </div>
  );
};
