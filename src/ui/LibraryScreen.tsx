import { useState } from 'react'
import { Archive, Eye, Search, Trash2, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { decryptedPageUrl } from '../prescription/api'
import { DEMO_RX_IMAGE_DATA_URL } from '../prescription/demoFixtures'
import type { ConfirmedPrescription } from '../prescription/types'

export function LibraryScreen({
  lang,
  items,
  archivedIds,
  canReadAloud,
  onReadAloud,
  onOpenRx,
  onToggleArchive,
  onDeleteRx,
}: {
  lang: Lang
  items: ConfirmedPrescription[]
  archivedIds: string[]
  canReadAloud: boolean
  onReadAloud: (text: string) => void
  onOpenRx: (rx: ConfirmedPrescription) => void
  onToggleArchive: (id: string) => void
  onDeleteRx: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [viewImageRx, setViewImageRx] = useState<ConfirmedPrescription | null>(null)

  const q = query.trim().toLowerCase()
  const filtered = items.filter((rx) => {
    if (!q) return true
    const blob = [rx.doctor, rx.clinic, rx.date, ...rx.medicines.map((m) => m.name)].join(' ').toLowerCase()
    return blob.includes(q)
  })

  // Overlap detection across active (non-archived) prescriptions
  const activeItems = items.filter((rx) => !archivedIds.includes(rx.prescription_id))
  const medCount = new Map<string, number>()
  for (const rx of activeItems) {
    const uniq = new Set(rx.medicines.map((m) => m.name.toLowerCase()))
    for (const name of uniq) medCount.set(name, (medCount.get(name) ?? 0) + 1)
  }
  const overlaps = Array.from(medCount.entries())
    .filter(([, count]) => count > 1)
    .map(([name]) => name)

  return (
    <section className="screen" data-testid="library-screen">
      <div className="card">
        <div className="rx-card-head">
          <h2 className="screen-title">{t(lang, 'libTitle')}</h2>
          <button
            type="button"
            className="pill-btn"
            onClick={() => onReadAloud(`${t(lang, 'libTitle')}. ${items.length}`)}
            disabled={!canReadAloud}
          >
            <Volume2 size={15} aria-hidden="true" /> {t(lang, 'readAloud')}
          </button>
        </div>
        <div className="step-text-bar">
          <Search size={16} aria-hidden="true" />
          <input
            type="text"
            className="step-text-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(lang, 'libSearchPlaceholder')}
            data-testid="lib-search-input"
          />
        </div>
        {overlaps.length > 0 && (
          <div className="notice notice-info" data-testid="lib-overlap-notice">
            {t(lang, 'rxDuplicateWarn')} ({overlaps.join(', ')})
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card" data-testid="lib-empty">
          <p>{t(lang, 'libEmpty')}</p>
        </div>
      ) : (
        filtered.map((rx) => {
          const isArchived = archivedIds.includes(rx.prescription_id)
          return (
            <div key={rx.prescription_id} className="card" data-testid={`lib-item-${rx.prescription_id}`}>
              <div className="rx-card-head">
                <strong>
                  {rx.doctor} {rx.date ? `· ${rx.date}` : ''}
                </strong>
                <span className={`rx-badge ${isArchived ? 'status-marked_unreadable' : 'status-agreed'}`}>
                  {isArchived ? t(lang, 'libArchived') : t(lang, 'libActive')}
                </span>
              </div>
              <p className="small">{rx.medicines.map((m) => `${m.name} ${m.strength}`).join(', ')}</p>
              <div className="btn-row">
                <button type="button" className="pill-btn pill-primary" onClick={() => onOpenRx(rx)} data-testid={`lib-open-${rx.prescription_id}`}>
                  {t(lang, 'libOpen')}
                </button>
                <button type="button" className="pill-btn" onClick={() => setViewImageRx(rx)} data-testid={`lib-img-${rx.prescription_id}`}>
                  <Eye size={14} aria-hidden="true" /> {t(lang, 'libViewImage')}
                </button>
                <button type="button" className="pill-btn" onClick={() => onToggleArchive(rx.prescription_id)} data-testid={`lib-archive-${rx.prescription_id}`}>
                  <Archive size={14} aria-hidden="true" /> {isArchived ? t(lang, 'libUnarchive') : t(lang, 'libArchive')}
                </button>
                <button type="button" className="pill-btn" onClick={() => onDeleteRx(rx.prescription_id)} data-testid={`lib-delete-${rx.prescription_id}`}>
                  <Trash2 size={14} aria-hidden="true" /> {t(lang, 'libDelete')}
                </button>
              </div>
            </div>
          )
        })
      )}

      {viewImageRx && (
        <div className="card" data-testid="lib-image-viewer">
          <div className="rx-card-head">
            <strong>{viewImageRx.doctor}</strong>
            <button type="button" className="pill-btn" onClick={() => setViewImageRx(null)}>
              {t(lang, 'close')}
            </button>
          </div>
          <img
            src={viewImageRx.is_demo ? DEMO_RX_IMAGE_DATA_URL : decryptedPageUrl(viewImageRx.prescription_id, 0)}
            alt="Original prescription"
            className="annotated-img"
          />
        </div>
      )}
    </section>
  )
}
