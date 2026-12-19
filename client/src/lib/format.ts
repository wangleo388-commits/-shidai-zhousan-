import dayjs from 'dayjs';

export function formatArticleDate(iso: string): string {
  return dayjs(iso).format('YYYY 年 M 月 D 日');
}

export function formatShortDate(iso: string): string {
  return dayjs(iso).format('M 月 D 日');
}

export function formatDateTime(iso: string): string {
  return dayjs(iso).format('YYYY-MM-DD HH:mm');
}
