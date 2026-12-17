import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  Lock,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import { PassportCardData } from '../types/card';
import { createShortShareCard, isFirebaseConfigured } from '../utils/firebase';
import { buildShareUrl } from '../utils/share';

interface ShareModalProps {
  open: boolean;
  data: PassportCardData;
  userId: string | null;
  onClose: () => void;
  onPreviewRecipient: () => void;
  onOpenAuth: () => void;
}

const MAX_QR_URL_LENGTH = 2400;

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  data,
  userId,
  onClose,
  onPreviewRecipient,
  onOpenAuth,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [savingCloud, setSavingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrTooLong, setQrTooLong] = useState(false);

  const firebaseEnabled = isFirebaseConfigured();

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setCloudError('');

    if (!userId) {
      setSavingCloud(false);
      setShareUrl('');
      setQrDataUrl('');
      setQrTooLong(false);
      return undefined;
    }

    if (firebaseEnabled) {
      setSavingCloud(true);
      setShareUrl('');
      setQrDataUrl('');
      void createShortShareCard(userId, data)
        .then((res) => {
          if (!cancelled) {
            setShareUrl(res.url);
            setSavingCloud(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setCloudError(err instanceof Error ? err.message : 'Cloud save failed.');
            setShareUrl(buildShareUrl(data));
            setSavingCloud(false);
          }
        });
    } else {
      setSavingCloud(false);
      setShareUrl(buildShareUrl(data));
    }

    return () => {
      cancelled = true;
    };
  }, [open, data, userId, firebaseEnabled]);

  useEffect(() => {
    if (!open || !shareUrl) return;
    if (shareUrl.length > MAX_QR_URL_LENGTH) {
      setQrDataUrl('');
      setQrTooLong(true);
      return;
    }

    setQrTooLong(false);
    let cancelled = false;
    void QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'L',
      color: {
        dark: data.occasion === 'love' || data.occasion === 'album' ? '#831843' : '#0f172a',
        light: '#fff9fb',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrTooLong(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, shareUrl, data.occasion]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback: select input manually
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card share-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
          <X size={18} />
        </button>

        <div className="modal-badge">
          {!userId ? <Lock size={14} /> : firebaseEnabled ? <Cloud size={14} /> : <Share2 size={14} />}
          <span>
            {!userId
              ? 'LOGIN REQUIRED TO SHARE'
              : firebaseEnabled
                ? 'SHORT CLOUD LINK READY'
                : 'READY TO SHARE'}
          </span>
        </div>

        <h2 className="modal-title">
          {data.occasion === 'love' || data.occasion === 'album'
            ? `Share "${data.loveDetails.coverHeading}"`
            : `Share ${data.identity.recipientName}’s Passport`}
        </h2>
        <p className="modal-desc">
          {!userId
            ? 'Share link aur QR gift tag generate karne se pehle account login zaroori hai, taki unknown user ka data save na ho.'
            : firebaseEnabled
              ? 'Your photos and text are saved safely to Firebase — share this short link or QR gift tag.'
              : 'All your edits, cover choice, pages, and secret note are saved inside this link and QR gift tag.'}
        </p>

        {cloudError && <p className="auth-error-msg">{cloudError}</p>}

        {!userId ? (
          <div className="share-login-required-box">
            <div className="share-login-required-title">
              <Lock size={16} />
              <span>Login Required for Share Link & QR Code</span>
            </div>
            <p className="share-login-required-text">
              Bina login ke card save, share link ya QR code generate nahi hota. Apne email & password se sign in karein.
            </p>
            <button
              type="button"
              className="share-login-btn"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
            >
              <Lock size={15} />
              <span>Sign In / Create Account</span>
            </button>
          </div>
        ) : savingCloud ? (
          <div className="share-cloud-loading">
            <Loader2 size={18} className="spin-loader" />
            <span>Saving card & generating short share link...</span>
          </div>
        ) : (
          <>
            <div className="share-url-box">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="share-url-input"
                onFocus={(e) => e.target.select()}
              />
              <button type="button" className="share-copy-btn" onClick={handleCopy}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>

            {/* Scannable QR Gift Tag */}
            <div className="qr-gift-tag-box">
              {qrDataUrl ? (
                <div className="qr-tag-card">
                  <img src={qrDataUrl} alt="Scan to open greeting card" className="qr-tag-img" />
                  <div className="qr-tag-info">
                    <div className="qr-tag-kicker">
                      <Heart size={12} fill="#be185d" color="#be185d" />
                      <span>SCAN GIFT TAG</span>
                    </div>
                    <div className="qr-tag-for">For {data.identity.recipientName}</div>
                    <div className="qr-tag-from">From {data.identity.senderName}</div>
                    <a
                      href={qrDataUrl}
                      download="love-letter-qr.png"
                      className="qr-download-btn"
                    >
                      <Download size={13} />
                      <span>Save QR Tag</span>
                    </a>
                  </div>
                </div>
              ) : qrTooLong ? (
                <div className="qr-too-long-note">
                  <QrCode size={16} />
                  <span>
                    Uploaded device photos make the URL too large for a QR code. Use{' '}
                    <strong>Copy Link</strong> above, or sign in to generate a short cloud QR link.
                  </span>
                </div>
              ) : null}
            </div>
          </>
        )}

        <div className="share-actions-row">
          <button
            type="button"
            className="share-secondary-btn"
            onClick={() => {
              onPreviewRecipient();
              onClose();
            }}
          >
            <Eye size={15} />
            <span>Preview Shared View</span>
          </button>

          {userId && shareUrl && (
            <a
              className="share-secondary-btn"
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={15} />
              <span>Open in New Tab</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
