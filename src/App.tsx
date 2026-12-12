import { RouterProvider } from 'react-router-dom'
import { LangProvider } from './app/LangContext'
import { PrefsProvider } from './app/PrefsContext'
import { router } from './app/router'

export default function App() {
  return (
    <LangProvider>
      <PrefsProvider>
        <RouterProvider router={router} />
      </PrefsProvider>
    </LangProvider>
  )
}
