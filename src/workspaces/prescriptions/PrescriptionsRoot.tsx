import { Outlet } from 'react-router-dom'
import { RxProvider } from './RxContext'

export function PrescriptionsRoot() {
  return (
    <RxProvider>
      <Outlet />
    </RxProvider>
  )
}