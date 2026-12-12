import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../layout/AppShell'
import { PrescriptionRoute } from '../workspaces/prescriptions/PrescriptionRoute'
import { SymptomWorkspace } from '../workspaces/symptoms/SymptomWorkspace'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/symptoms" replace /> },
      { path: 'symptoms', element: <SymptomWorkspace /> },
      { path: 'prescriptions', element: <PrescriptionRoute /> },
      { path: 'prescriptions/*', element: <PrescriptionRoute /> },
    ],
  },
])