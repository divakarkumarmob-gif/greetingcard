import React from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { PassportCardData } from '../types/card';

interface GiftRevealModalProps {
  open: boolean;
  data: PassportCardData;
  onClose: () => void;
}

export const GiftRevealModal: React.FC<GiftRevealModalProps> = ({ open, data, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card gift-letter-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close letter">
          <X size={18} />
        </button>

        <div className="letter-seal-top">
          <Gift size={22} />
        </div>

        <div className="letter-to">FOR {data.identity.recipientName}</div>
        <h2 className="letter-title">{data.gift.secretTitle}</h2>
        <p className="letter-message">{data.gift.secretMessage}</p>

        {data.gift.voucherCode.trim().length > 0 && (
          <div className="letter-voucher">
            <div className="voucher-kicker">
              <Sparkles size={13} />
              <span>SPECIAL PASS / PROMISE</span>
            </div>
            <div className="voucher-code">{data.gift.voucherCode}</div>
          </div>
        )}

        <div className="letter-signoff">
          <span>With warmth,</span>
          <strong>{data.identity.senderName}</strong>
        </div>
      </div>
    </div>
  );
};
