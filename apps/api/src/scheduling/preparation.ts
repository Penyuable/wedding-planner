export interface PreparationTask { key: string; title: string; days_before: number; priority: 'normal' | 'high' }
export const preparationTemplates: Record<'wedding' | 'general', PreparationTask[]> = {
  wedding: [
    {key:'venue',title:'Konfirmasi venue dan jadwal acara',days_before:180,priority:'high'},
    {key:'budget',title:'Tetapkan anggaran dan kategori biaya',days_before:150,priority:'high'},
    {key:'vendors',title:'Konfirmasi vendor utama dan kontrak',days_before:90,priority:'high'},
    {key:'guests',title:'Finalisasi daftar tamu dan undangan',days_before:60,priority:'normal'},
    {key:'rundown',title:'Susun rundown dan penanggung jawab',days_before:30,priority:'high'},
    {key:'payments',title:'Periksa pelunasan dan tenggat pembayaran',days_before:14,priority:'high'},
    {key:'briefing',title:'Lakukan briefing tim dan vendor',days_before:7,priority:'high'},
    {key:'rehearsal',title:'Periksa venue dan lakukan gladi',days_before:1,priority:'high'},
    {key:'event-day',title:'Periksa kesiapan tim sebelum acara',days_before:0,priority:'high'},
  ],
  general: [
    {key:'venue',title:'Konfirmasi venue dan kebutuhan acara',days_before:60,priority:'high'},
    {key:'budget',title:'Tetapkan anggaran acara',days_before:45,priority:'high'},
    {key:'team',title:'Tentukan tim dan tanggung jawab',days_before:30,priority:'high'},
    {key:'rundown',title:'Finalisasi rundown acara',days_before:14,priority:'high'},
    {key:'briefing',title:'Lakukan briefing tim',days_before:7,priority:'normal'},
    {key:'event-day',title:'Periksa kesiapan pelaksanaan',days_before:0,priority:'high'},
  ],
};

/** Subtract calendar dates in the event zone; preserve local time across DST. */
export function preparationDeadline(startsAt: string, daysBefore: number, timezone: string): string {
  if (!Number.isInteger(daysBefore) || daysBefore < 0) throw new Error('Jarak deadline tidak valid.');
  const start = new Date(startsAt);
  if (!Number.isFinite(start.getTime())) throw new Error('Waktu acara tidak valid.');
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23' });
  const parts = (date: Date) => Object.fromEntries(formatter.formatToParts(date).filter(part=>part.type!=='literal').map(part=>[part.type,Number(part.value)]));
  const original = parts(start);
  const target = Date.UTC(original.year,original.month-1,original.day-daysBefore,original.hour,original.minute,original.second);
  let candidate = target;
  for (let step=0;step<4;step++) {
    const local = parts(new Date(candidate));
    const delta = target-Date.UTC(local.year,local.month-1,local.day,local.hour,local.minute,local.second);
    if (delta===0) return new Date(candidate).toISOString();
    candidate += delta;
  }
  throw new Error('Deadline jatuh pada waktu lokal yang tidak tersedia. Atur deadline secara manual.');
}
