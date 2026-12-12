import type { MedicineLine } from '../domain/prescriptions/types'

/** Local vector illustration of Vaani (zero external network calls). */
export function VaaniIllustration({ speaking, listening }: { speaking: boolean; listening: boolean }) {
  return (
    <div className={`vaani-portrait ${speaking ? 'is-speaking' : ''} ${listening ? 'is-listening' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 240 240" className="vaani-portrait-svg" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="240" height="240" rx="20" fill="#ECF5F4" />
        <circle cx="120" cy="120" r="88" fill="#DAE5E3" />
        {/* Warm shawl / kurta */}
        <path d="M44 224C52 178 82 160 120 160C158 160 188 178 196 224H44Z" fill="#004340" />
        <path d="M84 166C94 188 108 206 120 224C132 206 146 188 156 166" fill="#0F5C58" />
        {/* Stethoscope accent */}
        <path d="M82 172C82 194 98 208 120 208C142 208 158 194 158 172" stroke="#FFB68E" strokeWidth="5" strokeLinecap="round" />
        <circle cx="120" cy="212" r="9" fill="#9B4500" stroke="#FFFFFF" strokeWidth="2.5" />
        {/* Neck & Face */}
        <rect x="106" y="134" width="28" height="32" rx="12" fill="#E8B89A" />
        <circle cx="120" cy="98" r="42" fill="#F2C6AA" />
        {/* Hair & Bindi */}
        <path d="M78 96C78 66 96 48 120 48C144 48 162 66 162 96C154 78 138 70 120 70C102 70 86 78 78 96Z" fill="#1F2B2A" />
        <circle cx="120" cy="120" r="52" stroke="#004340" strokeOpacity="0.14" strokeWidth="2" />
        <circle cx="120" cy="83" r="3" fill="#9B4500" />
        {/* Friendly eyes & warm smile */}
        <circle cx="104" cy="98" r="3.5" fill="#151D1D" />
        <circle cx="136" cy="98" r="3.5" fill="#151D1D" />
        <path d="M107 114C112 121 128 121 133 114" stroke="#642A00" strokeWidth="3" strokeLinecap="round" />
        {/* Voice wave badge */}
        <circle cx="190" cy="54" r="22" fill="#004340" />
        <path d="M190 42V66M182 48V60M198 48V60" stroke="#FFB68E" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

/** Crisp simulated handwritten prescription SVG with selectable line regions. */
export function SimulatedRxDocument({
  doctor,
  clinic,
  date,
  medicines,
  selectedId,
  onSelectLine,
  uploadedImageUrl,
}: {
  doctor: string
  clinic: string
  date: string
  medicines: readonly MedicineLine[]
  selectedId?: string
  onSelectLine?: (id: string) => void
  uploadedImageUrl?: string | null
}) {
  if (uploadedImageUrl) {
    return (
      <div className="rx-doc-wrap">
        <img src={uploadedImageUrl} alt="Uploaded prescription preview" className="rx-doc-img" />
        <div className="rx-bbox-overlay" style={{ top: '42%' }}>
          <span className="rx-bbox-tag">Line 1</span>
        </div>
      </div>
    )
  }

  return (
    <div className="rx-paper" role="img" aria-label={`Prescription from ${doctor} at ${clinic}`}>
      <div className="rx-paper-head">
        <div>
          <p className="rx-paper-clinic">{clinic}</p>
          <p className="rx-paper-doc">{doctor}</p>
        </div>
        <span className="rx-paper-date font-mono">{date}</span>
      </div>
      <div className="rx-paper-rx">Rx</div>
      <ul className="rx-paper-lines">
        {medicines.map((m, idx) => {
          const flagged = m.flags.name !== 'ok' || m.flags.strength !== 'ok' || m.flags.frequency !== 'ok'
          const active = selectedId === m.id
          return (
            <li key={m.id}>
              <button
                type="button"
                className={`rx-paper-line ${active ? 'active' : ''} ${flagged ? 'flagged' : ''}`}
                onClick={() => onSelectLine?.(m.id)}
              >
                <span className="rx-paper-line-num font-mono">{idx + 1}.</span>
                <span className="rx-paper-handwriting">
                  Tab. {m.name} {m.strength} — {m.frequency} × {m.duration}
                </span>
                {active && <span className="rx-bbox-tag">Line {idx + 1}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="rx-paper-foot">
        <span>SIMULATED SAMPLE PRESCRIPTION</span>
        <span className="rx-paper-sig">Sd/- {doctor}</span>
      </div>
    </div>
  )
}

/** Zoomed crop preview of the selected medicine line. */
export function ZoomedLinePreview({
  med,
  index,
  uploadedImageUrl,
}: {
  med: MedicineLine | undefined
  index: number
  uploadedImageUrl?: string | null
}) {
  if (!med) return null
  if (uploadedImageUrl) {
    return (
      <div className="rx-zoom-box">
        <img src={uploadedImageUrl} alt={`Zoomed crop of ${med.name}`} className="rx-zoom-img" />
      </div>
    )
  }
  return (
    <div className="rx-zoom-box rx-zoom-sim">
      <span className="rx-zoom-num font-mono">#{index + 1}</span>
      <span className="rx-zoom-script">
        Tab. {med.name} {med.strength} — {med.frequency} ({med.timing.en})
      </span>
    </div>
  )
}
