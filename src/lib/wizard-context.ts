import { createContext, useContext } from 'react'

import type { Ranking } from './social-energy'

export interface WizardSubmission {
  id?: string
  type?: string
  status?: string
  current_tier?: string
  next_tier?: string
  is_observer?: boolean
  subject_name?: string
  sequence_number?: number
  current_part?: number
  total_parts?: number
  answers?: Record<string, any>
  halfway_report?: any
  result?: any
  questions?: any[]
  range_labels?: any[]
  part_title?: string
  timestamp?: string
  [key: string]: any
}

export interface WizardContextType {
  submissionId: string | null
  ranking: Ranking | null
  setRanking: (order: Ranking) => void
  submission: WizardSubmission | null
  setSubmission: React.Dispatch<React.SetStateAction<WizardSubmission | null>>
  schema: any
  setSchema: React.Dispatch<React.SetStateAction<any>>
  loading: boolean
  submitting: boolean
  setAutoSavePending: React.Dispatch<React.SetStateAction<boolean>>
  setSubmitting: React.Dispatch<React.SetStateAction<boolean>>
  isOffline: boolean
  setIsOffline: React.Dispatch<React.SetStateAction<boolean>>
  lastSavedTimestamp: string | null
  setLastSavedTimestamp: React.Dispatch<React.SetStateAction<string | null>>
  sequenceNumberRef: React.MutableRefObject<number>
  currentTier: string
  isComplete: boolean
  profileModalOpen: boolean
  setProfileModalOpen: React.Dispatch<React.SetStateAction<boolean>>
}

export const WizardContext = createContext<WizardContextType | null>(null)

export function useWizardContext() {
  const ctx = useContext(WizardContext)
  if (!ctx) throw new Error('useWizardContext must be used within TestLayout')
  return ctx
}
