import dayjs from 'dayjs';

/**
 * 时间提交规范 —— 传输层只认 UTC。
 *
 * 背景：跨时区部署（中国 UTC+8 + 东南亚 UTC+7）时，前端若提交
 * `dayjs().format('YYYY-MM-DD HH:mm')` 这种裸串，后端拿到的是 Kind=Unspecified，
 * 无法分辨是哪个时区的「15:00」，两个地区填的同一时刻会被存成不同的值。
 *
 * 因此**所有提交给后端的时间字段**都必须走本函数，产出带 `Z` 的 UTC ISO8601：
 *   toUtcString('2026-12-12 15:00')  → '2026-12-12T07:00:00.000Z'（按浏览器时区换算）
 *   toUtcString(new Date())          → 当前时刻的 UTC ISO 串
 *   toUtcString(null)                → null（透传空值）
 *
 * 展示则相反：用 `formatDate` / `useTimezoneStore`，按用户时区格式化。
 */
export function toUtcString(
  value?: Date | dayjs.Dayjs | null | number | string,
): null | string {
  if (value === undefined || value === null || value === '') return null;
  const d = dayjs.isDayjs(value) ? value : dayjs(value);
  if (!d.isValid()) return null;
  return d.toISOString();
}

/**
 * 把带时区/不带时区的后端时间串解析成 UTC ISO（兜底补 Z）。
 * 用于历史数据：后端老版本可能返回裸串 '2026-12-12T10:00:00'。
 */
export function normalizeToUtc(value?: null | string): null | string {
  if (!value) return null;
  const hasTz = /[Zz]|[+-]\d\d:?\d\d$/.test(value);
  const d = dayjs(hasTz ? value : `${value}Z`);
  return d.isValid() ? d.toISOString() : null;
}
