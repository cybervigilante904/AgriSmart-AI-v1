import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Bug, CalendarDays, ChevronRight, Droplets, Image as ImageIcon, Leaf, Loader2, Menu, MessageSquare, Mic, Plus, Search, Send, Sprout, Volume2, X } from 'lucide-react';
import Markdown from 'react-markdown';
import type { FarmerProfile } from '../db';
import type { Language } from '../translations';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp?: number;
  fallback?: boolean;
  imageDataUrl?: string;
}
interface PendingChatImage {
  name: string;
  imageBase64: string;
  previewDataUrl: string;
}

interface ChatConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

async function prepareChatImage(file: File): Promise<PendingChatImage> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file to attach.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.');

  const sourceDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = sourceDataUrl;
  await image.decode();

  const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This image could not be prepared for analysis.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const imageDataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const previewScale = Math.min(1, 360 / Math.max(canvas.width, canvas.height));
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = Math.max(1, Math.round(canvas.width * previewScale));
  previewCanvas.height = Math.max(1, Math.round(canvas.height * previewScale));
  previewCanvas.getContext('2d')?.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);

  return {
    name: file.name,
    imageBase64: imageDataUrl.split(',')[1],
    previewDataUrl: previewCanvas.toDataURL('image/jpeg', 0.65)
  };
}

function formatImageAnalysis(result: unknown): string {
  if (typeof result === 'string') return result;
  if (!result || typeof result !== 'object') return 'I could not read an analysis from this photo. Please try another image.';

  const data = result as Record<string, unknown>;
  const sections: string[] = [];
  const description = data.description || data.whatIsInImage;
  const answer = data.answer || data.advice || data.analysis;
  if (typeof description === 'string') sections.push(`**What I see**\n${description}`);
  if (typeof answer === 'string') sections.push(`**About your question**\n${answer}`);
  if (Array.isArray(data.observations) && data.observations.length) sections.push(`**Observations**\n${data.observations.map(String).map(item => `- ${item}`).join('\n')}`);
  if (Array.isArray(data.recommendations) && data.recommendations.length) sections.push(`**Next steps**\n${data.recommendations.map(String).map(item => `- ${item}`).join('\n')}`);
  if (typeof data.limitations === 'string' && data.limitations) sections.push(`**Note**\n${data.limitations}`);
  return sections.join('\n\n') || JSON.stringify(result, null, 2);
}

export function AgriChat({ language, profile, accountName, onExit }: {
  language: Language;
  profile: FarmerProfile | null;
  accountName: string;
  onExit: () => void;
}) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showQuickPrompts, setShowQuickPrompts] = useState(false);
  const [showComposerMenu, setShowComposerMenu] = useState(false);
  const [pendingImage, setPendingImage] = useState<PendingChatImage | null>(null);
  const [imageError, setImageError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const storageKey = `agriSmartAdvisorChat:${profile?.accountEmail || profile?.name || 'local'}`;
  const activeConversation = conversations.find(conversation => conversation.id === activeConversationId);
  const messages = activeConversation?.messages || [];
  const farmLocation = profile?.region && profile?.country
    ? `${profile.region}, ${profile.country}`
    : profile?.country || 'General African farm context';
  const primaryCrop = profile?.mainCrops?.[0];

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatConversation[] | ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const firstItem = parsed[0] as ChatConversation | ChatMessage;
          const loaded: ChatConversation[] = 'messages' in firstItem
            ? parsed as ChatConversation[]
            : [{
              id: `chat-${Date.now()}`,
              title: (parsed as ChatMessage[]).find(message => message.role === 'user')?.content.slice(0, 48) || 'Previous chat',
              updatedAt: Date.now(),
              messages: parsed as ChatMessage[]
            }];
          setConversations(loaded);
          setActiveConversationId([...loaded].sort((a, b) => b.updatedAt - a.updatedAt)[0].id);
        }
      }
    } catch (error) {
      console.warn('Advisor chat history could not be loaded:', error);
    } finally {
      setHistoryLoaded(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!historyLoaded) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(conversations));
    } catch (error) {
      console.warn('Advisor chat history could not be saved:', error);
    }
  }, [conversations, historyLoaded, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const startNewChat = () => {
    const id = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setConversations(previous => [{ id, title: 'New chat', updatedAt: Date.now(), messages: [] }, ...previous]);
    setActiveConversationId(id);
    setInput('');
    setSearchQuery('');
    setShowQuickPrompts(false);
    setShowComposerMenu(false);
    setPendingImage(null);
    setImageError('');
  };

  const updateConversation = (conversationId: string, nextMessages: ChatMessage[]) => {
    setConversations(previous => previous.map(conversation => {
      if (conversation.id !== conversationId) return conversation;
      const firstQuestion = nextMessages.find(message => message.role === 'user')?.content;
      return {
        ...conversation,
        title: firstQuestion ? firstQuestion.slice(0, 48) : conversation.title,
        updatedAt: Date.now(),
        messages: nextMessages
      };
    }).sort((a, b) => b.updatedAt - a.updatedAt));
  };

  const handleSend = async (text: string = input) => {
    const queryText = text.trim();
    const attachedImage = pendingImage;
    if ((!queryText && !attachedImage) || loading) return;
    const userQuestion = queryText || 'Describe what is in this photo and explain any relevant agricultural details.';

    let conversationId = activeConversationId;
    let previousMessages = messages;
    if (!conversationId) {
      conversationId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      previousMessages = [];
      setActiveConversationId(conversationId);
      setConversations(previous => [{ id: conversationId!, title: 'New chat', updatedAt: Date.now(), messages: [] }, ...previous]);
    }

    const currentConversationId = conversationId;
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userQuestion,
      timestamp: Date.now(),
      imageDataUrl: attachedImage?.previewDataUrl
    };
    updateConversation(currentConversationId, [...previousMessages, userMessage]);
    setInput('');
    setPendingImage(null);
    setImageError('');
    setShowQuickPrompts(false);
    setShowComposerMenu(false);
    setLoading(true);

    const addAssistantMessage = (content: string, fallback = false) => {
      const assistantMessage: ChatMessage = { id: `model-${Date.now()}`, role: 'model', content, timestamp: Date.now(), fallback };
      setConversations(previous => previous.map(conversation => conversation.id === currentConversationId
        ? { ...conversation, updatedAt: Date.now(), messages: [...conversation.messages, assistantMessage] }
        : conversation).sort((a, b) => b.updatedAt - a.updatedAt));
    };

    try {
      const recentContext = previousMessages.slice(-4).map(message => `${message.role === 'user' ? 'Farmer' : 'Advisor'}: ${message.content}`).join('\n');
      const response = attachedImage
        ? await fetch('/api/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: attachedImage.imageBase64,
            mimeType: 'image/jpeg',
            prompt: `You are AgriSmart, a careful agricultural image advisor. Analyze the attached photo and answer the farmer's request in ${language}. Describe only visible details; do not claim certainty when the image is unclear. If it is a crop photo, identify visible crop or symptoms cautiously and give practical next steps. If the farmer asks about something else in the photo, answer that request directly. Return a JSON object with string fields description, answer, limitations, and array fields observations and recommendations.\n\nRecent conversation:\n${recentContext || 'No earlier messages.'}\n\nFarmer request: ${userQuestion}`
          })
        })
        : await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userQuestion,
          messages: previousMessages.map(message => ({ role: message.role, content: message.content })),
          language,
          location: farmLocation,
          requestedImage: false
        })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || 'The assistant could not analyze this request.');
      }
      const data = await response.json();
      addAssistantMessage(attachedImage
        ? formatImageAnalysis(data.data)
        : data.reply || 'Here is the agricultural advisory for your query.', data.provider === 'fallback');
    } catch (error) {
      console.warn('Chat service is unavailable:', error);
      const location = farmLocation === 'General African farm context' ? '' : ` for ${farmLocation}`;
      const fallback = attachedImage
        ? `I couldn't analyze that photo right now. Please try again in a moment, or describe what is visible and I’ll help from your description.\n\n${error instanceof Error ? error.message : ''}`
        : `I can help you think through **${queryText}**${location}. Start by checking the crop stage, recent weather, soil moisture, and the pattern of symptoms. Share the crop name and what you observe, and I’ll narrow the advice to practical next steps.`;
      addAssistantMessage(fallback, true);
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelection = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImageError('');
    try {
      setPendingImage(await prepareChatImage(file));
      setShowComposerMenu(false);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'The image could not be prepared.');
    }
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      window.alert('Speech recognition is not supported in this browser.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = language === 'English' ? 'en-US' : language === 'Swahili' ? 'sw-TZ' : 'sn-ZW';
    recognition.onresult = (event: any) => {
      setInput(current => `${current}${current ? ' ' : ''}${event.results[0][0].transcript}`);
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    setIsListening(true);
    recognition.start();
  };

  const filteredConversations = conversations
    .filter(conversation => conversation.messages.length > 0)
    .filter(conversation => {
      const query = searchQuery.trim().toLowerCase();
      return !query || conversation.title.toLowerCase().includes(query) || conversation.messages.some(message => message.content.toLowerCase().includes(query));
    });
  const suggestions = [
    'How do I spot early signs of crop pests?',
    'Help me plan fertilizer applications',
    'What should I check before planting?'
  ];

  return (
    <div className="ai-chat-shell">
      <aside className={`ai-chat-sidebar${mobileMenuOpen ? ' is-mobile-open' : ''}`}>
        <div className="ai-chat-sidebar-brand">
          <span className="ai-chat-sidebar-logo"><Sprout size={21} /></span>
          <span><strong>AgriSmart</strong><small>FIELD ADVISOR</small></span>
        </div>
        <div className="ai-chat-sidebar-top">
          <button className="ai-chat-new-button" onClick={startNewChat}><Plus size={19} /><span>New chat</span></button>
          <button className={`ai-chat-search-button${searchOpen ? ' is-active' : ''}`} onClick={() => { setSearchOpen(value => !value); setSearchQuery(''); }}><Search size={19} /><span>Search chats</span></button>
          {searchOpen && <input ref={searchInputRef} className="ai-chat-search-input" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} onKeyDown={event => event.key === 'Escape' && setSearchOpen(false)} placeholder="Search conversations" aria-label="Search conversations" />}
        </div>

        <div className="ai-chat-history">
          <div className="ai-chat-history-heading">Chats</div>
          {filteredConversations.length ? filteredConversations.map(conversation => (
            <button key={conversation.id} className={`ai-chat-history-item${conversation.id === activeConversationId ? ' is-active' : ''}`} onClick={() => { setActiveConversationId(conversation.id); setInput(''); setShowQuickPrompts(false); setMobileMenuOpen(false); }} title={conversation.title}>
              <MessageSquare size={16} /><span>{conversation.title}</span>
            </button>
          )) : <p className="ai-chat-empty-history">{searchQuery ? 'No matching chats' : 'Your conversations will appear here'}</p>}
        </div>

        <div className="ai-chat-sidebar-footer">
          <div className="ai-chat-user-avatar">{(profile?.name || 'A').slice(0, 1).toUpperCase()}</div>
          <div className="ai-chat-user-details"><span>{profile?.name || 'AgriSmart farmer'}</span><small>Farm assistant</small></div>
          <button className="ai-chat-back-button" onClick={() => { setMobileMenuOpen(false); onExit(); }} title="Back to farm dashboard" aria-label="Back to farm dashboard"><ArrowLeft size={18} /></button>
        </div>
      </aside>
      {mobileMenuOpen && <button className="ai-chat-mobile-scrim" onClick={() => setMobileMenuOpen(false)} aria-label="Close chat sidebar" />}

      <main className="ai-chat-main">
        <div className="ai-chat-topbar">
          <div className="ai-chat-brand">
            <button className="ai-chat-mobile-menu" onClick={() => setMobileMenuOpen(value => !value)} aria-label="Toggle chat sidebar"><Menu size={20} /></button>
            <div className="ai-chat-title-copy"><strong>Field advisor</strong><small>Practical guidance for your next decision</small></div>
          </div>
        </div>

        <section className={`ai-chat-conversation${messages.length === 0 ? ' is-empty' : ''}`}>
          {messages.length === 0 ? (
            <div className="ai-chat-welcome">
              <div className="ai-chat-welcome-kicker"><span /> TODAY ON YOUR FARM</div>
              <div className="ai-chat-greeting"><div className="ai-chat-greeting-mark"><Sprout size={24} /></div><div><h1>Hello there, {accountName || profile?.name || 'farmer'}</h1><p className="ai-chat-welcome-copy">What would you like to work on?</p></div></div>
              <div className="ai-chat-actions-heading"><span>START WITH A FIELD TASK</span></div>
              <div className="ai-chat-action-grid">
                <button className="ai-chat-action-card crop-check" onClick={() => handleSend(`Help me check the health of my ${primaryCrop || 'crop'}. What should I inspect first?`)}>
                  <span className="ai-chat-action-icon"><Bug size={19} /></span><span className="ai-chat-action-text"><strong>Check a crop problem</strong><small>Symptoms, pests & disease</small></span><ArrowUpRight size={16} />
                </button>
                <button className="ai-chat-action-card planting-plan" onClick={() => handleSend(`Help me plan what to plant next on my farm${primaryCrop ? `, where I grow ${primaryCrop}` : ''}. Include timing and varieties to consider.`)}>
                  <span className="ai-chat-action-icon"><CalendarDays size={19} /></span><span className="ai-chat-action-text"><strong>Plan the next planting</strong><small>Timing, crops & varieties</small></span><ArrowUpRight size={16} />
                </button>
                <button className="ai-chat-action-card soil-care" onClick={() => handleSend('How can I improve soil moisture and fertility on my farm?')}>
                  <span className="ai-chat-action-icon"><Droplets size={19} /></span><span className="ai-chat-action-text"><strong>Improve soil & water</strong><small>Moisture, fertility & care</small></span><ArrowUpRight size={16} />
                </button>
              </div>
              {showQuickPrompts && <div className="ai-chat-suggestions">{suggestions.map(suggestion => <button key={suggestion} onClick={() => handleSend(suggestion)}>{suggestion}<ChevronRight size={16} /></button>)}</div>}
            </div>
          ) : (
            <div className="ai-chat-message-list">
              <div className="ai-chat-context-label"><span>{language}</span></div>
              {messages.map(message => (
                <article key={message.id} className={`ai-chat-message ${message.role === 'user' ? 'from-user' : 'from-assistant'}`}>
                  {message.role === 'model' && <div className="ai-chat-assistant-mark"><Sprout size={16} /></div>}
                  <div className="ai-chat-message-content">
                    {message.fallback && <p className="ai-chat-fallback-note">AI provider unavailable · best-effort guidance</p>}
                    {message.imageDataUrl && <img className="ai-chat-message-image" src={message.imageDataUrl} alt="Photo attached to this question" />}
                    <div className="markdown-body"><Markdown>{message.content}</Markdown></div>
                    {message.role === 'model' && <button className="ai-chat-audio-button" onClick={() => { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(message.content)); }}><Volume2 size={14} />Read aloud</button>}
                  </div>
                </article>
              ))}
              {loading && <div className="ai-chat-thinking"><Loader2 size={17} className="animate-spin" /><span>AgriSmart is thinking…</span></div>}
              {showQuickPrompts && <div className="ai-chat-suggestions">{suggestions.map(suggestion => <button key={suggestion} onClick={() => handleSend(suggestion)}>{suggestion}<ChevronRight size={16} /></button>)}</div>}
              <div ref={messagesEndRef} />
            </div>
          )}
        </section>

        <div className="ai-chat-composer-wrap">
          <div className="ai-chat-composer">
            {pendingImage && <div className="ai-chat-pending-image"><img src={pendingImage.previewDataUrl} alt="Selected photo preview" /><div><strong>{pendingImage.name}</strong><small>Add a question or send to analyze this photo</small></div><button onClick={() => setPendingImage(null)} aria-label="Remove attached photo" title="Remove photo"><X size={16} /></button></div>}
            {imageError && <p className="ai-chat-image-error" role="alert">{imageError}</p>}
            <textarea value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); handleSend(); } }} placeholder={pendingImage ? 'Ask what you want to know about this photo…' : 'Ask about your crop, soil or next field task…'} rows={2} aria-label="Message AgriSmart AI" />
            <div className="ai-chat-composer-controls">
              <div className="ai-chat-composer-left">
                <div className="ai-chat-add-control">
                  <button className={`ai-chat-icon-button${showComposerMenu ? ' is-active' : ''}`} onClick={() => setShowComposerMenu(value => !value)} title="Add a photo or question starter" aria-label="Add a photo or question starter" aria-expanded={showComposerMenu}><Plus size={21} /></button>
                  <input ref={imageInputRef} className="ai-chat-file-input" type="file" accept="image/*" onChange={handleImageSelection} aria-label="Choose an image" />
                  {showComposerMenu && <div className="ai-chat-add-menu">
                    <button onClick={() => imageInputRef.current?.click()}><ImageIcon size={17} /><span><strong>Add a photo</strong><small>Ask about anything in the image</small></span></button>
                    <button onClick={() => { setShowQuickPrompts(value => !value); setShowComposerMenu(false); }}><Sprout size={17} /><span><strong>Question starters</strong><small>Choose a common farm task</small></span></button>
                  </div>}
                </div>
                <span className="ai-chat-model-label">Field advisor <span>· {language}</span></span>
              </div>
              <div className="ai-chat-composer-right">
                <button className={`ai-chat-icon-button${isListening ? ' is-listening' : ''}`} onClick={toggleMic} title={isListening ? 'Stop voice input' : 'Use voice input'} aria-label={isListening ? 'Stop voice input' : 'Use voice input'}><Mic size={19} /></button>
                <button className="ai-chat-send-button" onClick={() => handleSend()} disabled={(!input.trim() && !pendingImage) || loading} title={pendingImage && !input.trim() ? 'Analyze photo' : 'Send message'} aria-label={pendingImage && !input.trim() ? 'Analyze photo' : 'Send message'}>{loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={17} />}</button>
              </div>
            </div>
          </div>
          <p className="ai-chat-disclaimer">AgriSmart AI can make mistakes. Verify important farming decisions with local experts.</p>
        </div>
      </main>

      <aside className="ai-chat-farm-rail">
        <div className="ai-chat-rail-heading"><span className="ai-chat-rail-kicker">FIELD NOTES</span><h2>Farm context</h2></div>
        <div className="ai-chat-context-block">
          <span className="ai-chat-context-label-small"><Leaf size={14} /> CROPS IN YOUR PROFILE</span>
          {profile?.mainCrops?.length ? <div className="ai-chat-crop-list">{profile.mainCrops.map(crop => <span key={crop}>{crop}</span>)}</div> : <p>Add your crops in the farm dashboard to tailor advice.</p>}
        </div>
        <div className="ai-chat-context-block">
          <span className="ai-chat-context-label-small">ADVICE LANGUAGE</span>
          <strong>{language}</strong>
        </div>
        <button className="ai-chat-open-farm" onClick={onExit}>Open farm dashboard<ArrowUpRight size={16} /></button>
      </aside>

    </div>
  );
}