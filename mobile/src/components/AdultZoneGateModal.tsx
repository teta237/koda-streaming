import React, { useState, useEffect } from 'react';
import { Lock } from 'lucide-react';
import { createAdultPin, verifyAdultPin } from '../services/api';

interface AdultZoneGateModalProps {
  isOpen: boolean;
  step: 'pin' | 'age';
  hasPin: boolean;
  pinKey: string;
  onCancel: () => void;
  onPinSuccess: (createdPin?: boolean) => void;
  onAgeConfirm: () => void;
}

export const AdultZoneGateModal: React.FC<AdultZoneGateModalProps> = ({
  isOpen,
  step,
  hasPin,
  pinKey,
  onCancel,
  onPinSuccess,
  onAgeConfirm,
}) => {
  const [pinInput, setPinInput] = useState<string>('');
  const [confirmPinInput, setConfirmPinInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setPinInput('');
      setConfirmPinInput('');
      setError(null);
    }
  }, [isOpen, step, hasPin]);

  if (!isOpen) return null;

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPin = pinInput.replace(/\s+/g, '');
    if (!/^\d{4,12}$/.test(cleanPin)) {
      setError('Entrez un code PIN de 4 chiffres minimum.');
      return;
    }

    if (!hasPin) {
      if (cleanPin !== confirmPinInput.replace(/\s+/g, '')) {
        setError('Les deux codes PIN ne correspondent pas.');
        return;
      }
      setIsSubmitting(true);
      try {
        const resp = await createAdultPin(pinKey, cleanPin);
        if (resp.success) {
          onPinSuccess(true);
        } else {
          setError(resp.error || 'Impossible d’enregistrer le code PIN.');
        }
      } catch {
        setError('Serveur inaccessible. Réessayez.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const resp = await verifyAdultPin(pinKey, cleanPin);
      if (resp.valid) {
        onPinSuccess(false);
      } else {
        setError('Code PIN incorrect.');
      }
    } catch {
      setError('Impossible de vérifier le code PIN.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === 'age') {
    return (
      <div className="fixed inset-0 z-[95] bg-black/94 backdrop-blur-md flex items-center justify-center p-6 select-none">
        {/* Subtle dimmed lock backdrop motif matching reference */}
        <Lock className="w-24 h-24 text-white/[0.06] absolute top-[32%] pointer-events-none" />

        <div className="relative z-10 w-full max-w-[330px] text-center space-y-5">
          <div className="space-y-2">
            <h2 className="text-[26px] font-bold text-white tracking-tight">
              Réservé aux adultes
            </h2>
            <p className="text-sm text-slate-200 font-medium">
              Confirmez-vous avoir 18 ans ou plus ?
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="py-3.5 px-3 rounded-xl bg-white text-black font-bold text-xs uppercase tracking-wide shadow-lg active:scale-95 transition-transform cursor-pointer"
            >
              Non, quitter
            </button>
            <button
              type="button"
              onClick={onAgeConfirm}
              className="py-3.5 px-3 rounded-xl bg-white text-black font-bold text-xs uppercase tracking-wide shadow-lg active:scale-95 transition-transform cursor-pointer"
            >
              Oui, j’ai 18+
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[95] bg-[#0b0d12]/95 backdrop-blur-md flex items-center justify-center p-5 select-none">
      <form
        onSubmit={handlePinSubmit}
        className="w-full max-w-[335px] rounded-[24px] bg-[#1c1c1e] border border-white/10 p-6 shadow-2xl space-y-5"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Lock className="w-11 h-11 text-[#d4d4d8] fill-[#d4d4d8]/85" />
          </div>
          <h2 className="text-lg font-extrabold text-white tracking-tight">
            {hasPin ? 'Entrer le PIN AdultZone' : 'Créer votre PIN AdultZone'}
          </h2>
          {!hasPin && (
            <p className="text-xs text-slate-400">
              Choisissez un code PIN d’au moins 4 chiffres pour protéger cet espace.
            </p>
          )}
        </div>

        <div className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoFocus
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
            placeholder={hasPin ? 'Entrer votre PIN' : 'Nouveau code PIN (4+ chiffres)'}
            className="w-full rounded-xl bg-[#2c2c2e] border border-white/10 px-4 py-3.5 text-sm text-white placeholder-[#7c7c80] focus:outline-none focus:border-[#4ca2ff]"
          />

          {!hasPin && (
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              value={confirmPinInput}
              onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
              placeholder="Confirmer le code PIN"
              className="w-full rounded-xl bg-[#2c2c2e] border border-white/10 px-4 py-3.5 text-sm text-white placeholder-[#7c7c80] focus:outline-none focus:border-[#4ca2ff]"
            />
          )}

          {error && (
            <p className="text-xs font-bold text-rose-400 text-center">
              {error}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 rounded-full bg-[#3a3a3c] hover:bg-[#48484a] text-white text-xs font-bold uppercase tracking-wide cursor-pointer active:scale-95 transition-transform"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="py-2.5 rounded-full bg-[#4ca2ff] hover:bg-[#3b91f0] text-white text-xs font-bold uppercase tracking-wide cursor-pointer active:scale-95 transition-transform disabled:opacity-60"
          >
            {isSubmitting ? '...' : 'Confirmer'}
          </button>
        </div>
      </form>
    </div>
  );
};
