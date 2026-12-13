import fipLogo from '../assets/logos/fip.png'
import fbsLogo from '../assets/logos/fbs.png'
import fmipaLogo from '../assets/logos/fmipa.png'
import ftkLogo from '../assets/logos/ftk.png'
import fokLogo from '../assets/logos/fok.png'
import feLogo from '../assets/logos/fe.png'
import fhisLogo from '../assets/logos/fhis.png'
import fkLogo from '../assets/logos/fk.png'

export const APP_NAME = 'Ruang Kampus'

export const USER_ROLES = {
  REKTORAT: 'rektorat',
  ADMIN_FAKULTAS: 'admin_fakultas',
  USER: 'user',
}

export const BOOKING_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

export const ROOM_STATUS = {
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
}

export const facultyLogos = {
  FIP: fipLogo,
  FBS: fbsLogo,
  FMIPA: fmipaLogo,
  FTK: ftkLogo,
  FOK: fokLogo,
  FE: feLogo,
  FHIS: fhisLogo,
  FK: fkLogo,
}

export const facultyTheme = {
  FIP: { bg: '#E5E7EB', fg: '#374151' },
  FBS: { bg: '#FFF4C2', fg: '#2B2B2B' },
  FMIPA: { bg: '#DDF3E4', fg: '#14663A' },
  FTK: { bg: '#162654', fg: '#FFFFFF' },
  FOK: { bg: '#F6E1E1', fg: '#6E1414' },
  FE: { bg: '#FFE9D6', fg: '#B94A00' },
  FHIS: { bg: '#DDEEFA', fg: '#0E5A91' },
  FK: { bg: '#EAE0F1', fg: '#4B1F63' },
}

export const defaultFacultyTheme = { bg: '#E8ECEF', fg: '#2B3A47' }

export const layoutTypes = [
  { value: 'klasikal', label: 'Klasikal' },
  { value: 'teater', label: 'Teater' },
  { value: 'bentuk-u', label: 'Bentuk U' },
  { value: 'diskusi', label: 'Meja diskusi' },
  { value: 'praktikum', label: 'Praktikum' },
]
