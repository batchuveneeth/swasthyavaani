import { useEffect, useState } from 'react'
import { BatteryFull, Signal, Wifi } from 'lucide-react'
import './showcase.css'

const PHONE_W = 412
const PHONE_H = 880
const MARGIN = 32

const fitScale = () => Math.max(0.55, Math.min(1, (window.innerHeight - MARGIN) / PHONE_H))
const clock = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })

/** Laptop view: the app at phone size. An iframe gives it true phone layout. Phones never see this. */
export function Showcase() {
  const [scale, setScale] = useState(fitScale)
  const [time, setTime] = useState(clock)
  const [src] = useState(() => window.location.pathname)

  useEffect(() => {
    const onResize = () => setScale(fitScale())
    window.addEventListener('resize', onResize)
    const timer = setInterval(() => setTime(clock()), 10_000)
    return () => {
      window.removeEventListener('resize', onResize)
      clearInterval(timer)
    }
  }, [])

  return (
    <div className="show">
      <div style={{ width: PHONE_W * scale, height: PHONE_H * scale }}>
        <div className="show-phone" style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${scale})` }}>
          <div className="show-status" aria-hidden="true">
            <span>{time}</span>
            <span className="show-icons">
              <Signal size={15} /> <Wifi size={15} /> <BatteryFull size={18} />
            </span>
          </div>
          <iframe src={src} title="SwasthyaVaani app" allow="microphone; camera; autoplay" data-testid="phone-app" />
        </div>
      </div>
    </div>
  )
}
