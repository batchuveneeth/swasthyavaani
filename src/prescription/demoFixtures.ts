import type { ExtractionResult } from './types'

const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">
  <rect width="800" height="560" fill="#fbf9f3" stroke="#d6cfc2" stroke-width="4"/>
  <text x="40" y="64" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#17252a">Dr. K. Ramesh  |  Sri Sai Clinic</text>
  <text x="40" y="102" font-family="Arial, sans-serif" font-size="18" fill="#46585c">Date: 2026-12-10   Patient: Sita Devi, 34 yrs</text>
  <line x1="40" y1="128" x2="760" y2="128" stroke="#c8bfb0" stroke-width="2"/>
  <text x="40" y="176" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#0f766e">Rx</text>
  <text x="56" y="232" font-family="Arial, sans-serif" font-size="22" fill="#1b3168">1. Tab. Paracetamol 650mg   1-0-1   after food   x 3 days</text>
  <text x="56" y="308" font-family="Arial, sans-serif" font-size="22" fill="#1b3168">2. Tab. Pantoprazole 40mg   OD      before food  x 5 days</text>
  <text x="56" y="384" font-family="Arial, sans-serif" font-size="20" fill="#46585c">Follow up after 5 days if fever persists.</text>
</svg>`

export const DEMO_RX_IMAGE_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(DEMO_SVG)}`

export function createDemoExtraction(): ExtractionResult {
  return {
    prescription_id: 'rx_demo_01',
    is_demo: true,
    demo_page_urls: [DEMO_RX_IMAGE_DATA_URL],
    readers_used: {
      primary: 'demo_cached',
      secondary: 'paddle_cached',
      fallback_triggered: false,
    },
    pages: [
      {
        page_index: 0,
        quality_score: 0.94,
        retake_reasons: [],
        width: 800,
        height: 560,
        preview_data_url: DEMO_RX_IMAGE_DATA_URL,
      },
    ],
    header: {
      doctor: {
        value: 'Dr. K. Ramesh',
        primary_value: 'Dr. K. Ramesh',
        secondary_value: 'Dr. K. Ramesh',
        status: 'agreed',
        flag_reasons: [],
      },
      clinic: {
        value: 'Sri Sai Clinic',
        primary_value: 'Sri Sai Clinic',
        secondary_value: 'Sri Sai Clinic',
        status: 'agreed',
        flag_reasons: [],
      },
      date: {
        value: '2026-12-10',
        primary_value: '2026-12-10',
        secondary_value: '2026-12-10',
        status: 'agreed',
        flag_reasons: [],
      },
      patient_name: {
        value: 'Sita Devi',
        primary_value: 'Sita Devi',
        secondary_value: 'Sita Devi',
        status: 'agreed',
        flag_reasons: [],
      },
      patient_age: {
        value: '34 yrs',
        primary_value: '34 yrs',
        secondary_value: '34 yrs',
        status: 'agreed',
        flag_reasons: [],
      },
      diagnosis: {
        value: null,
        primary_value: null,
        secondary_value: null,
        status: 'agreed',
        flag_reasons: [],
      },
    },
    medicines: [
      {
        id: 'demo_med_1',
        name: {
          value: 'Paracetamol',
          primary_value: 'Paracetamol',
          secondary_value: 'Paracetmol',
          status: 'flagged',
          flag_reasons: ['disagreement'],
        },
        strength: {
          value: '650mg',
          primary_value: '650mg',
          secondary_value: '650mg',
          status: 'agreed',
          flag_reasons: [],
        },
        form: {
          value: 'Tab',
          primary_value: 'Tab',
          secondary_value: 'Tab',
          status: 'agreed',
          flag_reasons: [],
        },
        dose: {
          value: '1 tablet',
          primary_value: '1 tablet',
          secondary_value: '1 tablet',
          status: 'agreed',
          flag_reasons: [],
        },
        frequency: {
          value: '1-0-1',
          primary_value: '1-0-1',
          secondary_value: 'BD',
          status: 'agreed',
          flag_reasons: [],
        },
        parsed_schedule: {
          kind: 'fixed_slots',
          morning: 1,
          afternoon: 0,
          night: 1,
          bedtime: 0,
          interval_hours: null,
          times_per_day: 2,
          is_sos: false,
          alternate_days: false,
          weekly: false,
          normalized_label: '1-0-1',
        },
        food_timing: {
          value: 'after_food',
          primary_value: 'after_food',
          secondary_value: 'after_food',
          status: 'agreed',
          flag_reasons: [],
        },
        duration_days: {
          value: 3,
          primary_value: 3,
          secondary_value: 3,
          status: 'agreed',
          flag_reasons: [],
        },
        instructions: {
          value: '',
          primary_value: '',
          secondary_value: '',
          status: 'agreed',
          flag_reasons: [],
        },
        page_index: 0,
        source_line_index: 0,
        bbox: [0.06, 0.36, 0.92, 0.45],
        suggestions: ['Paracetamol', 'Dolo 650'],
        plausibility_flags: [],
        duplicate_notice: null,
      },
      {
        id: 'demo_med_2',
        name: {
          value: 'Pantoprazole',
          primary_value: 'Pantoprazole',
          secondary_value: 'Pantoprazole',
          status: 'agreed',
          flag_reasons: [],
        },
        strength: {
          value: '40mg',
          primary_value: '40mg',
          secondary_value: '40mg',
          status: 'agreed',
          flag_reasons: [],
        },
        form: {
          value: 'Tab',
          primary_value: 'Tab',
          secondary_value: 'Tab',
          status: 'agreed',
          flag_reasons: [],
        },
        dose: {
          value: '1 tablet',
          primary_value: '1 tablet',
          secondary_value: '1 tablet',
          status: 'agreed',
          flag_reasons: [],
        },
        frequency: {
          value: 'OD',
          primary_value: 'OD',
          secondary_value: 'OD',
          status: 'agreed',
          flag_reasons: [],
        },
        parsed_schedule: {
          kind: 'fixed_slots',
          morning: 1,
          afternoon: 0,
          night: 0,
          bedtime: 0,
          interval_hours: null,
          times_per_day: 1,
          is_sos: false,
          alternate_days: false,
          weekly: false,
          normalized_label: 'OD',
        },
        food_timing: {
          value: 'before_food',
          primary_value: 'before_food',
          secondary_value: 'before_food',
          status: 'agreed',
          flag_reasons: [],
        },
        duration_days: {
          value: 5,
          primary_value: 5,
          secondary_value: 5,
          status: 'agreed',
          flag_reasons: [],
        },
        instructions: {
          value: '',
          primary_value: '',
          secondary_value: '',
          status: 'agreed',
          flag_reasons: [],
        },
        page_index: 0,
        source_line_index: 1,
        bbox: [0.06, 0.50, 0.92, 0.59],
        suggestions: [],
        plausibility_flags: [],
        duplicate_notice: null,
      },
    ],
  }
}
