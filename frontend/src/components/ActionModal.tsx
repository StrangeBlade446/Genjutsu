import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';

export type ModalMode = 'connect' | 'reserve' | null;

interface ActionModalProps {
  mode: ModalMode;
  onClose: () => void;
}

export function ActionModal({ mode, onClose }: ActionModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [tier, setTier] = useState('Titanium Core');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!mode) return;
    setError('');
    setSubmitted(false);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose]);

  if (!mode) return null;

  const isReserve = mode === 'reserve';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative w-full max-w-md rounded-2xl bg-neutral-950 border border-white/15 p-6 sm:p-7 text-white shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-4 right-4 rounded-full p-2 text-gray-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>

        {submitted ? (
          <div className="py-4">
            <p className="text-xs uppercase tracking-[0.16em] text-red-400 mb-2">
              {isReserve ? 'Reservation logged' : 'Connection requested'}
            </p>
            <h2 id="modal-title" className="text-2xl font-medium tracking-tight mb-3">
              Confirmed for {name.trim()}
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed mb-6">
              {isReserve
                ? `Your ${tier} enhancement allocation request has been recorded for ${email.trim()}.`
                : `An integration specialist will follow up at ${email.trim()} shortly.`}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full bg-white text-gray-900 text-sm font-semibold px-6 py-3 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="text-xs uppercase tracking-[0.16em] text-white/60 mb-2">
              {isReserve ? 'Early Allocation' : 'Direct Channel'}
            </p>
            <h2 id="modal-title" className="text-2xl font-medium tracking-tight mb-2">
              {isReserve ? 'Reserve your slot' : 'Connect with our lab'}
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed mb-5">
              {isReserve
                ? 'Select a carbon-titanium configuration to hold your place in the next intake.'
                : 'Share your contact details for clinical specs, biometric pairing, or a live demo.'}
            </p>

            <div className="space-y-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs text-gray-300 mb-1.5">
                  Full name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Vance"
                  className="w-full rounded-lg bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs text-gray-300 mb-1.5">
                  Email address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@domain.com"
                  className="w-full rounded-lg bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white"
                />
              </div>

              {isReserve && (
                <div>
                  <label htmlFor="reserve-tier" className="block text-xs text-gray-300 mb-1.5">
                    Module tier
                  </label>
                  <select
                    id="reserve-tier"
                    value={tier}
                    onChange={(e) => setTier(e.target.value)}
                    className="w-full rounded-lg bg-neutral-900 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                  >
                    <option value="Titanium Core">Titanium Core</option>
                    <option value="Carbon Reflex">Carbon Reflex</option>
                    <option value="Neural Bridge">Neural Bridge</option>
                  </select>
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full bg-white text-gray-900 text-sm font-semibold px-6 py-3 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
              >
                {isReserve ? 'Confirm Reservation' : 'Send Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
