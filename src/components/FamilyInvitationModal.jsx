import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  createInvitation,
  fetchInvitations,
  revokeInvitation,
} from '../services/api';
import { formatDate } from '../utils/formatters';

export default function FamilyInvitationModal({ isOpen, family, onClose }) {
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchInvitations();
      setInvitations(data.invitations || []);
    } catch (err) {
      setError(err.message || 'Unable to load invitations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setGeneratedUrl('');
      setCopied(false);
      setError('');
      return;
    }
    loadList();
  }, [isOpen, loadList]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !family) return null;

  async function handleGenerateInvite() {
    setCreating(true);
    setError('');
    setCopied(false);
    try {
      const data = await createInvitation('WhatsApp Family Invite');
      const url = `${window.location.origin}/?invite=${data.inviteToken}`;
      setGeneratedUrl(url);
      await loadList();
    } catch (err) {
      setError(err.message || 'Failed to generate invitation link.');
    } finally {
      setCreating(false);
    }
  }

  async function handleCopy() {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Could not copy automatically. Please copy the link manually.');
    }
  }

  async function handleRevoke(id) {
    setRevokingId(id);
    setError('');
    try {
      await revokeInvitation(id);
      await loadList();
    } catch (err) {
      setError(err.message || 'Failed to revoke invitation.');
    } finally {
      setRevokingId(null);
    }
  }

  const whatsappText = generatedUrl
    ? `Join the ${family.familyName} wedding budget ledger on VivahBook:\n${generatedUrl}\n\nSign in using our shared family username: ${family.username}`
    : '';
  const whatsappShareHref = generatedUrl
    ? `https://wa.me/?text=${encodeURIComponent(whatsappText)}`
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] my-auto bg-white rounded-2xl shadow-xl border border-[#EDE7DD] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#F0ECE4]">
          <div>
            <h2
              id="invite-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#261F20]"
            >
              Family Invitation
            </h2>
            <p className="text-xs text-[#6A615E] mt-0.5">
              Invite family members to share {family.familyName}&apos;s ledger
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invitation modal"
            className="p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3.5 py-2.5 text-xs sm:text-sm text-[#B83B35]"
            >
              {error}
            </div>
          )}

          {/* Security Notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#EDE7DD] bg-[#FAF8F4] px-3.5 py-3 text-xs text-[#5C524B]">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#822940] mt-0.5" />
            <span>
              Invitation links never include your password and do not bypass
              authentication. Family members must sign in with your shared
              username and password.
            </span>
          </div>

          {/* Generate Invite Button */}
          <button
            type="button"
            onClick={handleGenerateInvite}
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#822940] hover:bg-[#6E2135] py-2.5 px-4 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>
              {creating ? 'Generating Link...' : 'Generate Invitation Link (7 Days)'}
            </span>
          </button>

          {/* Newly Generated Link & WhatsApp Share */}
          {generatedUrl && (
            <div className="rounded-xl border border-[#CBE7D5] bg-[#EEF9F2] p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1E7A50]">
                <Link2 className="w-4 h-4" />
                <span>Invitation Link Ready</span>
              </div>
              <input
                type="text"
                readOnly
                value={generatedUrl}
                onClick={(e) => e.target.select()}
                className="w-full rounded-lg border border-[#CBE7D5] bg-white px-3 py-2 text-xs text-[#261F20] font-mono focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4CFC7] bg-white hover:bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#261F20] transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1E7A50]" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E7A50] hover:bg-[#17613F] px-3 py-2 text-xs font-semibold text-white transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Share on WhatsApp</span>
                </a>
              </div>
            </div>
          )}

          {/* Existing Invitations List */}
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C524B] mb-2">
              Recent Invitations
            </h3>
            <div className="max-h-[210px] overflow-y-auto divide-y divide-[#F0ECE4] rounded-xl border border-[#EDE7DD]">
              {loading ? (
                <p className="py-6 text-center text-xs text-[#736B68]">
                  Loading invitations...
                </p>
              ) : invitations.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#736B68]">
                  No invitation links generated yet.
                </p>
              ) : (
                invitations.map((inv) => {
                  const isRevoked = Boolean(inv.revokedAt);
                  const isExpired =
                    !isRevoked && new Date(inv.expiresAt) <= new Date();
                  const isActive = !isRevoked && !isExpired;
                  const createdIso = inv.createdAt
                    ? inv.createdAt.slice(0, 10)
                    : '';
                  const expiresIso = inv.expiresAt
                    ? inv.expiresAt.slice(0, 10)
                    : '';

                  return (
                    <div
                      key={inv._id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#261F20] truncate">
                          {inv.label}
                        </p>
                        <p className="text-[11px] text-[#736B68]">
                          Created {formatDate(createdIso)} · Expires{' '}
                          {formatDate(expiresIso)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            isActive
                              ? 'bg-[#E7F4EC] text-[#1E7A50]'
                              : isRevoked
                                ? 'bg-[#FDF2F2] text-[#B83B35]'
                                : 'bg-[#F1ECE4] text-[#6A615E]'
                          }`}
                        >
                          {isActive
                            ? 'Active'
                            : isRevoked
                              ? 'Revoked'
                              : 'Expired'}
                        </span>
                        {isActive && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(inv._id)}
                            disabled={revokingId === inv._id}
                            title="Revoke invitation"
                            className="p-1.5 rounded-md text-[#D96B66] hover:text-[#B83B35] hover:bg-[#FDECEC] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
