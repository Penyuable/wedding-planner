export function dateTime(value: unknown,timezone?:string): string {
  if(!value)return 'Belum dijadwalkan';
  const date=new Date(String(value));if(Number.isNaN(date.getTime()))return '—';
  return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',...(timezone?{timeZone:timezone}:{})}).format(date);
}
export function rupiah(value: unknown): string {return new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(value??0));}
export function localDate(value:unknown): string {
  if(!value)return '';
  const date=new Date(String(value));
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
export function timeOnly(value: unknown,timezone?:string): string {
  if(!value)return '—';
  const date=new Date(String(value));if(Number.isNaN(date.getTime()))return '—';
  return new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',...(timezone?{timeZone:timezone}:{})}).format(date);
}
export function durationLabel(minutes: number): string {
  const hours=Math.floor(minutes/60),rest=minutes%60;
  return hours?`${hours}j ${rest}m`:`${rest} menit`;
}
export const statusLabels:Record<string,string>={draft:'Draft',planning:'Persiapan',ready:'Siap',ongoing:'Berlangsung',completed:'Selesai',cancelled:'Dibatalkan',archived:'Diarsipkan',todo:'Belum Dimulai',review:'Dalam Tinjauan',pending:'Menunggu',confirmed:'Hadir',declined:'Tidak Hadir',skipped:'Dilewati',low:'Rendah',normal:'Normal',high:'Tinggi',manager:'Event Manager',coordinator:'Coordinator',staff:'Staff',client:'Client',vendor:'Vendor',member:'Anggota'};
