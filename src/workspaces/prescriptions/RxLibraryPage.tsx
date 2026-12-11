import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Archive, FolderOpen, Image as ImageIcon, RotateCcw, Search, Trash2, X } from 'lucide-react'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import type { ExtractedPrescription } from '../../domain/prescriptions/types'
import { rx } from '../../i18n/prescriptions'
import { SimulatedRxDocument } from '../../ui/Artwork'
import { BigButton, ConfirmDialog } from '../../ui/components'
import { RxSubNav } from './components/RxChrome'
import { useRx } from './RxContext'

type FilterKind = 'all' | 'active' | 'archived'

export function RxLibraryPage() {
  const { lang } = useLang()
  const { showToast } = usePrefs()
  const nav = useNavigate()
  const {
    library,
    refreshLibrary,
    openConfirmed,
    toggleArchivePrescription,
    deletePrescription,
    restoreSampleLibrary,
  } = useRx()

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<FilterKind>('all')
  const [viewerRx, setViewerRx] = useState<ExtractedPrescription | null>(() => library[0] ?? null)
  const [pendingDelete, setPendingDelete] = useState<ExtractedPrescription | null>(null)

  useEffect(() => {
    refreshLibrary()
  }, [refreshLibrary])

  const duplicateMedName = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of library) {
      const seenInItem = new Set<string>()
      for (const m of item.medicines) {
        const key = `${m.name} ${m.strength}`.trim()
        if (!seenInItem.has(key)) {
          seenInItem.add(key)
          counts.set(key, (counts.get(key) ?? 0) + 1)
        }
      }
    }
    for (const [name, count] of counts.entries()) {
      if (count > 1) return name
    }
    return null
  }, [library])

  const filtered = library.filter((item) => {
    if (filter === 'active' && item.archived) return false
    if (filter === 'archived' && !item.archived) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return (
      item.doctor.toLowerCase().includes(q) ||
      item.clinic.toLowerCase().includes(q) ||
      item.date.toLowerCase().includes(q) ||
      item.medicines.some((m) => m.name.toLowerCase().includes(q))
    )
  })

  return (
    <div className="rx-workspace">
      <RxSubNav />

      <section className="screen">
        <div className="rx-section-head">
          <h2 className="section-heading">{rx(lang, 'library')}</h2>
          <span className="rx-badge font-mono">
            SIMULATED · {library.length} {lang === 'te' ? 'చీటీలు' : 'Prescriptions'}
          </span>
        </div>

        {/* Search + Filter Strip */}
        <div className="rx-lib-search-row">
          <div className="rx-search-box">
            <Search size={17} className="rx-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="rx-input rx-search-input"
              value={query}
              placeholder={rx(lang, 'searchLibPlaceholder')}
              aria-label={rx(lang, 'searchLibPlaceholder')}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="rx-med-tabs">
            {(
              [
                ['all', lang === 'te' ? 'అన్నీ' : 'All'],
                ['active', lang === 'te' ? 'యాక్టివ్' : 'Active'],
                ['archived', lang === 'te' ? 'ఆర్కైవ్' : 'Archived'],
              ] as const
            ).map(([k, lbl]) => (
              <button key={k} type="button" className={`demo-chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Cross-Prescription Duplicate Overlap Warning */}
        {duplicateMedName && (
          <div className="rx-warning-strip" role="alert">
            <div className="rx-warning-copy">
              <AlertTriangle size={19} className="rx-warning-icon" aria-hidden="true" />
              <div>
                <p className="strong">{rx(lang, 'crossOverlapTitle')}</p>
                <p className="small">{rx(lang, 'crossOverlapDesc', { med: duplicateMedName })}</p>
              </div>
            </div>
          </div>
        )}

        {library.length === 0 ? (
          <div className="surface-panel rx-empty-lib">
            <p className="lead">{rx(lang, 'libraryEmpty')}</p>
            <p className="small">{rx(lang, 'libraryHint')}</p>
            <div className="btn-row">
              <BigButton
                label={rx(lang, 'scan')}
                variant="primary"
                onClick={() => nav('/prescriptions/scan/capture')}
              />
              <BigButton
                label={rx(lang, 'loadSample')}
                onClick={restoreSampleLibrary}
              />
            </div>
          </div>
        ) : (
          <div className="rx-split-12">
            {/* Hairline-divided Prescription List */}
            <section className="surface-panel rx-lib-list-col" aria-label={rx(lang, 'library')}>
              {filtered.map((item) => (
                <article key={item.id} className={`rx-lib-row ${item.archived ? 'archived' : ''}`}>
                  <div className="rx-section-head">
                    <div>
                      <div className="rx-lib-title-row">
                        <h3 className="card-title">
                          {item.doctor} · {item.clinic}
                        </h3>
                        <span className={`rx-badge ${item.archived ? '' : 'rx-badge-good'}`}>
                          {item.archived
                            ? lang === 'te'
                              ? 'ఆర్కైవ్'
                              : 'Archived'
                            : lang === 'te'
                              ? 'యాక్టివ్'
                              : 'Active'}
                        </span>
                      </div>
                      <p className="small font-mono">
                        {item.date} · {item.medicines.length} Medicines ({item.medicines.map((m) => m.name).join(', ')})
                      </p>
                    </div>
                    <span className="rx-badge">{rx(lang, 'simulatedTag')}</span>
                  </div>

                  <div className="rx-lib-actions">
                    <button
                      type="button"
                      className="demo-chip active"
                      onClick={() => {
                        openConfirmed(item)
                        nav('/prescriptions/scan/confirmed')
                      }}
                    >
                      <FolderOpen size={14} aria-hidden="true" /> {lang === 'te' ? 'తెరవండి (Open)' : 'Open'}
                    </button>
                    <button type="button" className="demo-chip" onClick={() => setViewerRx(item)}>
                      <ImageIcon size={14} aria-hidden="true" /> {lang === 'te' ? 'ఫోటో చూడండి' : 'View image'}
                    </button>
                    <button
                      type="button"
                      className="demo-chip"
                      onClick={() => {
                        toggleArchivePrescription(item.id)
                        showToast({
                          tone: 'info',
                          text: item.archived
                            ? lang === 'te'
                              ? 'చీటీ పునరుద్ధరించబడింది'
                              : 'Prescription restored'
                            : lang === 'te'
                              ? 'చీటీ ఆర్కైవ్ చేయబడింది'
                              : 'Prescription archived',
                        })
                      }}
                    >
                      {item.archived ? <RotateCcw size={14} aria-hidden="true" /> : <Archive size={14} aria-hidden="true" />}
                      <span>{item.archived ? (lang === 'te' ? 'పునరుద్ధరించు' : 'Restore') : lang === 'te' ? 'ఆర్కైవ్' : 'Archive'}</span>
                    </button>
                    <button type="button" className="demo-chip rx-danger-chip" onClick={() => setPendingDelete(item)}>
                      <Trash2 size={14} aria-hidden="true" /> {lang === 'te' ? 'తొలగించు' : 'Delete'}
                    </button>
                  </div>
                </article>
              ))}
            </section>

            {viewerRx && (
              <aside className="surface-panel rx-lib-viewer" aria-label={rx(lang, 'originalImage')}>
                <div className="rx-section-head">
                  <h3 className="card-title">{rx(lang, 'originalImage')}</h3>
                  <button type="button" className="demo-chip" onClick={() => setViewerRx(null)}>
                    <X size={14} aria-hidden="true" /> {lang === 'te' ? 'మూసివేయి' : 'Close'}
                  </button>
                </div>
                <SimulatedRxDocument
                  doctor={viewerRx.doctor}
                  clinic={viewerRx.clinic}
                  date={viewerRx.date}
                  medicines={viewerRx.medicines}
                  uploadedImageUrl={viewerRx.imageDataUrl}
                />
                <p className="small font-mono">
                  {viewerRx.doctor} · {viewerRx.date}
                </p>
              </aside>
            )}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={lang === 'te' ? 'ఈ మందుల చీటీని శాశ్వతంగా తొలగించాలా?' : 'Delete this prescription permanently?'}
        description={
          lang === 'te'
            ? 'తొలగించిన తర్వాత ఈ చీటీ తిరిగి రాదు.'
            : 'Once deleted, this prescription cannot be recovered.'
        }
        cancelLabel={lang === 'te' ? 'రద్దు చేయండి' : 'Cancel'}
        confirmLabel={lang === 'te' ? 'అవును, తొలగించు' : 'Confirm delete'}
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deletePrescription(pendingDelete.id)
            if (viewerRx?.id === pendingDelete.id) setViewerRx(null)
          }
          setPendingDelete(null)
        }}
      />
    </div>
  )
}
