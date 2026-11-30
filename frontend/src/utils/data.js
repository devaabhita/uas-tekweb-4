import fipLogo from '../assets/logos/fip.png'
import fbsLogo from '../assets/logos/fbs.png'
import fmipaLogo from '../assets/logos/fmipa.png'
import ftkLogo from '../assets/logos/ftk.png'
import fokLogo from '../assets/logos/fok.png'
import feLogo from '../assets/logos/fe.png'
import fhisLogo from '../assets/logos/fhis.png'
import fkLogo from '../assets/logos/fk.png'

// Data dummy sementara.
// Bentuknya sengaja dibuat sama dengan data dari backend (tabel faculties,
// categories, rooms) supaya nanti tinggal diganti dengan hasil axios.

export const APP_NAME = 'Ruang Kampus'

export const faculties = [
  {
    faculty_id: 1,
    name: 'Fakultas Ilmu Pendidikan',
    code: 'FIP',
    building: 'Gedung FIP',
    logo: fipLogo,
  },
  {
    faculty_id: 2,
    name: 'Fakultas Bahasa dan Seni',
    code: 'FBS',
    building: 'Gedung FBS',
    logo: fbsLogo,
  },
  {
    faculty_id: 3,
    name: 'Fakultas Matematika dan Ilmu Pengetahuan Alam',
    code: 'FMIPA',
    building: 'Gedung FMIPA',
    logo: fmipaLogo,
  },
  {
    faculty_id: 4,
    name: 'Fakultas Teknik dan Kejuruan',
    code: 'FTK',
    building: 'Gedung FTK',
    logo: ftkLogo,
  },
  {
    faculty_id: 5,
    name: 'Fakultas Olahraga dan Kesehatan',
    code: 'FOK',
    building: 'Gedung FOK',
    logo: fokLogo,
  },
  { faculty_id: 6, name: 'Fakultas Ekonomi', code: 'FE', building: 'Gedung FE', logo: feLogo },
  {
    faculty_id: 7,
    name: 'Fakultas Hukum dan Ilmu Sosial',
    code: 'FHIS',
    building: 'Gedung FHIS',
    logo: fhisLogo,
  },
  { faculty_id: 8, name: 'Fakultas Kedokteran', code: 'FK', building: 'Gedung FK', logo: fkLogo },
]

export const categories = [
  { category_id: 1, category: 'Laboratorium' },
  { category_id: 2, category: 'Ruang Kelas' },
  { category_id: 3, category: 'Ruang Rapat' },
  { category_id: 4, category: 'Aula' },
]

// Warna latar tiap fakultas, diselaraskan dengan warna logonya (dipakai RoomCard dan BookingList).
export const facultyTheme = {
  FIP: { bg: '#E6ECF7', fg: '#1F2F6B' },
  FBS: { bg: '#FFF4C2', fg: '#2B2B2B' },
  FMIPA: { bg: '#DDF3E4', fg: '#14663A' },
  FTK: { bg: '#E4E8F3', fg: '#14214F' },
  FOK: { bg: '#F6E1E1', fg: '#6E1414' },
  FE: { bg: '#FFE9D6', fg: '#B94A00' },
  FHIS: { bg: '#DDEEFA', fg: '#0E5A91' },
  FK: { bg: '#EAE0F1', fg: '#4B1F63' },
}

export const defaultFacultyTheme = { bg: '#E8ECEF', fg: '#2B3A47' }

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const facultyById = Object.fromEntries(faculties.map((f) => [f.faculty_id, f]))
const categoryById = Object.fromEntries(categories.map((c) => [c.category_id, c]))

const LAB = 1
const KELAS = 2
const RAPAT = 3
const AULA = 4
const OK = 'tersedia'
const NO = 'tidak_tersedia'

// Nilai layout_type (dipakai juga sebagai nilai ?layout_type= di URL)
const KLASIKAL = 'klasikal'
const TEATER = 'teater'
const U = 'bentuk-u'
const DISKUSI = 'diskusi'
const PRAKTIKUM = 'praktikum'

export const layoutTypes = [
  { value: KLASIKAL, label: 'Klasikal' },
  { value: TEATER, label: 'Teater' },
  { value: U, label: 'Bentuk U' },
  { value: DISKUSI, label: 'Meja diskusi' },
  { value: PRAKTIKUM, label: 'Praktikum' },
]

// Tiap ruangan ditulis dua baris:
// [faculty_id, category_id, nama, kapasitas, status, deskripsi,
//   lantai, layout_type, [fasilitas]]
// prettier-ignore
const roomRows = [
  // FIP
  [1, LAB, 'Laboratorium Microteaching', 30, OK, 'Latihan mengajar dengan kamera dan monitor.',
    1, PRAKTIKUM, ['AC', 'Kamera', 'Monitor', 'Wi-Fi']],
  [1, KELAS, 'Ruang Kelas A101', 45, OK, 'Kelas reguler dengan proyektor dan AC.',
    1, KLASIKAL, ['Proyektor', 'AC', 'Papan tulis']],
  [1, RAPAT, 'Ruang Rapat Dekanat FIP', 20, OK, 'Meja oval dan layar presentasi.',
    2, DISKUSI, ['Layar presentasi', 'AC', 'Wi-Fi']],
  [1, AULA, 'Aula FIP', 250, NO, 'Untuk seminar dan kegiatan kemahasiswaan.',
    1, TEATER, ['Sound system', 'Panggung', 'AC', 'Proyektor']],
  // FBS
  [2, LAB, 'Laboratorium Bahasa', 36, OK, 'Headset dan perangkat rekam untuk listening.',
    2, PRAKTIKUM, ['Headset', 'AC', 'Komputer']],
  [2, KELAS, 'Ruang Kelas B201', 40, OK, 'Kursi lipat yang mudah ditata ulang.',
    2, KLASIKAL, ['Proyektor', 'AC', 'Wi-Fi']],
  [2, RAPAT, 'Ruang Rapat FBS', 18, OK, 'Ruang kecil untuk diskusi dosen dan panitia.',
    3, U, ['Layar presentasi', 'Whiteboard', 'Wi-Fi']],
  [2, AULA, 'Auditorium Seni', 300, OK, 'Panggung dengan tata suara dan lampu.',
    1, TEATER, ['Panggung', 'Sound system', 'Tata lampu']],
  // FMIPA
  [3, LAB, 'Laboratorium Kimia Dasar', 32, OK, 'Meja praktik, lemari asam, dan wastafel.',
    1, PRAKTIKUM, ['Lemari asam', 'Wastafel', 'Alat praktik']],
  [3, LAB, 'Laboratorium Fisika Dasar', 30, NO, 'Alat praktikum mekanika, optik, listrik.',
    2, PRAKTIKUM, ['Alat ukur', 'Stop kontak', 'AC']],
  [3, LAB, 'Laboratorium Komputer FMIPA', 40, OK, 'Komputer untuk pemrograman dan statistik.',
    2, PRAKTIKUM, ['Komputer', 'AC', 'Wi-Fi', 'Proyektor']],
  [3, KELAS, 'Ruang Kelas C102', 50, OK, 'Kelas besar dengan proyektor dan sound system.',
    1, KLASIKAL, ['Proyektor', 'Sound system', 'AC']],
  [3, RAPAT, 'Ruang Rapat FMIPA', 20, OK, 'Layar presentasi dan whiteboard.',
    3, DISKUSI, ['Whiteboard', 'Layar presentasi', 'Wi-Fi']],
  // FTK
  [4, LAB, 'Laboratorium Jaringan Komputer', 40, OK, 'Rak server, switch, dan router.',
    2, PRAKTIKUM, ['Komputer', 'Switch dan router', 'AC', 'Wi-Fi']],
  [4, LAB, 'Laboratorium Elektronika', 28, OK, 'Meja solder, osiloskop, dan catu daya.',
    1, PRAKTIKUM, ['Osiloskop', 'Catu daya', 'Meja solder']],
  [4, KELAS, 'Ruang Kelas D105', 48, OK, 'Stop kontak di setiap meja.',
    3, KLASIKAL, ['Proyektor', 'Stop kontak', 'AC']],
  [4, AULA, 'Aula FTK', 220, OK, 'Aula serbaguna untuk seminar dan lomba.',
    1, TEATER, ['Sound system', 'Proyektor', 'AC']],
  // FOK
  [5, LAB, 'Laboratorium Biomekanika', 25, OK, 'Alat analisis gerak dan kebugaran.',
    1, PRAKTIKUM, ['Alat ukur gerak', 'AC', 'Wi-Fi']],
  [5, KELAS, 'Ruang Kelas E103', 45, OK, 'Kelas teori dengan proyektor dan AC.',
    2, KLASIKAL, ['Proyektor', 'AC', 'Papan tulis']],
  [5, RAPAT, 'Ruang Rapat FOK', 16, NO, 'Untuk koordinasi pelatihan dan panitia.',
    2, U, ['Whiteboard', 'Wi-Fi', 'AC']],
  [5, AULA, 'Aula Olahraga FOK', 400, OK, 'Lantai serbaguna untuk turnamen dan upacara.',
    1, TEATER, ['Sound system', 'Lantai serbaguna', 'Tribun']],
  // FE
  [6, LAB, 'Laboratorium Akuntansi', 38, OK, 'Komputer dengan aplikasi akuntansi dan pajak.',
    2, PRAKTIKUM, ['Komputer', 'AC', 'Wi-Fi']],
  [6, KELAS, 'Ruang Kelas F201', 50, OK, 'Tata kursi fleksibel untuk diskusi kelompok.',
    2, KLASIKAL, ['Proyektor', 'AC', 'Kursi fleksibel']],
  [6, RAPAT, 'Ruang Rapat FE', 22, OK, 'Meja konferensi dan layar besar.',
    3, U, ['Layar presentasi', 'Video conference', 'AC']],
  [6, AULA, 'Aula FE', 180, OK, 'Untuk kuliah umum, seminar, dan talkshow.',
    1, TEATER, ['Sound system', 'Proyektor', 'AC']],
  // FHIS
  [7, LAB, 'Laboratorium Komputer Sosial', 36, OK, 'Komputer untuk analisis data survei.',
    2, PRAKTIKUM, ['Komputer', 'AC', 'Wi-Fi']],
  [7, KELAS, 'Ruang Kelas G104', 50, OK, 'Kelas reguler dengan proyektor dan AC.',
    1, KLASIKAL, ['Proyektor', 'AC', 'Papan tulis']],
  [7, RAPAT, 'Ruang Sidang Moot Court', 60, OK, 'Tiruan ruang pengadilan untuk peradilan semu.',
    3, U, ['Podium', 'Sound system', 'AC']],
  [7, AULA, 'Aula FHIS', 200, NO, 'Untuk seminar hukum dan kegiatan organisasi.',
    1, TEATER, ['Sound system', 'Proyektor', 'AC']],
  // FK
  [8, LAB, 'Laboratorium Anatomi', 30, OK, 'Model anatomi dan meja praktik.',
    1, PRAKTIKUM, ['Model anatomi', 'AC', 'Wastafel']],
  [8, LAB, 'Laboratorium Keterampilan Klinik', 24, OK, 'Manekin dan alat periksa klinik.',
    2, PRAKTIKUM, ['Manekin', 'AC', 'Alat periksa']],
  [8, KELAS, 'Ruang Kelas H101', 60, OK, 'Kelas besar dengan sound system dan proyektor.',
    3, KLASIKAL, ['Proyektor', 'Sound system', 'AC']],
  [8, RAPAT, 'Ruang Rapat FK', 20, OK, 'Untuk diskusi kurikulum dan penelitian.',
    3, DISKUSI, ['Layar presentasi', 'Whiteboard', 'Wi-Fi']],
]

// Setiap ruangan sudah membawa objek faculty dan category,
// seperti respons backend yang memakai with(['faculty', 'category']).
export const rooms = roomRows.map(
  (
    [faculty_id, category_id, name, capacity, status, description, floor, layout_type, facilities],
    index,
  ) => ({
    room_id: index + 1,
    faculty_id,
    category_id,
    name,
    slug: slugify(name),
    description,
    capacity,
    status,
    floor,
    layout_type,
    facilities,
    img: null,
    faculty: facultyById[faculty_id],
    category: categoryById[category_id],
  }),
)

// Daftar lantai yang ada, untuk dropdown filter (?floor=1, 2, 3)
export const floors = [...new Set(rooms.map((room) => room.floor))].sort((a, b) => a - b)
