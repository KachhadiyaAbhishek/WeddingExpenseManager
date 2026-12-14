import { useEffect } from 'react';
import {
  ChevronRight,
  KeyRound,
  LogOut,
  Mail,
  MessageCircle,
  ShieldAlert,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';

export default function AccountSettingsModal({
  isOpen,
  family,
  onClose,
  onOpenChangePassword,
  onOpenInvite,
  onOpenDeleteAccount,
  onLogout,
}) {
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !family) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[500px] my-auto bg-white rounded-2xl shadow-xl border border-[#EDE7DD] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#F0ECE4]">
          <div>
            <h2
              id="account-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#261F20]"
            >
              Family Account Settings
            </h2>
            <p className="text-xs text-[#6A615E] mt-0.5">
              Manage your family profile, security &amp; invitations
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account settings"
            className="p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Family Profile Card */}
          <div className="rounded-2xl border border-[#EDE7DD] bg-[#FAF8F4] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#6A615E]">
                <span className="w-7 h-7 rounded-lg bg-white border border-[#EDE7DD] flex items-center justify-center text-[#822940]">
                  <Users className="w-3.5 h-3.5" />
                </span>
                <span>Family Name</span>
              </div>
              <span className="text-xs sm:text-sm font-semibold text-[#261F20] text-right">
                {family.familyName}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#6A615E]">
                <span className="w-7 h-7 rounded-lg bg-white border border-[#EDE7DD] flex items-center justify-center text-[#822940]">
                  <User className="w-3.5 h-3.5" />
                </span>
                <span>Username</span>
              </div>
              <span className="font-mono text-xs sm:text-sm font-semibold text-[#261F20]">
                {family.username}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 pt-1 border-t border-[#EDE7DD]/80">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#6A615E] shrink-0">
                <span className="w-7 h-7 rounded-lg bg-white border border-[#EDE7DD] flex items-center justify-center text-[#822940]">
                  <Mail className="w-3.5 h-3.5" />
                </span>
                <span>Recovery Email</span>
              </div>
              <span className="text-xs sm:text-sm font-medium text-[#261F20] break-all sm:text-right pl-9 sm:pl-0">
                {family.recoveryEmail}
              </span>
            </div>
          </div>

          {/* Modern Settings Action List */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#736B68]">
              Security &amp; Sharing
            </p>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChangePassword();
              }}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#EDE7DD] bg-white hover:bg-[#FAF8F4] px-4 py-3 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#FAF3F5] text-[#822940] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#261F20]">
                    Change Password
                  </p>
                  <p className="text-xs text-[#736B68] truncate">
                    Update shared family login password
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9A918B] group-hover:text-[#822940] shrink-0 transition-colors" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInvite();
              }}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#EDE7DD] bg-white hover:bg-[#FAF8F4] px-4 py-3 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#EEF9F2] text-[#1E7A50] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#261F20]">
                    WhatsApp Family Invitation
                  </p>
                  <p className="text-xs text-[#736B68] truncate">
                    Generate or revoke family invite links
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9A918B] group-hover:text-[#1E7A50] shrink-0 transition-colors" />
            </button>
          </div>

          {/* Danger Zone & Logout */}
          <div className="pt-3 border-t border-[#F0ECE4] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#736B68]">
              Session &amp; Danger Zone
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2DDD5] bg-white hover:bg-[#FAF8F4] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#261F20] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#5C524B]" />
                <span>Logout</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeleteAccount();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] hover:bg-[#FBE4E4] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#B83B35] transition-colors cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Delete Account</span>
                <Trash2 className="w-3.5 h-3.5 hidden sm:inline" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
