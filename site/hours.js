// 약국 시간은 [월, 화, 수, 목, 금, 토, 일, 공휴일]의 [여는 분, 닫는 분]. 닫는 분이 1440을 넘으면 다음 날 새벽이다
// 공휴일은 2027년 3월까지 적었다. 그 뒤에도 쓰려면 이어서 적는다
const HOLIDAYS = ['2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01'];
// 지금 열려 있으면 오늘 0시부터 센 닫는 분을, 아니면 null을 준다. 기기 시간대와 상관없이 한국 시간으로 본다
const openUntil = (hours, at = Date.now()) => {
  const slot = ms => {
    const d = new Date(ms);
    return hours[HOLIDAYS.includes(d.toISOString().slice(0, 10)) ? 7 : (d.getUTCDay() + 6) % 7];
  };
  const kst = at + 9 * 3600000, now = Math.floor(kst / 60000) % 1440;
  const today = slot(kst), last = slot(kst - 86400000);
  const ends = [];
  if (today && today[0] <= now && now < today[1]) ends.push(today[1]);
  if (last && now < last[1] - 1440) ends.push(last[1] - 1440);
  if (!ends.length) return null;
  // 자정에 닫고 바로 다시 여는 24시간 약국은 다음 날 시간까지 잇는다
  const end = Math.max(...ends), next = slot(kst + 86400000);
  return end === 1440 && next && next[0] === 0 ? 1440 + next[1] : end;
};
const untilText = end => {
  if (end >= 2880) return '24시간';
  const m = end % 1440, h = Math.floor(m / 60), rest = m % 60 ? ` ${m % 60}분` : '';
  if (m === 0) return '자정까지';
  return `${end > 1440 || h < 6 ? '새벽 ' : h < 12 ? '오전 ' : h < 21 ? '오후 ' : '밤 '}${h % 12 || 12}시${rest}까지`;
};
if (typeof module !== 'undefined') module.exports = { openUntil, untilText };
