import React, { useState } from 'react';
import { Check, ClipboardPaste, Copy, Loader2, Sparkles, X } from 'lucide-react';
import { AiLanguage, CARD_AI_PERSONAS, SuggestMode } from '../data/aiPersonas';
import { OccasionId } from '../types/card';
import { requestAiSuggestions } from '../utils/firebase';

interface PageAiAssistantProps {
  occasion: OccasionId;
  recipientName: string;
  senderName: string;
  pageContext?: string;
  isAuthenticated: boolean;
  onRequireAuth: (reason: string) => void;
  onPaste: (text: string) => void;
  defaultMode?: SuggestMode;
}

export const PageAiAssistant: React.FC<PageAiAssistantProps> = ({
  occasion,
  recipientName,
  senderName,
  pageContext,
  isAuthenticated,
  onRequireAuth,
  onPaste,
  defaultMode,
}) => {
  const persona = CARD_AI_PERSONAS[occasion];
  const [language, setLanguage] = useState<AiLanguage>('hinglish');
  const [loadingMode, setLoadingMode] = useState<SuggestMode | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [modelUsed, setModelUsed] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [pastedIdx, setPastedIdx] = useState<number | null>(null);

  const buttons = defaultMode
    ? [
        { mode: defaultMode, label: defaultMode === 'caption' ? 'Photo Caption' : 'Suggest' },
        ...persona.quickSuggestButtons.filter((b) => b.mode !== defaultMode),
      ].slice(0, 3)
    : persona.quickSuggestButtons;

  const handleGenerate = async (mode: SuggestMode) => {
    if (!isAuthenticated) {
      onRequireAuth('AI Writing Agent use karne ke liye login zaroori hai.');
      return;
    }
    setError('');
    setLoadingMode(mode);
    setCopiedIdx(null);
    setPastedIdx(null);
    try {
      const res = await requestAiSuggestions({
        occasion,
        mode,
        language,
        recipientName,
        senderName,
        pageContext,
      });
      setSuggestions(res.suggestions);
      setModelUsed(res.modelUsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI suggestion failed.');
    } finally {
      setLoadingMode(null);
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="page-ai-box">
      <div className="page-ai-bar">
        <div className="page-ai-persona">
          <Sparkles size={12} />
          <span>{persona.name}</span>
        </div>
        <div className="page-ai-controls">
          <select
            className="page-ai-lang"
            aria-label="AI suggestion language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as AiLanguage)}
          >
            <option value="hinglish">Hinglish</option>
            <option value="english">English</option>
            <option value="hindi">हिंदी</option>
          </select>
        </div>
      </div>

      <div className="page-ai-chips">
        {buttons.map((btn) => (
          <button
            key={btn.mode}
            type="button"
            className="page-ai-chip"
            disabled={loadingMode !== null}
            onClick={() => handleGenerate(btn.mode)}
          >
            {loadingMode === btn.mode ? (
              <Loader2 size={11} className="spin-loader" />
            ) : (
              <Sparkles size={11} />
            )}
            <span>{btn.label}</span>
          </button>
        ))}
      </div>

      {error && <p className="page-ai-error">{error}</p>}

      {suggestions.length > 0 && (
        <div className="page-ai-results">
          <div className="page-ai-results-head">
            <span className="page-ai-model-tag">{modelUsed || 'gemini'}</span>
            <button
              type="button"
              className="page-ai-clear"
              onClick={() => setSuggestions([])}
              aria-label="Clear suggestions"
            >
              <X size={12} />
            </button>
          </div>
          {suggestions.map((line, i) => (
            <div key={i} className="page-ai-option">
              <p className="page-ai-option-text">{line}</p>
              <div className="page-ai-option-actions">
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => handleCopy(line, i)}
                >
                  {copiedIdx === i ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedIdx === i ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  className="chip-btn is-paste"
                  onClick={() => {
                    onPaste(line);
                    setPastedIdx(i);
                    window.setTimeout(() => setPastedIdx((p) => (p === i ? null : p)), 1800);
                  }}
                >
                  {pastedIdx === i ? <Check size={11} /> : <ClipboardPaste size={11} />}
                  <span>{pastedIdx === i ? 'Pasted!' : 'Paste'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
