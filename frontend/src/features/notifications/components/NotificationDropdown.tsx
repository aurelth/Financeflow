import { Bell, Check, CheckCheck } from 'lucide-react'
import { useEffect } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { useTranslation } from 'react-i18next'
import { getDateFnsLocale } from '@/lib/dateLocale'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNotificationStore } from '@/store/notificationStore'
import { useNotifications, useMarkAsRead, useMarkAllAsRead } from '../api/useNotifications'
import type { Notification } from '../types/notification.types'

export default function NotificationDropdown() {
  const { t } = useTranslation('notifications')
  const { data, isLoading }       = useNotifications()
  const { mutate: markAsRead }    = useMarkAsRead()
  const { mutate: markAllAsRead } = useMarkAllAsRead()
  const {
    notifications, unreadCount,
    setNotifications, markAsRead: storeMarkAsRead, markAllAsRead: storeMarkAllAsRead,
  } = useNotificationStore()

  useEffect(() => {
    if (data) setNotifications(data)
  }, [data, setNotifications])

  const handleMarkAsRead    = (id: string) => { markAsRead(id); storeMarkAsRead(id) }
  const handleMarkAllAsRead = () => { markAllAsRead(); storeMarkAllAsRead() }

  // Config de tipos com tokens da nova paleta
  const typeConfig: Record<string, { bg: string; border: string; color: string; label: string }> = {
    BudgetCritical:         { bg: 'color-mix(in srgb, var(--ff-expense) 8%, transparent)',  border: 'color-mix(in srgb, var(--ff-expense) 20%, transparent)',  color: 'var(--ff-expense)',   label: `🚨 ${t('types.BudgetCritical')}`        },
    BudgetWarning:          { bg: 'color-mix(in srgb, var(--ff-pending) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-pending) 20%, transparent)', color: 'var(--ff-pending)',   label: `🔔 ${t('types.BudgetWarning')}`          },
    TransactionDueTomorrow: { bg: 'color-mix(in srgb, var(--ff-pending) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-pending) 20%, transparent)', color: 'var(--ff-pending)',   label: `⏰ ${t('types.TransactionDueTomorrow')}`   },
    TransactionDueIn3Days:  { bg: 'color-mix(in srgb, var(--ff-scheduled) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-scheduled) 20%, transparent)', color: 'var(--ff-scheduled)', label: `📅 ${t('types.TransactionDueIn3Days')}` },
    TransactionDueToday:    { bg: 'color-mix(in srgb, var(--ff-pending) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-pending) 20%, transparent)', color: 'var(--ff-pending)',   label: `🔔 ${t('types.TransactionDueToday')}`      },
    TransactionOverdue:     { bg: 'color-mix(in srgb, var(--ff-expense) 8%, transparent)',  border: 'color-mix(in srgb, var(--ff-expense) 20%, transparent)',  color: 'var(--ff-expense)',   label: `⚠️ ${t('types.TransactionOverdue')}`         },
    WeeklySummary:          { bg: 'color-mix(in srgb, var(--ff-scheduled) 8%, transparent)', border: 'color-mix(in srgb, var(--ff-scheduled) 20%, transparent)', color: 'var(--ff-scheduled)', label: `📊 ${t('types.WeeklySummary')}`  },
  }

  const defaultType = { bg: 'var(--ff-bg-elevated)', border: 'var(--ff-border)', color: 'var(--ff-text-muted)', label: `🔔 ${t('types.default')}` }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="relative p-2 rounded-xl transition-colors"
          style={{ color: 'var(--ff-text-muted)' }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--ff-text-primary)'
            e.currentTarget.style.background = 'var(--ff-bg-elevated)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--ff-text-muted)'
            e.currentTarget.style.background = 'transparent'
          }}
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span
              className="absolute -top-1 -right-1 w-5 h-5 text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse"
              style={{ background: 'var(--ff-brand)', color: 'var(--ff-on-brand)' }}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-96 max-w-[calc(100vw-1rem)] p-0"
        style={{ background: 'var(--ff-bg-card)', border: '1px solid var(--ff-border)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid var(--ff-border)' }}
        >
          <div className="flex items-center gap-2">
            <Bell size={15} style={{ color: 'var(--ff-text-muted)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--ff-text-primary)' }}>
              {t('title')}
            </span>
            {unreadCount > 0 && (
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{ background: 'var(--ff-brand-soft)', color: 'var(--ff-brand-ink)' }}
              >
                {t('new', { count: unreadCount })}
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              className="flex items-center gap-1 text-xs transition-colors"
              style={{ color: 'var(--ff-brand-ink)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-hover)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-brand-ink)')}
            >
              <CheckCheck size={13} />
              {t('markAll')}
            </button>
          )}
        </div>

        {/* Lista */}
        <div className="max-h-80 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div
                className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin"
                style={{ borderColor: 'var(--ff-brand)', borderTopColor: 'transparent' }}
              />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <Bell size={28} style={{ color: 'var(--ff-text-muted)' }} />
              <p className="text-sm" style={{ color: 'var(--ff-text-muted)' }}>
                {t('empty')}
              </p>
            </div>
          ) : (
            notifications.map(n => (
              <NotificationItem
                key={n.id}
                notification={n}
                config={typeConfig[n.type] ?? defaultType}
                onMarkAsRead={handleMarkAsRead}
              />
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface NotificationItemProps {
  notification: Notification
  config:       { bg: string; border: string; color: string; label: string }
  onMarkAsRead: (id: string) => void
}

function NotificationItem({ notification, config, onMarkAsRead }: NotificationItemProps) {
  const { t, i18n } = useTranslation('notifications')
  const dateStr = notification.createdAt.endsWith('Z')
    ? notification.createdAt
    : `${notification.createdAt}Z`

  const timeAgo = formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: getDateFnsLocale(i18n.language) })

  return (
    <div
      className="px-4 py-3 transition-colors"
      style={{
        borderBottom: '1px solid var(--ff-border-subtle)',
        opacity:      notification.isRead ? 0.6 : 1,
        background:   notification.isRead ? 'transparent' : 'var(--ff-bg-elevated)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <span
            className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1.5"
            style={{ background: config.bg, border: `1px solid ${config.border}`, color: config.color }}
          >
            {config.label}
          </span>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ff-text-secondary)' }}>
            {notification.message}
          </p>
          <p className="text-[11px] mt-1" style={{ color: 'var(--ff-text-muted)' }}>
            {timeAgo}
          </p>
        </div>
        {!notification.isRead && (
          <button
            onClick={() => onMarkAsRead(notification.id)}
            title={t('markAsRead')}
            className="mt-1 flex-shrink-0 transition-colors"
            style={{ color: 'var(--ff-text-muted)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--ff-brand-ink)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--ff-text-muted)')}
          >
            <Check size={14} />
          </button>
        )}
      </div>
    </div>
  )
}