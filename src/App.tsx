import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Pencil,
  RotateCcw,
  Share2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ConfettiBurst } from './components/ConfettiBurst';
import { CustomizerDrawer } from './components/CustomizerDrawer';
import { FloatingAiAgent } from './components/FloatingAiAgent';
import { GiftRevealModal } from './components/GiftRevealModal';
import {
  PASSPORT_SPREAD_TITLES,
  PassportBook,
} from './components/PassportBook';
import { SakuraPetals } from './components/SakuraPetals';
import { ShareModal } from './components/ShareModal';
import { OCCASION_META, PRESET_CARDS } from './data/presets';
import { OccasionId, PassportCardData } from './types/card';
import {
  AuthUser,
  UserWorkspace,
  getCurrentSession,
  loadUserWorkspace,
  logoutUser,
  saveUserWorkspace,
} from './utils/auth';
import {
  firebaseSignOut,
  isFirebaseConfigured,
  loadFirebaseWorkspace,
  loadSharedCardById,
  saveFirebaseActiveOccasion,
  saveFirebaseCard,
  subscribeFirebaseAuth,
} from './utils/firebase';
import { decodeCardFromHash } from './utils/share';
import {
  playHeartChime,
  playPaperFlip,
  playStampClick,
  startRomanticMelody,
  stopRomanticMelody,
} from './utils/sound';
import { useIsMobile } from './utils/useIsMobile';

const PASSPORT_MOBILE_LABELS = [
  'Front Cover',
  'Identity',
  'Year Stamped',
  'Big Number',
  'Breakdown',
  'Moments',
  'Marathon',
  'Highlights',
  'Traits',
  'Peak Rhythm',
  'Streak',
  'By the Numbers',
  'Ready for Next',
  'Back Cover',
  'Your Gift',
];

function getInitialShareId(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('id');
  return raw && /^[a-zA-Z0-9_-]{6,32}$/.test(raw.trim()) ? raw.trim() : null;
}

export const App: React.FC = () => {
  const isMobile = useIsMobile(768);
  const firebaseEnabled = isFirebaseConfigured();
  const [shareIdParam] = useState<string | null>(() => getInitialShareId());
  const [sharedLoading, setSharedLoading] = useState<boolean>(() => Boolean(getInitialShareId()));
  const [sharedError, setSharedError] = useState<string>('');
  const [sharedCardFromHash, setSharedCardFromHash] = useState<PassportCardData | null>(() =>
    decodeCardFromHash(window.location.hash),
  );
  const [previewAsRecipient, setPreviewAsRecipient] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() =>
    firebaseEnabled || getInitialShareId() || decodeCardFromHash(window.location.hash)
      ? null
      : getCurrentSession(),
  );
  const [userWorkspace, setUserWorkspace] = useState<UserWorkspace>(() => {
    if (firebaseEnabled || getInitialShareId() || decodeCardFromHash(window.location.hash)) {
      return { activeOccasion: 'love', cards: {} };
    }
    const session = getCurrentSession();
    return session ? loadUserWorkspace(session.id) : { activeOccasion: 'love', cards: {} };
  });
  const [data, setData] = useState<PassportCardData>(() => {
    const fromHash = decodeCardFromHash(window.location.hash);
    if (fromHash) return fromHash;
    if (!firebaseEnabled && !getInitialShareId()) {
      const session = getCurrentSession();
      if (session) {
        const ws = loadUserWorkspace(session.id);
        return structuredClone(ws.cards[ws.activeOccasion] ?? PRESET_CARDS[ws.activeOccasion]);
      }
    }
    return structuredClone(PRESET_CARDS.love);
  });
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() => {
    if (getInitialShareId() || decodeCardFromHash(window.location.hash)) return false;
    return firebaseEnabled ? false : !getCurrentSession();
  });
  const [authReason, setAuthReason] = useState<string>('');
  const [step, setStep] = useState<number>(0);
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [giftOpen, setGiftOpen] = useState<boolean>(false);
  const [confettiTrigger, setConfettiTrigger] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const guestDismissedRef = useRef<boolean>(false);
  const loadedUidRef = useRef<string | null>(null);
  const userEditedWhileLoadingRef = useRef<boolean>(false);

  const isSharedLink = Boolean(shareIdParam) || sharedCardFromHash !== null;
  const isSharedView = isSharedLink || previewAsRecipient;

  const isNotebook = data.occasion === 'love' || data.occasion === 'album';
  const loveSpreadsCount = data.loveDetails.spreads.length;
  const loveDesktopLabels = [
    'Front Cover',
    ...data.loveDetails.spreads.map((_, idx) => `Page ${idx + 1} of ${loveSpreadsCount}`),
    'Back Cover',
  ];
  const loveMobileLabels = [
    'Front Cover',
    ...data.loveDetails.spreads.flatMap((_, idx) => [
      `Page ${idx + 1} • Left`,
      `Page ${idx + 1} • Write`,
    ]),
    'Back Cover',
  ];
  const activeTitles = isMobile
    ? isNotebook
      ? loveMobileLabels
      : PASSPORT_MOBILE_LABELS
    : isNotebook
      ? loveDesktopLabels
      : PASSPORT_SPREAD_TITLES;
  const maxStep = activeTitles.length - 1;
  const clampedStep = Math.min(step, maxStep);
  const spread = isMobile ? Math.ceil(clampedStep / 2) : clampedStep;
  const mobileFocusSide: 'left' | 'right' = clampedStep % 2 === 0 ? 'right' : 'left';

  // Load shared card from Firestore when ?id=<shareId> is present
  useEffect(() => {
    if (!shareIdParam) return undefined;
    let cancelled = false;
    setSharedLoading(true);
    setSharedError('');
    void loadSharedCardById(shareIdParam)
      .then((loaded) => {
        if (cancelled) return;
        if (loaded) {
          setData(loaded);
          setStep(0);
        } else {
          setSharedError('This shared greeting card link could not be found.');
        }
        setSharedLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setSharedError('Could not load shared card right now. Check connection and try again.');
          setSharedLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shareIdParam]);

  // Subscribe to Firebase Auth in Studio mode
  useEffect(() => {
    if (!firebaseEnabled || shareIdParam || sharedCardFromHash) return undefined;
    let cancelled = false;
    const unsub = subscribeFirebaseAuth((fbUser) => {
      if (cancelled) return;
      if (fbUser) {
        const isSameUser = loadedUidRef.current === fbUser.id;
        setCurrentUser((prev) =>
          prev && prev.id === fbUser.id && prev.displayName && fbUser.displayName === fbUser.username.split('@')[0]
            ? prev
            : fbUser,
        );
        setAuthModalOpen(false);
        if (!isSameUser) {
          loadedUidRef.current = fbUser.id;
          userEditedWhileLoadingRef.current = false;
          void loadFirebaseWorkspace(fbUser.id)
            .then((ws) => {
              if (cancelled || loadedUidRef.current !== fbUser.id) return;
              setUserWorkspace(ws);
              if (!userEditedWhileLoadingRef.current) {
                setData(
                  structuredClone(ws.cards[ws.activeOccasion] ?? PRESET_CARDS[ws.activeOccasion]),
                );
                setStep(0);
              }
            })
            .catch(() => {
              // Keep default cards if Firestore database is offline
            });
        }
      } else {
        loadedUidRef.current = null;
        setCurrentUser(null);
        setUserWorkspace({ activeOccasion: 'love', cards: {} });
        if (!guestDismissedRef.current) {
          setAuthModalOpen(true);
        }
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [firebaseEnabled, shareIdParam, sharedCardFromHash]);

  // Sync when opening a #p=... share URL via hashchange without polluting studio URL during edits
  useEffect(() => {
    const onHashChange = () => {
      const parsed = decodeCardFromHash(window.location.hash);
      setSharedCardFromHash(parsed);
      if (parsed) {
        setData(parsed);
        setStep(0);
        setEditorOpen(false);
        setShareOpen(false);
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Play gentle romantic music-box melody while Love / Photo Album book is open
  useEffect(() => {
    if (isNotebook && soundEnabled && spread > 0) {
      startRomanticMelody(true);
    } else {
      stopRomanticMelody();
    }
    return () => stopRomanticMelody();
  }, [isNotebook, soundEnabled, spread]);

  const goToStep = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(maxStep, next));
      if (clamped !== clampedStep) {
        if (isNotebook && clampedStep === 0 && clamped > 0) {
          playHeartChime(soundEnabled);
        } else {
          playPaperFlip(soundEnabled);
        }
        setStep(clamped);
      }
    },
    [clampedStep, maxStep, isNotebook, soundEnabled],
  );

  const jumpToSpread = useCallback(
    (targetSpread: number, side: 'left' | 'right' = 'right') => {
      if (!isMobile) {
        goToStep(targetSpread);
        return;
      }
      if (targetSpread <= 0) {
        goToStep(0);
        return;
      }
      const targetStep = side === 'left' ? targetSpread * 2 - 1 : targetSpread * 2;
      goToStep(targetStep);
    },
    [isMobile, goToStep],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        setGiftOpen(false);
        setShareOpen(false);
        setEditorOpen(false);
        return;
      }

      if (isInput || giftOpen || shareOpen) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToStep(clampedStep + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToStep(clampedStep - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clampedStep, giftOpen, shareOpen, goToStep]);

  const persistCardForUser = useCallback(
    (nextCard: PassportCardData) => {
      if (!currentUser || isSharedView) return;
      setUserWorkspace((prev) => {
        const nextWs: UserWorkspace = {
          activeOccasion: nextCard.occasion,
          cards: {
            ...prev.cards,
            [nextCard.occasion]: nextCard,
          },
        };
        if (!firebaseEnabled) {
          saveUserWorkspace(currentUser.id, nextWs);
        }
        return nextWs;
      });
      if (firebaseEnabled) {
        if (cloudSaveTimerRef.current) {
          window.clearTimeout(cloudSaveTimerRef.current);
        }
        cloudSaveTimerRef.current = window.setTimeout(() => {
          void saveFirebaseCard(currentUser.id, nextCard).catch(() => {});
        }, 250);
      }
    },
    [currentUser, isSharedView, firebaseEnabled],
  );

  const handleDataChange = (next: PassportCardData) => {
    userEditedWhileLoadingRef.current = true;
    setData(next);
    persistCardForUser(next);
  };

  const handleSelectOccasion = (occasion: OccasionId) => {
    if (isSharedView) return;
    userEditedWhileLoadingRef.current = true;
    const nextCard = structuredClone(userWorkspace.cards[occasion] ?? PRESET_CARDS[occasion]);
    setData(nextCard);
    setStep(0);
    playStampClick(soundEnabled);
    if (currentUser) {
      setUserWorkspace((prev) => {
        const nextWs: UserWorkspace = {
          ...prev,
          activeOccasion: occasion,
        };
        if (!firebaseEnabled) {
          saveUserWorkspace(currentUser.id, nextWs);
        }
        return nextWs;
      });
      if (firebaseEnabled) {
        void saveFirebaseActiveOccasion(currentUser.id, occasion).catch(() => {});
      }
    }
  };

  const openAuthPrompt = useCallback((reason = '') => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  }, []);

  const handleAuthSuccess = (user: AuthUser) => {
    guestDismissedRef.current = false;
    setAuthReason('');
    const isNewUid = loadedUidRef.current !== user.id;
    setCurrentUser(user);
    setAuthModalOpen(false);
    if (!firebaseEnabled) {
      setStep(0);
      setEditorOpen(false);
      setShareOpen(false);
      const ws = loadUserWorkspace(user.id);
      const activeCard = structuredClone(
        ws.cards[ws.activeOccasion] ?? PRESET_CARDS[ws.activeOccasion],
      );
      setUserWorkspace(ws);
      setData(activeCard);
      return;
    }
    if (isNewUid) {
      loadedUidRef.current = user.id;
      userEditedWhileLoadingRef.current = false;
      setStep(0);
      setEditorOpen(false);
      setShareOpen(false);
      void loadFirebaseWorkspace(user.id)
        .then((ws) => {
          if (loadedUidRef.current !== user.id) return;
          setUserWorkspace(ws);
          if (!userEditedWhileLoadingRef.current) {
            setData(
              structuredClone(ws.cards[ws.activeOccasion] ?? PRESET_CARDS[ws.activeOccasion]),
            );
          }
        })
        .catch(() => {});
    }
  };

  const handleLogout = () => {
    guestDismissedRef.current = false;
    loadedUidRef.current = null;
    if (cloudSaveTimerRef.current) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    if (firebaseEnabled) {
      void firebaseSignOut();
    } else {
      logoutUser();
    }
    setCurrentUser(null);
    setUserWorkspace({ activeOccasion: 'love', cards: {} });
    setData(structuredClone(PRESET_CARDS.love));
    setStep(0);
    setEditorOpen(false);
    setShareOpen(false);
    setAuthModalOpen(true);
  };

  const handleToggleMonth = (month: string) => {
    if (isSharedView) return;
    playStampClick(soundEnabled);
    setData((prev) => {
      const exists = prev.identity.activeMonths.includes(month);
      const activeMonths = exists
        ? prev.identity.activeMonths.filter((m) => m !== month)
        : [...prev.identity.activeMonths, month];
      const next = {
        ...prev,
        identity: {
          ...prev.identity,
          activeMonths,
        },
      };
      persistCardForUser(next);
      return next;
    });
  };

  const handleOpenGift = () => {
    playHeartChime(soundEnabled);
    setConfettiTrigger((c) => c + 1);
    setGiftOpen(true);
  };

  const handleHeartTap = useCallback(() => {
    playHeartChime(soundEnabled);
  }, [soundEnabled]);

  return (
    <div
      className={`cutting-mat-viewport ${editorOpen ? 'has-editor' : ''} ${
        isNotebook ? 'is-love-desk' : ''
      }`}
    >
      {/* Desk Texture & Rulers */}
      <div className="cutting-mat-grid" aria-hidden="true" />
      <div className="cutting-mat-vignette" aria-hidden="true" />
      {isNotebook && <SakuraPetals lightweight={isMobile} />}

      {!isNotebook && !isSharedView && (
        <>
          <div className="ruler-top" aria-hidden="true">
            {Array.from({ length: 25 }).map((_, i) => (
              <div key={i} className="ruler-tick-x">
                <span>{i}</span>
              </div>
            ))}
          </div>

          <div className="ruler-left" aria-hidden="true">
            {Array.from({ length: 15 }).map((_, i) => (
              <div key={i} className="ruler-tick-y">
                <span>{i}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Top Desk Toolbar */}
      <header className={`desk-topbar ${isSharedView ? 'is-shared-topbar' : ''}`}>
        {isSharedView ? (
          <>
            <div className="shared-topbar-spacer" aria-hidden="true" />
            {!sharedLoading && !sharedError && (
              <div
                className="shared-occasion-rgb-pill"
                aria-label={OCCASION_META[data.occasion].label}
              >
                <span className="shared-rgb-inner">{OCCASION_META[data.occasion].label}</span>
              </div>
            )}
            <div className="topbar-right">
              <button
                type="button"
                className="desk-btn"
                onClick={() => setSoundEnabled((s) => !s)}
                title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              >
                {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="topbar-left">
              <div className="occasion-switcher" role="group" aria-label="Greeting Occasion">
                {(Object.keys(OCCASION_META) as OccasionId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`occ-pill ${data.occasion === id ? 'is-active' : ''}`}
                    onClick={() => handleSelectOccasion(id)}
                  >
                    {OCCASION_META[id].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Floating Paper Label Pill */}
            <div className="spread-status-pill">
              <button
                type="button"
                className="nav-arrow-btn"
                onClick={() => goToStep(clampedStep - 1)}
                disabled={clampedStep === 0}
                aria-label="Previous spread"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="spread-status-text">{activeTitles[clampedStep]}</span>
              <button
                type="button"
                className="nav-arrow-btn"
                onClick={() => goToStep(clampedStep + 1)}
                disabled={clampedStep === maxStep}
                aria-label="Next spread"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="topbar-right">
              {currentUser ? (
                <div className="user-account-pill" title={`Signed in as @${currentUser.username}`}>
                  <User size={13} />
                  <span className="user-pill-name">{currentUser.displayName}</span>
                  <button
                    type="button"
                    className="user-logout-btn"
                    onClick={handleLogout}
                    title="Sign out"
                    aria-label="Sign out"
                  >
                    <LogOut size={13} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="desk-btn"
                  onClick={() => openAuthPrompt('')}
                  title="Sign in to save separate cards"
                >
                  <User size={14} />
                  <span className="btn-label-text">Login</span>
                </button>
              )}

              <button
                type="button"
                className="desk-btn"
                onClick={() => setSoundEnabled((s) => !s)}
                title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              >
                {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>

              <button
                type="button"
                className={`desk-btn ${editorOpen ? 'is-active' : ''}`}
                onClick={() => setEditorOpen((o) => !o)}
              >
                <Pencil size={14} />
                <span className="btn-label-text">
                  {editorOpen ? 'Close Editor' : 'Edit Card'}
                </span>
              </button>

              <button
                type="button"
                className="desk-btn desk-btn-primary"
                onClick={() => {
                  if (!currentUser) {
                    openAuthPrompt('Share link aur QR code generate karne ke liye login zaroori hai.');
                    return;
                  }
                  setShareOpen(true);
                }}
              >
                <Share2 size={14} />
                <span className="btn-label-text">Share</span>
              </button>
            </div>
          </>
        )}
      </header>

      {/* Main 3D Book Stage */}
      <main className="desk-main">
        {sharedLoading ? (
          <div className="shared-status-card">
            <span>Opening your greeting card...</span>
          </div>
        ) : sharedError ? (
          <div className="shared-status-card is-error">
            <p>{sharedError}</p>
            <a href="/" className="desk-btn">
              Create Your Own Card
            </a>
          </div>
        ) : (
          <PassportBook
            data={data}
            spread={spread}
            isMobile={isMobile}
            mobileStep={clampedStep}
            mobileMaxStep={maxStep}
            mobileFocusSide={mobileFocusSide}
            onMobileStepChange={goToStep}
            onGoToSpread={jumpToSpread}
            onOpenGift={handleOpenGift}
            onHeartTap={handleHeartTap}
            onToggleMonth={handleToggleMonth}
            isEditing={editorOpen}
          />
        )}
      </main>

      {/* Bottom Progress Dots */}
      <footer className="desk-footer">
        {isSharedView && (
          <button
            type="button"
            className="footer-nav-arrow"
            onClick={() => goToStep(clampedStep - 1)}
            disabled={clampedStep === 0}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} />
          </button>
        )}

        <div className="progress-dots" role="tablist" aria-label="Card spreads">
          {activeTitles.map((title, idx) => (
            <button
              key={title}
              type="button"
              className={`progress-dot ${clampedStep === idx ? 'is-active' : ''}`}
              onClick={() => goToStep(idx)}
              title={title}
              aria-label={`Go to ${title}`}
            />
          ))}
        </div>

        {isSharedView && (
          <button
            type="button"
            className="footer-nav-arrow"
            onClick={() => goToStep(clampedStep + 1)}
            disabled={clampedStep === maxStep}
            aria-label="Next page"
          >
            <ChevronRight size={14} />
          </button>
        )}

        {clampedStep > 0 && (
          <button
            type="button"
            className="footer-reset-view"
            onClick={() => goToStep(0)}
          >
            <RotateCcw size={12} />
            <span>Cover</span>
          </button>
        )}

        {previewAsRecipient && !isSharedLink && (
          <button
            type="button"
            className="footer-reset-view"
            onClick={() => setPreviewAsRecipient(false)}
          >
            <span>Exit Preview</span>
          </button>
        )}
      </footer>

      {/* Live Customizer & Share Modals only mounted in Studio Mode */}
      {!isSharedView && (
        <>
          <CustomizerDrawer
            open={editorOpen}
            data={data}
            isAuthenticated={Boolean(currentUser)}
            onRequireAuth={(reason) => openAuthPrompt(reason)}
            onClose={() => setEditorOpen(false)}
            onChange={handleDataChange}
            onSelectOccasion={handleSelectOccasion}
            onJumpToSpread={jumpToSpread}
            onOpenShare={() => {
              setEditorOpen(false);
              if (!currentUser) {
                openAuthPrompt('Share link aur QR code generate karne ke liye login zaroori hai.');
                return;
              }
              setShareOpen(true);
            }}
          />

          <ShareModal
            open={shareOpen}
            data={data}
            userId={currentUser?.id ?? null}
            onClose={() => setShareOpen(false)}
            onPreviewRecipient={() => {
              setEditorOpen(false);
              setPreviewAsRecipient(true);
              goToStep(0);
            }}
            onOpenAuth={() =>
              openAuthPrompt('Share link aur QR code generate karne ke liye login zaroori hai.')
            }
          />

          <AuthModal
            open={authModalOpen}
            canDismiss={true}
            reason={authReason}
            onSuccess={handleAuthSuccess}
            onContinueGuest={() => {
              guestDismissedRef.current = true;
              setAuthReason('');
              setAuthModalOpen(false);
            }}
            onClose={() => {
              guestDismissedRef.current = true;
              setAuthReason('');
              setAuthModalOpen(false);
            }}
          />

          <FloatingAiAgent
            data={data}
            isAuthenticated={Boolean(currentUser)}
            editorOpen={editorOpen}
            onRequireAuth={(reason) => openAuthPrompt(reason)}
            onChange={handleDataChange}
            onJumpToSpread={jumpToSpread}
          />
        </>
      )}

      {/* Final Gift Reveal Modal + Confetti */}
      <GiftRevealModal
        open={giftOpen}
        data={data}
        onClose={() => setGiftOpen(false)}
      />
      <ConfettiBurst trigger={confettiTrigger} />
    </div>
  );
};

export default App;
