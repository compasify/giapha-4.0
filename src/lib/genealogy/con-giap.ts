/** Vietnamese 12-animal zodiac (con giáp) & Western zodiac helpers. */

const ANIMALS = [
  'Tý (Chuột)',
  'Sửu (Trâu)',
  'Dần (Hổ)',
  'Mão (Mèo)',
  'Thìn (Rồng)',
  'Tỵ (Rắn)',
  'Ngọ (Ngựa)',
  'Mùi (Dê)',
  'Thân (Khỉ)',
  'Dậu (Gà)',
  'Tuất (Chó)',
  'Hợi (Lợn)',
] as const

/** Year 4 CE = Giáp Tý (index 0 of 12-animal cycle). */
export function getConGiap(year: number | null | undefined): string | null {
  if (year == null || !Number.isFinite(year) || year < 1) return null
  const idx = (((Math.trunc(year) - 4) % 12) + 12) % 12
  return ANIMALS[idx]
}

export function getConGiapShort(year: number | null | undefined): string | null {
  const full = getConGiap(year)
  if (!full) return null
  return full.split(' ')[0] ?? full
}

const WESTERN: { name: string; from: [number, number]; to: [number, number] }[] = [
  { name: 'Ma Kết', from: [12, 22], to: [1, 19] },
  { name: 'Bảo Bình', from: [1, 20], to: [2, 18] },
  { name: 'Song Ngư', from: [2, 19], to: [3, 20] },
  { name: 'Bạch Dương', from: [3, 21], to: [4, 19] },
  { name: 'Kim Ngưu', from: [4, 20], to: [5, 20] },
  { name: 'Song Tử', from: [5, 21], to: [6, 20] },
  { name: 'Cự Giải', from: [6, 21], to: [7, 22] },
  { name: 'Sư Tử', from: [7, 23], to: [8, 22] },
  { name: 'Xử Nữ', from: [8, 23], to: [9, 22] },
  { name: 'Thiên Bình', from: [9, 23], to: [10, 22] },
  { name: 'Bọ Cạp', from: [10, 23], to: [11, 21] },
  { name: 'Nhân Mã', from: [11, 22], to: [12, 21] },
]

export function getWesternZodiac(
  month: number | null | undefined,
  day: number | null | undefined,
): string | null {
  if (month == null || day == null) return null
  for (const z of WESTERN) {
    const [fm, fd] = z.from
    const [tm, td] = z.to
    if (fm > tm) {
      if ((month === fm && day >= fd) || (month === tm && day <= td)) return z.name
    } else if (
      (month === fm && day >= fd) ||
      (month === tm && day <= td) ||
      (month > fm && month < tm)
    ) {
      return z.name
    }
  }
  return null
}
