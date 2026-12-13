import { useEffect, useState } from 'react'
import { BatteryFull, Signal, Wifi } from 'lucide-react'
import describeShot from './shots/describe.webp'
import whoShot from './shots/who.webp'
import medicinesShot from './shots/medicines.webp'
import remindersShot from './shots/reminders.webp'
import './showcase.css'

const PHONE_W = 400
const PHONE_H = 860
const TITLE_SPACE = 150

const fitScale = () => Math.max(0.55, Math.min(1, (window.innerHeight - TITLE_SPACE) / PHONE_H))
const clock = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })

/**
 * Laptop view: the real app runs inside the middle phone (an iframe, so it gets true phone-sized
 * layout); the phones beside it are pictures of other screens. Phones never see this.
 */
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

  const still = (shot: string, place: string) => <img className={`show-still ${place}`} src={shot} alt="" />

  return (
    <div className="show">
      <header className="show-head">
        <h1>
          Swasthya<span>Vaani</span>
        </h1>
        <p lang="te">మీ మాటల్లో చెప్పండి. సహాయం వినండి.</p>
      </header>
      <div className="show-row">
        {still(whoShot, 'show-far')}
        {still(describeShot, 'show-near')}
        <div className="show-slot" style={{ width: PHONE_W * scale, height: PHONE_H * scale }}>
          <div className="show-phone" style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${scale})` }}>
            <div className="show-status" aria-hidden="true">
              <span>{time}</span>
              <span className="show-notch" />
              <span className="show-icons">
                <Signal size={15} /> <Wifi size={15} /> <BatteryFull size={18} />
              </span>
            </div>
            <iframe src={src} title="SwasthyaVaani app" allow="microphone; camera; autoplay" data-testid="phone-app" />
          </div>
        </div>
        {still(medicinesShot, 'show-near')}
        {still(remindersShot, 'show-far')}
      </div>
    </div>
  )
}
