import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, ShieldCheck, ShieldOff, UserCheck, UserX, KeyRound, Loader2, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  useAdminUsers,
  useDeactivateUser,
  useReactivateUser,
  usePromoteUser,
  useDemoteUser,
  useResetUserTwoFactor,
} from '../api/useAdmin'
import type { AdminUser } from '../types/admin.types'
import { useLocale } from '@/hooks/useLocale'
import { useAuthStore } from '@/store/authStore'

const badgeStyle = (isActive: boolean, role: string) => {
  if (role === 'Admin') return { background: 'color-mix(in srgb, var(--ff-brand) 12%, transparent)', color: 'var(--ff-brand-ink)', border: '1px solid color-mix(in srgb, var(--ff-brand) 30%, transparent)' }
  if (!isActive)        return { background: 'color-mix(in srgb, var(--ff-expense) 10%, transparent)',   color: 'var(--ff-expense)',  border: '1px solid color-mix(in srgb, var(--ff-expense) 20%, transparent)'  }
  return                       { background: 'color-mix(in srgb, var(--ff-transfer) 10%, transparent)',  color: 'var(--ff-transfer)',             border: '1px solid color-mix(in srgb, var(--ff-transfer) 20%, transparent)' }
}

const genderKey = (g: string) => g === 'Male' ? 'users.gender.male' : g === 'Female' ? 'users.gender.female' : null

interface ConfirmAction {
  type:   'deactivate' | 'reactivate' | 'promote' | 'demote' | 'resetTwoFactor'
  user:   AdminUser
}

export default function AdminUsersPage() {
  const { t } = useTranslation('admin')
  const { formatDate } = useLocale()
  const currentUserId = useAuthStore(s => s.user?.id)
  const [page,     setPage]     = useState(1)
  const [search,   setSearch]   = useState('')
  const [isActive, setIsActive] = useState<boolean | undefined>(undefined)
  const [confirm,  setConfirm]  = useState<ConfirmAction | null>(null)

  const { data, isLoading } = useAdminUsers(page, 20, search || undefined, isActive)

  const deactivate = useDeactivateUser()
  const reactivate = useReactivateUser()
  const promote    = usePromoteUser()
  const demote     = useDemoteUser()
  const resetTwoFactor = useResetUserTwoFactor()

  const isPending =
    deactivate.isPending || reactivate.isPending ||
    promote.isPending    || demote.isPending ||
    resetTwoFactor.isPending

  function handleConfirm() {
    if (!confirm) return
    const { type, user } = confirm

    const onSuccess = () => setConfirm(null)

    if (type === 'deactivate') deactivate.mutate(user.id, { onSuccess })
    if (type === 'reactivate') reactivate.mutate(user.id, { onSuccess })
    if (type === 'promote')    promote.mutate(user.id,    { onSuccess })
    if (type === 'demote')     demote.mutate(user.id,     { onSuccess })
    if (type === 'resetTwoFactor') resetTwoFactor.mutate(user.id, { onSuccess })
  }


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--ff-text-primary)' }}>
          {t('users.title')}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--ff-text-muted)' }}>
          {t('users.subtitle')}
        </p>
      </div>

      {/* Filtros */}
      <div
        className="rounded-2xl p-4 flex flex-wrap gap-3 items-center"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ff-text-muted)' }} />
          <input
            placeholder={t('users.searchPlaceholder')}
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm outline-none"
            style={{ background: 'var(--ff-bg-elevated)', border: '1px solid var(--ff-border)', color: 'var(--ff-text-primary)' }}
          />
        </div>

        <div className="flex gap-2">
          {([undefined, true, false] as const).map((val, i) => {
            const labels = [t('users.filters.all'), t('users.filters.active'), t('users.filters.inactive')]
            const active = isActive === val
            return (
              <button
                key={i}
                onClick={() => { setIsActive(val); setPage(1) }}
                className="px-3 py-2 rounded-xl text-xs font-medium transition-colors"
                style={{
                  background: active ? 'var(--ff-brand-soft)' : 'var(--ff-bg-elevated)',
                  color:      active ? 'var(--ff-brand-ink)'         : 'var(--ff-text-muted)',
                  border:     active ? '1px solid color-mix(in srgb, var(--ff-brand) 30%, transparent)' : '1px solid var(--ff-border)',
                }}
              >
                {labels[i]}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tabela */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin" style={{ color: 'var(--ff-brand-ink)' }} />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--ff-border)' }}>
                    {(['name', 'email', 'gender', 'status', 'createdAt', 'actions'] as const).map(col => (
                      <th
                        key={col}
                        className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wide"
                        style={{ color: 'var(--ff-text-muted)' }}
                      >
                        {t(`users.columns.${col}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data?.users.map(user => (
                    <tr
                      key={user.id}
                      style={{ borderBottom: '1px solid var(--ff-border-subtle)' }}
                    >
                      <td className="px-4 py-3" style={{ color: 'var(--ff-text-primary)' }}>
                        {user.name}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ff-text-secondary)' }}>
                        {user.email}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ff-text-secondary)' }}>
                        {genderKey(user.gender) ? t(genderKey(user.gender)!) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={badgeStyle(user.isActive, user.role)}
                        >
                          {user.role === 'Admin' ? t('users.status.admin') : user.isActive ? t('users.status.active') : t('users.status.inactive')}
                        </span>
                        {user.twoFactorEnabled && (
                          <span
                            className="ml-1.5 px-2 py-0.5 rounded-full text-xs font-medium"
                            style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)', border: '1px solid var(--ff-border)' }}
                          >
                            {t('users.twoFactorBadge')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ff-text-muted)' }}>
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {user.isActive ? (
                            <button
                              onClick={() => setConfirm({ type: 'deactivate', user })}
                              className="p-1.5 rounded-lg transition-colors"
                              title={t('users.action.deactivate.tooltip')}
                              style={{ color: 'var(--ff-text-muted)' }}
                              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-expense)')}
                              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                            >
                              <UserX size={15} />
                            </button>
                          ) : (
                            <button
                              onClick={() => setConfirm({ type: 'reactivate', user })}
                              className="p-1.5 rounded-lg transition-colors"
                              title={t('users.action.reactivate.tooltip')}
                              style={{ color: 'var(--ff-text-muted)' }}
                              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-ink)')}
                              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                            >
                              <UserCheck size={15} />
                            </button>
                          )}

                          {user.isActive && user.role === 'User' && (
                            <button
                              onClick={() => setConfirm({ type: 'promote', user })}
                              className="p-1.5 rounded-lg transition-colors"
                              title={t('users.action.promote.tooltip')}
                              style={{ color: 'var(--ff-text-muted)' }}
                              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-ink)')}
                              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                            >
                              <ShieldCheck size={15} />
                            </button>
                          )}

                          {user.twoFactorEnabled && user.id !== currentUserId && (
                            <button
                              onClick={() => setConfirm({ type: 'resetTwoFactor', user })}
                              className="p-1.5 rounded-lg transition-colors"
                              title={t('users.action.resetTwoFactor.tooltip')}
                              aria-label={t('users.action.resetTwoFactor.tooltip')}
                              style={{ color: 'var(--ff-text-muted)' }}
                              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-expense)')}
                              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                            >
                              <KeyRound size={15} />
                            </button>
                          )}

                          {user.isActive && user.role === 'Admin' && (
                            <button
                              onClick={() => setConfirm({ type: 'demote', user })}
                              className="p-1.5 rounded-lg transition-colors"
                              title={t('users.action.demote.tooltip')}
                              style={{ color: 'var(--ff-text-muted)' }}
                              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-expense)')}
                              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                            >
                              <ShieldOff size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Paginação */}
            {data && data.totalPages > 1 && (
              <div
                className="flex items-center justify-between px-4 py-3"
                style={{ borderTop: '1px solid var(--ff-border)' }}
              >
                <p className="text-xs" style={{ color: 'var(--ff-text-muted)' }}>
                  {t('users.found', { count: data.total })}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => p - 1)}
                    disabled={page === 1}
                    className="p-1.5 rounded-lg transition-colors disabled:opacity-40"
                    style={{ color: 'var(--ff-text-muted)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs" style={{ color: 'var(--ff-text-secondary)' }}>
                    {page} / {data.totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => p + 1)}
                    disabled={page === data.totalPages}
                    className="p-1.5 rounded-lg transition-colors disabled:opacity-40"
                    style={{ color: 'var(--ff-text-muted)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-text-primary)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de confirmação */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-2xl shadow-[var(--ff-shadow-pop)]"
            style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
          >
            <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--ff-border)' }}>
              <h2 className="font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
                {t(`users.action.${confirm.type}.title`)}
              </h2>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm" style={{ color: 'var(--ff-text-secondary)' }}>
                {t(`users.action.${confirm.type}.description`, { name: confirm.user.name })}
              </p>
            </div>
            <div className="flex gap-3 px-6 py-4" style={{ borderTop: '1px solid var(--ff-border)' }}>
              <button
                onClick={() => setConfirm(null)}
                disabled={isPending}
                className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                style={{ background: 'var(--ff-bg-elevated)', color: 'var(--ff-text-secondary)', border: '1px solid var(--ff-border)' }}
              >
                {t('common:actions.cancel')}
              </button>
              <button
                onClick={handleConfirm}
                disabled={isPending}
                className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                style={{
                  background: confirm.type === 'deactivate' || confirm.type === 'demote' || confirm.type === 'resetTwoFactor'
                    ? 'var(--ff-expense)' : 'var(--ff-brand)',
                  color: confirm.type === 'deactivate' || confirm.type === 'demote' || confirm.type === 'resetTwoFactor'
                    ? 'var(--ff-on-expense)' : 'var(--ff-on-brand)',
                }}
              >
                {isPending
                  ? <><Loader2 size={14} className="animate-spin" />{t('users.processing')}</>
                  : t(`users.action.${confirm.type}.title`)
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}