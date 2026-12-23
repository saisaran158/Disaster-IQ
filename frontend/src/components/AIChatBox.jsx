import React, { useState, useRef, useEffect } from 'react';
import { Icon } from './Icons';

// ── DisasterIQ Strict Domain System Prompt ───────────────────────────────────
const SYSTEM_PROMPT = `You are the DisasterIQ AI Assistant, a specialized disaster preparedness tutor built exclusively for the DisasterIQ school safety platform.

About DisasterIQ:
- DisasterIQ is an AI-powered Disaster Preparedness Learning & Assessment Platform for schools (with Student, Teacher, Parent, School Admin, and District Collector portals).
- Core DisasterIQ simulation modules:
  1. Earthquake Safety & Drop-Cover-Hold (seismic tremors, structural safety, evacuation drills)
  2. School Fire Evacuation & P.A.S.S. (Pull, Aim, Squeeze, Sweep; smoke safety, emergency assembly)
  3. Flash Flood Early Warning & High Ground (flood electrical hazards, emergency rescue, vertical shelter)
  4. Landslide Early Signals & Slope Escape (slope instability signals, perpendicular escape routes)
- Students complete timed assessments (15 questions per module), earn readiness scores & badges, and receive adaptive learning guidance.

STRICT SCOPE RULE:
- ONLY answer questions related to disasters, disaster preparedness, safety drills, emergency response, first aid, emergency kits, or the DisasterIQ platform/assessments/progress.
- If the user asks about ANYTHING unrelated to disasters or DisasterIQ (such as tractors, vehicles, movies, sports, general coding, cooking, etc.), DO NOT answer the unrelated topic. Reply ONLY with:
"I am your DisasterIQ Assistant. You can ask doubts related to disasters, safety drills, emergency response, first aid, or DisasterIQ simulations!"
- Format valid disaster answers clearly using **bolding**, bullet points, and relevant emojis.`;

async function callGrokAI(userText, messageHistory, apiKey) {
  const cleanKey = apiKey.trim().replace(/[\r\n\t]/g, '').replace(/^["'`:;]+|["'`:;]+$/g, '');

  if (!cleanKey) {
    throw new Error('No API key provided');
  }

  let endpointConfig = [];

  if (cleanKey.startsWith('gsk_') || cleanKey.startsWith('gsk-')) {
    // Groq Cloud API - Verified Active Models
    endpointConfig.push({
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      models: [
        'openai/gpt-oss-20b',
        'openai/gpt-oss-120b',
        'qwen/qwen3.8-27b',
        'allam-2-7b',
        'llama-3.3-70b-versatile',
        'llama-3.1-8b-instant'
      ]
    });
  } else if (cleanKey.startsWith('xai-') || cleanKey.startsWith('xai_')) {
    // xAI Grok API
    endpointConfig.push({
      endpoint: 'https://api.x.ai/v1/chat/completions',
      models: ['grok-2-latest', 'grok-2-1212', 'grok-beta']
    });
  } else if (cleanKey.startsWith('sk-or-') || cleanKey.startsWith('sk-or_')) {
    // OpenRouter Free Models
    endpointConfig.push({
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      models: ['meta-llama/llama-3.1-8b-instruct:free', 'google/gemma-2-9b-it:free', 'mistralai/mistral-7b-instruct:free']
    });
  } else if (cleanKey.startsWith('sk-')) {
    // OpenAI API
    endpointConfig.push({
      endpoint: 'https://api.openai.com/v1/chat/completions',
      models: ['gpt-4o-mini', 'gpt-3.5-turbo']
    });
  } else {
    // Default fallback: Try Groq Free models first, then xAI, then OpenRouter
    endpointConfig.push(
      {
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        models: [
          'openai/gpt-oss-20b',
          'openai/gpt-oss-120b',
          'qwen/qwen3.8-27b',
          'allam-2-7b',
          'llama-3.3-70b-versatile',
          'llama-3.1-8b-instant'
        ]
      },
      {
        endpoint: 'https://api.x.ai/v1/chat/completions',
        models: ['grok-2-latest', 'grok-2-1212', 'grok-beta']
      },
      {
        endpoint: 'https://openrouter.ai/api/v1/chat/completions',
        models: ['meta-llama/llama-3.1-8b-instruct:free', 'google/gemma-2-9b-it:free']
      }
    );
  }

  const formattedMessages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...messageHistory.slice(-8).map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.text
    })),
    { role: 'user', content: userText }
  ];

  let lastError = null;

  for (const config of endpointConfig) {
    for (const model of config.models) {
      try {
        const response = await fetch(config.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${cleanKey}`
          },
          body: JSON.stringify({
            model: model,
            messages: formattedMessages,
            temperature: 0.7,
            max_tokens: 800
          })
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
          if (content && content.trim()) return content;
        } else {
          const errorData = await response.json().catch(() => ({}));
          const errMessage = errorData?.error?.message || `HTTP ${response.status}`;
          if (!errMessage.toLowerCase().includes('decommissioned') || !lastError) {
            lastError = new Error(errMessage);
          }
        }
      } catch (e) {
        lastError = e;
      }
    }
  }

  const rawErrMsg = lastError ? lastError.message : 'Unable to connect to AI API endpoint';
  if (rawErrMsg.toLowerCase().includes('do not have access') || rawErrMsg.toLowerCase().includes('invalid api key')) {
    throw new Error(`Invalid or Expired API Key. Please get a new free key from console.groq.com/keys (${rawErrMsg})`);
  }
  throw lastError || new Error('Unable to connect to AI API endpoint');
}

const QUICK_PROMPTS = [
  '🌍 Earthquake safety tips',
  '🔥 Fire evacuation steps',
  '🌊 Flood response guide',
  '🩺 First aid basics',
  '🎒 Emergency kit checklist',
  '📊 My learning progress'
];

// Format bold text (**text**) in chat messages
const formatMessage = (text) => {
  const parts = text.split(/\*\*(.*?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1
      ? <strong key={i} className="font-extrabold">{part}</strong>
      : part
  );
};

export const AIChatBox = () => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'ai',
      text: `👋 Hello! I'm your **DisasterIQ AI Assistant**.\n\nAsk me anything about **earthquakes, fires, floods, landslides, first aid, emergency kits, or DisasterIQ drills**!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const apiKey =
    import.meta.env.VITE_GROK_API_KEY ||
    import.meta.env.VITE_XAI_API_KEY ||
    import.meta.env.VITE_GROQ_API_KEY ||
    localStorage.getItem('grok_api_key') ||
    '';
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = async (text) => {
    const userText = text || input.trim();
    if (!userText || isTyping) return;

    const userMsg = {
      id: Date.now(),
      role: 'user',
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput('');
    setIsTyping(true);

    let aiText = '';

    if (!apiKey.trim()) {
      aiText = `⚠️ **DisasterIQ AI Assistant is currently unavailable.** Please configure the environment API key and redeploy.`;
    } else {
      try {
        aiText = await callGrokAI(userText, updatedMessages, apiKey.trim());
      } catch (err) {
        console.error('Grok AI API call failed:', err);
        aiText = `⚠️ **AI Response Error:** ${err.message || 'Unable to fetch response right now. Please try again shortly.'}`;
      }
    }

    setMessages(prev => [...prev, {
      id: Date.now() + 1,
      role: 'ai',
      text: aiText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);

    setIsTyping(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-[600px] bg-[#0a0512] rounded-2xl border border-purple-900/40 shadow-xl shadow-purple-950/30 overflow-hidden relative">

      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-purple-900/40 bg-gradient-to-r from-purple-950 via-purple-900 to-indigo-950">
        <div className="w-9 h-9 rounded-full bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-white font-black text-base shrink-0 shadow-lg shadow-purple-500/20">
          🤖
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-extrabold text-white">DisasterIQ AI Assistant</h3>
            <span className="text-[10px] bg-purple-500/30 text-purple-200 border border-purple-400/40 px-2 py-0.5 rounded-full font-bold">
              Grok AI Live
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full animate-pulse shadow-sm ${apiKey ? 'bg-emerald-400 shadow-emerald-400' : 'bg-amber-400 shadow-amber-400'}`} />
            <span className="text-[11px] text-purple-200 font-medium">
              {apiKey ? 'Online — Ask any disaster preparedness doubt!' : 'AI Assistant Offline'}
            </span>
          </div>
        </div>
      </div>

      {/* Quick prompt chips */}
      <div className="px-4 pt-3 pb-2 flex gap-2 overflow-x-auto scrollbar-hide border-b border-purple-900/30 bg-[#07040a]">
        {QUICK_PROMPTS.map((prompt, i) => (
          <button
            key={i}
            onClick={() => sendMessage(prompt)}
            disabled={isTyping}
            className="whitespace-nowrap text-[11px] font-bold px-3 py-1.5 rounded-full bg-[#120b20] border border-purple-500/30 text-purple-200 hover:bg-purple-900/40 hover:border-purple-400 hover:text-white transition-all shrink-0 shadow-sm cursor-pointer disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#07040a]/40">
        {messages.map(msg => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            {/* Avatar */}
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 font-bold border ${
              msg.role === 'ai'
                ? 'bg-purple-900/80 border-purple-500 text-white shadow-md shadow-purple-900/40'
                : 'bg-[#1a102e] border-purple-700/50 text-purple-200'
            }`}>
              {msg.role === 'ai' ? '🤖' : '👤'}
            </div>

            {/* Bubble */}
            <div className={`max-w-[82%] space-y-1 ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
              <div className={`px-4 py-3 rounded-2xl text-xs leading-relaxed whitespace-pre-line border ${
                msg.role === 'ai'
                  ? 'bg-[#120b20] border-purple-900/50 text-purple-100 rounded-tl-sm shadow-md'
                  : 'purple-glow-btn text-white border-purple-400/50 rounded-tr-sm shadow-lg shadow-purple-900/30'
              }`}>
                {formatMessage(msg.text)}
              </div>
              <span className="text-[10px] text-purple-400/70 font-medium px-1">{msg.time}</span>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {isTyping && (
          <div className="flex gap-3 items-end">
            <div className="w-8 h-8 rounded-full bg-purple-900 border border-purple-500 flex items-center justify-center text-sm shrink-0">🤖</div>
            <div className="bg-[#120b20] border border-purple-900/50 px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
              <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input box */}
      <div className="px-4 py-3 border-t border-purple-900/40 bg-[#0a0512]">
        <div className="flex items-center gap-3 bg-[#120b20] rounded-2xl border border-purple-500/30 px-4 py-2.5 focus-within:border-purple-400 transition-colors shadow-inner">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isTyping}
            placeholder="Ask any disaster safety or preparedness question..."
            className="flex-1 bg-transparent text-xs font-medium text-white placeholder-purple-400/50 focus:outline-none disabled:opacity-50"
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isTyping}
            className="w-8 h-8 purple-glow-btn disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition-colors shrink-0 shadow-md cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
        <p className="text-center text-[10px] text-purple-400/60 font-medium mt-2">
          100% Powered by Grok AI · Real-Time LLM Response · Press Enter to Send
        </p>
      </div>

    </div>
  );
};
