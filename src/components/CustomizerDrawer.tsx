import React, { useRef, useState } from 'react';
import { Check, ImagePlus, Lock, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import {
  ALL_MONTHS,
  COVER_THEMES,
  CoverColorId,
  CoverIconType,
  LOVE_COVER_STYLES,
  LoveCoverStyleId,
  LoveLeftPageType,
  LoveSpreadItem,
  OccasionId,
  PassportCardData,
} from '../types/card';
import { OCCASION_META, DEFAULT_COMPLIMENTS, deriveInitials } from '../data/presets';
import { uploadAuthenticatedPhoto } from '../utils/firebase';
import { compressImageFile } from '../utils/image';
import { PageAiAssistant } from './PageAiAssistant';

interface CustomizerDrawerProps {
  open: boolean;
  data: PassportCardData;
  isAuthenticated: boolean;
  onRequireAuth: (reason: string) => void;
  onClose: () => void;
  onChange: (next: PassportCardData) => void;
  onSelectOccasion: (occasion: OccasionId) => void;
  onJumpToSpread: (spread: number, side?: 'left' | 'right') => void;
  onOpenShare: () => void;
}

type EditorTab = 'theme' | 'identity' | 'stats' | 'gift';

const ICONS: { id: CoverIconType; label: string }[] = [
  { id: 'spark', label: 'Spark S' },
  { id: 'cake', label: 'Cake' },
  { id: 'heart', label: 'Heart' },
  { id: 'gift', label: 'Gift Box' },
];

export const CustomizerDrawer: React.FC<CustomizerDrawerProps> = ({
  open,
  data,
  isAuthenticated,
  onRequireAuth,
  onClose,
  onChange,
  onSelectOccasion,
  onJumpToSpread,
  onOpenShare,
}) => {
  const [tab, setTab] = useState<EditorTab>('theme');
  const [photoError, setPhotoError] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [uploadTarget, setUploadTarget] = useState<{
    idx: number;
    side: 'left' | 'right' | 'sender';
  }>({
    idx: 0,
    side: 'left',
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const isAlbum = data.occasion === 'album';
  const isNotebook = data.occasion === 'love' || isAlbum;
  const activeTab: EditorTab = isNotebook && tab === 'stats' ? 'theme' : tab;

  const updateSpreadItem = (idx: number, patch: Partial<LoveSpreadItem>) => {
    const nextSpreads = data.loveDetails.spreads.map((sp, i) =>
      i === idx ? { ...sp, ...patch } : sp,
    );
    onChange({
      ...data,
      loveDetails: { ...data.loveDetails, spreads: nextSpreads },
    });
  };

  const handleAddSpread = () => {
    if (data.loveDetails.spreads.length >= 12) return;
    const nextSpreads: LoveSpreadItem[] = [
      ...data.loveDetails.spreads,
      {
        leftType: 'blank',
        leftText: '',
        leftPhoto: '',
        ...(isAlbum ? { rightPhoto: '' } : {}),
        rightText: '',
      },
    ];
    onChange({
      ...data,
      loveDetails: { ...data.loveDetails, spreads: nextSpreads },
    });
    onJumpToSpread(nextSpreads.length, 'right');
  };

  const handleRemoveSpread = (idx: number) => {
    if (data.loveDetails.spreads.length <= 1) return;
    const nextSpreads = data.loveDetails.spreads.filter((_, i) => i !== idx);
    onChange({
      ...data,
      loveDetails: { ...data.loveDetails, spreads: nextSpreads },
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!isAuthenticated) {
      onRequireAuth('Photo upload aur save karne ke liye login zaroori hai.');
      return;
    }
    if (!file) return;
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      const label =
        uploadTarget.side === 'sender'
          ? 'Sender Watermark Photo'
          : `Page ${uploadTarget.idx + 1} ${uploadTarget.side} photo`;
      const finalUrl = await uploadAuthenticatedPhoto(compressed, label);
      if (uploadTarget.side === 'sender') {
        updateLove({ senderPhoto: finalUrl });
        onJumpToSpread(1, 'right');
        return;
      }
      if (uploadTarget.side === 'right') {
        updateSpreadItem(uploadTarget.idx, { rightPhoto: finalUrl });
      } else {
        updateSpreadItem(uploadTarget.idx, { leftType: 'photo', leftPhoto: finalUrl });
      }
      onJumpToSpread(uploadTarget.idx + 1, uploadTarget.side);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Failed to load image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const applyPhotoUrl = (idx: number, side: 'left' | 'right' | 'sender', nextUrl: string) => {
    if (!isAuthenticated) {
      onRequireAuth('Photo add aur save karne ke liye login zaroori hai.');
      return;
    }
    if (side === 'sender') {
      updateLove({ senderPhoto: nextUrl });
      return;
    }
    updateSpreadItem(idx, side === 'right' ? { rightPhoto: nextUrl } : { leftPhoto: nextUrl });
  };

  const triggerPhotoPicker = (idx: number, side: 'left' | 'right' | 'sender') => {
    if (!isAuthenticated) {
      onRequireAuth('Photo upload aur save karne ke liye login zaroori hai.');
      return;
    }
    setUploadTarget({ idx, side });
    fileInputRef.current?.click();
  };

  const renderPhotoControls = (
    idx: number,
    side: 'left' | 'right' | 'sender',
    photoUrl: string,
  ) => (
    <>
      <div className="photo-upload-box">
        {photoUrl ? (
          <div className="photo-preview-row">
            <img
              src={photoUrl}
              alt={side === 'sender' ? 'Sender watermark photo' : `Page ${idx + 1} ${side} photo`}
              className="photo-thumb-preview"
            />
            <div className="photo-preview-actions">
              <button
                type="button"
                className="chip-btn"
                onClick={() => triggerPhotoPicker(idx, side)}
              >
                {isAuthenticated ? <ImagePlus size={13} /> : <Lock size={13} />} Change
              </button>
              <button
                type="button"
                className="chip-btn is-danger"
                onClick={() => applyPhotoUrl(idx, side, '')}
              >
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="photo-upload-btn"
            onClick={() => triggerPhotoPicker(idx, side)}
          >
            {isAuthenticated ? <ImagePlus size={15} /> : <Lock size={15} />}
            <span>
              {isAuthenticated
                ? side === 'sender'
                  ? 'Upload Sender Photo'
                  : 'Upload Photo'
                : side === 'sender'
                  ? 'Login to Upload Sender Photo'
                  : 'Login to Upload Photo'}
            </span>
          </button>
        )}
      </div>
      <input
        className="field-input"
        placeholder={isAuthenticated ? 'Or paste photo URL (https://...)' : 'Login required to add photo URL'}
        readOnly={!isAuthenticated}
        value={photoUrl.startsWith('data:') ? '' : photoUrl}
        onClick={() => {
          if (!isAuthenticated) {
            onRequireAuth('Photo add aur save karne ke liye login zaroori hai.');
          }
        }}
        onChange={(e) => applyPhotoUrl(idx, side, e.target.value.trim())}
      />
    </>
  );

  const updateCover = (patch: Partial<PassportCardData['cover']>) => {
    onChange({ ...data, cover: { ...data.cover, ...patch } });
  };

  const updateLove = (patch: Partial<PassportCardData['loveDetails']>) => {
    onChange({ ...data, loveDetails: { ...data.loveDetails, ...patch } });
  };

  const updateIdentity = (patch: Partial<PassportCardData['identity']>) => {
    onChange({ ...data, identity: { ...data.identity, ...patch } });
  };

  const updateHero = (patch: Partial<PassportCardData['heroStat']>) => {
    onChange({ ...data, heroStat: { ...data.heroStat, ...patch } });
  };

  const updateMarathon = (patch: Partial<PassportCardData['marathon']>) => {
    onChange({ ...data, marathon: { ...data.marathon, ...patch } });
  };

  const updateHighlights = (patch: Partial<PassportCardData['highlights']>) => {
    onChange({ ...data, highlights: { ...data.highlights, ...patch } });
  };

  const updateRhythm = (patch: Partial<PassportCardData['rhythm']>) => {
    onChange({ ...data, rhythm: { ...data.rhythm, ...patch } });
  };

  const updateFinale = (patch: Partial<PassportCardData['finale']>) => {
    onChange({ ...data, finale: { ...data.finale, ...patch } });
  };

  const updateGift = (patch: Partial<PassportCardData['gift']>) => {
    onChange({ ...data, gift: { ...data.gift, ...patch } });
  };

  const toggleMonth = (month: string) => {
    const exists = data.identity.activeMonths.includes(month);
    const nextMonths = exists
      ? data.identity.activeMonths.filter((m) => m !== month)
      : [...data.identity.activeMonths, month];
    updateIdentity({ activeMonths: nextMonths });
  };

  const handleTabClick = (nextTab: EditorTab, targetSpread: number) => {
    setTab(nextTab);
    onJumpToSpread(targetSpread);
  };

  return (
    <aside className="editor-drawer" aria-label="Customize Greeting Card">
      <div className="editor-header">
        <div>
          <div className="editor-kicker">
            {isAlbum ? 'PHOTO ALBUM STUDIO' : isNotebook ? 'LOVE LETTER STUDIO' : 'LIVE PASSPORT STUDIO'}
          </div>
          <h2 className="editor-title">Customize & Share</h2>
        </div>
        <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close editor">
          <X size={18} />
        </button>
      </div>

      <div className="editor-tabs" role="tablist">
        <button
          type="button"
          className={`editor-tab ${activeTab === 'theme' ? 'is-active' : ''}`}
          onClick={() => handleTabClick('theme', 0)}
        >
          1. Cover
        </button>
        <button
          type="button"
          className={`editor-tab ${activeTab === 'identity' ? 'is-active' : ''}`}
          onClick={() => handleTabClick('identity', 1)}
        >
          {isNotebook ? `2. Pages (${data.loveDetails.spreads.length})` : '2. People'}
        </button>
        {!isNotebook && (
          <button
            type="button"
            className={`editor-tab ${activeTab === 'stats' ? 'is-active' : ''}`}
            onClick={() => handleTabClick('stats', 2)}
          >
            3. Pages
          </button>
        )}
        <button
          type="button"
          className={`editor-tab ${activeTab === 'gift' ? 'is-active' : ''}`}
          onClick={() =>
            handleTabClick('gift', isNotebook ? data.loveDetails.spreads.length + 1 : 6)
          }
        >
          {isNotebook ? '3. Secret Note' : '4. Gift'}
        </button>
      </div>

      <div className="editor-body">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only-input"
          onChange={handlePhotoUpload}
        />
        {photoError && <p className="photo-error-text">{photoError}</p>}
        {uploadingPhoto && (
          <p className="photo-uploading-note">Uploading photo securely...</p>
        )}

        {activeTab === 'theme' && (
          <div className="editor-section">
            <label className="field-label">Occasion Template (All 5 Modes)</label>
            <div className="occasion-grid">
              {(Object.keys(OCCASION_META) as OccasionId[]).map((id) => {
                const meta = OCCASION_META[id];
                const active = data.occasion === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`occasion-card ${active ? 'is-selected' : ''}`}
                    onClick={() => onSelectOccasion(id)}
                  >
                    <div className="occ-top">
                      <span className="occ-name">{meta.label}</span>
                      {active && <Check size={14} />}
                    </div>
                    <div className="occ-badge">{meta.badge}</div>
                    <p className="occ-desc">{meta.description}</p>
                  </button>
                );
              })}
            </div>

            {isNotebook ? (
              <>
                <label className="field-label">
                  {isAlbum ? 'Album Cover Design (Options 1–4)' : 'Love Letter Cover Design (Options 1–4)'}
                </label>
                <div className="love-cover-picker">
                  {(Object.keys(LOVE_COVER_STYLES) as LoveCoverStyleId[]).map((styleId, idx) => {
                    const st = LOVE_COVER_STYLES[styleId];
                    const active = data.loveDetails.coverStyle === styleId;
                    return (
                      <button
                        key={styleId}
                        type="button"
                        className={`love-style-thumb ${active ? 'is-selected' : ''}`}
                        onClick={() => updateLove({ coverStyle: styleId })}
                      >
                        <img src={st.image} alt={st.name} />
                        <span>
                          Opt {idx + 1}: {st.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <label className="field-label">Cover Calligraphy Title</label>
                <input
                  className="field-input"
                  value={data.loveDetails.coverHeading}
                  onChange={(e) => updateLove({ coverHeading: e.target.value })}
                />

                <div className="field-grid-2">
                  <div>
                    <label className="field-label">For (Her Name on Tag)</label>
                    <input
                      className="field-input"
                      value={data.identity.recipientName}
                      onChange={(e) =>
                        updateIdentity({ recipientName: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">From (Your Name)</label>
                    <input
                      className="field-input"
                      value={data.identity.senderName}
                      onChange={(e) =>
                        updateIdentity({ senderName: e.target.value })
                      }
                    />
                  </div>
                </div>

                <label className="field-label">
                  Sender Photo (Transparent on Every Right Page)
                </label>
                {renderPhotoControls(0, 'sender', data.loveDetails.senderPhoto ?? '')}
                {data.loveDetails.senderPhoto && (
                  <div className="sender-opacity-row">
                    <span className="sender-opacity-label">
                      Watermark Visibility:{' '}
                      {Math.round((data.loveDetails.senderPhotoOpacity ?? 0.22) * 100)}%
                    </span>
                    <input
                      type="range"
                      min={8}
                      max={45}
                      value={Math.round((data.loveDetails.senderPhotoOpacity ?? 0.22) * 100)}
                      onChange={(e) =>
                        updateLove({ senderPhotoOpacity: Number(e.target.value) / 100 })
                      }
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <label className="field-label">Passport Leather Color</label>
                <div className="color-swatches">
                  {(Object.keys(COVER_THEMES) as CoverColorId[]).map((colorId) => {
                    const c = COVER_THEMES[colorId];
                    const active = data.cover.coverColor === colorId;
                    return (
                      <button
                        key={colorId}
                        type="button"
                        className={`color-swatch ${active ? 'is-selected' : ''}`}
                        style={{ backgroundColor: c.primary }}
                        onClick={() => updateCover({ coverColor: colorId })}
                        title={c.name}
                      >
                        {active && <Check size={14} color="#fff" />}
                      </button>
                    );
                  })}
                </div>

                <label className="field-label">Cover Halftone Emblem</label>
                <div className="chip-row">
                  {ICONS.map((icon) => (
                    <button
                      key={icon.id}
                      type="button"
                      className={`chip-btn ${data.cover.iconType === icon.id ? 'is-selected' : ''}`}
                      onClick={() => updateCover({ iconType: icon.id })}
                    >
                      {icon.label}
                    </button>
                  ))}
                </div>

                <div className="field-grid-2">
                  <div>
                    <label className="field-label">Top Header</label>
                    <input
                      className="field-input"
                      value={data.cover.topLabel}
                      onChange={(e) => updateCover({ topLabel: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Year / Tag</label>
                    <input
                      className="field-input"
                      value={data.cover.yearTag}
                      onChange={(e) => updateCover({ yearTag: e.target.value })}
                    />
                  </div>
                </div>

                <label className="field-label">Cover Title (use Enter for line break)</label>
                <textarea
                  className="field-textarea"
                  rows={2}
                  value={data.cover.title}
                  onChange={(e) => updateCover({ title: e.target.value })}
                />

                <label className="field-label">Cover Subtitle</label>
                <input
                  className="field-input"
                  value={data.cover.subtitle}
                  onChange={(e) => updateCover({ subtitle: e.target.value })}
                />
              </>
            )}
          </div>
        )}

        {activeTab === 'identity' && (
          <div className="editor-section">
            {isNotebook ? (
              <>
                <div className="pages-toolbar-bar">
                  <div>
                    <div className="pages-count-title">
                      {data.loveDetails.spreads.length} Inside Pages (Max 12)
                    </div>
                    <div className="pages-count-sub">
                      {isAlbum
                        ? 'Left: Blank / Quote / Hearts • Right: Top photo + lined note'
                        : 'Left: Blank / Quote / Photo • Right: Lined writing page'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="add-page-btn"
                    onClick={handleAddSpread}
                    disabled={data.loveDetails.spreads.length >= 12}
                  >
                    <Plus size={14} />
                    <span>Add Page</span>
                  </button>
                </div>

                {data.loveDetails.spreads.map((sp, idx) => (
                  <div key={idx} className="spread-editor-card">
                    <div className="spread-card-header">
                      <strong>Page {idx + 1}</strong>
                      <div className="spread-card-btns">
                        <button
                          type="button"
                          className="jump-link"
                          onClick={() => onJumpToSpread(idx + 1, 'left')}
                        >
                          Left
                        </button>
                        <button
                          type="button"
                          className="jump-link"
                          onClick={() => onJumpToSpread(idx + 1, 'right')}
                        >
                          Right
                        </button>
                        {data.loveDetails.spreads.length > 1 && (
                          <button
                            type="button"
                            className="remove-page-btn"
                            onClick={() => handleRemoveSpread(idx)}
                            title={`Remove Page ${idx + 1}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    <label className="field-label">Left Page Style</label>
                    <div className="chip-row">
                      {(
                        [
                          { id: 'blank', label: 'Blank' },
                          { id: 'quote', label: 'Lovely Quote' },
                          { id: 'compliments', label: 'Tap Hearts' },
                          { id: 'photo', label: 'Photo' },
                        ] as { id: LoveLeftPageType; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`chip-btn ${sp.leftType === opt.id ? 'is-selected' : ''}`}
                          onClick={() => {
                            updateSpreadItem(idx, {
                              leftType: opt.id,
                              ...(opt.id === 'compliments' && !sp.compliments
                                ? {
                                    leftText: sp.leftText || 'Tap each heart ♥',
                                    compliments: [...DEFAULT_COMPLIMENTS] as [
                                      string,
                                      string,
                                      string,
                                      string,
                                    ],
                                  }
                                : {}),
                            });
                            onJumpToSpread(idx + 1, 'left');
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {sp.leftType === 'compliments' && (
                      <div className="compliments-editor-list">
                        <input
                          className="field-input"
                          placeholder="Header (e.g. Tap each heart ♥)"
                          value={sp.leftText}
                          onChange={(e) => updateSpreadItem(idx, { leftText: e.target.value })}
                        />
                        {(sp.compliments ?? DEFAULT_COMPLIMENTS).map((comp, cIdx) => (
                          <input
                            key={cIdx}
                            className="field-input"
                            placeholder={`Heart ${cIdx + 1} compliment`}
                            value={comp}
                            onChange={(e) => {
                              const nextComps = [
                                ...(sp.compliments ?? DEFAULT_COMPLIMENTS),
                              ] as [string, string, string, string];
                              nextComps[cIdx] = e.target.value;
                              updateSpreadItem(idx, { compliments: nextComps });
                            }}
                          />
                        ))}
                      </div>
                    )}

                    {sp.leftType === 'quote' && (
                      <>
                        <textarea
                          className="field-textarea"
                          rows={2}
                          placeholder="Write a lovely romantic quote for the left page..."
                          value={sp.leftText}
                          onChange={(e) => updateSpreadItem(idx, { leftText: e.target.value })}
                        />
                        <PageAiAssistant
                          occasion={data.occasion}
                          recipientName={data.identity.recipientName}
                          senderName={data.identity.senderName}
                          pageContext={sp.leftText || `Page ${idx + 1} Left Quote`}
                          isAuthenticated={isAuthenticated}
                          onRequireAuth={onRequireAuth}
                          onPaste={(text) => {
                            updateSpreadItem(idx, { leftText: text });
                            onJumpToSpread(idx + 1, 'left');
                          }}
                        />
                      </>
                    )}

                    {sp.leftType === 'photo' && (
                      <>
                        {renderPhotoControls(idx, 'left', sp.leftPhoto)}
                        <input
                          className="field-input"
                          placeholder="Photo caption (optional)"
                          value={sp.leftText}
                          onChange={(e) => updateSpreadItem(idx, { leftText: e.target.value })}
                        />
                        <PageAiAssistant
                          occasion={data.occasion}
                          recipientName={data.identity.recipientName}
                          senderName={data.identity.senderName}
                          pageContext={sp.leftText || `Page ${idx + 1} Photo Caption`}
                          isAuthenticated={isAuthenticated}
                          onRequireAuth={onRequireAuth}
                          defaultMode="caption"
                          onPaste={(text) => {
                            updateSpreadItem(idx, { leftText: text });
                            onJumpToSpread(idx + 1, 'left');
                          }}
                        />
                      </>
                    )}

                    {(isAlbum || Boolean(sp.rightPhoto)) && (
                      <>
                        <label className="field-label">Right Page Top Photo (Small Frame)</label>
                        {renderPhotoControls(idx, 'right', sp.rightPhoto ?? '')}
                      </>
                    )}

                    <label className="field-label">
                      {isAlbum ? 'Memory Description (Lined Below)' : 'Right Lined Page (Write Message)'}
                    </label>
                    <textarea
                      className="field-textarea"
                      rows={2}
                      placeholder={
                        isAlbum
                          ? 'Write the memory description for the lines below the photo...'
                          : 'Leave empty for blank horizontal lines, or write here...'
                      }
                      value={sp.rightText}
                      onChange={(e) => updateSpreadItem(idx, { rightText: e.target.value })}
                    />
                    <PageAiAssistant
                      occasion={data.occasion}
                      recipientName={data.identity.recipientName}
                      senderName={data.identity.senderName}
                      pageContext={sp.rightText || `Page ${idx + 1} Right Page`}
                      isAuthenticated={isAuthenticated}
                      onRequireAuth={onRequireAuth}
                      defaultMode={isAlbum ? 'caption' : undefined}
                      onPaste={(text) => {
                        updateSpreadItem(idx, { rightText: text });
                        onJumpToSpread(idx + 1, 'right');
                      }}
                    />
                  </div>
                ))}
              </>
            ) : (
              <>
                <div className="field-grid-2">
                  <div>
                    <label className="field-label">Recipient Name</label>
                    <input
                      className="field-input"
                      value={data.identity.recipientName}
                      onChange={(e) => {
                        const name = e.target.value;
                        updateIdentity({
                          recipientName: name,
                          initials: deriveInitials(name),
                        });
                      }}
                    />
                  </div>
                  <div>
                    <label className="field-label">Initials / Symbol</label>
                    <input
                      className="field-input"
                      maxLength={4}
                      value={data.identity.initials}
                      onChange={(e) => updateIdentity({ initials: e.target.value.toUpperCase() })}
                    />
                  </div>
                </div>

                <div className="field-grid-2">
                  <div>
                    <label className="field-label">From (Sender Name)</label>
                    <input
                      className="field-input"
                      value={data.identity.senderName}
                      onChange={(e) => updateIdentity({ senderName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Sticker Greeting</label>
                    <input
                      className="field-input"
                      value={data.identity.stickerGreeting}
                      onChange={(e) => updateIdentity({ stickerGreeting: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field-grid-2">
                  <div>
                    <label className="field-label">Bio Stat 1 Label</label>
                    <input
                      className="field-input"
                      value={data.identity.stat1Label}
                      onChange={(e) => updateIdentity({ stat1Label: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Bio Stat 1 Value</label>
                    <input
                      className="field-input"
                      value={data.identity.stat1Value}
                      onChange={(e) => updateIdentity({ stat1Value: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field-grid-2">
                  <div>
                    <label className="field-label">Bio Stat 2 Label</label>
                    <input
                      className="field-input"
                      value={data.identity.stat2Label}
                      onChange={(e) => updateIdentity({ stat2Label: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Bio Stat 2 Value</label>
                    <input
                      className="field-input"
                      value={data.identity.stat2Value}
                      onChange={(e) => updateIdentity({ stat2Value: e.target.value })}
                    />
                  </div>
                </div>

                <label className="field-label">Stamps Page Title</label>
                <input
                  className="field-input"
                  value={data.identity.stampsTitle}
                  onChange={(e) => updateIdentity({ stampsTitle: e.target.value })}
                />

                <label className="field-label">Stamps Subtitle</label>
                <input
                  className="field-input"
                  value={data.identity.stampsSubtitle}
                  onChange={(e) => updateIdentity({ stampsSubtitle: e.target.value })}
                />

                <label className="field-label">Active Month Stamps (Click to toggle)</label>
                <div className="month-toggle-grid">
                  {ALL_MONTHS.map((m) => {
                    const active = data.identity.activeMonths.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        className={`month-pill ${active ? 'is-selected' : ''}`}
                        onClick={() => toggleMonth(m)}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="editor-section">
            <div className="editor-group-bar">
              <span>Spread 2 — Milestones</span>
              <button type="button" className="jump-link" onClick={() => onJumpToSpread(2)}>
                Preview
              </button>
            </div>
            <div className="field-grid-2">
              <div>
                <label className="field-label">Big Number</label>
                <input
                  className="field-input"
                  value={data.heroStat.bigNumber}
                  onChange={(e) => updateHero({ bigNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Big Label</label>
                <input
                  className="field-input"
                  value={data.heroStat.bigLabel}
                  onChange={(e) => updateHero({ bigLabel: e.target.value })}
                />
              </div>
            </div>

            {data.heroStat.breakdown.map((row, idx) => (
              <div key={idx} className="field-grid-2">
                <div>
                  <label className="field-label">Row {idx + 1} Value</label>
                  <input
                    className="field-input"
                    value={row.value}
                    onChange={(e) => {
                      const next = [...data.heroStat.breakdown] as PassportCardData['heroStat']['breakdown'];
                      next[idx] = { ...next[idx], value: e.target.value };
                      updateHero({ breakdown: next });
                    }}
                  />
                </div>
                <div>
                  <label className="field-label">Row {idx + 1} Label</label>
                  <input
                    className="field-input"
                    value={row.label}
                    onChange={(e) => {
                      const next = [...data.heroStat.breakdown] as PassportCardData['heroStat']['breakdown'];
                      next[idx] = { ...next[idx], label: e.target.value };
                      updateHero({ breakdown: next });
                    }}
                  />
                </div>
              </div>
            ))}

            <div className="editor-group-bar">
              <span>Spread 3 — Quote & Moments</span>
              <button type="button" className="jump-link" onClick={() => onJumpToSpread(3)}>
                Preview
              </button>
            </div>
            <div className="field-grid-2">
              <div>
                <label className="field-label">Left Big Stat</label>
                <input
                  className="field-input"
                  value={data.marathon.leftBigNumber}
                  onChange={(e) => updateMarathon({ leftBigNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Left Stat Label</label>
                <input
                  className="field-input"
                  value={data.marathon.leftBigLabel}
                  onChange={(e) => updateMarathon({ leftBigLabel: e.target.value })}
                />
              </div>
            </div>
            <label className="field-label">Quote Pill</label>
            <input
              className="field-input"
              value={data.marathon.quotePill}
              onChange={(e) => updateMarathon({ quotePill: e.target.value })}
            />

            <div className="editor-group-bar">
              <span>Spread 4 & 5 — Highlights & Rhythm</span>
              <button type="button" className="jump-link" onClick={() => onJumpToSpread(4)}>
                Preview
              </button>
            </div>
            <div className="field-grid-2">
              <div>
                <label className="field-label">Highlight Stat</label>
                <input
                  className="field-input"
                  value={data.highlights.leftHeroNumber}
                  onChange={(e) => updateHighlights({ leftHeroNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Traits Heading</label>
                <input
                  className="field-input"
                  value={data.highlights.rightHeading}
                  onChange={(e) => updateHighlights({ rightHeading: e.target.value })}
                />
              </div>
            </div>
            <label className="field-label">Highlight Description</label>
            <input
              className="field-input"
              value={data.highlights.leftHeroText}
              onChange={(e) => updateHighlights({ leftHeroText: e.target.value })}
            />

            {data.highlights.skills.map((skill, idx) => (
              <div key={idx} className="field-grid-2">
                <div>
                  <label className="field-label">Trait {idx + 1}</label>
                  <input
                    className="field-input"
                    value={skill.name}
                    onChange={(e) => {
                      const next = [...data.highlights.skills] as PassportCardData['highlights']['skills'];
                      next[idx] = { ...next[idx], name: e.target.value };
                      updateHighlights({ skills: next });
                    }}
                  />
                </div>
                <div>
                  <label className="field-label">Score ({skill.score}%)</label>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={skill.score}
                    onChange={(e) => {
                      const next = [...data.highlights.skills] as PassportCardData['highlights']['skills'];
                      next[idx] = { ...next[idx], score: Number(e.target.value) };
                      updateHighlights({ skills: next });
                    }}
                  />
                </div>
              </div>
            ))}

            <div className="field-grid-2">
              <div>
                <label className="field-label">Favorite Time</label>
                <input
                  className="field-input"
                  value={data.rhythm.leftHighlightDay}
                  onChange={(e) => updateRhythm({ leftHighlightDay: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Streak Number</label>
                <input
                  className="field-input"
                  value={data.rhythm.streakNumber}
                  onChange={(e) => updateRhythm({ streakNumber: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'gift' && (
          <div className="editor-section">
            {!isNotebook && (
              <>
                <div className="editor-group-bar">
                  <span>Spread 6 — Finale & Gold Seal</span>
                  <button type="button" className="jump-link" onClick={() => onJumpToSpread(6)}>
                    Preview
                  </button>
                </div>
                <label className="field-label">Red Stamp Headline</label>
                <textarea
                  className="field-textarea"
                  rows={2}
                  value={data.finale.rightHeadline}
                  onChange={(e) => updateFinale({ rightHeadline: e.target.value })}
                />
                <div className="field-grid-2">
                  <div>
                    <label className="field-label">Exit Stamp</label>
                    <input
                      className="field-input"
                      value={data.finale.exitStamp}
                      onChange={(e) => updateFinale({ exitStamp: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Gold Seal Text</label>
                    <input
                      className="field-input"
                      value={data.finale.sealText}
                      onChange={(e) => updateFinale({ sealText: e.target.value })}
                    />
                  </div>
                </div>

                <div className="editor-group-bar">
                  <span>Spread 7 — Gift Reveal Card</span>
                  <button type="button" className="jump-link" onClick={() => onJumpToSpread(7)}>
                    Preview
                  </button>
                </div>
                <label className="field-label">Gift Card Heading</label>
                <textarea
                  className="field-textarea"
                  rows={2}
                  value={data.gift.promptTitle}
                  onChange={(e) => updateGift({ promptTitle: e.target.value })}
                />
                <div className="field-grid-2">
                  <div>
                    <label className="field-label">Button Label</label>
                    <input
                      className="field-input"
                      value={data.gift.ctaLabel}
                      onChange={(e) => updateGift({ ctaLabel: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Card Subtitle</label>
                    <input
                      className="field-input"
                      value={data.gift.giftSubtitle}
                      onChange={(e) => updateGift({ giftSubtitle: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            {isNotebook && (
              <div className="editor-group-bar">
                <span>Back Cover — Wax-Seal Secret Letter</span>
                <button
                  type="button"
                  className="jump-link"
                  onClick={() => onJumpToSpread(data.loveDetails.spreads.length + 1, 'left')}
                >
                  Preview
                </button>
              </div>
            )}

            <label className="field-label">Personal Note Title (Inside Wax Seal)</label>
            <input
              className="field-input"
              value={data.gift.secretTitle}
              onChange={(e) => updateGift({ secretTitle: e.target.value })}
            />

            <label className="field-label">Heartfelt Message (Inside Wax Seal)</label>
            <textarea
              className="field-textarea"
              rows={4}
              value={data.gift.secretMessage}
              onChange={(e) => updateGift({ secretMessage: e.target.value })}
            />
            <PageAiAssistant
              occasion={data.occasion}
              recipientName={data.identity.recipientName}
              senderName={data.identity.senderName}
              pageContext={data.gift.secretMessage || 'Secret Wax Seal Letter'}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onRequireAuth}
              onPaste={(text) => {
                updateGift({ secretMessage: text });
                onJumpToSpread(isNotebook ? data.loveDetails.spreads.length + 1 : 7, 'left');
              }}
            />

            <label className="field-label">Date / Gift Promise</label>
            <input
              className="field-input"
              value={data.gift.voucherCode}
              onChange={(e) => updateGift({ voucherCode: e.target.value })}
            />
          </div>
        )}
      </div>

      <div className="editor-footer">
        <button
          type="button"
          className="editor-reset-btn"
          onClick={() => onSelectOccasion(data.occasion)}
          title="Reset current template to defaults"
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
        <button type="button" className="editor-share-btn" onClick={onOpenShare}>
          <Sparkles size={15} />
          <span>Done & Share Link</span>
        </button>
      </div>
    </aside>
  );
};
