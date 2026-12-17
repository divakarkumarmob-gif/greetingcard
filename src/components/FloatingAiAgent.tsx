import React, { useEffect, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  HeartHandshake,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  AiLanguage,
  CARD_AI_PERSONAS,
  REFINE_MOOD_OPTIONS,
  RefineMood,
} from '../data/aiPersonas';
import { PassportCardData } from '../types/card';
import { requestAiRefine } from '../utils/firebase';

interface FloatingAiAgentProps {
  data: PassportCardData;
  isAuthenticated: boolean;
  editorOpen?: boolean;
  onRequireAuth: (reason: string) => void;
  onChange: (next: PassportCardData) => void;
  onJumpToSpread: (spread: number, side?: 'left' | 'right') => void;
}

export const FloatingAiAgent: React.FC<FloatingAiAgentProps> = ({
  data,
  isAuthenticated,
  editorOpen = false,
  onRequireAuth,
  onChange,
  onJumpToSpread,
}) => {
  const persona = CARD_AI_PERSONAS[data.occasion];
  const isNotebook = data.occasion === 'love' || data.occasion === 'album';

  const [open, setOpen] = useState(false);
  const [rawThought, setRawThought] = useState('');
  const [mood, setMood] = useState<RefineMood>('more_romantic');
  const [intensity, setIntensity] = useState<1 | 2 | 3>(2);
  const [language, setLanguage] = useState<AiLanguage>('hinglish');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [modelUsed, setModelUsed] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState(false);
  const [targetSlot, setTargetSlot] = useState<string>(() =>
    isNotebook ? 'spread:0:right' : 'gift:secret',
  );

  // Keep target slot valid when switching occasion or adding/removing spreads
  useEffect(() => {
    if (!isNotebook) {
      if (targetSlot !== 'gift:secret' && targetSlot !== 'finale:headline') {
        setTargetSlot('gift:secret');
      }
      return;
    }
    if (targetSlot.startsWith('spread:')) {
      const idx = Number(targetSlot.split(':')[1] || 0);
      if (idx >= data.loveDetails.spreads.length) {
        setTargetSlot('spread:0:right');
      }
    }
  }, [isNotebook, data.loveDetails.spreads.length, targetSlot]);

  const runRefine = async (overrideMood?: RefineMood, overrideIntensity?: 1 | 2 | 3, usePrev = false) => {
    if (!isAuthenticated) {
      onRequireAuth('Floating AI Agent se mann ki baat likhwane ke liye login zaroori hai.');
      return;
    }
    if (!rawThought.trim()) {
      setError('Pehle apni mann ki baat (raw feeling) likhein.');
      return;
    }
    const nextMood = overrideMood ?? mood;
    const nextIntensity = overrideIntensity ?? intensity;
    if (overrideMood) setMood(overrideMood);
    if (overrideIntensity) setIntensity(overrideIntensity);

    setError('');
    setLoading(true);
    setCopied(false);
    setPasted(false);
    try {
      const res = await requestAiRefine({
        occasion: data.occasion,
        rawThought,
        mood: nextMood,
        intensity: nextIntensity,
        language,
        recipientName: data.identity.recipientName,
        senderName: data.identity.senderName,
        previousOutput: usePrev ? output : undefined,
      });
      setOutput(res.text);
      setModelUsed(res.modelUsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI agent failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handlePasteToCard = () => {
    if (!output) return;
    if (targetSlot === 'gift:secret') {
      onChange({
        ...data,
        gift: { ...data.gift, secretMessage: output },
      });
      onJumpToSpread(isNotebook ? data.loveDetails.spreads.length + 1 : 7, 'left');
    } else if (targetSlot === 'finale:headline') {
      onChange({
        ...data,
        finale: { ...data.finale, rightHeadline: output },
      });
      onJumpToSpread(6, 'right');
    } else if (targetSlot.startsWith('spread:')) {
      const [, rawIdx, side] = targetSlot.split(':');
      const idx = Number(rawIdx);
      const nextSpreads = data.loveDetails.spreads.map((sp, i) => {
        if (i !== idx) return sp;
        if (side === 'left') {
          return { ...sp, leftType: sp.leftType === 'blank' ? 'quote' : sp.leftType, leftText: output };
        }
        return { ...sp, rightText: output };
      });
      onChange({
        ...data,
        loveDetails: { ...data.loveDetails, spreads: nextSpreads },
      });
      onJumpToSpread(idx + 1, side === 'left' ? 'left' : 'right');
    }
    setPasted(true);
    window.setTimeout(() => setPasted(false), 1800);
  };

  return (
    <div className={`floating-ai-root ${editorOpen ? 'is-editor-open' : ''}`}>
      {open && (
        <section className="floating-ai-panel" aria-label="Floating Persona AI Agent">
          <header
            className="floating-ai-header"
            style={{ background: persona.accentGradient }}
          >
            <div>
              <div className="floating-ai-badge">
                <Sparkles size={11} />
                <span>{persona.badge}</span>
              </div>
              <h3 className="floating-ai-title">{persona.name}</h3>
              <p className="floating-ai-sub">{persona.tagline}</p>
            </div>
            <button
              type="button"
              className="floating-ai-close"
              onClick={() => setOpen(false)}
              aria-label="Close AI agent"
            >
              <X size={16} />
            </button>
          </header>

          <div className="floating-ai-body">
            <label className="floating-ai-label">
              Apni Mann Ki Baat Likho (Raw Thought / Draft)
            </label>
            <textarea
              className="floating-ai-textarea"
              rows={3}
              placeholder={persona.thoughtPlaceholder}
              value={rawThought}
              onChange={(e) => setRawThought(e.target.value)}
            />

            <div className="floating-ai-row">
              <div className="floating-ai-field">
                <span className="floating-ai-mini-label">Language</span>
                <select
                  className="floating-ai-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as AiLanguage)}
                >
                  <option value="hinglish">Hinglish</option>
                  <option value="english">English</option>
                  <option value="hindi">हिंदी</option>
                </select>
              </div>
              <div className="floating-ai-field">
                <span className="floating-ai-mini-label">Depth</span>
                <select
                  className="floating-ai-select"
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value) as 1 | 2 | 3)}
                >
                  <option value={1}>Short & Sweet</option>
                  <option value={2}>Heartfelt</option>
                  <option value={3}>Deep Emotional</option>
                </select>
              </div>
            </div>

            <span className="floating-ai-mini-label">Vibe / Fine-Tune Style</span>
            <div className="floating-ai-moods">
              {REFINE_MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`floating-ai-mood-pill ${mood === opt.id ? 'is-active' : ''}`}
                  onClick={() => setMood(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="floating-ai-submit"
              style={{ background: persona.accentGradient }}
              disabled={loading}
              onClick={() => runRefine()}
            >
              {loading ? <Loader2 size={15} className="spin-loader" /> : <Wand2 size={15} />}
              <span>{loading ? 'Crafting with Gemini...' : 'Likh ke Do (Generate)'}</span>
            </button>

            {error && <p className="page-ai-error">{error}</p>}

            {output && (
              <div className="floating-ai-output-card">
                <div className="floating-ai-output-head">
                  <span className="floating-ai-ready-label">Polished by {persona.name.split('•')[0].trim()}</span>
                  {modelUsed && <span className="page-ai-model-tag">{modelUsed}</span>}
                </div>
                <textarea
                  className="floating-ai-result-text"
                  rows={4}
                  value={output}
                  onChange={(e) => setOutput(e.target.value)}
                />

                <div className="floating-ai-finetune-row">
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={loading}
                    onClick={() => runRefine('more_romantic', 3, true)}
                  >
                    + More Romantic
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={loading}
                    onClick={() => runRefine('deep_emotional', 3, true)}
                  >
                    + More Emotional
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={loading}
                    onClick={() => runRefine('short_sweet', 1, true)}
                  >
                    Shorter
                  </button>
                </div>

                <div className="floating-ai-paste-row">
                  <button type="button" className="chip-btn" onClick={handleCopy}>
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copied ? 'Copied!' : 'Copy'}</span>
                  </button>

                  <select
                    className="floating-ai-target-select"
                    aria-label="Target card page"
                    value={targetSlot}
                    onChange={(e) => setTargetSlot(e.target.value)}
                  >
                    {isNotebook ? (
                      <>
                        {data.loveDetails.spreads.map((_, idx) => (
                          <React.Fragment key={idx}>
                            <option value={`spread:${idx}:right`}>
                              Page {idx + 1} (Right)
                            </option>
                            <option value={`spread:${idx}:left`}>
                              Page {idx + 1} (Left Quote/Caption)
                            </option>
                          </React.Fragment>
                        ))}
                        <option value="gift:secret">Secret Wax-Seal Letter</option>
                      </>
                    ) : (
                      <>
                        <option value="gift:secret">Secret Gift Note</option>
                        <option value="finale:headline">Finale Headline</option>
                      </>
                    )}
                  </select>

                  <button
                    type="button"
                    className="chip-btn is-paste"
                    onClick={handlePasteToCard}
                  >
                    {pasted ? <Check size={12} /> : <ClipboardPaste size={12} />}
                    <span>{pasted ? 'Pasted!' : 'Paste'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        className="floating-ai-fab"
        style={{ background: persona.accentGradient }}
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Floating AI Writing Agent"
      >
        <HeartHandshake size={17} />
        <span>{open ? 'Close AI' : persona.name.split('•')[0].trim() + ' AI'}</span>
      </button>
    </div>
  );
};
