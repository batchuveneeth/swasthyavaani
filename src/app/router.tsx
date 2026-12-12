import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../layout/AppShell'
import { PrescriptionsRoot } from '../workspaces/prescriptions/PrescriptionsRoot'
import {
  RxCapturePage,
  RxConfirmedPage,
  RxLibraryPage,
  RxRemindersPage,
  RxSettingsPage,
  RxVerifyPage,
} from '../workspaces/prescriptions/screens'
import { SymptomWorkspace } from '../workspaces/symptoms/SymptomWorkspace'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/symptoms" replace /> },
      { path: 'symptoms', element: <SymptomWorkspace /> },
      {
        path: 'prescriptions',
        element: <PrescriptionsRoot />,
        children: [
          { index: true, element: <Navigate to="scan/capture" replace /> },
          { path: 'scan/capture', element: <RxCapturePage /> },
          { path: 'scan/verify', element: <RxVerifyPage /> },
          { path: 'scan/confirmed', element: <RxConfirmedPage /> },
          { path: 'reminders', element: <RxRemindersPage /> },
          { path: 'library', element: <RxLibraryPage /> },
          { path: 'settings', element: <RxSettingsPage /> },
        ],
      },
    ],
  },
])